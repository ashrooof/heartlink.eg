(function (global) {
  "use strict";

  function initialize(appName) {
    if (!global.firebase || !global.firebase.initializeApp) {
      throw new Error("Firebase SDK is unavailable.");
    }

    var targetName = appName || "[DEFAULT]";
    try {
      return global.firebase.app(targetName);
    } catch (error) {
      if (targetName === "[DEFAULT]") {
        return global.firebase.initializeApp(global.HEARTLINK_FIREBASE_CONFIG);
      }
      return global.firebase.initializeApp(global.HEARTLINK_FIREBASE_CONFIG, targetName);
    }
  }

  function getDatabase(appName) {
    return initialize(appName || "[DEFAULT]").database();
  }

  global.HeartLinkFirebase = Object.freeze({ initialize: initialize, getDatabase: getDatabase });
})(window);
