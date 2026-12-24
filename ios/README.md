# Nihongo jouzu for iOS

Native SwiftUI/UIKit shell around the existing HTTPS application, with a WKWebView and native iPhone haptics. Minimum iOS version: 16. No third-party packages or project generators required.

## Build and install

1. Install the full **Xcode** app on the Mac, launch it, and install an iOS platform/runtime when prompted. Command Line Tools alone cannot build this app.
2. Open `NihongoJouzu.xcodeproj` and select the shared `NihongoJouzu` scheme.
3. In **Signing & Capabilities**, select your Apple development team. Change `tech.amuru.nihongojouzu` if your team needs a different bundle identifier.
4. Select an iPhone simulator or a connected iPhone and Run. On a physical iPhone, enable Developer Mode if prompted.
5. Sign in with the same login used on the website (for example `amuru`). The app keeps its own session; Safari's session is not shared.

Once Xcode is installed, a simulator-only compile can also be run without signing:

```sh
xcodebuild -project ios/NihongoJouzu.xcodeproj -scheme NihongoJouzu \
  -configuration Debug -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath /tmp/nihongo-ios-build CODE_SIGNING_ALLOWED=NO build
```

## Progress and server

The initial URL in `LearningViewController.swift` is the primary deployment, `https://78-17-240-144.sslip.io/`, which currently has the latest lesson UI. This uses the same account/progress backend as `https://amuru.tech/nihongo`. To switch the app entry point after updating Hostinger, change `home` to that URL. The bridge and navigation policy derive the trusted origin from `home`.

Cookies and local web storage persist in WKWebsiteDataStore.default(). Local progress and server synchronization remain managed by the existing web app. Initial page loading requires a network connection; this is not a bundled offline course. No accounts are merged and no credentials are embedded.

## Native haptics

`Haptics.js` is injected before the page scripts and adapts existing `navigator.vibrate` calls:

- Sentence tile / matched pair: UISelectionFeedbackGenerator.
- Correct answer: UINotificationFeedbackGenerator success.
- Incorrect answer: UINotificationFeedbackGenerator error.

This works with the currently deployed web app without a website release. It is independent of the audio setting. Use the gear beside the exercise hearts or the native settings button in the web profile to toggle feedback or test it (the test respects the toggle). Actual tactile feedback must be checked on a compatible physical iPhone; the simulator cannot establish how it feels. Uses Apple's [feedback generators](https://developer.apple.com/documentation/uikit/uifeedbackgenerator).

Only main-frame messages from the configured HTTPS origin are accepted. External HTTP(S) links open outside the app. The handler holds the view controller weakly, and limits rapid feedback. Backup exports open the native share sheet; file imports use WebKit's file picker.

## Validation and remaining device checks

```sh
node --test tools/ios-haptics.test.js tools/course.test.js tools/backup.test.js
plutil -lint ios/NihongoJouzu.xcodeproj/project.pbxproj
```

Before distribution, build with Xcode and test login, persistent session after relaunch, progress sync with the website, correct/incorrect answers, sentence tiles, haptics with sound off, haptics toggle, export/import, connection failure/retry, and layout on iPhone/iPad. Add a final app icon and complete signing/distribution configuration before TestFlight/App Store release.

On 2026-11-30 both the iOS Simulator and physical-device (iphoneos) Debug builds succeeded with Xcode 26.6 (17F113), without code signing. Simulator UI verification, a signed device installation, and physical-device haptics verification are still pending. If Command Line Tools remains the selected developer directory, prefix the build command with `DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer`.
