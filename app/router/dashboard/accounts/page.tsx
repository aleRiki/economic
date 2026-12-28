"use client";

import Link from "next/link";
import { useState } from "react";
import { Trash2, Users } from "lucide-react";
import { useDatos } from "@/components/panel/datos";
import { AvisosDatos, Banda, Confirmar, Esqueleto, estiloBoton, estiloEnlace, Panel, Vacio } from "@/components/panel/ui";
import { colorTarjeta } from "@/components/panel/graficas";
import { api, type Tarjeta } from "@/lib/api";
import { aUSD, dinero, normalizarMoneda, patrimonio } from "@/lib/finanzas";
import { describir } from "@/lib/tarjeta";

export default function Cuentas() {
  const { cuentas, tarjetas, mapa, cargando, recargar } = useDatos();
  const [borrar, setBorrar] = useState<Tarjeta | null>(null);
  const p = patrimonio(cuentas, mapa);

  return (
    <>
      <Banda titulo="Cuentas" etiqueta="Saldo de todas tus cuentas, en dólares" cifra={dinero(p.total)}
        nota={`${cuentas.length} ${cuentas.length === 1 ? "cuenta" : "cuentas"} y ${tarjetas.length} ${tarjetas.length === 1 ? "tarjeta" : "tarjetas"}.`} />
      <AvisosDatos sinTasa={p.sinTasa} />
      <Panel titulo="Tarjetas" accion={<div className="flex flex-wrap gap-2">
        <Link href="/router/dashboard/accounts/card" className={estiloBoton.suave}>Añadir tarjeta</Link>
        <Link href="/router/dashboard/accounts/income" className={estiloBoton.lleno}>Registrar movimiento</Link></div>}>
        {cargando ? <Esqueleto /> : tarjetas.length === 0 ? <Vacio titulo="No hay tarjetas">Añade una a cualquiera de tus cuentas para registrar movimientos.</Vacio> : (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-4">
            {tarjetas.map((t) => {
              const moneda = normalizarMoneda(t.account.type); const usd = aUSD(t.balance, moneda, mapa); const banco = cuentas.find((c) => c.id === t.account.id)?.bank?.name;
              return (
                <li key={t.id} className="flex aspect-[1.6] flex-col justify-between rounded-2xl p-5 text-white" style={{ background: colorTarjeta(moneda) }}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0"><p className="font-medium break-words">{t.account.name}</p>{banco && <p className="text-sm break-words">{banco}</p>}</div>
                    <button onClick={() => setBorrar(t)} aria-label={`Eliminar la tarjeta: ${describir(t)}`} className="-m-3 grid size-11 shrink-0 place-items-center rounded-lg hover:bg-white/20 focus-visible:outline-white"><Trash2 size={16} /></button>
                  </div>
                  <div><p className="text-2xl font-semibold">{dinero(Number(t.balance), moneda)}</p>
                    {moneda !== "USD" && <p className="text-sm">{usd === null ? "Sin tasa de cambio" : `${dinero(usd)} al cambio`}</p>}</div>
                  <div className="flex items-center justify-between gap-2 text-sm"><span className="flex items-center gap-1.5">{t.account.typeAccount === "familiar" && <Users size={14} />}{t.account.typeAccount === "familiar" ? "Familiar" : "Personal"}</span><span className="text-right tabular-nums">{describir(t)}</span></div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
      <Panel titulo="Cuentas" accion={<Link href="/router/dashboard/sumbank" className={estiloEnlace}>Gestionar en Bancos</Link>}>
        {cargando ? <Esqueleto /> : cuentas.length === 0 ? <Vacio titulo="No hay cuentas">Crea la primera en Bancos.</Vacio> : (
          <ul className="divide-y divide-(--linea)">{cuentas.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0"><p className="font-medium">{c.name}</p><p className="text-sm text-(--tinta-2)">{c.bank?.name ?? "Sin banco"}{c.users?.length ? `, compartida con ${c.users.map((u) => u.name).join(", ")}` : ""}</p></div>
              <p className="shrink-0 font-semibold tabular-nums">{dinero(Number(c.balance), c.type)}</p>
            </li>))}</ul>
        )}
      </Panel>
      {borrar && <Confirmar titulo="¿Eliminar esta tarjeta?" detalle={`${describir(borrar)}, de «${borrar.account.name}»: dejará de aparecer. No podrás deshacerlo desde aquí.`} accion="Eliminar tarjeta"
        onConfirmar={async () => { await api("DELETE", `/card/${borrar.id}`); await recargar(); }} onCerrar={() => setBorrar(null)} />}
    </>
  );
}
