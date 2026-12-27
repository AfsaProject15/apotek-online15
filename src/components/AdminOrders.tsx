"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  ExternalLink,
  FileText,
  History,
  RefreshCw,
  Search,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  formatRupiah,
  labelStatusPembayaran,
  labelStatusPesanan,
} from "@/lib/format";
import type {
  Order,
  OrderItem,
  OrderLog,
  StatusPembayaran,
  StatusPesanan,
} from "@/types/database";

interface OrderWithItems extends Order {
  order_items: OrderItem[];
}

const STATUS_PESANAN_OPTIONS: StatusPesanan[] = [
  "menunggu_verifikasi",
  "diproses",
  "dikirim",
  "selesai",
  "dibatalkan",
];

const STATUS_PEMBAYARAN_OPTIONS: StatusPembayaran[] = [
  "belum_bayar",
  "menunggu_verifikasi",
  "cod_belum_bayar",
  "lunas",
];

export function AdminOrders() {
  const supabase = useMemo(() => createClient(), []);

  const [orders, setOrders] = useState<OrderWithItems[]>([]);
  const [drafts, setDrafts] = useState<
    Record<string, { status_pesanan: StatusPesanan; status_pembayaran: StatusPembayaran }>
  >({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<"semua" | StatusPesanan>(
    "semua"
  );
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [openLogsId, setOpenLogsId] = useState<string | null>(null);
  const [logsByOrder, setLogsByOrder] = useState<Record<string, OrderLog[]>>({});
  const [loadingLogId, setLoadingLogId] = useState<string | null>(null);

  const buildDrafts = (rows: OrderWithItems[]) => {
    const map: Record<
      string,
      { status_pesanan: StatusPesanan; status_pembayaran: StatusPembayaran }
    > = {};
    for (const o of rows) {
      map[o.id] = {
        status_pesanan: o.status_pesanan,
        status_pembayaran: o.status_pembayaran,
      };
    }
    return map;
  };

  const fetchOrders = async () => {
    setError(null);
    const { data, error: fetchErr } = await supabase
      .from("orders")
      .select("*, order_items(*)")
      .order("created_at", { ascending: false });

    if (fetchErr) {
      setError(`Gagal memuat pesanan: ${fetchErr.message}`);
      setLoading(false);
      return;
    }

    const rows = (data as OrderWithItems[]) ?? [];
    setOrders(rows);
    setDrafts(buildDrafts(rows));
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error: fetchErr } = await supabase
        .from("orders")
        .select("*, order_items(*)")
        .order("created_at", { ascending: false });

      if (!active) return;

      if (fetchErr) {
        setError(`Gagal memuat pesanan: ${fetchErr.message}`);
      } else {
        const rows = (data as OrderWithItems[]) ?? [];
        setOrders(rows);
        setDrafts(buildDrafts(rows));
      }
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [supabase]);

  const fetchLogs = async (orderId: string) => {
    setLoadingLogId(orderId);
    const { data, error: logErr } = await supabase
      .from("order_logs")
      .select("id, order_id, changed_by, status_lama, status_baru, catatan, created_at")
      .eq("order_id", orderId)
      .order("created_at", { ascending: false });
    setLoadingLogId(null);

    if (logErr) {
      setError(`Gagal memuat riwayat status: ${logErr.message}`);
      return;
    }

    setLogsByOrder((prev) => ({
      ...prev,
      [orderId]: (data as OrderLog[]) ?? [],
    }));
  };

  const toggleLogs = async (orderId: string) => {
    if (openLogsId === orderId) {
      setOpenLogsId(null);
      return;
    }
    setOpenLogsId(orderId);
    await fetchLogs(orderId);
  };

  const handleOpenPrescription = async (orderId: string, resepPath: string) => {
    setError(null);
    setOpeningId(orderId);
    const { data, error: signErr } = await supabase.storage
      .from("resep-obat")
      .createSignedUrl(resepPath, 300);
    setOpeningId(null);

    if (signErr || !data?.signedUrl) {
      setError(
        `Gagal membuka foto resep: ${signErr?.message ?? "URL tidak tersedia"}`
      );
      return;
    }

    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  };

  const handleSaveStatus = async (order: OrderWithItems) => {
    const draft = drafts[order.id];
    if (!draft) return;

    setError(null);
    setNotice(null);
    setSavingId(order.id);

    const { error: updateErr } = await supabase
      .from("orders")
      .update({
        status_pesanan: draft.status_pesanan,
        status_pembayaran: draft.status_pembayaran,
      })
      .eq("id", order.id);

    setSavingId(null);

    if (updateErr) {
      setError(`Gagal memperbarui pesanan ${order.nomor_pesanan}: ${updateErr.message}`);
      return;
    }

    setOrders((prev) =>
      prev.map((o) =>
        o.id === order.id
          ? {
              ...o,
              status_pesanan: draft.status_pesanan,
              status_pembayaran: draft.status_pembayaran,
            }
          : o
      )
    );
    setNotice(`Status pesanan ${order.nomor_pesanan} berhasil diperbarui.`);

    if (openLogsId === order.id) {
      await fetchLogs(order.id);
    }
  };

  const stats = useMemo(() => {
    let pending = 0;
    let withRx = 0;
    let omzet = 0;

    for (const o of orders) {
      if (o.status_pesanan === "menunggu_verifikasi") pending += 1;
      if (o.resep_path) withRx += 1;
      if (o.status_pesanan !== "dibatalkan") omzet += o.total_bayar;
    }

    return { total: orders.length, pending, withRx, omzet };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return orders.filter((o) => {
      const matchStatus =
        filterStatus === "semua" || o.status_pesanan === filterStatus;
      const matchKw =
        kw === "" ||
        o.nomor_pesanan.toLowerCase().includes(kw) ||
        o.nama_penerima.toLowerCase().includes(kw) ||
        (o.no_hp_penerima ?? "").toLowerCase().includes(kw);
      return matchStatus && matchKw;
    });
  }, [orders, filterStatus, search]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-emerald-100 bg-white p-6 text-sm text-slate-500">
        Memuat daftar transaksi dari Supabase...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Statistik Transaksi */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Total Pesanan</p>
          <p className="mt-1 text-2xl font-bold text-emerald-800">
            {stats.total}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-100 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Menunggu Verifikasi</p>
          <p className="mt-1 text-2xl font-bold text-amber-700">
            {stats.pending}
          </p>
        </div>
        <div className="rounded-2xl border border-red-100 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Dengan Resep Dokter</p>
          <p className="mt-1 text-2xl font-bold text-red-700">{stats.withRx}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Total Omzet (Aktif)</p>
          <p className="mt-1 text-lg font-bold text-emerald-800 sm:text-xl">
            {formatRupiah(stats.omzet)}
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      {/* Filter & Pencarian */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nomor pesanan, nama penerima, atau HP..."
            className="w-full rounded-xl border border-emerald-100 bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
          />
        </div>

        <select
          value={filterStatus}
          onChange={(e) =>
            setFilterStatus(e.target.value as "semua" | StatusPesanan)
          }
          className="rounded-xl border border-emerald-100 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
        >
          <option value="semua">Semua Status</option>
          {STATUS_PESANAN_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {labelStatusPesanan(st)}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => fetchOrders()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:text-sm"
        >
          <RefreshCw className="h-4 w-4" />
          <span>Muat Ulang</span>
        </button>
      </div>

      <p className="text-xs text-slate-500">
        Catatan: jika sebuah pesanan diubah ke status <strong>Dibatalkan</strong>,
        stok produk perlu dikembalikan manual lewat tab <strong>Kelola Produk</strong>.
      </p>

      {/* Daftar Pesanan */}
      {filteredOrders.length === 0 ? (
        <div className="rounded-2xl border border-emerald-100 bg-white p-8 text-center text-sm text-slate-500">
          Tidak ada pesanan yang cocok dengan filter saat ini.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const draft = drafts[order.id] ?? {
              status_pesanan: order.status_pesanan,
              status_pembayaran: order.status_pembayaran,
            };
            const isChanged =
              draft.status_pesanan !== order.status_pesanan ||
              draft.status_pembayaran !== order.status_pembayaran;
            const logs = logsByOrder[order.id] ?? [];

            return (
              <div
                key={order.id}
                className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <p className="text-base font-bold text-emerald-800">
                      {order.nomor_pesanan}
                    </p>
                    <p className="text-xs text-slate-500">
                      {new Date(order.created_at).toLocaleString("id-ID", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}{" "}
                      · <strong>{order.nama_penerima}</strong>{" "}
                      {order.no_hp_penerima ? `(${order.no_hp_penerima})` : ""}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Alamat: {order.alamat_pengiriman}
                    </p>
                    {order.catatan && (
                      <p className="mt-0.5 text-xs italic text-slate-500">
                        Catatan: {order.catatan}
                      </p>
                    )}
                  </div>

                  <div className="text-right">
                    <p className="text-lg font-bold text-emerald-800">
                      {formatRupiah(order.total_bayar)}
                    </p>
                    <p className="text-xs text-slate-500">
                      {order.metode_pembayaran} (ongkir{" "}
                      {formatRupiah(order.ongkos_kirim)})
                    </p>
                  </div>
                </div>

                {/* Item Obat */}
                <ul className="mt-3 space-y-1 border-b border-slate-100 pb-3 text-sm text-slate-700">
                  {(order.order_items ?? []).map((item) => (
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

                {/* Kontrol Verifikasi */}
                <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
                  <div className="flex flex-wrap items-end gap-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">
                        Status Pesanan
                      </label>
                      <select
                        value={draft.status_pesanan}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [order.id]: {
                              ...draft,
                              status_pesanan: e.target.value as StatusPesanan,
                            },
                          }))
                        }
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                      >
                        {STATUS_PESANAN_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {labelStatusPesanan(st)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">
                        Status Pembayaran
                      </label>
                      <select
                        value={draft.status_pembayaran}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [order.id]: {
                              ...draft,
                              status_pembayaran: e.target
                                .value as StatusPembayaran,
                            },
                          }))
                        }
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                      >
                        {STATUS_PEMBAYARAN_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {labelStatusPembayaran(st)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      disabled={!isChanged || savingId === order.id}
                      onClick={() => handleSaveStatus(order)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:bg-slate-200 disabled:text-slate-500"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>
                        {savingId === order.id ? "Menyimpan..." : "Simpan Status"}
                      </span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {order.resep_path && (
                      <button
                        type="button"
                        disabled={openingId === order.id}
                        onClick={() =>
                          handleOpenPrescription(order.id, order.resep_path!)
                        }
                        className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>
                          {openingId === order.id
                            ? "Membuka..."
                            : "Verifikasi Resep"}
                        </span>
                        <ExternalLink className="h-3 w-3" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => toggleLogs(order.id)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <History className="h-3.5 w-3.5" />
                      <span>
                        {openLogsId === order.id ? "Tutup Log" : "Riwayat Log"}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Log Audit Perubahan Status (dari trigger PostgreSQL) */}
                {openLogsId === order.id && (
                  <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                    <p className="mb-2 font-semibold text-slate-700">
                      Audit Log Perubahan Status (Supabase Trigger)
                    </p>
                    {loadingLogId === order.id ? (
                      <p className="text-slate-500">Memuat log...</p>
                    ) : logs.length === 0 ? (
                      <p className="text-slate-500">Belum ada catatan log.</p>
                    ) : (
                      <ul className="space-y-1.5">
                        {logs.map((log) => (
                          <li
                            key={log.id}
                            className="flex flex-wrap items-center justify-between gap-2 text-slate-600"
                          >
                            <span>
                              {log.status_lama
                                ? `${log.status_lama} → `
                                : "Dibuat → "}
                              <strong className="text-emerald-800">
                                {log.status_baru}
                              </strong>
                              {log.catatan ? ` (${log.catatan})` : ""}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {new Date(log.created_at).toLocaleString("id-ID", {
                                dateStyle: "short",
                                timeStyle: "short",
                              })}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}