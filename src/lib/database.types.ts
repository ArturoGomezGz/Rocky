export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      dog_caretakers: {
        Row: {
          created_at: string
          dog_id: string
          status: Database["public"]["Enums"]["caretaker_status"]
          user_id: string
        }
        Insert: {
          created_at?: string
          dog_id: string
          status?: Database["public"]["Enums"]["caretaker_status"]
          user_id: string
        }
        Update: {
          created_at?: string
          dog_id?: string
          status?: Database["public"]["Enums"]["caretaker_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dog_caretakers_dog_id_fkey"
            columns: ["dog_id"]
            isOneToOne: false
            referencedRelation: "dogs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dog_caretakers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dogs: {
        Row: {
          active: boolean
          cooldown_minutes: number
          created_at: string
          id: string
          max_minutes_per_day: number
          max_minutes_per_walk: number
          min_minutes: number
          monthly_budget_cents: number | null
          name: string
          notes: string | null
          owner_id: string
          photo_path: string | null
          rate_cents_per_minute: number
          ready_reminder_minutes: number | null
        }
        Insert: {
          active?: boolean
          cooldown_minutes?: number
          created_at?: string
          id?: string
          max_minutes_per_day?: number
          max_minutes_per_walk?: number
          min_minutes?: number
          monthly_budget_cents?: number | null
          name: string
          notes?: string | null
          owner_id: string
          photo_path?: string | null
          rate_cents_per_minute?: number
          ready_reminder_minutes?: number | null
        }
        Update: {
          active?: boolean
          cooldown_minutes?: number
          created_at?: string
          id?: string
          max_minutes_per_day?: number
          max_minutes_per_walk?: number
          min_minutes?: number
          monthly_budget_cents?: number | null
          name?: string
          notes?: string | null
          owner_id?: string
          photo_path?: string | null
          rate_cents_per_minute?: number
          ready_reminder_minutes?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "dogs_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      invitations: {
        Row: {
          dog_id: string
          expires_at: string
          token: string
          used_at: string | null
          used_by: string | null
        }
        Insert: {
          dog_id: string
          expires_at?: string
          token?: string
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          dog_id?: string
          expires_at?: string
          token?: string
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invitations_dog_id_fkey"
            columns: ["dog_id"]
            isOneToOne: false
            referencedRelation: "dogs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitations_used_by_fkey"
            columns: ["used_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          clabe: string | null
          created_at: string
          full_name: string
          id: string
          notify_ready: boolean
          phone: string | null
        }
        Insert: {
          clabe?: string | null
          created_at?: string
          full_name: string
          id: string
          notify_ready?: boolean
          phone?: string | null
        }
        Update: {
          clabe?: string | null
          created_at?: string
          full_name?: string
          id?: string
          notify_ready?: boolean
          phone?: string | null
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      walk_points: {
        Row: {
          accuracy_m: number | null
          lat: number
          lng: number
          recorded_at: string
          walk_id: string
        }
        Insert: {
          accuracy_m?: number | null
          lat: number
          lng: number
          recorded_at: string
          walk_id: string
        }
        Update: {
          accuracy_m?: number | null
          lat?: number
          lng?: number
          recorded_at?: string
          walk_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "walk_points_walk_id_fkey"
            columns: ["walk_id"]
            isOneToOne: false
            referencedRelation: "walks"
            referencedColumns: ["id"]
          },
        ]
      }
      walks: {
        Row: {
          amount_cents: number | null
          billable_minutes: number | null
          distance_m: number | null
          dog_id: string
          duration_seconds: number | null
          end_photo_path: string | null
          ended_at: string | null
          id: string
          paid_at: string | null
          payment: Database["public"]["Enums"]["payment_status"] | null
          payment_proof_path: string | null
          rate_snapshot: number | null
          start_photo_path: string
          started_at: string
          status: Database["public"]["Enums"]["walk_status"]
          walker_id: string
        }
        Insert: {
          amount_cents?: number | null
          billable_minutes?: number | null
          distance_m?: number | null
          dog_id: string
          duration_seconds?: number | null
          end_photo_path?: string | null
          ended_at?: string | null
          id?: string
          paid_at?: string | null
          payment?: Database["public"]["Enums"]["payment_status"] | null
          payment_proof_path?: string | null
          rate_snapshot?: number | null
          start_photo_path: string
          started_at?: string
          status?: Database["public"]["Enums"]["walk_status"]
          walker_id: string
        }
        Update: {
          amount_cents?: number | null
          billable_minutes?: number | null
          distance_m?: number | null
          dog_id?: string
          duration_seconds?: number | null
          end_photo_path?: string | null
          ended_at?: string | null
          id?: string
          paid_at?: string | null
          payment?: Database["public"]["Enums"]["payment_status"] | null
          payment_proof_path?: string | null
          rate_snapshot?: number | null
          start_photo_path?: string
          started_at?: string
          status?: Database["public"]["Enums"]["walk_status"]
          walker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "walks_dog_id_fkey"
            columns: ["dog_id"]
            isOneToOne: false
            referencedRelation: "dogs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "walks_walker_id_fkey"
            columns: ["walker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      walker_balances: {
        Row: {
          dog_id: string | null
          paid_cents: number | null
          pending_cents: number | null
          walker_id: string | null
          walks_count: number | null
        }
        Relationships: [
          {
            foreignKeyName: "walks_dog_id_fkey"
            columns: ["dog_id"]
            isOneToOne: false
            referencedRelation: "dogs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "walks_walker_id_fkey"
            columns: ["walker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      accept_invitation: { Args: { p_token: string }; Returns: string }
      cancel_walk: {
        Args: { p_walk: string }
        Returns: {
          amount_cents: number | null
          billable_minutes: number | null
          distance_m: number | null
          dog_id: string
          duration_seconds: number | null
          end_photo_path: string | null
          ended_at: string | null
          id: string
          paid_at: string | null
          payment: Database["public"]["Enums"]["payment_status"] | null
          payment_proof_path: string | null
          rate_snapshot: number | null
          start_photo_path: string
          started_at: string
          status: Database["public"]["Enums"]["walk_status"]
          walker_id: string
        }
        SetofOptions: {
          from: "*"
          to: "walks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_invitation: { Args: { p_dog: string }; Returns: string }
      end_walk: {
        Args: { p_distance_m: number; p_photo_path: string; p_walk: string }
        Returns: {
          amount_cents: number | null
          billable_minutes: number | null
          distance_m: number | null
          dog_id: string
          duration_seconds: number | null
          end_photo_path: string | null
          ended_at: string | null
          id: string
          paid_at: string | null
          payment: Database["public"]["Enums"]["payment_status"] | null
          payment_proof_path: string | null
          rate_snapshot: number | null
          start_photo_path: string
          started_at: string
          status: Database["public"]["Enums"]["walk_status"]
          walker_id: string
        }
        SetofOptions: {
          from: "*"
          to: "walks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_dog_members: {
        Args: { p_dog: string }
        Returns: {
          full_name: string
          role: string
          status: Database["public"]["Enums"]["caretaker_status"]
          user_id: string
        }[]
      }
      get_dog_status: { Args: { p_dog: string }; Returns: Json }
      mark_walk_paid: {
        Args: { p_proof_path?: string; p_walk: string }
        Returns: undefined
      }
      mark_walks_paid: {
        Args: { p_proof_path?: string; p_walks: string[] }
        Returns: number
      }
      prune_push_subscriptions: {
        Args: { p_endpoints: string[]; p_secret: string }
        Returns: number
      }
      register_push_subscription: {
        Args: { p_auth: string; p_endpoint: string; p_p256dh: string; p_user_agent?: string }
        Returns: undefined
      }
      start_walk: {
        Args: { p_dog: string; p_photo_path: string }
        Returns: {
          amount_cents: number | null
          billable_minutes: number | null
          distance_m: number | null
          dog_id: string
          duration_seconds: number | null
          end_photo_path: string | null
          ended_at: string | null
          id: string
          paid_at: string | null
          payment: Database["public"]["Enums"]["payment_status"] | null
          payment_proof_path: string | null
          rate_snapshot: number | null
          start_photo_path: string
          started_at: string
          status: Database["public"]["Enums"]["walk_status"]
          walker_id: string
        }
        SetofOptions: {
          from: "*"
          to: "walks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      caretaker_status: "invited" | "active" | "removed"
      payment_status: "not_billable" | "pending" | "paid"
      walk_status: "in_progress" | "completed" | "cancelled"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      caretaker_status: ["invited", "active", "removed"],
      payment_status: ["not_billable", "pending", "paid"],
      walk_status: ["in_progress", "completed", "cancelled"],
    },
  },
} as const
