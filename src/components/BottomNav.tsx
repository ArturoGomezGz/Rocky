import Link from "next/link";
import { House, User, Wallet, type LucideIcon } from "lucide-react";

function NavLink({ href, label, icon: Icon }: { href: string; label: string; icon: LucideIcon }) {
  return (
    <Link
      href={href}
      className="flex flex-1 flex-col items-center gap-0.5 min-w-0 py-2 text-xs text-stone-600 hover:text-brand"
    >
      <Icon className="h-6 w-6 shrink-0" strokeWidth={1.5} aria-hidden />
      <span className="max-w-full truncate px-1">{label}</span>
    </Link>
  );
}

export default function BottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <div className="mx-auto flex max-w-xl">
        <NavLink href="/" label="Inicio" icon={House} />
        <NavLink href="/ganancias" label="Ganancias" icon={Wallet} />
        <NavLink href="/perfil" label="Perfil" icon={User} />
      </div>
    </nav>
  );
}
