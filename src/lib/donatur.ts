import prisma from '@/lib/prisma'

export const DONATUR_BOLEH_BACA = new Set(['SUPER_ADMIN', 'ADMIN', 'BENDAHARA', 'OPERATOR'])
export const DONATUR_BOLEH_TULIS = new Set(['SUPER_ADMIN', 'ADMIN', 'BENDAHARA'])
export const DONATUR_BOLEH_HAPUS = new Set(['SUPER_ADMIN', 'ADMIN'])

/** Normalisasi nomor Indonesia ke format 62xxxxxxxxxx. Null bila tidak valid. */
export function normalisasiPhone(raw?: string | null): string | null | undefined {
  if (raw === undefined) return undefined
  if (!raw?.trim()) return null
  let digits = raw.replace(/\D/g, '')
  if (digits.startsWith('0')) digits = '62' + digits.slice(1)
  else if (digits.startsWith('8')) digits = '62' + digits
  if (!/^62\d{8,13}$/.test(digits)) return null
  return digits
}

export function normalisasiEmail(raw?: string | null): string | null | undefined {
  if (raw === undefined) return undefined
  if (!raw?.trim()) return null
  return raw.trim().toLowerCase()
}

/** Cari donatur lain dengan email/phone sama. */
export async function cariDuplikat(email: string | null | undefined, phone: string | null | undefined, kecualiId?: string) {
  const or = [
    ...(email ? [{ email }] : []),
    ...(phone ? [{ phone }] : []),
  ]
  if (!or.length) return null
  return prisma.donatur.findFirst({
    where: { OR: or, ...(kecualiId && { id: { not: kecualiId } }) },
    select: { id: true, nama: true, email: true, phone: true },
  })
}

/** Agregat kontribusi terverifikasi per donatur. */
export async function ringkasanDonatur(ids: string[]) {
  if (!ids.length) return new Map<string, { totalVerified: number; donasiTerakhir: Date | null }>()
  const rows = await prisma.donasi.groupBy({
    by: ['donaturId'],
    where: { donaturId: { in: ids }, status: 'VERIFIED' },
    _sum: { nominal: true },
    _max: { tanggal: true },
  })
  return new Map(rows.map((r) => [r.donaturId as string, {
    totalVerified: Number(r._sum.nominal ?? 0),
    donasiTerakhir: r._max.tanggal,
  }]))
}
