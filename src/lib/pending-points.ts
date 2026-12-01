import type { TablesInsert } from "@/lib/database.types";

/** Puntos GPS aún no enviados, guardados en localStorage para recuperarlos si se cierra la app. */
export type PendingPoint = TablesInsert<"walk_points">;

const key = (walkId: string) => `rocky:pending-points:${walkId}`;

export function loadPending(walkId: string): PendingPoint[] {
  try {
    const raw = localStorage.getItem(key(walkId));
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? (arr as PendingPoint[]) : [];
  } catch {
    return [];
  }
}

export function savePending(walkId: string, rows: PendingPoint[]): void {
  try {
    if (rows.length === 0) localStorage.removeItem(key(walkId));
    else localStorage.setItem(key(walkId), JSON.stringify(rows));
  } catch {
    // almacenamiento no disponible o lleno: se sigue solo con memoria
  }
}

export function clearPending(walkId: string): void {
  savePending(walkId, []);
}
