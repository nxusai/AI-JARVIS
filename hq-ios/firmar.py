#!/usr/bin/env python3
"""Firma para TestFlight con la API de App Store Connect (lo corre la Mac de GitHub Actions).

  python3 firmar.py crear <carpeta>   crea un certificado "Apple Distribution" y un perfil App Store
                                     para com.nxusai.hq; deja en <carpeta>: firma.p12, perfil.mobileprovision
                                     y datos.env (ids y nombre del perfil).
  python3 firmar.py borrar <carpeta>  borra el perfil y revoca el certificado (la app ya subida no se afecta).

Variables: ASC_KEY_ID, ASC_ISSUER_ID, LLAVE (ruta del .p8), BUNDLE_ID, P12_CLAVE.
No toca certificados, perfiles ni apps que no haya creado él mismo.
"""
import base64, json, os, sys, time, urllib.request, urllib.error
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec, rsa
from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature
from cryptography.hazmat.primitives.serialization import pkcs12
from cryptography.x509.oid import NameOID

API = 'https://api.appstoreconnect.apple.com/v1'


def b64u(b):
    return base64.urlsafe_b64encode(b).rstrip(b'=').decode()


def token():
    with open(os.environ['LLAVE'], 'rb') as f:
        llave = serialization.load_pem_private_key(f.read(), None)
    ahora = int(time.time())
    cab = b64u(json.dumps({'alg': 'ES256', 'kid': os.environ['ASC_KEY_ID'], 'typ': 'JWT'}).encode())
    cuerpo = b64u(json.dumps({'iss': os.environ['ASC_ISSUER_ID'], 'iat': ahora, 'exp': ahora + 1100,
                              'aud': 'appstoreconnect-v1'}).encode())
    firma = llave.sign(f'{cab}.{cuerpo}'.encode(), ec.ECDSA(hashes.SHA256()))
    r, s = decode_dss_signature(firma)
    return f'{cab}.{cuerpo}.{b64u(r.to_bytes(32, "big") + s.to_bytes(32, "big"))}'


def api(metodo, ruta, datos=None, tolerar=()):
    req = urllib.request.Request(API + ruta, method=metodo,
                                 data=json.dumps(datos).encode() if datos is not None else None,
                                 headers={'Authorization': 'Bearer ' + token(), 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            txt = r.read()
            return json.loads(txt) if txt else {}
    except urllib.error.HTTPError as e:
        if e.code in tolerar:
            return None
        detalle = e.read().decode(errors='replace')
        sys.exit(f'Apple respondió {e.code} en {metodo} {ruta}: {detalle[:1500]}')


def crear(carpeta):
    os.makedirs(carpeta, exist_ok=True)
    bundle = os.environ.get('BUNDLE_ID', 'com.nxusai.hq')
    marca = time.strftime('%Y%m%d-%H%M%S')

    ids = api('GET', f'/bundleIds?filter[identifier]={bundle}&limit=50')['data']
    bid = next((b['id'] for b in ids if b['attributes']['identifier'] == bundle), None)
    if not bid:
        sys.exit(f'No encontré el Bundle ID {bundle} en la cuenta de Apple.')

    # Notificaciones: la capacidad Push del App ID (si ya está, no pasa nada).
    caps = api('GET', f'/bundleIds/{bid}/bundleIdCapabilities')['data']
    if not any(c['attributes']['capabilityType'] == 'PUSH_NOTIFICATIONS' for c in caps):
        api('POST', '/bundleIdCapabilities', {'data': {'type': 'bundleIdCapabilities',
            'attributes': {'capabilityType': 'PUSH_NOTIFICATIONS'},
            'relationships': {'bundleId': {'data': {'type': 'bundleIds', 'id': bid}}}}}, tolerar=(409,))
        print('Notificaciones activadas en el App ID.')

    llave = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    csr = (x509.CertificateSigningRequestBuilder()
           .subject_name(x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, f'NXUS HQ CI {marca}')]))
           .sign(llave, hashes.SHA256()))
    csr_txt = csr.public_bytes(serialization.Encoding.PEM).decode()

    cert = api('POST', '/certificates', {'data': {'type': 'certificates', 'attributes': {
        'certificateType': 'DISTRIBUTION', 'csrContent': csr_txt}}})['data']
    cid = cert['id']
    der = base64.b64decode(cert['attributes']['certificateContent'])
    certificado = x509.load_der_x509_certificate(der)
    with open(os.path.join(carpeta, 'datos.env'), 'w') as f:
        f.write(f'CERT_ID={cid}\n')

    clave = os.environ['P12_CLAVE'].encode()
    cifrado = (serialization.PrivateFormat.PKCS12.encryption_builder()
               .kdf_rounds(50000)
               .key_cert_algorithm(pkcs12.PBES.PBESv1SHA1And3KeyTripleDESCBC)
               .hmac_hash(hashes.SHA1())
               .build(clave))
    with open(os.path.join(carpeta, 'firma.p12'), 'wb') as f:
        f.write(pkcs12.serialize_key_and_certificates(b'NXUS HQ CI', llave, certificado, None, cifrado))

    nombre = f'NXUS HQ CI {marca}'
    perfil = api('POST', '/profiles', {'data': {'type': 'profiles',
        'attributes': {'name': nombre, 'profileType': 'IOS_APP_STORE'},
        'relationships': {'bundleId': {'data': {'type': 'bundleIds', 'id': bid}},
                          'certificates': {'data': [{'type': 'certificates', 'id': cid}]}}}})['data']
    with open(os.path.join(carpeta, 'perfil.mobileprovision'), 'wb') as f:
        f.write(base64.b64decode(perfil['attributes']['profileContent']))
    with open(os.path.join(carpeta, 'datos.env'), 'a') as f:
        f.write(f'PERFIL_ID={perfil["id"]}\nPERFIL_NOMBRE="{nombre}"\nPERFIL_UUID={perfil["attributes"]["uuid"]}\n')
    print(f'Certificado {cid} y perfil "{nombre}" listos.')


def borrar(carpeta):
    datos = {}
    try:
        with open(os.path.join(carpeta, 'datos.env')) as f:
            for linea in f:
                k, _, v = linea.strip().partition('=')
                datos[k] = v.strip('"')
    except FileNotFoundError:
        return print('Nada que borrar.')
    if datos.get('PERFIL_ID'):
        api('DELETE', f'/profiles/{datos["PERFIL_ID"]}')
        print('Perfil borrado.')
    if datos.get('CERT_ID'):
        api('DELETE', f'/certificates/{datos["CERT_ID"]}')
        print('Certificado revocado.')


if __name__ == '__main__':
    {'crear': crear, 'borrar': borrar}[sys.argv[1]](sys.argv[2])
