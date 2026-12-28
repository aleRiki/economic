"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useDatos } from "@/components/panel/datos";
import { Aviso, AvisosDatos, Banda, Boton, Campo, Confirmar, Dialogo, Esqueleto, Medidor, Panel, Selector, useEnvio, Vacio } from "@/components/panel/ui";
import { api, crearMovimiento, type Meta, type Presupuesto } from "@/lib/api";
import { CATEGORIAS, claveDia, dinero, fechaDeClave, monedasSinTasa, nombreCategoria, patrimonio, progresoMeta } from "@/lib/finanzas";
import { avanceMeta, cambioMeta, pasosAvance, planMeta, previsionMes, ritmoPresupuesto } from "@/lib/planes";
import { describir } from "@/lib/tarjeta";

type Abierto = { que: "gastar" | "editarP" | "borrarP"; p: Presupuesto } | { que: "avanzar" | "editarM" | "borrarM"; m: Meta } | null;
const fechaLarga = (clave: string) => fechaDeClave(clave).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });

export default function Planes() {
  const { presupuestos, metas, movimientos, monedaDe, monedaMeta, cargando, perfil, recargar, cuentas, mapa } = useDatos();
  const [abierto, setAbierto] = useState<Abierto>(null);
  const cerrar = () => setAbierto(null);
  const hoy = new Date();
  const legibles = presupuestos.filter((p) => monedaDe(p.card?.id) !== null);
  const pasados = legibles.filter((p) => ritmoPresupuesto(p, movimientos, hoy).queda < 0).length;
  const esMio = (x: { creadorId?: number | null }) => !x.creadorId || x.creadorId === perfil?.id;
  const riqueza = patrimonio(cuentas, mapa);

  return (
    <>
      <Banda titulo="Planes" etiqueta={`Presupuestos dentro de su límite este mes${legibles.length && legibles.length < presupuestos.length ? `. De ${presupuestos.length - legibles.length} no se puede leer la tarjeta` : ""}`} cifra={legibles.length ? `${legibles.length - pasados} de ${legibles.length}` : presupuestos.length ? "Sin datos" : "Ninguno todavía"} />
      <AvisosDatos sinTasa={[...new Set([...riqueza.sinTasa, ...monedasSinTasa(movimientos, mapa)])]} />
      <Panel titulo={`Cómo acabará ${hoy.toLocaleDateString("es-ES", { month: "long" })}`} nota="Si sigues gastando al ritmo de lo que va de mes, sin contar ingresos nuevos. Lo apartado en metas no cuenta como dinero para gastar.">
        {cargando ? <Esqueleto alto="h-24" /> : <Prevision {...previsionMes(movimientos, mapa, riqueza.total, hoy)} />}
      </Panel>
      <div className="grid items-start gap-4 @[45rem]:grid-cols-2">
        <Panel titulo="Presupuestos" nota="Lo gastado este mes con la tarjeta de cada presupuesto">
          {cargando ? <Esqueleto /> : presupuestos.length === 0 ? <Vacio titulo="Sin presupuestos">Crea uno más abajo para poner límite a tus gastos.</Vacio> : (
            <ul className="space-y-7">{presupuestos.map((p) => {
              const g = ritmoPresupuesto(p, movimientos, hoy); const m = monedaDe(p.card?.id);
              return (
                <li key={p.id}>
                  <div className="flex items-baseline justify-between gap-3"><h3 className="min-w-0 font-semibold">{p.name}</h3>{m !== null && <span className="tabular-nums">{Math.round(g.porcentaje)} %</span>}</div>
                  <p className="mb-2 text-sm text-(--tinta-2)">{p.description}{p.card && `. ${describir(p.card)}`}</p>
                  {m !== null && <Medidor nombre={`Gastado de ${p.name}`} porcentaje={g.porcentaje} color={g.queda < 0 ? "var(--gastos)" : "var(--tinte)"} />}
                  <p className="mt-2 text-sm">{m === null ? `Límite de ${dinero(p.presupuesto, m)}. No se puede leer su tarjeta, así que no se conoce la moneda ni lo gastado.` : <>{dinero(g.gastado, m)} de {dinero(p.presupuesto, m)}. {g.queda < 0 ? <strong>Te has pasado {dinero(-g.queda, m)}.</strong>
                    : g.sePasara ? <strong>A este ritmo llegarás a {dinero(g.previsto, m)} y te pasarás. Para evitarlo, gasta como mucho {dinero(g.alDia, m)} al día.</strong>
                    : `Puedes gastar ${dinero(g.alDia, m)} al día hasta fin de mes.`}</>}</p>
                  <Acciones nombre={p.name} borrable={esMio(p)} onEditar={() => setAbierto({ que: "editarP", p })} onBorrar={() => setAbierto({ que: "borrarP", p })}>
                    {p.card && m !== null && <Boton variante="suave" aria-label={`Registrar gasto en ${p.name}`} onClick={() => setAbierto({ que: "gastar", p })}>Registrar gasto</Boton>}
                  </Acciones>
                </li>);
            })}</ul>
          )}
        </Panel>
        <Panel titulo="Metas" nota="Progreso guardado en cada meta">
          {cargando ? <Esqueleto /> : metas.length === 0 ? <Vacio titulo="Sin metas">Crea una meta de ahorro más abajo.</Vacio> : (
            <ul className="space-y-7">{metas.map((x) => {
              const g = progresoMeta(x); const m = monedaMeta(x); const plan = planMeta(x, hoy);
              return (
                <li key={x.id}>
                  <div className="flex items-baseline justify-between gap-3"><h3 className="min-w-0 font-semibold">{x.name}</h3><span className="tabular-nums">{g.porcentaje} %</span></div>
                  <p className="mb-2 text-sm text-(--tinta-2)">{x.type === "ahorro" ? "Meta de ahorro" : `Meta de gasto${x.presupuesto ? ` en ${x.presupuesto.name}` : ", sin presupuesto"}`}{x.fecha && `, para el ${fechaLarga(x.fecha)}`}</p>
                  <Medidor nombre={`Progreso de ${x.name}`} porcentaje={g.porcentaje} color="var(--ingresos)" />
                  <p className="mt-2 text-sm">{dinero(g.logrado, m)} de {dinero(g.objetivo, m)}. {g.porcentaje >= 100 ? "Meta cumplida." : !plan ? `Faltan ${dinero(g.objetivo - g.logrado, m)}.`
                    : plan.vencida ? <strong>La fecha ya pasó y faltan {dinero(plan.falta, m)}.</strong>
                    : <>Para llegar a tiempo, {x.type === "ahorro" ? "ahorra" : "avanza"} <strong>{dinero(plan.alMes, m)} al mes</strong>.</>}</p>
                  <Acciones nombre={x.name} borrable={esMio(x)} onEditar={() => setAbierto({ que: "editarM", m: x })} onBorrar={() => setAbierto({ que: "borrarM", m: x })}>
                    {g.porcentaje < 100 && (x.type === "ahorro" || x.presupuesto) && <Boton variante="suave" aria-label={`Apuntar avance de ${x.name}`} onClick={() => setAbierto({ que: "avanzar", m: x })}>Apuntar avance</Boton>}
                  </Acciones>
                </li>);
            })}</ul>
          )}
        </Panel>
        <FormPresupuesto /><FormMeta />
      </div>
      {abierto?.que === "gastar" && <Gastar p={abierto.p} moneda={monedaDe(abierto.p.card?.id)} onCerrar={cerrar} />}
      {abierto?.que === "editarP" && <EditarPresupuesto p={abierto.p} onCerrar={cerrar} />}
      {abierto?.que === "avanzar" && <Avanzar m={abierto.m} moneda={monedaMeta(abierto.m)} onCerrar={cerrar} />}
      {abierto?.que === "editarM" && <EditarMeta m={abierto.m} onCerrar={cerrar} />}
      {abierto?.que === "borrarP" && <Confirmar titulo="¿Eliminar este presupuesto?" detalle={`«${abierto.p.name}» desaparecerá para todos sus miembros y no podrás deshacerlo. Los gastos ya registrados se conservan.`} accion="Eliminar presupuesto"
        onConfirmar={async () => { await api("DELETE", `/presupuesto/${abierto.p.id}`); await recargar(); }} onCerrar={cerrar} />}
      {abierto?.que === "borrarM" && <Confirmar titulo="¿Eliminar esta meta?" detalle={`«${abierto.m.name}» desaparecerá para todos sus miembros y no podrás deshacerlo. El dinero ya apuntado se queda en la tarjeta.`} accion="Eliminar meta"
        onConfirmar={async () => { await api("DELETE", `/metas/${abierto.m.id}`); await recargar(); }} onCerrar={cerrar} />}
    </>
  );
}

