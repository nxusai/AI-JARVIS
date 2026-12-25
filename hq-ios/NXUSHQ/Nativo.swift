// Lo nativo de NXUS HQ: notificaciones, Face ID, atajos del ícono y el puente con la página.
// La página habla con la app con window.webkit.messageHandlers.hq.postMessage({tipo: ...})
// y la app le contesta con el evento "hq-nativo" (window.addEventListener('hq-nativo', e => e.detail)).
import SwiftUI
import UIKit
import WebKit
import UserNotifications
import LocalAuthentication

// MARK: - Puente con la página

final class Puente: NSObject, ObservableObject, WKScriptMessageHandler {
    static let shared = Puente()

    weak var web: WKWebView?
    private var listo = false // la página ya entró (hay sesión)
    private var cola: [[String: Any]] = []
    private(set) var token: String?

    // Face ID
    @Published var bloqueado = false
    @Published var cubierta = false
    private var enFondoDesde: Date?
    private var autenticando = false
    private var yaAbrio = false

    var faceID: Bool {
        get { UserDefaults.standard.object(forKey: "faceid") as? Bool ?? true }
        set { UserDefaults.standard.set(newValue, forKey: "faceid") }
    }

    var puedeFaceID: Bool {
        LAContext().canEvaluatePolicy(.deviceOwnerAuthentication, error: nil)
    }

    var tipoBiometria: String {
        let c = LAContext()
        _ = c.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: nil)
        switch c.biometryType {
        case .faceID: return "Face ID"
        case .touchID: return "Touch ID"
        default: return "código del iPhone"
        }
    }

    /// Manda un evento a la página (si todavía no entra, se guarda para cuando entre).
    func enviar(_ datos: [String: Any], aunqueNoEste: Bool = false) {
        DispatchQueue.main.async {
            guard self.listo || aunqueNoEste, let web = self.web else {
                self.cola.append(datos)
                return
            }
            guard let json = try? JSONSerialization.data(withJSONObject: datos),
                  let texto = String(data: json, encoding: .utf8) else { return }
            web.evaluateJavaScript("window.dispatchEvent(new CustomEvent('hq-nativo',{detail:\(texto)}))")
        }
    }

    private func estado() {
        UNUserNotificationCenter.current().getNotificationSettings { ajustes in
            let avisos: String
            switch ajustes.authorizationStatus {
            case .authorized, .provisional, .ephemeral: avisos = "si"
            case .denied: avisos = "no"
            default: avisos = "preguntar"
            }
            self.enviar(["tipo": "estado", "avisos": avisos, "faceid": self.faceID, "puedeFaceID": self.puedeFaceID,
                         "biometria": self.tipoBiometria,
                         "version": Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? ""])
        }
    }

    /// La página se volvió a cargar: hasta que vuelva a entrar, lo nuevo espera en la cola.
    func paginaNueva() {
        listo = false
    }

    // La página habla.
    func userContentController(_ uc: WKUserContentController, didReceive mensaje: WKScriptMessage) {
        guard let d = mensaje.body as? [String: Any], let tipo = d["tipo"] as? String else { return }
        switch tipo {
        case "listo":
            listo = true
            let pendientes = cola
            cola.removeAll()
            pendientes.forEach { enviar($0) }
            if let token { enviar(["tipo": "token", "token": token]) }
            estado()
        case "salir":
            listo = false
            cola.removeAll()
            UIApplication.shared.shortcutItems = []
        case "avisos":
            pedirAvisos()
        case "avisoLocal":
            avisoLocal(titulo: d["titulo"] as? String ?? "NXUS HQ", texto: d["texto"] as? String ?? "")
        case "faceid":
            faceID = d["activo"] as? Bool ?? true
            estado()
        case "ajustes":
            if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
        case "atajos":
            let lista = d["lista"] as? [[String: String]] ?? []
            UIApplication.shared.shortcutItems = lista.compactMap { a in
                guard let t = a["tipo"], let titulo = a["titulo"] else { return nil }
                return UIApplicationShortcutItem(type: t, localizedTitle: titulo, localizedSubtitle: nil,
                                                 icon: UIApplicationShortcutIcon(systemImageName: a["icono"] ?? "circle"))
            }
        default:
            break
        }
    }

    // MARK: Notificaciones

    func pedirAvisos() {
        let centro = UNUserNotificationCenter.current()
        centro.getNotificationSettings { ajustes in
            switch ajustes.authorizationStatus {
            case .notDetermined:
                centro.requestAuthorization(options: [.alert, .sound, .badge]) { si, _ in
                    if si { DispatchQueue.main.async { UIApplication.shared.registerForRemoteNotifications() } }
                    self.estado()
                }
            case .authorized, .provisional, .ephemeral:
                DispatchQueue.main.async { UIApplication.shared.registerForRemoteNotifications() }
                self.estado()
            default:
                self.estado()
            }
        }
    }

    func registrarSiYaHayPermiso() {
        UNUserNotificationCenter.current().getNotificationSettings { ajustes in
            if ajustes.authorizationStatus == .authorized {
                DispatchQueue.main.async { UIApplication.shared.registerForRemoteNotifications() }
            }
        }
    }

    func llegoToken(_ datos: Data) {
        let hex = datos.map { String(format: "%02x", $0) }.joined()
        token = hex
        enviar(["tipo": "token", "token": hex])
    }

    func avisoLocal(titulo: String, texto: String) {
        let c = UNMutableNotificationContent()
        c.title = titulo
        c.body = texto
        c.sound = .default
        let r = UNNotificationRequest(identifier: UUID().uuidString, content: c,
                                      trigger: UNTimeIntervalNotificationTrigger(timeInterval: 3, repeats: false))
        UNUserNotificationCenter.current().add(r)
    }

    func ir(_ ruta: String) {
        guard ruta.hasPrefix("#") else { return }
        enviar(["tipo": "ir", "ruta": ruta])
    }

    func atajo(_ tipo: String) {
        enviar(["tipo": "atajo", "atajo": tipo])
    }

    // MARK: Face ID

    func alActivarse() {
        cubierta = false
        let tiempo = enFondoDesde.map { Date().timeIntervalSince($0) } ?? 0
        enFondoDesde = nil
        if faceID && puedeFaceID && (!yaAbrio || tiempo > 60) {
            bloqueado = true
        }
        yaAbrio = true
        if bloqueado { desbloquear() }
    }

    func alSalir() {
        cubierta = true
        if enFondoDesde == nil { enFondoDesde = Date() }
    }

    func alPausar() {
        cubierta = true
    }

    func desbloquear() {
        guard bloqueado, !autenticando else { return }
        guard faceID, puedeFaceID else {
            bloqueado = false
            return
        }
        autenticando = true
        let c = LAContext()
        c.localizedCancelTitle = "Cancelar"
        c.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: "Abrir NXUS HQ") { bien, _ in
            DispatchQueue.main.async {
                self.autenticando = false
                if bien { self.bloqueado = false }
            }
        }
    }
}

