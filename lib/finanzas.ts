// Cálculos del panel. Funciones puras: todo lo que se dibuja sale de aquí y de la API.

export type Moneda = string;
export type Tasas = Record<Moneda, number>;
export type TipoMovimiento = "deposit" | "withdraw";

export interface Movimiento {
  id: number;
  transactionType: TipoMovimiento;
  category: string;
  amount: string | number;
  createAt: string;
  description: string;
  card: { id: number; number: string; account: { id: number; name: string; type: string } } | null;
}

export const CATEGORIAS: Record<TipoMovimiento, Record<string, string>> = {
  deposit: {
    salary: "Nómina", investment: "Inversiones", bonus: "Bonos", refund: "Reembolsos", other_income: "Otros ingresos",
  },
  withdraw: {
    rent: "Alquiler", food_groceries: "Supermercado", entertainment: "Ocio", transportation: "Transporte",
    utilities_electricity: "Electricidad", utilities_phone: "Teléfono", utilities_internet: "Internet",
    debt_payment: "Pago de deudas", health_care: "Salud", shopping: "Compras", other_expense: "Otros gastos",
  },
};

export const nombreCategoria = (c: string) =>
  CATEGORIAS.deposit[c] ?? CATEGORIAS.withdraw[c] ?? (c ? c.replace(/_/g, " ") : "Sin categoría");

export function normalizarMoneda(tipo: string): Moneda {
  const m = tipo.trim().toUpperCase();
  return m === "EURO" ? "EUR" : m;
}

export function mapaTasas(tasas: { currency: string; rateToUSD: string | number }[]): Tasas {
  const r: Tasas = {};
  for (const t of tasas) {
    const v = Number(t.rateToUSD);
    if (v > 0) r[normalizarMoneda(t.currency)] = v;
  }
  r.USD = 1;
  return r;
}

/** `null` cuando no hay tasa: es preferible avisar a suponer que vale 1. */
export function aUSD(monto: string | number, moneda: string, tasas: Tasas): number | null {
  const tasa = tasas[normalizarMoneda(moneda)];
  return tasa === undefined ? null : (Number(monto) || 0) * tasa;
}

/** `null` si falta la tasa de cualquiera de las dos monedas. */
export function convertir(monto: string | number, de: string, a: string, tasas: Tasas): number | null {
  const usd = aUSD(monto, de, tasas);
  const destino = tasas[normalizarMoneda(a)];
  return usd === null || destino === undefined ? null : usd / destino;
}

type ConCuenta = { id: number; account: { type: string } };
/** `null` si la tarjeta no se puede leer, por ejemplo la de otro miembro: no se supone ninguna moneda. */
export const monedaTarjeta = (tarjetas: ConCuenta[], id?: number | null): Moneda | null => tarjetas.find((t) => t.id === id)?.account.type ?? null;

/** Las metas de gasto no tienen tarjeta propia: usan la de su presupuesto. */
export const monedaMeta = (
  m: { account?: { type: string } | null; card?: { id: number } | null; presupuesto?: { id: number } | null },
  tarjetas: ConCuenta[], presupuestos: { id: number; card: { id: number } | null }[],
): Moneda | null => m.account?.type ?? monedaTarjeta(tarjetas, m.card?.id ?? presupuestos.find((p) => p.id === m.presupuesto?.id)?.card?.id);

const usdDe = (m: Movimiento, tasas: Tasas) => (m.card?.account ? aUSD(m.amount, m.card.account.type, tasas) : null);

export function patrimonio(cuentas: { type: string; balance: string | number }[], tasas: Tasas) {
  const mapa = new Map<Moneda, { moneda: Moneda; saldo: number; usd: number }>();
  const sinTasa = new Set<Moneda>();
  for (const c of cuentas) {
    const moneda = normalizarMoneda(c.type);
    const usd = aUSD(c.balance, moneda, tasas);
    if (usd === null) { sinTasa.add(moneda); continue; }
    const fila = mapa.get(moneda) ?? { moneda, saldo: 0, usd: 0 };
    fila.saldo += Number(c.balance) || 0;
    fila.usd += usd;
    mapa.set(moneda, fila);
  }
  const filas = [...mapa.values()].sort((a, b) => b.usd - a.usd);
  const total = filas.reduce((s, f) => s + f.usd, 0);
  return { total, sinTasa: [...sinTasa], porMoneda: filas.map((f) => ({ ...f, parte: total > 0 ? f.usd / total : 0 })) };
}

