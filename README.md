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
3. Comandos: build `npm run build`, start `npm start` (ejecuta `next start -p ${PORT:-3000}`; Railway define `$PORT`).
4. Genera un dominio público en *Settings > Networking*.
5. En Supabase: *Authentication > URL Configuration*, pon el dominio de Railway como *Site URL* y añade `https://TU-DOMINIO/auth/callback` a *Redirect URLs*.

## Pendientes

- TODO: notificaciones push (suscripción Web Push + evento `push` en `public/sw.js`).
- Comidas, chat, calificaciones y pagos integrados (fuera del MVP).
