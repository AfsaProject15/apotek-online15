export type UserRole = "pelanggan" | "admin_apoteker";

export type MetodePembayaran = "COD" | "Transfer Bank";

export type StatusPembayaran =
  | "belum_bayar"
  | "menunggu_verifikasi"
  | "lunas"
  | "cod_belum_bayar";

export type StatusPesanan =
  | "menunggu_verifikasi"
  | "diproses"
  | "dikirim"
  | "selesai"
  | "dibatalkan";

export interface Profile {
  id: string;
  nama_lengkap: string;
  no_hp: string | null;
  alamat_utama: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  nama_kategori: string;
  slug: string;
  deskripsi: string | null;
  created_at: string;
}

export interface Product {
  id: string;
  category_id: string;
  nama_obat: string;
  deskripsi: string | null;
  dosis: string | null;
  kemasan: string;
  aturan_pakai: string | null;
  harga: number;
  stok: number;
  tanggal_kedaluwarsa: string | null;
  perlu_resep: boolean;
  foto_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  categories?: { nama_kategori: string; slug: string } | null;
}

export interface Order {
  id: string;
  nomor_pesanan: string;
  user_id: string;
  nama_penerima: string;
  no_hp_penerima: string | null;
  alamat_pengiriman: string;
  metode_pembayaran: MetodePembayaran;
  status_pembayaran: StatusPembayaran;
  status_pesanan: StatusPesanan;
  subtotal: number;
  ongkos_kirim: number;
  total_bayar: number;
  resep_path: string | null;
  catatan: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  nama_obat_snapshot: string;
  qty: number;
  harga_satuan: number;
}

export interface OrderLog {
  id: string;
  order_id: string;
  changed_by: string | null;
  status_lama: string | null;
  status_baru: string;
  catatan: string | null;
  created_at: string;
}