"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Calendar,
  Check,
  ClipboardList,
  Minus,
  Package,
  Pill,
  Plus,
  ShieldAlert,
  ShoppingCart,
  Stethoscope,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useCart } from "@/context/CartContext";
import { formatRupiah, getCategoryInfo } from "@/lib/format";
import type { Product } from "@/types/database";

function formatTanggalIndonesia(dateStr: string | null): string {
  if (!dateStr) return "-";
  const parts = dateStr.split("-").map(Number);
  if (parts.length !== 3) return dateStr;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function ProductDetailContent() {
  const params = useParams<{ id: string | string[] }>();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const { items, isLoaded, addItem } = useCart();

  const rawId = params?.id;
  const productId = Array.isArray(rawId) ? rawId[0] : rawId;

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

  const [qty, setQty] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    let active = true;

    if (!productId) {
      queueMicrotask(() => {
        if (active) {
          setNotFoundError(true);
          setLoading(false);
        }
      });
      return () => {
        active = false;
      };
    }

    (async () => {
      const { data, error } = await supabase
        .from("products")
        .select("*, categories(nama_kategori, slug)")
        .eq("id", productId)
        .eq("is_active", true)
        .maybeSingle();

      if (!active) return;

      if (error) {
        // Kode 22P02 muncul jika format ID di URL bukan UUID valid
        if (error.code === "22P02") {
          setNotFoundError(true);
        } else {
          setFetchError(error.message);
        }
      } else if (!data) {
        setNotFoundError(true);
      } else {
        setProduct(data as Product);
      }
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [productId, supabase]);

  if (loading) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-8">
        <div className="rounded-2xl border border-emerald-100 bg-white p-8 text-sm text-slate-500">
          Memuat detail produk dari Supabase...
        </div>
      </main>
    );
  }

  if (fetchError) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          Gagal memuat detail produk: {fetchError}
        </div>
        <Link
          href="/"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Katalog
        </Link>
      </main>
    );
  }

  if (notFoundError || !product) {
    return (
      <main className="mx-auto max-w-lg px-4 py-12">
        <div className="rounded-3xl border border-emerald-100 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
            <Pill className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">
            Produk Tidak Ditemukan
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Produk mungkin sudah dihapus, dinonaktifkan, atau alamat halaman tidak valid.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Katalog
          </Link>
        </div>
      </main>
    );
  }

  const category = getCategoryInfo(product.categories);
  const inCartQty = items.find((i) => i.product_id === product.id)?.qty ?? 0;
  const remainingStock = Math.max(0, product.stok - inCartQty);
  const isOutOfStock = product.stok <= 0;
  const safeQty = remainingStock > 0 ? Math.min(qty, remainingStock) : 1;
  const showImage = Boolean(product.foto_url) && !imageFailed;

  const pushQtyToCart = () => {
    for (let i = 0; i < safeQty; i += 1) {
      addItem({
        product_id: product.id,
        nama_obat: product.nama_obat,
        kemasan: product.kemasan,
        harga: product.harga,
        stok: product.stok,
        perlu_resep: product.perlu_resep,
      });
    }
  };

  const handleAddToCart = () => {
    if (remainingStock <= 0) return;
    pushQtyToCart();
    setQty(1);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1800);
  };

  const handleBuyNow = () => {
    if (remainingStock <= 0) return;
    pushQtyToCart();
    router.push("/keranjang");
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 sm:py-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Katalog
        </Link>
        {category?.nama_kategori && (
          <span className="text-xs text-slate-500">
            Katalog /{" "}
            <span className="font-semibold text-slate-700">
              {category.nama_kategori}
            </span>
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 rounded-3xl border border-emerald-100 bg-white p-5 shadow-sm sm:p-8 lg:grid-cols-2">
        {/* Area Foto Produk */}
        <div className="flex min-h-[260px] items-center justify-center overflow-hidden rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4 sm:min-h-[360px]">
          {showImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.foto_url!}
              alt={product.nama_obat}
              onError={() => setImageFailed(true)}
              className="max-h-[340px] w-full object-contain"
            />
          ) : (
            <div className="flex flex-col items-center gap-2 text-emerald-700">
              <Pill className="h-16 w-16" />
              <span className="text-xs font-medium text-emerald-800/70">
                Foto produk belum tersedia
              </span>
            </div>
          )}
        </div>

        {/* Informasi & Aksi Belanja */}
        <div className="flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {category?.nama_kategori && (
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  {category.nama_kategori}
                </span>
              )}
              {product.perlu_resep ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Wajib Resep Dokter
                </span>
              ) : (
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                  Tanpa Resep
                </span>
              )}
            </div>

            <div>
              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                {product.nama_obat}
              </h1>
              <p className="mt-2 text-2xl font-bold text-emerald-700">
                {formatRupiah(product.harga)}
              </p>
              <p className="mt-1 text-xs font-medium">
                {isOutOfStock ? (
                  <span className="text-red-600">Stok habis</span>
                ) : product.stok <= 10 ? (
                  <span className="text-amber-700">
                    Stok tersisa {product.stok} (menipis)
                  </span>
                ) : (
                  <span className="text-emerald-700">
                    Stok tersedia: {product.stok}
                  </span>
                )}
                {inCartQty > 0 && (
                  <span className="ml-2 text-slate-500">
                    ({inCartQty} sudah di keranjang)
                  </span>
                )}
              </p>
            </div>

            {product.perlu_resep && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  Produk ini termasuk <strong>obat keras</strong>. Anda wajib
                  mengunggah foto resep dokter pada halaman checkout sebelum
                  pesanan diproses apoteker.
                </p>
              </div>
            )}

            {/* Spesifikasi Produk */}
            <dl className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 text-sm sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <Package className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <div>
                  <dt className="text-[11px] font-semibold uppercase text-slate-500">
                    Kemasan
                  </dt>
                  <dd className="font-medium text-slate-800">
                    {product.kemasan}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Stethoscope className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <div>
                  <dt className="text-[11px] font-semibold uppercase text-slate-500">
                    Dosis
                  </dt>
                  <dd className="font-medium text-slate-800">
                    {product.dosis ?? "-"}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5 sm:col-span-2">
                <ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <div>
                  <dt className="text-[11px] font-semibold uppercase text-slate-500">
                    Aturan Pakai
                  </dt>
                  <dd className="font-medium text-slate-800">
                    {product.aturan_pakai ?? "Sesuai petunjuk pada kemasan atau dokter."}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5 sm:col-span-2">
                <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <div>
                  <dt className="text-[11px] font-semibold uppercase text-slate-500">
                    Tanggal Kedaluwarsa
                  </dt>
                  <dd className="font-medium text-slate-800">
                    {formatTanggalIndonesia(product.tanggal_kedaluwarsa)}
                  </dd>
                </div>
              </div>
            </dl>

            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Deskripsi Produk
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                {product.deskripsi ?? "Belum ada deskripsi tambahan untuk produk ini."}
              </p>
            </div>
          </div>

          {/* Kontrol Jumlah & Tombol Beli */}
          <div className="space-y-3 border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-700">
                Jumlah Beli
              </span>
              <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 p-1">
                <button
                  type="button"
                  disabled={!isLoaded || remainingStock === 0 || safeQty <= 1}
                  onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-slate-700 hover:bg-emerald-50 disabled:opacity-40"
                  aria-label="Kurangi jumlah"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-8 text-center text-sm font-bold text-slate-900">
                  {remainingStock > 0 ? safeQty : 0}
                </span>
                <button
                  type="button"
                  disabled={
                    !isLoaded ||
                    remainingStock === 0 ||
                    safeQty >= remainingStock
                  }
                  onClick={() =>
                    setQty((prev) => Math.min(remainingStock, prev + 1))
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-full text-slate-700 hover:bg-emerald-50 disabled:opacity-40"
                  aria-label="Tambah jumlah"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {!isOutOfStock && remainingStock === 0 && isLoaded && (
              <p className="text-xs text-amber-700">
                Seluruh stok produk ini sudah berada di keranjang Anda.
              </p>
            )}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                disabled={!isLoaded || isOutOfStock || remainingStock === 0}
                onClick={handleAddToCart}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                  addedFeedback
                    ? "bg-emerald-100 text-emerald-800"
                    : "border border-emerald-700 bg-white text-emerald-800 hover:bg-emerald-50 disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
                }`}
              >
                {addedFeedback ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Masuk Keranjang!</span>
                  </>
                ) : (
                  <>
                    <ShoppingCart className="h-4 w-4" />
                    <span>Tambah ke Keranjang</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={!isLoaded || isOutOfStock || remainingStock === 0}
                onClick={handleBuyNow}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:bg-slate-200 disabled:text-slate-500"
              >
                <span>Beli Sekarang</span>
              </button>
            </div>

            {inCartQty > 0 && (
              <Link
                href="/keranjang"
                className="block text-center text-xs font-semibold text-emerald-700 hover:underline"
              >
                Lihat {inCartQty} item ini di Keranjang →
              </Link>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

export default function ProductDetailPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-5xl px-4 py-8 text-sm text-slate-500">
          Memuat detail produk...
        </main>
      }
    >
      <ProductDetailContent />
    </Suspense>
  );
}