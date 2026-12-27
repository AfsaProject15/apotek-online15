"use client";

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Minus,
  Plus,
  ShieldAlert,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { ONGKOS_KIRIM, formatRupiah } from "@/lib/format";

export default function KeranjangPage() {
  const {
    items,
    isLoaded,
    subtotal,
    requiresPrescription,
    updateQty,
    removeItem,
  } = useCart();

  if (!isLoaded) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-8 text-sm text-slate-500">
        Memuat keranjang...
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-6 sm:py-8">
      <div className="mb-5 flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Katalog
        </Link>
        <h1 className="text-xl font-bold text-slate-900">Keranjang Belanja</h1>
      </div>

      {items.length === 0 ? (
        <div className="rounded-3xl border border-emerald-100 bg-white p-10 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
            <ShoppingCart className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900">
            Keranjang masih kosong
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Tambahkan obat, vitamin, atau alat kesehatan dari katalog terlebih dahulu.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            Lihat Katalog
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            {requiresPrescription && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800 sm:text-sm">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
                <p>
                  Keranjang mengandung <strong>obat keras</strong>. Pada halaman
                  checkout nanti, Anda wajib mengunggah foto resep dokter.
                </p>
              </div>
            )}

            {items.map((item) => (
              <div
                key={item.product_id}
                className="flex flex-col gap-3 rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-slate-900">
                      {item.nama_obat}
                    </h3>
                    {item.perlu_resep && (
                      <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700">
                        Wajib Resep
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">{item.kemasan}</p>
                  <p className="text-sm font-bold text-emerald-700">
                    {formatRupiah(item.harga)}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 p-1">
                    <button
                      type="button"
                      onClick={() => updateQty(item.product_id, item.qty - 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-full text-slate-700 hover:bg-emerald-50"
                      aria-label="Kurangi jumlah"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-6 text-center text-sm font-semibold">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      disabled={item.qty >= item.stok}
                      onClick={() => updateQty(item.product_id, item.qty + 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-full text-slate-700 hover:bg-emerald-50 disabled:opacity-40"
                      aria-label="Tambah jumlah"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="text-right">
                    <p className="text-sm font-bold text-slate-900">
                      {formatRupiah(item.harga * item.qty)}
                    </p>
                    <button
                      type="button"
                      onClick={() => removeItem(item.product_id)}
                      className="mt-1 inline-flex items-center gap-1 text-xs text-red-600 hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <aside className="h-fit rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">
              Ringkasan Belanja
            </h2>

            <div className="mt-4 space-y-2 border-b border-slate-100 pb-4 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatRupiah(subtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Ongkos Kirim</span>
                <span>{formatRupiah(ONGKOS_KIRIM)}</span>
              </div>
            </div>

            <div className="mt-4 flex justify-between text-base font-bold text-emerald-800">
              <span>Total Pembayaran</span>
              <span>{formatRupiah(subtotal + ONGKOS_KIRIM)}</span>
            </div>

            <Link
              href="/checkout"
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800"
            >
              <span>Lanjut ke Checkout</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </aside>
        </div>
      )}
    </main>
  );
}