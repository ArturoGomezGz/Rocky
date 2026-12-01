# Rocky Walks 🐾

PWA comunitaria para que vecinos de confianza paseen al perro de un dueño ausente y reciban un pago pequeño. Ver decisiones y alcance del MVP en [CLAUDE.md](./CLAUDE.md). La app **no mueve dinero**: es un libro de registro y el dueño paga por SPEI.

Stack: Next.js (App Router, TypeScript, Tailwind) + Supabase (Auth, Postgres, Storage, RLS). Mapas con Leaflet + OpenStreetMap.

## Desarrollo

```bash
npm install
cp .env.example .env.local   # completa NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY
npm run dev                  # http://localhost:3000
npm run lint
npm run build && npm start   # producción local; respeta $PORT (por defecto 3000)
```

Base de datos: migraciones en `supabase/migrations/` (ver `supabase/README.md`). Se necesitan los buckets privados `walk-photos` y `dog-photos`. En Supabase Auth, agrega `http://localhost:3000/auth/callback` y la URL de producción `/auth/callback` en *Redirect URLs*.

Notas: el GPS, la cámara y el Wake Lock requieren HTTPS (o `localhost`). La PWA se instala desde el navegador; el service worker solo se registra en producción y no cachea nada.

## Despliegue en Railway

1. Crea un proyecto en Railway y conecta este repositorio (Nixpacks detecta Next.js).
2. Variables de entorno (también necesarias en *build*, porque son `NEXT_PUBLIC_*`):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - Web Push: `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (también en *build*), `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `PUSH_DISPATCH_SECRET` (mismo valor que el secreto del Vault de Supabase, ver `supabase/README.md`)
3. Comandos: build `npm run build`, start `npm start` (ejecuta `next start -p ${PORT:-3000}`; Railway define `$PORT`).
4. Genera un dominio público en *Settings > Networking*.
5. En Supabase: *Authentication > URL Configuration*, pon el dominio de Railway como *Site URL* y añade `https://TU-DOMINIO/auth/callback` a *Redirect URLs*.

## Notificaciones (Web Push)

- Claves VAPID: `npx web-push generate-vapid-keys`; el secreto compartido es un valor aleatorio (`openssl rand -hex 32`).
- Flujo: triggers/cron en Postgres arman el aviso y lo envían (pg_net) a `POST /api/push/dispatch` (cabecera `x-push-secret`); el endpoint (runtime Node) cifra y envía con `web-push` y poda suscripciones muertas (404/410) con la RPC `prune_push_subscriptions`.
- Avisos: paseo iniciado (dueño y demás cuidadores), paseo terminado (dueño: monto y pantalla `/pagar/[walkId]`; cuidadores: "ya fue paseado"), perro listo para pasear y recordatorio (`ready_reminder_minutes` por perro, editable en ajustes), cancelación (avisa a cuidadores si el perro queda disponible). Sin avisos de "listo" entre 22:00 y 07:00 (CDMX) ni con límite diario alcanzado.
- Cada usuario activa/desactiva los avisos en `/perfil`. En iPhone/iPad solo funciona con la app instalada en la pantalla de inicio (iOS 16.4+). El service worker solo se registra en producción.

## Pendientes


- Comidas, chat, calificaciones y pagos integrados (fuera del MVP).
