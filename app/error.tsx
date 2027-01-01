'use client';

export default function GlobalError({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 p-8">
      <section className="max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-xl font-semibold text-slate-900">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          The page could not be loaded. Nothing was changed. This is often a
          short connection problem, so try again in a moment.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 rounded-xl bg-[#254889] px-4 py-2 text-sm font-semibold text-white"
        >
          Try again
        </button>
        {/* A full load on purpose: the router may be part of what failed. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a
          href="/"
          className="ml-3 inline-block rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
        >
          Go to dashboard
        </a>
      </section>
    </main>
  );
}
