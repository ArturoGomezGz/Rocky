import { redirect } from "next/navigation";

// Ruta antigua (cuenta regresiva + pantalla de cámara). Ahora "Iniciar paseo" abre la cámara directo.
export default async function NuevoPaseoRedirect({
  searchParams,
}: {
  searchParams: Promise<{ perro?: string }>;
}) {
  const { perro } = await searchParams;
  redirect(perro ? `/perros/${perro}` : "/");
}
