"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FolderKanban,
  Activity,
  HandCoins,
  Receipt,
  Wallet,
  Users,
  Heart,
  Ruler,
  RefreshCw,
  AlertTriangle,
  Inbox,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRupiah, formatDate } from "@/lib/utils";

/**
 * Dashboard admin — seluruh angka diambil dari GET /api/dashboard/stats
 * (lihat docs/blueprints/dashboard-statistik.md untuk rumus bisnisnya).
 * Tidak ada angka hardcoded.
 */

type PeriodeKey = "bulan" | "3bulan" | "12bulan" | "tahun" | "semua";

/** Penanda internal: sesi habis, halaman dialihkan ke /auth/login. */
const UNAUTHORIZED = "__UNAUTHORIZED__";

interface StatsData {
  global: {
    totalKegiatan: number;
    kegiatanAktif: number;
    totalDonatur: number;
    totalPenerimaManfaat: number;
    totalPanjangPipa: number;
  };
  keuangan: {
    totalDonasi: number;
    totalPengeluaran: number;
    saldo: number;
    jumlahDonasi: number;
    jumlahPengeluaran: number;
  };
  periode: { dari: string | null; sampai: string | null };
  grafikBulanan: Array<{ bulan: string; masuk: number; keluar: number }>;
  kegiatanPerStatus: Array<{ status: string; count: number }>;
  recentKegiatan: Array<{
    id: string;
    namaKegiatan: string;
    status: string;
    tanggalMulai: string | null;
    lokasi: string | null;
  }>;
  recentDonasi: Array<{
    id: string;
    namaDonatur: string;
    kegiatan: string;
    tanggal: string;
    nominal: number;
    status: string;
  }>;
}

const PERIODE_OPTIONS: Array<{ key: PeriodeKey; label: string }> = [
  { key: "bulan", label: "Bulan ini" },
  { key: "3bulan", label: "3 bulan" },
  { key: "12bulan", label: "12 bulan" },
  { key: "tahun", label: "Tahun ini" },
  { key: "semua", label: "Semua waktu" },
];

const BULAN_PENDEK = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

const KEGIATAN_STATUS_LABEL: Record<string, string> = {
  DRAFT: "Draft",
  PROPOSAL: "Proposal",
  PENGGALANGAN_DANA: "Penggalangan Dana",
  PELAKSANAAN: "Pelaksanaan",
  SELESAI: "Selesai",
  LAPORAN: "Laporan",
  ARSIP: "Arsip",
};

const DONASI_STATUS_LABEL: Record<string, string> = {
  PENDING: "Menunggu",
  VERIFIED: "Terverifikasi",
  REJECTED: "Ditolak",
};

type BadgeVariant = "success" | "default" | "warning" | "destructive" | "info" | "secondary" | "outline";

const KEGIATAN_STATUS_BADGE: Record<string, BadgeVariant> = {
  DRAFT: "warning",
  PROPOSAL: "info",
  PENGGALANGAN_DANA: "default",
  PELAKSANAAN: "success",
  SELESAI: "secondary",
  LAPORAN: "outline",
  ARSIP: "outline",
};

const DONASI_STATUS_BADGE: Record<string, BadgeVariant> = {
  PENDING: "warning",
  VERIFIED: "success",
  REJECTED: "destructive",
};

/** Warna tetap per status untuk grafik lingkaran. */
const KEGIATAN_STATUS_BADGE_COLOR: Record<string, string> = {
  DRAFT: "#f59e0b",
  PROPOSAL: "#0ea5e9",
  PENGGALANGAN_DANA: "#0d4b4f",
  PELAKSANAAN: "#16a34a",
  SELESAI: "#0d9488",
  LAPORAN: "#8b5cf6",
  ARSIP: "#94a3b8",
};

/** Tanggal kalender WIB (bukan UTC) untuk menghitung rentang preset. */
function wibCalendar(): { year: number; month: number; date: number } {
  const shifted = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    date: shifted.getUTCDate(),
  };
}

