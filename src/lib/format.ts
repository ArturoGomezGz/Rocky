export const TZ = "America/Mexico_City";

/** Reloj aislado (evita llamadas impuras directas en render). */
export function nowMs(): number {
  return Date.now();
}

export function formatMoney(cents: number | null | undefined): string {
  const v = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format((cents ?? 0) / 100);
  return `${v} MXN`;
}

export function formatDateTime(iso: string | Date): string {
  return new Intl.DateTimeFormat("es-MX", {
    timeZone: TZ,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function formatTime(iso: string | Date): string {
  return new Intl.DateTimeFormat("es-MX", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

export function formatDuration(seconds: number | null | undefined): string {
  const s = Math.max(0, Math.floor(seconds ?? 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

export function formatDistance(m: number | null | undefined): string {
  const v = m ?? 0;
  return v >= 1000 ? `${(v / 1000).toFixed(2)} km` : `${Math.round(v)} m`;
}

export function timeAgo(iso: string | Date, from: number = nowMs()): string {
  const diff = Math.max(0, from - new Date(iso).getTime());
  const min = Math.floor(diff / 60000);
  if (min < 1) return "hace un momento";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? "hace 1 día" : `hace ${d} días`;
}

function ymd(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/** Clave YYYY-MM-DD del día en hora de Ciudad de México. */
export function dayKey(d: string | Date): string {
  return ymd(new Date(d));
}

export function monthKey(d: string | Date): string {
  return ymd(new Date(d)).slice(0, 7);
}

export function centsFromPesos(v: string): number {
  return Math.round(parseFloat(v.replace(",", ".")) * 100);
}

export function pesosFromCents(c: number | null | undefined): string {
  return c == null ? "" : String(c / 100);
}
