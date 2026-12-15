import Link from "next/link";
import { CharacterForm } from "@/app/components/CharacterForm";

export default async function NewCharacterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8">
      <Link href={`/campaigns/${id}`} className="text-sm text-violet-700">← До кампанії</Link>
      <h1 className="mt-3 text-3xl font-bold">Створити анкету персонажа</h1>
      <div className="mt-6"><CharacterForm campaignId={id} /></div>
    </main>
  );
}
