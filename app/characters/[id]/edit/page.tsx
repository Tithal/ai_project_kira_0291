import Link from "next/link";
import { CharacterForm } from "@/app/components/CharacterForm";

export default async function EditCharacterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8">
      <Link href={`/characters/${id}`} className="text-sm text-violet-700">← До анкети</Link>
      <h1 className="mt-3 text-3xl font-bold">Редагувати анкету персонажа</h1>
      <div className="mt-6"><CharacterForm characterId={id} edit /></div>
    </main>
  );
}
