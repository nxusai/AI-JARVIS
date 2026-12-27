// NXUS HQ en el iPhone: abre https://nxus-hq.netlify.app dentro de la app, con la sesión guardada.
// Lo que cambia en HQ se ve aquí al instante (no hay que subir otra versión por cada cambio de la página).
import SwiftUI
import UIKit
import WebKit

@main
struct NXUSHQApp: App {
    @UIApplicationDelegateAdaptor(Delegado.self) var delegado
    @Environment(\.scenePhase) private var fase
    @ObservedObject private var puente = Puente.shared

    var body: some Scene {
        WindowGroup {
            ZStack {
                VistaHQ()
                    .background(Color("Fondo").ignoresSafeArea())
                if puente.bloqueado { Candado() } else if puente.cubierta { Cubierta() }
            }
            .preferredColorScheme(.dark)
        }
        .onChange(of: fase) { nueva in
            switch nueva {
            case .active: puente.alActivarse()
            case .background: puente.alSalir()
            default: puente.alPausar()
            }
        }
    }
}

struct VistaHQ: UIViewRepresentable {
    static let inicio = URL(string: "https://nxus-hq.netlify.app/")!
    static let fondo = UIColor(red: 11 / 255, green: 10 / 255, blue: 15 / 255, alpha: 1)

    func makeCoordinator() -> Coordinador { Coordinador() }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default() // la sesión de HQ se queda guardada
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.applicationNameForUserAgent = "NXUSHQ-iOS"
        // El puente: la página sabe que está dentro de la app y le puede hablar.
        config.userContentController.add(Puente.shared, name: "hq")
        let version = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? ""
        config.userContentController.addUserScript(WKUserScript(
            source: "window.HQNativo = { plataforma: 'ios', version: '\(version)' };",
            injectionTime: .atDocumentStart, forMainFrameOnly: true))

        let web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = context.coordinator
        web.uiDelegate = context.coordinator
        web.allowsBackForwardNavigationGestures = true
        web.isOpaque = false
        web.backgroundColor = VistaHQ.fondo
        web.scrollView.backgroundColor = VistaHQ.fondo
        web.scrollView.contentInsetAdjustmentBehavior = .never

        let refresco = UIRefreshControl()
        refresco.tintColor = UIColor(red: 227 / 255, green: 200 / 255, blue: 150 / 255, alpha: 1)
        refresco.addTarget(context.coordinator, action: #selector(Coordinador.recargar(_:)), for: .valueChanged)
        web.scrollView.refreshControl = refresco

        context.coordinator.web = web
        Puente.shared.web = web
        web.load(URLRequest(url: VistaHQ.inicio))
        return web
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}
}

final class Coordinador: NSObject, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
    weak var web: WKWebView?
    private var destinos: [ObjectIdentifier: URL] = [:]

    private var presentador: UIViewController? {
        var vc = web?.window?.rootViewController
        while let siguiente = vc?.presentedViewController { vc = siguiente }
        return vc
    }

    private func esDeHQ(_ url: URL) -> Bool { url.host == VistaHQ.inicio.host }

    @objc func recargar(_ control: UIRefreshControl) {
        if let web, web.url == nil || web.url?.scheme == "about" {
            web.load(URLRequest(url: VistaHQ.inicio))
        } else {
            web?.reload()
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) { control.endRefreshing() }
    }

    // MARK: Navegación: HQ se queda en la app; links de fuera (Meet, WhatsApp, sitios) se abren en Safari.

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if navigationAction.shouldPerformDownload {
            decisionHandler(.download)
            return
        }
        guard let url = navigationAction.request.url else {
            decisionHandler(.allow)
            return
        }
        let esquema = url.scheme?.lowercased() ?? ""
        if ["tel", "mailto", "sms", "facetime", "whatsapp"].contains(esquema) {
            UIApplication.shared.open(url)
            decisionHandler(.cancel)
            return
        }
        let principal = navigationAction.targetFrame?.isMainFrame ?? true
        if (esquema == "http" || esquema == "https"), !esDeHQ(url), principal, navigationAction.navigationType == .linkActivated {
            UIApplication.shared.open(url)
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationResponse: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        decisionHandler(navigationResponse.canShowMIMEType ? .allow : .download)
    }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        Puente.shared.paginaNueva()
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        let codigo = (error as NSError).code
        if codigo == NSURLErrorCancelled { return }
        let html = """
        <html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
        <body style="background:#0b0a0f;color:#e6eeff;font-family:-apple-system,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;height:90vh;text-align:center;padding:24px">
        <h2 style="margin:0 0 8px">Sin conexión</h2><p style="color:#8ea3cc">NXUS HQ necesita internet.</p>
        <a href="\(VistaHQ.inicio.absoluteString)" style="margin-top:16px;padding:12px 22px;border-radius:99px;background:#e3c896;color:#1a1208;text-decoration:none;font-weight:600">Reintentar</a>
        </body></html>
        """
        webView.loadHTMLString(html, baseURL: nil)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.reload()
    }

    // MARK: Ventanas nuevas (target=_blank / window.open)

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = navigationAction.request.url {
            if esDeHQ(url) {
                webView.load(navigationAction.request)
            } else if url.scheme == "http" || url.scheme == "https" {
                UIApplication.shared.open(url)
            }
        }
        return nil
    }

    // MARK: Micrófono (NEX) y cámara: permitidos para HQ.

    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(origin.host == VistaHQ.inicio.host ? .grant : .prompt)
    }

    // MARK: alert / confirm / prompt (HQ pregunta "¿Borrar…?" con confirm)

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        guard let vc = presentador else { completionHandler(); return }
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        vc.present(a, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        guard let vc = presentador else { completionHandler(false); return }
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "Cancelar", style: .cancel) { _ in completionHandler(false) })
        a.addAction(UIAlertAction(title: "Aceptar", style: .default) { _ in completionHandler(true) })
        vc.present(a, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
        guard let vc = presentador else { completionHandler(nil); return }
        let a = UIAlertController(title: nil, message: prompt, preferredStyle: .alert)
        a.addTextField { $0.text = defaultText }
        a.addAction(UIAlertAction(title: "Cancelar", style: .cancel) { _ in completionHandler(nil) })
        a.addAction(UIAlertAction(title: "Aceptar", style: .default) { _ in completionHandler(a.textFields?.first?.text) })
        vc.present(a, animated: true)
    }

    // MARK: Descargas (PDF del portafolio, Excel de asistencia, zip para video): se abren para guardar o compartir.

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }

    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
        download.delegate = self
    }

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let carpeta = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try? FileManager.default.createDirectory(at: carpeta, withIntermediateDirectories: true)
        let nombre = suggestedFilename.isEmpty ? "archivo" : suggestedFilename
        let destino = carpeta.appendingPathComponent(nombre)
        destinos[ObjectIdentifier(download)] = destino
        completionHandler(destino)
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let archivo = destinos.removeValue(forKey: ObjectIdentifier(download)) else { return }
        DispatchQueue.main.async { self.compartir(archivo) }
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        destinos.removeValue(forKey: ObjectIdentifier(download))
    }

    private func compartir(_ archivo: URL) {
        guard let vc = presentador else { return }
        let hoja = UIActivityViewController(activityItems: [archivo], applicationActivities: nil)
        if let pop = hoja.popoverPresentationController, let vista = vc.view {
            pop.sourceView = vista
            pop.sourceRect = CGRect(x: vista.bounds.midX, y: vista.bounds.midY, width: 1, height: 1)
            pop.permittedArrowDirections = []
        }
        vc.present(hoja, animated: true)
    }
}