/** Hari pertama bulan `n` bulan sebelum bulan berjalan (kembali ke YYYY-MM-DD). */
function firstOfshiftedMonthsBack(monthsBack: number): string {
  const { year, month } = wibCalendar();
  const d = new Date(Date.UTC(year, month - 1 - monthsBack, 1));
  return d.toISOString().slice(0, 10);
}

/** Hari terakhir bulan berjalan (WIB). */
function lastOfCurrentWibMonth(): string {
  const { year, month } = wibCalendar();
  const d = new Date(Date.UTC(year, month, 0)); // hari 0 bulan berikutnya
  return d.toISOString().slice(0, 10);
}

function buildPeriode(periode: PeriodeKey): { dari: string; sampai: string } | null {
  const { year } = wibCalendar();
  switch (periode) {
    case "bulan":
      return {
        dari: firstOfshiftedMonthsBack(0),
        sampai: lastOfCurrentWibMonth(),
      };
    case "3bulan":
      return { dari: firstOfshiftedMonthsBack(2), sampai: lastOfCurrentWibMonth() };
    case "12bulan":
      return { dari: firstOfshiftedMonthsBack(11), sampai: lastOfCurrentWibMonth() };
    case "tahun":
      return { dari: `${year}-01-01`, sampai: `${year}-12-31` };
    case "semua":
      return null;
  }
}

function monthLabel(monthKey: string): string {
  const [year, month] = monthKey.split("-");
  return `${BULAN_PENDEK[Number(month) - 1]} ${year.slice(2)}`;
}

function CardStat({
  title,
  value,
  subtitle,
  icon: Icon,
  color,
  bg,
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ElementType;
  color: string;
  bg: string;
}) {
  return (
    <Card>
      <CardContent className="p-3 sm:p-4">
        <div className="flex items-start gap-2 sm:gap-3">
          <div className={`p-2 rounded-lg shrink-0 ${bg}`}>
            <Icon className={`h-4 w-4 sm:h-5 sm:w-5 ${color}`} />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground truncate">{title}</p>
            <p className="text-sm sm:text-lg font-bold text-foreground tabular-nums break-words">
              {value}
            </p>
            <p className="text-[11px] text-muted-foreground truncate">{subtitle}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ChartSkeleton() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-[260px] w-full rounded-lg" />
    </div>
  );
}

