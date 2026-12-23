import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 px-4 text-center min-h-screen bg-background">
      <h1 className="text-6xl font-black tracking-tighter text-foreground">404</h1>
      <p className="text-lg text-muted">This page doesn't exist.</p>
      <Link
        href="/"
        className="rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-white transition-transform hover:scale-[1.02] active:scale-[0.98] press"
      >
        Go home
      </Link>
    </div>
  );
}
