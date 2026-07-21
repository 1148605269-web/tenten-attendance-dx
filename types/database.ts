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
          attendance_source: "manual" | "staff" | "mixed";
          calculation_status: "not_started" | "in_progress" | "ready" | "needs_review";
          review_status: "unreviewed" | "reviewed";
          schedule_shift_id: string | null;
          anomaly_codes: string[];
          actual_break_minutes: number;
          staff_calculated_at: string | null;
          payable_review_status: "unreviewed" | "reviewed";
          payable_reviewed_at: string | null;
          payable_reviewed_by_auth_user_id: string | null;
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
          attendance_source?: "manual" | "staff" | "mixed";
          calculation_status?: "not_started" | "in_progress" | "ready" | "needs_review";
          review_status?: "unreviewed" | "reviewed";
          schedule_shift_id?: string | null;
          anomaly_codes?: string[];
          actual_break_minutes?: number;
          staff_calculated_at?: string | null;
          payable_review_status?: "unreviewed" | "reviewed";
          payable_reviewed_at?: string | null;
          payable_reviewed_by_auth_user_id?: string | null;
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
          attendance_source?: "manual" | "staff" | "mixed";
          calculation_status?: "not_started" | "in_progress" | "ready" | "needs_review";
          review_status?: "unreviewed" | "reviewed";
          schedule_shift_id?: string | null;
          anomaly_codes?: string[];
          actual_break_minutes?: number;
          staff_calculated_at?: string | null;
          payable_review_status?: "unreviewed" | "reviewed";
          payable_reviewed_at?: string | null;
          payable_reviewed_by_auth_user_id?: string | null;
          memo?: string | null;
          updated_at?: string;
        }
      >;
      attendance_settings: TableDefinition<
        {
          user_id: string;
          store_login_code: string;
          allowed_public_ip: string | null;
          timezone: string;
          late_tolerance_minutes: number;
          early_tolerance_minutes: number;
          created_at: string;
          updated_at: string;
        },
        {
          user_id: string;
          store_login_code: string;
          allowed_public_ip?: string | null;
          timezone?: string;
          late_tolerance_minutes?: number;
          early_tolerance_minutes?: number;
          created_at?: string;
          updated_at?: string;
        },
        {
          store_login_code?: string;
          allowed_public_ip?: string | null;
          timezone?: string;
          late_tolerance_minutes?: number;
          early_tolerance_minutes?: number;
          updated_at?: string;
        }
      >;
      staff_accounts: TableDefinition<
        {
          id: string;
          user_id: string;
          employee_id: string;
          auth_user_id: string | null;
          login_alias: string | null;
          is_active: boolean;
          failed_login_attempts: number;
          locked_until: string | null;
          activated_at: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          employee_id: string;
          auth_user_id?: string | null;
          login_alias?: string | null;
          is_active?: boolean;
          failed_login_attempts?: number;
          locked_until?: string | null;
          activated_at?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          auth_user_id?: string | null;
          login_alias?: string | null;
          is_active?: boolean;
          failed_login_attempts?: number;
          locked_until?: string | null;
          activated_at?: string | null;
          updated_at?: string;
        }
      >;
      staff_invites: TableDefinition<
        {
          id: string;
          user_id: string;
          employee_id: string;
          staff_account_id: string;
          token_hash: string;
          expires_at: string;
          used_at: string | null;
          created_by_auth_user_id: string;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          employee_id: string;
          staff_account_id: string;
          token_hash: string;
          expires_at: string;
          used_at?: string | null;
          created_by_auth_user_id: string;
          created_at?: string;
        },
        {
          expires_at?: string;
          used_at?: string | null;
        }
      >;
      schedule_weeks: TableDefinition<
        {
          id: string;
          user_id: string;
          week_start: string;
          revision: number;
          status: "draft" | "published" | "superseded";
          published_at: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          week_start: string;
          revision: number;
          status?: "draft" | "published" | "superseded";
          published_at?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          status?: "draft" | "published" | "superseded";
          published_at?: string | null;
          updated_at?: string;
        }
      >;
      schedule_shifts: TableDefinition<
        {
          id: string;
          user_id: string;
          schedule_week_id: string;
          employee_id: string;
          work_date: string;
          planned_start: string | null;
          planned_end: string | null;
          planned_break_minutes: number;
          is_day_off: boolean;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          schedule_week_id: string;
          employee_id: string;
          work_date: string;
          planned_start?: string | null;
          planned_end?: string | null;
          planned_break_minutes?: number;
          is_day_off?: boolean;
          created_at?: string;
          updated_at?: string;
        },
        {
          work_date?: string;
          planned_start?: string | null;
          planned_end?: string | null;
          planned_break_minutes?: number;
          is_day_off?: boolean;
          updated_at?: string;
        }
      >;
      employee_schedule_reads: TableDefinition<
        {
          id: string;
          user_id: string;
          employee_id: string;
          staff_account_id: string;
          schedule_week_id: string;
          read_at: string;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          employee_id: string;
          staff_account_id: string;
          schedule_week_id: string;
          read_at?: string;
          created_at?: string;
          updated_at?: string;
        },
        {
          read_at?: string;
          updated_at?: string;
        }
      >;
      punch_events: TableDefinition<
        {
          id: string;
          user_id: string;
          employee_id: string;
          staff_account_id: string;
          work_date: string;
          event_type: "clock_in" | "break_start" | "break_end" | "clock_out";
          occurred_at: string;
          source_ip: string;
          request_id: string;
          created_by_auth_user_id: string;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          employee_id: string;
          staff_account_id: string;
          work_date: string;
          event_type: "clock_in" | "break_start" | "break_end" | "clock_out";
          occurred_at?: string;
          source_ip: string;
          request_id: string;
          created_by_auth_user_id: string;
          created_at?: string;
        },
        {
          event_type?: "clock_in" | "break_start" | "break_end" | "clock_out";
          occurred_at?: string;
          source_ip?: string;
        }
      >;
      correction_requests: TableDefinition<
        {
          id: string;
          user_id: string;
          employee_id: string;
          staff_account_id: string;
          target_punch_event_id: string | null;
          work_date: string;
          requested_event_type: "clock_in" | "break_start" | "break_end" | "clock_out";
          requested_at: string;
          reason: string;
          status: "pending" | "approved" | "rejected";
          owner_effective_at: string | null;
          review_note: string | null;
          reviewed_by_auth_user_id: string | null;
          reviewed_at: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          employee_id: string;
          staff_account_id: string;
          target_punch_event_id?: string | null;
          work_date: string;
          requested_event_type: "clock_in" | "break_start" | "break_end" | "clock_out";
          requested_at: string;
          reason: string;
          status?: "pending" | "approved" | "rejected";
          owner_effective_at?: string | null;
          review_note?: string | null;
          reviewed_by_auth_user_id?: string | null;
          reviewed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          reason?: string;
          status?: "pending" | "approved" | "rejected";
          owner_effective_at?: string | null;
          review_note?: string | null;
          reviewed_by_auth_user_id?: string | null;
          reviewed_at?: string | null;
          updated_at?: string;
        }
      >;
      punch_event_adjustments: TableDefinition<
        {
          id: string;
          user_id: string;
          employee_id: string;
          work_date: string;
          original_punch_event_id: string | null;
          correction_request_id: string | null;
          supersedes_adjustment_id: string | null;
          event_type: "clock_in" | "break_start" | "break_end" | "clock_out";
          effective_at: string;
          source: "correction_approved" | "owner_manual";
          reason: string;
          created_by_auth_user_id: string;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          employee_id: string;
          work_date: string;
          original_punch_event_id?: string | null;
          correction_request_id?: string | null;
          supersedes_adjustment_id?: string | null;
          event_type: "clock_in" | "break_start" | "break_end" | "clock_out";
          effective_at: string;
          source: "correction_approved" | "owner_manual";
          reason: string;
          created_by_auth_user_id: string;
          created_at?: string;
        },
        Record<string, never>
      >;
      payable_work_adjustments: TableDefinition<
        {
          id: string;
          user_id: string;
          employee_id: string;
          attendance_day_id: string;
          previous_minutes: number;
          new_minutes: number;
          reason: string;
          created_by_auth_user_id: string;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          employee_id: string;
          attendance_day_id: string;
          previous_minutes: number;
          new_minutes: number;
          reason: string;
          created_by_auth_user_id: string;
          created_at?: string;
        },
        Record<string, never>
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
      publish_schedule_week: {
        Args: {
          p_schedule_week_id: string;
          p_expected_revision: number;
        };
        Returns: Database["public"]["Tables"]["schedule_weeks"]["Row"];
      };
      record_staff_punch: {
        Args: {
          p_staff_auth_user_id: string;
          p_event_type: string;
          p_request_id: string;
          p_source_ip: string;
        };
        Returns: Database["public"]["Tables"]["punch_events"]["Row"];
      };
      review_correction_request: {
        Args: {
          p_request_id: string;
          p_decision: "approved" | "rejected";
          p_owner_effective_at?: string | null;
          p_review_note?: string | null;
        };
        Returns: Database["public"]["Tables"]["correction_requests"]["Row"];
      };
      review_correction_request_and_apply_snapshot: {
        Args: {
          p_request_id: string;
          p_decision: "approved" | "rejected";
          p_owner_effective_at?: string | null;
          p_review_note?: string | null;
          p_supersedes_adjustment_id?: string | null;
          p_calculation_status?: string | null;
          p_anomaly_codes?: string[] | null;
          p_actual_break_minutes?: number | null;
          p_actual_work_minutes?: number | null;
          p_segments?: Json | null;
        };
        Returns: Database["public"]["Tables"]["correction_requests"]["Row"];
      };
      record_staff_login_failure: {
        Args: { p_staff_account_id: string };
        Returns: Database["public"]["Tables"]["staff_accounts"]["Row"];
      };
      clear_staff_login_failures: {
        Args: {
          p_staff_account_id: string;
          p_auth_user_id: string;
        };
        Returns: Database["public"]["Tables"]["staff_accounts"]["Row"];
      };
      replace_schedule_draft: {
        Args: {
          p_schedule_week_id: string;
          p_expected_revision: number;
          p_shifts: Json;
        };
        Returns: Database["public"]["Tables"]["schedule_weeks"]["Row"];
      };
      apply_staff_attendance_snapshot: {
        Args: {
          p_staff_auth_user_id: string;
          p_work_date: string;
          p_latest_punch_event_id: string;
          p_calculation_status: "not_started" | "in_progress" | "ready" | "needs_review";
          p_anomaly_codes: string[];
          p_actual_break_minutes: number;
          p_actual_work_minutes: number | null;
          p_segments: Json;
        };
        Returns: Database["public"]["Tables"]["attendance_days"]["Row"];
      };
      apply_missing_attendance_snapshot: {
        Args: {
          p_staff_auth_user_id: string;
          p_work_date: string;
          p_schedule_shift_id: string;
          p_anomaly_codes: string[];
        };
        Returns: Database["public"]["Tables"]["attendance_days"]["Row"];
      };
      apply_attendance_reconciliation_batch: {
        Args: { p_entries: Json };
        Returns: Json;
      };
      review_payable_work_day: {
        Args: {
          p_attendance_day_id: string;
          p_new_minutes: number;
          p_reason?: string | null;
        };
        Returns: Database["public"]["Tables"]["attendance_days"]["Row"];
      };
      confirm_normal_payable_work: {
        Args: { p_attendance_day_ids: string[] };
        Returns: number;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
