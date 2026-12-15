"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createCampaign, deleteCampaign, getCampaign, updateCampaign, type Campaign } from "@/app/lib/data";

export function CampaignForm({ campaignId, edit = false }: { campaignId?: string; edit?: boolean }) {
  const router = useRouter();
  const [titleError, setTitleError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [system, setSystem] = useState("D&D 5e");
  const [isPublic, setIsPublic] = useState(false);

  useEffect(() => {
    if (!edit || !campaignId) return;
    void getCampaign(campaignId).then((value) => {
      setCampaign(value);
      setTitle(value.title);
      setDescription(value.description ?? "");
      setSystem(value.system ?? "");
      setIsPublic(value.is_public);
    }).catch((loadError: unknown) => {
      setError(loadError instanceof Error ? loadError.message : "Не вдалося завантажити кампанію.");
    });
  }, [campaignId, edit]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setTitleError("Введіть назву кампанії.");
      return;
    }
    setTitleError("");
    setError("");
    setBusy(true);
    try {
      const input = { title: cleanTitle, description: description.trim(), system: system.trim(), isPublic };
      if (edit && campaignId) {
        await updateCampaign(campaignId, input);
        router.push(`/campaigns/${campaignId}`);
      } else {
        const created = await createCampaign(input);
        router.push(`/campaigns/${created.id}`);
      }
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Не вдалося зберегти кампанію.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!campaignId || !window.confirm("Видалити кампанію та всі пов'язані записи й зображення?")) return;
    setError("");
    setBusy(true);
    try {
      await deleteCampaign(campaignId);
      router.push("/campaigns");
      router.refresh();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Не вдалося видалити кампанію.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5 rounded-xl border border-slate-200 bg-white p-6">
      <label className="block text-sm font-medium">Назва кампанії *
        <input name="title" value={title} onChange={(event) => setTitle(event.target.value)} required className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" />
      </label>
      {titleError && <p role="alert" className="text-sm text-red-600">{titleError}</p>}
      <label className="block text-sm font-medium">Опис
        <textarea name="description" value={description} onChange={(event) => setDescription(event.target.value)} rows={5} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" />
      </label>
      <label className="block text-sm font-medium">Ігрова система
        <input name="system" value={system} onChange={(event) => setSystem(event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" />
      </label>
      <label className="flex items-center gap-3 text-sm font-medium">
        <input name="public" type="checkbox" checked={isPublic} onChange={(event) => setIsPublic(event.target.checked)} className="h-4 w-4" />
        Публічна кампанія
      </label>
      {edit && campaign && (
        <div className="rounded-md bg-slate-100 px-3 py-2 text-sm">
          Код запрошення: <strong>{campaign.invite_code}</strong>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-3">
        <button type="submit" disabled={busy || (edit && !campaign)} className="rounded-md bg-violet-700 px-4 py-2 font-semibold text-white disabled:opacity-60">
          {busy ? "Зачекайте..." : edit ? "Зберегти кампанію" : "Створити кампанію"}
        </button>
        {edit && (
          <>
            <button type="button" onClick={() => router.push(`/campaigns/${campaignId}`)} className="rounded-md border border-slate-300 px-4 py-2">Скасувати</button>
            <button type="button" disabled={busy} onClick={handleDelete} className="rounded-md border border-red-300 px-4 py-2 text-red-700 disabled:opacity-60">Видалити</button>
          </>
        )}
      </div>
    </form>
  );
}