const centimos = (n: number) => Math.round(n * 100) / 100;

export function resumen(movs: Movimiento[], tasas: Tasas) {
  const r = { ingresos: 0, gastos: 0, neto: 0, sinTasa: 0 };
  for (const m of movs) {
    const usd = usdDe(m, tasas);
    if (usd === null) r.sinTasa++;
    else if (m.transactionType === "deposit") r.ingresos += usd;
    else r.gastos += usd;
  }
  // Se redondea antes de restar para que el neto cuadre con las cifras que se ven.
  r.ingresos = centimos(r.ingresos);
  r.gastos = centimos(r.gastos);
  r.neto = centimos(r.ingresos - r.gastos);
  return r;
}

export function claveDia(fecha: string | Date): string {
  const d = new Date(fecha);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Interpreta «AAAA-MM-DD» en hora local; `new Date(clave)` lo haría en UTC y restaría un día en América. */
export function fechaDeClave(clave: string): Date {
  const [a, m, d] = clave.split("-").map(Number);
  return new Date(a, m - 1, d);
}

function dias(desde: Date, hasta: Date): string[] {
  const r: string[] = [];
  const fin = claveDia(hasta);
  for (let d = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate()); claveDia(d) <= fin; d.setDate(d.getDate() + 1))
    r.push(claveDia(d));
  return r;
}

export interface PuntoSerie { clave: string; ingresos: number; gastos: number }

export function serie(movs: Movimiento[], tasas: Tasas, desde: Date, hasta: Date): PuntoSerie[] {
  const mapa = new Map(dias(desde, hasta).map((clave) => [clave, { clave, ingresos: 0, gastos: 0 }]));
  for (const m of movs) {
    const punto = mapa.get(claveDia(m.createAt));
    const usd = usdDe(m, tasas);
    if (!punto || usd === null) continue;
    if (m.transactionType === "deposit") punto.ingresos += usd;
    else punto.gastos += usd;
  }
  return [...mapa.values()];
}

export function agrupar(puntos: PuntoSerie[], tam: number): PuntoSerie[] {
  const r: PuntoSerie[] = [];
  puntos.forEach((p, i) => {
    if (i % tam === 0) r.push({ ...p });
    else {
      r[r.length - 1].ingresos += p.ingresos;
      r[r.length - 1].gastos += p.gastos;
    }
  });
  return r;
}

export function porCategoria(movs: Movimiento[], tasas: Tasas, tipo: TipoMovimiento) {
  const mapa = new Map<string, number>();
  for (const m of movs) {
    const usd = usdDe(m, tasas);
    if (m.transactionType !== tipo || usd === null) continue;
    mapa.set(m.category, (mapa.get(m.category) ?? 0) + usd);
  }
  return [...mapa].map(([categoria, usd]) => ({ categoria, nombre: nombreCategoria(categoria), usd })).sort((a, b) => b.usd - a.usd);
}

export function porMoneda(movs: Movimiento[]) {
  const mapa = new Map<Moneda, { moneda: Moneda; movimientos: number; ingresos: number; gastos: number }>();
  for (const m of movs) {
    if (!m.card?.account) continue;
    const moneda = normalizarMoneda(m.card.account.type);
    const f = mapa.get(moneda) ?? { moneda, movimientos: 0, ingresos: 0, gastos: 0 };
    f.movimientos++;
    f[m.transactionType === "deposit" ? "ingresos" : "gastos"] += Number(m.amount) || 0;
    mapa.set(moneda, f);
  }
  return [...mapa.values()].sort((a, b) => b.movimientos - a.movimientos);
}

