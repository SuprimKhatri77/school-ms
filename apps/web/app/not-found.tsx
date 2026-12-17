import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-16 text-center">
      <h1 className="text-[21px] font-semibold tracking-[-0.01em]">
        Page not found
      </h1>
      <p className="text-sm text-muted-foreground">
        This page doesn&apos;t exist or has moved.
      </p>
      <Link
        className="rounded-sm text-sm text-link underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        href="/"
      >
        Go home
      </Link>
    </main>
  );
}
