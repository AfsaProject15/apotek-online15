import type { Metadata } from "next";
import "./globals.css";
import { CartProvider } from "@/context/CartContext";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "ApotekSehat — Apotek Online",
  description:
    "Website e-commerce apotek online berbasis cloud untuk pemesanan obat, vitamin, dan alat kesehatan.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-[#f3fbf7] font-sans text-slate-900 antialiased">
        <CartProvider>
          <Navbar />
          {children}
        </CartProvider>
      </body>
    </html>
  );
}