export interface AvisoDatos { tipo: "error" | "atencion"; texto: string }

/** Lo que falta en las cifras, dicho antes de dibujarlas como si estuvieran completas. */
export function avisosDatos({ fallos, sinTasa, movimientos, limite }: { fallos: string[]; sinTasa: string[]; movimientos: number; limite: number }): AvisoDatos[] {
  const r: AvisoDatos[] = [];
  if (fallos.length > 0) r.push({ tipo: "error", texto: `No se pudieron leer ${fallos.join(", ")}. Las cifras que dependen de ellos pueden estar incompletas; pulsa «Actualizado» para reintentar.` });
  if (sinTasa.length > 0) r.push({ tipo: "atencion", texto: `Sin tasa de cambio para ${sinTasa.join(", ")}: esos importes no están sumados en los totales.` });
  if (movimientos >= limite) r.push({ tipo: "atencion", texto: `El servidor entrega solo los últimos ${limite} movimientos: los anteriores no entran en estas gráficas.` });
  return r;
}
