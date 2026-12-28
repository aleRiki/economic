import { ArrowLeftRight, ChartColumn, CreditCard, House, Landmark, ShoppingBasket, Target } from "lucide-react";

const R = "/router/dashboard";
/** Todos los tintes superan 4,5:1 con texto blanco. El orden define hacia dónde se desliza el contenido. */
export const SECCIONES = [
  { ruta: R, nombre: "Inicio", icono: House, tinte: "#002a8f" },
  { ruta: `${R}/analyti`, nombre: "Análisis", icono: ChartColumn, tinte: "#0072b1" },
  { ruta: `${R}/accounts`, nombre: "Cuentas", icono: CreditCard, tinte: "#0046c7" },
  { ruta: `${R}/planes`, nombre: "Planes", icono: Target, tinte: "#002a8f" },
  { ruta: `${R}/compras`, nombre: "Compras", icono: ShoppingBasket, tinte: "#c8102e" },
  { ruta: `${R}/exchangerate`, nombre: "Tasas", icono: ArrowLeftRight, tinte: "#0072b1" },
  { ruta: `${R}/sumbank`, nombre: "Bancos", icono: Landmark, tinte: "#c8102e" },
];

export function seccionDe(ruta: string): number {
  let mejor = 0;
  SECCIONES.forEach((s, i) => {
    if ((ruta === s.ruta || ruta.startsWith(s.ruta + "/")) && s.ruta.length >= SECCIONES[mejor].ruta.length) mejor = i;
  });
  return mejor;
}
