import Link from "next/link";

/** Pantalla partida de acceso y registro, con el mismo lenguaje que el panel. */
export function Acceso({ titulo, tinte, children }: { titulo: string; tinte: string; children: React.ReactNode }) {
  return (
    <main className="panel grid min-h-dvh sm:grid-cols-2" style={{ "--tinte": tinte } as React.CSSProperties}>
      <div className="banda flex flex-col justify-between gap-8 bg-(--tinte) p-6 text-white lg:p-12">
        <Link href="/" className="flex min-h-11 w-fit items-center font-titulo text-2xl font-bold">FinanceHom</Link>
        <p className="max-w-md font-titulo text-3xl leading-tight font-semibold bajo:text-2xl lg:text-5xl">Las cuentas de tu hogar, en un solo sitio.</p>
        <p className="hidden max-w-sm sm:block">Varias monedas, cuentas compartidas, presupuestos y metas.</p>
      </div>
      <div className="grid place-items-center p-6"><div className="w-full max-w-sm"><h1 className="mb-6 font-titulo text-3xl font-semibold">{titulo}</h1>{children}</div></div>
    </main>
  );
}
