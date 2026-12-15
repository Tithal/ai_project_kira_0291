"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getSessionDetails, type SessionDetails } from "@/app/lib/data";

export function SessionDetail({ sessionId }: { sessionId: string }) {
  const [details, setDetails] = useState<SessionDetails | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void getSessionDetails(sessionId).then(setDetails).catch((loadError: unknown) => {
      setError(loadError instanceof Error ? loadError.message : "Не вдалося завантажити сесію.");
    });
  }, [sessionId]);

  if (error) return <main className="mx-auto w-full max-w-3xl px-4 py-8"><p role="alert" className="text-red-600">{error}</p></main>;
  if (!details) return <main className="mx-auto w-full max-w-3xl px-4 py-8"><p className="text-slate-600">Завантаження сесії...</p></main>;

  const { session, role } = details;
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8">
      <Link href={`/campaigns/${session.campaign_id}`} className="text-sm text-violet-700">← До журналу кампанії</Link>
      <div className="mt-3 flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">Сесія #{session.number} · {session.date}</p>
          <h1 className="text-3xl font-bold">{session.title}</h1>
        </div>
        {role === "gm" && <Link href={`/sessions/${session.id}/edit`} className="rounded-md bg-violet-700 px-3 py-2 text-sm font-semibold text-white">Редагувати сесію</Link>}
      </div>
      {session.map_url && <Image src={session.map_url} alt={`Мапа сесії «${session.title}»`} width={1024} height={384} unoptimized className="mt-6 h-64 w-full rounded-xl object-cover" />}
      <article className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold">Хроніка</h2>
        <p className="mt-2 whitespace-pre-wrap text-slate-700">{session.chronicle}</p>
      </article>
    </main>
  );
}
