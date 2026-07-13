"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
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
        <LineChart data={data} margin={{ top: 8, right: 16, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis
            dataKey="month"
            tickLine={false}
            axisLine={false}
            tick={{ fill: "#64748B", fontSize: 12 }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
            tick={{ fill: "#64748B", fontSize: 12 }}
          />
          <Tooltip
            cursor={{ stroke: "#CBD5E1", strokeDasharray: "4 4" }}
            contentStyle={{
              borderRadius: 8,
              border: "1px solid #E2E8F0",
              boxShadow: "0 10px 24px rgba(15, 23, 42, 0.08)"
            }}
          />
          <Legend iconType="circle" />
          <Line
            type="monotone"
            dataKey="late"
            name="遅刻"
            stroke="#F59E0B"
            strokeWidth={2}
            dot={{ r: 3 }}
            activeDot={{ r: 5 }}
          />
          <Line
            type="monotone"
            dataKey="earlyLeave"
            name="早退"
            stroke="#EAB308"
            strokeWidth={2}
            dot={{ r: 3 }}
          />
          <Line
            type="monotone"
            dataKey="absent"
            name="欠勤"
            stroke="#E11D48"
            strokeWidth={2}
            dot={{ r: 3 }}
          />
          <Line
            type="monotone"
            dataKey="longWork"
            name="長時間勤務"
            stroke="#0284C7"
            strokeWidth={2}
            dot={{ r: 3 }}
          />
          <Line
            type="monotone"
            dataKey="shortBreak"
            name="休憩不足"
            stroke="#EA580C"
            strokeWidth={2}
            dot={{ r: 3 }}
          />
          <Line
            type="monotone"
            dataKey="missingClock"
            name="打刻漏れ"
            stroke="#64748B"
            strokeWidth={2}
            dot={{ r: 3 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
