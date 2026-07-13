"use client";

import { useMemo } from "react";
import { AlertTriangle, Clock, UserCheck, Users } from "lucide-react";

import { MonthlyAnomaliesChart } from "@/components/charts/monthly-anomalies-chart";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@/components/ui/card";
import { SeverityBadge } from "@/components/ui/status-badge";
import { Table, Td, Th } from "@/components/ui/table";
import { useAttendanceRecords } from "@/hooks/use-attendance-records";
import { calculateOvertimeMinutes } from "@/lib/attendance-rules";
import type { ChartPoint } from "@/types";
import type { AttendanceCheckResult } from "@/types/attendance";

const iconMap = [Users, AlertTriangle, UserCheck, Clock];
const toneMap = {
  green: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  amber: "bg-amber-50 text-amber-700 ring-amber-100",
  rose: "bg-rose-50 text-rose-700 ring-rose-100",
  blue: "bg-sky-50 text-sky-700 ring-sky-100"
};

function buildMonthlyChart(records: AttendanceCheckResult[]): ChartPoint[] {
  const map = new Map<string, ChartPoint>();

  records.forEach((record) => {
    const monthNumber = Number(record.date.slice(5, 7));
    const month = `${monthNumber}月`;
    const current = map.get(month) ?? {
      month,
      late: 0,
      earlyLeave: 0,
      absent: 0,
      longWork: 0,
      shortBreak: 0,
      missingClock: 0
    };

    if (record.anomaly_types.includes("late")) {
      current.late += 1;
    }

    if (record.anomaly_types.includes("early_leave")) {
      current.earlyLeave += 1;
    }

    if (record.anomaly_types.includes("absent")) {
      current.absent += 1;
    }

    if (record.anomaly_types.includes("long_work")) {
      current.longWork += 1;
    }

    if (record.anomaly_types.includes("short_break")) {
      current.shortBreak += 1;
    }

    if (record.anomaly_types.includes("missing_clock")) {
      current.missingClock += 1;
    }

    map.set(month, current);
  });

  return Array.from(map.values()).sort((a, b) => {
    return Number(a.month.replace("月", "")) - Number(b.month.replace("月", ""));
  });
}

export function DashboardContent() {
  const { records, source, error, isLoading } = useAttendanceRecords();
  const isEmptyDb = source === "empty-db";
  const anomalyRecords = records
    .filter((record) => record.anomaly_types.length > 0)
    .sort((a, b) => b.date.localeCompare(a.date));

  const kpis = useMemo(() => {
    const totalEmployees = new Set(records.map((record) => record.employee_id)).size;
    const absentCount = records.filter((record) =>
      record.anomaly_types.includes("absent")
    ).length;
    const overtimeHours =
      records.reduce(
        (sum, record) => sum + calculateOvertimeMinutes(record),
        0
      ) / 60;

    return [
      {
        labelJa: "総従業員数",
        labelZh: "员工总数",
        value: String(totalEmployees),
        trend:
          source === "database"
            ? "DB集計"
            : isEmptyDb
              ? "DBデータなし"
              : "demo表示",
        tone: "green" as const
      },
      {
        labelJa: "今月の異常件数",
        labelZh: "本月异常数",
        value: String(anomalyRecords.length),
        trend: `高リスク ${records.filter((record) => record.severity === "high").length}件`,
        tone: "amber" as const
      },
      {
        labelJa: "欠勤数",
        labelZh: "缺勤数",
        value: String(absentCount),
        trend: "status=absent",
        tone: "rose" as const
      },
      {
        labelJa: "残業時間",
        labelZh: "加班时间",
        value: `${overtimeHours.toFixed(1)}h`,
        trend: "退勤が予定終了を超過",
        tone: "blue" as const
      }
    ];
  }, [anomalyRecords.length, isEmptyDb, records, source]);

  const chartData = buildMonthlyChart(records);

  return (
    <>
      <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-800 shadow-sm shadow-emerald-100/60">
        {source === "database"
          ? "Supabase DBからKPIを再計算しています / 正在根据数据库重新计算KPI"
          : isEmptyDb
            ? "まだ勤怠データがありません。CSVをアップロードしてDBに保存してください。 / 暂无勤怠数据。请上传CSV并保存到数据库。"
            : source === "localStorage"
              ? "未ログインまたはdemo modeのため、未保存CSVプレビューを表示しています / 未登录或demo模式，显示未保存CSV预览"
              : "demo modeとしてサンプル判定結果を表示しています / demo模式显示样本判定结果"}
      </div>

      {error && source !== "database" ? (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-800 shadow-sm shadow-amber-100/60">
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi, index) => {
          const Icon = iconMap[index];
          return (
            <Card key={kpi.labelJa} className="overflow-hidden">
              <CardContent className="relative flex items-start justify-between gap-4">
                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-forest via-brand-leaf to-brand-citrus" />
                <div>
                  <p className="text-sm font-medium text-slate-500">
                    {kpi.labelJa}
                  </p>
                  <p className="text-xs text-slate-400">{kpi.labelZh}</p>
                  <p className="mt-3 text-3xl font-semibold tracking-normal text-slate-950">
                    {kpi.value}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{kpi.trend}</p>
                </div>
                <div className={`rounded-lg p-2.5 ring-1 ring-inset ${toneMap[kpi.tone]}`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <Card>
          <CardHeader>
            <CardTitle>月別異常推移 / 月度异常趋势</CardTitle>
            <CardDescription>
              {isLoading ? "読込中..." : "勤怠判定結果から集計"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <MonthlyAnomaliesChart data={chartData} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>最近の異常一覧 / 最近异常列表</CardTitle>
            <CardDescription>最新の異常レコード</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <thead>
                <tr>
                  <Th>日付</Th>
                  <Th>従業員</Th>
                  <Th>判定</Th>
                </tr>
              </thead>
              <tbody>
                {anomalyRecords.length === 0 ? (
                  <tr>
                    <Td colSpan={3} className="py-8 text-center text-slate-500">
                      まだ勤怠データがありません。CSVをアップロードしてDBに保存してください。 / 暂无勤怠数据。请上传CSV并保存到数据库。
                    </Td>
                  </tr>
                ) : (
                  anomalyRecords.slice(0, 6).map((record) => (
                    <tr key={record.id}>
                      <Td>{record.date}</Td>
                      <Td>
                        <span className="block font-medium text-slate-900">
                          {record.name}
                        </span>
                        <span className="text-xs text-slate-400">
                          {record.employee_id}
                        </span>
                      </Td>
                      <Td>
                        <SeverityBadge
                          severity={record.severity}
                          label={record.anomaly_label}
                        />
                      </Td>
                    </tr>
                  ))
                )}
              </tbody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
