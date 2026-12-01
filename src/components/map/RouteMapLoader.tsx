"use client";

import dynamic from "next/dynamic";
import type { LatLng } from "./RouteMap";

const RouteMap = dynamic(() => import("./RouteMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-sm text-stone-500">
      Cargando mapa…
    </div>
  ),
});

export default function RouteMapLoader({
  points,
  follow,
  className = "h-64",
}: {
  points: LatLng[];
  follow?: boolean;
  className?: string;
}) {
  return (
    <div className={`overflow-hidden rounded-2xl border border-stone-200 bg-stone-100 ${className}`}>
      <RouteMap points={points} follow={follow} />
    </div>
  );
}
