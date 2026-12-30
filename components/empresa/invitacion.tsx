"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { estiloEnlace } from "@/components/panel/ui";
import { leerUnion } from "@/lib/api";

/** Solo la ve quien puede unir su cuenta; si no se sabe, no se ofrece. */
export function InvitacionNegocio() {
  const [disponible, setDisponible] = useState(false);
  useEffect(() => { leerUnion().then((u) => setDisponible(u.disponible)).catch(() => {}); }, []);
  if (!disponible) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-2 px-1 text-sm text-(--tinta-2)">
      ¿Llevas un negocio en StarboardSilver?
      <Link href="/router/dashboard/negocio" className={estiloEnlace + " text-(--tinta)"}>Une tu cuenta</Link>
    </p>
  );
}
