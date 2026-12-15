"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getCampaignDetails, type CampaignDetails } from "@/app/lib/data";
import { CampaignSearch } from "./CampaignSearch";

export function CampaignDetail({ campaignId }: { campaignId: string }) {
  const [details, setDetails] = useState<CampaignDetails | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void getCampaignDetails(campaignId).then(setDetails).catch((loadError: unknown) => {
      setError(loadError instanceof Error ? loadError.message : "Не вдалося завантажити кампанію.");
    });
  }, [campaignId]);

  if (error) return <main className="mx-auto w-full max-w-6xl px-4 py-8"><p role="alert" className="text-red-600">{error}</p></main>;
  if (!details) return <main className="mx-auto w-full max-w-6xl px-4 py-8"><p className="text-slate-600">Завантаження кампанії...</p></main>;

  const { campaign, characters, sessions, role, currentUserId } = details;
  const hasOwnCharacter = characters.some((character) => character.user_id === currentUserId);
  const canCreateCharacter = role === "player" && !hasOwnCharacter;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row">
        <div>
          <p className="text-sm text-slate-500">Кампанія · {role === "gm" ? "Ви — GM" : "Гравець"}</p>
          <h1 className="text-3xl font-bold">{campaign.title}</h1>
        </div>
        {role === "gm" && (
          <div className="flex gap-2">
            <Link href={`/campaigns/${campaign.id}/edit`} className="rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold">Редагувати кампанію</Link>
            <Link href={`/campaigns/${campaign.id}/sessions/new`} className="rounded-md bg-violet-700 px-3 py-2 text-sm font-semibold text-white">Додати сесію</Link>
          </div>
        )}
      </div>
      <p className="mt-3 text-slate-600">
        {campaign.description} · {campaign.is_public ? "Публічна" : "Приватна"}
        {role === "gm" && <> · Код: {campaign.invite_code}</>}
      </p>

      <section className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">Склад партії</h2>
          {canCreateCharacter && <Link href={`/campaigns/${campaign.id}/characters/new`} className="text-sm font-semibold text-violet-700">Створити анкету персонажа</Link>}
        </div>
        {role === "player" && characters.length === 0 && (
          <p className="mt-3 text-sm text-slate-600">
            <Link href={`/campaigns/${campaign.id}/characters/new`} className="font-semibold text-violet-700">Створіть свого персонажа</Link>, щоб приєднатися до партії.
          </p>
        )}
        {role === "player" && hasOwnCharacter && (
          <p className="mt-3 text-sm text-slate-600">У цій кампанії можна мати лише одного персонажа на гравця.</p>
        )}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {characters.map((character) => (
            <Link key={character.id} href={`/characters/${character.id}`} className="rounded-xl border border-slate-200 bg-white p-5 hover:border-violet-300">
              <div className="flex items-start gap-4">
                {character.portrait_url && <Image src={character.portrait_url} alt={`Портрет ${character.name}`} width={72} height={72} unoptimized className="h-18 w-18 rounded-lg object-cover" />}
                <div>
                  <h3 className="text-lg font-semibold">{character.name}</h3>
                  <p className="text-sm text-slate-600">{character.race} · {character.class_name} · Рівень {character.level}</p>
                  <p className="mt-3 text-sm text-slate-500">Гравець: {character.player_name}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="mb-4 text-xl font-bold">Журнал сесій</h2>
        <CampaignSearch sessions={sessions} />
      </section>
    </main>
  );
}
