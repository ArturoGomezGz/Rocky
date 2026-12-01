// Service worker mínimo: habilita la instalación de la PWA.
// No cachea nada (en especial, ninguna respuesta de Supabase).
// TODO: Web Push (suscripción + evento "push") queda fuera del MVP.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {
  // Pasa directo a la red.
});
