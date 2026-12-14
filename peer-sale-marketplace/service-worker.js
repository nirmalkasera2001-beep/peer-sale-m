const CACHE_NAME = "hostel-stuff-v36"

const STATIC_FILES = [
  "/",
  "/manifest.json",
  "/css/styles.css",
  "/js/firebase.js",
  "/js/admin.js",
  "/js/publish.js",
  "/js/utils.js",
  "/js/views.js",
  "/js/app.js",
  "/icons/icon-192.png",
  "/icons/icon-512.png"
];

// Install
self.addEventListener("install", (event) => {
  self.skipWaiting();

  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(STATIC_FILES))
  );
});

// Activate
self.addEventListener("activate", (event) => {

  event.waitUntil(

    caches.keys().then(keys =>
      Promise.all(
        keys.map(key => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      )
    )

  );

  self.clients.claim();

});

// Fetch (Network First)
self.addEventListener("fetch", (event) => {

  if (
    event.request.method !== "GET" ||
    !event.request.url.startsWith(self.location.origin)
  ) {
    return;
  }

  event.respondWith(

    fetch(event.request)

      .then(response => {

        const copy = response.clone();

        caches.open(CACHE_NAME).then(cache => {
          cache.put(event.request, copy);
        });

        return response;

      })

      .catch(() => {

        return caches.match(event.request);

      })

  );

});