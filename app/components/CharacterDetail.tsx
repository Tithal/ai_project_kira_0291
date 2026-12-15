"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getCharacterDetails, type CharacterDetails } from "@/app/lib/data";

export function CharacterDetail({ characterId }: { characterId: string }) {
  const [details, setDetails] = useState<CharacterDetails | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void getCharacterDetails(characterId).then(setDetails).catch((loadError: unknown) => {
      setError(loadError instanceof Error ? loadError.message : "Не вдалося завантажити персонажа.");
    });
  }, [characterId]);

  if (error) return <main className="mx-auto w-full max-w-3xl px-4 py-8"><p role="alert" className="text-red-600">{error}</p></main>;
  if (!details) return <main className="mx-auto w-full max-w-3xl px-4 py-8"><p className="text-slate-600">Завантаження персонажа...</p></main>;

  const { character, role, isOwner } = details;
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8">
      <Link href={`/campaigns/${character.campaign_id}`} className="text-sm text-violet-700">← До кампанії</Link>
      <div className="mt-3 flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">Анкета персонажа · {character.player_name}</p>
          <h1 className="text-3xl font-bold">{character.name}</h1>
        </div>
        {(role === "gm" || isOwner) && <Link href={`/characters/${character.id}/edit`} className="rounded-md bg-violet-700 px-3 py-2 text-sm font-semibold text-white">Редагувати</Link>}
      </div>
      {character.portrait_url && <Image src={character.portrait_url} alt={`Портрет ${character.name}`} width={256} height={256} unoptimized className="mt-6 h-64 w-64 rounded-xl object-cover" />}
      <div className="mt-6 grid gap-4 rounded-xl border border-slate-200 bg-white p-6 sm:grid-cols-2">
        <div><span className="text-sm text-slate-500">Раса</span><p className="font-semibold">{character.race}</p></div>
        <div><span className="text-sm text-slate-500">Клас</span><p className="font-semibold">{character.class_name}</p></div>
        <div><span className="text-sm text-slate-500">Рівень</span><p className="font-semibold">{character.level}</p></div>
        <div><span className="text-sm text-slate-500">Останнє оновлення</span><p className="font-semibold">{new Date(character.updated_at).toLocaleString("uk-UA")}</p></div>
        {character.stats && <div className="sm:col-span-2"><span className="text-sm text-slate-500">Характеристики</span><p className="mt-1">{character.stats}</p></div>}
        <div className="sm:col-span-2"><span className="text-sm text-slate-500">Нотатки</span><p className="mt-1 whitespace-pre-wrap">{character.notes}</p></div>
      </div>
    </main>
  );
}
