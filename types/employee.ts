export type EmploymentType = "hourly" | "salaried";

export type Employee = {
  id: string;
  employeeId: string;
  name: string;
  isActive: boolean;
};

export type CompensationRate = {
  id: string;
  employeeId: string;
  employmentType: EmploymentType;
  hourlyRateYen: number | null;
  monthlySalaryYen: number | null;
  requiredMonthlyMinutes: number | null;
  overtimeHourlyRateYen: number | null;
  effectiveMonth: string;
};

export type CompensationRateInput = Omit<CompensationRate, "id" | "employeeId">;
