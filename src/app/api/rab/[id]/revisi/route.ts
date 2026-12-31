import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { auth } from '@/lib/auth'
import { RAB_BOLEH_MENYUSUN } from '@/lib/rab'

const err = (message: string, error: string, status: number) =>
  NextResponse.json({ success: false, data: null, message, error }, { status })

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth()
    if (!session?.user) return err('Silakan masuk', 'Authentication required', 401)
    if (!RAB_BOLEH_MENYUSUN.has(session.user.role ?? '')) return err('Anda tidak berhak membuat revisi RAB', 'Insufficient permissions', 403)
    const { id } = await params
    const existing = await prisma.rab.findUnique({
      where: { id },
      include: { rabItems: { orderBy: { createdAt: 'asc' } }, kegiatan: { select: { kodeKegiatan: true } } },
    })
    if (!existing) return err('RAB tidak ditemukan', 'Not found', 404)
    if (existing.status === 'DRAFT') return err('RAB draft dapat diedit langsung, tidak perlu revisi', 'Invalid transition', 409)
    const rab = await prisma.$transaction(async (tx) => {
      const urutan = (await tx.rab.count({ where: { kegiatanId: existing.kegiatanId } })) + 1
      const kodeRab = `RAB-${existing.kegiatan.kodeKegiatan.replace(/[^A-Za-z0-9]/g, '')}-${String(urutan).padStart(2, '0')}`
      return tx.rab.create({
        data: {
          kegiatanId: existing.kegiatanId, kodeRab,
          judul: existing.judul.replace(/ \(Revisi \d+\)$/, '') + ` (Revisi ${urutan - 1})`,
          total: existing.total, status: 'DRAFT',
          rabItems: { create: existing.rabItems.map((i) => ({ namaItem: i.namaItem, kategori: i.kategori, volume: i.volume, satuan: i.satuan, hargaSatuan: i.hargaSatuan, jumlah: i.jumlah, keterangan: i.keterangan })) },
        },
        include: { rabItems: true, kegiatan: { select: { id: true, namaKegiatan: true, kodeKegiatan: true, targetDana: true } } },
      })
    })
    return NextResponse.json({ success: true, data: rab, message: 'Revisi RAB berhasil dibuat sebagai draft baru', error: null }, { status: 201 })
  } catch (error) {
    console.error('[rab:revisi] gagal:', error)
    return err('Terjadi kesalahan pada server', 'Internal server error', 500)
  }
}
