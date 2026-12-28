import { ArrowLeftRight, ChartColumn, CreditCard, House, Landmark, ShoppingBasket, Target } from "lucide-react";

const R = "/router/dashboard";
/** Todos los tintes superan 4,5:1 con texto blanco. El orden define hacia dónde se desliza el contenido. */
export const SECCIONES = [
  { ruta: R, nombre: "Inicio", icono: House, tinte: "#1f5fd0" },
  { ruta: `${R}/analyti`, nombre: "Análisis", icono: ChartColumn, tinte: "#6a4ce2" },
  { ruta: `${R}/accounts`, nombre: "Cuentas", icono: CreditCard, tinte: "#007a78" },
  { ruta: `${R}/planes`, nombre: "Planes", icono: Target, tinte: "#b8327a" },
  { ruta: `${R}/compras`, nombre: "Compras", icono: ShoppingBasket, tinte: "#c2410c" },
  { ruta: `${R}/exchangerate`, nombre: "Tasas", icono: ArrowLeftRight, tinte: "#8a5a00" },
  { ruta: `${R}/sumbank`, nombre: "Bancos", icono: Landmark, tinte: "#0b7a2a" },
];

export function seccionDe(ruta: string): number {
  let mejor = 0;
  SECCIONES.forEach((s, i) => {
    if ((ruta === s.ruta || ruta.startsWith(s.ruta + "/")) && s.ruta.length >= SECCIONES[mejor].ruta.length) mejor = i;
  });
  return mejor;
}
