/* ==========================================================================
   HeartLink Customer Accounts — Isolated Secondary Firebase App
   Named App: "heartlinkUsers" (Project: heartlink-eg)
   IMPORTANT: Runs completely independently from the primary [DEFAULT] app
   (heart-link-e7e31-74eff) with zero interference or config modification.
   ========================================================================== */
(function (global) {
  "use strict";

  var USERS_APP_NAME = "heartlinkUsers";
  var USERS_ADMIN_EMAIL = "mostafa.abdulatti@gmail.com";
  var USERS_ADMIN_UID = "kvvU4rayWUeI3a4cG9vEp9HRwcV2";

  var usersFirebaseConfig = Object.freeze({
    apiKey: "AIzaSyBFILennh3V7klY4d8mvk7xw2fr3WAVB6s",
    authDomain: "heartlink-eg.firebaseapp.com",
    databaseURL: "https://heartlink-eg-default-rtdb.firebaseio.com",
    projectId: "heartlink-eg",
    storageBucket: "heartlink-eg.firebasestorage.app",
    messagingSenderId: "446149103549",
    appId: "1:446149103549:web:2ee1371294cda6586a4cd4"
  });

  function getUsersApp() {
    if (!global.firebase || typeof global.firebase.initializeApp !== "function") {
      throw new Error("Firebase SDK is unavailable.");
    }
    try {
      return global.firebase.app(USERS_APP_NAME);
    } catch (error) {
      return global.firebase.initializeApp(usersFirebaseConfig, USERS_APP_NAME);
    }
  }

  function getUsersAuth() {
    var app = getUsersApp();
    if (!app || typeof app.auth !== "function") {
      throw new Error("Firebase Auth SDK is unavailable.");
    }
    return app.auth();
  }

  function getUsersDatabase() {
    var app = getUsersApp();
    if (!app || typeof app.database !== "function") {
      throw new Error("Firebase Realtime Database SDK is unavailable.");
    }
    return app.database();
  }

  global.HEARTLINK_USERS_FIREBASE_CONFIG = usersFirebaseConfig;
  global.HEARTLINK_USERS_ADMIN_EMAIL = USERS_ADMIN_EMAIL;
  global.HEARTLINK_USERS_ADMIN_UID = USERS_ADMIN_UID;
  global.HeartLinkUsersFirebase = Object.freeze({
    appName: USERS_APP_NAME,
    adminEmail: USERS_ADMIN_EMAIL,
    adminUid: USERS_ADMIN_UID,
    config: usersFirebaseConfig,
    getApp: getUsersApp,
    getAuth: getUsersAuth,
    getDatabase: getUsersDatabase
  });
})(window);
