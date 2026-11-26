// Päätös 95 (26.11.2026): "Hallitse tilausta" Aurora Atlas Pro -näkymässä avaa Applen tilausten hallintaikkunan
// sovelluksen sisällä (StoreKit 2 AppStore.showManageSubscriptions). TestFlightissa tilausta ei voi perua iPhonen
// Asetuksista, vain tästä ikkunasta. RevenueCat Capacitor 14.1 ei tarjoa tätä, siksi oma pieni lisäosa.
// Rekisteröinti MainViewControllerissa (MainViewController.swift). JS: ManageSubscriptions.show().
import Foundation
import UIKit
import StoreKit
import Capacitor

@objc(ManageSubscriptionsPlugin)
public class ManageSubscriptionsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ManageSubscriptionsPlugin"
    public let jsName = "ManageSubscriptions"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "show", returnType: CAPPluginReturnPromise)
    ]

    @objc func show(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let scene = self.bridge?.viewController?.view.window?.windowScene else {
                call.reject("Ikkunaa ei löytynyt")
                return
            }
            Task { @MainActor in
                do {
                    try await AppStore.showManageSubscriptions(in: scene)
                    call.resolve()
                } catch {
                    call.reject(error.localizedDescription)
                }
            }
        }
    }
}
