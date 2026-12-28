importScripts("https://www.gstatic.com/firebasejs/12.18.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/12.18.0/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyBBYpu3BKSSXEW9r213Jy3kClfiCS2P1VU",
  authDomain: "funchinese-735a4.firebaseapp.com",
  projectId: "funchinese-735a4",
  storageBucket: "funchinese-735a4.firebasestorage.app",
  messagingSenderId: "62617222895",
  appId: "1:62617222895:web:c253a4084ea25b6452251a",
  measurementId: "G-EBYSV08CLE",
});

const messaging = firebase.messaging();
const registrationPath = new URL(self.registration.scope).pathname.replace(/\/$/, "");
const appBasePath = registrationPath === "" ? "" : registrationPath;

function appPath(path) {
  if (!path.startsWith("/") || path.startsWith("//")) return null;
  if (!appBasePath || path === appBasePath || path.startsWith(`${appBasePath}/`)) {
    return path;
  }
  return path === "/" ? appBasePath : `${appBasePath}${path}`;
}

function notificationLink(value) {
  try {
    const candidate = new URL(value || "/home/student", self.location.origin);
    if (candidate.origin !== self.location.origin) throw new Error("Cross-origin notification link");
    const path = appPath(`${candidate.pathname}${candidate.search}${candidate.hash}`);
    if (!path) throw new Error("Invalid notification link");
    return new URL(path, self.location.origin).href;
  } catch {
    return new URL(appPath("/home/student"), self.location.origin).href;
  }
}

messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || "FunChinese";
  self.registration.showNotification(title, {
    body: payload.notification?.body || "Bạn có thông báo mới.",
    icon: appPath("/favicon.ico"),
    data: { link: notificationLink(payload.data?.link) },
  });
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow(notificationLink(event.notification.data?.link)));
});
