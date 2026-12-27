"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  Pill,
  Plus,
  Search,
  ShieldAlert,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { formatRupiah, getCategoryInfo } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";

export interface CatalogCategory {
  id: string;
  nama_kategori: string;
  slug: string;
}

export interface CatalogProduct {
  id: string;
  nama_obat: string;
  deskripsi: string | null;
  dosis: string | null;
  kemasan: string;
  harga: number;
  stok: number;
  perlu_resep: boolean;
  foto_url: string | null;
  categories?:
    | { nama_kategori: string; slug: string }
    | { nama_kategori: string; slug: string }[]
    | null;
}

export function ProductCatalog() {
  const supabase = useMemo(() => createClient(), []);
  const { items, addItem } = useCart();

  const [categories, setCategories] = useState<CatalogCategory[]>([]);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const [search, setSearch] = useState("");
  const [selectedSlug, setSelectedSlug] = useState("semua");
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    (async () => {
      const [catRes, prodRes] = await Promise.all([
        supabase
          .from("categories")
          .select("id, nama_kategori, slug")
          .order("nama_kategori", { ascending: true }),
        supabase
          .from("products")
          .select(
            "id, nama_obat, deskripsi, dosis, kemasan, harga, stok, perlu_resep, foto_url, categories(nama_kategori, slug)"
          )
          .eq("is_active", true)
          .order("nama_obat", { ascending: true }),
      ]);

      if (!active) return;

      if (catRes.error || prodRes.error) {
        setFetchError(
          catRes.error?.message ??
            prodRes.error?.message ??
            "Gagal memuat katalog."
        );
      } else {
        setCategories(catRes.data ?? []);
        setProducts(prodRes.data ?? []);
      }
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [supabase]);

  const filteredProducts = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return products.filter((product) => {
      const cat = getCategoryInfo(product.categories);
      const matchCategory =
        selectedSlug === "semua" || cat?.slug === selectedSlug;

      const matchSearch =
        keyword === "" ||
        product.nama_obat.toLowerCase().includes(keyword) ||
        (product.deskripsi ?? "").toLowerCase().includes(keyword) ||
        (product.dosis ?? "").toLowerCase().includes(keyword) ||
        product.kemasan.toLowerCase().includes(keyword);

      return matchCategory && matchSearch;
    });
  }, [products, search, selectedSlug]);

  const handleAdd = (product: CatalogProduct) => {
    addItem({
      product_id: product.id,
      nama_obat: product.nama_obat,
      kemasan: product.kemasan,
      harga: product.harga,
      stok: product.stok,
      perlu_resep: product.perlu_resep,
    });
    setJustAddedId(product.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr));
    }, 1000);
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-emerald-100 bg-white p-6 text-sm text-slate-500">
        Memuat katalog produk dari Supabase...
      </div>
    );
  }

  if (fetchError) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        Gagal memuat katalog dari Supabase: {fetchError}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Kolom Pencarian */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama obat, gejala, atau dosis (misal: Paracetamol, 500 mg)..."
          className="w-full rounded-2xl border border-emerald-100 bg-white py-3 pl-11 pr-4 text-sm shadow-sm outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
        />
      </div>

      {/* Filter Kategori */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSelectedSlug("semua")}
          className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition sm:text-sm ${
            selectedSlug === "semua"
              ? "bg-emerald-700 text-white"
              : "border border-emerald-100 bg-white text-slate-700 hover:bg-emerald-50"
          }`}
        >
          Semua
        </button>

        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedSlug(cat.slug)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition sm:text-sm ${
              selectedSlug === cat.slug
                ? "bg-emerald-700 text-white"
                : "border border-emerald-100 bg-white text-slate-700 hover:bg-emerald-50"
            }`}
          >
            {cat.nama_kategori}
          </button>
        ))}
      </div>

      {/* Informasi jumlah hasil */}
      <div className="flex items-center justify-between text-xs text-slate-600 sm:text-sm">
        <span>
          Menampilkan <strong>{filteredProducts.length}</strong> produk
        </span>
        {(search.trim() !== "" || selectedSlug !== "semua") && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setSelectedSlug("semua");
            }}
            className="font-semibold text-emerald-700 hover:underline"
          >
            Reset filter
          </button>
        )}
      </div>

      {/* Daftar Produk */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-2xl border border-emerald-100 bg-white p-8 text-center text-sm text-slate-500">
          Tidak ada produk yang cocok dengan pencarian atau kategori yang dipilih.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {filteredProducts.map((product) => {
            const category = getCategoryInfo(product.categories);
            const inCartQty =
              items.find((i) => i.product_id === product.id)?.qty ?? 0;
            const isOutOfStock = product.stok <= 0;
            const isMaxed = inCartQty >= product.stok && product.stok > 0;
            const isJustAdded = justAddedId === product.id;
            const showImage =
              Boolean(product.foto_url) && !failedImages[product.id];

            return (
              <div
                key={product.id}
                className="flex flex-col justify-between rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm transition hover:shadow-md"
              >
                <div>
                  {/* Foto Produk (klik menuju halaman detail) */}
                  <Link
                    href={`/produk/${product.id}`}
                    className="mb-3 flex h-36 items-center justify-center overflow-hidden rounded-xl bg-emerald-50/70 transition hover:bg-emerald-50"
                  >
                    {showImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={product.foto_url!}
                        alt={product.nama_obat}
                        loading="lazy"
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [product.id]: true,
                          }))
                        }
                        className="h-full w-full object-contain p-2 transition duration-200 hover:scale-105"
                      />
                    ) : (
                      <Pill className="h-10 w-10 text-emerald-700" />
                    )}
                  </Link>

                  <div className="mb-2 flex flex-wrap items-center gap-1.5">
                    {category?.nama_kategori && (
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                        {category.nama_kategori}
                      </span>
                    )}
                    {product.perlu_resep && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-medium text-red-700">
                        <ShieldAlert className="h-3 w-3" />
                        Wajib Resep
                      </span>
                    )}
                  </div>

                  <Link
                    href={`/produk/${product.id}`}
                    className="group block"
                  >
                    <h3 className="text-base font-semibold text-slate-900 transition group-hover:text-emerald-700">
                      {product.nama_obat}
                    </h3>
                  </Link>
                  <p className="text-xs text-slate-500">{product.kemasan}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                    {product.deskripsi}
                  </p>

                  <Link
                    href={`/produk/${product.id}`}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    <span>Lihat detail</span>
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div>
                    <p className="text-base font-bold text-emerald-700">
                      {formatRupiah(product.harga)}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {isOutOfStock
                        ? "Stok habis"
                        : `Stok: ${product.stok}${
                            inCartQty > 0 ? ` (${inCartQty} di keranjang)` : ""
                          }`}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isOutOfStock || isMaxed}
                    onClick={() => handleAdd(product)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                      isJustAdded
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-emerald-700 text-white hover:bg-emerald-800 disabled:bg-slate-200 disabled:text-slate-500"
                    }`}
                  >
                    {isJustAdded ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Masuk</span>
                      </>
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5" />
                        <span>Tambah</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}