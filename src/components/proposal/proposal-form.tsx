"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import toast from "react-hot-toast";
import { Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const formSchema = z.object({
  kegiatanId: z.string().uuid("Pilih kegiatan yang valid"),
  judul: z.string().trim().min(3, "Judul minimal 3 karakter").max(200),
  isi: z.string().trim().min(20, "Isi proposal minimal 20 karakter").max(50000),
  rabId: z.string(),
});
type FormValues = z.infer<typeof formSchema>;

interface KegiatanOption {
  id: string;
  namaKegiatan: string;
  kodeKegiatan: string;
}
interface RabOption {
  id: string;
  kodeRab: string;
  judul: string;
  total: number | string;
  status: string;
}
interface ProposalFormProps {
  proposalId?: string;
  initial?: { kegiatanId: string; judul: string; isi: string; rabId: string | null; status: string };
}

export function ProposalForm({ proposalId, initial }: ProposalFormProps) {
  const router = useRouter();
  const [kegiatan, setKegiatan] = useState<KegiatanOption[]>([]);
  const [rabs, setRabs] = useState<RabOption[]>([]);
  const [rabKegiatanId, setRabKegiatanId] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const { register, handleSubmit, control, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      kegiatanId: initial?.kegiatanId ?? "",
      judul: initial?.judul ?? "",
      isi: initial?.isi ?? "",
      rabId: initial?.rabId ?? "",
    },
  });
  const kegiatanId = useWatch({ control, name: "kegiatanId" });

  useEffect(() => {
    let active = true;
    fetch("/api/proposal/options")
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.message || "Gagal memuat kegiatan");
        if (active) setKegiatan(json.data.kegiatan);
      })
      .catch((error: unknown) => setLoadError(error instanceof Error ? error.message : "Gagal memuat opsi"))
      .finally(() => { if (active) setLoadingOptions(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!kegiatanId) return;
    let active = true;
    fetch(`/api/proposal/options?kegiatanId=${encodeURIComponent(kegiatanId)}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.message || "Gagal memuat RAB");
        if (active) { setRabs(json.data.rabs); setRabKegiatanId(kegiatanId); }
      })
      .catch((error: unknown) => {
        if (active) toast.error(error instanceof Error ? error.message : "Gagal memuat RAB");
      });
    return () => { active = false; };
  }, [kegiatanId]);
  const visibleRabs = rabKegiatanId === kegiatanId ? rabs : [];

  const onSubmit = async (values: FormValues) => {
    setSaving(true);
    try {
      const endpoint = proposalId ? `/api/proposal/${proposalId}` : "/api/proposal";
      const method = proposalId ? "PUT" : "POST";
      const payload = proposalId
        ? { judul: values.judul, isi: values.isi, rabId: values.rabId || null }
        : { kegiatanId: values.kegiatanId, judul: values.judul, isi: values.isi, rabId: values.rabId || null };
      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await response.json();
      if (!response.ok || !json.success) throw new Error(json.message || "Gagal menyimpan draft");
      const id = proposalId ?? json.data.id;

      if (selectedFile) {
        const fileData = new FormData();
        fileData.set("file", selectedFile);
        const upload = await fetch(`/api/proposal/${id}/file`, { method: "POST", body: fileData });
        const uploaded = await upload.json();
        if (!upload.ok || !uploaded.success) {
          toast.error(`Draft tersimpan, tetapi lampiran gagal: ${uploaded.message || "coba unggah ulang"}`);
          router.push(`/proposal/${id}`);
          return;
        }
      }
      toast.success("Draft proposal berhasil disimpan");
      router.push(`/proposal/${id}`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal menyimpan proposal");
    } finally {
      setSaving(false);
    }
  };

  if (loadingOptions) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (loadError) return <div role="alert" className="rounded-md border border-destructive/40 p-4 text-sm text-destructive">{loadError}</div>;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
      {!proposalId && (
        <div className="space-y-2">
          <label htmlFor="kegiatanId" className="text-sm font-medium">Kegiatan <span className="text-destructive">*</span></label>
          <select id="kegiatanId" {...register("kegiatanId")} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
            <option value="">Pilih kegiatan</option>
            {kegiatan.map((item) => <option key={item.id} value={item.id}>{item.kodeKegiatan} — {item.namaKegiatan}</option>)}
          </select>
          {errors.kegiatanId && <p className="text-sm text-destructive">{errors.kegiatanId.message}</p>}
        </div>
      )}

      <div className="space-y-2">
        <label htmlFor="judul" className="text-sm font-medium">Judul proposal <span className="text-destructive">*</span></label>
        <Input id="judul" maxLength={200} {...register("judul")} aria-invalid={Boolean(errors.judul)} />
        {errors.judul && <p className="text-sm text-destructive">{errors.judul.message}</p>}
      </div>

      <div className="space-y-2">
        <label htmlFor="isi" className="text-sm font-medium">Isi / narasi proposal <span className="text-destructive">*</span></label>
        <textarea id="isi" rows={12} maxLength={50000} {...register("isi")} aria-invalid={Boolean(errors.isi)} className="flex min-h-48 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" placeholder="Tuliskan latar belakang, tujuan, rencana kegiatan, penerima manfaat, dan penutup proposal." />
        <p className="text-xs text-muted-foreground">RAB yang dipilih akan disalin sebagai snapshot versi ini.</p>
        {errors.isi && <p className="text-sm text-destructive">{errors.isi.message}</p>}
      </div>

      <div className="space-y-2">
        <label htmlFor="rabId" className="text-sm font-medium">RAB terkait (opsional)</label>
        <select id="rabId" {...register("rabId")} disabled={!kegiatanId} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm disabled:opacity-50">
          <option value="">Tanpa RAB</option>
          {visibleRabs.map((item) => <option key={item.id} value={item.id}>{item.kodeRab} — {item.judul} (Rp {Number(item.total).toLocaleString("id-ID")})</option>)}
        </select>
        {kegiatanId && rabKegiatanId === kegiatanId && visibleRabs.length === 0 && <p className="text-xs text-muted-foreground">Belum ada RAB untuk kegiatan ini.</p>}
      </div>

      <div className="space-y-2">
        <label htmlFor="proposalPdf" className="text-sm font-medium">Lampiran PDF (opsional, maksimal 10 MB)</label>
        <Input id="proposalPdf" type="file" accept="application/pdf,.pdf" onChange={(event) => {
          const file = event.target.files?.[0] ?? null;
          if (file && (file.type !== "application/pdf" || !file.name.toLowerCase().endsWith(".pdf") || file.size > 10 * 1024 * 1024 || file.size === 0)) {
            toast.error("Pilih PDF valid dengan ukuran maksimal 10 MB");
            event.target.value = "";
            setSelectedFile(null);
            return;
          }
          setSelectedFile(file);
        }} />
        {selectedFile && <p className="text-xs text-muted-foreground">{selectedFile.name} · {(selectedFile.size / 1024 / 1024).toFixed(2)} MB</p>}
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={() => router.back()} disabled={saving}>Batal</Button>
        <Button type="submit" disabled={saving || kegiatan.length === 0}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
          Simpan Draft
        </Button>
      </div>
    </form>
  );
}
