import Link from 'next/link';

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col justify-center px-6 py-16">
      <p className="text-sm font-medium text-teal-900">SciWrite · escrita científica</p>
      <h1 className="mt-4 max-w-2xl text-4xl font-semibold tracking-tight text-stone-950 sm:text-5xl">
        Organize suas ideias em um artigo, uma seção de cada vez.
      </h1>
      <p className="mt-5 max-w-xl text-lg leading-8 text-stone-700">
        Um espaço guiado para estruturar seu primeiro artigo científico, com sugestões de IA que
        você revisa antes de usar.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/register"
          className="inline-flex min-h-12 items-center rounded-md bg-teal-900 px-5 text-base font-medium text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-900"
        >
          Criar conta
        </Link>
        <Link
          href="/login"
          className="inline-flex min-h-12 items-center rounded-md border border-stone-300 px-5 text-base font-medium text-stone-900 transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-900"
        >
          Entrar
        </Link>
      </div>
    </main>
  );
}
