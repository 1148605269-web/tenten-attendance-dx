export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type TableDefinition<Row, Insert, Update> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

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
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          employee_id: string;
          name: string;
          role?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          employee_id?: string;
          name?: string;
          role?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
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
      employee_compensation_rates: TableDefinition<
        {
          id: string;
          user_id: string;
          employee_id: string;
          employment_type: "hourly" | "salaried";
          hourly_rate_yen: number | null;
          monthly_salary_yen: number | null;
          required_monthly_minutes: number | null;
          overtime_hourly_rate_yen: number | null;
          effective_month: string;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          employee_id: string;
          employment_type: "hourly" | "salaried";
          hourly_rate_yen?: number | null;
          monthly_salary_yen?: number | null;
          required_monthly_minutes?: number | null;
          overtime_hourly_rate_yen?: number | null;
          effective_month: string;
          created_at?: string;
          updated_at?: string;
        },
        {
          employment_type?: "hourly" | "salaried";
          hourly_rate_yen?: number | null;
          monthly_salary_yen?: number | null;
          required_monthly_minutes?: number | null;
          overtime_hourly_rate_yen?: number | null;
          effective_month?: string;
          updated_at?: string;
        }
      >;
      attendance_days: TableDefinition<
        {
          id: string;
          user_id: string;
          employee_id: string;
          work_date: string;
          day_status: "pending" | "worked" | "rest" | "absent";
          break_minutes: number;
          actual_work_minutes: number;
          payable_work_minutes: number;
          manual_adjusted: boolean;
          handwritten_correction: boolean;
          memo: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          employee_id: string;
          work_date: string;
          day_status?: "pending" | "worked" | "rest" | "absent";
          break_minutes?: number;
          actual_work_minutes?: number;
          payable_work_minutes?: number;
          manual_adjusted?: boolean;
          handwritten_correction?: boolean;
          memo?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          day_status?: "pending" | "worked" | "rest" | "absent";
          break_minutes?: number;
          actual_work_minutes?: number;
          payable_work_minutes?: number;
          manual_adjusted?: boolean;
          handwritten_correction?: boolean;
          memo?: string | null;
          updated_at?: string;
        }
      >;
      attendance_segments: TableDefinition<
        {
          id: string;
          user_id: string;
          attendance_day_id: string;
          position: number;
          clock_in: string;
          clock_out: string;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          attendance_day_id: string;
          position: number;
          clock_in: string;
          clock_out: string;
          created_at?: string;
          updated_at?: string;
        },
        {
          position?: number;
          clock_in?: string;
          clock_out?: string;
          updated_at?: string;
        }
      >;
      payroll_periods: TableDefinition<
        {
          id: string;
          user_id: string;
          payroll_month: string;
          status: "draft" | "confirmed";
          confirmed_at: string | null;
          unlocked_at: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          payroll_month: string;
          status?: "draft" | "confirmed";
          confirmed_at?: string | null;
          unlocked_at?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          status?: "draft" | "confirmed";
          confirmed_at?: string | null;
          unlocked_at?: string | null;
          updated_at?: string;
        }
      >;
      payroll_entries: TableDefinition<
        {
          id: string;
          user_id: string;
          payroll_period_id: string;
          employee_id: string;
          employment_type_snapshot: "hourly" | "salaried";
          hourly_rate_yen_snapshot: number | null;
          monthly_salary_yen_snapshot: number | null;
          required_monthly_minutes_snapshot: number | null;
          overtime_hourly_rate_yen_snapshot: number | null;
          actual_work_minutes: number;
          payable_work_minutes: number;
          overtime_minutes: number;
          base_pay_yen: number;
          overtime_pay_yen: number;
          absence_deduction_yen: number;
          absence_deduction_memo: string | null;
          gross_pay_yen: number;
          calculated_at: string;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          payroll_period_id: string;
          employee_id: string;
          employment_type_snapshot: "hourly" | "salaried";
          hourly_rate_yen_snapshot?: number | null;
          monthly_salary_yen_snapshot?: number | null;
          required_monthly_minutes_snapshot?: number | null;
          overtime_hourly_rate_yen_snapshot?: number | null;
          actual_work_minutes?: number;
          payable_work_minutes?: number;
          overtime_minutes?: number;
          base_pay_yen?: number;
          overtime_pay_yen?: number;
          absence_deduction_yen?: number;
          absence_deduction_memo?: string | null;
          gross_pay_yen?: number;
          calculated_at?: string;
          created_at?: string;
          updated_at?: string;
        },
        {
          absence_deduction_yen?: number;
          absence_deduction_memo?: string | null;
          gross_pay_yen?: number;
          calculated_at?: string;
          updated_at?: string;
        }
      >;
    };
    Views: Record<string, never>;
    Functions: {
      confirm_payroll_period: {
        Args: { p_period_id: string };
        Returns: undefined;
      };
      unlock_payroll_period: {
        Args: { p_period_id: string };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