function Prevision({ ritmo, saldoFinal, alDia, ingresos, gastos }: ReturnType<typeof previsionMes>) {
  return (
    <>
      <dl className="grid gap-x-8 gap-y-4 @[34rem]:grid-cols-3">
        {[["Tendrás en total", saldoFinal], ["Habrás gastado", gastos], ["Puedes gastar al día", alDia]].map(([n, v]) => (
          <div key={n} className="min-w-0"><dt className="text-sm text-(--tinta-2)">{n}</dt><dd className="text-2xl font-semibold tabular-nums">{dinero(v as number)}</dd></div>))}
      </dl>
      <p className="mt-4 rounded-xl bg-(--lavado) p-4">{alDia === 0 ? <>Este mes ya has gastado todo lo ingresado ({dinero(ingresos)}): lo que gastes saldrá de tus ahorros.</>
        : ritmo > alDia ? <>Llevas <strong>{dinero(ritmo)}</strong> al día. Baja a <strong>{dinero(alDia)}</strong> para no gastar más de lo que has ingresado.</>
        : <>Llevas <strong>{dinero(ritmo)}</strong> al día, por debajo de lo que te permiten tus ingresos de este mes.</>}</p>
    </>
  );
}

function Acciones({ nombre, borrable, onEditar, onBorrar, children }: { nombre: string; borrable: boolean; onEditar: () => void; onBorrar: () => void; children: React.ReactNode }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {children}
      <Boton variante="suave" aria-label={`Editar ${nombre}`} onClick={onEditar}>Editar</Boton>
      {borrable && <button aria-label={`Eliminar ${nombre}`} onClick={onBorrar} className="ml-auto grid size-11 place-items-center rounded-xl hover:bg-(--lavado-2)"><Trash2 size={16} /></button>}
    </div>
  );
}

