import type { Usuario } from "./api";

export function faltaEnBusqueda(correo: string, mio?: string): string | null {
  const texto = correo.trim();
  if (!/^\S+@\S+\.\S+$/.test(texto)) return "Escribe el correo completo de la persona.";
  if (texto.toLowerCase() === mio?.toLowerCase()) return "Ese es tu correo: tú ya usas la cuenta.";
  return null;
}

export const sumarPersona = (personas: Usuario[], nueva: Usuario) =>
  personas.some(({ id }) => id === nueva.id) ? personas : [...personas, nueva];
