# Rocky Walks (nombre provisional)

App comunitaria para que vecinos de confianza paseen al perro de un dueño ausente y reciban un pago pequeño. Objetivo social, no lucrativo: comisión mínima o nula.

## Decisiones tomadas
- **PWA** (no app nativa): sin costos de tiendas, instalable, web push.
- **Stack:** Next.js (App Router, TypeScript) + Supabase (Auth, Postgres, Storage, RLS) + Vercel. Plan gratuito.
- **Pagos:** la app **NO mueve ni custodia dinero** (custodiar fondos de terceros requiere autorización CNBV / Ley Fintech).
  - La app es un **libro de registro**: calcula lo ganado por paseo y lleva saldos.
  - El dueño paga directo por **SPEI** desde su banco (botones "Copiar CLABE" / "Marcar pagado"), al momento o en liquidación semanal.
  - Se guarda solo la **CLABE** del cuidador. Nunca datos de tarjeta.
  - Fase futura: Stripe Connect o Mercado Pago Marketplace.
- Montos en **centavos (integer)**. Zona horaria de negocio: `America/Mexico_City`.

## Conceptos
- **Dueño:** registra perro y reglas; invita a 4–5 cuidadores de confianza.
- **Cuidador:** cualquiera del grupo puede tomar la iniciativa de pasear (modelo colaborativo, sin turnos fijos).
- **Bolsa:** presupuesto mensual virtual del dueño (solo informativo, no es dinero real).

## Reglas por perro (configurables por el dueño)
- `rate_cents_per_minute` (ej. 200 = $2/min)
- `min_minutes` (paseo menor a esto no se paga, ej. 10)
- `max_minutes_per_walk` (tope cobrable por paseo, ej. 30)
- `max_minutes_per_day` (tope cobrable diario, ej. 60)
- `cooldown_minutes` (espera mínima entre paseos, ej. 180)

## MVP (enfoque: paseo)
1. Auth (magic link / teléfono) y perfil con CLABE.
2. Dueño: crear perro, reglas, invitar cuidadores (link de invitación).
3. Cuidador: ver estado del perro (último paseo, hace cuánto, si ya se puede pasear).
4. **Iniciar paseo:** cuenta 3‑2‑1 → foto (perro con correa) → arranca cronómetro + GPS.
5. **Terminar paseo:** foto final → guarda duración, distancia, ruta → calcula monto.
6. Cuidador ve "+$X ganados" y su saldo (pendiente / pagado).
7. Dueño recibe notificación con monto, "Copiar CLABE", "Marcar pagado".
8. Historial de paseos con fotos y mapa.

## Fuera del MVP (ideas anotadas)
- Comidas: aviso "Tengo hambre 🐶" según intervalo desde la última comida; tarifa fija por comida.
- Chat entre cuidadores.
- Calificaciones, búsqueda de cuidadores fuera del grupo.
- Pagos integrados (Stripe Connect / MP Marketplace).

## Consideraciones
- Menores de edad: no pueden tener cuenta de cobro; el usuario registrado debe ser un adulto (padre/tutor) que autorice y reciba el pago.
- Fotos en Supabase Storage (bucket privado `walk-photos`), acceso vía RLS.
- La lógica de reglas y montos vive en Postgres (funciones `start_walk` / `end_walk`), no en el cliente.

## Esquema
Ver `supabase/migrations/0001_init.sql`.
