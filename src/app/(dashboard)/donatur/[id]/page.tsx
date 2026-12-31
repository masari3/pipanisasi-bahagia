"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Mail, MapPin, Phone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, formatRupiah } from "@/lib/utils";

interface DonasiRow { id: string; tanggal: string; nominal: string; metode: string; bank: string | null; status: string; kegiatan: { namaKegiatan: string; slug: string } }
interface Detail { id: string; nama: string; email: string | null; phone: string | null; alamat: string | null; totalVerified: number; donasiTerakhir: string | null; _count: { donasis: number }; donasis: DonasiRow[] }

export default function DonaturDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [data, setData] = useState<Detail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetch(`/api/donatur/${id}`).then((r) => r.json()).then((j) => {
        if (j.success) setData(j.data); else setError(j.message || "Gagal memuat donatur");
      }).catch(() => setError("Gagal memuat donatur")).finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [id]);
  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  if (!data) return <p className="py-20 text-center text-muted-foreground">{error || "Donatur tidak ditemukan"}</p>;
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/donatur"><Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button></Link>
        <div>
          <h1 className="text-2xl font-bold">{data.nama}</h1>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
            {data.email && <span className="flex items-center gap-1"><Mail className="h-3.5 w-3.5" />{data.email}</span>}
            {data.phone && <span className="flex items-center gap-1"><Phone className="h-3.5 w-3.5" />+{data.phone}</span>}
            {data.alamat && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{data.alamat}</span>}
          </div>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardContent className="p-5"><p className="text-sm text-muted-foreground">Total Donasi Terverifikasi</p><p className="mt-1 text-xl font-bold">{formatRupiah(data.totalVerified)}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-sm text-muted-foreground">Jumlah Donasi</p><p className="mt-1 text-xl font-bold">{data._count.donasis}x</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-sm text-muted-foreground">Donasi Terakhir</p><p className="mt-1 text-xl font-bold">{data.donasiTerakhir ? formatDate(data.donasiTerakhir) : "-"}</p></CardContent></Card>
      </div>
      <Card>
        <CardHeader><CardTitle className="text-base">Riwayat Donasi</CardTitle></CardHeader>
        <CardContent className="p-0">
          {data.donasis.length === 0 ? <p className="p-6 text-muted-foreground">Belum ada donasi tercatat.</p> : (
            <div className="overflow-x-auto"><Table>
              <TableHeader><TableRow><TableHead>Tanggal</TableHead><TableHead>Kegiatan</TableHead><TableHead>Metode</TableHead><TableHead className="text-right">Nominal</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
              <TableBody>{data.donasis.map((d) => (
                <TableRow key={d.id}>
                  <TableCell>{formatDate(d.tanggal)}</TableCell>
                  <TableCell><Link className="font-medium hover:text-primary" href={`/proyek/${d.kegiatan.slug}`}>{d.kegiatan.namaKegiatan}</Link></TableCell>
                  <TableCell>{d.metode}{d.bank ? ` · ${d.bank}` : ""}</TableCell>
                  <TableCell className="text-right font-medium">{formatRupiah(Number(d.nominal))}</TableCell>
                  <TableCell><Badge variant={d.status === "VERIFIED" ? "success" : d.status === "REJECTED" ? "destructive" : "warning"}>{d.status}</Badge></TableCell>
                </TableRow>))}
              </TableBody>
            </Table></div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
