import UIKit
import WebKit

final class LearningViewController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, WKDownloadDelegate {
    private let home = URL(string: "https://78-17-240-144.sslip.io/")!
    private let hapticsKey = "nihongo.haptics.enabled"
    private var webView: WKWebView!
    private let spinner = UIActivityIndicatorView(style: .medium)
    private let errorPanel = UIStackView()
    private let selection = UISelectionFeedbackGenerator()
    private let notification = UINotificationFeedbackGenerator()
    private var lastFeedback: TimeInterval = 0
    private var downloadURLs: [ObjectIdentifier: URL] = [:]

    override func viewDidLoad() {
        super.viewDidLoad()
        // Match the web palette while loading; the page paints both safe areas.
        view.backgroundColor = UIColor { traits in
            traits.userInterfaceStyle == .dark
                ? UIColor(red: 20/255, green: 23/255, blue: 42/255, alpha: 1)
                : UIColor(red: 247/255, green: 244/255, blue: 238/255, alpha: 1)
        }
        UserDefaults.standard.register(defaults: [hapticsKey: true])
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        // Allow scrolling, but disable double-tap and pinch zoom in the app.
        configuration.userContentController.addUserScript(WKUserScript(
            source: """
            (() => {
                const style = document.createElement('style');
                style.textContent = 'html, body, body * { touch-action: pan-x pan-y; }';
                document.head.appendChild(style);
            })();
            """,
            injectionTime: .atDocumentEnd,
            forMainFrameOnly: true
        ))
        configuration.userContentController.add(WeakScriptHandler(self), name: "nihongoHaptics")
        configuration.userContentController.add(WeakScriptHandler(self), name: "nihongoUI")
        if let file = Bundle.main.url(forResource: "Haptics", withExtension: "js"),
           let script = try? String(contentsOf: file, encoding: .utf8) {
            configuration.userContentController.addUserScript(WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        webView = WKWebView(frame: .zero, configuration: configuration)
        webView.isOpaque = false
        webView.backgroundColor = .clear
        webView.scrollView.backgroundColor = .clear
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.pinchGestureRecognizer?.isEnabled = false
        webView.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(webView)
        NSLayoutConstraint.activate([
            webView.topAnchor.constraint(equalTo: view.topAnchor),
            webView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            webView.bottomAnchor.constraint(equalTo: view.bottomAnchor)
        ])
        spinner.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(spinner)
        NSLayoutConstraint.activate([spinner.centerXAnchor.constraint(equalTo: view.centerXAnchor), spinner.centerYAnchor.constraint(equalTo: view.centerYAnchor)])
        let label = UILabel()
        label.text = "Не удалось открыть уроки. Проверьте подключение и попробуйте ещё раз."
        label.numberOfLines = 0
        label.textAlignment = .center
        let retry = UIButton(type: .system)
        retry.setTitle("Повторить", for: .normal)
        retry.addTarget(self, action: #selector(reload), for: .touchUpInside)
        errorPanel.axis = .vertical
        errorPanel.spacing = 16
        errorPanel.addArrangedSubview(label)
        errorPanel.addArrangedSubview(retry)
        errorPanel.translatesAutoresizingMaskIntoConstraints = false
        errorPanel.isHidden = true
        view.addSubview(errorPanel)
        NSLayoutConstraint.activate([
            errorPanel.centerYAnchor.constraint(equalTo: view.centerYAnchor),
            errorPanel.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 28),
            errorPanel.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -28)
        ])
        reload()
    }

    @objc private func reload() {
        errorPanel.isHidden = true
        webView.isHidden = false
        spinner.startAnimating()
        webView.load(URLRequest(url: home))
    }

    @objc private func settings() {
        let enabled = UserDefaults.standard.bool(forKey: hapticsKey)
        let sheet = UIAlertController(title: "Настройки", message: "Для общего прогресса войдите в тот же аккаунт, что и на сайте.", preferredStyle: .actionSheet)
        sheet.addAction(UIAlertAction(title: enabled ? "Виброотклик: выключить" : "Виброотклик: включить", style: .default) { [weak self] _ in
            guard let self else { return }
            UserDefaults.standard.set(!enabled, forKey: self.hapticsKey)
            if !enabled { self.feedback("success") }
        })
        sheet.addAction(UIAlertAction(title: "Проверить виброотклик", style: .default) { [weak self] _ in self?.feedback("success") })
        sheet.addAction(UIAlertAction(title: "Обновить страницу", style: .default) { [weak self] _ in self?.reload() })
        sheet.addAction(UIAlertAction(title: "Закрыть", style: .cancel))
        sheet.popoverPresentationController?.sourceView = webView
        sheet.popoverPresentationController?.sourceRect = CGRect(x: webView.bounds.maxX - 36, y: 24, width: 1, height: 1)
        present(sheet, animated: true)
    }

    private func trusted(_ url: URL?) -> Bool {
        guard let url else { return false }
        return url.scheme == "https" && url.host == home.host && (url.port == nil || url.port == 443)
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        let origin = message.frameInfo.securityOrigin
        guard message.frameInfo.isMainFrame,
              origin.protocol == "https", origin.host == home.host,
              origin.port == 0 || origin.port == 443,
              trusted(webView.url), let kind = message.body as? String else { return }
        if message.name == "nihongoHaptics" { feedback(kind) }
        if message.name == "nihongoUI" {
            switch kind {
            case "settings": if presentedViewController == nil { settings() }
            default: break
            }
        }
    }

    private func feedback(_ kind: String) {
        guard UserDefaults.standard.bool(forKey: hapticsKey), UIApplication.shared.applicationState == .active else { return }
        guard ["selection", "success", "error"].contains(kind) else { return }
        let now = ProcessInfo.processInfo.systemUptime
        guard now - lastFeedback > 0.06 else { return }
        lastFeedback = now
        if kind == "selection" {
            selection.prepare()
            selection.selectionChanged()
        } else {
            notification.prepare()
            notification.notificationOccurred(kind == "success" ? .success : .error)
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        // The existing progress-export button creates a blob download.
        if action.shouldPerformDownload && (trusted(url) || (url.scheme == "blob" && trusted(webView.url))) {
            decisionHandler(.download); return
        }
        if trusted(url) { decisionHandler(.allow); return }
        decisionHandler(.cancel)
        if action.navigationType == .linkActivated && ["https", "http", "mailto"].contains(url.scheme ?? "") {
            UIApplication.shared.open(url)
        }
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if action.targetFrame == nil, let url = action.request.url {
            if trusted(url) { webView.load(action.request) }
            else if ["https", "http"].contains(url.scheme ?? "") { UIApplication.shared.open(url) }
        }
        return nil
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        webView.scrollView.pinchGestureRecognizer?.isEnabled = false
        spinner.stopAnimating()
    }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { loadFailed(error) }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { loadFailed(error) }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { reload() }
    private func loadFailed(_ error: Error) {
        if (error as NSError).code == NSURLErrorCancelled { return }
        spinner.stopAnimating()
        webView.isHidden = true
        errorPanel.isHidden = false
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let destination = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + "-progress.json")
        downloadURLs[ObjectIdentifier(download)] = destination
        completionHandler(destination)
    }
    func downloadDidFinish(_ download: WKDownload) {
        guard let url = downloadURLs.removeValue(forKey: ObjectIdentifier(download)) else { return }
        let share = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        share.popoverPresentationController?.sourceView = webView
        share.popoverPresentationController?.sourceRect = CGRect(x: webView.bounds.midX, y: webView.bounds.midY, width: 1, height: 1)
        share.completionWithItemsHandler = { _, _, _, _ in try? FileManager.default.removeItem(at: url) }
        present(share, animated: true)
    }
    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        if let url = downloadURLs.removeValue(forKey: ObjectIdentifier(download)) { try? FileManager.default.removeItem(at: url) }
        let alert = UIAlertController(title: "Не удалось сохранить файл", message: "Попробуйте экспортировать прогресс ещё раз.", preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "OK", style: .default))
        present(alert, animated: true)
    }
}

// WKUserContentController retains its handlers; keep the controller reference weak.
private final class WeakScriptHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(userContentController, didReceive: message)
    }
}
