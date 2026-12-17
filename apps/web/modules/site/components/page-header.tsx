/** The title block at the top of an inner page: the one h1 and a short lead. */
export function PageHeader({ title, lead }: { title: string; lead?: string }) {
  return (
    <div className="border-b border-border pb-6">
      <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.02em] sm:text-[32px]">
        {title}
      </h1>
      {lead ? (
        <p className="mt-2 max-w-3xl text-muted-foreground">{lead}</p>
      ) : null}
    </div>
  );
}
