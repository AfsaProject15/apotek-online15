"use client";

import { useState } from "react";
import { ClipboardList, Pill } from "lucide-react";
import { AdminProducts } from "@/components/AdminProducts";
import { AdminOrders } from "@/components/AdminOrders";

export default function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState<"produk" | "pesanan">("produk");

  return (
    <div className="space-y-5">
      <div className="inline-flex rounded-2xl border border-emerald-100 bg-white p-1 shadow-sm">
        <button
          type="button"
          onClick={() => setActiveTab("produk")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            activeTab === "produk"
              ? "bg-emerald-700 text-white"
              : "text-slate-700 hover:bg-emerald-50"
          }`}
        >
          <Pill className="h-4 w-4" />
          <span>Kelola Produk &amp; Stok</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("pesanan")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            activeTab === "pesanan"
              ? "bg-emerald-700 text-white"
              : "text-slate-700 hover:bg-emerald-50"
          }`}
        >
          <ClipboardList className="h-4 w-4" />
          <span>Kelola Pesanan &amp; Resep</span>
        </button>
      </div>

      {activeTab === "produk" ? <AdminProducts /> : <AdminOrders />}
    </div>
  );
}