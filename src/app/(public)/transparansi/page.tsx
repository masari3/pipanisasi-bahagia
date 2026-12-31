"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatRupiah } from "@/lib/utils";

interface Kegiatan { id: string; namaKegiatan: string; slug: string; lokasi: string; status: string; targetDana: number | null; danaTerkumpul: number; }
const statusLabel: Record<string, string> = { PENGGALANGAN_DANA: "Penggalangan Dana", PELAKSANAAN: "Pelaksanaan", SELESAI: "Selesai", LAPORAN: "Laporan", PROPOSAL: "Proposal" };

export default function LaporanPage() {
  const [list, setList] = useState<Kegiatan[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch("/api/public/kegiatan?limit=50").then((r) => r.json()).then((j) => { if (j.success) setList(j.data); }).catch(console.error).finally(() => setLoading(false));
  }, []);
  const totalDana = list.reduce((s, k) => s + k.danaTerkumpul, 0);
  const selesai = list.filter((k) => k.status === "SELESAI" || k.status === "LAPORAN").length;
  return (
    <div>
      <div className="bg-gradient-to-br from-[#0d4b4f] to-[#1a7a80] py-16 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold sm:text-4xl">Laporan & Transparansi</h1>
          <p className="mt-3 max-w-2xl text-white/80">Setiap rupiah donasi tercatat per kegiatan. Pantau dana terkumpul, target, dan status pengerjaan secara terbuka.</p>
          <div className="mt-8 flex flex-wrap gap-8">
            <div><p className="text-2xl font-bold">{formatRupiah(totalDana)}</p><p className="text-sm text-white/70">Total dana terkumpul</p></div>
            <div><p className="text-2xl font-bold">{list.length}</p><p className="text-sm text-white/70">Kegiatan terpublikasi</p></div>
            <div><p className="text-2xl font-bold">{selesai}</p><p className="text-sm text-white/70">Kegiatan selesai</p></div>
          </div>
        </div>
      </div>
      <section className="bg-gray-50 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {loading ? <p className="flex items-center gap-2 py-10 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /> Memuat laporan…</p> : (
            <div className="grid gap-5 md:grid-cols-2">
              {list.map((k) => {
                const pct = k.targetDana ? Math.min(100, Math.round((k.danaTerkumpul / k.targetDana) * 100)) : 0;
                return (
                  <Link key={k.id} href={`/proyek/${k.slug}`} className="group">
                    <Card className="h-full transition hover:-translate-y-1 hover:shadow-xl">
                      <CardContent className="p-6">
                        <p className="text-xs font-bold tracking-wide text-[#0e7490] uppercase">{statusLabel[k.status] ?? k.status} · {k.lokasi}</p>
                        <h2 className="mt-2 text-lg font-semibold group-hover:text-primary">{k.namaKegiatan}</h2>
                        <div className="mt-5 flex justify-between text-sm"><span className="font-bold">{formatRupiah(k.danaTerkumpul)}</span><span className="text-muted-foreground">{pct}% dari {k.targetDana ? formatRupiah(k.targetDana) : "—"}</span></div>
                        <Progress value={pct} className="mt-2" />
                        <p className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">Lihat rincian <ArrowRight className="h-4 w-4" /></p>
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
