# Penny+ Share 6.1

Install as an update to Penny+ Share 5 or 6. The package and test signer are unchanged. Keep an export before updating. To review a SadaPay receipt share a screenshot from Photos or choose Settings → Import payment messages → Scan receipt screenshot. Confirm the date and amount. Cancel transfers between your own accounts. OCR can make mistakes. Never share OTPs or PINs.

Images are processed locally in memory, up to 8 MB. Entries are saved only after confirmation. The app does not scan messages in the background. Shared text and manually entered history remain available. The image recognition worker uses Tesseract.js-core LSTM and the English model from @tesseract.js-data/eng (4.0.0_best_int). Apache 2.0 license is in www/ocr/LICENSE.txt.

Build with Bash, zip, JDK 21, Android SDK 35 and Build Tools 35.0.0. Set ANDROID_HOME, KEYSTORE (absolute path to a single-key signing keystore) and PASS (its password) in the local environment and run bash build.sh. Output is in build/. Private keys are not included. A different signing key cannot update the installed test package.
