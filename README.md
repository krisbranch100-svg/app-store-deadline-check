# App store deadline check

Find out which App Store and Google Play rules will block your next app update.

**Use it: https://krisbranch100-svg.github.io/app-store-deadline-check/**

Drop in `package.json`, `app.json`, `eas.json`, `build.gradle`, `Podfile`, or a finished `.aab` or `.apk`. The check runs in your browser and nothing is uploaded.

## What it checks

- Android target API level
- 16 KB memory page support, by reading every 64-bit library in the build
- Google Play Billing Library version
- Xcode version and minimum iOS version
- Whether an Apple privacy manifest is present

It also lists the account tasks you need to confirm yourself, such as trader status and age ratings.

## Limits

It doesn't read `app.config.js`, see your store accounts, or cover every store policy. Rules were last checked on December 25, 2026. Each result links to its source.

Found a wrong result? Open an issue with the rule name. Don't attach private project files.

Not affiliated with Apple or Google.
