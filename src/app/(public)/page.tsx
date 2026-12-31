"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Camera, Droplets, FileText, Heart, Loader2, MapPin, Users } from "lucide-react";
import { formatDate, formatRupiah } from "@/lib/utils";

interface Kegiatan {
  id: string; namaKegiatan: string; slug: string; lokasi: string;
  status: string; targetDana: number | null; danaTerkumpul: number;
  jumlahPenerimaManfaat: number | null; _count: { donasis: number };
}
interface Dokumentasi {
  id: string; judul: string; deskripsi: string | null; tanggal: string;
  kategori: string; kegiatan: { namaKegiatan: string; slug: string } | null;
}

const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[#e4572e] px-7 py-3.5 text-sm font-bold text-white transition hover:-translate-y-px hover:bg-[#c7431f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f2a65a] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07332f]";
const btnGhost =
  "inline-flex items-center justify-center gap-2 rounded-full border border-white/50 px-7 py-3.5 text-sm font-bold text-white transition hover:-translate-y-px hover:bg-white hover:text-[#07332f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#07332f]";

export default function PublicHomePage() {
  const [kegiatan, setKegiatan] = useState<Kegiatan[]>([]);
  const [dokumentasi, setDokumentasi] = useState<Dokumentasi[]>([]);
  const [totalKegiatan, setTotalKegiatan] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [kRes, dRes] = await Promise.all([
          fetch("/api/public/kegiatan?limit=6"),
          fetch("/api/public/dokumentasi?limit=4"),
        ]);
        const k = await kRes.json();
        const d = await dRes.json();
        if (!alive) return;
        if (k.success) { setKegiatan(k.data); setTotalKegiatan(k.pagination.total); }
        if (d.success) setDokumentasi(d.data);
      } catch (e) {
        console.error("Gagal memuat beranda:", e);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  const totalDana = kegiatan.reduce((s, k) => s + k.danaTerkumpul, 0);
  const totalPenerima = kegiatan.reduce((s, k) => s + (k.jumlahPenerimaManfaat || 0), 0);
  const totalDonasi = kegiatan.reduce((s, k) => s + (k._count?.donasis || 0), 0);
  const aktif = kegiatan.filter((k) => k.status === "AKTIF" || k.status === "PELAKSANAAN" || k.status === "PENGGALANGAN_DANA");
  const tampil = (aktif.length ? aktif : kegiatan).slice(0, 3);

  const stats = [
    { label: "Kegiatan pipanisasi & sumur", value: String(totalKegiatan) },
    { label: "Dana terkumpul terverifikasi", value: formatRupiah(totalDana) },
    { label: "Penerima manfaat", value: totalPenerima.toLocaleString("id-ID") },
    { label: "Donasi masuk", value: totalDonasi.toLocaleString("id-ID") },
  ];

  return (
    <div className="bg-[#f4f7f5] text-[#14201d]">
      {/* HERO */}
      <section className="bg-[#07332f] text-[#f4f7f5]">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
          <p className="mb-6 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-[#f2a65a]">
            <Droplets className="h-4 w-4" /> Pipanisasi Bahagia
          </p>
          <h1 className="max-w-3xl font-display text-4xl leading-[1.08] font-semibold sm:text-6xl">
            Air bersih, <em className="text-[#f2a65a]">mengalir sampai rumah.</em>
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/75">
            Mengalirkan air, mengalirkan pahala. Kami membangun pipanisasi dan sumur
            untuk masjid dan warga yang kesulitan air bersih — dan setiap rupiah
            donasi Anda tercatat, terverifikasi, dan terlaporkan.
          </p>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <Link href="/proyek" className={btnPrimary}><Heart className="h-4 w-4" /> Donasi Sekarang</Link>
            <Link href="/proyek" className={btnGhost}>Lihat Kegiatan <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <dl className="mt-16 grid grid-cols-2 gap-x-6 gap-y-8 border-t border-white/15 pt-10 lg:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label}>
                <dd className="font-display text-3xl font-semibold sm:text-4xl">{loading ? "—" : s.value}</dd>
                <dt className="mt-1 text-sm text-white/60">{s.label}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* KEGIATAN */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#0e7490]">Kegiatan</p>
            <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">Sedang berjalan, menunggu uluran Anda</h2>
          </div>
          <Link href="/proyek" className="inline-flex items-center gap-1 text-sm font-bold text-[#07332f] underline decoration-[#e4572e] decoration-2 underline-offset-4 hover:text-[#c7431f]">
            Semua kegiatan <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
        {loading ? (
          <p className="flex items-center gap-2 py-12 text-[#5b6b66]"><Loader2 className="h-5 w-5 animate-spin" /> Memuat kegiatan…</p>
        ) : tampil.length === 0 ? (
          <p className="py-12 text-[#5b6b66]">Belum ada kegiatan yang dipublikasikan.</p>
        ) : (
          <div className="grid gap-6 md:grid-cols-3">
            {tampil.map((k) => {
              const pct = k.targetDana ? Math.min(100, Math.round((k.danaTerkumpul / k.targetDana) * 100)) : 0;
              return (
                <Link key={k.id} href={`/proyek/${k.slug}`} className="group flex flex-col rounded-2xl border border-[#d8e2dd] bg-white p-6 transition hover:-translate-y-1 hover:border-[#07332f] hover:shadow-[0_16px_40px_-20px_rgba(7,51,47,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0e7490]">
                  <p className="flex items-center gap-1.5 text-sm text-[#5b6b66]"><MapPin className="h-4 w-4 text-[#e4572e]" /> {k.lokasi}</p>
                  <h3 className="mt-3 font-display text-xl leading-snug font-semibold group-hover:text-[#0e7490]">{k.namaKegiatan}</h3>
                  <div className="mt-auto pt-8">
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="font-bold text-[#07332f]">{formatRupiah(k.danaTerkumpul)}</span>
                      <span className="text-[#5b6b66]">{pct}% dari {k.targetDana ? formatRupiah(k.targetDana) : "target"}</span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#e4ece8]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Progress donasi ${k.namaKegiatan}`}>
                      <div className="h-full rounded-full bg-[#e4572e]" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="mt-3 flex items-center gap-1.5 text-sm text-[#5b6b66]"><Users className="h-4 w-4" /> {k.jumlahPenerimaManfaat?.toLocaleString("id-ID") ?? "—"} penerima manfaat</p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* CARA KERJA */}
      <section className="border-y border-[#d8e2dd] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#0e7490]">Cara kerja</p>
          <h2 className="mt-2 max-w-2xl font-display text-3xl font-semibold sm:text-4xl">Dari donasi Anda sampai air mengalir</h2>
          <ol className="mt-12 grid gap-10 md:grid-cols-3">
            {[
              ["01", "Survei & proposal", "Tim memetakan kebutuhan air, menyusun proposal dan RAB yang bisa Anda baca sebelum berdonasi."],
              ["02", "Pembangunan terdokumentasi", "Pengerjaan pipanisasi dan sumur didokumentasikan bertahap, dari pengeboran sampai serah terima."],
              ["03", "Laporan terbuka", "Dana masuk, pengeluaran, dan sisa saldo dilaporkan per kegiatan. Tidak ada angka yang disembunyikan."],
            ].map(([no, judul, isi]) => (
              <li key={no} className="border-t-2 border-[#07332f] pt-5">
                <span className="font-display text-lg font-semibold text-[#e4572e]">{no}</span>
                <h3 className="mt-2 text-lg font-bold">{judul}</h3>
                <p className="mt-2 leading-relaxed text-[#43534d]">{isi}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* DOKUMENTASI */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#0e7490]">Dokumentasi</p>
            <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">Bukti dari lapangan</h2>
          </div>
          <Link href="/galeri" className="inline-flex items-center gap-1 text-sm font-bold text-[#07332f] underline decoration-[#e4572e] decoration-2 underline-offset-4 hover:text-[#c7431f]">
            Galeri lengkap <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
        {dokumentasi.length === 0 ? (
          <p className="text-[#5b6b66]">Dokumentasi terbaru akan tampil di sini.</p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {dokumentasi.map((d) => (
              <article key={d.id} className="rounded-2xl border border-[#d8e2dd] bg-white p-5">
                <Camera className="h-5 w-5 text-[#0e7490]" />
                <h3 className="mt-3 font-bold leading-snug">{d.judul}</h3>
                {d.deskripsi && <p className="mt-1.5 text-sm leading-relaxed text-[#43534d]">{d.deskripsi}</p>}
                <p className="mt-4 text-xs font-semibold tracking-wide text-[#5b6b66] uppercase">
                  {d.kegiatan?.namaKegiatan} · {formatDate(d.tanggal)}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* TRANSPARANSI + FAQ */}
      <section className="border-t border-[#d8e2dd] bg-white">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-2 lg:px-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#0e7490]">Transparansi</p>
            <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">Amanah Anda, kami jaga datanya</h2>
            <p className="mt-4 leading-relaxed text-[#43534d]">
              Setiap donasi yang terverifikasi masuk ke laporan kegiatan. Pengeluaran
              dicatat per kategori dan bisa ditelusuri dari halaman detail kegiatan,
              lengkap dengan RAB dan dokumentasinya.
            </p>
            <Link href="/tentang" className="mt-6 inline-flex items-center gap-2 rounded-full border border-[#07332f] px-6 py-3 text-sm font-bold text-[#07332f] transition hover:bg-[#07332f] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0e7490]">
              <FileText className="h-4 w-4" /> Tentang & laporan kami
            </Link>
          </div>
          <div className="divide-y divide-[#d8e2dd] border-y border-[#d8e2dd]">
            {[
              ["Ke mana donasi saya disalurkan?", "Ke kegiatan yang Anda pilih. Progress, RAB, dokumentasi, dan laporan keuangan kegiatan tersebut bisa Anda pantau dari halaman detailnya."],
              ["Apakah donasi saya tercatat?", "Ya. Donasi yang terverifikasi tercatat atas nama Anda (atau anonim bila Anda memilih) dan masuk ke total dana terkumpul kegiatan."],
              ["Bisakah saya melihat laporan keuangannya?", "Bisa. Setiap kegiatan menampilkan ringkasan dana masuk, pengeluaran, dan sisa saldo yang diperbarui dari data transaksi terverifikasi."],
            ].map(([q, a]) => (
              <details key={q} className="group py-5">
                <summary className="cursor-pointer list-none font-bold marker:hidden hover:text-[#c7431f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0e7490]">{q}</summary>
                <p className="mt-2 leading-relaxed text-[#43534d]">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-[#07332f] text-[#f4f7f5]">
        <div className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-6 lg:px-8">
          <h2 className="font-display text-3xl font-semibold sm:text-5xl">Satu pipa hari ini, <em className="text-[#f2a65a]">pahala mengalir selamanya.</em></h2>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-white/75">
            Pilih kegiatan yang sedang berjalan dan jadilah bagian dari air bersih
            yang sampai ke rumah-rumah yang membutuhkan.
          </p>
          <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/proyek" className={btnPrimary}><Heart className="h-4 w-4" /> Donasi Sekarang</Link>
            <Link href="/tentang" className={btnGhost}>Pelajari Lebih Lanjut</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
