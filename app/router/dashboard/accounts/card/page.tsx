"use client";

import Link from "next/link";
import { useState } from "react";
import { useDatos } from "@/components/panel/datos";
import { Banda, Boton, Campo, Esqueleto, Panel, Selector, useEnvio, Vacio } from "@/components/panel/ui";
import { api } from "@/lib/api";
import { dinero } from "@/lib/finanzas";
import { datosTarjeta, marcaDe, NOMBRE_MARCA, soloCifras } from "@/lib/tarjeta";

export default function NuevaTarjeta() {
  const { cuentas, cargando } = useDatos();
  const { ocupado, enviar, mensaje } = useEnvio();
  const [numero, setNumero] = useState("");
  const [cuenta, setCuenta] = useState("");
  const marca = marcaDe(numero);
  const elegida = cuentas.find((c) => c.id === Number(cuenta));

  return (
    <>
      <Banda titulo="Añadir tarjeta" />
      <Panel className="max-w-xl" titulo="Datos de la tarjeta" nota="La tarjeta comparte el saldo de la cuenta que elijas.">
        {cargando ? <Esqueleto /> : cuentas.length === 0 ? <Vacio titulo="Primero necesitas una cuenta"><Link className="underline" href="/router/dashboard/sumbank">Crea una en Bancos</Link></Vacio> : (
          <form className="space-y-4" onSubmit={async (e) => {
            e.preventDefault();
            if (await enviar(() => api("POST", "/card", { ...datosTarjeta(numero), account: Number(cuenta) }), "Tarjeta añadida.")) { setNumero(""); setCuenta(""); }
          }}>
            <Campo etiqueta="Número de tarjeta" inputMode="numeric" autoComplete="off" pattern="\d{10,19}" title="Entre 10 y 19 cifras" ayuda="Entre 10 y 19 cifras. Solo guardamos la marca y las cuatro últimas." required value={numero} onChange={(e) => setNumero(soloCifras(e.target.value))} />
            <dl aria-live="polite" className="grid grid-cols-2 gap-4 rounded-xl border border-(--linea) p-4 text-sm">
              <div className="min-w-0"><dt className="text-(--tinta-2)">Marca</dt><dd className="font-medium">{marca ? NOMBRE_MARCA[marca] : numero.length < 4 ? "Escribe el número" : "No reconocida"}</dd></div>
              <div className="min-w-0"><dt className="text-(--tinta-2)">Banco</dt><dd className="font-medium break-words">{elegida ? elegida.bank?.name ?? "Sin banco" : "Elige una cuenta"}</dd></div>
            </dl>
            <Selector etiqueta="Cuenta" required value={cuenta} onChange={(e) => setCuenta(e.target.value)} opciones={[["", "Elige una cuenta"], ...cuentas.map((c): [number, string] => [c.id, `${c.name} (${dinero(Number(c.balance), c.type)})`])]} />
            {mensaje}
            <Boton ocupado={ocupado}>Añadir tarjeta</Boton>
          </form>
        )}
      </Panel>
    </>
  );
}
