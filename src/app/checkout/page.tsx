"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  ArrowLeft,
  Banknote,
  CreditCard,
  FileUp,
  MapPin,
  ShieldAlert,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useCart } from "@/context/CartContext";
import { ONGKOS_KIRIM, formatRupiah } from "@/lib/format";
import type { MetodePembayaran } from "@/types/database";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB sesuai bucket Supabase
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function CheckoutPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const { items, isLoaded, subtotal, requiresPrescription, clearCart } =
    useCart();

  const [namaPenerima, setNamaPenerima] = useState("");
  const [noHpPenerima, setNoHpPenerima] = useState("");
  const [alamat, setAlamat] = useState("");
  const [catatan, setCatatan] = useState("");
  const [metodePembayaran, setMetodePembayaran] =
    useState<MetodePembayaran>("COD");

  const [resepFile, setResepFile] = useState<File | null>(null);
  const [resepPreview, setResepPreview] = useState<string | null>(null);
  const uploadedPathRef = useRef<string | null>(null);

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Isi otomatis nama, nomor HP, dan alamat dari tabel profiles
  useEffect(() => {
    let active = true;
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login?next=/checkout");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("nama_lengkap, no_hp, alamat_utama")
        .eq("id", user.id)
        .single();

      if (active && profile) {
        setNamaPenerima(profile.nama_lengkap ?? "");
        setNoHpPenerima(profile.no_hp ?? "");
        setAlamat(profile.alamat_utama ?? "");
      }
      if (active) setLoadingProfile(false);
    })();

    return () => {
      active = false;
    };
  }, [supabase, router]);

  // Bersihkan URL preview sementara agar memori browser hemat
  useEffect(() => {
    return () => {
      if (resepPreview) {
        URL.revokeObjectURL(resepPreview);
      }
    };
  }, [resepPreview]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("Format foto resep harus JPG, PNG, atau WEBP.");
      e.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("Ukuran file resep maksimal 5 MB.");
      e.target.value = "";
      return;
    }

    if (resepPreview) {
      URL.revokeObjectURL(resepPreview);
    }

    uploadedPathRef.current = null;
    setResepFile(file);
    setResepPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (items.length === 0) {
      setError("Keranjang belanja masih kosong.");
      return;
    }

    if (requiresPrescription && !resepFile && !uploadedPathRef.current) {
      setError("Pesanan mengandung obat keras. Wajib mengunggah foto resep dokter.");
      return;
    }

    setSubmitting(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login?next=/checkout");
        return;
      }

      // 1. Upload foto resep ke bucket privat (jika dipilih & belum terunggah)
      let resepPath = uploadedPathRef.current;
      if (resepFile && !resepPath) {
        const safeName = resepFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const path = `${user.id}/${Date.now()}-${safeName}`;

        const { error: uploadError } = await supabase.storage
          .from("resep-obat")
          .upload(path, resepFile, {
            upsert: false,
            contentType: resepFile.type,
          });

        if (uploadError) {
          throw new Error(`Gagal mengunggah resep: ${uploadError.message}`);
        }

        resepPath = path;
        uploadedPathRef.current = path;
      }

      // 2. Buat pesanan lewat RPC atomik di PostgreSQL Supabase
      const payloadItems = items.map((item) => ({
        product_id: item.product_id,
        qty: item.qty,
      }));

      const { data: order, error: rpcError } = await supabase.rpc(
        "create_order",
        {
          p_nama_penerima: namaPenerima.trim(),
          p_no_hp_penerima: noHpPenerima.trim(),
          p_alamat_pengiriman: alamat.trim(),
          p_metode_pembayaran: metodePembayaran,
          p_resep_path: resepPath,
          p_catatan: catatan.trim() || null,
          p_items: payloadItems,
        }
      );

      if (rpcError) {
        throw new Error(rpcError.message);
      }

      const nomorPesanan = order?.nomor_pesanan ?? "";
      setIsRedirecting(true);
      clearCart();
      router.push(
        nomorPesanan
          ? `/pesanan?berhasil=${encodeURIComponent(nomorPesanan)}`
          : "/pesanan"
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Terjadi kesalahan saat memproses pesanan."
      );
      setSubmitting(false);
    }
  };

  if (!isLoaded || loadingProfile || isRedirecting) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-8 text-sm text-slate-500">
        {isRedirecting ? "Pesanan dibuat! Mengarahkan..." : "Memuat halaman checkout..."}
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-8">
        <div className="rounded-3xl border border-emerald-100 bg-white p-8 text-center shadow-sm">
          <p className="text-sm text-slate-600">
            Keranjang kamu kosong. Tambahkan obat terlebih dahulu sebelum checkout.
          </p>
          <Link
            href="/"
            className="mt-4 inline-block rounded-full bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            Kembali ke Katalog
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-6 sm:py-8">
      <div className="mb-5 flex items-center justify-between">
        <Link
          href="/keranjang"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Keranjang
        </Link>
        <h1 className="text-xl font-bold text-slate-900">Checkout</h1>
      </div>

      {error && (
        <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-6 lg:grid-cols-3"
      >
        <div className="space-y-5 lg:col-span-2">
          {/* Alamat Pengiriman */}
          <section className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
            <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900">
              <MapPin className="h-4 w-4 text-emerald-700" />
              Alamat Pengiriman
            </h2>

            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nama Penerima
                  </label>
                  <input
                    type="text"
                    required
                    value={namaPenerima}
                    onChange={(e) => setNamaPenerima(e.target.value)}
                    placeholder="Nama lengkap penerima"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nomor HP / WhatsApp
                  </label>
                  <input
                    type="tel"
                    required
                    value={noHpPenerima}
                    onChange={(e) => setNoHpPenerima(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Alamat Lengkap
                </label>
                <textarea
                  required
                  rows={3}
                  value={alamat}
                  onChange={(e) => setAlamat(e.target.value)}
                  placeholder="Nama jalan, nomor rumah, RT/RW, kelurahan, kecamatan, kota"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Catatan Pesanan (Opsional)
                </label>
                <input
                  type="text"
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Contoh: patokan rumah atau waktu pengantaran"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                />
              </div>
            </div>
          </section>

          {/* Unggah Foto Resep Privat */}
          <section className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <FileUp className="h-4 w-4 text-emerald-700" />
                Unggah Foto Resep Dokter
              </h2>
              {requiresPrescription ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Wajib
                </span>
              ) : (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                  Opsional
                </span>
              )}
            </div>

            <p className="mb-3 text-xs text-slate-500">
              File disimpan di penyimpanan <strong>privat Supabase Storage</strong>{" "}
              (hanya dapat dilihat oleh Anda dan admin/apoteker). Format JPG, PNG,
              atau WEBP (maks. 5 MB).
            </p>

            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="block w-full cursor-pointer rounded-xl border border-dashed border-emerald-300 bg-emerald-50/50 p-3 text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-700 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-emerald-800"
            />

            {resepPreview && resepFile && (
              <div className="mt-3 flex items-center gap-3 rounded-xl border border-emerald-100 bg-emerald-50/40 p-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={resepPreview}
                  alt="Preview resep dokter"
                  className="h-16 w-16 rounded-lg object-cover"
                />
                <div className="min-w-0 flex-1 text-xs">
                  <p className="truncate font-semibold text-slate-800">
                    {resepFile.name}
                  </p>
                  <p className="text-slate-500">
                    {(resepFile.size / 1024).toFixed(0)} KB
                  </p>
                </div>
              </div>
            )}
          </section>

          {/* Metode Pembayaran */}
          <section className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-base font-bold text-slate-900">
              Metode Pembayaran
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setMetodePembayaran("COD")}
                className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                  metodePembayaran === "COD"
                    ? "border-emerald-600 bg-emerald-50"
                    : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <Banknote className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">COD</p>
                  <p className="text-xs text-slate-500">
                    Bayar saat pesanan tiba di alamat Anda.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setMetodePembayaran("Transfer Bank")}
                className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                  metodePembayaran === "Transfer Bank"
                    ? "border-emerald-600 bg-emerald-50"
                    : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <CreditCard className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Transfer Bank
                  </p>
                  <p className="text-xs text-slate-500">
                    Simulasi transfer (diverifikasi oleh admin).
                  </p>
                </div>
              </button>
            </div>

            {metodePembayaran === "Transfer Bank" && (
              <div className="mt-3 rounded-xl border border-emerald-100 bg-emerald-50/70 p-3 text-xs text-emerald-900">
                <p className="font-semibold">
                  Simulasi Rekening Tujuan: Bank BCA — 1234567890 a.n. ApotekSehat
                </p>
                <p className="mt-0.5 text-emerald-700">
                  Pembayaran bersifat simulasi untuk kebutuhan proyek kuliah.
                </p>
              </div>
            )}
          </section>
        </div>

        {/* Ringkasan Belanja */}
        <aside className="h-fit rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">
            Ringkasan Pesanan ({items.length} produk)
          </h2>

          <ul className="mt-3 space-y-2 border-b border-slate-100 pb-4 text-xs">
            {items.map((item) => (
              <li
                key={item.product_id}
                className="flex items-start justify-between gap-2 text-slate-700"
              >
                <span>
                  {item.nama_obat} <span className="text-slate-400">× {item.qty}</span>
                </span>
                <span className="shrink-0 font-semibold">
                  {formatRupiah(item.harga * item.qty)}
                </span>
              </li>
            ))}
          </ul>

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
            <span>Total Bayar</span>
            <span>{formatRupiah(subtotal + ONGKOS_KIRIM)}</span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-5 w-full rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
          >
            {submitting ? "Memproses Pesanan..." : "Pesan Sekarang"}
          </button>
        </aside>
      </form>
    </main>
  );
}