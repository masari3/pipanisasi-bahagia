"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  Archive,
  MapPin,
  Calendar,
  Search,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Eye,
  ArchiveRestore,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { formatRupiah, formatDate } from "@/lib/utils";
import { STATUS_KEGIATAN } from "@/lib/constants";

interface KegiatanArsip {
  id: string;
  kodeKegiatan: string;
  namaKegiatan: string;
  slug: string;
  lokasi: string;
  tanggalMulai: string | null;
  tanggalSelesai: string | null;
  targetDana: number | null;
  danaTerkumpul: number;
  totalPengeluaran: number;
  status: string;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

const STATUS_OPTIONS = [
  { value: "", label: "Semua Status" },
  { value: "SELESAI", label: "Selesai" },
  { value: "ARSIP", label: "Arsip" },
];

/** Status tujuan pemulihan (semua kecuali ARSIP — memulihkan berarti keluar dari arsip). */
const STATUS_RESTORE_OPTIONS = STATUS_KEGIATAN.filter((s) => s.value !== "ARSIP");

export default function ArsipPage() {
  const [data, setData] = useState<KegiatanArsip[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ARSIP");
  const [yearFilter, setYearFilter] = useState("");
  const [search, setSearch] = useState("");
  const [restoreDialog, setRestoreDialog] = useState<{
    open: boolean;
    id: string;
    name: string;
  }>({ open: false, id: "", name: "" });
  const [restoreStatus, setRestoreStatus] = useState("SELESAI");
  const [restoring, setRestoring] = useState(false);

  const fetchArsip = async (page: number = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "10",
        status: statusFilter || "ARSIP",
        search,
      });
      // Tahun: filter di server pada tanggal kegiatan dibuat (pagination benar).
      if (yearFilter) {
        params.set("dariTanggal", `${yearFilter}-01-01`);
        params.set("sampaiTanggal", `${yearFilter}-12-31`);
      }

      const res = await fetch(`/api/kegiatan?${params.toString()}`);
      const json = await res.json();
      if (json.success) {
        setData(json.data);
        setPagination(json.pagination);
      }
    } catch (error) {
      console.error("Failed to fetch arsip:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => { void fetchArsip(1); }, 0);
    return () => window.clearTimeout(timer);
  }, [statusFilter, yearFilter, search]);

  const handleRestore = async () => {
    if (!restoreStatus) return;
    setRestoring(true);
    try {
      const res = await fetch(`/api/kegiatan/${restoreDialog.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: restoreStatus }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success("Kegiatan berhasil dipulihkan");
        setRestoreDialog({ open: false, id: "", name: "" });
        fetchArsip(pagination.page);
      } else {
        toast.error(json.message || "Gagal memulihkan kegiatan");
      }
    } catch {
      toast.error("Gagal memulihkan kegiatan");
    } finally {
      setRestoring(false);
    }
  };

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, i) => currentYear - i);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Arsip Kegiatan</h1>
        <p className="text-muted-foreground">Daftar kegiatan yang sudah selesai atau diarsipkan</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Cari kegiatan..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="flex h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <select
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
          className="flex h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
        >
          <option value="">Semua Tahun</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : data.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <Archive className="h-12 w-12 mb-4 opacity-50" />
            <p>Belum ada kegiatan diarsipkan</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {data.map((kegiatan) => (
            <Card key={kegiatan.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-4 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">{kegiatan.kodeKegiatan}</Badge>
                      <Badge variant={kegiatan.status === "ARSIP" ? "info" : "success"}>
                        {kegiatan.status === "ARSIP" ? "Diarsipkan" : "Selesai"}
                      </Badge>
                    </div>
                    <h3 className="font-semibold text-lg">{kegiatan.namaKegiatan}</h3>
                    <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {kegiatan.lokasi}
                      </div>
                      {kegiatan.tanggalMulai && (
                        <div className="flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          {formatDate(kegiatan.tanggalMulai)}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-4 sm:gap-6">
                    <div className="text-right">
                      <p className="text-xs text-muted-foreground">Total Donasi</p>
                      <p className="font-semibold text-emerald-600">
                        {formatRupiah(kegiatan.danaTerkumpul)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-muted-foreground">Pengeluaran</p>
                      <p className="font-semibold text-red-600">
                        {formatRupiah(kegiatan.totalPengeluaran)}
                      </p>
                    </div>
                    <Link href={`/kegiatan/${kegiatan.id}`}>
                      <Button variant="outline" size="sm">
                        <Eye className="h-4 w-4" />
                        Lihat
                      </Button>
                    </Link>
                    {kegiatan.status === "ARSIP" && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setRestoreDialog({
                            open: true,
                            id: kegiatan.id,
                            name: kegiatan.namaKegiatan,
                          })
                        }
                      >
                        <ArchiveRestore className="h-4 w-4" />
                        Pulihkan
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Halaman {pagination.page} dari {pagination.totalPages}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={pagination.page <= 1}
              onClick={() => fetchArsip(pagination.page - 1)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => fetchArsip(pagination.page + 1)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      <Dialog
        open={restoreDialog.open}
        onOpenChange={(open) =>
          !open && setRestoreDialog({ open: false, id: "", name: "" })
        }
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Pulihkan Kegiatan</DialogTitle>
            <DialogDescription>
              Kegiatan <span className="font-medium">{restoreDialog.name}</span>{" "}
              akan dikeluarkan dari arsip. Pilih status tujuan.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="restore-status">
              Status tujuan
            </label>
            <select
              id="restore-status"
              value={restoreStatus}
              onChange={(e) => setRestoreStatus(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
            >
              {STATUS_RESTORE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setRestoreDialog({ open: false, id: "", name: "" })}
            >
              Batal
            </Button>
            <Button onClick={handleRestore} disabled={restoring}>
              {restoring && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Pulihkan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
