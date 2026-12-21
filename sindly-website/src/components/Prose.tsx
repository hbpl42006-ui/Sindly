export function Page({ title, updated, children }: { title: string; updated?: string; children: React.ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl rounded-3xl bg-white p-6 shadow-card sm:p-10 [&_h2]:mb-2 [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-extrabold [&_li]:mb-1 [&_p]:mb-3 [&_p]:leading-relaxed [&_p]:text-ink-soft [&_li]:text-ink-soft [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-6 [&_a]:font-semibold [&_a]:text-brand">
      <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
      {updated && <p className="mt-1 text-xs text-muted">Last updated: {updated}</p>}
      <div className="mt-4">{children}</div>
    </article>
  );
}
