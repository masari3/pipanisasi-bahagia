"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart, Loader2, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatRupiah } from "@/lib/utils";

interface Kegiatan { id: string; namaKegiatan: string; slug: string; lokasi: string; status: string; targetDana: number | null; danaTerkumpul: number; }

export default function DonasiPage() {
  const [list, setList] = useState<Kegiatan[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch("/api/public/kegiatan?limit=50").then((r) => r.json()).then((j) => {
      if (j.success) setList(j.data.filter((k: Kegiatan) => k.status === "PENGGALANGAN_DANA" || k.status === "PELAKSANAAN"));
    }).catch(console.error).finally(() => setLoading(false));
  }, []);
  return (
    <div>
      <div className="bg-gradient-to-br from-[#0d4b4f] to-[#1a7a80] py-16 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold sm:text-4xl">Donasi</h1>
          <p className="mt-3 max-w-2xl text-white/80">Pilih kegiatan yang ingin Anda bantu. Buka halaman kegiatannya untuk melihat RAB, dokumentasi, dan cara berdonasi.</p>
        </div>
      </div>
      <section className="bg-gray-50 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {loading ? <p className="flex items-center gap-2 py-10 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /> Memuat kegiatan…</p>
          : list.length === 0 ? <p className="py-10 text-muted-foreground">Saat ini tidak ada kegiatan yang sedang menggalang dana.</p>
          : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {list.map((k) => {
                const pct = k.targetDana ? Math.min(100, Math.round((k.danaTerkumpul / k.targetDana) * 100)) : 0;
                return (
                  <Card key={k.id} className="flex h-full flex-col transition hover:-translate-y-1 hover:shadow-xl">
                    <CardContent className="flex flex-1 flex-col p-6">
                      <p className="flex items-center gap-1.5 text-sm text-muted-foreground"><MapPin className="h-4 w-4 text-accent-orange" /> {k.lokasi}</p>
                      <h2 className="mt-2 text-lg leading-snug font-semibold">{k.namaKegiatan}</h2>
                      <div className="mt-auto pt-6">
                        <div className="flex justify-between text-sm"><span className="font-bold">{formatRupiah(k.danaTerkumpul)}</span><span className="text-muted-foreground">{pct}%</span></div>
                        <Progress value={pct} className="mt-2" />
                        <Link href={`/proyek/${k.slug}`} className="mt-5 block">
                          <Button className="gradient-accent w-full text-white transition hover:brightness-110"><Heart className="h-4 w-4" /> Donasi untuk Kegiatan Ini</Button>
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
