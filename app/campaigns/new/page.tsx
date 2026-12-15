import Link from "next/link";
import { CampaignForm } from "@/app/components/CampaignForm";

export default function NewCampaignPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8">
      <Link href="/campaigns" className="text-sm text-violet-700">← До кампаній</Link>
      <h1 className="mt-3 text-3xl font-bold">Створити кампанію</h1>
      <p className="mt-2 mb-6 text-slate-600">Після створення буде згенеровано 6-значний код запрошення.</p>
      <CampaignForm />
    </main>
  );
}
