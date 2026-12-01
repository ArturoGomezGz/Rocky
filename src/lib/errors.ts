const MAP: [RegExp, (m: string) => string][] = [
  [/DOG_NOT_FOUND/, () => "No encontramos a este perro."],
  [/NOT_A_CARETAKER/, () => "No eres cuidador activo de este perro."],
  [
    /COOLDOWN_ACTIVE until (\S+ ?\S*)/,
    (m) => {
      const raw = m.match(/COOLDOWN_ACTIVE until (.+)/)?.[1]?.trim();
      const d = raw ? new Date(raw.replace(" ", "T")) : null;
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
  [/INVITATION_(NOT_FOUND|INVALID)/i, () => "La invitación no es válida."],
  [/INVITATION_EXPIRED/i, () => "La invitación expiró. Pide una nueva al dueño."],
  [/INVITATION_USED|ALREADY_USED/i, () => "Esta invitación ya fue usada."],
  [/ALREADY_OWNER/i, () => "Ya eres el dueño de este perro."],
  [/duplicate key|unique constraint|walks_one_active_per_dog|23505/i, () => "Ya hay un paseo en curso para este perro."],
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
