// Päätös 61 (18.11.2026): setAlertNames kirjoittaa nimitaulun ruutu -> nimet App Groupiin (Info.plist RVAppGroup),
// josta Notification Service Extension (ios/App/NotificationService) lukee sen ja lisää paikan nimen otsikkoon.
// Päätös 73 (21.11.2026): palautekategoria RV_FEEDBACK ja setCategory poistettu (revontulikysymys pois; käyttämätön jo
// päätöksestä 58). Vanhojen ilmoitusten painike avaa vain revontuliraportin (index.html notificationActionPerformed).
// Rekisteröinti MainViewControllerissa (MainViewController.swift).
import Foundation
import UserNotifications
import Capacitor

@objc(AlertActionsPlugin)
public class AlertActionsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AlertActionsPlugin"
    public let jsName = "AlertActions"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setAlertNames", returnType: CAPPluginReturnPromise)
    ]

    @objc func setAlertNames(_ call: CAPPluginCall) {
        guard let group = Bundle.main.object(forInfoDictionaryKey: "RVAppGroup") as? String, !group.isEmpty,
              let defaults = UserDefaults(suiteName: group) else {
            call.reject("App Group puuttuu")
            return
        }
        defaults.set(call.getString("json") ?? "{\"v\":1,\"cells\":{}}", forKey: "rv-alert-names")
        call.resolve()
    }
}
