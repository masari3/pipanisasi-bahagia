"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import {
  Users,
  Plus,
  Search,
  ChevronLeft,
  ChevronRight,
  Mail,
  Phone,
  Eye,
  Pencil,
  Trash2,
  Loader2,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatRupiah } from "@/lib/utils";

interface Donatur {
  id: string;
  nama: string;
  email: string | null;
  phone: string | null;
  alamat: string | null;
  createdAt: string;
  totalVerified: number;
  donasiTerakhir: string | null;
  _count: {
    donasis: number;
  };
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export default function DonaturPage() {
  const [data, setData] = useState<Donatur[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const { data: session } = useSession();
  const role = (session?.user as { role?: string } | undefined)?.role ?? "";
  const bolehTulis = ["SUPER_ADMIN", "ADMIN", "BENDAHARA"].includes(role);
  const bolehHapus = ["SUPER_ADMIN", "ADMIN"].includes(role);
  const [form, setForm] = useState<null | { id?: string; nama: string; email: string; phone: string; alamat: string }>(null);

  const fetchDonatur = useCallback(async (page: number = 1) => {
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "10",
      });
      if (debouncedSearch) params.set("search", debouncedSearch);

      const res = await fetch(`/api/donatur?${params.toString()}`);
      const json = await res.json();
      if (json.success) {
        setData(json.data);
        setPagination(json.pagination);
      }
    } catch (error) {
      console.error("Failed to fetch donatur:", error);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void fetchDonatur(1); }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchDonatur]);

  const simpan = async () => {
    if (!form) return;
    const res = await fetch(form.id ? `/api/donatur/${form.id}` : "/api/donatur", {
      method: form.id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (json.success) { toast.success(json.message); setForm(null); void fetchDonatur(pagination.page); }
    else toast.error(json.message || "Gagal menyimpan donatur");
  };

  const hapus = async (d: Donatur) => {
    if (!confirm(`Hapus donatur ${d.nama}?`)) return;
    const res = await fetch(`/api/donatur/${d.id}`, { method: "DELETE" });
    const json = await res.json();
    if (json.success) { toast.success(json.message); void fetchDonatur(pagination.page); }
    else toast.error(json.message || "Gagal menghapus donatur");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Donatur</h1>
          <p className="text-muted-foreground">Kelola data donatur</p>
        </div>
        {bolehTulis && (
          <Button onClick={() => setForm({ nama: "", email: "", phone: "", alamat: "" })}>
            <Plus className="h-4 w-4" /> Tambah Donatur
          </Button>
        )}
      </div>

      {form && (
        <Card><CardContent className="grid gap-3 p-4 sm:grid-cols-2">
          <Input placeholder="Nama donatur *" value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} />
          <Input placeholder="Email (opsional)" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <Input placeholder="No. WhatsApp 08xx (opsional)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <Input placeholder="Alamat (opsional)" value={form.alamat} onChange={(e) => setForm({ ...form, alamat: e.target.value })} />
          <div className="flex gap-2 sm:col-span-2">
            <Button onClick={simpan}>Simpan</Button>
            <Button variant="outline" onClick={() => setForm(null)}>Batal</Button>
          </div>
        </CardContent></Card>
      )}

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Cari donatur..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9 max-w-md"
        />
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : data.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <Users className="h-12 w-12 mb-4 opacity-50" />
              <p>Belum ada donatur</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nama</TableHead>
                    <TableHead className="hidden md:table-cell">Email</TableHead>
                    <TableHead className="hidden lg:table-cell">Telepon</TableHead>
                    <TableHead className="text-center">Jumlah Donasi</TableHead>
                    <TableHead className="hidden text-right md:table-cell">Total Terverifikasi</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.map((donatur) => (
                    <TableRow key={donatur.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{donatur.nama}</p>
                          <p className="text-xs text-muted-foreground md:hidden">
                            {donatur.email || "-"}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <div className="flex items-center gap-2">
                          <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="text-sm">{donatur.email || "-"}</span>
                        </div>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <div className="flex items-center gap-2">
                          <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="text-sm">{donatur.phone || "-"}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant="secondary">{donatur._count.donasis}x</Badge>
                      </TableCell>
                      <TableCell className="hidden text-right font-medium md:table-cell">{formatRupiah(donatur.totalVerified)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Link href={`/donatur/${donatur.id}`}>
                            <Button variant="ghost" size="icon" title="Lihat"><Eye className="h-4 w-4" /></Button>
                          </Link>
                          {bolehTulis && (
                            <Button variant="ghost" size="icon" title="Edit" onClick={() => setForm({ id: donatur.id, nama: donatur.nama, email: donatur.email ?? "", phone: donatur.phone ?? "", alamat: donatur.alamat ?? "" })}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                          )}
                          {bolehHapus && (
                            <Button variant="ghost" size="icon" title="Hapus" onClick={() => hapus(donatur)}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Halaman {pagination.page} dari {pagination.totalPages} ({pagination.total} data)
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={pagination.page <= 1}
              onClick={() => fetchDonatur(pagination.page - 1)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => fetchDonatur(pagination.page + 1)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
