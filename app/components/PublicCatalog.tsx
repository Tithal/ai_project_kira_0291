"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getPublicCampaigns } from "@/app/lib/data";

type PublicCampaign = Awaited<ReturnType<typeof getPublicCampaigns>>[number];

export function PublicCatalog() {
  const [campaigns, setCampaigns] = useState<PublicCampaign[]>([]);
  const [reported, setReported] = useState<string[]>([]);
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void getPublicCampaigns().then(setCampaigns).catch((loadError: unknown) => {
      setError(loadError instanceof Error ? loadError.message : "Не вдалося завантажити каталог.");
    }).finally(() => setLoading(false));
  }, []);

  function report(id: string, reason: string) {
    if (reported.includes(id)) {
      setConfirmation("Скаргу вже надіслано.");
      return;
    }
    setReported((current) => [...current, id]);
    setConfirmation(`Скаргу прийнято: ${reason}.`);
  }

  if (loading) return <p className="text-slate-600">Завантаження каталогу...</p>;
  if (error) return <p role="alert" className="text-red-600">{error}</p>;

  return (
    <div className="space-y-4">
      {confirmation && <p role="status" className="rounded-md bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{confirmation}</p>}
      {campaigns.map((campaign) => (
        <article key={campaign.id} className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row">
            <div>
              <h2 className="text-xl font-semibold">{campaign.title}</h2>
              <p className="mt-1 text-slate-600">{campaign.description}</p>
            </div>
            <Link href={`/campaigns/${campaign.id}`} className="self-start rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold">Відкрити</Link>
          </div>
          <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-4">
            <span className="text-sm text-slate-500">Поскаржитися:</span>
            <button type="button" disabled={reported.includes(campaign.id)} onClick={() => report(campaign.id, "Контент 18+")} className="rounded-md border px-3 py-1.5 text-sm disabled:opacity-50">Контент 18+</button>
            <button type="button" disabled={reported.includes(campaign.id)} onClick={() => report(campaign.id, "Спам")} className="rounded-md border px-3 py-1.5 text-sm disabled:opacity-50">Спам</button>
          </div>
        </article>
      ))}
      {campaigns.length === 0 && <p className="rounded-xl border border-slate-200 bg-white p-5 text-slate-600">Публічних кампаній поки немає.</p>}
    </div>
  );
}
