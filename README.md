# Penny+

An offline Android expense tracker for PKR payments. Record spending, review monthly totals and assign a purpose to each payment.

| Edition | Payment input | Android SDK for builds |
| --- | --- | --- |
| [Share 6.1](Share/) | Manual entries, shared payment text and on-device SadaPay receipt scanning | 35 |
| [Auto 7](Plus/) | Manual entries, shared payment text and opt-in notification capture | 36 |

The editions use separate wallets. To transfer records, export a Penny CSV and import it once in the other edition. Keep exports private.

## Build

Use Linux, JDK 21, Bash, zip, Android SDK Platform and matching Build Tools (35.0.0 for Share or 36.0.0 for Auto). Set ANDROID_HOME, KEYSTORE (an absolute path to your own single-key signing keystore) and PASS (its password) in your local environment. Never commit signing credentials.

```sh
bash Share/build.sh
bash Plus/build.sh
```

Each script generates a signed APK in its own build directory. Android updates require the original signing key. Keep a backup of the wallet before changing installations.

## Run the checks

Run from the repository root. The Java tests use org.json 20240303. Set JSON_JAR to the absolute path of that jar.

```sh
bash tests/java.sh
node --test tests/penny.test.cjs
python tests/plus_ui.py
python tests/share_ui.py
```

UI tests use Python Playwright with Chromium and a simulated Android bridge. Real wallet notification formats and Android permission behavior require device testing.

## Privacy and limitations

Neither edition requests internet or SMS inbox access. Auto needs broad Android notification access for its optional listener. It stores parsed transaction details locally. Review inferred categories and possible duplicates. Transfers between your own accounts may count as spending. Device security policies may block installation of Auto. Keep Play Protect enabled.

The fonts, Lucide icons and bundled OCR assets have their own license notices under the web assets directories.
