"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  deleteCharacter,
  getCharacterDetails,
  saveCharacter,
  validateImageFile,
  type Character,
} from "@/app/lib/data";

export function CharacterForm({
  campaignId: initialCampaignId,
  characterId = "",
  edit = false,
}: {
  campaignId?: string;
  characterId?: string;
  edit?: boolean;
}) {
  const router = useRouter();
  const [campaignId, setCampaignId] = useState(initialCampaignId ?? "");
  const [character, setCharacter] = useState<Character | null>(null);
  const [name, setName] = useState("");
  const [race, setRace] = useState("");
  const [className, setClassName] = useState("");
  const [level, setLevel] = useState("1");
  const [stats, setStats] = useState("");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | undefined>();
  const [preview, setPreview] = useState("");
  const previewUrl = useRef<string | null>(null);
  const [fileError, setFileError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [canEditPortrait, setCanEditPortrait] = useState(true);
  const [canEditText, setCanEditText] = useState(!edit);
  const [canDelete, setCanDelete] = useState(false);

  useEffect(() => {
    if (!edit || !characterId) return;
    void getCharacterDetails(characterId).then(({ character: value, isOwner, role }) => {
      setCharacter(value);
      setCampaignId(value.campaign_id);
      setName(value.name);
      setRace(value.race);
      setClassName(value.class_name);
      setLevel(String(value.level));
      setStats(value.stats ?? "");
      setNotes(value.notes ?? "");
      setCanEditPortrait(isOwner);
      setCanEditText(role === "gm" || isOwner);
      setCanDelete(isOwner);
      if (role === "player" && !isOwner) setError("Можна редагувати лише власного персонажа.");
    }).catch((loadError: unknown) => {
      setError(loadError instanceof Error ? loadError.message : "Не вдалося завантажити персонажа.");
    });
  }, [characterId, edit]);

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
    if (fileError || !campaignId) return;
    setError("");
    setBusy(true);
    try {
      const savedId = await saveCharacter({
        campaignId,
        characterId: characterId || undefined,
        name: name.trim(),
        race: race.trim(),
        className: className.trim(),
        level: Number(level),
        stats: stats.trim(),
        notes,
        ...(canEditPortrait && file ? { portrait: file } : {}),
      });
      router.push(`/characters/${savedId}`);
      router.refresh();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Не вдалося зберегти персонажа.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!characterId || !window.confirm("Видалити персонажа та його портрет?")) return;
    setError("");
    setBusy(true);
    try {
      const deletedCampaignId = await deleteCharacter(characterId);
      router.push(`/campaigns/${deletedCampaignId}`);
      router.refresh();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Не вдалося видалити персонажа.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5 rounded-xl border border-slate-200 bg-white p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium">Ім&apos;я героя
          <input name="name" required value={name} onChange={(event) => setName(event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" />
        </label>
        <label className="text-sm font-medium">Раса
          <input name="race" required value={race} onChange={(event) => setRace(event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" />
        </label>
        <label className="text-sm font-medium">Клас
          <input name="className" required value={className} onChange={(event) => setClassName(event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" />
        </label>
        <label className="text-sm font-medium">Рівень (1–20)
          <input name="level" type="number" required min={1} max={20} value={level} onChange={(event) => setLevel(event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" />
        </label>
      </div>
      <label className="block text-sm font-medium">Характеристики
        <input name="stats" value={stats} onChange={(event) => setStats(event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" />
      </label>
      <label className="block text-sm font-medium">Нотатки
        <textarea name="notes" value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={3000} rows={7} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" />
        <span className="mt-1 block text-right text-xs text-slate-500">{notes.length}/3000</span>
      </label>
      {canEditPortrait && (
        <label className="block text-sm font-medium">Портрет (JPG або PNG, до 5 МБ)
          <input type="file" accept="image/jpeg,image/png,.jpg,.jpeg,.png" onChange={(event) => void handleFileChange(event.target.files?.[0])} className="mt-1 block w-full text-sm" />
        </label>
      )}
      {fileError && <p role="alert" className="text-sm text-red-600">{fileError}</p>}
      {(preview || character?.portrait_url) && (
        <Image src={preview || character?.portrait_url || ""} alt="Портрет персонажа" width={160} height={160} unoptimized className="h-40 w-40 rounded-lg object-cover" />
      )}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-3">
        <button type="submit" disabled={busy || !canEditText} className="rounded-md bg-violet-700 px-4 py-2 font-semibold text-white disabled:opacity-60">{busy ? "Зачекайте..." : "Зберегти анкету"}</button>
        {canDelete && <button type="button" disabled={busy} onClick={handleDelete} className="rounded-md border border-red-300 px-4 py-2 text-red-700 disabled:opacity-60">Видалити персонажа</button>}
      </div>
    </form>
  );
}
