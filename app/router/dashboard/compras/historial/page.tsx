import { redirect } from "next/navigation";

// La lista, el carrito y el historial viven ahora en una sola pantalla con datos reales.
export default function Page() {
  redirect("/router/dashboard/compras");
}
