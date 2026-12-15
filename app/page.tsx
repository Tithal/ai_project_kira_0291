import { AuthForm } from "./components/AuthForm";

export default function Home() {
  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-4 py-12 md:grid-cols-2">
      <section>
        <p className="text-sm font-semibold uppercase tracking-wide text-violet-700">Менеджер D&D-кампанії</p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight text-slate-950">Партія, персонажі й хроніка в одному місці</h1>
        <p className="mt-4 max-w-lg text-lg text-slate-600">Увійдіть або створіть обліковий запис, щоб керувати кампаніями та сесіями.</p>
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <AuthForm />
      </section>
    </main>
  );
}
