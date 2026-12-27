import type { StatusPembayaran, StatusPesanan } from "@/types/database";

export const ONGKOS_KIRIM = 8000;

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function getCategoryInfo(
  categories:
    | { nama_kategori: string; slug: string }
    | { nama_kategori: string; slug: string }[]
    | null
    | undefined
) {
  if (!categories) return null;
  return Array.isArray(categories) ? categories[0] ?? null : categories;
}

export function labelStatusPesanan(status: StatusPesanan): string {
  const map: Record<StatusPesanan, string> = {
    menunggu_verifikasi: "Menunggu Verifikasi",
    diproses: "Diproses",
    dikirim: "Dikirim",
    selesai: "Selesai",
    dibatalkan: "Dibatalkan",
  };
  return map[status] ?? status;
}

export function labelStatusPembayaran(status: StatusPembayaran): string {
  const map: Record<StatusPembayaran, string> = {
    belum_bayar: "Belum Bayar",
    menunggu_verifikasi: "Menunggu Verifikasi",
    lunas: "Lunas",
    cod_belum_bayar: "COD (Bayar di Tempat)",
  };
  return map[status] ?? status;
}