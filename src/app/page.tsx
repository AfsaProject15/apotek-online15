import { ProductCatalog } from "@/components/ProductCatalog";

export default function HomePage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      <div className="mb-6 rounded-3xl bg-emerald-700 p-6 text-white shadow-sm sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-wide text-emerald-200">
          Apotek Online · Berbasis Cloud
        </p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
          Belanja Obat Lebih Mudah, Langsung Diantar
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-emerald-100">
          Pilih obat bebas, vitamin, alat kesehatan, maupun obat keras dengan
          unggah resep dokter secara aman dan terenkripsi.
        </p>
      </div>

      <ProductCatalog />
    </main>
  );
}