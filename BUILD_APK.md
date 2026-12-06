# CALIZ: go live, then build the Play Store app

## 1. Turn on real login (Firebase, free tier)
1. console.firebase.google.com > Add project.
2. Build > Authentication > Get started > enable **Email/Password** (and **Google** if you want it).
3. Build > Firestore Database > Create (production mode), then set these rules so users only touch their own data:

       rules_version = '2';
       service cloud.firestore { match /databases/{db}/documents {
         match /users/{uid} { allow read, write: if request.auth != null && request.auth.uid == uid; }
       }}

4. Project settings > Your apps > add a **Web app**, copy the config into `firebase-config.js`.
5. Authentication > Settings > Authorized domains: add the domain where you host the site.
Until step 4 is done the app uses the on-device demo login.

## 2. Host the website
Upload this folder to Firebase Hosting, Netlify or GitHub Pages (HTTPS is required for the installable web app).

## 3. Build the Android app (Capacitor)
Needs Node 18+, Android Studio, JDK 17.

    mkdir caliz-app && cd caliz-app && npm init -y
    npm i @capacitor/core @capacitor/cli @capacitor/android
    npx cap init CALIZ com.yourname.caliz --web-dir=www
    mkdir www && cp ../caliz/* www/
    npx cap add android && npx cap sync && npx cap open android

Android Studio: Build > Build APK(s) to test on a phone. For the store: Build > Generate Signed Bundle (AAB).
Set your app icon via Right-click res > New > Image Asset (use icon.svg).

## 4. Play Store checklist
- Google Play developer account ($25 one time).
- Privacy policy URL (required because you collect emails).
- Screenshots (phone), 512px icon, 1024x500 feature graphic, short and long description.
- Data safety form: declare email and name collected for account sign-in.
- **Google sign-in inside the app:** the popup does not work in an Android WebView, so the button is hidden in the app. Email sign-in works. To add Google there, use the @capacitor-firebase/authentication plugin and add your app's SHA-1 key in Firebase.
