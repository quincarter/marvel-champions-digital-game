import SwiftUI
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        AppViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// Capacitor's view controller with the app's own plugins: the ones that live in this target rather than in a Swift
/// package, which Capacitor does not find by itself.
class AppViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        // The media downloader (#1486): `src/platform/native-media.ts` talks to it as "MediaPacks".
        bridge?.registerPluginInstance(MediaPacksPlugin())
    }
}
