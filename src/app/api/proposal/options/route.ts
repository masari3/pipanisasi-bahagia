import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { auth } from '@/lib/auth'

export async function GET(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user) return NextResponse.json({ success: false, message: 'Silakan masuk', error: 'Authentication required' }, { status: 401 })
    const kegiatanId = request.nextUrl.searchParams.get('kegiatanId')
    const [kegiatan, rabs] = await Promise.all([
      prisma.kegiatan.findMany({ where: { status: { not: 'ARSIP' } }, select: { id: true, namaKegiatan: true, kodeKegiatan: true, lokasi: true, tanggalMulai: true, tanggalSelesai: true }, orderBy: { createdAt: 'desc' }, take: 100 }),
      kegiatanId ? prisma.rab.findMany({ where: { kegiatanId }, select: { id: true, kodeRab: true, judul: true, total: true, status: true }, orderBy: { createdAt: 'desc' }, take: 100 }) : Promise.resolve([]),
    ])
    return NextResponse.json({ success: true, data: { kegiatan, rabs }, message: 'Opsi proposal berhasil dimuat', error: null })
  } catch (error) {
    console.error('[proposal:options] gagal:', error)
    return NextResponse.json({ success: false, message: 'Terjadi kesalahan pada server', error: 'Internal server error' }, { status: 500 })
  }
}
