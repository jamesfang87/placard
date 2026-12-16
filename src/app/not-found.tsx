import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 py-16 text-center">
      <p className="eyebrow">Room not found</p>
      <h1 className="mt-4 max-w-xl font-serif text-5xl leading-[1.02] tracking-[-0.02em] text-ink sm:text-6xl">
        This gallery is between exhibitions.
      </h1>
      <p className="mt-4 max-w-md text-sm leading-relaxed text-muted">
        The page you were looking for has been rehung or never existed.
      </p>
      <Link
        href="/"
        className="mt-7 inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-medium text-bg transition-opacity hover:opacity-85"
      >
        Back to the lobby
      </Link>
    </main>
  );
}