// MARK: - Pantallas de candado y privacidad

struct Candado: View {
    @ObservedObject var puente = Puente.shared

    var body: some View {
        ZStack {
            Color("Fondo").ignoresSafeArea()
            VStack(spacing: 18) {
                Image(systemName: puente.tipoBiometria == "Touch ID" ? "touchid" : "faceid")
                    .font(.system(size: 56, weight: .light))
                    .foregroundStyle(LinearGradient(colors: [Color(red: 0, green: 0.9, blue: 1), Color(red: 0.63, green: 0.11, blue: 1)],
                                                    startPoint: .leading, endPoint: .trailing))
                Text("NXUS HQ").font(.title2.bold()).foregroundColor(.white)
                Text("Protegido con \(puente.tipoBiometria)").font(.subheadline).foregroundColor(.gray)
                Button(action: { puente.desbloquear() }) {
                    Text("Desbloquear").font(.headline).foregroundColor(Color(red: 0.1, green: 0.07, blue: 0.03))
                        .padding(.horizontal, 28).padding(.vertical, 12)
                        .background(Capsule().fill(Color(red: 0.89, green: 0.78, blue: 0.59)))
                }
                .padding(.top, 8)
            }
        }
    }
}

struct Cubierta: View {
    var body: some View {
        ZStack {
            Color("Fondo").ignoresSafeArea()
            Text("NXUS HQ").font(.title2.bold()).foregroundColor(.white.opacity(0.8))
        }
    }
}

// MARK: - App: notificaciones y atajos

final class Delegado: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ app: UIApplication, didFinishLaunchingWithOptions opciones: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        Puente.shared.registrarSiYaHayPermiso()
        return true
    }

    func application(_ app: UIApplication, configurationForConnecting sesion: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        if let atajo = options.shortcutItem { Puente.shared.atajo(atajo.type) }
        let c = UISceneConfiguration(name: nil, sessionRole: sesion.role)
        c.delegateClass = Escena.self
        return c
    }

    func application(_ app: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken token: Data) {
        Puente.shared.llegoToken(token)
    }

    func application(_ app: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        Puente.shared.enviar(["tipo": "errorAvisos", "error": error.localizedDescription])
    }

    // Con la app abierta, el aviso también se ve arriba.
    func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification,
                                withCompletionHandler fin: @escaping (UNNotificationPresentationOptions) -> Void) {
        fin([.banner, .list, .sound])
    }

    // Al tocar un aviso: abre la pantalla que trae.
    func userNotificationCenter(_ c: UNUserNotificationCenter, didReceive r: UNNotificationResponse,
                                withCompletionHandler fin: @escaping () -> Void) {
        if let ruta = r.notification.request.content.userInfo["ruta"] as? String { Puente.shared.ir(ruta) }
        fin()
    }
}

final class Escena: NSObject, UIWindowSceneDelegate {
    func windowScene(_ escena: UIWindowScene, performActionFor atajo: UIApplicationShortcutItem,
                     completionHandler fin: @escaping (Bool) -> Void) {
        Puente.shared.atajo(atajo.type)
        fin(true)
    }
}
