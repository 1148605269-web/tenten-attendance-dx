import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";

import { createAnnualWorkbook } from "@/lib/payroll/export-annual-xlsx";
import type { AnnualReport } from "@/lib/payroll/annual-report";

describe("createAnnualWorkbook", () => {
  it("creates bilingual summary and detail sheets with the expected totals", () => {
    const report: AnnualReport = {
      year: 2026,
      employees: [{
        employeeId: "uuid-1",
        employeeCode: "E001",
        name: "王小明",
        months: Array.from({ length: 12 }, (_, index) => ({
          month: index + 1,
          payableWorkMinutes: index === 0 ? 480 : 0,
          grossPayYen: index === 0 ? 9600 : 0,
          status: index === 0 ? "confirmed" : "missing"
        })),
        totalMinutes: 480,
        totalGrossPayYen: 9600
      }],
      details: [{
        month: "2026-01",
        employeeCode: "E001",
        name: "王小明",
        employmentType: "hourly",
        actualWorkMinutes: 488,
        payableWorkMinutes: 480,
        basePayYen: 9600,
        overtimeMinutes: 0,
        overtimePayYen: 0,
        absenceDeductionYen: 0,
        grossPayYen: 9600,
        confirmedAt: "2026-02-01T00:00:00Z"
      }]
    };

    const workbook = createAnnualWorkbook(report);
    expect(workbook.SheetNames).toEqual(["年度汇总_年間集計", "月度明细_月次明細"]);
    const rows = XLSX.utils.sheet_to_json<Record<string, string | number>>(workbook.Sheets["年度汇总_年間集計"]);
    expect(rows[0]["全年应发工资 / 年間支給予定額"]).toBe(9600);
  });
});