/** Formulario en ventana: guarda, recarga los datos y se cierra; si falla, se queda con el error a la vista. */
function Ventana({ titulo, accion, guardar, onCerrar, children }: { titulo: string; accion: string; guardar: () => Promise<unknown>; onCerrar: () => void; children: React.ReactNode }) {
  const { ocupado, enviar, mensaje } = useEnvio();
  return (
    <Dialogo titulo={titulo} onCerrar={onCerrar}>{(cerrar) => (
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await enviar(guardar, "Guardado.")) cerrar(); }}>
        {children}{mensaje}
        <div className="flex flex-wrap justify-end gap-2"><Boton type="button" variante="suave" onClick={cerrar}>Cancelar</Boton><Boton ocupado={ocupado}>{accion}</Boton></div>
      </form>)}
    </Dialogo>
  );
}

function Gastar({ p, moneda, onCerrar }: { p: Presupuesto; moneda: string | null; onCerrar: () => void }) {
  const [f, setF] = useState({ monto: "", categoria: "", detalle: "" });
  return (
    <Ventana titulo={`Registrar gasto en ${p.name}`} accion="Registrar gasto" onCerrar={onCerrar}
      guardar={() => crearMovimiento({ transactionType: "withdraw", category: f.categoria, amount: Number(f.monto), description: f.detalle.trim() || nombreCategoria(f.categoria), cardId: p.card!.id })}>
      <Campo etiqueta={`Importe en ${moneda ?? "la moneda de la tarjeta"}`} ayuda="Se descuenta de la tarjeta del presupuesto." type="number" inputMode="decimal" min="0.01" step="0.01" required value={f.monto} onChange={(e) => setF({ ...f, monto: e.target.value })} />
      <Selector etiqueta="Categoría" required value={f.categoria} onChange={(e) => setF({ ...f, categoria: e.target.value })} opciones={[["", "Elige una categoría"], ...Object.entries(CATEGORIAS.withdraw)]} />
      <Campo etiqueta="Descripción (opcional)" maxLength={120} value={f.detalle} onChange={(e) => setF({ ...f, detalle: e.target.value })} />
    </Ventana>
  );
}

function EditarPresupuesto({ p, onCerrar }: { p: Presupuesto; onCerrar: () => void }) {
  const [f, setF] = useState({ nombre: p.name, detalle: p.description, limite: String(p.presupuesto) });
  return (
    <Ventana titulo="Editar presupuesto" accion="Guardar cambios" onCerrar={onCerrar} guardar={() => api("PATCH", `/presupuesto/${p.id}`, { name: f.nombre, description: f.detalle, presupuesto: Number(f.limite) })}>
      <Campo etiqueta="Nombre" required value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} />
      <Campo etiqueta="Para qué es" required value={f.detalle} onChange={(e) => setF({ ...f, detalle: e.target.value })} />
      <Campo etiqueta="Límite al mes" ayuda="Sin decimales, en la moneda de la tarjeta." type="number" min="1" step="1" required value={f.limite} onChange={(e) => setF({ ...f, limite: e.target.value })} />
    </Ventana>
  );
}

function EditarMeta({ m, onCerrar }: { m: Meta; onCerrar: () => void }) {
  const [f, setF] = useState({ nombre: m.name, objetivo: String(Number(m.amount)), fecha: m.fecha ?? "" });
  return (
    <Ventana titulo="Editar meta" accion="Guardar cambios" onCerrar={onCerrar} guardar={() => api("PATCH", `/metas/${m.id}`, { name: f.nombre, fecha: f.fecha || null, ...(Number(f.objetivo) !== Number(m.amount) && cambioMeta(m, Number(f.objetivo))) })}>
      <Campo etiqueta="Nombre" required value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} />
      <Campo etiqueta="Cuánto quieres reunir" type="number" min="0.01" step="0.01" required value={f.objetivo} onChange={(e) => setF({ ...f, objetivo: e.target.value })} />
      <Campo etiqueta="Fecha límite (opcional)" ayuda="Déjala vacía para quitarla." type="date" value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} />
    </Ventana>
  );
}

