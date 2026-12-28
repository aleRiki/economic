import type { Movimiento } from "./finanzas";

export interface Almacen { getItem(clave: string): string | null; setItem(clave: string, valor: string): void; removeItem(clave: string): void }
/** `cobrado`: falta marcar el artículo. `marcado`: solo falta que la lista lo muestre como comprado. */
export interface RegistroCompra { estado: "cobrado" | "marcado"; monto: number; categoria: string; cardId: number }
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
    const valido = r !== null && (r.estado === "cobrado" || r.estado === "marcado") && typeof r.categoria === "string"
      && [r.monto, r.cardId].every(Number.isFinite);
    return valido ? r : null;
  } catch {
    return null;
  }
}

/** Lleva el número del artículo: dos compras iguales no se confunden, ni aquí ni en otro dispositivo. */
const descripcion = (c: Compra) => `${c.titulo} (compra n.º ${c.id})`;

async function cobrar(deps: Dependencias, c: Compra): Promise<RegistroCompra> {
  const previo = leerRegistro(deps.almacen, c.id);
  if (previo) return previo;
  // Si se perdió la respuesta de un envío anterior, su gasto ya está entre los movimientos.
  const hecho = (await deps.leerMovimientos()).find((m) => m.transactionType === "withdraw" && m.description === descripcion(c));
  if (!hecho) await deps.crearMovimiento({ transactionType: "withdraw", category: c.categoria, amount: c.monto, description: descripcion(c), cardId: c.cardId });
  const registro: RegistroCompra = {
    estado: "cobrado", monto: hecho ? Number(hecho.amount) : c.monto,
    categoria: hecho?.category ?? c.categoria, cardId: hecho?.card?.id ?? c.cardId,
  };
  escribir(deps.almacen, c.id, registro);
  return registro;
}

async function pagar(deps: Dependencias, c: Compra) {
  const registro = await cobrar(deps, c);
  if (registro.estado === "marcado") return;
  try { await deps.marcarArticulo(c.id, registro.monto); }
  catch { throw new Error(PENDIENTE_DE_MARCAR); }
  escribir(deps.almacen, c.id, { ...registro, estado: "marcado" });
}

/** Cobra una compra una sola vez aunque falle un paso, no se actualice la lista o se pulse dos veces.
    No cubre dos pestañas que envían a la vez, ni un gasto perdido que ya salió de los últimos movimientos. */
export function pagarCompra(deps: Dependencias, c: Compra): Promise<void> {
  let envio = enCurso.get(c.id);
  if (!envio) {
    envio = pagar(deps, c).finally(() => enCurso.delete(c.id));
    enCurso.set(c.id, envio);
  }
  return envio;
}

/** Cuando la lista ya muestra los artículos como comprados, su registro sobra. */
export function olvidarComprados(almacen: Almacen | null, ids: number[]) {
  for (const id of ids) if (leerRegistro(almacen, id)) borrar(almacen, id);
}
