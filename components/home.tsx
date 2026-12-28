import Link from "next/link";
import { ArrowLeftRight, ChartColumn, ShoppingBasket, Target, Users, Wallet } from "lucide-react";
import PricingPlans from "./PricingPlans";

const FUNCIONES = [
  { icono: Wallet, titulo: "Todas tus cuentas juntas", texto: "Un total en dólares, con cada moneda convertida a la tasa que tú guardas.", tinte: "#002a8f" },
  { icono: ChartColumn, titulo: "Adónde va el dinero", texto: "Ingresos y gastos por día o semana, y las categorías que más pesan.", tinte: "#0072b1" },
  { icono: Target, titulo: "Presupuestos y metas", texto: "Pon un límite al mes y mira cuánto queda antes de pasarte.", tinte: "#c8102e" },
  { icono: ShoppingBasket, titulo: "La compra, apuntada", texto: "Una lista ligada a tu presupuesto: al comprar, el gasto se registra solo.", tinte: "#0072b1" },
  { icono: Users, titulo: "Cuentas en familia", texto: "Comparte una cuenta con quien vive contigo y ved los mismos números.", tinte: "#c8102e" },
  { icono: ArrowLeftRight, titulo: "Varias monedas", texto: "Convierte entre las monedas que uses sin salir del panel.", tinte: "#002a8f" },
];

export default function Init() {
  return (
    <main className="panel min-h-dvh">
      <div className="banda bg-(--tinte) text-white">
        <header className="mx-auto flex max-w-6xl items-center justify-between p-5">
          <span className="font-titulo text-2xl font-bold">FinanceHom</span>
          <Link href="/auth/login" className="rounded-xl bg-white/15 px-4 py-2.5 font-semibold hover:bg-white/25">Iniciar sesión</Link>
        </header>
        <section className="mx-auto max-w-6xl px-5 pt-12 pb-16 bajo:pt-4 bajo:pb-10 md:pt-24 md:pb-28">
          <h1 className="max-w-4xl font-titulo text-[clamp(2.25rem,12vw,3rem)] leading-[1.05] font-semibold bajo:text-4xl md:text-7xl">Las cuentas de tu hogar, en un solo sitio.</h1>
          <p className="mt-6 max-w-xl text-lg">Reúne cuentas, tarjetas y monedas, reparte el presupuesto del mes y comparte los números con tu familia.</p>
          <Link href="/auth/register" className="mt-8 inline-block rounded-xl bg-(--sol) px-6 py-3.5 font-semibold text-(--tinta) hover:brightness-105">Crear cuenta</Link>
        </section>
      </div>
      <section className="mx-auto grid max-w-6xl gap-x-10 gap-y-12 px-5 py-12 sm:grid-cols-2 sm:py-20 lg:grid-cols-3">
        {FUNCIONES.map(({ icono: Icono, titulo, texto, tinte }) => (
          <div key={titulo}>
            <span className="grid size-12 place-items-center rounded-2xl text-white" style={{ background: tinte }}><Icono size={22} /></span>
            <h2 className="mt-4 font-titulo text-xl font-semibold">{titulo}</h2>
            <p className="mt-1 text-(--tinta-2)">{texto}</p>
          </div>
        ))}
      </section>
      <PricingPlans />
      <footer className="p-8 text-center text-sm text-(--tinta-2)">FinanceHom, {new Date().getFullYear()}</footer>
    </main>
  );
}
