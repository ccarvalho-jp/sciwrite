export default function ArticlesPage() {
  return (
    <main className="px-4 py-10 text-stone-950 sm:px-8 sm:py-14">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-300 pb-6">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Seus artigos</h1>
            <p className="mt-2 text-base text-stone-600">
              Comece um artigo novo ou continue de onde parou.
            </p>
          </div>
          <button
            type="button"
            aria-disabled="true"
            disabled
            className="min-h-12 cursor-not-allowed rounded-md border border-stone-300 bg-stone-200 px-5 text-base font-medium text-stone-600"
          >
            Novo artigo
          </button>
        </header>
        <section aria-labelledby="empty-title" className="mt-10 border-l-2 border-teal-800 py-2 pl-5">
          <h2 id="empty-title" className="text-lg font-medium">
            Nenhum artigo ainda
          </h2>
          <p className="mt-2 max-w-xl text-base leading-7 text-stone-600">
            Seus artigos aparecerão aqui. A criação de artigos ainda não está disponível.
          </p>
        </section>
      </div>
    </main>
  );
}
