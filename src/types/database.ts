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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      categories: {
        Row: {
          archived_at: string | null
          created_at: string | null
          direction: string | null
          id: string
          is_must_have: boolean
          name: string
        }
        Insert: {
          archived_at?: string | null
          created_at?: string | null
          direction?: string | null
          id?: string
          is_must_have?: boolean
          name: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string | null
          direction?: string | null
          id?: string
          is_must_have?: boolean
          name?: string
        }
        Relationships: []
      }
      funds: {
        Row: {
          created_at: string | null
          goal_amount: number | null
          id: string
          name: string
        }
        Insert: {
          created_at?: string | null
          goal_amount?: number | null
          id?: string
          name: string
        }
        Update: {
          created_at?: string | null
          goal_amount?: number | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      investment_accounts: {
        Row: {
          created_at: string | null
          current_value: number | null
          current_value_updated_at: string | null
          id: string
          name: string
        }
        Insert: {
          created_at?: string | null
          current_value?: number | null
          current_value_updated_at?: string | null
          id?: string
          name: string
        }
        Update: {
          created_at?: string | null
          current_value?: number | null
          current_value_updated_at?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      recurring_series: {
        Row: {
          amount: number
          category_id: string | null
          created_at: string | null
          day_of_month: number
          description: string | null
          direction: string
          fund_id: string | null
          goal_id: string | null
          id: string
          investment_account_id: string | null
          next_due_date: string
          status: string
        }
        Insert: {
          amount: number
          category_id?: string | null
          created_at?: string | null
          day_of_month: number
          description?: string | null
          direction: string
          fund_id?: string | null
          goal_id?: string | null
          id?: string
          investment_account_id?: string | null
          next_due_date: string
          status?: string
        }
        Update: {
          amount?: number
          category_id?: string | null
          created_at?: string | null
          day_of_month?: number
          description?: string | null
          direction?: string
          fund_id?: string | null
          goal_id?: string | null
          id?: string
          investment_account_id?: string | null
          next_due_date?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurring_series_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_series_fund_id_fkey"
            columns: ["fund_id"]
            isOneToOne: false
            referencedRelation: "fund_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_series_fund_id_fkey"
            columns: ["fund_id"]
            isOneToOne: false
            referencedRelation: "funds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_series_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "sinking_goal_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_series_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "sinking_goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_series_investment_account_id_fkey"
            columns: ["investment_account_id"]
            isOneToOne: false
            referencedRelation: "investment_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      settings: {
        Row: {
          birthdate: string | null
          emergency_fund_id: string | null
          fire_goal_override: number | null
          fire_multiplier: number
          id: number
          investment_fund_id: string | null
          sinking_fund_id: string | null
          starting_balance: number
          usd_exchange_rate: number
        }
        Insert: {
          birthdate?: string | null
          emergency_fund_id?: string | null
          fire_goal_override?: number | null
          fire_multiplier?: number
          id?: number
          investment_fund_id?: string | null
          sinking_fund_id?: string | null
          starting_balance?: number
          usd_exchange_rate?: number
        }
        Update: {
          birthdate?: string | null
          emergency_fund_id?: string | null
          fire_goal_override?: number | null
          fire_multiplier?: number
          id?: number
          investment_fund_id?: string | null
          sinking_fund_id?: string | null
          starting_balance?: number
          usd_exchange_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "settings_emergency_fund_id_fkey"
            columns: ["emergency_fund_id"]
            isOneToOne: false
            referencedRelation: "fund_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "settings_emergency_fund_id_fkey"
            columns: ["emergency_fund_id"]
            isOneToOne: false
            referencedRelation: "funds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "settings_investment_fund_id_fkey"
            columns: ["investment_fund_id"]
            isOneToOne: false
            referencedRelation: "fund_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "settings_investment_fund_id_fkey"
            columns: ["investment_fund_id"]
            isOneToOne: false
            referencedRelation: "funds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "settings_sinking_fund_id_fkey"
            columns: ["sinking_fund_id"]
            isOneToOne: false
            referencedRelation: "fund_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "settings_sinking_fund_id_fkey"
            columns: ["sinking_fund_id"]
            isOneToOne: false
            referencedRelation: "funds"
            referencedColumns: ["id"]
          },
        ]
      }
      sinking_goals: {
        Row: {
          archived_at: string | null
          created_at: string | null
          id: string
          name: string
          sort_order: number
          target_amount: number
        }
        Insert: {
          archived_at?: string | null
          created_at?: string | null
          id?: string
          name: string
          sort_order?: number
          target_amount: number
        }
        Update: {
          archived_at?: string | null
          created_at?: string | null
          id?: string
          name?: string
          sort_order?: number
          target_amount?: number
        }
        Relationships: []
      }
      transactions: {
        Row: {
          amount: number
          category_id: string | null
          created_at: string | null
          date: string
          description: string | null
          direction: string
          fund_id: string | null
          goal_id: string | null
          id: string
          investment_account_id: string | null
          is_recurring: boolean
        }
        Insert: {
          amount: number
          category_id?: string | null
          created_at?: string | null
          date: string
          description?: string | null
          direction: string
          fund_id?: string | null
          goal_id?: string | null
          id?: string
          investment_account_id?: string | null
          is_recurring?: boolean
        }
        Update: {
          amount?: number
          category_id?: string | null
          created_at?: string | null
          date?: string
          description?: string | null
          direction?: string
          fund_id?: string | null
          goal_id?: string | null
          id?: string
          investment_account_id?: string | null
          is_recurring?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "transactions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_fund_id_fkey"
            columns: ["fund_id"]
            isOneToOne: false
            referencedRelation: "fund_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_fund_id_fkey"
            columns: ["fund_id"]
            isOneToOne: false
            referencedRelation: "funds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "sinking_goal_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "sinking_goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_investment_account_id_fkey"
            columns: ["investment_account_id"]
            isOneToOne: false
            referencedRelation: "investment_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      fund_balances: {
        Row: {
          balance: number | null
          goal_amount: number | null
          id: string | null
          name: string | null
        }
        Relationships: []
      }
      lifetime_summary: {
        Row: {
          expense_months: number | null
          total_expenses: number | null
          total_income: number | null
          total_must_have_expenses: number | null
        }
        Relationships: []
      }
      sinking_goal_balances: {
        Row: {
          archived_at: string | null
          balance: number | null
          id: string | null
          name: string | null
          sort_order: number | null
          target_amount: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      delete_sinking_goal: {
        Args: { p_id: string }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
