import { claveDia, fechaDeClave, gastoPresupuesto, porcentajeDe, progresoMeta, resumen, type Avance, type Movimiento, type Tasas } from "./finanzas.ts";

const diasDelMes = (hoy: Date) => new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate();

/** La API ingresa en la tarjeta lo que se apunta en una meta: es dinero apartado, no para gastar. */
const deMeta = (m: Movimiento) => m.transactionType === "deposit" && m.category === "other_income" && /^(Progreso de meta|Meta de ahorro completada): /.test(m.description);

/** Cierre del mes si se sigue gastando al ritmo de los días que ya han pasado. No supone más ingresos. */
export function previsionMes(movs: Movimiento[], tasas: Tasas, saldo: number, hoy: Date) {
  const mes = claveDia(hoy).slice(0, 7);
  const r = resumen(movs.filter((m) => claveDia(m.createAt).startsWith(mes) && !deMeta(m)), tasas);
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
export function avanceMeta(m: Avance, porcentaje: number) {
  const { objetivo, logrado } = progresoMeta(m);
  return Math.max(0, Math.round((objetivo * porcentaje - Number(m.movido ?? logrado) * 100)) / 100);
}

/** Lo que se envía al cambiar el objetivo. El avance solo se baja, porque al subirlo la API movería dinero. */
export function cambioMeta(m: Avance, objetivo: number) {
  const { logrado } = progresoMeta(m);
  const progreso = porcentajeDe(logrado, objetivo);
  return {
    amount: objetivo,
    ...(m.completed && logrado < objetivo && { completed: false }),
    ...(progreso < m.progreso && logrado < objetivo && { progreso }),
  };
}

/** La API ignora un avance menor que el guardado: si quedó por encima de lo movido, antes se ajusta. */
export function pasosAvance(m: Avance, nuevo: number): { completed?: boolean; progreso: number }[] {
  const { porcentaje } = progresoMeta(m);
  const ajuste = m.completed ? [{ completed: false, progreso: porcentaje }] : m.progreso > porcentaje ? [{ progreso: porcentaje }] : [];
  return [...ajuste, nuevo === 100 ? { completed: true, progreso: 100 } : { progreso: nuevo }];
}