function Avanzar({ m, moneda, onCerrar }: { m: Meta; moneda: string | null; onCerrar: () => void }) {
  const actual = progresoMeta(m).porcentaje;
  const [v, setV] = useState("");
  const nuevo = Number(v);
  const valido = Number.isInteger(nuevo) && nuevo > actual && nuevo <= 100;
  return (
    <Ventana titulo={`Apuntar avance de ${m.name}`} accion="Apuntar avance" onCerrar={onCerrar} guardar={async () => { for (const paso of pasosAvance(m, nuevo)) await api("PATCH", `/metas/${m.id}`, paso); }}>
      <Campo etiqueta="Porcentaje conseguido" ayuda={`Ahora está en ${actual} %. Escribe un número entero hasta 100.`} type="number" inputMode="numeric" min={actual + 1} max="100" step="1" required value={v} onChange={(e) => setV(e.target.value)} />
      {valido && <Aviso tipo="atencion">{m.type === "ahorro" ? `Se ingresarán ${dinero(avanceMeta(m, nuevo), moneda)} en la tarjeta de la meta.` : "Se registrará el gasto que corresponda en la tarjeta de su presupuesto."} No se deshace al bajar el porcentaje.</Aviso>}
    </Ventana>
  );
}

function useTarjetas(): [string | number, string][] {
  const { tarjetas } = useDatos();
  return [["", "Elige una tarjeta"], ...tarjetas.map((t): [number, string] => [t.id, `${t.account.name}, ${t.account.type}, ${describir(t)}`])];
}

function FormPresupuesto() {
  const { ocupado, enviar, mensaje } = useEnvio();
  const opciones = useTarjetas();
  const [f, setF] = useState({ nombre: "", detalle: "", limite: "", tarjeta: "" });
  return (
    <Panel titulo="Nuevo presupuesto">
      <form className="space-y-4" onSubmit={async (e) => {
        e.preventDefault();
        if (await enviar(() => api("POST", "/presupuesto", { name: f.nombre, description: f.detalle, presupuesto: Number(f.limite), cardId: Number(f.tarjeta) }), "Presupuesto creado.")) setF({ nombre: "", detalle: "", limite: "", tarjeta: "" });
      }}>
        <Campo etiqueta="Nombre" required value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} />
        <Campo etiqueta="Para qué es" required value={f.detalle} onChange={(e) => setF({ ...f, detalle: e.target.value })} />
        <Selector etiqueta="Tarjeta" required opciones={opciones} value={f.tarjeta} onChange={(e) => setF({ ...f, tarjeta: e.target.value })} />
        <Campo etiqueta="Límite al mes" ayuda="Sin decimales, en la moneda de la tarjeta." type="number" min="1" step="1" required value={f.limite} onChange={(e) => setF({ ...f, limite: e.target.value })} />
        {mensaje}<Boton ocupado={ocupado}>Crear presupuesto</Boton>
      </form>
    </Panel>
  );
}

function FormMeta() {
  const { ocupado, enviar, mensaje } = useEnvio();
  const opciones = useTarjetas();
  const [f, setF] = useState({ nombre: "", objetivo: "", tarjeta: "", fecha: "" });
  return (
    <Panel titulo="Nueva meta de ahorro">
      <form className="space-y-4" onSubmit={async (e) => {
        e.preventDefault();
        if (await enviar(() => api("POST", "/metas", { name: f.nombre, type: "ahorro", amount: Number(f.objetivo), cardId: Number(f.tarjeta), ...(f.fecha && { fecha: f.fecha }) }), "Meta creada.")) setF({ nombre: "", objetivo: "", tarjeta: "", fecha: "" });
      }}>
        <Campo etiqueta="Nombre" required value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} />
        <Selector etiqueta="Tarjeta donde ahorras" required opciones={opciones} value={f.tarjeta} onChange={(e) => setF({ ...f, tarjeta: e.target.value })} />
        <Campo etiqueta="Cuánto quieres reunir" ayuda="En la moneda de la tarjeta." type="number" min="0.01" step="0.01" required value={f.objetivo} onChange={(e) => setF({ ...f, objetivo: e.target.value })} />
        <Campo etiqueta="Para cuándo (opcional)" ayuda="Con una fecha te diremos cuánto ahorrar al mes." type="date" min={claveDia(new Date())} value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} />
        {mensaje}<Boton ocupado={ocupado}>Crear meta</Boton>
      </form>
    </Panel>
  );
}
