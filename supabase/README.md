# Supabase · Rocky Walks

- Proyecto: `rocky-walks`, ref/id `igadprkxpgypgqnlrnnw`, región us-east-1
- URL: https://igadprkxpgypgqnlrnnw.supabase.co
- Migraciones: `migrations/0001`..`0010` (ya aplicadas en el proyecto).

## Auth
- Trigger `on_auth_user_created` crea `profiles` (full_name = metadata `full_name`, o email/teléfono).
- Configurar en Dashboard > Auth > URL Configuration: Site URL y Redirect URLs (magic link).

## RPCs (todas solo `authenticated`; los errores llegan en `error.message`)
| Firma | Retorna | Errores |
|---|---|---|
| `start_walk(p_dog uuid, p_photo_path text)` | walks | NOT_AUTHENTICATED, PHOTO_REQUIRED, DOG_NOT_FOUND, NOT_A_CARETAKER, WALK_IN_PROGRESS, `COOLDOWN_ACTIVE until <timestamptz>`, DAILY_LIMIT_REACHED |
| `end_walk(p_walk uuid, p_photo_path text, p_distance_m int)` | walks | NOT_AUTHENTICATED, PHOTO_REQUIRED, WALK_NOT_FOUND |
| `cancel_walk(p_walk uuid)` | walks | NOT_AUTHENTICATED, WALK_NOT_FOUND (solo el paseador, en curso) |
| `mark_walk_paid(p_walk uuid, p_proof_path text default null)` | void | NOT_AUTHENTICATED, CANNOT_MARK_PAID (no dueño / no pendiente), INVALID_PROOF_PATH |
| `mark_walks_paid(p_walks uuid[], p_proof_path text default null)` | int (paseos pagados) | igual; atómico (si uno falla se revierte todo). Con comprobante, todos los paseos deben ser del mismo perro |
| `create_invitation(p_dog uuid)` | uuid token | NOT_AUTHENTICATED, NOT_OWNER |
| `accept_invitation(p_token uuid)` | uuid dog_id | NOT_AUTHENTICATED, INVITATION_NOT_FOUND, INVITATION_USED, INVITATION_EXPIRED, OWNER_CANNOT_ACCEPT |
| `get_dog_status(p_dog uuid)` | jsonb | NOT_AUTHENTICATED, NOT_A_MEMBER, DOG_NOT_FOUND |
| `get_dog_members(p_dog uuid)` | table(user_id, full_name, role, status) | NOT_AUTHENTICATED, NOT_A_MEMBER |

`get_dog_status` devuelve: `dog_id, dog_active, last_walk{id,ended_at,walker_id,walker_name,amount_cents,billable_minutes}|null,
active_walk{id,started_at,walker_id,walker_name,is_mine}|null, next_allowed_at (fin de cooldown, null si nunca hubo paseo),
cooldown_active, used_minutes_today, remaining_minutes_today (America/Mexico_City), can_walk`.

`get_dog_members` expone nombres sin CLABE/teléfono (los cuidadores no pueden leer perfiles ajenos; solo el dueño ve el perfil de sus cuidadores y viceversa).

Invitaciones: el dueño puede usar `create_invitation` o insertar en `invitations` directo (RLS). Un token es de un solo uso y expira a los 7 días.
Solo cuidadores activos pasean; el dueño no. Escrituras en `walks` solo vía RPC. Helpers de RLS viven en el schema `private`.

## Storage (buckets privados, 5 MB)
- `walk-photos`: `{dog_id}/{walk_id}/start.jpg|end.jpg`. Lectura e inserción: miembros del perro.
- `dog-photos`: `{dog_id}/<archivo>`. Lectura: miembros. Escritura/borrado: dueño.
- `payment-proofs` (jpeg/png/webp/pdf, 0010): `{dog_id}/{uuid}/comprobante.jpg|pdf`. Subir y borrar: solo el dueño del perro. Leer: el dueño y el cuidador (`walks.walker_id`) de un paseo cuyo `payment_proof_path` sea ese archivo (`private.can_read_proof`). Las RPCs de pago validan que la ruta empiece con el `dog_id` de los paseos y que el objeto exista. `walks.payment_proof_path` guarda la ruta.
- Aviso push al pagar (`private.notify_paid`, llamado desde `mark_walks_paid`): "Te pagaron $X por pasear a <perro>" (indica si incluye comprobante); una sola notificación por cuidador con el total; abre `/paseos/<id>` (o `/ganancias` si fueron varios).
- No hay política de borrado en `walk-photos`: las fotos de paseos no se pueden borrar desde el cliente (ni por SQL: `storage.protect_delete`).
- El primer segmento de la ruta debe ser el `dog_id`. Usar URLs firmadas (`createSignedUrl`).

## Notificaciones push (0007-0009)
- Extensiones `pg_net` y `pg_cron`. Tablas: `public.push_subscriptions` (RLS: cada usuario ve/borra las suyas; altas con `register_push_subscription(endpoint, p256dh, auth, user_agent)`), `private.app_config` (`app_base_url`; opcionales `quiet_start`/`quiet_end`, por defecto 22 y 7 CDMX), `private.dog_notice_state` (qué aviso "listo"/recordatorio ya se envió por ventana = último paseo completado).
- Columnas nuevas: `profiles.notify_ready` (avisos "listo", default true), `dogs.ready_reminder_minutes` (default 60, null = sin recordatorio).
- Triggers en `walks`: `walks_push_started` (insert), `walks_push_status` (in_progress -> completed/cancelled). Fallan en silencio (warning) y pg_net es asíncrono: `start_walk`/`end_walk` nunca se rompen. Cron `push-ready-notices` (cada 5 min) llama `private.process_ready_notices()`.
- Secreto compartido (NO está en migraciones): créalo una vez con
  `select vault.create_secret('<hex aleatorio>', 'push_dispatch_secret');` y pon el mismo valor en `PUSH_DISPATCH_SECRET` de la app. Para rotarlo: `vault.update_secret(...)` + variable de entorno.
- URL de la app: `update private.app_config set value = 'https://...' where key = 'app_base_url';`
- `prune_push_subscriptions(p_secret, p_endpoints text[])`: la llama el endpoint con el secreto (ejecutable por anon, protegida por el secreto; el advisor lo marca como WARN a propósito). `pg_net` queda instalado en `public` (no es reubicable).
- Depuración: `select * from net._http_response order by id desc;` y `select * from cron.job_run_details order by start_time desc;`
