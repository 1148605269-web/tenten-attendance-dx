"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

import type { ChartPoint } from "@/types";

export function MonthlyAnomaliesChart({ data }: { data: ChartPoint[] }) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
          <XAxis dataKey="month" tickLine={false} axisLine={false} />
          <YAxis tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip
            cursor={{ fill: "#F8FAFC" }}
            contentStyle={{
              borderRadius: 8,
              border: "1px solid #E2E8F0",
              boxShadow: "0 10px 24px rgba(15, 23, 42, 0.08)"
            }}
          />
          <Legend />
          <Bar dataKey="late" name="遅刻" fill="#F59E0B" radius={[4, 4, 0, 0]} />
          <Bar
            dataKey="earlyLeave"
            name="早退"
            fill="#EAB308"
            radius={[4, 4, 0, 0]}
          />
          <Bar dataKey="absent" name="欠勤" fill="#E11D48" radius={[4, 4, 0, 0]} />
          <Bar
            dataKey="longWork"
            name="長時間勤務"
            fill="#0284C7"
            radius={[4, 4, 0, 0]}
          />
          <Bar
            dataKey="shortBreak"
            name="休憩不足"
            fill="#EA580C"
            radius={[4, 4, 0, 0]}
          />
          <Bar
            dataKey="missingClock"
            name="打刻漏れ"
            fill="#64748B"
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
