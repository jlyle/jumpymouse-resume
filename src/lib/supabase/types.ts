// Database types for the Stage 1 schema.
// Hand-written to match supabase/migrations. Once your project is linked you can
// regenerate with:  npx supabase gen types typescript --local > src/lib/supabase/types.ts

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type ServiceTier = "resume" | "linkedin" | "bundle";
export type OrderStatus =
  | "pending_payment"
  | "awaiting_upload"
  | "consultation_scheduled"
  | "in_progress"
  | "ready_for_review"
  | "complete"
  | "cancelled";
export type FileKind = "resume" | "supporting" | "deliverable";
export type ConsultationType = "phone" | "video";
export type MilitaryBranch =
  | "army"
  | "navy"
  | "air_force"
  | "marine_corps"
  | "coast_guard"
  | "space_force"
  | "national_guard"
  | "reserve"
  | "other";

type Ts = string; // ISO timestamp

export type Database = {
  __InternalSupabase: { PostgrestVersion: "12" };
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string | null;
          phone: string | null;
          is_admin: boolean;
          is_veteran: boolean;
          veteran_attested_at: Ts | null;
          created_at: Ts;
          updated_at: Ts;
        };
        Insert: never;
        Update: { full_name?: string | null; phone?: string | null };
        Relationships: [];
      };
      service_backgrounds: {
        Row: {
          user_id: string;
          branch: MilitaryBranch | null;
          rank_paygrade: string | null;
          rating_mos_afsc: string | null;
          years_of_service: number | null;
          separation_date: string | null;
          clearance_level: string | null;
          deployments_commands: string | null;
          target_roles: string | null;
          target_industries: string | null;
          preferred_location: string | null;
          willing_to_relocate: boolean | null;
          created_at: Ts;
          updated_at: Ts;
        };
        Insert: Partial<Omit<Database["public"]["Tables"]["service_backgrounds"]["Row"], "user_id">> & {
          user_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["service_backgrounds"]["Row"]>;
        Relationships: [];
      };
      packages: {
        Row: {
          tier: ServiceTier;
          name: string;
          description: string;
          price_cents: number;
          includes_resume: boolean;
          includes_linkedin: boolean;
          requires_resume: boolean;
          requires_linkedin: boolean;
          sort_order: number;
          active: boolean;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      orders: {
        Row: {
          id: string;
          user_id: string;
          tier: ServiceTier;
          status: OrderStatus;
          list_price_cents: number;
          discount_cents: number;
          amount_cents: number;
          veteran_discount_applied: boolean;
          no_refund_ack_at: Ts;
          payment_provider: "paypal" | "stripe" | "manual";
          payment_order_id: string | null;
          payment_capture_id: string | null;
          paid_at: Ts | null;
          linkedin_url: string | null;
          linkedin_target_roles: string | null;
          linkedin_industries: string | null;
          linkedin_accomplishments: string | null;
          consultation_at: Ts | null;
          consultation_type: ConsultationType | null;
          consultation_booking_id: string | null;
          created_at: Ts;
          updated_at: Ts;
        };
        Insert: {
          user_id: string;
          tier: ServiceTier;
          list_price_cents: number;
          amount_cents: number;
          no_refund_ack_at: Ts;
          discount_cents?: number;
          veteran_discount_applied?: boolean;
          status?: OrderStatus;
          payment_provider?: "paypal" | "stripe" | "manual";
          payment_order_id?: string | null;
          payment_capture_id?: string | null;
          paid_at?: Ts | null;
          linkedin_url?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["orders"]["Row"]>;
        Relationships: [];
      };
      order_files: {
        Row: {
          id: string;
          order_id: string;
          user_id: string;
          kind: FileKind;
          storage_path: string;
          original_filename: string;
          mime_type: string;
          size_bytes: number;
          version: number;
          uploaded_by: string;
          created_at: Ts;
        };
        Insert: {
          order_id: string;
          user_id: string;
          kind: FileKind;
          storage_path: string;
          original_filename: string;
          mime_type: string;
          size_bytes: number;
          uploaded_by: string;
        };
        Update: never;
        Relationships: [];
      };
      order_status_history: {
        Row: {
          id: number;
          order_id: string;
          from_status: OrderStatus | null;
          to_status: OrderStatus;
          changed_by: string | null;
          changed_at: Ts;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      messages: {
        Row: {
          id: string;
          order_id: string;
          sender_id: string;
          body: string;
          read_at: Ts | null;
          created_at: Ts;
        };
        Insert: { order_id: string; sender_id: string; body: string };
        Update: { read_at?: Ts | null };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      is_admin: { Args: Record<string, never>; Returns: boolean };
      order_has_required_inputs: { Args: { p_order_id: string }; Returns: boolean };
    };
    Enums: {
      service_tier: ServiceTier;
      order_status: OrderStatus;
      file_kind: FileKind;
      consultation_type: ConsultationType;
      military_branch: MilitaryBranch;
    };
    CompositeTypes: { [_ in never]: never };
  };
};

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type Order = Database["public"]["Tables"]["orders"]["Row"];
export type Package = Database["public"]["Tables"]["packages"]["Row"];
