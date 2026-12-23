// swift-tools-version: 5.9
import PackageDescription

// Not the app: App.xcodeproj builds that. This only lets `swift test` run the media downloads' rules on a Mac with no
// simulator (ios-build.yml does, before it builds the app).
let package = Package(
    name: "MediaRules",
    platforms: [.macOS(.v13)],
    targets: [
        .target(
            name: "MediaRules",
            path: "App",
            exclude: ["Assets.xcassets", "Base.lproj", "Info.plist"],
            sources: ["MediaChunk.swift", "MediaRetry.swift", "MediaTransfers.swift"]
        ),
        .testTarget(name: "MediaRulesTests", dependencies: ["MediaRules"], path: "MediaRulesTests")
    ]
)
