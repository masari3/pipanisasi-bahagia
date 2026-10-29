"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Check, Download, FileText, Printer, RotateCcw, Send, X } from "lucide-react";
import toast from "react-hot-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTime, formatRupiah } from "@/lib/utils";

interface SnapshotItem {
  namaItem: string;
  kategori: string;
  volume: number;
  satuan: string;
  hargaSatuan: number;
  jumlah: number;
  keterangan: string | null;
}
interface RabSnapshot { kodeRab: string; judul: string; total: number; items: SnapshotItem[] }
interface ProposalDetail {
  id: string; kegiatanId: string; versi: number; revisiDariId: string | null; rabId: string | null;
  rabSnapshot: RabSnapshot | null; judul: string; isi: string | null; fileUrl: string | null;
  status: string; submittedAt: string | null; reviewedAt: string | null; reviewedBy: string | null;
  reviewNote: string | null; createdAt: string; updatedAt: string;
  kegiatan: { id: string; namaKegiatan: string; kodeKegiatan: string; lokasi: string | null; tanggalMulai: string | null; tanggalSelesai: string | null };
  revisiDari: { id: string; versi: number; status: string; judul: string } | null;
  revisiBerikut: { id: string; versi: number; status: string; judul: string; createdAt: string }[];
}
interface ProposalPermissions { canEditDraft: boolean; canReview: boolean; canCreateRevision: boolean }

const statusLabel: Record<string, string> = { DRAFT: "Draft", SUBMITTED: "Dalam Review", APPROVED: "Disetujui", REJECTED: "Ditolak" };
const statusVariant: Record<string, "default" | "success" | "warning" | "destructive" | "info"> = { DRAFT: "warning", SUBMITTED: "info", APPROVED: "success", REJECTED: "destructive" };

