import type { Movimiento } from "./finanzas";

export interface Almacen { getItem(clave: string): string | null; setItem(clave: string, valor: string): void; removeItem(clave: string): void }
export interface RegistroCompra { estado: "enviando" | "cobrado"; monto: number; categoria: string; cardId: number; ultimoId: number }
export interface Compra { id: number; titulo: string; cardId: number; monto: number; categoria: string }
export interface Dependencias {
  almacen: Almacen | null;
  leerMovimientos: () => Promise<Movimiento[]>;
  crearMovimiento: (d: { transactionType: "withdraw"; category: string; amount: number; description: string; cardId: number }) => Promise<unknown>;
  marcarArticulo: (id: number, monto: number) => Promise<unknown>;
}

export const PENDIENTE_DE_MARCAR = "El gasto ya está registrado, pero el artículo sigue como pendiente. Vuelve a pulsar: no se cobrará otra vez.";

const clave = (id: number) => `compra:${id}`;
/** Lo que no se pudo escribir en el almacén se recuerda aquí mientras la página siga abierta. */
const respaldo = new Map<string, string>();
const enCurso = new Map<number, Promise<void>>();

function escribir(almacen: Almacen | null, id: number, r: RegistroCompra) {
  const texto = JSON.stringify(r);
  try {
    almacen!.setItem(clave(id), texto);
    respaldo.delete(clave(id));
  } catch {
    respaldo.set(clave(id), texto);
  }
}

function borrar(almacen: Almacen | null, id: number) {
  respaldo.delete(clave(id));
  try { almacen?.removeItem(clave(id)); } catch { /* sin almacén no hay nada que borrar */ }
}

export function leerRegistro(almacen: Almacen | null, id: number): RegistroCompra | null {
  try {
    const r = JSON.parse(respaldo.get(clave(id)) ?? almacen?.getItem(clave(id)) ?? "null") as RegistroCompra | null;
    const valido = r !== null && (r.estado === "enviando" || r.estado === "cobrado") && typeof r.categoria === "string"
      && [r.monto, r.cardId, r.ultimoId].every(Number.isFinite);
    return valido ? r : null;
  } catch {
    return null;
  }
}

/** Busca el gasto de un envío cuya respuesta no llegó. */
const yaGuardado = (movs: Movimiento[], r: RegistroCompra, titulo: string) => movs.some((m) =>
  m.id > r.ultimoId && m.card?.id === r.cardId && m.transactionType === "withdraw"
  && Math.round(Number(m.amount) * 100) === Math.round(r.monto * 100) && m.description === titulo);

/** El servidor respondió que no: el gasto no existe. Sin respuesta o con un 5xx no se sabe. */
const rechazado = (e: unknown) => {
  const status = (e as { status?: number }).status;
  return status !== undefined && status >= 400 && status < 500;
};

async function cobrar(deps: Dependencias, c: Compra): Promise<number> {
  const previo = leerRegistro(deps.almacen, c.id);
  if (previo?.estado === "cobrado") return previo.monto;
  const movs = await deps.leerMovimientos();
  if (previo && yaGuardado(movs, previo, c.titulo)) {
    escribir(deps.almacen, c.id, { ...previo, estado: "cobrado" });
    return previo.monto;
  }
  const registro: RegistroCompra = {
    estado: "enviando", monto: c.monto, categoria: c.categoria, cardId: c.cardId,
    ultimoId: movs.reduce((max, m) => Math.max(max, m.id), 0),
  };
  escribir(deps.almacen, c.id, registro);
  try {
    await deps.crearMovimiento({ transactionType: "withdraw", category: c.categoria, amount: c.monto, description: c.titulo, cardId: c.cardId });
  } catch (e) {
    if (rechazado(e)) borrar(deps.almacen, c.id);
    throw e;
  }
  escribir(deps.almacen, c.id, { ...registro, estado: "cobrado" });
  return c.monto;
}

async function pagar(deps: Dependencias, c: Compra) {
  const monto = await cobrar(deps, c);
  try { await deps.marcarArticulo(c.id, monto); }
  catch { throw new Error(PENDIENTE_DE_MARCAR); }
  borrar(deps.almacen, c.id);
}

/** Cobra una compra como mucho una vez, aunque falle un paso, se recargue la página o se pulse dos veces. */
export function pagarCompra(deps: Dependencias, c: Compra): Promise<void> {
  let envio = enCurso.get(c.id);
  if (!envio) {
    envio = pagar(deps, c).finally(() => enCurso.delete(c.id));
    enCurso.set(c.id, envio);
  }
  return envio;
}
