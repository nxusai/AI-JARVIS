# Genera el menú web de Aurelius en hq/public/aurelius/index.html a partir de los textos de ../menu/fuente/menu.py
import json, re
src = open('../menu/fuente/menu.py').read()
def it(n, p, d='', s=''): return dict(n=n, p=p, d=re.sub(r'\s*<br>\s*', ' ', d), s=s)
ns = {'it': it}
exec(src[src.index('SNACKS = ['):src.index("IG = '")], ns)
exec(src[src.index('BEB = [it('):src.index('def celda(')], ns)
par = lambda l: [dict(n=n, p=p, d='', s='') for n, p in l]
prep = [dict(n=n, p=p, f=f, i=i, d=c) for n, p, f, i, c in ns['PREP']]
salsas = [dict(n=n, f=f) for n, f in ns['SALSAS']]
carta = [
 dict(id='snacks', t='Primer Ataque', s='Snacks para abrir batalla', img='papas', items=ns['SNACKS']),
 dict(id='burgers', t='Burgers del Coliseo', s='Hamburguesas de arena', img='burger', items=ns['BURGERS']),
 dict(id='pollo', t='El Imperio del Pollo', s='Wings · Boneless · Popcorn', img='alitas', items=ns['CHICKEN'], salsas=True),
 dict(id='tacos', t='La Legión Taquera', s='Tacos en formación', img='tacos', l=ns['L_TACOS'], items=par(ns['TACOS'])),
 dict(id='quesas', t='El Senado del Queso', s='Quesadillas', img='quesadilla', l=ns['L_QUESAS'], items=par(ns['QUESAS'])),
 dict(id='flautas', t='Lanzas Doradas', s='Flautas doradas', img='flautas', l=ns['L_FLAUTAS'], items=par(ns['FLAUTAS'])),
 dict(id='pozole', t='El Caldo del César', s='Pozole', img='pozole', l=ns['L_POZOLE'], items=par(ns['POZOLE'])),
 dict(id='bebidas', t='El Acueducto', s='Bebidas', items=ns['BEB']),
 dict(id='cervezas', t='Oro Líquido', s='Cervezas', img='tarro', alto=True, items=ns['CER']),
 dict(id='batidos', t='Elixires', s='Batidos de gladiador', img='batido', alto=True, items=ns['BAT']),
 dict(id='brindis', t='El Brindis de la Victoria', s='Cervezas preparadas', prep=True, precio=True),
]
nom = lambda l: [dict(n=n, p='', d='', s='') for n in l]
come = [
 dict(id='tacos', t='La Legión Taquera', s='Tacos', img='tacos', l=ns['L_TACOS'], items=nom([n for n, _ in ns['TACOS']])),
 dict(id='quesas', t='El Senado del Queso', s='Quesadillas', img='quesadilla', l=ns['L_QUESAS'], items=nom([n for n, _ in ns['QUESAS']])),
 dict(id='flautas', t='Lanzas Doradas', s='Flautas', img='flautas', l=ns['L_FLAUTAS'], items=nom([n for n, _ in ns['FLAUTAS']])),
 dict(id='pozole', t='El Caldo del César', s='Pozole', img='pozole', l=ns['L_POZOLE'], items=nom([n for n, _ in ns['POZOLE']])),
 dict(id='snacks', t='Primer Ataque', s='Snacks', img='papas', l='Para abrir batalla sin gastar todas tus fuerzas.', items=nom(['Papas a la francesa', 'Nachos', 'Papas chips'])),
 dict(id='burgers', t='Burgers del Coliseo', s='Hamburguesas', img='burger', l='Entran a la arena tres; tú decides cuántas salen.', items=nom(['Clásica', 'Hawaiana', 'Tocino'])),
 dict(id='pollo', t='El Imperio del Pollo', s='Wings · Boneless · Popcorn', img='alitas', l='Te damos las alas; lo que hagas con ellas ya es cosa tuya.', items=nom(['Alitas', 'Boneless', 'Popcorn Chicken']), salsas=True),
 dict(id='cerveza', t='Cerveza sin límite', s='Por persona · Cerveza en tarro', img='tarro', alto=True, promo=dict(p=349, l='Bebe sin límites, vive sin excusas.', r=ns['R_BEER'])),
 dict(id='brindis', t='El camino del brindis', s='Cervezas preparadas de la casa', prep=True, precio=False),
]
precio_come = int(re.search(r'>\$(\d+)<', src[src.index('k1 = pag('):]).group(1))
data = dict(carta=carta, come=come, prep=prep, salsas=salsas, rCome=ns['R_COME'], pCome=precio_come)
html = open('plantilla.html').read().replace('/*DATOS*/', 'const D=' + json.dumps(data, ensure_ascii=False) + ';')
open('../../hq/public/aurelius/index.html', 'w').write(html)
print('ok', len(html), 'come todo $', precio_come)
