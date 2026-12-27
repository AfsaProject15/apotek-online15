"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  AlertTriangle,
  ImagePlus,
  Pencil,
  Pill,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatRupiah, getCategoryInfo } from "@/lib/format";
import type { Category, Product } from "@/types/database";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

function getExpiryStatus(dateStr: string | null) {
  if (!dateStr) return null;
  const parts = dateStr.split("-").map(Number);
  if (parts.length !== 3) return null;

  const expiry = new Date(parts[0], parts[1] - 1, parts[2]);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const diffDays = Math.ceil(
    (expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );
  const formatted = expiry.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  if (diffDays < 0) return { label: `Expired (${formatted})`, level: "expired" as const };
  if (diffDays <= 30) {
    return {
      label: `${formatted} (${diffDays} hari lagi)`,
      level: "soon" as const,
    };
  }
  return { label: formatted, level: "ok" as const };
}

export function AdminProducts() {
  const supabase = useMemo(() => createClient(), []);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // State form tambah/edit produk
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [namaObat, setNamaObat] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [dosis, setDosis] = useState("");
  const [kemasan, setKemasan] = useState("");
  const [harga, setHarga] = useState("");
  const [stok, setStok] = useState("");
  const [tanggalKedaluwarsa, setTanggalKedaluwarsa] = useState("");
  const [deskripsi, setDeskripsi] = useState("");
  const [aturanPakai, setAturanPakai] = useState("");
  const [perluResep, setPerluResep] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [existingFotoUrl, setExistingFotoUrl] = useState<string | null>(null);
  const [fotoFile, setFotoFile] = useState<File | null>(null);
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);

  const loadData = async () => {
    const [catRes, prodRes] = await Promise.all([
      supabase
        .from("categories")
        .select("*")
        .order("nama_kategori", { ascending: true }),
      supabase
        .from("products")
        .select("*, categories(nama_kategori, slug)")
        .order("nama_obat", { ascending: true }),
    ]);

    if (catRes.error || prodRes.error) {
      setError(
        catRes.error?.message ??
          prodRes.error?.message ??
          "Gagal memuat data produk."
      );
      setLoading(false);
      return;
    }

    const cats = (catRes.data as Category[]) ?? [];
    setCategories(cats);
    setProducts((prodRes.data as Product[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      const [catRes, prodRes] = await Promise.all([
        supabase
          .from("categories")
          .select("*")
          .order("nama_kategori", { ascending: true }),
        supabase
          .from("products")
          .select("*, categories(nama_kategori, slug)")
          .order("nama_obat", { ascending: true }),
      ]);

      if (!active) return;

      if (catRes.error || prodRes.error) {
        setError(
          catRes.error?.message ??
            prodRes.error?.message ??
            "Gagal memuat data produk."
        );
      } else {
        setCategories((catRes.data as Category[]) ?? []);
        setProducts((prodRes.data as Product[]) ?? []);
      }
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [supabase]);

  // Bersihkan preview blob saat berganti atau menutup komponen
  useEffect(() => {
    return () => {
      if (fotoPreview && fotoPreview.startsWith("blob:")) {
        URL.revokeObjectURL(fotoPreview);
      }
    };
  }, [fotoPreview]);

  const resetForm = () => {
    if (fotoPreview && fotoPreview.startsWith("blob:")) {
      URL.revokeObjectURL(fotoPreview);
    }
    setEditingId(null);
    setNamaObat("");
    setCategoryId(categories[0]?.id ?? "");
    setDosis("");
    setKemasan("");
    setHarga("");
    setStok("");
    setTanggalKedaluwarsa("");
    setDeskripsi("");
    setAturanPakai("");
    setPerluResep(false);
    setIsActive(true);
    setExistingFotoUrl(null);
    setFotoFile(null);
    setFotoPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const openCreateForm = () => {
    setError(null);
    setNotice(null);
    resetForm();
    setFormOpen(true);
  };

  const openEditForm = (product: Product) => {
    setError(null);
    setNotice(null);
    if (fotoPreview && fotoPreview.startsWith("blob:")) {
      URL.revokeObjectURL(fotoPreview);
    }
    setEditingId(product.id);
    setNamaObat(product.nama_obat);
    setCategoryId(product.category_id);
    setDosis(product.dosis ?? "");
    setKemasan(product.kemasan);
    setHarga(String(product.harga));
    setStok(String(product.stok));
    setTanggalKedaluwarsa(product.tanggal_kedaluwarsa ?? "");
    setDeskripsi(product.deskripsi ?? "");
    setAturanPakai(product.aturan_pakai ?? "");
    setPerluResep(product.perlu_resep);
    setIsActive(product.is_active);
    setExistingFotoUrl(product.foto_url);
    setFotoFile(null);
    setFotoPreview(product.foto_url);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setFormOpen(true);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("Format foto produk harus JPG, PNG, atau WEBP.");
      e.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("Ukuran foto produk maksimal 5 MB.");
      e.target.value = "";
      return;
    }

    if (fotoPreview && fotoPreview.startsWith("blob:")) {
      URL.revokeObjectURL(fotoPreview);
    }

    setFotoFile(file);
    setFotoPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const parsedHarga = Number(harga);
    const parsedStok = Number(stok);

    if (!categoryId) {
      setError("Pilih kategori obat terlebih dahulu.");
      return;
    }

    if (!Number.isFinite(parsedHarga) || parsedHarga < 0) {
      setError("Harga harus berupa angka 0 atau lebih.");
      return;
    }

    if (!Number.isFinite(parsedStok) || parsedStok < 0) {
      setError("Stok harus berupa angka 0 atau lebih.");
      return;
    }

    setSaving(true);

    try {
      let fotoUrl = existingFotoUrl;

      if (fotoFile) {
        const safeName = fotoFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const path = `produk/${Date.now()}-${safeName}`;
        const { error: uploadErr } = await supabase.storage
          .from("produk-images")
          .upload(path, fotoFile, {
            upsert: false,
            contentType: fotoFile.type,
          });

        if (uploadErr) {
          throw new Error(`Gagal mengunggah foto produk: ${uploadErr.message}`);
        }

        const { data: pubData } = supabase.storage
          .from("produk-images")
          .getPublicUrl(path);
        fotoUrl = pubData.publicUrl;
      }

      const payload = {
        category_id: categoryId,
        nama_obat: namaObat.trim(),
        deskripsi: deskripsi.trim() || null,
        dosis: dosis.trim() || null,
        kemasan: kemasan.trim(),
        aturan_pakai: aturanPakai.trim() || null,
        harga: Math.floor(parsedHarga),
        stok: Math.floor(parsedStok),
        tanggal_kedaluwarsa: tanggalKedaluwarsa || null,
        perlu_resep: perluResep,
        foto_url: fotoUrl,
        is_active: isActive,
      };

      if (editingId) {
        const { error: updateErr } = await supabase
          .from("products")
          .update(payload)
          .eq("id", editingId);
        if (updateErr) throw new Error(updateErr.message);
        setNotice(`Produk "${payload.nama_obat}" berhasil diperbarui.`);
      } else {
        const { error: insertErr } = await supabase
          .from("products")
          .insert(payload);
        if (insertErr) throw new Error(insertErr.message);
        setNotice(`Produk "${payload.nama_obat}" berhasil ditambahkan.`);
      }

      setFormOpen(false);
      resetForm();
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menyimpan data produk."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (product: Product) => {
    setError(null);
    setNotice(null);
    const { error: updateErr } = await supabase
      .from("products")
      .update({ is_active: !product.is_active })
      .eq("id", product.id);

    if (updateErr) {
      setError(`Gagal mengubah status produk: ${updateErr.message}`);
      return;
    }

    setProducts((prev) =>
      prev.map((p) =>
        p.id === product.id ? { ...p, is_active: !p.is_active } : p
      )
    );
    setNotice(
      `"${product.nama_obat}" sekarang ${
        !product.is_active ? "aktif" : "nonaktif"
      }.`
    );
  };

  const handleDelete = async (product: Product) => {
    const confirmed = window.confirm(
      `Hapus permanen "${product.nama_obat}"? Jika sudah pernah dipesan pelanggan, sebaiknya nonaktifkan saja.`
    );
    if (!confirmed) return;

    setError(null);
    setNotice(null);
    const { error: delErr } = await supabase
      .from("products")
      .delete()
      .eq("id", product.id);

    if (delErr) {
      if (delErr.code === "23503") {
        setError(
          `"${product.nama_obat}" tidak bisa dihapus karena sudah tercatat dalam riwayat transaksi. Gunakan tombol Nonaktifkan sebagai gantinya.`
        );
      } else {
        setError(`Gagal menghapus produk: ${delErr.message}`);
      }
      return;
    }

    setProducts((prev) => prev.filter((p) => p.id !== product.id));
    setNotice(`Produk "${product.nama_obat}" berhasil dihapus.`);
  };

  const stats = useMemo(() => {
    let lowStock = 0;
    let expiring = 0;
    let rxCount = 0;

    for (const p of products) {
      if (p.stok <= 10) lowStock += 1;
      if (p.perlu_resep) rxCount += 1;
      const exp = getExpiryStatus(p.tanggal_kedaluwarsa);
      if (exp && (exp.level === "expired" || exp.level === "soon")) {
        expiring += 1;
      }
    }

    return { total: products.length, lowStock, expiring, rxCount };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const kw = search.trim().toLowerCase();
    if (!kw) return products;
    return products.filter((p) => {
      const cat = getCategoryInfo(p.categories);
      return (
        p.nama_obat.toLowerCase().includes(kw) ||
        p.kemasan.toLowerCase().includes(kw) ||
        (cat?.nama_kategori ?? "").toLowerCase().includes(kw)
      );
    });
  }, [products, search]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-emerald-100 bg-white p-6 text-sm text-slate-500">
        Memuat data produk dari Supabase...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Kartu Statistik */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Total Produk</p>
          <p className="mt-1 text-2xl font-bold text-emerald-800">
            {stats.total}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-100 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Stok Menipis (≤ 10)</p>
          <p className="mt-1 text-2xl font-bold text-amber-700">
            {stats.lowStock}
          </p>
        </div>
        <div className="rounded-2xl border border-red-100 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Segera / Kedaluwarsa</p>
          <p className="mt-1 text-2xl font-bold text-red-700">
            {stats.expiring}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Obat Wajib Resep</p>
          <p className="mt-1 text-2xl font-bold text-slate-800">
            {stats.rxCount}
          </p>
        </div>
      </div>

      {/* Notifikasi */}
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

      {/* Toolbar Pencarian & Tambah */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari produk atau kategori..."
            className="w-full rounded-xl border border-emerald-100 bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadData()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:text-sm"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Muat Ulang</span>
          </button>
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 sm:text-sm"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Produk</span>
          </button>
        </div>
      </div>

      {/* Form Tambah / Edit Produk */}
      {formOpen && (
        <section className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              {editingId ? "Edit Produk Obat" : "Tambah Produk Obat Baru"}
            </h2>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                resetForm();
              }}
              className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              aria-label="Tutup form"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama Obat *
                </label>
                <input
                  type="text"
                  required
                  value={namaObat}
                  onChange={(e) => setNamaObat(e.target.value)}
                  placeholder="Contoh: Antangin JRG"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Kategori *
                </label>
                <select
                  required
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                >
                  <option value="">-- Pilih Kategori --</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.nama_kategori}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Kemasan *
                </label>
                <input
                  type="text"
                  required
                  value={kemasan}
                  onChange={(e) => setKemasan(e.target.value)}
                  placeholder="Contoh: Tablet · 10 tablet"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Dosis
                </label>
                <input
                  type="text"
                  value={dosis}
                  onChange={(e) => setDosis(e.target.value)}
                  placeholder="Contoh: 500 mg"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Harga (Rp) *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  step={100}
                  value={harga}
                  onChange={(e) => setHarga(e.target.value)}
                  placeholder="10000"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Stok *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={stok}
                  onChange={(e) => setStok(e.target.value)}
                  placeholder="50"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tanggal Kedaluwarsa
                </label>
                <input
                  type="date"
                  value={tanggalKedaluwarsa}
                  onChange={(e) => setTanggalKedaluwarsa(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Aturan Pakai
                </label>
                <input
                  type="text"
                  value={aturanPakai}
                  onChange={(e) => setAturanPakai(e.target.value)}
                  placeholder="Contoh: 3x sehari 1 tablet sesudah makan"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Deskripsi
              </label>
              <textarea
                rows={2}
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
                placeholder="Manfaat dan informasi singkat produk"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            {/* Unggah Foto Produk (Bucket Publik) */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <ImagePlus className="h-3.5 w-3.5 text-emerald-700" />
                  Foto Produk (opsional, maks. 5 MB)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="block w-full cursor-pointer rounded-xl border border-dashed border-emerald-300 bg-emerald-50/40 p-2.5 text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-700 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-white"
                />
                {fotoPreview && (
                  <div className="mt-2 flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={fotoPreview}
                      alt="Preview produk"
                      className="h-14 w-14 rounded-lg border border-slate-200 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (fotoPreview.startsWith("blob:")) {
                          URL.revokeObjectURL(fotoPreview);
                        }
                        setFotoPreview(null);
                        setFotoFile(null);
                        setExistingFotoUrl(null);
                        if (fileInputRef.current) fileInputRef.current.value = "";
                      }}
                      className="text-xs font-medium text-red-600 hover:underline"
                    >
                      Hapus foto
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-col justify-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={perluResep}
                    onChange={(e) => setPerluResep(e.target.checked)}
                    className="h-4 w-4 rounded accent-emerald-700"
                  />
                  <span>Obat keras (wajib unggah resep dokter)</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 rounded accent-emerald-700"
                  />
                  <span>Tampilkan di katalog pelanggan (Aktif)</span>
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  resetForm();
                }}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {saving
                  ? "Menyimpan..."
                  : editingId
                  ? "Simpan Perubahan"
                  : "Simpan Produk"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Tabel Produk */}
      <div className="overflow-x-auto rounded-2xl border border-emerald-100 bg-white shadow-sm">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-emerald-100 bg-emerald-50/60 text-xs uppercase text-emerald-900">
            <tr>
              <th className="px-4 py-3">Produk</th>
              <th className="px-4 py-3">Kategori</th>
              <th className="px-4 py-3">Harga</th>
              <th className="px-4 py-3">Stok</th>
              <th className="px-4 py-3">Kedaluwarsa</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredProducts.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-4 py-8 text-center text-sm text-slate-500"
                >
                  Tidak ada produk ditemukan.
                </td>
              </tr>
            ) : (
              filteredProducts.map((product) => {
                const cat = getCategoryInfo(product.categories);
                const expiry = getExpiryStatus(product.tanggal_kedaluwarsa);
                return (
                  <tr key={product.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {product.foto_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={product.foto_url}
                            alt={product.nama_obat}
                            className="h-10 w-10 rounded-lg border border-slate-100 object-cover"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                            <Pill className="h-5 w-5" />
                          </div>
                        )}
                        <div>
                          <p className="font-semibold text-slate-900">
                            {product.nama_obat}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                            <span>{product.kemasan}</span>
                            {product.perlu_resep && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                                <ShieldAlert className="h-3 w-3" />
                                Resep
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3 text-xs text-slate-600">
                      {cat?.nama_kategori ?? "-"}
                    </td>

                    <td className="px-4 py-3 font-semibold text-emerald-800">
                      {formatRupiah(product.harga)}
                    </td>

                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          product.stok === 0
                            ? "bg-red-50 text-red-700"
                            : product.stok <= 10
                            ? "bg-amber-50 text-amber-800"
                            : "bg-emerald-50 text-emerald-800"
                        }`}
                      >
                        {product.stok <= 10 && (
                          <AlertTriangle className="h-3 w-3" />
                        )}
                        {product.stok}
                      </span>
                    </td>

                    <td className="px-4 py-3 text-xs">
                      {expiry ? (
                        <span
                          className={
                            expiry.level === "expired"
                              ? "font-semibold text-red-700"
                              : expiry.level === "soon"
                              ? "font-semibold text-amber-700"
                              : "text-slate-600"
                          }
                        >
                          {expiry.label}
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(product)}
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                          product.is_active
                            ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                            : "bg-slate-200 text-slate-600 hover:bg-slate-300"
                        }`}
                      >
                        {product.is_active ? "Aktif" : "Nonaktif"}
                      </button>
                    </td>

                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditForm(product)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-emerald-50 hover:text-emerald-800"
                          title="Edit produk"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(product)}
                          className="rounded-lg border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"
                          title="Hapus produk"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}