import Link from "next/link";

function NavLink({ href, label, icon }: { href: string; label: string; icon: string }) {
  return (
    <Link
      href={href}
      className="flex flex-1 flex-col items-center gap-0.5 py-2 text-xs text-stone-600 hover:text-brand"
    >
      <span className="text-xl">{icon}</span>
      {label}
    </Link>
  );
}

export default function BottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <div className="mx-auto flex max-w-xl">
        <NavLink href="/" label="Inicio" icon="🏠" />
        <NavLink href="/ganancias" label="Ganancias" icon="💰" />
        <NavLink href="/perfil" label="Perfil" icon="👤" />
      </div>
    </nav>
  );
}
