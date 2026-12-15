"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/app/lib/supabase";
import { signOut } from "@/app/lib/data";

export function AppNav() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const supabase = getSupabaseClient();
    void supabase.auth.getUser().then(({ data, error: authError }) => {
      if (authError && authError.name !== "AuthSessionMissingError") setError(authError.message);
      setUser(data.user);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setError("");
    });
    return () => subscription.unsubscribe();
  }, []);

  async function handleSignOut() {
    try {
      await signOut();
      router.push("/");
    } catch (signOutError) {
      setError(signOutError instanceof Error ? signOutError.message : "Не вдалося вийти.");
    }
  }

  return (
    <header className="border-b border-slate-800 bg-slate-950 text-white">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <Link href="/campaigns" className="text-lg font-bold">
          D&D Manager
        </Link>
        <div className="flex gap-4 text-sm">
          <Link href="/campaigns" className="hover:text-violet-300">Мої кампанії</Link>
          <Link href="/catalog" className="hover:text-violet-300">Каталог</Link>
          {user ? (
            <button type="button" onClick={handleSignOut} className="hover:text-violet-300">Вийти</button>
          ) : (
            <Link href="/" className="hover:text-violet-300">Увійти</Link>
          )}
        </div>
      </nav>
      {error && <p role="alert" className="mx-auto max-w-6xl px-4 pb-2 text-sm text-red-300">{error}</p>}
    </header>
  );
}
