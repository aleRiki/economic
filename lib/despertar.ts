/** Los servidores gratuitos se duermen: tardan cerca de un minuto en volver. */
const PAUSA_MS = 3_000;
const MAXIMO_MS = 120_000;

/**
 * Pregunta hasta que se pueda entrar. Pasado el máximo deja intentarlo igual: el
 * error de la entrada dirá qué pasa.
 */
export async function esperarEntrada(
  lista: () => Promise<boolean>,
  { pausaMs = PAUSA_MS, maximoMs = MAXIMO_MS, seguir = () => true }: { pausaMs?: number; maximoMs?: number; seguir?: () => boolean } = {},
): Promise<void> {
  const fin = Date.now() + maximoMs;
  while (seguir() && Date.now() < fin) {
    if (await lista().catch(() => false)) return;
    await new Promise((r) => setTimeout(r, pausaMs));
  }
}
