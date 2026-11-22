// YouTube-soitin natiivina näkymänä kamerakortin päällä (päätös 79, 22.11.2026).
// Miksi: sovellus toimii osoitteessa capacitor://localhost, josta WKWebView ei lähetä viittaustietoa
// (Referer) https-kehykselle -> YouTube näytti virheen 153. Välisivu embed/youtube.html (GitHub Pages)
// korjasi sen, mutta YouTube API Services -ehdot vaativat sovelluksen oman tunnisteen ("API Client
// Identity and Credentials") eivätkä salli soittimen sijoittamista sisäkkäisiin kehyksiin lähteen
// peittämiseksi. Ehtojen oma tapa mobiilisovellukselle: paikallinen HTML-sivu, jonka baseURL asettaa
// viittauksen ("Mobile app with player inside a local HTML file", iOS loadHTMLString:baseURL:),
// tunnisteena https://<bundle id> pienillä kirjaimilla (Dev: fi.suni.auroraweather.dev).
//
// JS (index.html, playCameraVideo/ytNativeSync) kertoo videoalueen paikan CSS-pikseleinä (= pisteinä,
// WKWebView ilman zoomausta); näkymä lisätään sillan WebViewn päälle samaan isäntänäkymään. Kun jokin
// HTML-ikkuna avautuu kortin päälle tai kortti liukuu, JS piilottaa näkymän (visible:false) ja kortissa
// näkyy pikkukuva. Soittimen päälle ei piirretä mitään (YouTube RMF "Overlays and frames").
// Rekisteröinti: MainViewController.capacitorDidLoad (MainViewController.swift).
import Foundation
import UIKit
import WebKit
import Capacitor

