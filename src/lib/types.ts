import type { Tables, Enums } from "@/lib/database.types";

// Tipos derivados de la BD real (database.types.ts). Aquí solo alias y tipos de UI.
export type WalkStatus = Enums<"walk_status">;
export type PaymentStatus = Enums<"payment_status">;
export type CaretakerStatus = Enums<"caretaker_status">;

export type Profile = Tables<"profiles">;
export type Dog = Tables<"dogs">;
export type Walk = Tables<"walks">;
export type WalkPoint = Tables<"walk_points">;
export type Balance = Tables<"walker_balances">;

/** Fila de get_dog_members(p_dog). */
export interface Member {
  user_id: string;
  full_name: string;
  role: "owner" | "caretaker" | string;
  status: CaretakerStatus;
}

/** Respuesta (jsonb) de get_dog_status(p_dog). */
export interface DogStatusRaw {
  dog_id: string;
  dog_active: boolean;
  last_walk: {
    id: string;
    ended_at: string | null;
    walker_id: string;
    walker_name: string | null;
    amount_cents: number | null;
    billable_minutes: number | null;
  } | null;
  active_walk: {
    id: string;
    started_at: string;
    walker_id: string;
    walker_name: string | null;
    is_mine: boolean;
  } | null;
  next_allowed_at: string | null;
  cooldown_active: boolean;
  used_minutes_today: number;
  remaining_minutes_today: number;
  can_walk: boolean;
}

/** Estado del perro ya listo para la UI. */
export interface DogStatus extends DogStatusRaw {
  reason: string | null;
}
