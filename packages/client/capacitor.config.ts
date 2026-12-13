import type { CapacitorConfig } from "@capacitor/cli";

/**
 * The mobile shell (iOS/Android). It wraps the same `dist/` a web deploy
 * serves; Tauri wraps it for desktop (`src-tauri/`). Card art is already in
 * that `dist/` (`vite-card-art.ts` bundles it at build time), so it needs
 * nothing here. The dev server's `/api/marvelcdb-import/*` route is the one
 * thing neither shell has, so deck import goes to MarvelCDB through native
 * HTTP instead — see `src/platform/`.
 */
const config: CapacitorConfig = {
  appId: "com.quincarter.marvelchampions",
  appName: "Marvel Champions",
  webDir: "dist",
  backgroundColor: "#0e0c0a",
  ios: {
    // The canvas draws edge to edge; safe-area insets are the scene layout's job.
    contentInset: "never",
  },
  android: {
    // The app's page is https://localhost, from which a LAN game's server (#956) or a room server at home is "insecure
    // content": both are plain http:// on the player's own network (with res/xml/network_security_config.xml).
    allowMixedContent: true,
    buildOptions: {
      releaseType: "APK",
      signingType: "apksigner",
    },
  },
  plugins: {
    SystemBars: {
      // Light clock and battery icons: the game is dark under the bars whatever theme the phone is in. On iOS the
      // app's own dark style (Info.plist) does it: SwiftUI doesn't ask Capacitor's view for a status bar style.
      style: "DARK",
    },
    App: {
      // `@capacitor/app` (App Links, #863) adds its own handler to Android's back dispatcher. Capacitor loads it after
      // the app's own plugins, so it sits on top and takes every back, which then only steps back the webview's
      // history and does nothing in the game (#998). Off, back reaches the game's `BackGesture` plugin (#480).
      disableBackButtonHandler: true,
    },
  },
};

export default config;
