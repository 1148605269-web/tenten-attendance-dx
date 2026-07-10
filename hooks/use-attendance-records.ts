"use client";

import { useCallback, useEffect, useState } from "react";

import { fetchAttendanceRecordsFromDb } from "@/lib/attendance-db";
import { demoAttendanceResults } from "@/lib/mock-data";
import { ATTENDANCE_STORAGE_EVENT, loadAttendanceResults } from "@/lib/storage";
import type { AttendanceCheckResult } from "@/types/attendance";

export type AttendanceDataSource =
  | "database"
  | "empty-db"
  | "localStorage"
  | "sample";

export function useAttendanceRecords() {
  const [records, setRecords] = useState<AttendanceCheckResult[]>([]);
  const [source, setSource] = useState<AttendanceDataSource>("sample");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    const dbResult = await fetchAttendanceRecordsFromDb();

    if (dbResult.records.length > 0) {
      setRecords(dbResult.records);
      setSource("database");
      setError("");
      setIsLoading(false);
      return;
    }

    if (dbResult.isConfigured && dbResult.isAuthenticated) {
      setRecords([]);
      setSource("empty-db");
      setError(dbResult.error);
      setIsLoading(false);
      return;
    }

    const localRecords = loadAttendanceResults();

    if (localRecords.length > 0) {
      setRecords(localRecords);
      setSource("localStorage");
      setError(dbResult.error);
      setIsLoading(false);
      return;
    }

    setRecords(demoAttendanceResults);
    setSource("sample");
    setError(dbResult.error);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    refresh();
    window.addEventListener(ATTENDANCE_STORAGE_EVENT, refresh);
    window.addEventListener("storage", refresh);

    return () => {
      window.removeEventListener(ATTENDANCE_STORAGE_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [refresh]);

  return { records, source, error, isLoading, refresh };
}
