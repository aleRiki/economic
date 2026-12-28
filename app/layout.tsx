import type { Metadata } from "next";
import { Bricolage_Grotesque, Hanken_Grotesk } from "next/font/google";
import "./globals.css";

const texto = Hanken_Grotesk({
  variable: "--fuente-texto",
  subsets: ["latin"],
});

const titulo = Bricolage_Grotesque({
  variable: "--fuente-titulo",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "FinanceHom",
  description: "Las cuentas de tu hogar, en un solo sitio",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body
        className={`${texto.variable} ${titulo.variable} font-sans antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
