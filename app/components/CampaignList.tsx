"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getMyCampaigns, type CampaignSummary } from "@/app/lib/data";
import { JoinCampaignForm } from "./JoinCampaignForm";

export function CampaignList() {
  const [campaigns, setCampaigns] = useState<CampaignSummary[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void getMyCampaigns().then(setCampaigns).catch((loadError: unknown) => {
      setError(loadError instanceof Error ? loadError.message : "Не вдалося завантажити кампанії.");
    }).finally(() => setLoading(false));
  }, []);

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">Ваші кампанії</p>
          <h1 className="text-3xl font-bold">Кампанії</h1>
        </div>
        <Link href="/campaigns/new" className="rounded-md bg-violet-700 px-4 py-2 font-semibold text-white">Створити кампанію</Link>
      </div>
      <div className="mt-6"><JoinCampaignForm /></div>
      {error && <p role="alert" className="mt-5 text-sm text-red-600">{error}</p>}
      {loading && <p className="mt-5 text-slate-600">Завантаження кампаній...</p>}
      {!loading && !error && campaigns.length === 0 && (
        <p className="mt-5 rounded-xl border border-slate-200 bg-white p-5 text-slate-600">У вас поки немає кампаній.</p>
      )}
     <div className="mt-6 grid gap-4 md:grid-cols-2">
        {Array.from(new Map(campaigns.map((item) => [item.id, item])).values()).map(
          (campaign) => (
            <Link
              key={campaign.id}
              href={`/campaigns/${campaign.id}`}
              className="rounded-xl border border-slate-200 bg-white p-5 transition hover:border-violet-400"
            >
              <div className="flex justify-between gap-3">
                <h2 className="text-xl font-semibold">{campaign.title}</h2>
                <span className="rounded-full bg-violet-100 px-2 py-1 text-xs font-semibold text-violet-700">
                  {campaign.role === "gm" ? "GM" : "Гравець"}
                </span>
              </div>
              <p className="mt-2 text-slate-600">{campaign.description}</p>
              {campaign.role === "gm" && (
                <p className="mt-4 text-sm text-slate-500">Код: {campaign.invite_code}</p>
              )}
            </Link>
          )
        )}
      </div>
    </main>
  );
}