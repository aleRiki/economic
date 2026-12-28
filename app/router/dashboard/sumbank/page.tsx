"use client";

import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { useDatos } from "@/components/panel/datos";
import { AvisosDatos, Banda, Boton, Campo, Confirmar, Esqueleto, Panel, Selector, useEnvio, Vacio } from "@/components/panel/ui";
import { api, type Usuario } from "@/lib/api";
import { dinero } from "@/lib/finanzas";

const NUEVA = { nombre: "", moneda: "USD", saldo: "", clase: "personal", banco: "" };

export default function Bancos() {
  const { bancos, cuentas, mapa, perfil, cargando, recargar } = useDatos();
  const banco = useEnvio();
  const cuenta = useEnvio();
  const [b, setB] = useState({ nombre: "", direccion: "" });
  const [c, setC] = useState(NUEVA);
  const [con, setCon] = useState<number[]>([]);
  const [personas, setPersonas] = useState<Usuario[] | null>(null);
  const [borrar, setBorrar] = useState<{ ruta: string; titulo: string; detalle: string; accion: string } | null>(null);
  const familiar = c.clase === "familiar";

  useEffect(() => {
    if (familiar && !personas) api<Usuario[]>("GET", "/users").then(setPersonas).catch(() => setPersonas([]));
  }, [familiar, personas]);

  return (
    <>
      <Banda titulo="Bancos" etiqueta="Tus cuentas están repartidas en" cifra={(() => { const n = new Set(cuentas.map((x) => x.bank?.id).filter(Boolean)).size; return n === 1 ? "1 banco" : `${n} bancos`; })()} />
      <AvisosDatos />
      <div className="grid items-start gap-4 @[45rem]:grid-cols-2">
        <Panel titulo="Cuentas">
          {cargando ? <Esqueleto /> : cuentas.length === 0 ? <Vacio titulo="No hay cuentas">Crea la primera más abajo.</Vacio> : (
            <ul className="divide-y divide-(--linea)">{cuentas.map((x) => (
              <li key={x.id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1"><p className="font-medium">{x.name}</p><p className="text-sm text-(--tinta-2)">{x.bank?.name ?? "Sin banco"}, {x.typeAccount}</p></div>
                <span className="shrink-0 font-semibold tabular-nums">{dinero(Number(x.balance), x.type)}</span>
                <button aria-label={`Eliminar ${x.name}`} className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-(--lavado-2)" onClick={() => setBorrar({ ruta: `/accounts/${x.id}`, titulo: `¿Eliminar «${x.name}»?`, detalle: `Su saldo de ${dinero(Number(x.balance), x.type)} dejará de contar en tus totales.`, accion: "Eliminar cuenta" })}><Trash2 size={16} /></button>
              </li>))}</ul>)}
        </Panel>
        <Panel titulo="Bancos">
          {cargando ? <Esqueleto /> : bancos.length === 0 ? <Vacio titulo="No hay bancos">Añade uno para poder crear cuentas.</Vacio> : (
            <ul className="divide-y divide-(--linea)">{bancos.map((x) => (
              <li key={x.id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1"><p className="font-medium">{x.name}</p><p className="text-sm text-(--tinta-2)">{x.address}</p></div>
                {perfil?.role === "admin" && <button aria-label={`Eliminar ${x.name}`} className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-(--lavado-2)" onClick={() => setBorrar({ ruta: `/bank/${x.id}`, titulo: `¿Eliminar «${x.name}»?`, detalle: "Dejará de estar disponible para todos los usuarios.", accion: "Eliminar banco" })}><Trash2 size={16} /></button>}
              </li>))}</ul>)}
        </Panel>
        <Panel titulo="Nueva cuenta">
          <form className="space-y-4" onSubmit={async (e) => {
            e.preventDefault();
            if (familiar && con.length === 0) return cuenta.setAviso({ tipo: "error", texto: "Elige al menos una persona para compartir la cuenta." });
            const ok = await cuenta.enviar(() => api("POST", "/accounts", { name: c.nombre, type: c.moneda, balance: Number(c.saldo), typeAccount: c.clase, bankId: Number(c.banco), userIds: familiar ? con : [] }), "Cuenta creada. Añádele una tarjeta para registrar movimientos.");
            if (ok) { setC(NUEVA); setCon([]); }
          }}>
            <Campo etiqueta="Nombre" required value={c.nombre} onChange={(e) => setC({ ...c, nombre: e.target.value })} />
            <Selector etiqueta="Banco" required value={c.banco} onChange={(e) => setC({ ...c, banco: e.target.value })} opciones={[["", "Elige un banco"], ...bancos.map((x): [number, string] => [x.id, x.name])]} />
            <div className="grid grid-cols-2 gap-4">
              <Selector etiqueta="Moneda" value={c.moneda} onChange={(e) => setC({ ...c, moneda: e.target.value })} opciones={Object.keys(mapa).map((m) => [m, m])} />
              <Campo etiqueta="Saldo inicial" type="number" min="0" step="0.01" required value={c.saldo} onChange={(e) => setC({ ...c, saldo: e.target.value })} />
            </div>
            <Selector etiqueta="Quién la usa" value={c.clase} onChange={(e) => setC({ ...c, clase: e.target.value })} opciones={[["personal", "Solo yo"], ["familiar", "Mi familia"]]} />
            {familiar && (personas === null ? <Esqueleto alto="h-16" /> : (
              <fieldset><legend className="text-sm font-medium">Compartir con</legend>
                <div className="mt-1 max-h-48 space-y-1 overflow-y-auto">{personas.filter((u) => u.id !== perfil?.id).map((u) => (
                  <label key={u.id} className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-(--tinte)" checked={con.includes(u.id)} onChange={() => setCon(con.includes(u.id) ? con.filter((i) => i !== u.id) : [...con, u.id])} />{u.name}</label>))}
                </div></fieldset>))}
            {cuenta.mensaje}<Boton ocupado={cuenta.ocupado}>Crear cuenta</Boton>
          </form>
        </Panel>
        <Panel titulo="Nuevo banco">
          <form className="space-y-4" onSubmit={async (e) => {
            e.preventDefault();
            if (await banco.enviar(() => api("POST", "/bank", { name: b.nombre, address: b.direccion }), "Banco añadido.")) setB({ nombre: "", direccion: "" });
          }}>
            <Campo etiqueta="Nombre" required value={b.nombre} onChange={(e) => setB({ ...b, nombre: e.target.value })} />
            <Campo etiqueta="Dirección" required value={b.direccion} onChange={(e) => setB({ ...b, direccion: e.target.value })} />
            {banco.mensaje}<Boton ocupado={banco.ocupado}>Añadir banco</Boton>
          </form>
        </Panel>
      </div>
      {borrar && <Confirmar {...borrar} onConfirmar={async () => { await api("DELETE", borrar.ruta); await recargar(); }} onCerrar={() => setBorrar(null)} />}
    </>
  );
}
