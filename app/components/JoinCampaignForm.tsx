"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { joinCampaign } from "@/app/lib/data";

export function JoinCampaignForm() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code") ?? "").trim();
    setMessage("");
    setBusy(true);
    try {
      const campaign = await joinCampaign(code);
      router.push(`/campaigns/${campaign.id}`);
      router.refresh();
    } catch (submitError) {
      setMessage(submitError instanceof Error ? submitError.message : "Не вдалося приєднатися до кампанії.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row">
      <label className="flex-1 text-sm font-medium">Код запрошення
        <input name="code" required pattern="[A-Za-z0-9]{6}" maxLength={6} placeholder="Напр. DND123" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 uppercase" />
      </label>
      <button type="submit" disabled={busy} className="self-end rounded-md bg-violet-700 px-4 py-2.5 font-semibold text-white disabled:opacity-60">{busy ? "Зачекайте..." : "Приєднатися"}</button>
      {message && <p role="alert" className="self-center text-sm text-red-600">{message}</p>}
    </form>
  );
}
