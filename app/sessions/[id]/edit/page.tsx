import Link from "next/link";
import { SessionForm } from "@/app/components/SessionForm";

export default async function EditSessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8">
      <Link href={`/sessions/${id}`} className="text-sm text-violet-700">← До сесії</Link>
      <h1 className="mt-3 text-3xl font-bold">Редагувати запис сесії</h1>
      <div className="mt-6"><SessionForm sessionId={id} edit /></div>
    </main>
  );
}
