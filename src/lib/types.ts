export type WalkStatus = "in_progress" | "completed" | "cancelled";
export type PaymentStatus = "not_billable" | "pending" | "paid";
export type CaretakerStatus = "invited" | "active" | "removed";

export interface Profile {
  id: string;
  full_name: string;
  phone: string | null;
  clabe: string | null;
  created_at: string;
}

export interface Dog {
  id: string;
  owner_id: string;
  name: string;
  photo_path: string | null;
  notes: string | null;
  rate_cents_per_minute: number;
  min_minutes: number;
  max_minutes_per_walk: number;
  max_minutes_per_day: number;
  cooldown_minutes: number;
  monthly_budget_cents: number | null;
  active: boolean;
  created_at: string;
}

export interface Walk {
  id: string;
  dog_id: string;
  walker_id: string;
  status: WalkStatus;
  started_at: string;
  ended_at: string | null;
  start_photo_path: string;
  end_photo_path: string | null;
  duration_seconds: number | null;
  distance_m: number | null;
  billable_minutes: number | null;
  amount_cents: number | null;
  rate_snapshot: number | null;
  payment: PaymentStatus | null;
  paid_at: string | null;
}

export interface WalkPoint {
  walk_id: string;
  recorded_at: string;
  lat: number;
  lng: number;
  accuracy_m: number | null;
}

export interface Caretaker {
  dog_id: string;
  user_id: string;
  status: CaretakerStatus;
  created_at: string;
  profile?: { full_name: string; phone: string | null } | null;
}

export interface Balance {
  dog_id: string;
  walker_id: string;
  pending_cents: number;
  paid_cents: number;
  walks_count: number;
}

export interface DogStatus {
  inProgress: Walk | null;
  lastWalk: Walk | null;
  nextAllowedAt: Date | null;
  usedTodayMinutes: number;
  remainingTodayMinutes: number;
  canWalk: boolean;
  reason: string | null;
}
