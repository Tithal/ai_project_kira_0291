import { PublicCatalog } from "@/app/components/PublicCatalog";

export default function CatalogPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-bold">Публічні кампанії</h1>
      <p className="mt-2 text-slate-600">Лише назви й описи. Коди запрошення не показуються.</p>
      <div className="mt-6"><PublicCatalog /></div>
    </main>
  );
}
