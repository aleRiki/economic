import { claveDia, fechaDeClave, gastoPresupuesto, progresoMeta, resumen, type Movimiento, type Tasas } from "./finanzas.ts";

const diasDelMes = (hoy: Date) => new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate();

/** Cierre del mes si se sigue gastando al ritmo de los días que ya han pasado. No supone más ingresos. */
export function previsionMes(movs: Movimiento[], tasas: Tasas, saldo: number, hoy: Date) {
  const mes = claveDia(hoy).slice(0, 7);
  const r = resumen(movs.filter((m) => claveDia(m.createAt).startsWith(mes)), tasas);
  const ritmo = r.gastos / hoy.getDate();
  const restantes = diasDelMes(hoy) - hoy.getDate();
  return {
    ritmo, restantes, ingresos: r.ingresos, gastado: r.gastos, gastos: r.gastos + ritmo * restantes, saldoFinal: saldo - ritmo * restantes,
    /** Contando hoy, para no gastar más de lo ingresado este mes. */
    alDia: Math.max(0, r.neto) / (restantes + 1),
  };
}

export function ritmoPresupuesto(p: Parameters<typeof gastoPresupuesto>[0], movs: Movimiento[], hoy: Date) {
  const g = gastoPresupuesto(p, movs, hoy);
  const dias = diasDelMes(hoy);
  const previsto = (g.gastado / hoy.getDate()) * dias;
  return { ...g, alDia: Math.max(0, g.queda) / (dias - hoy.getDate() + 1), previsto, sePasara: previsto > Number(p.presupuesto) };
}

interface Avance { amount: number | string; progreso: number; completed: boolean }

/** `null` si la meta no tiene fecha o ya está cumplida. */
export function planMeta(m: Avance & { fecha?: string | null }, hoy: Date) {
  const { objetivo, logrado, porcentaje } = progresoMeta(m);
  if (!m.fecha || porcentaje >= 100) return null;
  const f = fechaDeClave(m.fecha);
  const meses = Math.max(1, (f.getFullYear() - hoy.getFullYear()) * 12 + f.getMonth() - hoy.getMonth() + (f.getDate() > hoy.getDate() ? 1 : 0));
  const falta = objetivo - logrado;
  return { falta, meses, alMes: falta / meses, vencida: m.fecha < claveDia(hoy) };
}

/** Dinero que moverá la API al subir la meta hasta ese porcentaje. */
export function avanceMeta(m: Avance & { movido?: string | null }, porcentaje: number) {
  const { objetivo, logrado } = progresoMeta(m);
  return Math.max(0, Math.round((objetivo * porcentaje - Number(m.movido ?? logrado) * 100)) / 100);
}
