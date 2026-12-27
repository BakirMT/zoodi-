importScripts("https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js");

/* ZOODI Collection — Safe Network-Only API Service Worker
 * Keeps inventory, prices, Tags, Settings, Orders, Auth, Cloudinary, OneSignal, and /admin
 * strictly live from the network while enabling PWA installability and Web Push.
 */

const STATIC_CACHE = "zoodi-static-v2";
const STATIC_ASSETS = [
  "/manifest.json",
  "/favicon.svg",
  "/favicon.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

const NEVER_CACHE_HOSTS = [
  "script.google.com",
  "script.googleusercontent.com",
  "identitytoolkit.googleapis.com",
  "securetoken.googleapis.com",
  "firestore.googleapis.com",
  "firebaseio.com",
  "firebaseapp.com",
  "res.cloudinary.com",
  "api.cloudinary.com",
  "onesignal.com",
];

function shouldBypassCompletely(request) {
  if (request.method !== "GET") return true;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return true;
  }

  // Never intercept or cache /admin routes
  if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) {
    return true;
  }

  // Never intercept or cache Google Sheets, Firebase Auth/Firestore, or Cloudinary
  if (
    NEVER_CACHE_HOSTS.some(
      (host) => url.hostname === host || url.hostname.endsWith(`.${host}`)
    )
  ) {
    return true;
  }

  // Never cache Firebase helper endpoints on other Google hosts
  if (
    url.hostname.endsWith(".googleapis.com") &&
    !url.pathname.includes("/css2")
  ) {
    return true;
  }

  return false;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== STATIC_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  // Strictly network-only pass-through for POSTs, APIs, Auth, Cloudinary, and /admin
  if (shouldBypassCompletely(request)) {
    return;
  }

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Cache-first ONLY for immutable branding icons & manifest
  if (
    url.origin === self.location.origin &&
    STATIC_ASSETS.includes(url.pathname)
  ) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              caches
                .open(STATIC_CACHE)
                .then((cache) => cache.put(request, copy))
                .catch(() => undefined);
            }
            return response;
          })
      )
    );
    return;
  }

  // Everything else (HTML, JS, CSS, storefront data) always hits the live network
  event.respondWith(fetch(request));
});