/** Saldo al cierre de cada día: parte del patrimonio actual y deshace los movimientos posteriores, a la tasa de hoy. */
export function evolucionPatrimonio(total: number, movs: Movimiento[], tasas: Tasas, hoy: Date) {
  const neto = new Map<string, number>();
  for (const m of movs) {
    const usd = usdDe(m, tasas);
    if (usd === null) continue;
    const k = claveDia(m.createAt);
    neto.set(k, (neto.get(k) ?? 0) + (m.transactionType === "deposit" ? usd : -usd));
  }
  if (neto.size === 0) return [];
  const claves = dias(fechaDeClave([...neto.keys()].sort()[0]), hoy);
  const r: { clave: string; saldo: number }[] = [];
  let saldo = total;
  for (let i = claves.length - 1; i >= 0; i--) {
    r.unshift({ clave: claves[i], saldo });
    saldo -= neto.get(claves[i]) ?? 0;
  }
  return r;
}

/** Gasto del mes en la tarjeta del presupuesto, en la moneda de esa tarjeta. */
export function gastoPresupuesto(p: { presupuesto: number | string; card: { id: number } | null }, movs: Movimiento[], hoy: Date) {
  const mes = claveDia(hoy).slice(0, 7);
  const gastado = movs
    .filter((m) => m.transactionType === "withdraw" && m.card?.id === p.card?.id && claveDia(m.createAt).startsWith(mes))
    .reduce((s, m) => s + (Number(m.amount) || 0), 0);
  const tope = Number(p.presupuesto) || 0;
  return { gastado, queda: tope - gastado, porcentaje: tope > 0 ? (gastado / tope) * 100 : 0 };
}

export interface Avance { type?: "gasto" | "ahorro"; amount: number | string; progreso: number; completed: boolean; movido?: string | null }

/** Porcentaje entero que solo llega a 100 si se reunió todo. */
export const porcentajeDe = (logrado: number, objetivo: number) =>
  logrado >= objetivo ? 100 : Math.min(99, Math.round((logrado / objetivo) * 100));

/** Manda el dinero que se movió: el porcentaje guardado es de cuando se apuntó, quizá con otro objetivo. */
export function progresoMeta(m: Avance) {
  const objetivo = Number(m.amount) || 0;
  const movido = Number(m.movido ?? NaN);
  if (movido >= 0 && (m.type === "ahorro" || (m.completed && movido > 0 && movido < objetivo))) return { objetivo, logrado: movido, porcentaje: porcentajeDe(movido, objetivo) };
  const porcentaje = m.completed ? 100 : Math.min(100, Math.max(0, Number(m.progreso) || 0));
  return { objetivo, logrado: (objetivo * porcentaje) / 100, porcentaje };
}

/** Con `null`, la moneda no se conoce y se escribe sin símbolo. */
export const dinero = (n: number, moneda: string | null = "USD", decimales = 2) => {
  if (moneda === null) return n.toLocaleString("es-ES", { minimumFractionDigits: decimales, maximumFractionDigits: decimales, useGrouping: "always" });
  // La forma corta de los pesos también es «$»: solo se usa para el dólar.
  const codigo = normalizarMoneda(moneda);
  try {
    return new Intl.NumberFormat("es-ES", { style: "currency", currency: codigo, currencyDisplay: codigo === "USD" ? "narrowSymbol" : "symbol", minimumFractionDigits: decimales, maximumFractionDigits: decimales, useGrouping: "always" }).format(n);
  } catch {
    return `${n.toFixed(decimales)} ${moneda}`;
  }
};

/** Monedas de los movimientos que no se pueden pasar a dólares. */
export function monedasSinTasa(movs: Movimiento[], tasas: Tasas): Moneda[] {
  const monedas = movs.flatMap((m) => (m.card?.account ? [normalizarMoneda(m.card.account.type)] : []));
  return [...new Set(monedas)].filter((m) => tasas[m] === undefined);
}
