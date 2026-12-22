import SwiftUI
import Capacitor

@main
struct CapacitorApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var appDelegate

    var body: some Scene {
        WindowGroup {
            CapacitorView()
                .ignoresSafeArea()
                .onOpenURL { url in
                    if url.isFileURL {
                        openFile(url)
                    } else {
                        SceneDelegateProxy.shared.handle(openURL: url)
                    }
                }
                .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
                    SceneDelegateProxy.shared.handle(userActivity: activity)
                }
        }
    }

    /// A replay file opened from Files, AirDrop or another app. iOS lends the app the original, which the webview may not
    /// read, so the page is given a copy (src/platform/opened-file.ts). Each copy has a name of its own: the page
    /// takes a repeated address for a file it has already opened.
    private func openFile(_ url: URL) {
        // Off the main thread: a file in iCloud Drive may have to download first.
        DispatchQueue.global(qos: .userInitiated).async {
            let opened = copyOf(url) ?? url
            DispatchQueue.main.async {
                SceneDelegateProxy.shared.handle(openURL: opened)
            }
        }
    }

    private func copyOf(_ url: URL) -> URL? {
        let lent = url.startAccessingSecurityScopedResource()
        defer { if lent { url.stopAccessingSecurityScopedResource() } }
        let copy = FileManager.default.temporaryDirectory
            .appendingPathComponent(UUID().uuidString)
            .appendingPathExtension("mcreplay")
        var copied = false
        NSFileCoordinator().coordinate(readingItemAt: url, options: .withoutChanges, error: nil) { readable in
            copied = (try? FileManager.default.copyItem(at: readable, to: copy)) != nil
        }
        return copied ? copy : nil
    }
}
