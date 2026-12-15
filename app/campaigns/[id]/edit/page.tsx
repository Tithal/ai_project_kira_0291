import Link from "next/link";
import { CampaignForm } from "@/app/components/CampaignForm";

export default async function EditCampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8">
      <Link href={`/campaigns/${id}`} className="text-sm text-violet-700">← До кампанії</Link>
      <h1 className="mt-3 text-3xl font-bold">Редагувати кампанію</h1>
      <div className="mt-6"><CampaignForm campaignId={id} edit /></div>
    </main>
  );
}
