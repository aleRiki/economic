/** Mensajes que la API deja en inglés, dichos para quien usa la web. */
const TRADUCCIONES: [RegExp, string][] = [
  [/insufficient funds/i, "La tarjeta no tiene saldo suficiente para este gasto."],
  [/email already exists/i, "Ya hay una cuenta con ese correo."],
  [/(amount|balance|presupuesto) must not be greater than/i, "El importe es demasiado grande."],
  [/no access to this|card not found|bank not found/i, "Ya no existe o no tienes acceso."],
];

export function traducir(mensaje: unknown, estado: number): string | undefined {
  if (estado === 429) return "Demasiados intentos seguidos. Espera un minuto y vuelve a probar.";
  const texto = Array.isArray(mensaje) ? mensaje.join(". ") : typeof mensaje === "string" ? mensaje : undefined;
  return texto && (TRADUCCIONES.find(([r]) => r.test(texto))?.[1] ?? texto);
}
