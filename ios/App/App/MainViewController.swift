// Sovelluksen pääkontrolleri: rekisteröi paikalliset lisäosat (SceneDelegate + Main.storyboard).
// 22.11.2026: siirretty LayerSheetPlugin.swiftistä, kun natiivi tasovalikko (kokeilu) poistettiin.
import Foundation
import UIKit
import Capacitor

class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(AlertActionsPlugin())   // hälytysten ilmoituskeskus ja paikannimet (päätökset 61, 62)
        bridge?.registerPluginInstance(YouTubePlayerPlugin())  // YouTube-soitin kamerakortissa (päätös 79)
        bridge?.registerPluginInstance(ManageSubscriptionsPlugin())  // Applen tilausten hallinta (päätös 95)
    }
}
