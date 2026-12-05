# GD Dental Lab for Android

The Android project uses Capacitor 9.1 and bundles the shared React frontend from `Web/frontend`. `com.gddentallab.manager` is the provisional application ID. Confirm it before distributing a signed build.

## Build and run a debug build

Use Node.js 24 or later, JDK 21, Android SDK Platform 37.0, and Android SDK Build-Tools 36.0.0. For IDE builds, use Android Studio 2026.1.4 or later. For terminal builds, set `JAVA_HOME` and `ANDROID_HOME` to the JDK and SDK locations. Use an API 26 or newer device or emulator with a current WebView. [Capacitor environment setup](https://capacitorjs.com/docs/getting-started/environment-setup) · [Android runtime support](https://capacitorjs.com/docs/android)

Create `Web/frontend/.env.android.local` with the hosted Supabase URL and its publishable key. The existing hosted development configuration can supply those same two values. Use a sample account for the prototype.

From `Web/frontend`, install dependencies, build the frontend, and sync it into `Android/`.

```sh
npm ci
npm run android:sync
npx cap open android
```

Run the `app` configuration in Android Studio, or connect a device and run `npx cap run android` from `Web/frontend`. To assemble a debug APK from the terminal with the Android SDK and JDK configured, run `./gradlew :app:assembleDebug` from `Android/`. The APK goes to `Android/app/build/outputs/apk/debug/app-debug.apk`.

Repeat `npm run android:sync` after frontend changes. Sync regenerates the copied web assets and Capacitor configuration. Keep source edits in the React frontend or native Android project as appropriate.

## Case reminders

Open the app while signed in to sync open cases. If Android asks, allow notifications. The app schedules one **Cases due today** alert per due date, around 9:00 a.m. in the lab’s timezone. If you first sync a case due today after 9:00 a.m., the alert can appear during that sync. The phone schedules reminders from the last successful sync, so reopen the app to pick up changes made elsewhere. Signing out clears scheduled reminders.

## Prototype checks

- Sign in with a sample account and open Register, a case, and a doctor profile.
- From Android, request password recovery and verify that the email opens the hosted recovery page. The Create an account link also opens the hosted web app.
- Use Android Back to dismiss a dialog, return from inline Add doctor to the current intake draft, and confirm before leaving edited intake fields. Check Back with the keyboard open, then verify landscape and safe-area spacing on the pilot phone. Native owner invitations, draft recovery after app termination, and the signed pilot are tracked in [the project reference](../pr.md#android-implementation-plan).
- Sync an open sample case due today, allow notifications, and check the **Case reminders** channel on the phone. Check that a future synced reminder can arrive with the app closed, and that completing the last case due on a date or signing out clears the corresponding reminder.
