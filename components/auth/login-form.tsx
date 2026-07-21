"use client";

import { FormEvent, useState } from "react";
import { Eye, EyeOff, LockKeyhole, LogIn, Mail, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

type PasswordFieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  isVisible: boolean;
  onToggleVisible: () => void;
  autoComplete: "current-password" | "new-password";
};

function PasswordField({
  id,
  label,
  value,
  onChange,
  isVisible,
  onToggleVisible,
  autoComplete
}: PasswordFieldProps) {
  return (
    <label className="block" htmlFor={id}>
      <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
        <LockKeyhole className="h-4 w-4 text-brand-leaf" aria-hidden="true" />
        {label}
      </span>
      <div className="relative">
        <Input
          id={id}
          type={isVisible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="8文字以上 / 至少8位"
          minLength={8}
          autoComplete={autoComplete}
          required
          className="pr-11"
        />
        <button
          type="button"
          onClick={onToggleVisible}
          className="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-r-md text-slate-400 transition hover:text-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-leaf"
          aria-label={
            isVisible
              ? "パスワードを隠す / 隐藏密码"
              : "パスワードを表示 / 显示密码"
          }
        >
          {isVisible ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </label>
  );
}

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isConfirmPasswordVisible, setIsConfirmPasswordVisible] = useState(false);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    if (!isSupabaseConfigured) {
      setMessage("Supabase環境変数が未設定です。先に.env.localを設定してください。");
      return;
    }

    if (!password) {
      setMessage("パスワードを入力してください / 请输入密码");
      return;
    }

    if (password.length < 8) {
      setMessage("パスワードは8文字以上です / 密码至少8位");
      return;
    }

    if (mode === "signup") {
      if (!confirmPassword) {
        setMessage("確認パスワードを入力してください / 请输入确认密码");
        return;
      }

      if (password !== confirmPassword) {
        setMessage("パスワードが一致しません / 两次密码不一致");
        return;
      }
    }

    setIsSubmitting(true);
    if (mode === "signup") {
      try {
        const checkResponse = await fetch("/api/auth/password-check", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password })
        });
        const checkResult = (await checkResponse.json()) as {
          compromised?: boolean;
          error?: string;
        };
        if (!checkResponse.ok) {
          setMessage(checkResult.error || "密码安全检查失败，请稍后重试");
          setIsSubmitting(false);
          return;
        }
        if (checkResult.compromised) {
          setMessage(
            "这个密码曾出现在已知数据泄露中，请换一个未使用过的密码 / 漏えい済みのパスワードは使用できません"
          );
          setIsSubmitting(false);
          return;
        }
      } catch {
        setMessage("暂时无法完成密码安全检查，请稍后重试");
        setIsSubmitting(false);
        return;
      }
    }

    const supabase = createClient();
    const authResult =
      mode === "login"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({
            email,
            password,
            options: {
              data: {
                display_name: email.split("@")[0]
              }
            }
          });

    setIsSubmitting(false);

    if (authResult.error) {
      setMessage(`認証に失敗しました / 登录失败: ${authResult.error.message}`);
      return;
    }

    if (authResult.data.session) {
      const requested = new URLSearchParams(window.location.search).get("redirectTo");
      const redirectTo = requested?.startsWith("/") && !requested.startsWith("//")
        ? requested
        : "/dashboard";
      router.push(redirectTo);
      router.refresh();
      return;
    }

    setMessage(
      "登録メールを確認してください / 请确认注册邮箱中的验证邮件"
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <label className="block">
        <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
          <Mail className="h-4 w-4 text-brand-leaf" aria-hidden="true" />
          メールアドレス / 邮箱
        </span>
        <Input
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="owner@tiantian-fruits.jp"
          autoComplete="email"
          required
        />
      </label>

      <PasswordField
        id="password"
        label="パスワード / 密码"
        value={password}
        onChange={setPassword}
        isVisible={isPasswordVisible}
        onToggleVisible={() => setIsPasswordVisible((current) => !current)}
        autoComplete={mode === "login" ? "current-password" : "new-password"}
      />

      {mode === "signup" ? (
        <PasswordField
          id="confirm-password"
          label="パスワード確認 / 确认密码"
          value={confirmPassword}
          onChange={setConfirmPassword}
          isVisible={isConfirmPasswordVisible}
          onToggleVisible={() =>
            setIsConfirmPasswordVisible((current) => !current)
          }
          autoComplete="new-password"
        />
      ) : null}

      <div className="grid grid-cols-2 gap-2 rounded-md border border-slate-200 bg-slate-100/80 p-1">
        <button
          type="button"
          onClick={() => setMode("login")}
          className={`rounded px-3 py-2 text-sm font-medium transition ${
            mode === "login"
              ? "bg-white text-brand-forest shadow-sm"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          ログイン
        </button>
        <button
          type="button"
          onClick={() => setMode("signup")}
          className={`rounded px-3 py-2 text-sm font-medium transition ${
            mode === "signup"
              ? "bg-white text-brand-forest shadow-sm"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          新規登録
        </button>
      </div>

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {mode === "login" ? (
          <LogIn className="h-4 w-4" aria-hidden="true" />
        ) : (
          <UserPlus className="h-4 w-4" aria-hidden="true" />
        )}
        {isSubmitting
          ? "処理中..."
          : mode === "login"
            ? "ログイン"
            : "新規登録"}
      </Button>

      {message ? (
        <p className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-600">
          {message}
        </p>
      ) : null}
    </form>
  );
}
