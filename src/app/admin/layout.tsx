"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, ShieldAlert, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function AdminLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [status, setStatus] = useState<"loading" | "allowed" | "denied">(
    "loading"
  );
  const [adminName, setAdminName] = useState("");

  useEffect(() => {
    let active = true;

    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login?next=/admin");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("nama_lengkap, role")
        .eq("id", user.id)
        .single();

      if (!active) return;

      if (profile?.role === "admin_apoteker") {
        setAdminName(profile.nama_lengkap ?? "Admin");
        setStatus("allowed");
      } else {
        setStatus("denied");
      }
    })();

    return () => {
      active = false;
    };
  }, [supabase, router]);

  if (status === "loading") {
    return (
      <main className="mx-auto max-w-6xl px-4 py-10 text-sm text-slate-500">
        Memverifikasi hak akses admin/apoteker...
      </main>
    );
  }

  if (status === "denied") {
    return (
      <main className="mx-auto max-w-lg px-4 py-12">
        <div className="rounded-3xl border border-red-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-700">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">Akses Ditolak</h1>
          <p className="mt-2 text-sm text-slate-600">
            Halaman ini khusus akun dengan role{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
              admin_apoteker
            </code>
            . Pastikan perintah SQL pengubahan role sudah dijalankan di Supabase.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Beranda
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-emerald-800 p-5 text-white shadow-sm sm:p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-200">
              Panel Pengelolaan · Cloud Supabase
            </p>
            <h1 className="text-xl font-bold sm:text-2xl">
              Dashboard Admin &amp; Apoteker
            </h1>
            <p className="text-xs text-emerald-100">
              Masuk sebagai: <strong>{adminName}</strong>
            </p>
          </div>
        </div>

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/25 sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          Lihat Toko
        </Link>
      </div>

      {children}
    </main>
  );
}