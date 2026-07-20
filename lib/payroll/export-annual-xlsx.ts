import * as XLSX from "xlsx";

import { formatDuration } from "@/lib/attendance/time";
import type { AnnualReport } from "@/lib/payroll/annual-report";

export function createAnnualWorkbook(report: AnnualReport) {
  const summary = report.employees.map((employee) => {
    const row: Record<string, string | number> = {
      "员工编号 / 従業員ID": employee.employeeCode,
      "姓名 / 氏名": employee.name
    };
    for (const month of employee.months) {
      row[`${month.month}月工时 / 勤務時間`] = month.status === "confirmed" ? formatDuration(month.payableWorkMinutes) : "未确认 / 未確定";
      row[`${month.month}月工资 / 給与`] = month.status === "confirmed" ? month.grossPayYen : "未确认 / 未確定";
    }
    row["全年工时 / 年間勤務時間"] = formatDuration(employee.totalMinutes);
    row["全年应发工资 / 年間支給予定額"] = employee.totalGrossPayYen;
    return row;
  });

  const details = report.details.map((detail) => ({
    "年月 / 年月": detail.month,
    "员工编号 / 従業員ID": detail.employeeCode,
    "姓名 / 氏名": detail.name,
    "工资类型 / 雇用区分": detail.employmentType === "hourly" ? "小时工 / 時給" : "正式员工 / 正社員",
    "实际工时 / 実働時間": formatDuration(detail.actualWorkMinutes),
    "计薪工时 / 給与計算時間": formatDuration(detail.payableWorkMinutes),
    "基本工资 / 基本給": detail.basePayYen,
    "加班工时 / 残業時間": formatDuration(detail.overtimeMinutes),
    "加班费 / 残業代": detail.overtimePayYen,
    "缺勤扣款 / 欠勤控除": detail.absenceDeductionYen,
    "应发工资 / 支給予定額": detail.grossPayYen,
    "确认时间 / 確定日時": detail.confirmedAt
  }));

  const workbook = XLSX.utils.book_new();
  const summarySheet = XLSX.utils.json_to_sheet(summary);
  const detailSheet = XLSX.utils.json_to_sheet(details);
  summarySheet["!freeze"] = { xSplit: 2, ySplit: 1 };
  detailSheet["!freeze"] = { xSplit: 3, ySplit: 1 };
  summarySheet["!autofilter"] = { ref: summarySheet["!ref"]! };
  detailSheet["!autofilter"] = { ref: detailSheet["!ref"]! };
  summarySheet["!cols"] = [
    { wch: 20 },
    { wch: 18 },
    ...Array.from({ length: 24 }, () => ({ wch: 23 })),
    { wch: 25 },
    { wch: 30 }
  ];
  detailSheet["!cols"] = [
    { wch: 14 }, { wch: 20 }, { wch: 18 }, { wch: 22 },
    { wch: 22 }, { wch: 25 }, { wch: 20 }, { wch: 22 },
    { wch: 18 }, { wch: 20 }, { wch: 22 }, { wch: 28 }
  ];

  for (let row = 1; row <= summary.length; row += 1) {
    for (const column of [...Array.from({ length: 12 }, (_, index) => 3 + index * 2), 27]) {
      const cell = summarySheet[XLSX.utils.encode_cell({ r: row, c: column })];
      if (cell?.t === "n") cell.z = '¥#,##0';
    }
  }
  for (let row = 1; row <= details.length; row += 1) {
    for (const column of [6, 8, 9, 10]) {
      const cell = detailSheet[XLSX.utils.encode_cell({ r: row, c: column })];
      if (cell?.t === "n") cell.z = '¥#,##0';
    }
  }
  XLSX.utils.book_append_sheet(workbook, summarySheet, "年度汇总_年間集計");
  XLSX.utils.book_append_sheet(workbook, detailSheet, "月度明细_月次明細");
  return workbook;
}

export function downloadAnnualWorkbook(report: AnnualReport) {
  XLSX.writeFile(createAnnualWorkbook(report), `天天鲜果-${report.year}年度工资汇总.xlsx`);
}
