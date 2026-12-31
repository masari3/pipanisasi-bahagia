import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { auth } from '@/lib/auth'
import { rabPatchInputSchema } from '@/lib/validations'
import { hitungItems, RAB_BOLEH_BACA, RAB_BOLEH_MENYUSUN, RAB_BOLEH_REVIEW } from '@/lib/rab'

const err = (message: string, error: string, status: number) =>
  NextResponse.json({ success: false, data: null, message, error }, { status })
const include = { rabItems: { orderBy: { createdAt: 'asc' as const } }, kegiatan: { select: { id: true, namaKegiatan: true, kodeKegiatan: true, targetDana: true } } }

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth()
    if (!session?.user) return err('Silakan masuk', 'Authentication required', 401)
    if (!RAB_BOLEH_BACA.has(session.user.role ?? '')) return err('Anda tidak berhak melihat RAB', 'Insufficient permissions', 403)
    const { id } = await params
    const rab = await prisma.rab.findUnique({ where: { id }, include })
    if (!rab) return err('RAB tidak ditemukan', 'Not found', 404)
    return NextResponse.json({ success: true, data: rab, message: 'Detail RAB berhasil dimuat', error: null })
  } catch (error) {
    console.error('[rab:detail] gagal:', error)
    return err('Terjadi kesalahan pada server', 'Internal server error', 500)
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth()
    if (!session?.user) return err('Silakan masuk', 'Authentication required', 401)
    const role = session.user.role ?? ''
    const { id } = await params
    const existing = await prisma.rab.findUnique({ where: { id } })
    if (!existing) return err('RAB tidak ditemukan', 'Not found', 404)
    const parsed = rabPatchInputSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return err(parsed.error.issues[0]?.message ?? 'Data RAB tidak valid', 'Validation error', 400)
    const { judul, items, status, catatanRevisi } = parsed.data

    // Transisi status: hanya reviewer, hanya dari DRAFT.
    if (status !== undefined && status !== existing.status) {
      if (!RAB_BOLEH_REVIEW.has(role)) return err('Anda tidak berhak menyetujui atau meminta revisi RAB', 'Insufficient permissions', 403)
      if (existing.status !== 'DRAFT' || status === 'DRAFT') {
        return err(`RAB berstatus ${existing.status} tidak dapat diubah ke ${status}`, 'Invalid transition', 409)
      }
      if (status === 'REVISION' && !catatanRevisi?.trim()) {
        return err('Alasan revisi wajib diisi', 'Validation error', 400)
      }
      if (judul !== undefined || items !== undefined) {
        return err('Perubahan isi dan status harus dikirim terpisah', 'Validation error', 400)
      }
      const rab = await prisma.$transaction(async (tx) => {
        const updated = await tx.rab.update({
          where: { id },
          data: { status, catatanRevisi: status === 'REVISION' ? catatanRevisi : null, reviewedBy: session.user.id, reviewedAt: new Date() },
          include,
        })
        // Keputusan Abdullah: total RAB APPROVED otomatis menjadi target dana kegiatan.
        if (status === 'APPROVED') {
          await tx.kegiatan.update({ where: { id: existing.kegiatanId }, data: { targetDana: existing.total } })
        }
        return updated
      })
      return NextResponse.json({ success: true, data: rab, message: status === 'APPROVED' ? 'RAB disetujui dan target dana kegiatan diperbarui' : 'RAB dikembalikan untuk revisi', error: null })
    }

    // Edit isi: hanya penyusun, hanya DRAFT/REVISION.
    if (!RAB_BOLEH_MENYUSUN.has(role)) return err('Anda tidak berhak mengubah RAB', 'Insufficient permissions', 403)
    if (existing.status === 'APPROVED') return err('RAB yang sudah disetujui terkunci; buat revisi baru', 'Invalid transition', 409)
    const rab = await prisma.$transaction(async (tx) => {
      let total = existing.total
      if (items) {
        const hasil = hitungItems(items)
        total = hasil.total
        await tx.rabItem.deleteMany({ where: { rabId: id } })
        await tx.rabItem.createMany({ data: hasil.computed.map((i) => ({ ...i, rabId: id })) })
      }
      return tx.rab.update({
        where: { id },
        data: { ...(judul !== undefined && { judul }), total, status: 'DRAFT', catatanRevisi: null },
        include,
      })
    })
    return NextResponse.json({ success: true, data: rab, message: 'RAB berhasil diperbarui', error: null })
  } catch (error) {
    console.error('[rab:update] gagal:', error)
    return err('Terjadi kesalahan pada server', 'Internal server error', 500)
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth()
    if (!session?.user) return err('Silakan masuk', 'Authentication required', 401)
    if (!RAB_BOLEH_MENYUSUN.has(session.user.role ?? '')) return err('Anda tidak berhak menghapus RAB', 'Insufficient permissions', 403)
    const { id } = await params
    const existing = await prisma.rab.findUnique({ where: { id }, include: { _count: { select: { proposals: true } } } })
    if (!existing) return err('RAB tidak ditemukan', 'Not found', 404)
    if (existing.status !== 'DRAFT') return err('Hanya RAB draft yang dapat dihapus', 'Invalid transition', 409)
    if (existing._count.proposals > 0) return err('RAB sudah dirujuk proposal dan tidak dapat dihapus', 'Conflict', 409)
    await prisma.rab.delete({ where: { id } })
    return NextResponse.json({ success: true, data: null, message: 'RAB berhasil dihapus', error: null })
  } catch (error) {
    console.error('[rab:delete] gagal:', error)
    return err('Terjadi kesalahan pada server', 'Internal server error', 500)
  }
}
