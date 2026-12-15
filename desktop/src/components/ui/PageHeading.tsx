import type { ReactNode } from "react";

export function PageHeading({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 pb-2">
      <div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
      {children}
    </header>
  );
}

export function RequestFeedback({
  error,
  loading,
}: {
  error?: unknown;
  loading?: boolean;
}) {
  if (error)
    return (
      <p
        role="alert"
        className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
      >
        {error instanceof Error ? error.message : String(error)}
      </p>
    );
  if (loading)
    return (
      <p role="status" className="py-6 text-sm text-muted-foreground">
        Cargando…
      </p>
    );
  return null;
}
