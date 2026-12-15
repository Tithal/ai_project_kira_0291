"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  deleteSession,
  getSessionDetails,
  saveSession,
  validateImageFile,
  type GameSession,
} from "@/app/lib/data";

export function SessionForm({
  campaignId: initialCampaignId,
  sessionId = "",
  edit = false,
}: {
  campaignId?: string;
  sessionId?: string;
  edit?: boolean;
}) {
  const router = useRouter();
  const [campaignId, setCampaignId] = useState(initialCampaignId ?? "");
  const [session, setSession] = useState<GameSession | null>(null);
  const [number, setNumber] = useState("1");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [chronicle, setChronicle] = useState("");
  const [file, setFile] = useState<File | undefined>();
  const [preview, setPreview] = useState("");
  const previewUrl = useRef<string | null>(null);
  const [fileError, setFileError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [canEdit, setCanEdit] = useState(!edit);

  useEffect(() => {
    if (!edit || !sessionId) return;
    void getSessionDetails(sessionId).then(({ session: value, role }) => {
      setSession(value);
      setCampaignId(value.campaign_id);
      setNumber(String(value.number));
      setTitle(value.title);
      setDate(value.date);
      setChronicle(value.chronicle ?? "");
      setCanEdit(role === "gm");
      if (role !== "gm") setError("Змінювати сесії може лише GM кампанії.");
    }).catch((loadError: unknown) => {
      setError(loadError instanceof Error ? loadError.message : "Не вдалося завантажити сесію.");
    });
  }, [edit, sessionId]);

  useEffect(() => () => {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
  }, []);

  async function handleFileChange(selected?: File) {
    setFileError("");
    setFile(undefined);
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = null;
    setPreview("");
    if (!selected) return;
    try {
      await validateImageFile(selected);
      setFile(selected);
      previewUrl.current = URL.createObjectURL(selected);
      setPreview(previewUrl.current);
    } catch (validationError) {
      setFileError(validationError instanceof Error ? validationError.message : "Недопустимий файл.");
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (fileError) return;
    setError("");
    setBusy(true);
    try {
      const savedId = await saveSession({
        campaignId: campaignId || undefined,
        sessionId: sessionId || undefined,
        number: Number(number),
        title: title.trim(),
        date,
        chronicle,
        ...(file ? { map: file } : {}),
      });
      router.push(`/sessions/${savedId}`);
      router.refresh();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Не вдалося зберегти сесію.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!sessionId || !window.confirm("Видалити запис сесії та її мапу?")) return;
    setError("");
    setBusy(true);
    try {
      const deletedCampaignId = await deleteSession(sessionId);
      router.push(`/campaigns/${deletedCampaignId}`);
      router.refresh();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Не вдалося видалити сесію.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5 rounded-xl border border-slate-200 bg-white p-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="text-sm font-medium">Номер сесії
          <input name="number" type="number" required min={1} value={number} onChange={(event) => setNumber(event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" />
        </label>
        <label className="text-sm font-medium sm:col-span-2">Назва
          <input name="title" required value={title} onChange={(event) => setTitle(event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" />
        </label>
      </div>
      <label className="block text-sm font-medium">Дата проведення
        <input name="date" type="date" required value={date} onChange={(event) => setDate(event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" />
      </label>
      <label className="block text-sm font-medium">Хроніка
        <textarea name="chronicle" value={chronicle} onChange={(event) => setChronicle(event.target.value)} maxLength={10000} rows={10} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" />
        <span className="mt-1 block text-right text-xs text-slate-500">{chronicle.length}/10000</span>
      </label>
      <label className="block text-sm font-medium">Мапа локації (JPG або PNG, до 5 МБ)
        <input type="file" accept="image/jpeg,image/png,.jpg,.jpeg,.png" onChange={(event) => void handleFileChange(event.target.files?.[0])} className="mt-1 block w-full text-sm" />
      </label>
      {fileError && <p role="alert" className="text-sm text-red-600">{fileError}</p>}
      {(preview || session?.map_url) && (
        <Image src={preview || session?.map_url || ""} alt="Мапа сесії" width={512} height={192} unoptimized className="h-48 w-full max-w-lg rounded-lg object-cover" />
      )}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-3">
        <button type="submit" disabled={busy || !canEdit} className="rounded-md bg-violet-700 px-4 py-2 font-semibold text-white disabled:opacity-60">{busy ? "Зачекайте..." : "Зберегти сесію"}</button>
        {edit && session && canEdit && <button type="button" disabled={busy} onClick={handleDelete} className="rounded-md border border-red-300 px-4 py-2 text-red-700 disabled:opacity-60">Видалити сесію</button>}
      </div>
    </form>
  );
}
