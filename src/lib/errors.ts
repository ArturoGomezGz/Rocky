const MAP: [RegExp, (m: string) => string][] = [
  [/NOT_AUTHENTICATED/, () => "Tu sesión expiró. Vuelve a iniciar sesión."],
  [/PHOTO_REQUIRED/, () => "Falta la foto del perro."],
  [/DOG_NOT_FOUND/, () => "No encontramos a este perro."],
  [/NOT_A_CARETAKER/, () => "No eres cuidador activo de este perro."],
  [/NOT_A_MEMBER/, () => "No perteneces al grupo de este perro."],
  [/NOT_OWNER/, () => "Solo el dueño del perro puede hacer esto."],
  [/WALK_IN_PROGRESS/, () => "Ya hay un paseo en curso para este perro."],
  [
    /COOLDOWN_ACTIVE until (\S+ ?\S*)/,
    (m) => {
      const raw = m.match(/COOLDOWN_ACTIVE until (.+)/)?.[1]?.trim();
      // Postgres: "2026-12-01 08:36:14.458622+00" -> ISO con offset completo
      const iso = raw?.replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00").replace(/(\.\d{3})\d+/, "$1");
      const d = iso ? new Date(iso) : null;
      if (d && !isNaN(d.getTime())) {
        const t = new Intl.DateTimeFormat("es-MX", {
          timeZone: "America/Mexico_City",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }).format(d);
        return `Todavía no toca pasear: el siguiente paseo se puede iniciar a las ${t}.`;
      }
      return "Todavía no toca pasear: el perro está en tiempo de espera.";
    },
  ],
  [/COOLDOWN_ACTIVE/, () => "Todavía no toca pasear: el perro está en tiempo de espera."],
  [/DAILY_LIMIT_REACHED/, () => "Este perro ya alcanzó su límite de paseo de hoy."],
  [/WALK_NOT_FOUND/, () => "No encontramos ese paseo en curso."],
  [/CANNOT_MARK_PAID/, () => "No se pudo marcar como pagado."],
  [/INVALID_PROOF_PATH/, () => "El comprobante no es válido. Vuelve a adjuntarlo."],
  [/INVITATION_NOT_FOUND/, () => "La invitación no es válida."],
  [/INVITATION_EXPIRED/, () => "La invitación expiró. Pide una nueva al dueño."],
  [/INVITATION_USED/, () => "Esta invitación ya fue usada."],
  [/OWNER_CANNOT_ACCEPT/, () => "Eres el dueño de este perro: no puedes aceptar tu propia invitación."],
  [/walks_one_active_per_dog|23505/i, () => "Ya hay un paseo en curso para este perro."],
  [/Payload too large|exceeded the maximum allowed size|too large/i, () => "La foto es demasiado grande (máx. 5 MB)."],
  [/mime type|not supported/i, () => "Formato de foto no permitido (usa JPG, PNG o WebP)."],
  [/clabe/i, () => "La CLABE debe tener exactamente 18 dígitos."],
  [/row-level security|permission denied|42501/i, () => "No tienes permiso para hacer esto."],
  [/Failed to fetch|NetworkError|Load failed/i, () => "Sin conexión. Revisa tu internet e inténtalo de nuevo."],
  [/Invalid login|invalid_credentials/i, () => "No pudimos iniciar sesión."],
  [/rate limit|too many/i, () => "Demasiados intentos. Espera un momento e inténtalo otra vez."],
];

export function friendlyError(err: unknown): string {
  let msg = "";
  if (typeof err === "string") msg = err;
  else if (err && typeof err === "object") {
    const e = err as { message?: string; details?: string; code?: string };
    msg = [e.message, e.details, e.code].filter(Boolean).join(" ");
  }
  for (const [re, fn] of MAP) if (re.test(msg)) return fn(msg);
  return "Algo salió mal. Inténtalo de nuevo.";
}

export function geoErrorMessage(code: number): string {
  if (code === 1) return "Permiso de ubicación denegado. Actívalo para registrar la ruta.";
  if (code === 2) return "No se pudo obtener la ubicación.";
  return "La ubicación tardó demasiado en responder.";
}
