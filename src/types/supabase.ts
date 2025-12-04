/**
 * Supabase Database Types
 * 
 * This file contains TypeScript types for your Supabase database tables.
 * Update these types as you create tables in your Supabase project.
 * 
 * You can also generate these types automatically using:
 * npx supabase gen types typescript --project-id YOUR_PROJECT_ID > src/types/supabase.ts
 */

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          role: 'customer' | 'pm' | 'admin';
          company_name: string | null;
          contact_name: string | null;
          phone: string | null;
          shipping_address: string | null;
          avatar_url: string | null;
          notion_id: string | null;
          is_active: boolean;
          email_verified: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          role?: 'customer' | 'pm' | 'admin';
          company_name?: string | null;
          contact_name?: string | null;
          phone?: string | null;
          shipping_address?: string | null;
          avatar_url?: string | null;
          notion_id?: string | null;
          is_active?: boolean;
          email_verified?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          role?: 'customer' | 'pm' | 'admin';
          company_name?: string | null;
          contact_name?: string | null;
          phone?: string | null;
          shipping_address?: string | null;
          avatar_url?: string | null;
          notion_id?: string | null;
          is_active?: boolean;
          email_verified?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      orders: {
        Row: {
          id: string;
          customer_id: string;
          product_id: string;
          quantity: number;
          delivery_date: string | null;
          packaging_type: string | null;
          label_design: string | null;
          special_notes: string | null;
          status: 'draft' | 'pending' | 'approved' | 'in_production' | 'completed' | 'cancelled';
          subtotal: number;
          processing_fee: number;
          tax: number;
          total: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          customer_id: string;
          product_id: string;
          quantity: number;
          delivery_date?: string | null;
          packaging_type?: string | null;
          label_design?: string | null;
          special_notes?: string | null;
          status?: 'draft' | 'pending' | 'approved' | 'in_production' | 'completed' | 'cancelled';
          subtotal: number;
          processing_fee?: number;
          tax: number;
          total: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          customer_id?: string;
          product_id?: string;
          quantity?: number;
          delivery_date?: string | null;
          packaging_type?: string | null;
          label_design?: string | null;
          special_notes?: string | null;
          status?: 'draft' | 'pending' | 'approved' | 'in_production' | 'completed' | 'cancelled';
          subtotal?: number;
          processing_fee?: number;
          tax?: number;
          total?: number;
          created_at?: string;
          updated_at?: string;
        };
      };
      sops: {
        Row: {
          id: string;
          notion_id: string;
          sop: string;
          approved_by_maria: boolean;
          brand: string | null;
          batch_id: string | null;
          change_id: string | null;
          event_id: string | null;
          mmr_sop_url: string | null;
          product: string | null;
          training_id: string | null;
          warehouse_log: string | null;
          notion_last_edited: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          notion_id: string;
          sop: string;
          approved_by_maria?: boolean;
          brand?: string | null;
          batch_id?: string | null;
          change_id?: string | null;
          event_id?: string | null;
          mmr_sop_url?: string | null;
          product?: string | null;
          training_id?: string | null;
          warehouse_log?: string | null;
          notion_last_edited?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          notion_id?: string;
          sop?: string;
          approved_by_maria?: boolean;
          brand?: string | null;
          batch_id?: string | null;
          change_id?: string | null;
          event_id?: string | null;
          mmr_sop_url?: string | null;
          product?: string | null;
          training_id?: string | null;
          warehouse_log?: string | null;
          notion_last_edited?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      suppliers: {
        Row: {
          id: string;
          notion_id: string | null;
          notion_last_edited: string | null;
          supplier_name: string;
          change_id: string | null;
          contact_person: string | null;
          email: string | null;
          phone: string | null;
          pwd: string | null;
          url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          notion_id?: string | null;
          notion_last_edited?: string | null;
          supplier_name: string;
          change_id?: string | null;
          contact_person?: string | null;
          email?: string | null;
          phone?: string | null;
          pwd?: string | null;
          url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          notion_id?: string | null;
          notion_last_edited?: string | null;
          supplier_name?: string;
          change_id?: string | null;
          contact_person?: string | null;
          email?: string | null;
          phone?: string | null;
          pwd?: string | null;
          url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      clients: {
        Row: {
          id: string;
          notion_id: string | null;
          notion_last_edited: string | null;
          brand_name: string;
          contact_name: string | null;
          contract: string | null;
          email: string | null;
          nda: string | null;
          phone: string | null;
          status: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          notion_id?: string | null;
          notion_last_edited?: string | null;
          brand_name: string;
          contact_name?: string | null;
          contract?: string | null;
          email?: string | null;
          nda?: string | null;
          phone?: string | null;
          status?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          notion_id?: string | null;
          notion_last_edited?: string | null;
          brand_name?: string;
          contact_name?: string | null;
          contract?: string | null;
          email?: string | null;
          nda?: string | null;
          phone?: string | null;
          status?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      ingredient_costs: {
        Row: {
          id: string;
          notion_id: string | null;
          notion_last_edited: string | null;
          ingredient: string;
          price_per_oz: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          notion_id?: string | null;
          notion_last_edited?: string | null;
          ingredient: string;
          price_per_oz?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          notion_id?: string | null;
          notion_last_edited?: string | null;
          ingredient?: string;
          price_per_oz?: number | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      processing_in: {
        Row: {
          id: string;
          notion_id: string | null;
          date: string | null;
          boxes: number | null;
          client: string | null;
          exp_certificate: string | null;
          ingredients: string | null;
          lot_number: string | null;
          packaging: string | null;
          qty_per_box: number | null;
          supplier: string | null;
          total: number | null;
          weight: string | null;
          notion_last_edited: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          notion_id?: string | null;
          date?: string | null;
          boxes?: number | null;
          client?: string | null;
          exp_certificate?: string | null;
          ingredients?: string | null;
          lot_number?: string | null;
          packaging?: string | null;
          qty_per_box?: number | null;
          supplier?: string | null;
          total?: number | null;
          weight?: string | null;
          notion_last_edited?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          notion_id?: string | null;
          date?: string | null;
          boxes?: number | null;
          client?: string | null;
          exp_certificate?: string | null;
          ingredients?: string | null;
          lot_number?: string | null;
          packaging?: string | null;
          qty_per_box?: number | null;
          supplier?: string | null;
          total?: number | null;
          weight?: string | null;
          notion_last_edited?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      production_orders: {
        Row: {
          id: string;
          notion_id: string | null;
          order_number: string;
          audit_inspection_database: string | null;
          capa_deviations_database: string | null;
          cleaning_log_notion: string | null;
          consumption_log: string | null;
          processing_out: string | null;
          notion_last_edited: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          notion_id?: string | null;
          order_number: string;
          audit_inspection_database?: string | null;
          capa_deviations_database?: string | null;
          cleaning_log_notion?: string | null;
          consumption_log?: string | null;
          processing_out?: string | null;
          notion_last_edited?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          notion_id?: string | null;
          order_number?: string;
          audit_inspection_database?: string | null;
          capa_deviations_database?: string | null;
          cleaning_log_notion?: string | null;
          consumption_log?: string | null;
          processing_out?: string | null;
          notion_last_edited?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      label_graphics: {
        Row: {
          id: string;
          notion_id: string | null;
          notion_last_edited: string | null;
          name: string;
          client: string | null;
          graphics: string | null;
          product_formulas: string | null;
          notes: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          notion_id?: string | null;
          notion_last_edited?: string | null;
          name: string;
          client?: string | null;
          graphics?: string | null;
          product_formulas?: string | null;
          notes?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          notion_id?: string | null;
          notion_last_edited?: string | null;
          name?: string;
          client?: string | null;
          graphics?: string | null;
          product_formulas?: string | null;
          notes?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      quickbooks_credentials: {
        Row: {
          id: string;
          user_id: string;
          access_token: string;
          refresh_token: string;
          realm_id: string;
          expires_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          access_token: string;
          refresh_token: string;
          realm_id: string;
          expires_at: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          access_token?: string;
          refresh_token?: string;
          realm_id?: string;
          expires_at?: string;
          created_at?: string;
          updated_at?: string;
        };
      };
    };
    Views: Record<string, unknown>;
    Functions: Record<string, unknown>;
    Enums: Record<string, unknown>;
  };
}