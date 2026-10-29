import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProposalForm } from "@/components/proposal/proposal-form";

export default function ProposalNewPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/proposal"><Button variant="ghost" size="icon" aria-label="Kembali ke daftar"><ArrowLeft className="h-4 w-4" /></Button></Link>
        <div><h1 className="text-2xl font-bold">Buat Proposal</h1><p className="text-sm text-muted-foreground">Susun draft proposal dan lampiran kegiatan.</p></div>
      </div>
      <Card><CardHeader><CardTitle className="text-base">Informasi Proposal</CardTitle></CardHeader><CardContent><ProposalForm /></CardContent></Card>
    </div>
  );
}
