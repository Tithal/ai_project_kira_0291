"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn, signUp } from "@/app/lib/data";

export function AuthForm() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const password = String(data.get("password") ?? "");
    if (password.length < 6) {
      setError("Пароль має містити не менше 6 символів.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const email = String(data.get("email") ?? "").trim();
      if (mode === "login") {
        await signIn(email, password);
        router.push("/campaigns");
      } else {
        const hasSession = await signUp(email, password, String(data.get("name") ?? "").trim());
        if (hasSession) router.push("/campaigns");
        else setError("Перевірте електронну пошту, щоб підтвердити обліковий запис.");
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Не вдалося виконати вхід.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1">
        <button type="button" onClick={() => { setMode("login"); setError(""); }} className={mode === "login" ? "rounded-md bg-white py-2 font-semibold shadow" : "py-2"}>Вхід</button>
        <button type="button" onClick={() => { setMode("register"); setError(""); }} className={mode === "register" ? "rounded-md bg-white py-2 font-semibold shadow" : "py-2"}>Реєстрація</button>
      </div>
      {mode === "register" && (
        <label className="block text-sm font-medium">Ім&apos;я
          <input name="name" required className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" />
        </label>
      )}
      <label className="block text-sm font-medium">Електронна пошта
        <input name="email" type="email" required className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" />
      </label>
      <label className="block text-sm font-medium">Пароль
        <input name="password" type="password" minLength={6} required className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" />
      </label>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={busy} className="w-full rounded-md bg-violet-700 px-4 py-2 font-semibold text-white hover:bg-violet-800 disabled:opacity-60">
        {busy ? "Зачекайте..." : mode === "login" ? "Увійти" : "Зареєструватися"}
      </button>
    </form>
  );
}
