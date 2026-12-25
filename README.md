# App store deadline check

Find out which App Store and Google Play rules will block your next app update.

**Use it: https://krisbranch100-svg.github.io/app-store-deadline-check/**

Drop in `package.json`, `app.json`, `eas.json`, `build.gradle`, `Podfile`, or a finished `.aab` or `.apk`. The check runs in your browser and nothing is uploaded.

## Run it on every build

Add this file to your project as `.github/workflows/store-deadlines.yml`:

```yaml
name: Store deadlines
on:
  push:
  schedule:
    - cron: '23 14 * * 1' # every Monday
permissions:
  contents: read
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: krisbranch100-svg/app-store-deadline-check@v1
```

The run fails when a rule already in force would block your update. Rules with a future date show as warnings. The full list appears on the run's summary page.

To check 16 KB memory pages, the action needs a finished build. If your workflow makes one, pass it in after the build step:

```yaml
      - uses: krisbranch100-svg/app-store-deadline-check@v1
        with:
          build: android/app/build/outputs/bundle/release/app-release.aab
```

| Input | Default | What it does |
| --- | --- | --- |
| `path` | `.` | Folder that holds your app's `package.json` or Gradle files |
| `build` | none | One or more `.aab` or `.apk` files, one per line |
| `fail-on` | `in-force` | `in-force`, `upcoming` (also fails on future deadlines) or `never` |

Outputs: `blocked` and `upcoming`, the number of rules in each group.

The action only reads files. It makes no network requests and has no dependencies.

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

## Support, privacy and licence

- **Support:** open an [issue](https://github.com/krisbranch100-svg/app-store-deadline-check/issues).
- **Privacy:** nothing is collected. See [PRIVACY.md](PRIVACY.md).
- **Licence:** [MIT](LICENSE).

Not affiliated with Apple or Google.
