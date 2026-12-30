import axios from "axios";
import { traducir } from "./errores.ts";
import type { Movimiento, TipoMovimiento } from "./finanzas";
import type { DatosEmpresa, Empresa } from "./empresa";
import type { Marca } from "./tarjeta";
import type { DatosUnion } from "./union";

const BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3001/api/v1";

export interface Usuario { id: number; name: string; email: string; role?: string }
export interface Banco { id: number; name: string; address: string }
export interface Cuenta {
  id: number; name: string; type: string; balance: string; typeAccount: "personal" | "familiar";
  bank?: Banco | null; users?: Usuario[]; createAt: string;
}
export interface Tarjeta { id: number; number: string; marca?: Marca | null; balance: string; account: { id: number; name: string; type: string; typeAccount: string } }
export interface Tasa { id: number; currency: string; rateToUSD: string; updatedAt: string }
export interface Meta {
  id: number; name: string; description: string | null; type: "gasto" | "ahorro"; amount: string; progreso: number;
  completed: boolean; fecha?: string | null; movido?: string | null; creadorId?: number | null; presupuesto: { id: number; name: string } | null; card: { id: number } | null; account: { id: number; type: string } | null;
}
export interface Presupuesto { id: number; name: string; description: string; presupuesto: number; creadorId?: number | null; card: { id: number; number: string; marca?: Marca | null } | null }
export interface Tarea {
  id: number; title: string; description: string; isCompleted: boolean; type: string; spentAmount: string;
  presupuesto: { id: number; name: string } | null;
}

/** Error de una llamada a la API. Sin `status` no hubo respuesta: no se sabe si el cambio se guardó. */
export class ErrorApi extends Error {
  status?: number;
  constructor(mensaje: string, status?: number) {
    super(mensaje);
    this.status = status;
  }
}

/** La sesión no existe o ha caducado: quien la recibe lleva a la pantalla de acceso. */
export class SesionCaducada extends ErrorApi {}

export async function api<T>(metodo: "GET" | "POST" | "PATCH" | "DELETE", ruta: string, cuerpo?: unknown): Promise<T> {
  const token = localStorage.getItem("authToken");
  if (!token) throw new SesionCaducada("Inicia sesión para continuar.", 401);
  try {
    const r = await axios.request<T>({ method: metodo, url: BASE + ruta, data: cuerpo, headers: { Authorization: `Bearer ${token}` } });
    return r.data;
  } catch (e) {
    if (!axios.isAxiosError(e)) throw e;
    if (!e.response) throw new ErrorApi("No hay conexión con el servidor. Comprueba tu red y vuelve a intentarlo.");
    const { status } = e.response;
    if (status === 401) throw new SesionCaducada("Tu sesión ha caducado. Inicia sesión de nuevo.", status);
    const texto = traducir(e.response.data?.message, status);
    // «Forbidden resource» es el texto genérico de Nest; cualquier otro lo escribió la API para el usuario.
    if (status === 403 && (!texto || texto === "Forbidden resource")) throw new ErrorApi("Solo un administrador puede hacer este cambio.", status);
    throw new ErrorApi(texto || "El servidor no pudo completar la operación. Vuelve a intentarlo.", status);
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

/** Aparte de `leer`: si el almacén de negocios falla, lo personal sigue igual. */
export const leerEmpresas = () => api<Empresa[]>("GET", "/empresa");
export const leerEmpresa = (id: number, mes?: string) => api<DatosEmpresa>("GET", `/empresa/${id}${mes ? `?mes=${mes}` : ""}`);

/** Si el servidor ya puede comprobar la entrada. Sin esa ruta no hay nada que esperar. */
export async function entradaLista(): Promise<boolean> {
  try {
    return (await axios.get<{ lista: boolean }>(`${BASE}/auth/lista`)).data.lista !== false;
  } catch (e) {
    return axios.isAxiosError(e) && !!e.response && e.response.status < 500;
  }
}

/** Alguien con quien compartir, por su correo exacto: la API no enseña a los demás. */
export const buscarPersona = (email: string) => api<Usuario>("POST", "/users/buscar", { email });

/** Si puede unir su cuenta con la de StarboardSilver, y si ya lo hizo. */
export const leerUnion = () => api<{ disponible: boolean; unida: boolean }>("GET", "/auth/union");
/** Unir cierra las demás sesiones: aquí se sigue dentro con la nueva. */
export async function unirCuenta(datos: DatosUnion) {
  const { token } = await api<{ token: string }>("POST", "/auth/union", datos);
  localStorage.setItem("authToken", token);
}

export const crearMovimiento = (d: { transactionType: TipoMovimiento; category: string; amount: number; description: string; cardId: number }) =>
  api("POST", "/transaction", d);
