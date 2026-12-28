// Asistente del panel: responde con los datos ya cargados. Todo se calcula en el navegador y nada sale de él.
import { LIMITE_MOVIMIENTOS, type Cuenta, type Meta, type Presupuesto, type Tarea, type Tarjeta, type Tasa } from "./api.ts";
import { avisosDatos } from "./avisos.ts";
import {
  CATEGORIAS, claveDia, dinero, mapaTasas, monedaMeta, monedasSinTasa, monedaTarjeta, nombreCategoria, normalizarMoneda, patrimonio, porCategoria, progresoMeta, resumen,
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

const SINONIMOS: [RegExp, string][] = [
  [/\b(comidas?|supermercado|mercado|alimentos?)\b/, "food_groceries"], [/\b(alquiler|renta)\b/, "rent"], [/\b(ocio|salidas?|entretenimiento)\b/, "entertainment"],
  [/\b(transporte|gasolina|taxis?|guagua|omnibus)\b/, "transportation"], [/\b(luz|electricidad)\b/, "utilities_electricity"], [/\b(telefono|movil|celular)\b/, "utilities_phone"],
  [/\binternet\b/, "utilities_internet"], [/\b(?:pagos? de (?:la |las |mi |mis )?)?deudas?\b/, "debt_payment"], [/\b(salud|medicos?|farmacia|medicinas?)\b/, "health_care"], [/\bcompras\b/, "shopping"],
  [/\b(nomina|salario|sueldo)\b/, "salary"], [/\binversion(es)?\b/, "investment"], [/\bbonos?\b/, "bonus"], [/\breembolsos?\b/, "refund"],
  [/\botros gastos\b/, "other_expense"], [/\botros ingresos\b/, "other_income"],
];

/** Palabras de tiempo que no se saben traducir a fechas: mejor decirlo que contestar con otro periodo. */
const TIEMPO_RARO = /\b(anos?|trimestres?|semestres?|quincenas?|semanas|meses|dias?|fin de semana|desde|hasta|entre|hace|proxim[oa]s?|lunes|martes|miercoles|jueves|viernes|sabado|domingo|(19|20)\d\d|el \d+)\b/;

/** Menciones de tiempo que ya son un periodo por sí solas: dos a la vez no se pueden contestar con una. */
const PERIODOS = [/(?<!hasta )\bhoy\b/, /\banteayer\b/, /(?<!hasta )\bayer\b/, /\beste mes\b/, /\bmes (pasado|anterior)\b/, /\bultimo mes\b/, /\bultimos \d+ dias\b/, /\b(esta|ultima) semana\b/, /\bsemana (pasada|anterior)\b/];
const UN_MES = `(?:${MESES.join("|")})`;

/** «Este mes» y «el mes pasado» junto a otro mes se escriben por su nombre, para tratarlos igual que «noviembre y diciembre». */
function conNombres(p: string, hoy: Date) {
  const [este, pasado] = [MESES[hoy.getMonth()], MESES[(hoy.getMonth() + 11) % 12]];
  const q = p.replace(/\b(?:(?:el|este) )?ano (?=(?:19|20)\d\d\b)/, "").replace(new RegExp(`\\beste mes de (?=${UN_MES}\\b)`), "")
    .replace(/\beste y (del? |el )*(?=mes (pasado|anterior)\b)/, "este mes y el ")
    .replace(/\beste mes y (del? |el )?(mes )?(pasado|anterior)\b/, `${este} y ${pasado}`)
    .replace(/\bmes (pasado|anterior) y (de |en )?(este|el actual)\b( mes)?(?! (?:ano|semana)\b)/, `${pasado} y ${este}`);
  return new RegExp(`\\b${UN_MES}\\b`).test(q) ? q.replace(/\beste mes\b/, este).replace(/\bmes (pasado|anterior)\b/, pasado) : q;
}

/** Intervalo pedido, en claves de día; sin mención, el mes en curso; `null` si no se entiende. */
function periodo(pregunta: string, hoy: Date): { desde: string; hasta: string; nombre: string } | null {
  const p = conNombres(pregunta, hoy);
  const [a, actual, d] = [hoy.getFullYear(), hoy.getMonth(), hoy.getDate()];
  const clave = (anio: number, m: number, dia: number) => claveDia(new Date(anio, m, dia));
  const dia = (resta: number) => clave(a, actual, d - resta);
  const uno = (k: string, nombre: string) => ({ desde: k, hasta: k, nombre });
  const rango = p.match(new RegExp(`\\b(\\d+) (?:de )?al (\\d+) de (${MESES.join("|")})\\b`));
  const nombreMes = (m: number, anio: number) => MESES[m] + (anio === (m > actual ? a - 1 : a) ? "" : ` de ${anio}`);
  // Un límite abierto o el futuro no se saben contar.
  if (/\b(antes|despues|partir|cada (?:\w+ )?(?:dias?|semanas?|quincenas?|mes|meses|trimestres?|anos?)|comparad[oa]s?|desde|hace|viene|manana|anoche|proxim[oa]s?)\b/.test(p) && !/\b(desde|de) \w+ hasta\b/.test(p)) return null;
  if (/\bhoy\b/.test(p) && /\bayer\b/.test(p)) return { desde: dia(1), hasta: dia(0), nombre: "entre ayer y hoy" };
  const conMes = new RegExp(`\\b${UN_MES}\\b`).test(p);
  if (PERIODOS.filter((r) => r.test(p)).length + (conMes ? 1 : 0) > 1) return null;
  const conAnio = /\b(este|en el) ano\b|\bano (pasado|anterior)\b|\b(19|20)\d\d\b/.test(p);
  if (PERIODOS.some((r) => r.test(p)) && (conAnio || /\by (del? |en )?(el |la )?(mes|semana|ano)\b/.test(p))) return null;
  if (conAnio && /\b(ano( pasado| anterior)?|(19|20)\d\d) y (del? |en )?(el |la |este |esta )?(mes|semana|ano|pasad[oa]|anterior|(19|20)\d\d)\b/.test(p)) return null;
  if (new RegExp(`\\b(este ano|en (?:19|20)\\d\\d) y (en |de )?${UN_MES}\\b`).test(p)) return null;
  if (/\by (del? |en )?(est[ea]|el actual|la actual)\b(?! (mes|ano|semana)\b)/.test(p)) return null;
  if (/\b(?:y|o|que) (el|la) (pasad[oa]|anterior)\b/.test(p) || new RegExp(`\\b\\d+ (y |e |o )?(el |del )?\\d+ de ${UN_MES}\\b`).test(p)) return null;
  if (/(?<!hasta )\bhoy\b/.test(p)) return uno(dia(0), "hoy");
  if (/\banteayer\b/.test(p)) { const x = new Date(a, actual, d - 2); return uno(dia(2), `el ${x.getDate()} de ${MESES[x.getMonth()]}`); }
  if (/(?<!hasta )\bayer\b/.test(p)) return uno(dia(1), "ayer");

  const anios = new Set(p.match(/\b(?:19|20)\d\d\b/g));
  if (anios.size > 1) return null;
  const [escrito] = anios;
  if ([escrito, /\bano (pasado|anterior)\b/.test(p), /\b(este|en el) ano\b/.test(p)].filter(Boolean).length > 1) return null;
  const anio = /\bano (pasado|anterior)\b/.test(p) ? a - 1 : /\b(este|en el) ano\b/.test(p) ? a : escrito ? Number(escrito) : null;
  const citados = [...p.matchAll(new RegExp(`\\b(?:(\\d+) de )?(${MESES.join("|")})\\b`, "g"))].map((x) => ({ dia: x[1] ? Number(x[1]) : null, mes: MESES.indexOf(x[2]), en: x.index, fin: x.index + x[0].length }));
  // «El diciembre pasado», dicho en diciembre, es el del año anterior.
  const elPasado = new RegExp(`\\b(${MESES[actual]} (pasado|anterior)|pasado ${MESES[actual]})\\b`).test(p);
  const anioDe = (m: number) => anio ?? (m > actual || (m === actual && elPasado) ? a - 1 : a);
  if (rango && citados.length === 1) {
    const mes = MESES.indexOf(rango[3]); const an = anioDe(mes); const [x, y] = [Number(rango[1]), Number(rango[2])];
    return x <= y ? { desde: clave(an, mes, x), hasta: clave(an, mes, y), nombre: `del ${x} al ${y} de ${nombreMes(mes, an)}` } : null;
  }
  if (citados.length > 2) return null;
  if (citados.length === 2) {
    const [x, y] = citados;
    if (x.dia || y.dia) return null;
    const union = p.slice(x.fin, y.en).trim().replace(/^de \d{4} /, "");
    // «Entre diciembre y noviembre», seguidos y al revés, son esos dos meses y no un año entero.
    if (/^(y( (en|de|del|el|los|mes|tambien))*)?$/.test(union) && (!/\bentre\b/.test(p) || x.mes - y.mes === 1)) {
      // Dos meses sueltos: solo se suman si son seguidos, en el orden que se digan.
      const [antes, luego] = [x.mes, y.mes].map((mes) => ({ mes, an: anioDe(mes) })).sort((i, j) => i.an * 12 + i.mes - j.an * 12 - j.mes);
      if ((luego.an - antes.an) * 12 + luego.mes - antes.mes !== 1) return null;
      return { desde: clave(antes.an, antes.mes, 1), hasta: clave(luego.an, luego.mes + 1, 0), nombre: `de ${nombreMes(antes.mes, antes.an)} a ${nombreMes(luego.mes, luego.an)}` };
    }
    if (!/^(a|al|hasta|y)( (el|mes|de))*$/.test(union)) return null;
    const fin = anioDe(y.mes);
    const inicio = x.mes > y.mes ? fin - 1 : fin;
    return { desde: clave(inicio, x.mes, 1), hasta: clave(fin, y.mes + 1, 0), nombre: `de ${nombreMes(x.mes, inicio)} a ${nombreMes(y.mes, fin)}` };
  }
  if (citados.length === 1) {
    if (/\b(desde|hasta|entre|quincena|semana)\b/.test(p)) return null;
    const [{ dia: n, mes }] = citados; const an = anioDe(mes);
    if (n) return uno(clave(an, mes, n), `el ${n} de ${nombreMes(mes, an)}`);
    if (mes !== actual || an !== a) return { desde: clave(an, mes, 1), hasta: clave(an, mes + 1, 0), nombre: `en ${nombreMes(mes, an)}` };
  } else {
    const ultimos = p.match(/\bultimos (\d+) dias\b/);
    const n = ultimos ? Number(ultimos[1]) : /\bultimo mes\b/.test(p) ? 30 : 0;
    if (n > 0) return { desde: dia(n - 1), hasta: dia(0), nombre: `en los últimos ${n} días` };
    if (/\bsemana (pasada|anterior)\b/.test(p)) {
      const lunes = (hoy.getDay() + 6) % 7;
      return { desde: dia(lunes + 7), hasta: dia(lunes + 1), nombre: "la semana pasada" };
    }
    if (/\bmes (pasado|anterior)\b/.test(p)) {
      const x = new Date(a, actual - 1, 1);
      return { desde: claveDia(x), hasta: clave(a, actual, 0), nombre: `en ${MESES[x.getMonth()]}` };
    }
    if (anio !== null) return { desde: clave(anio, 0, 1), hasta: clave(anio, 11, 31), nombre: `en ${anio}` };
    if (TIEMPO_RARO.test(p)) return null;
    if (/\bsemana\b/.test(p)) return { desde: dia(6), hasta: dia(0), nombre: "en los últimos 7 días" };
  }
  return { desde: clave(a, actual, 1), hasta: clave(a, actual + 1, 0), nombre: `este mes, ${MESES[actual]}` };
}

const COMUNES = new Set([...MESES, ..."el la los las un una mi mis lo que mas este esta estos hoy ayer anteayer total todo todos dinero gasto gastos ingreso ingresos mes meses semana ano dia dias ultimo ultimos ultima ultimas entre desde hasta y a en de del con por para media general categoria categorias favor cuanto he yo ya al se ahora poco mucho menos tanto cual es son hago fin durante solo casi gracias dime como tambien porfa pasado pasada anterior cuando voy llevo saber quiero tengo ni cada cosa cosas si sabes puedes verdad gusta hola oye bueno vale perdona ver pague pagado pagando dimelo dices porfis entonces pues ejemplo incluyendo".split(" ")]);
const relleno = (x: string) => COMUNES.has(x) || /^\d+$|mente$/.test(x);
/** Lo que se nombra tras «gasté», «en», «de» o «con» y no es ni tiempo ni relleno. */
function desconocido(p: string) {
  for (const [, x, y] of p.matchAll(/\b(?:en|de|del|con|para|por|gast[a-z]*)(?= (?:(?:el|la|los|las|mi|mis|un|una) )?([a-z0-9]+)(?: ([a-z0-9]+))?)/g)) {
    if (!relleno(x)) return y && !relleno(y) ? `${x} ${y}` : x;
  }
}
/** Lo que se pide junto a una categoría conocida: «comida y ropa». */
function acompaniante(p: string, conocidas: RegExp[]) {
  const q = conocidas.reduce((t, r) => t.replace(new RegExp(r.source, "g"), "#"), p);
  const art = "(?:(?:en|de|del|el|la|los|las|mi|mis|tambien|ademas|recibos?|facturas?|pagos?|gastos?) )*";
  return [`# (?:(?:y|e|o|ni|mas|,) )+${art}([a-z0-9]+)`, `([a-z0-9]+) (?:(?:y|e|o|ni|,) )+${art}#`].flatMap((r) => [...q.matchAll(new RegExp(r, "g"))].map((x) => x[1])).find((x) => !relleno(x));
}

const SIN = /\b(?:sin(?: contar| incluir)?|excluyendo|quitando|a excepcion de|excepto|salvo|(?:aparte|fuera) del?|que no (?:sean?|es|son)|menos(?= (?:el|la|los|las) #)|(?<!\b(?:gast[eo]|gasta[a-z]*|cuanto) )menos(?= #))\b/g;
/** Separa lo que se pide de lo que se quiere dejar fuera: «gastos sin alquiler». */
function exclusion(frase: string) {
  const p = frase.replace(/\bsin (?:mas|dudas?|rodeos|querer|darme cuenta)\b/g, "").replace(/\s+/g, " ").trim();
  // Las categorías se marcan solo para distinguir «menos el alquiler» de «en qué gasto menos».
  const marcado = SINONIMOS.reduce((t, [r]) => t.replace(new RegExp(r.source, "g"), (x) => "#".repeat(x.length)), p);
  const [c, ...otros] = marcado.matchAll(SIN);
  if (!c) return { dentro: p, fuera: null };
  if (otros.some((x) => !/(\b(y|e|ni)|,) $/.test(marcado.slice(0, x.index)))) return { dentro: p, fuera: "" };
  // Lo excluido acaba donde se retoma la pregunta: «sin alquiler, cuánto gasté», «sin alquiler en comida».
  const inicio = c.index + c[0].length;
  const vuelve = /(?:#[^#]*?(?<!\b(?:y|e|o|ni) )\b|, )(cuanto|gast[a-z]*|en)\b|\b(?<!\b(?:y|e|o|ni) )(cuanto)\b/.exec(marcado.slice(inicio));
  const fin = vuelve ? inicio + vuelve.index + vuelve[0].length - (vuelve[1] ?? vuelve[2]).length : p.length;
  const fuera = otros.filter((x) => x.index < fin).reduceRight((t, x) => t.slice(0, x.index) + " ".repeat(x[0].length) + t.slice(x.index + x[0].length), p).slice(inicio, fin);
  const limpio = (t: string) => t.replace(/\s+/g, " ").trim();
  return { dentro: limpio(`${p.slice(0, c.index)} ${p.slice(fin)}`), fuera: limpio(fuera) };
}

const nombrado = <T>(lista: T[], nombre: (x: T) => string, p: string) =>
  lista.find((x) => { const n = plano(nombre(x)); return n.length > 2 && ` ${p} `.includes(` ${n} `); });

export function responder(pregunta: string, d: DatosAsistente, hoy: Date): Respuesta {
  // Las comas solo cuentan para enumerar categorías; en el resto separan sin más.
  const conComas = plano(pregunta).replace(/,\s/g, " , ").replace(/[^a-z0-9ñ, ]+/g, " ").replace(/\s+/g, " ").trim();
  const sinComas = (s: string) => s.replace(/,/g, " ").replace(/\s+/g, " ").trim();
  const p = sinComas(conComas);
  const hay = (r: RegExp) => r.test(p);
  const mapa = mapaTasas(d.tasas);
  const riqueza = patrimonio(d.cuentas, mapa);

  /** Lo que falta en los datos se dice en la propia respuesta. */
  const con = (r: Respuesta, { desde = "", sinTasa = [] as string[] } = {}): Respuesta => {
    const primero = d.movimientos.map((m) => claveDia(m.createAt)).sort()[0] ?? "";
    const cortado = desde !== "" && d.movimientos.length >= LIMITE_MOVIMIENTOS && desde <= primero;
    const avisos = avisosDatos({ fallos: d.fallos, sinTasa, movimientos: 0, limite: LIMITE_MOVIMIENTOS }).map((a) => a.texto);
    if (cortado) avisos.push(`Solo dispongo de los últimos ${LIMITE_MOVIMIENTOS} movimientos, así que puede faltar una parte.`);
    return { ...r, texto: [r.texto, ...avisos].filter(Boolean).join(" ") };
  };
  /** Sin datos: si es porque no se pudieron leer, solo se dice eso. */
  const vacio = (recurso: string, r: Respuesta) => con(d.fallos.includes(recurso) ? { texto: "" } : r);

  const saldo = () => d.cuentas.length === 0
    ? vacio("las cuentas", { texto: "Todavía no tienes cuentas.", ir: { ruta: `${R}/sumbank`, texto: "Crear una cuenta" } })
    : con({
      texto: `Tienes ${dinero(riqueza.total)} en total.`,
      filas: d.cuentas.map((c) => ({ nombre: c.name, valor: dinero(Number(c.balance), c.type) })), ir: { ruta: `${R}/accounts`, texto: "Ver cuentas" },
    }, { sinTasa: riqueza.sinTasa });

  const movido = (tipo: TipoMovimiento): Respuesta => {
    const sinPeriodo = { texto: "No entiendo ese periodo. Prueba con «ayer», «la semana pasada», «noviembre», «los últimos 15 días» o «este año»." };
    const { dentro, fuera } = exclusion(conComas);
    const quitadas = SINONIMOS.filter(([r, c]) => fuera !== null && r.test(fuera) && c in CATEGORIAS[tipo]);
    const excluidas = quitadas.map(([, c]) => c);
    if (fuera !== null && !excluidas.length) {
      return fuera && (new RegExp(`\\b${UN_MES}\\b`).test(fuera) || TIEMPO_RARO.test(fuera) || PERIODOS.some((r) => r.test(fuera))) ? sinPeriodo
        : { texto: "No entiendo qué quieres dejar fuera. Nombra una categoría, por ejemplo «gastos sin alquiler»." };
    }
    const cuando = periodo(p, hoy);
    if (!cuando) return sinPeriodo;
    const { desde, hasta, nombre } = cuando;
    const conocidas = SINONIMOS.filter(([r, c]) => r.test(dentro) && c in CATEGORIAS[tipo]);
    const categorias = conocidas.map(([, c]) => c);
    const raro = categorias.length ? acompaniante(dentro, conocidas.map(([r]) => r)) : desconocido(sinComas(dentro));
    const rara = fuera && acompaniante(fuera, quitadas.map(([r]) => r));
    const aviso = (rara ? `No reconozco «${rara}» como categoría, así que no la descuento. ` : "") + (!raro ? "" : `No reconozco «${raro}» como categoría, así que ${categorias.length ? "no la incluyo" : "cuento todo"}. `);
    const movs = d.movimientos.filter((m) => {
      const k = claveDia(m.createAt);
      return m.transactionType === tipo && k >= desde && k <= hasta && (!categorias.length || categorias.includes(m.category)) && !excluidas.includes(m.category);
    });
    const verbo = tipo === "withdraw" ? "gastado" : "ingresado";
    const lista = (cs: string[]) => cs.map(nombreCategoria).sort().join(" y ");
    const en = (categorias.length ? ` en ${lista(categorias)}` : "") + (excluidas.length ? ` sin contar ${lista(excluidas)}` : "");
    const extra = { desde, sinTasa: monedasSinTasa(movs, mapa) };
    if (movs.length === 0 && d.fallos.includes("los movimientos")) return con({ texto: "" });
    if (movs.length === 0) return con({ texto: `${aviso}No has ${verbo} nada${en} ${nombre}.` }, extra);
    const r = resumen(movs, mapa);
    return con({
      texto: `${aviso}Has ${verbo} ${dinero(tipo === "withdraw" ? r.gastos : r.ingresos)}${en} ${nombre}.`,
      filas: categorias.length === 1 ? undefined : porCategoria(movs, mapa, tipo).slice(0, 5).map((c) => ({ nombre: c.nombre, valor: dinero(c.usd) })),
      ir: { ruta: `${R}/analyti`, texto: "Ver análisis" },
    }, extra);
  };

  const metas = (): Respuesta => {
    const una = nombrado(d.metas, (m) => m.name, p);
    if (d.metas.length === 0) return vacio("las metas", { texto: "Todavía no tienes metas.", ir: { ruta: `${R}/planes`, texto: "Crear una meta" } });
    return con({
      texto: una ? "Así va esta meta:" : `Tienes ${d.metas.length} ${d.metas.length === 1 ? "meta" : "metas"}:`,
      filas: (una ? [una] : d.metas).map((m) => {
        const moneda = monedaMeta(m, d.tarjetas, d.presupuestos);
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
    if (d.presupuestos.length === 0) return vacio("los presupuestos", { texto: "Todavía no tienes presupuestos.", ir: { ruta: `${R}/planes`, texto: "Crear un presupuesto" } });
    return con({
      texto: uno ? "Así va este presupuesto este mes:" : "Así van tus presupuestos este mes:",
      filas: (uno ? [uno] : d.presupuestos).map((x) => {
        const moneda = monedaTarjeta(d.tarjetas, x.card?.id); const g = ritmoPresupuesto(x, d.movimientos, hoy);
        if (moneda === null) return { nombre: x.name, valor: `Límite de ${dinero(x.presupuesto, moneda)}. No se puede leer su tarjeta, así que no sé lo gastado.` };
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
      texto: (SINONIMOS.some(([r]) => r.test(p)) ? "Las categorías no tienen límite propio: esto es para todos tus gastos. " : "") + `Si sigues gastando ${dinero(v.ritmo)} al día, acabarás el mes con ${dinero(v.saldoFinal)}. `
        + (v.alDia > 0 ? `Puedes gastar ${dinero(v.alDia)} al día sin pasar de lo que has ingresado este mes.` : "Este mes ya has gastado todo lo ingresado, así que lo que gastes saldrá de tus ahorros."),
      ir: { ruta: `${R}/planes`, texto: "Ver previsión" },
    }, { desde: claveDia(hoy).slice(0, 7) + "-01", sinTasa: [...new Set([...riqueza.sinTasa, ...monedasSinTasa(d.movimientos, mapa)])] });
  };

  const todo = (): Respuesta => {
    const mes = claveDia(hoy).slice(0, 7);
    const r = resumen(d.movimientos.filter((m) => claveDia(m.createAt).startsWith(mes)), mapa);
    const legibles = d.presupuestos.filter((x) => monedaTarjeta(d.tarjetas, x.card?.id) !== null);
    const ilegibles = d.presupuestos.length - legibles.length;
    const pasados = legibles.filter((x) => ritmoPresupuesto(x, d.movimientos, hoy).queda < 0).length;
    const cumplidas = d.metas.filter((m) => progresoMeta(m).porcentaje >= 100).length;
    return con({
      texto: `Tienes ${dinero(riqueza.total)} en total. Este mes has ingresado ${dinero(r.ingresos)} y gastado ${dinero(r.gastos)}.`,
      filas: [
        ...(legibles.length ? [{ nombre: "Presupuestos dentro del límite", valor: `${legibles.length - pasados} de ${legibles.length}${ilegibles ? `, y ${ilegibles} sin datos` : ""}` }]
          : ilegibles ? [{ nombre: "Presupuestos sin datos", valor: String(ilegibles) }] : []),
        ...(d.metas.length ? [{ nombre: "Metas cumplidas", valor: `${cumplidas} de ${d.metas.length}` }] : []),
      ],
    }, { desde: `${mes}-01`, sinTasa: riqueza.sinTasa });
  };

  if (hay(/\btasas?\b|\bcambio\b|cotiza|a como esta/)) {
    return d.tasas.length === 0 ? vacio("las tasas", { texto: "No hay tasas de cambio guardadas." })
      : con({ texto: "Valor de cada moneda en dólares:", filas: d.tasas.map((t) => ({ nombre: normalizarMoneda(t.currency), valor: dinero(Number(t.rateToUSD)) })), ir: { ruta: `${R}/exchangerate`, texto: "Ver tasas" } });
  }
  if (hay(/lista de (la )?compra|por comprar|que comprar/)) {
    if (d.tareas.length === 0 && d.fallos.includes("la lista de compras")) return con({ texto: "" });
    const faltan = d.tareas.filter((t) => !t.isCompleted);
    return con({
      texto: faltan.length ? `Te ${faltan.length === 1 ? "falta" : "faltan"} por comprar: ${faltan.map((t) => t.title).join(", ")}.` : "No te falta nada por comprar.",
      ir: { ruta: `${R}/compras`, texto: "Ver compras" },
    });
  }
  if (hay(/\bmetas?\b|ahorr|\bobjetivos?\b/) || (!hay(/\bgast|ingres|\bpag/) && nombrado(d.metas, (m) => m.name, p))) return metas();
  if (hay(/presupuesto|\blimites?\b|\bme (paso|pase|he pasado)\b/) || (hay(/puedo gastar/) && nombrado(d.presupuestos, (x) => x.name, p))) return presupuestos();
  if (hay(/(fin|final|cierre) de(l)? mes|prevision|(al|por) dia\b|puedo gastar|quedara|sobrar/)) return prevision();
  if (hay(/\bultim|recientes?\b/) && !hay(/\bultim\w* (\d+ )?(dias?|semanas?|mes(es)?|anos?)\b/) && hay(/movimiento|gasto|ingreso|compra/)) {
    return d.movimientos.length === 0 ? vacio("los movimientos", { texto: "Todavía no tienes movimientos." }) : con({
      texto: "Tus últimos movimientos:",
      filas: d.movimientos.slice(0, 5).map((m) => ({ nombre: m.description || nombreCategoria(m.category), valor: `${m.transactionType === "deposit" ? "+" : "−"}${dinero(Number(m.amount), m.card?.account.type ?? null)}` })),
      ir: { ruta: `${R}/analyti`, texto: "Ver análisis" },
    });
  }
  if (hay(/\bgast|\bpag(o|ue|ado)\b/)) return movido("withdraw");
  if (hay(/ingres|\bganad[oa]\b|\bganancias?\b|\bcuanto gan|\bcobr/)) return movido("deposit");
  if (hay(/tarjetas?\b/)) {
    return d.tarjetas.length === 0 ? vacio("las tarjetas", { texto: "Todavía no tienes tarjetas.", ir: { ruta: `${R}/accounts/card`, texto: "Añadir tarjeta" } }) : con({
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
  return { texto: "No sé responder a eso. Puedo contarte tu saldo, gastos, ingresos, presupuestos, metas, previsión del mes, tarjetas, compras y tasas." };
}