export default function ProposalDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [proposal, setProposal] = useState<ProposalDetail | null>(null);
  const [permissions, setPermissions] = useState<ProposalPermissions>({ canEditDraft: false, canReview: false, canCreateRevision: false });
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [reviewNote, setReviewNote] = useState("");
  const [loadError, setLoadError] = useState("");

  const refreshProposal = async () => {
    const res = await fetch(`/api/proposal/${id}`);
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || "Gagal memuat proposal");
    setProposal(json.data);
    setPermissions(json.permissions);
  };

  useEffect(() => {
    let active = true;
    fetch(`/api/proposal/${id}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.message || "Proposal tidak ditemukan");
        if (active) { setProposal(json.data); setPermissions(json.permissions); }
      })
      .catch((error: unknown) => setLoadError(error instanceof Error ? error.message : "Gagal memuat proposal"))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const transition = async (status: "SUBMITTED" | "APPROVED" | "REJECTED") => {
    if (status === "REJECTED" && !z.string().trim().min(1).safeParse(reviewNote).success) {
      toast.error("Tuliskan alasan penolakan terlebih dahulu");
      return;
    }
    const confirmText = status === "SUBMITTED" ? "Kirim proposal untuk review?" : status === "APPROVED" ? "Setujui proposal ini?" : "Tolak proposal ini?";
    if (!window.confirm(confirmText)) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/proposal/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status, ...(status === "REJECTED" && { reviewNote }) }) });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message || "Status gagal diperbarui");
      toast.success(json.message);
      setReviewNote("");
      await refreshProposal();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Gagal mengubah status"); }
    finally { setActionLoading(false); }
  };

  const createRevision = async () => {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/proposal/${id}/revisi`, { method: "POST" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message || "Gagal membuat revisi");
      toast.success(json.message);
      router.push(`/proposal/${json.data.id}/edit`);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Gagal membuat revisi"); }
    finally { setActionLoading(false); }
  };

  const exportPdf = async () => {
    if (!proposal) return;
    try {
      const { generateProposalPDF } = await import("@/lib/proposal-pdf");
      const doc = generateProposalPDF(proposal);
      doc.save(`proposal-${proposal.kegiatan.kodeKegiatan}-v${proposal.versi}.pdf`);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Gagal mengekspor PDF"); }
  };

  if (loading) return <div className="flex justify-center py-20"><div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" /></div>;
  if (loadError || !proposal) return <div className="space-y-4 py-12 text-center"><p role="alert" className="text-sm text-destructive">{loadError || "Proposal tidak ditemukan"}</p><Link href="/proposal"><Button variant="outline">Kembali ke daftar</Button></Link></div>;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-bold">{proposal.judul}</h1><Badge variant={statusVariant[proposal.status] ?? "default"}>{statusLabel[proposal.status] ?? proposal.status}</Badge><Badge variant="outline">Versi {proposal.versi}</Badge></div><p className="mt-1 text-sm text-muted-foreground">{proposal.kegiatan.kodeKegiatan} · {proposal.kegiatan.namaKegiatan}</p></div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={exportPdf}><Download className="mr-2 h-4 w-4" />Ekspor PDF</Button>
          <Button variant="outline" onClick={() => window.print()}><Printer className="mr-2 h-4 w-4" />Cetak</Button>
          {proposal.fileUrl && <a href={`/api/proposal/${id}/file`}><Button variant="outline"><FileText className="mr-2 h-4 w-4" />Unduh Lampiran</Button></a>}
          {proposal.status === "DRAFT" && permissions.canEditDraft && <Link href={`/proposal/${id}/edit`}><Button variant="outline">Ubah Draft</Button></Link>}
          {(proposal.status === "APPROVED" || proposal.status === "REJECTED") && permissions.canCreateRevision && <Button variant="outline" disabled={actionLoading} onClick={createRevision}><RotateCcw className="mr-2 h-4 w-4" />Buat Revisi</Button>}
        </div>
      </div>

      {proposal.revisiDari && <p className="rounded-md border p-3 text-sm">Revisi dari <Link className="underline" href={`/proposal/${proposal.revisiDari.id}`}>versi {proposal.revisiDari.versi}</Link> ({statusLabel[proposal.revisiDari.status] ?? proposal.revisiDari.status}).</p>}
      {proposal.revisiBerikut.length > 0 && <Card><CardHeader><CardTitle className="text-base">Riwayat versi</CardTitle></CardHeader><CardContent className="flex flex-wrap gap-2"><Link href={`/proposal/${id}`}><Badge variant="outline">Versi {proposal.versi} (ini)</Badge></Link>{proposal.revisiBerikut.map((item) => <Link key={item.id} href={`/proposal/${item.id}`}><Badge variant="outline">Versi {item.versi} · {statusLabel[item.status] ?? item.status}</Badge></Link>)}</CardContent></Card>}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(250px,1fr)]">
        <div className="space-y-6">
          <Card><CardHeader><CardTitle className="text-base">Isi Proposal</CardTitle></CardHeader><CardContent><div className="whitespace-pre-wrap text-sm leading-7">{proposal.isi}</div></CardContent></Card>
          {proposal.rabSnapshot && <Card><CardHeader><CardTitle className="text-base">RAB Snapshot · {proposal.rabSnapshot.kodeRab}</CardTitle><p className="text-sm text-muted-foreground">{proposal.rabSnapshot.judul}</p></CardHeader><CardContent><div className="overflow-x-auto"><table className="w-full min-w-[480px] text-sm"><thead><tr className="border-b text-left"><th className="py-2 pr-2">Item</th><th className="py-2 px-2">Volume</th><th className="py-2 px-2">Satuan</th><th className="py-2 pl-2 text-right">Jumlah</th></tr></thead><tbody>{proposal.rabSnapshot.items.map((item, index) => <tr key={`${item.namaItem}-${index}`} className="border-b"><td className="py-2 pr-2">{item.namaItem}</td><td className="py-2 px-2">{item.volume}</td><td className="py-2 px-2">{item.satuan}</td><td className="py-2 pl-2 text-right">{formatRupiah(item.jumlah)}</td></tr>)}</tbody><tfoot><tr><th colSpan={3} className="py-3 text-right">Total RAB</th><th className="py-3 text-right">{formatRupiah(proposal.rabSnapshot.total)}</th></tr></tfoot></table></div></CardContent></Card>}
        </div>
        <div className="space-y-6">
          <Card><CardHeader><CardTitle className="text-base">Informasi</CardTitle></CardHeader><CardContent className="space-y-3 text-sm"><p><span className="text-muted-foreground">Lokasi:</span> {proposal.kegiatan.lokasi || "—"}</p><p><span className="text-muted-foreground">Dibuat:</span> {formatDateTime(proposal.createdAt)}</p><p><span className="text-muted-foreground">Dikirim:</span> {proposal.submittedAt ? formatDateTime(proposal.submittedAt) : "—"}</p><p><span className="text-muted-foreground">Ditinjau:</span> {proposal.reviewedAt ? formatDateTime(proposal.reviewedAt) : "—"}</p>{proposal.reviewNote && <div className="rounded-md bg-muted p-3"><p className="font-medium">Catatan review</p><p className="mt-1 whitespace-pre-wrap">{proposal.reviewNote}</p></div>}</CardContent></Card>
          {proposal.status === "DRAFT" && permissions.canEditDraft && <Card><CardHeader><CardTitle className="text-base">Kirim untuk Review</CardTitle></CardHeader><CardContent><p className="mb-3 text-sm text-muted-foreground">Setelah dikirim, isi versi ini terkunci. Perubahan selanjutnya dibuat sebagai revisi.</p><Button className="w-full" disabled={actionLoading} onClick={() => transition("SUBMITTED")}><Send className="mr-2 h-4 w-4" />Kirim Proposal</Button></CardContent></Card>}
          {proposal.status === "SUBMITTED" && permissions.canReview && <Card><CardHeader><CardTitle className="text-base">Tinjau Proposal</CardTitle></CardHeader><CardContent className="space-y-3"><label htmlFor="reviewNote" className="text-sm font-medium">Catatan (wajib jika ditolak)</label><Textarea id="reviewNote" value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} maxLength={5000} placeholder="Catatan review atau alasan penolakan" /><Button className="w-full" disabled={actionLoading} onClick={() => transition("APPROVED")}><Check className="mr-2 h-4 w-4" />Setujui</Button><Button className="w-full" variant="destructive" disabled={actionLoading} onClick={() => transition("REJECTED")}><X className="mr-2 h-4 w-4" />Tolak</Button></CardContent></Card>}
        </div>
      </div>
    </div>
  );
}
