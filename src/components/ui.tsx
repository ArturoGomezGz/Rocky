import Link from "next/link";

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
    <header className="mb-4 flex items-center gap-3">
      {back && (
        <Link
          href={back}
          aria-label="Volver"
          className="-ml-2 flex h-10 w-10 items-center justify-center rounded-full text-2xl hover:bg-stone-200"
        >
          ‹
        </Link>
      )}
      <h1 className="min-w-0 flex-1 truncate text-2xl font-bold">{title}</h1>
      {right}
    </header>
  );
}

export function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
    >
      {message}
    </div>
  );
}

export function Badge({
  children,
  tone = "gray",
}: {
  children: React.ReactNode;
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
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>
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
      style={{ width: size, height: size, fontSize: size * 0.5 }}
      className="flex shrink-0 items-center justify-center rounded-full bg-teal-100"
      aria-hidden
    >
      🐶
    </div>
  );
}

export function Thumb({ url, label }: { url?: string; label: string }) {
  if (!url)
    return (
      <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-stone-100 text-xs text-stone-400">
        sin foto
      </div>
    );
  // Sin <a>: Thumb se usa dentro de un <Link> (anidar enlaces rompe la hidratación).
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={label} className="h-16 w-16 rounded-lg object-cover" />
  );
}
