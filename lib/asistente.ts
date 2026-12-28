// Asistente del panel: responde con los datos ya cargados. Todo se calcula en el navegador y nada sale de él.
import { LIMITE_MOVIMIENTOS, type Cuenta, type Meta, type Presupuesto, type Tarea, type Tarjeta, type Tasa } from "./api.ts";
import { avisosDatos } from "./avisos.ts";
import {
  CATEGORIAS, claveDia, dinero, mapaTasas, monedasSinTasa, nombreCategoria, normalizarMoneda, patrimonio, porCategoria, progresoMeta, resumen,
  type Movimiento, type TipoMovimiento,
} from "./finanzas.ts";
import { planMeta, previsionMes, ritmoPresupuesto } from "./planes.ts";
import { describir } from "./tarjeta.ts";

export interface DatosAsistente {
  cuentas: Cuenta[]; tarjetas: Tarjeta[]; movimientos: Movimiento[]; tasas: Tasa[]; metas: Meta[]; presupuestos: Presupuesto[]; tareas: Tarea[]; fallos: string[];
}
export interface Respuesta { texto: string; filas?: { nombre: string; valor: string }[]; ir?: { ruta: string; texto: string } }

export const SUGERENCIAS = ["Léeme el panel", "¿En qué gasto más?", "¿Cuánto puedo gastar al día?", "¿Llego a mis metas?", "¿Cómo van mis presupuestos?"];

const R = "/router/dashboard";
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const plano = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const SINONIMOS: [RegExp, string][] = [
  [/\b(comidas?|supermercado|mercado|alimentos?)\b/, "food_groceries"], [/\b(alquiler|renta)\b/, "rent"], [/\b(ocio|salidas?|entretenimiento)\b/, "entertainment"],
  [/\b(transporte|gasolina|taxis?|guagua|omnibus)\b/, "transportation"], [/\b(luz|electricidad)\b/, "utilities_electricity"], [/\b(telefono|movil|celular)\b/, "utilities_phone"],
  [/\binternet\b/, "utilities_internet"], [/\bdeudas?\b/, "debt_payment"], [/\b(salud|medicos?|farmacia|medicinas?)\b/, "health_care"], [/\bcompras\b/, "shopping"],
  [/\b(nomina|salario|sueldo)\b/, "salary"], [/\binversion(es)?\b/, "investment"], [/\bbonos?\b/, "bonus"], [/\breembolsos?\b/, "refund"],
];

/** Intervalo pedido, en claves de día; sin mención, el mes en curso. */
function periodo(p: string, hoy: Date) {
  const dia = (resta: number) => claveDia(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - resta));
  const mes = (anio: number, m: number, nombre: string) => ({ desde: claveDia(new Date(anio, m, 1)), hasta: claveDia(new Date(anio, m + 1, 0)), nombre });
  if (/\bhoy\b/.test(p)) return { desde: dia(0), hasta: dia(0), nombre: "hoy" };
  if (/\bayer\b/.test(p)) return { desde: dia(1), hasta: dia(1), nombre: "ayer" };
  if (/\bsemana\b/.test(p)) return { desde: dia(6), hasta: dia(0), nombre: "en los últimos 7 días" };
  const citado = MESES.findIndex((m) => new RegExp(`\\b${m}\\b`).test(p));
  const actual = hoy.getMonth();
  if (/\bmes (pasado|anterior)\b/.test(p)) {
    const d = new Date(hoy.getFullYear(), actual - 1, 1);
    return mes(d.getFullYear(), d.getMonth(), `en ${MESES[d.getMonth()]}`);
  }
  if (citado >= 0 && citado !== actual) return mes(hoy.getFullYear() - (citado > actual ? 1 : 0), citado, `en ${MESES[citado]}`);
  return mes(hoy.getFullYear(), actual, `este mes, ${MESES[actual]}`);
}

