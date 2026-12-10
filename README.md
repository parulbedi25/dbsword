# DB Sword — native Android prototype

DB Sword is a free, ad-free Kotlin Android app using native Android views. The Android app does not use a WebView or Capacitor. The previous web prototype remains in the repository but is not packaged into the app.

## Database connections

The native prototype includes local SQLite and an implementation of remote MySQL/MariaDB connections using MariaDB Connector/J. Tap **Connect MySQL / MariaDB** to enter a host, port, database, user and password, or use a URL such as `mysql://user:password@host:3306/database` or `jdbc:mariadb://user@host/database`. URL parameters and multiple hosts are not accepted. URL credentials take precedence; empty credentials fall back to the form fields. Credentials are not intentionally stored between sessions.

Direct connections require TLS with a trusted certificate matching the database hostname. For an SSH tunnel, enter the SSH host, port, user, password or private key, and the host's **SHA256 fingerprint**, obtained and verified independently (for example, from the server administrator). The app pins that fingerprint and rejects mismatches. SSH protects traffic to the SSH server; **the connection from the SSH server to the database is not encrypted by this app**. Use a trusted/private network for that leg. The DB host supplied in the form is resolved from the SSH server when tunnelling.

Queries run off the UI thread. Results show up to 500 rows; the Schema button lists tables and views. Use the connection dialog's **Use local SQLite** button to disconnect. The sample SQLite database persists locally.

**Important:** The native implementation and its JDBC/SSH libraries have not been built or tested on an Android device or against a live server in this environment. Connector compatibility, certificate handling and SSH key formats need real-device testing. Other requested features such as saved encrypted connections, exports, completion and AI are not yet implemented.

## Build a debug APK

Install Android Studio, Android SDK 34 and JDK 17. Open `android/` in Android Studio or run:

```sh
cd android
./gradlew testDebugUnitTest assembleDebug
```

The APK is expected at `android/app/build/outputs/apk/debug/app-debug.apk`. GitHub Actions can build and upload a debug artifact after the changes are pushed and its workflow succeeds. A debug build is for testing, not release.

This environment lacks the Android SDK and JDK, so no APK has been produced here.
