/** Lo que demuestra que las dos cuentas son de la misma persona. */
export interface DatosUnion { clave: string; correo: string; claveStarboard: string }

export function faltaEnUnion({ clave, correo, claveStarboard }: DatosUnion): string | null {
  if (!clave.trim()) return "Escribe tu contraseña de FinanceHom.";
  if (!/^\S+@\S+\.\S+$/.test(correo.trim())) return "Escribe el correo con el que entras en StarboardSilver.";
  if (!claveStarboard) return "Escribe tu contraseña de StarboardSilver.";
  return null;
}
