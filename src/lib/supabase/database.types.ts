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
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string
          actor: string | null
          created_at: string
          id: string
          metadata: Json | null
          target_id: string | null
          target_table: string
        }
        Insert: {
          action: string
          actor?: string | null
          created_at?: string
          id?: string
          metadata?: Json | null
          target_id?: string | null
          target_table: string
        }
        Update: {
          action?: string
          actor?: string | null
          created_at?: string
          id?: string
          metadata?: Json | null
          target_id?: string | null
          target_table?: string
        }
        Relationships: []
      }
      business_members: {
        Row: {
          business_id: string
          created_at: string
          id: string
          role: Database["public"]["Enums"]["member_role"]
          user_id: string
        }
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["member_role"]
          user_id: string
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["member_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_members_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      businesses: {
        Row: {
          brand_color: string | null
          created_at: string
          google_review_url: string | null
          id: string
          logo_path: string | null
          name: string
          one_stamp_per_day: boolean
          slug: string
          status: string
          timezone: string
        }
        Insert: {
          brand_color?: string | null
          created_at?: string
          google_review_url?: string | null
          id?: string
          logo_path?: string | null
          name: string
          one_stamp_per_day?: boolean
          slug: string
          status?: string
          timezone?: string
        }
        Update: {
          brand_color?: string | null
          created_at?: string
          google_review_url?: string | null
          id?: string
          logo_path?: string | null
          name?: string
          one_stamp_per_day?: boolean
          slug?: string
          status?: string
          timezone?: string
        }
        Relationships: []
      }
      enrollments: {
        Row: {
          business_id: string
          created_at: string
          customer_id: string
          id: string
          qr_token: string
        }
        Insert: {
          business_id: string
          created_at?: string
          customer_id: string
          id?: string
          qr_token?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          customer_id?: string
          id?: string
          qr_token?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollments_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      locations: {
        Row: {
          business_id: string
          created_at: string
          id: string
          lat: number | null
          lng: number | null
          name: string
        }
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          lat?: number | null
          lng?: number | null
          name: string
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          lat?: number | null
          lng?: number | null
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "locations_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      nfc_tags: {
        Row: {
          business_id: string
          created_at: string
          id: string
          key_ref: string
          last_counter: number
          location_id: string
          status: Database["public"]["Enums"]["tag_status"]
          uid: string
        }
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          key_ref: string
          last_counter?: number
          location_id: string
          status?: Database["public"]["Enums"]["tag_status"]
          uid: string
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          key_ref?: string
          last_counter?: number
          location_id?: string
          status?: Database["public"]["Enums"]["tag_status"]
          uid?: string
        }
        Relationships: [
          {
            foreignKeyName: "nfc_tags_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nfc_tags_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          birthdate: string | null
          created_at: string
          deletion_notice_sent_at: string | null
          first_name: string | null
          id: string
          last_activity_at: string
          marketing_opt_in: boolean
          marketing_opt_in_at: string | null
          privacy_accepted_at: string | null
          privacy_notice_version: string | null
        }
        Insert: {
          birthdate?: string | null
          created_at?: string
          deletion_notice_sent_at?: string | null
          first_name?: string | null
          id: string
          last_activity_at?: string
          marketing_opt_in?: boolean
          marketing_opt_in_at?: string | null
          privacy_accepted_at?: string | null
          privacy_notice_version?: string | null
        }
        Update: {
          birthdate?: string | null
          created_at?: string
          deletion_notice_sent_at?: string | null
          first_name?: string | null
          id?: string
          last_activity_at?: string
          marketing_opt_in?: boolean
          marketing_opt_in_at?: string | null
          privacy_accepted_at?: string | null
          privacy_notice_version?: string | null
        }
        Relationships: []
      }
      promotions: {
        Row: {
          active: boolean
          body: string | null
          business_id: string
          created_at: string
          created_by: string | null
          ends_at: string | null
          id: string
          starts_at: string
          title: string
        }
        Insert: {
          active?: boolean
          body?: string | null
          business_id: string
          created_at?: string
          created_by?: string | null
          ends_at?: string | null
          id?: string
          starts_at?: string
          title: string
        }
        Update: {
          active?: boolean
          body?: string | null
          business_id?: string
          created_at?: string
          created_by?: string | null
          ends_at?: string | null
          id?: string
          starts_at?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "promotions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      redemptions: {
        Row: {
          business_id: string
          code_hash: string
          created_at: string
          enrollment_id: string
          expires_at: string
          id: string
          redeemed_at: string | null
          redeemed_by: string | null
          stamp_program_id: string | null
          status: Database["public"]["Enums"]["redemption_status"]
          type: string
        }
        Insert: {
          business_id: string
          code_hash: string
          created_at?: string
          enrollment_id: string
          expires_at: string
          id?: string
          redeemed_at?: string | null
          redeemed_by?: string | null
          stamp_program_id?: string | null
          status?: Database["public"]["Enums"]["redemption_status"]
          type?: string
        }
        Update: {
          business_id?: string
          code_hash?: string
          created_at?: string
          enrollment_id?: string
          expires_at?: string
          id?: string
          redeemed_at?: string | null
          redeemed_by?: string | null
          stamp_program_id?: string | null
          status?: Database["public"]["Enums"]["redemption_status"]
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "redemptions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "redemptions_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "redemptions_stamp_program_id_fkey"
            columns: ["stamp_program_id"]
            isOneToOne: false
            referencedRelation: "stamp_programs"
            referencedColumns: ["id"]
          },
        ]
      }
      stamp_programs: {
        Row: {
          business_id: string
          created_at: string
          id: string
          reward_description: string
          stamp_ttl_days: number
          stamps_required: number
          status: Database["public"]["Enums"]["program_status"]
        }
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          reward_description: string
          stamp_ttl_days: number
          stamps_required: number
          status?: Database["public"]["Enums"]["program_status"]
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          reward_description?: string
          stamp_ttl_days?: number
          stamps_required?: number
          status?: Database["public"]["Enums"]["program_status"]
        }
        Relationships: [
          {
            foreignKeyName: "stamp_programs_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      tap_claims: {
        Row: {
          business_id: string
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          issued_by: string | null
          location_id: string
          qr_jti: string | null
          result: string | null
          sdm_counter: number | null
          source: string
          tag_id: string | null
          visit_id: string | null
        }
        Insert: {
          business_id: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          issued_by?: string | null
          location_id: string
          qr_jti?: string | null
          result?: string | null
          sdm_counter?: number | null
          source: string
          tag_id?: string | null
          visit_id?: string | null
        }
        Update: {
          business_id?: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          issued_by?: string | null
          location_id?: string
          qr_jti?: string | null
          result?: string | null
          sdm_counter?: number | null
          source?: string
          tag_id?: string | null
          visit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tap_claims_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tap_claims_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tap_claims_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "nfc_tags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tap_claims_visit_id_fkey"
            columns: ["visit_id"]
            isOneToOne: false
            referencedRelation: "visits"
            referencedColumns: ["id"]
          },
        ]
      }
      visits: {
        Row: {
          business_id: string
          created_at: string
          enrollment_id: string
          expires_at: string
          granted_by: string | null
          id: string
          location_id: string
          method: string | null
          redemption_id: string | null
          sdm_counter: number | null
          stamp_date: string
          stamp_program_id: string
          status: Database["public"]["Enums"]["visit_status"]
          tag_id: string | null
        }
        Insert: {
          business_id: string
          created_at?: string
          enrollment_id: string
          expires_at: string
          granted_by?: string | null
          id?: string
          location_id: string
          method?: string | null
          redemption_id?: string | null
          sdm_counter?: number | null
          stamp_date: string
          stamp_program_id: string
          status?: Database["public"]["Enums"]["visit_status"]
          tag_id?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string
          enrollment_id?: string
          expires_at?: string
          granted_by?: string | null
          id?: string
          location_id?: string
          method?: string | null
          redemption_id?: string | null
          sdm_counter?: number | null
          stamp_date?: string
          stamp_program_id?: string
          status?: Database["public"]["Enums"]["visit_status"]
          tag_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "visits_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visits_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visits_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visits_redemption_id_fkey"
            columns: ["redemption_id"]
            isOneToOne: false
            referencedRelation: "redemptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visits_stamp_program_id_fkey"
            columns: ["stamp_program_id"]
            isOneToOne: false
            referencedRelation: "stamp_programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visits_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "nfc_tags"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      business_customers: {
        Args: { p_business_id: string }
        Returns: {
          active_stamps: number
          enrolled_at: string
          enrollment_id: string
          first_name: string
          last_visit_at: string
          phone: string
          visits_total: number
        }[]
      }
      business_dashboard: {
        Args: { p_business_id: string }
        Returns: {
          active_stamps: number
          age_18_24: number
          age_25_34: number
          age_35_44: number
          age_45_plus: number
          age_under_18: number
          age_unknown: number
          customers_total: number
          redemptions_redeemed: number
          returning_customers_30d: number
          visits_30d: number
          visits_7d: number
          visits_nfc_30d: number
          visits_qr_30d: number
        }[]
      }
      confirm_redemption_by_code: {
        Args: { p_business_id: string; p_code: string }
        Returns: {
          confirm_customer_first_name: string
          confirm_result: string
          confirm_reward: string
          confirm_type: string
        }[]
      }
      create_qr_claim: {
        Args: {
          p_business_id: string
          p_issued_by: string
          p_jti: string
          p_location_id: string
        }
        Returns: string
      }
      create_tap_claim: {
        Args: { p_counter: number; p_tag_id: string }
        Returns: string
      }
      get_my_card: {
        Args: { p_business_id: string }
        Returns: {
          card_enrollment_id: string
          card_qr_token: string
        }[]
      }
      get_sdm_app_key: { Args: { p_key_ref: string }; Returns: string }
      get_sdm_keys: {
        Args: { p_key_ref: string }
        Returns: {
          file_master_key: string
          meta_key: string
        }[]
      }
      grant_stamp: {
        Args: { p_location_id?: string; p_qr_token: string }
        Returns: {
          customer_first_name: string
          customer_phone_masked: string
          reward: string
          stamp_result: string
          stamps_count: number
          stamps_target: number
        }[]
      }
      grant_stamp_nfc: {
        Args: { p_claim_id: string; p_user_id: string }
        Returns: {
          claim_result: string
          reward: string
          stamps_count: number
          stamps_target: number
        }[]
      }
      is_manager_of: { Args: { p_business_id: string }; Returns: boolean }
      login_account_kind: { Args: { p_email: string }; Returns: string }
      is_member_of: { Args: { p_business_id: string }; Returns: boolean }
      request_redemption: {
        Args: { p_enrollment_id: string }
        Returns: {
          out_code: string
          out_expires_at: string
          out_redemption_id: string
        }[]
      }
      rotate_qr_token: { Args: { p_enrollment_id: string }; Returns: string }
    }
    Enums: {
      member_role: "owner" | "manager" | "staff"
      program_status: "active" | "inactive"
      redemption_status: "pending" | "redeemed" | "expired"
      tag_status: "active" | "revoked"
      visit_status: "confirmed" | "voided"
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
      member_role: ["owner", "manager", "staff"],
      program_status: ["active", "inactive"],
      redemption_status: ["pending", "redeemed", "expired"],
      tag_status: ["active", "revoked"],
      visit_status: ["confirmed", "voided"],
    },
  },
} as const
