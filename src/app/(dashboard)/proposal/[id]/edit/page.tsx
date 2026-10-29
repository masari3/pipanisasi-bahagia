"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProposalForm } from "@/components/proposal/proposal-form";

interface EditableProposal {
  id: string;
  kegiatanId: string;
  judul: string;
  isi: string;
  rabId: string | null;
  status: string;
}

export default function ProposalEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [proposal, setProposal] = useState<EditableProposal | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    fetch(`/api/proposal/${id}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.message || "Proposal tidak ditemukan");
        if (active) setProposal(json.data);
      })
      .catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Gagal memuat proposal"))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-3">
        <Link href={`/proposal/${id}`}><Button variant="ghost" size="icon" aria-label="Kembali ke proposal"><ArrowLeft className="h-4 w-4" /></Button></Link>
        <div><h1 className="text-2xl font-bold">Ubah Draft Proposal</h1><p className="text-sm text-muted-foreground">Versi yang sudah dikirim atau diputuskan tidak dapat diubah.</p></div>
      </div>
      <Card><CardHeader><CardTitle className="text-base">Isi Draft</CardTitle></CardHeader><CardContent>
        {loading ? <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
          : !proposal ? <p role="alert" className="text-sm text-destructive">Proposal tidak ditemukan atau tidak dapat dimuat.</p>
          : proposal.status !== "DRAFT" ? <div className="space-y-3"><p className="text-sm text-muted-foreground">Proposal ini sudah dikirim. Gunakan aksi “Buat Revisi” dari detail agar histori tetap tercatat.</p><Link href={`/proposal/${id}`}><Button variant="outline">Kembali ke detail</Button></Link></div>
          : <ProposalForm proposalId={id} initial={proposal} />}
      </CardContent></Card>
    </div>
  );
}
