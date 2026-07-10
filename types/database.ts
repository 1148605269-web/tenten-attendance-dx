export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string | null;
          display_name: string | null;
          created_at: string;
        };
        Insert: {
          id: string;
          email?: string | null;
          display_name?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          email?: string | null;
          display_name?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      employees: {
        Row: {
          id: string;
          user_id: string;
          employee_id: string;
          name: string;
          role: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          employee_id: string;
          name: string;
          role?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          employee_id?: string;
          name?: string;
          role?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      attendance_records: {
        Row: {
          id: string;
          user_id: string;
          employee_id: string;
          name: string;
          date: string;
          shift_start: string | null;
          shift_end: string | null;
          clock_in: string | null;
          clock_out: string | null;
          break_minutes: number;
          status: string;
          work_minutes: number;
          work_hours: number | string;
          anomaly_types: string[];
          anomaly_label: string | null;
          severity: string | null;
          memo: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          employee_id: string;
          name: string;
          date: string;
          shift_start?: string | null;
          shift_end?: string | null;
          clock_in?: string | null;
          clock_out?: string | null;
          break_minutes?: number;
          status: string;
          work_minutes?: number;
          work_hours?: number;
          anomaly_types?: string[];
          anomaly_label?: string | null;
          severity?: string | null;
          memo?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          employee_id?: string;
          name?: string;
          date?: string;
          shift_start?: string | null;
          shift_end?: string | null;
          clock_in?: string | null;
          clock_out?: string | null;
          break_minutes?: number;
          status?: string;
          work_minutes?: number;
          work_hours?: number;
          anomaly_types?: string[];
          anomaly_label?: string | null;
          severity?: string | null;
          memo?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