const nombrado = <T>(lista: T[], nombre: (x: T) => string, p: string) =>
  lista.find((x) => { const n = plano(nombre(x)); return n.length > 2 && ` ${p} `.includes(` ${n} `); });

export function responder(pregunta: string, d: DatosAsistente, hoy: Date): Respuesta {
  const p = plano(pregunta).replace(/[^a-z0-9ñ ]+/g, " ").replace(/\s+/g, " ").trim();
  const hay = (r: RegExp) => r.test(p);
  const mapa = mapaTasas(d.tasas);
  const monedaDe = (id?: number | null) => d.tarjetas.find((t) => t.id === id)?.account.type ?? "USD";
  const riqueza = patrimonio(d.cuentas, mapa);

  /** Lo que falta en los datos se dice en la propia respuesta. */
  const con = (r: Respuesta, { desde = "", sinTasa = [] as string[] } = {}): Respuesta => {
    const primero = d.movimientos.map((m) => claveDia(m.createAt)).sort()[0] ?? "";
    const cortado = desde !== "" && d.movimientos.length >= LIMITE_MOVIMIENTOS && desde <= primero;
    const avisos = avisosDatos({ fallos: d.fallos, sinTasa, movimientos: 0, limite: LIMITE_MOVIMIENTOS }).map((a) => a.texto);
    if (cortado) avisos.push(`Solo dispongo de los últimos ${LIMITE_MOVIMIENTOS} movimientos, así que puede faltar una parte.`);
    return { ...r, texto: [r.texto, ...avisos].join(" ") };
  };

  const saldo = () => d.cuentas.length === 0
    ? con({ texto: "Todavía no tienes cuentas.", ir: { ruta: `${R}/sumbank`, texto: "Crear una cuenta" } })
    : con({
      texto: `Tienes ${dinero(riqueza.total)} en total.`,
      filas: d.cuentas.map((c) => ({ nombre: c.name, valor: dinero(Number(c.balance), c.type) })), ir: { ruta: `${R}/accounts`, texto: "Ver cuentas" },
    }, { sinTasa: riqueza.sinTasa });

  const movido = (tipo: TipoMovimiento): Respuesta => {
    const { desde, hasta, nombre } = periodo(p, hoy);
    const categoria = SINONIMOS.find(([r, c]) => r.test(p) && c in CATEGORIAS[tipo])?.[1];
    const movs = d.movimientos.filter((m) => {
      const k = claveDia(m.createAt);
      return m.transactionType === tipo && k >= desde && k <= hasta && (!categoria || m.category === categoria);
    });
    const verbo = tipo === "withdraw" ? "gastado" : "ingresado";
    const en = categoria ? ` en ${nombreCategoria(categoria)}` : "";
    const extra = { desde, sinTasa: monedasSinTasa(movs, mapa) };
    if (movs.length === 0) return con({ texto: `No has ${verbo} nada${en} ${nombre}.` }, extra);
    const r = resumen(movs, mapa);
    return con({
      texto: `Has ${verbo} ${dinero(tipo === "withdraw" ? r.gastos : r.ingresos)}${en} ${nombre}.`,
      filas: categoria ? undefined : porCategoria(movs, mapa, tipo).slice(0, 5).map((c) => ({ nombre: c.nombre, valor: dinero(c.usd) })),
      ir: { ruta: `${R}/analyti`, texto: "Ver análisis" },
    }, extra);
  };

  const metas = (): Respuesta => {
    const una = nombrado(d.metas, (m) => m.name, p);
    if (d.metas.length === 0) return con({ texto: "Todavía no tienes metas.", ir: { ruta: `${R}/planes`, texto: "Crear una meta" } });
    return con({
      texto: una ? "Así va esta meta:" : `Tienes ${d.metas.length} ${d.metas.length === 1 ? "meta" : "metas"}:`,
      filas: (una ? [una] : d.metas).map((m) => {
        const moneda = m.account?.type ?? monedaDe(m.card?.id);
        const g = progresoMeta(m); const plan = planMeta(m, hoy);
        const resto = g.porcentaje >= 100 ? "Cumplida."
          : !plan ? "Sin fecha: ponle una en Planes y te diré cuánto ahorrar al mes."
          : plan.vencida ? `La fecha ya pasó y faltan ${dinero(plan.falta, moneda)}.`
          : `Para llegar a tiempo, ahorra ${dinero(plan.alMes, moneda)} al mes.`;
        return { nombre: m.name, valor: `${dinero(g.logrado, moneda)} de ${dinero(g.objetivo, moneda)}. ${resto}` };
      }),
      ir: { ruta: `${R}/planes`, texto: "Ver planes" },
    });
  };

  const presupuestos = (): Respuesta => {
    const uno = nombrado(d.presupuestos, (x) => x.name, p);
    if (d.presupuestos.length === 0) return con({ texto: "Todavía no tienes presupuestos.", ir: { ruta: `${R}/planes`, texto: "Crear un presupuesto" } });
    return con({
      texto: uno ? "Así va este presupuesto este mes:" : "Así van tus presupuestos este mes:",
      filas: (uno ? [uno] : d.presupuestos).map((x) => {
        const moneda = monedaDe(x.card?.id); const g = ritmoPresupuesto(x, d.movimientos, hoy);
        const resto = g.queda < 0 ? `Te has pasado ${dinero(-g.queda, moneda)}.`
          : g.sePasara ? `A este ritmo llegarás a ${dinero(g.previsto, moneda)} y te pasarás.`
          : `Puedes gastar ${dinero(g.alDia, moneda)} al día.`;
        return { nombre: x.name, valor: `${dinero(g.gastado, moneda)} de ${dinero(x.presupuesto, moneda)}. ${resto}` };
      }),
      ir: { ruta: `${R}/planes`, texto: "Ver planes" },
    }, { desde: claveDia(hoy).slice(0, 7) + "-01" });
  };

  const prevision = (): Respuesta => {
    const v = previsionMes(d.movimientos, mapa, riqueza.total, hoy);
    return con({
      texto: `Si sigues gastando ${dinero(v.ritmo)} al día, acabarás el mes con ${dinero(v.saldoFinal)}. `
        + (v.alDia > 0 ? `Puedes gastar ${dinero(v.alDia)} al día sin pasar de lo que has ingresado este mes.` : "Este mes ya has gastado todo lo ingresado, así que lo que gastes saldrá de tus ahorros."),
      ir: { ruta: `${R}/planes`, texto: "Ver previsión" },
    }, { desde: claveDia(hoy).slice(0, 7) + "-01", sinTasa: [...new Set([...riqueza.sinTasa, ...monedasSinTasa(d.movimientos, mapa)])] });
  };

  const todo = (): Respuesta => {
    const mes = claveDia(hoy).slice(0, 7);
    const r = resumen(d.movimientos.filter((m) => claveDia(m.createAt).startsWith(mes)), mapa);
    const pasados = d.presupuestos.filter((x) => ritmoPresupuesto(x, d.movimientos, hoy).queda < 0).length;
    const cumplidas = d.metas.filter((m) => progresoMeta(m).porcentaje >= 100).length;
    return con({
      texto: `Tienes ${dinero(riqueza.total)} en total. Este mes has ingresado ${dinero(r.ingresos)} y gastado ${dinero(r.gastos)}.`,
      filas: [
        ...(d.presupuestos.length ? [{ nombre: "Presupuestos dentro del límite", valor: `${d.presupuestos.length - pasados} de ${d.presupuestos.length}` }] : []),
        ...(d.metas.length ? [{ nombre: "Metas cumplidas", valor: `${cumplidas} de ${d.metas.length}` }] : []),
      ],
    }, { desde: `${mes}-01`, sinTasa: riqueza.sinTasa });
  };

  if (hay(/\btasas?\b|\bcambio\b|cotiza|a como esta/)) {
    return d.tasas.length === 0 ? con({ texto: "No hay tasas de cambio guardadas." })
      : con({ texto: "Valor de cada moneda en dólares:", filas: d.tasas.map((t) => ({ nombre: normalizarMoneda(t.currency), valor: dinero(Number(t.rateToUSD)) })), ir: { ruta: `${R}/exchangerate`, texto: "Ver tasas" } });
  }
  if (hay(/lista de (la )?compra|por comprar|que comprar/)) {
    const faltan = d.tareas.filter((t) => !t.isCompleted);
    return con({
      texto: faltan.length ? `Te ${faltan.length === 1 ? "falta" : "faltan"} por comprar: ${faltan.map((t) => t.title).join(", ")}.` : "No te falta nada por comprar.",
      ir: { ruta: `${R}/compras`, texto: "Ver compras" },
    });
  }
  if (hay(/\bmetas?\b|ahorr|\bobjetivos?\b/) || nombrado(d.metas, (m) => m.name, p)) return metas();
  if (hay(/presupuesto|\blimites?\b|\bme (paso|pase|he pasado)\b/)) return presupuestos();
  if (hay(/(fin|final|cierre) de(l)? mes|prevision|(al|por) dia\b|puedo gastar|quedara|sobrar/)) return prevision();
  if (hay(/\bultim|recientes?\b/) && hay(/movimiento|gasto|ingreso|compra/)) {
    return d.movimientos.length === 0 ? con({ texto: "Todavía no tienes movimientos." }) : con({
      texto: "Tus últimos movimientos:",
      filas: d.movimientos.slice(0, 5).map((m) => ({ nombre: m.description || nombreCategoria(m.category), valor: `${m.transactionType === "deposit" ? "+" : "−"}${dinero(Number(m.amount), m.card?.account.type)}` })),
      ir: { ruta: `${R}/analyti`, texto: "Ver análisis" },
    });
  }
  if (hay(/\bgast|\bpag(o|ue|ado)\b/)) return movido("withdraw");
  if (hay(/ingres|\bganad[oa]\b|\bganancias?\b|\bcuanto gan|\bcobr/)) return movido("deposit");
  if (hay(/tarjetas?\b/)) {
    return d.tarjetas.length === 0 ? con({ texto: "Todavía no tienes tarjetas.", ir: { ruta: `${R}/accounts/card`, texto: "Añadir tarjeta" } }) : con({
      texto: `Tienes ${d.tarjetas.length} ${d.tarjetas.length === 1 ? "tarjeta" : "tarjetas"}:`,
      filas: d.tarjetas.map((t) => {
        const banco = d.cuentas.find((c) => c.id === t.account.id)?.bank?.name;
        return { nombre: t.account.name, valor: describir(t) + (banco ? `, ${banco}` : "") };
      }),
      ir: { ruta: `${R}/accounts`, texto: "Ver tarjetas" },
    });
  }
  const cuenta = nombrado(d.cuentas, (c) => c.name, p);
  if (cuenta) return con({ texto: `${cuenta.name} tiene ${dinero(Number(cuenta.balance), cuenta.type)}.`, ir: { ruta: `${R}/accounts`, texto: "Ver cuentas" } });
  if (nombrado(d.presupuestos, (x) => x.name, p)) return presupuestos();
  if (hay(/resumen|\bpanel\b|como voy|\bleeme\b/)) return todo();
  if (hay(/saldo|\btengo\b|patrimonio|dinero|\bcuentas?\b/)) return saldo();
  const suelta = SINONIMOS.find(([r]) => r.test(p))?.[1];
  if (suelta) return movido(suelta in CATEGORIAS.deposit ? "deposit" : "withdraw");
  return { texto: mayuscula("no sé responder a eso. Puedo contarte tu saldo, gastos, ingresos, presupuestos, metas, previsión del mes, tarjetas, compras y tasas.") };
}
