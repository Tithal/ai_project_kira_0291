"use client";

import { useState } from "react";
import Link from "next/link";
import type { GameSession } from "@/app/lib/data";

export function CampaignSearch({ sessions }: { sessions: GameSession[] }) {
  const [query, setQuery] = useState("");
  const filtered = sessions.filter((session) =>
    `${session.title} ${session.chronicle}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Пошук у хроніці..." className="flex-1 rounded-md border border-slate-300 px-3 py-2" />
        <button type="button" onClick={() => setQuery("")} className="rounded-md border border-slate-300 px-3 py-2 text-sm">Очистити</button>
      </div>
      {filtered.map((session) => (
        <Link key={session.id} href={`/sessions/${session.id}`} className="block rounded-lg border border-slate-200 p-4 hover:border-violet-300">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm text-slate-500">Сесія #{session.number} · {session.date}</p>
              <h3 className="font-semibold">{session.title}</h3>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{session.chronicle}</p>
            </div>
            <span className="text-violet-700">→</span>
          </div>
        </Link>
      ))}
      {filtered.length === 0 && <p className="rounded-lg bg-slate-100 p-4 text-sm text-slate-600">Записів за таким запитом не знайдено.</p>}
    </div>
  );
}
