import { dinero } from "./finanzas.ts";

/** `null` significa que ese dato nunca llegó: no es un 0. */
export interface Cifras { ventas: number | null; tickets: number | null; compras: number | null; gastos: number | null; ganancia: number | null }
export interface Local extends Cifras { id: number; nombre: string; faltan: string[] }
export interface Empresa { id: number; nombre: string }
export interface DatosEmpresa {
  empresa: Empresa; moneda: string; periodo: { desde: string; hasta: string }; actualizado: string | null;
  sinVentas: string[]; otrasMonedas: string[]; totales: Cifras; dias: { dia: string; ventas: number }[]; locales: Local[];
}

export const importe = (n: number | null, moneda: string) => (n === null ? "Sin datos" : dinero(n, moneda, 0));

const partes = (mes: string) => mes.split("-").map(Number);
export function moverMes(mes: string, pasos: number): string {
  const [a, m] = partes(mes);
  const f = new Date(a, m - 1 + pasos, 1);
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}`;
}
export function nombreMes(mes: string): string {
  const [a, m] = partes(mes);
  return new Date(a, m - 1, 1).toLocaleDateString("es-ES", { month: "long", year: "numeric" });
}

/** Largo de cada barra, sobre la mayor: con pérdidas, los costos superan a las ventas. */
export function reparto({ ventas, compras, gastos }: Cifras) {
  const filas = [
    { clave: "ventas", nombre: "Ventas", valor: ventas },
    { clave: "compras", nombre: "Compras de mercadería", valor: compras },
    { clave: "gastos", nombre: "Otros gastos", valor: gastos },
  ] as const;
  const mayor = Math.max(...filas.map((f) => f.valor ?? 0));
  return filas.map((f) => ({ ...f, porcentaje: f.valor === null ? null : mayor > 0 ? Math.round((f.valor / mayor) * 100) : 0 }));
}

const lista = (nombres: string[]) => new Intl.ListFormat("es").format(nombres);
/** Lo que falta en los totales, en palabras. */
export function avisosEmpresa({ sinVentas, otrasMonedas, locales }: { sinVentas: string[]; otrasMonedas: string[]; locales: { nombre: string; faltan: string[] }[] }): string[] {
  const sinCostos = locales.filter((l) => l.faltan.includes("costos")).map((l) => l.nombre);
  return [
    ...(sinVentas.length ? [`Todavía no llegaron ventas de ${lista(sinVentas)}. No están en los totales.`] : []),
    ...(sinCostos.length ? [`Faltan las compras y los gastos de ${lista(sinCostos)}. Sin ellos no se calcula la ganancia.`] : []),
    ...(otrasMonedas.length ? [`Hay importes en ${lista(otrasMonedas)} que no están sumados.`] : []),
  ];
}
