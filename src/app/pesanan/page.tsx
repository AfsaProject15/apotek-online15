"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileText,
  Package,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  formatRupiah,
  labelStatusPembayaran,
  labelStatusPesanan,
} from "@/lib/format";
import type { Order, OrderItem } from "@/types/database";

interface OrderWithItems extends Order {
  order_items: OrderItem[];
}

function PesananContent() {
  const searchParams = useSearchParams();
  const berhasilNomor = searchParams.get("berhasil");
  const supabase = useMemo(() => createClient(), []);

  const [orders, setOrders] = useState<OrderWithItems[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error: fetchError } = await supabase
        .from("orders")
        .select("*, order_items(*)")
        .order("created_at", { ascending: false });

      if (!active) return;

      if (fetchError) {
        setError(fetchError.message);
      } else {
        setOrders((data as OrderWithItems[]) ?? []);
      }
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [supabase]);

  const handleOpenPrescription = async (orderId: string, resepPath: string) => {
    setOpeningId(orderId);
    const { data, error: signError } = await supabase.storage
      .from("resep-obat")
      .createSignedUrl(resepPath, 300); // kedaluwarsa dalam 5 menit (300 detik)
    setOpeningId(null);

    if (signError || !data?.signedUrl) {
      setError(`Gagal membuka resep: ${signError?.message ?? "URL tidak tersedia"}`);
      return;
    }

    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-6 sm:py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Riwayat Pesanan</h1>
        <Link
          href="/"
          className="rounded-full border border-emerald-200 bg-white px-4 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 sm:text-sm"
        >
          Belanja Lagi
        </Link>
      </div>

      {berhasilNomor && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" />
          <div className="text-sm">
            <p className="font-bold">Pesanan Berhasil Dibuat!</p>
            <p className="mt-0.5">
              Nomor pesanan Anda: <strong>{berhasilNomor}</strong>. Pesanan
              sedang menunggu verifikasi admin/apoteker.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-emerald-100 bg-white p-6 text-sm text-slate-500">
          Memuat daftar pesanan...
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-3xl border border-emerald-100 bg-white p-10 text-center shadow-sm">
          <Package className="mx-auto mb-3 h-10 w-10 text-emerald-700" />
          <p className="text-sm text-slate-600">
            Anda belum memiliki pesanan saat ini.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div
              key={order.id}
              className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <p className="text-sm font-bold text-emerald-800">
                    {order.nomor_pesanan}
                  </p>
                  <p className="text-xs text-slate-500">
                    {new Date(order.created_at).toLocaleString("id-ID", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                    {labelStatusPesanan(order.status_pesanan)}
                  </span>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                    {labelStatusPembayaran(order.status_pembayaran)}
                  </span>
                </div>
              </div>

              <ul className="mt-3 space-y-1.5 text-sm text-slate-700">
                {order.order_items.map((item) => (
                  <li key={item.id} className="flex justify-between gap-2">
                    <span>
                      {item.nama_obat_snapshot}{" "}
                      <span className="text-slate-400">× {item.qty}</span>
                    </span>
                    <span className="font-medium">
                      {formatRupiah(item.harga_satuan * item.qty)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                <div className="text-xs text-slate-500">
                  <p>
                    Metode: <strong className="text-slate-700">{order.metode_pembayaran}</strong>
                  </p>
                  <p className="mt-0.5 max-w-md truncate">
                    Kirim ke: {order.alamat_pengiriman}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  {order.resep_path && (
                    <button
                      type="button"
                      disabled={openingId === order.id}
                      onClick={() =>
                        handleOpenPrescription(order.id, order.resep_path!)
                      }
                      className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>
                        {openingId === order.id ? "Membuka..." : "Lihat Resep"}
                      </span>
                      <ExternalLink className="h-3 w-3" />
                    </button>
                  )}

                  <p className="text-base font-bold text-emerald-800">
                    {formatRupiah(order.total_bayar)}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}

export default function PesananPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-4xl px-4 py-8 text-sm text-slate-500">
          Memuat riwayat pesanan...
        </main>
      }
    >
      <PesananContent />
    </Suspense>
  );
}