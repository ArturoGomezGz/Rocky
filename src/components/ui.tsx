import Link from "next/link";
import { ChevronLeft, Dog } from "lucide-react";

export function PageHeader({
  title,
  back,
  right,
}: {
  title: string;
  back?: string;
  right?: React.ReactNode;
}) {
  return (
    <header className="mb-4 flex min-w-0 items-center gap-3">
      {back && (
        <Link
          href={back}
          aria-label="Volver"
          className="-ml-2 flex h-10 w-10 items-center justify-center shrink-0 rounded-full hover:bg-stone-200"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={1.75} aria-hidden />
        </Link>
      )}
      <h1 className="min-w-0 flex-1 break-words text-2xl font-bold [overflow-wrap:anywhere] line-clamp-3">{title}</h1>
      {right && <div className="shrink-0">{right}</div>}
    </header>
  );
}

export function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="break-words rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
    >
      {message}
    </div>
  );
}

export function Badge({
  children,
  tone = "gray",
  wrap = false,
}: {
  children: React.ReactNode;
  wrap?: boolean;
  tone?: "gray" | "green" | "amber" | "red" | "blue";
}) {
  const tones = {
    gray: "bg-stone-100 text-stone-700",
    green: "bg-emerald-100 text-emerald-800",
    amber: "bg-amber-100 text-amber-800",
    red: "bg-red-100 text-red-800",
    blue: "bg-sky-100 text-sky-800",
  };
  return (
    <span
      className={`inline-block max-w-full rounded-full px-2.5 py-0.5 text-xs font-medium ${
        wrap ? "break-words" : "whitespace-nowrap"
      } ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

export function DogAvatar({
  url,
  name,
  size = 56,
}: {
  url?: string | null;
  name: string;
  size?: number;
}) {
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={name}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className="shrink-0 rounded-full object-cover"
    />
  ) : (
    <div
      style={{ width: size, height: size }}
      className="flex shrink-0 items-center justify-center rounded-full bg-teal-100 text-teal-800"
      aria-hidden
    >
      <Dog width={size * 0.5} height={size * 0.5} strokeWidth={1.5} />
    </div>
  );
}

export function Thumb({ url, label }: { url?: string; label: string }) {
  if (!url)
    return (
      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-center text-xs text-stone-400">
        sin foto
      </div>
    );
  // Sin <a>: Thumb se usa dentro de un <Link> (anidar enlaces rompe la hidratación).
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={label} className="h-16 w-16 shrink-0 rounded-lg object-cover" />
  );
}
