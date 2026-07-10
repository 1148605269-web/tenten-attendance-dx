"use client";

import { useEffect, useState } from "react";
import { LogOut, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

export function LogoutButton() {
  const router = useRouter();
  const [email, setEmail] = useState("Demo管理者");

  useEffect(() => {
    if (!isSupabaseConfigured) {
      return;
    }

    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      setEmail(data.user?.email ?? "Demo管理者");
    });
  }, []);

  async function handleLogout() {
    if (isSupabaseConfigured) {
      const supabase = createClient();
      await supabase.auth.signOut();
    }

    router.push("/login");
    router.refresh();
  }

  return (
    <Button type="button" variant="secondary" size="sm" onClick={handleLogout}>
      <UserRound className="h-4 w-4" aria-hidden="true" />
      <span className="hidden max-w-40 truncate sm:inline">{email}</span>
      <LogOut className="h-4 w-4" aria-hidden="true" />
    </Button>
  );
}