@objc(YouTubePlayerPlugin)
public class YouTubePlayerPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "YouTubePlayerPlugin"
    public let jsName = "YouTubePlayer"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "show", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "move", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "visible", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "hide", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "warm", returnType: CAPPluginReturnPromise)
    ]
    private var player: WKWebView?
    private var videoId: String?
    /// Lämmitetty (päätös 80): näkymä on luotu ja sivulla vain esiyhteydet, soitinta ei vielä ladattu.
    private var warmOnly = false

    /// Sovelluksen tunniste viittauksena (RMF:n esimerkki: https:// + bundle id pienillä kirjaimilla).
    private var referrerBase: URL {
        let id = (Bundle.main.bundleIdentifier ?? "fi.suni.auroraweather").lowercased()
        return URL(string: "https://\(id)/")!
    }

    private func frameFrom(_ call: CAPPluginCall) -> CGRect? {
        guard let x = call.getDouble("x"), let y = call.getDouble("y"),
              let w = call.getDouble("w"), let h = call.getDouble("h"), w > 0, h > 0 else { return nil }
        return CGRect(x: x, y: y, width: w, height: h)
    }

    /// CSS-koordinaatit -> isäntänäkymän koordinaatit (WebViewn oma paikka huomioiden).
    private func place(_ rect: CGRect) -> CGRect? {
        guard let web = bridge?.webView, let host = web.superview else { return nil }
        let off = web.scrollView.contentOffset
        return web.convert(rect.offsetBy(dx: -off.x, dy: -off.y), to: host)
    }

    /// Esiyhteydet (päätös 80): vain TLS-kättely soittimen palvelimiin, ei videota.
    private static let preconnect = ["https://www.youtube-nocookie.com", "https://www.youtube.com", "https://i.ytimg.com"]
        .map { "<link rel=\"preconnect\" href=\"\($0)\">" }.joined()

    /// Perussivu (api: false): 22.11. puhelintestissä toiminut upotus ilman rajapintaa, lisänä vain latauksen ilmoitus
    /// mittarille (load). Varakeino (22.11.2026): JS pyytää tätä, jos rajapintasivu ilmoittaa virheen 153 (error153).
    private static func basicHtml(_ id: String) -> String {
        let src = "https://www.youtube-nocookie.com/embed/\(id)?autoplay=1&mute=1&controls=0&playsinline=1&rel=0&fs=0"
        return """
        <!doctype html><html><head><meta charset="utf-8">
        <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
        <meta name="referrer" content="strict-origin-when-cross-origin">
        <style>html,body{margin:0;height:100%;background:#000;overflow:hidden}iframe{border:0;width:100%;height:100%;display:block}</style>
        </head><body><iframe src="\(src)" title="YouTube" allow="autoplay; encrypted-media; picture-in-picture"
        referrerpolicy="strict-origin-when-cross-origin" onload="try{window.webkit.messageHandlers.rv.postMessage({e:'load'})}catch(x){}"></iframe></body></html>
        """
    }

    private func page(_ id: String, api: Bool) -> String {
        api ? YouTubePlayerPlugin.html(id, origin: referrerOrigin) : YouTubePlayerPlugin.basicHtml(id)
    }

    private static func html(_ id: String, origin: String) -> String {
        let o = origin.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? ""
        let src = "https://www.youtube-nocookie.com/embed/\(id)?autoplay=1&mute=1&controls=0&playsinline=1&rel=0&fs=0&enablejsapi=1&origin=\(o)"
        // IFrame Player API: tila (ensimmäinen kuva) mittarille ja lähetyksen vaihto samassa soittimessa (päätös 82).
        return """
        <!doctype html><html><head><meta charset="utf-8">
        <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
        <meta name="referrer" content="strict-origin-when-cross-origin">\(preconnect)
        <style>html,body{margin:0;height:100%;background:#000;overflow:hidden}iframe{border:0;width:100%;height:100%;display:block}</style>
        </head><body><iframe id="p" src="\(src)" title="YouTube" allow="autoplay; encrypted-media; picture-in-picture"
        referrerpolicy="strict-origin-when-cross-origin"></iframe>
        <script>
        var rvP = null, rvReady = false;
        function rvPost(e){ try{ window.webkit.messageHandlers.rv.postMessage({e: e}); }catch(x){} }
        document.getElementById('p').addEventListener('load', function(){ rvPost('load'); });
        window.onYouTubeIframeAPIReady = function(){
          rvP = new YT.Player('p', {events: {
            onReady: function(){ rvReady = true; rvPost('ready'); },
            onStateChange: function(ev){ if(ev.data === 1) rvPost('playing'); },
            onError: function(ev){ if(ev && ev.data === 153) rvPost('error153'); }}});
        };
        function rvLoad(id){ if(rvP && rvReady){ rvP.loadVideoById(id); return true; } return false; }
        </script><script src="https://www.youtube.com/iframe_api" async></script></body></html>
        """
    }

    private var referrerOrigin: String { String(referrerBase.absoluteString.dropLast()) }

    /// Viestit soittimen sivulta (load / ready / playing / error153) JS:lle (mittari, varakeino). Heikko viittaus, ei kehää.
    private class Relay: NSObject, WKScriptMessageHandler {
        weak var plugin: YouTubePlayerPlugin?
        init(_ p: YouTubePlayerPlugin) { plugin = p }
        func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
            if let d = m.body as? [String: Any], let e = d["e"] as? String {
                plugin?.notifyListeners("state", data: ["e": e])
            }
        }
    }

    private func makeView(frame: CGRect) -> WKWebView {
        let cfg = WKWebViewConfiguration()
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []   // mykistetty automaattinen toisto (päätös 66)
        cfg.websiteDataStore = .nonPersistent()             // ei evästeitä eikä tallennusta soittimesta
        cfg.userContentController.add(Relay(self), name: "rv")
        let p = WKWebView(frame: frame, configuration: cfg)
        p.isOpaque = false
        p.backgroundColor = .black
        p.scrollView.isScrollEnabled = false
        p.scrollView.bounces = false
        p.layer.masksToBounds = true
        return p
    }

    /// Esiyhteys (päätös 80): piilossa oleva näkymä, jonka sivulla vain preconnect-linkit. Sama näkymä (ja sen
    /// verkkoistunto) otetaan soittimeksi show():ssa, joten avatut yhteydet käytetään.
    @objc func warm(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let web = self.bridge?.webView, let host = web.superview else { call.resolve(); return }
            if self.player != nil && !self.warmOnly { call.resolve(); return }   // soitin jo käytössä
            let p = self.player ?? self.makeView(frame: CGRect(x: 0, y: 0, width: 2, height: 2))
            p.isHidden = true
            if p.superview == nil { host.insertSubview(p, aboveSubview: web) }
            p.loadHTMLString("<!doctype html><html><head>\(YouTubePlayerPlugin.preconnect)</head><body></body></html>",
                             baseURL: self.referrerBase)
            self.player = p
            self.warmOnly = true
            call.resolve()
        }
    }

    @objc func show(_ call: CAPPluginCall) {
        let id = call.getString("id") ?? ""
        // Sama tarkistus kuin embed/youtube.html:ssä: vain 11 merkin YouTube-tunnus.
        guard id.range(of: "^[A-Za-z0-9_-]{11}$", options: .regularExpression) != nil else {
            call.reject("bad id"); return
        }
        guard let rect = frameFrom(call) else { call.reject("bad frame"); return }
        let radius = CGFloat(call.getDouble("radius") ?? 0)
        DispatchQueue.main.async {
            guard let web = self.bridge?.webView, let host = web.superview, let frame = self.place(rect) else {
                call.reject("no webview"); return
            }
            if let p = self.player, self.videoId == id, !self.warmOnly {
                p.frame = frame; p.layer.cornerRadius = radius; p.isHidden = false
                call.resolve(); return
            }
            // Uudelleenkäyttö (päätös 82): sama soitin, vain lähetys vaihtuu (loadVideoById); muuten uusi sivu.
            let api = call.getBool("api") ?? false
            if let p = self.player, !self.warmOnly, api, call.getBool("reuse") ?? false {
                p.frame = frame; p.layer.cornerRadius = radius
                p.evaluateJavaScript("rvLoad('\(id)')") { res, _ in
                    if (res as? Bool) != true {
                        p.loadHTMLString(self.page(id, api: true), baseURL: self.referrerBase)
                    }
                }
                self.videoId = id
                call.resolve(); return
            }
            let p = self.player ?? self.makeView(frame: frame)   // lämmitetty näkymä käyttöön (päätös 80)
            p.frame = frame
            p.layer.cornerRadius = radius
            p.accessibilityLabel = call.getString("title") ?? "YouTube"
            p.isHidden = false
            if p.superview == nil { host.insertSubview(p, aboveSubview: web) }
            p.loadHTMLString(self.page(id, api: api), baseURL: self.referrerBase)
            self.player = p
            self.videoId = id
            self.warmOnly = false
            call.resolve()
        }
    }

    @objc func move(_ call: CAPPluginCall) {
        guard let rect = frameFrom(call) else { call.reject("bad frame"); return }
        DispatchQueue.main.async {
            if let p = self.player, let frame = self.place(rect) { p.frame = frame }
            call.resolve()
        }
    }

    /// Piilotus päälle avautuvan HTML-ikkunan tai kortin animaation ajaksi; toisto jatkuu mykistettynä.
    @objc func visible(_ call: CAPPluginCall) {
        let on = call.getBool("on") ?? true
        DispatchQueue.main.async {
            self.player?.isHidden = !on
            call.resolve()
        }
    }

    /// Kortin sulku: soitin poistetaan (toisto loppuu).
    @objc func hide(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.player?.stopLoading()
            self.player?.configuration.userContentController.removeScriptMessageHandler(forName: "rv")
            self.player?.removeFromSuperview()
            self.player = nil
            self.videoId = nil
            self.warmOnly = false
            call.resolve()
        }
    }
}
