"use client";

import { useCallback, useEffect, useState } from "react";

import { fetchEmployees } from "@/lib/repositories/employees";
import type { Employee } from "@/types/employee";

export function useEmployees(includeInactive = true) {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setIsLoading(true);
    try {
      setEmployees(await fetchEmployees(includeInactive));
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "员工读取失败 / 従業員を読み込めませんでした");
    } finally {
      setIsLoading(false);
    }
  }, [includeInactive]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { employees, isLoading, error, refresh };
}
