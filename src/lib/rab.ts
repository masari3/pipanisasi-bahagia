import { Prisma } from '@prisma/client'

export const RAB_BOLEH_MENYUSUN = new Set(['SUPER_ADMIN', 'ADMIN', 'OPERATOR'])
export const RAB_BOLEH_REVIEW = new Set(['SUPER_ADMIN', 'ADMIN'])
export const RAB_BOLEH_BACA = new Set(['SUPER_ADMIN', 'ADMIN', 'OPERATOR', 'BENDAHARA'])

export interface RabItemParsed {
  namaItem: string
  kategori: 'MATERIAL' | 'TRANSPORTASI' | 'KONSUMSI' | 'TENAGA' | 'PERALATAN' | 'LAINNYA'
  volume: number
  satuan: string
  hargaSatuan: number
  keterangan?: string | null
}

/** jumlah & total selalu dihitung server: volume x hargaSatuan. */
export function hitungItems(items: RabItemParsed[]) {
  const computed = items.map((item) => ({
    namaItem: item.namaItem,
    kategori: item.kategori,
    volume: new Prisma.Decimal(item.volume),
    satuan: item.satuan,
    hargaSatuan: new Prisma.Decimal(item.hargaSatuan),
    jumlah: new Prisma.Decimal(item.volume).mul(item.hargaSatuan).toDecimalPlaces(2),
    keterangan: item.keterangan || null,
  }))
  const total = computed.reduce((sum, i) => sum.add(i.jumlah), new Prisma.Decimal(0))
  return { computed, total }
}
