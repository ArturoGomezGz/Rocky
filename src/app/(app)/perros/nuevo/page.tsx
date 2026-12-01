import DogForm from "@/components/DogForm";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Nuevo perro" };

export default function NuevoPerroPage() {
  return (
    <>
      <PageHeader title="Nuevo perro" back="/" />
      <DogForm />
    </>
  );
}
