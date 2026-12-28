import axios from "axios";
import type { Movimiento, TipoMovimiento } from "./finanzas";

const BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3001/api/v1";

export interface Usuario { id: number; name: string; email: string; role?: string }
export interface Banco { id: number; name: string; address: string }
export interface Cuenta {
  id: number; name: string; type: string; balance: string; typeAccount: "personal" | "familiar";
  bank?: Banco | null; users?: Usuario[]; createAt: string;
}
export interface Tarjeta { id: number; number: string; balance: string; account: { id: number; name: string; type: string; typeAccount: string } }
export interface Tasa { id: number; currency: string; rateToUSD: string; updatedAt: string }
export interface Meta {
  id: number; name: string; description: string | null; type: "gasto" | "ahorro"; amount: string; progreso: number;
  completed: boolean; presupuesto: { id: number; name: string } | null; card: { id: number } | null; account: { id: number; type: string } | null;
}
export interface Presupuesto { id: number; name: string; description: string; presupuesto: number; card: { id: number; number: string } | null }
export interface Tarea {
  id: number; title: string; description: string; isCompleted: boolean; type: string; spentAmount: string;
  presupuesto: { id: number; name: string } | null;
}

/** La sesión no existe o ha caducado: quien la recibe lleva a la pantalla de acceso. */
export class SesionCaducada extends Error {}

export async function api<T>(metodo: "GET" | "POST" | "PATCH" | "DELETE", ruta: string, cuerpo?: unknown): Promise<T> {
  const token = localStorage.getItem("authToken");
  if (!token) throw new SesionCaducada("Inicia sesión para continuar.");
  try {
    const r = await axios.request<T>({ method: metodo, url: BASE + ruta, data: cuerpo, headers: { Authorization: `Bearer ${token}` } });
    return r.data;
  } catch (e) {
    if (!axios.isAxiosError(e)) throw e;
    if (e.response?.status === 401) throw new SesionCaducada("Tu sesión ha caducado. Inicia sesión de nuevo.");
    if (e.response?.status === 403) throw new Error("Solo un administrador puede hacer este cambio.");
    if (!e.response) throw new Error("No hay conexión con el servidor. Comprueba tu red y vuelve a intentarlo.");
    const m = e.response.data?.message;
    const texto = Array.isArray(m) ? m.join(". ") : m;
    if (texto === "Insufficient funds on the card.") throw new Error("La tarjeta no tiene saldo suficiente para este gasto.");
    throw new Error(texto || "El servidor no pudo completar la operación. Vuelve a intentarlo.");
  }
}

/** La API entrega como máximo los últimos 50 movimientos. */
export const LIMITE_MOVIMIENTOS = 50;

export const leer = {
  perfil: () => api<Usuario>("GET", "/auth/profile"),
  cuentas: () => api<Cuenta[]>("GET", "/accounts"),
  tarjetas: () => api<Tarjeta[]>("GET", "/card"),
  movimientos: () => api<Movimiento[]>("GET", "/transaction"),
  tasas: () => api<Tasa[]>("GET", "/tasa-cambio"),
  metas: () => api<Meta[]>("GET", "/metas"),
  presupuestos: () => api<Presupuesto[]>("GET", "/presupuesto"),
  tareas: () => api<Tarea[]>("GET", "/taskt"),
  bancos: () => api<Banco[]>("GET", "/bank"),
};

export const crearMovimiento = (d: { transactionType: TipoMovimiento; category: string; amount: number; description: string; cardId: number }) =>
  api("POST", "/transaction", d);