function EmptyMessage({ message }: { message: string }) {
  return (
    <div className="h-[260px] flex flex-col items-center justify-center text-center gap-2">
      <Inbox className="h-8 w-8 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const [periode, setPeriode] = useState<PeriodeKey>("12bulan");
  const [data, setData] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /**
   * Fetch murni tanpa setState — dipanggil dari effect (semua hasil diproses
   * di callback .then/.catch yang berjalan asynchronous) dan dari tombol
   * "Coba lagi" (event handler).
   */
  const ambilStatistik = useCallback(async (): Promise<StatsData> => {
    const range = buildPeriode(periode);
    const params = new URLSearchParams();
    if (range) {
      params.set("dari", range.dari);
      params.set("sampai", range.sampai);
    }
    const qs = params.toString();
    const res = await fetch(`/api/dashboard/stats${qs ? `?${qs}` : ""}`);

    if (res.status === 401) {
      throw new Error(UNAUTHORIZED);
    }

    const json = await res.json();
    if (!json.success) {
      throw new Error(json.message || "Gagal memuat statistik dashboard");
    }
    return json.data as StatsData;
  }, [periode]);

  // Muat statistik saat periode berubah; hasil lama boleh tampil sampai
  // data baru tiba (stale-while-revalidate), sehingga ganti periode tidak
  // menyembunyikan seluruh halaman di balik skeleton.
  useEffect(() => {
    let aktif = true;
    ambilStatistik()
      .then((hasil) => {
        if (!aktif) return;
        setData(hasil);
        setError(null);
        setLoading(false);
      })
      .catch((e: unknown) => {
        if (!aktif) return;
        if (e instanceof Error && e.message === UNAUTHORIZED) {
          router.push("/auth/login");
          return;
        }
        setError(e instanceof Error ? e.message : "Gagal memuat statistik dashboard");
        setLoading(false);
      });
    return () => {
      aktif = false;
    };
  }, [ambilStatistik, router]);

  // Retry manual: skeleton tampil lagi selama memuat.
  const muatUlang = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await ambilStatistik());
      setLoading(false);
    } catch (e: unknown) {
      if (e instanceof Error && e.message === UNAUTHORIZED) {
        router.push("/auth/login");
        return;
      }
      setError(e instanceof Error ? e.message : "Gagal memuat statistik dashboard");
      setLoading(false);
    }
  }, [ambilStatistik, router]);

  const periodeLabel = data?.periode.dari
    ? `${formatDate(data.periode.dari)} – ${formatDate(data.periode.sampai ?? "")}`
    : "Semua waktu";

  const adaTransaksi =
    data !== null &&
    data.grafikBulanan.some((b) => b.masuk > 0 || b.keluar > 0);

  const statusDonutData = (data?.kegiatanPerStatus ?? []).map((item) => ({
    name: KEGIATAN_STATUS_LABEL[item.status] ?? item.status,
    value: item.count,
    status: item.status,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
          <p className="text-muted-foreground">
            Selamat datang di sistem Pipanisasi Bahagia
          </p>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {PERIODE_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              onClick={() => setPeriode(opt.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                periode === opt.key
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted border"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex items-center gap-2 text-destructive flex-1">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <p className="text-sm">{error}</p>
            </div>
            <Button variant="outline" size="sm" onClick={muatUlang}>
              <RefreshCw className="h-4 w-4 mr-1.5" />
              Coba lagi
            </Button>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-[86px] rounded-lg" />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardContent className="p-4">
                <ChartSkeleton />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <ChartSkeleton />
              </CardContent>
            </Card>
          </div>
        </>
      ) : (
        data && (
          <>
            {/* Kartu angka global — tidak terpengaruh filter periode */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <CardStat
                title="Total Kegiatan"
                value={data.global.totalKegiatan.toLocaleString("id-ID")}
                subtitle="Semua waktu"
                icon={FolderKanban}
                color="text-blue-600"
                bg="bg-blue-100"
              />
              <CardStat
                title="Kegiatan Aktif"
                value={data.global.kegiatanAktif.toLocaleString("id-ID")}
                subtitle="Semua waktu"
                icon={Activity}
                color="text-green-600"
                bg="bg-green-100"
              />
              <CardStat
                title="Total Donasi"
                value={formatRupiah(data.keuangan.totalDonasi)}
                subtitle={periodeLabel}
                icon={HandCoins}
                color="text-emerald-600"
                bg="bg-emerald-100"
              />
              <CardStat
                title="Total Pengeluaran"
                value={formatRupiah(data.keuangan.totalPengeluaran)}
                subtitle={periodeLabel}
                icon={Receipt}
                color="text-red-600"
                bg="bg-red-100"
              />
              <CardStat
                title="Total Saldo"
                value={formatRupiah(data.keuangan.saldo)}
                subtitle={periodeLabel}
                icon={Wallet}
                color="text-teal-600"
                bg="bg-teal-100"
              />
              <CardStat
                title="Total Donatur"
                value={data.global.totalDonatur.toLocaleString("id-ID")}
                subtitle="Semua waktu"
                icon={Users}
                color="text-purple-600"
                bg="bg-purple-100"
              />
              <CardStat
                title="Penerima Manfaat"
                value={data.global.totalPenerimaManfaat.toLocaleString("id-ID")}
                subtitle="Kegiatan selesai"
                icon={Heart}
                color="text-pink-600"
                bg="bg-pink-100"
              />
              <CardStat
                title="Panjang Pipa"
                value={`${data.global.totalPanjangPipa.toLocaleString("id-ID")} m`}
                subtitle="Kegiatan selesai"
                icon={Ruler}
                color="text-orange-600"
                bg="bg-orange-100"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Dana Masuk vs Pengeluaran</CardTitle>
                  <p className="text-xs text-muted-foreground">{periodeLabel}</p>
                </CardHeader>
                <CardContent>
                  {adaTransaksi ? (
                    <ResponsiveContainer width="100%" height={260}>
                      <BarChart data={data.grafikBulanan}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="bulan" tickFormatter={monthLabel} tick={{ fontSize: 11 }} />
                        <YAxis
                          tick={{ fontSize: 11 }}
                          tickFormatter={(v) => `${Math.round(Number(v) / 1_000_000)}jt`}
                        />
                        <Tooltip
                          labelFormatter={(label) => monthLabel(String(label))}
                          formatter={(value) => formatRupiah(Number(value))}
                          contentStyle={{ borderRadius: "8px", border: "1px solid #e2e8f0" }}
                        />
                        <Legend />
                        <Bar dataKey="masuk" name="Dana Masuk" fill="#0d4b4f" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="keluar" name="Pengeluaran" fill="#dc2626" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyMessage message="Tidak ada transaksi pada periode ini." />
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Kegiatan per Status</CardTitle>
                  <p className="text-xs text-muted-foreground">Semua waktu</p>
                </CardHeader>
                <CardContent>
                  {statusDonutData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={260}>
                      <PieChart>
                        <Pie
                          data={statusDonutData}
                          cx="50%"
                          cy="50%"
                          innerRadius={55}
                          outerRadius={90}
                          paddingAngle={4}
                          dataKey="value"
                        >
                          {statusDonutData.map((entry) => (
                            <Cell
                              key={`cell-${entry.status}`}
                              fill={KEGIATAN_STATUS_BADGE_COLOR[entry.status] ?? "#0d9488"}
                            />
                          ))}
                        </Pie>
                        <Tooltip formatter={(value) => `${value} kegiatan`} />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyMessage message="Belum ada kegiatan." />
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Kegiatan Terbaru</CardTitle>
                </CardHeader>
                <CardContent>
                  {data.recentKegiatan.length === 0 ? (
                    <EmptyMessage message="Belum ada kegiatan." />
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Judul</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="hidden sm:table-cell">Tanggal</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.recentKegiatan.map((item) => (
                          <TableRow key={item.id}>
                            <TableCell>
                              <div>
                                <p className="font-medium break-words">{item.namaKegiatan}</p>
                                <p className="text-xs text-muted-foreground sm:hidden">
                                  {item.tanggalMulai ? formatDate(item.tanggalMulai) : "—"}
                                </p>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant={KEGIATAN_STATUS_BADGE[item.status] ?? "default"}>
                                {KEGIATAN_STATUS_LABEL[item.status] ?? item.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="hidden sm:table-cell">
                              {item.tanggalMulai ? formatDate(item.tanggalMulai) : "—"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Donasi Terbaru</CardTitle>
                </CardHeader>
                <CardContent>
                  {data.recentDonasi.length === 0 ? (
                    <EmptyMessage message="Belum ada donasi." />
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Donatur</TableHead>
                          <TableHead className="text-right">Jumlah</TableHead>
                          <TableHead className="hidden sm:table-cell">Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.recentDonasi.map((item) => (
                          <TableRow key={item.id}>
                            <TableCell>
                              <div>
                                <p className="font-medium break-words">{item.namaDonatur}</p>
                                <p className="text-xs text-muted-foreground break-words">
                                  {item.kegiatan}
                                </p>
                                <p className="text-xs text-muted-foreground sm:hidden">
                                  {formatDate(item.tanggal)} ·{" "}
                                  <Badge variant={DONASI_STATUS_BADGE[item.status] ?? "default"}>
                                    {DONASI_STATUS_LABEL[item.status] ?? item.status}
                                  </Badge>
                                </p>
                              </div>
                            </TableCell>
                            <TableCell className="text-right font-medium tabular-nums whitespace-nowrap">
                              {formatRupiah(item.nominal)}
                            </TableCell>
                            <TableCell className="hidden sm:table-cell">
                              <Badge variant={DONASI_STATUS_BADGE[item.status] ?? "default"}>
                                {DONASI_STATUS_LABEL[item.status] ?? item.status}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )
      )}
    </div>
  );
}
