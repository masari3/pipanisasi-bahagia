import { Prisma } from '@prisma/client'
import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { auth } from '@/lib/auth'
import { proposalPatchInputSchema } from '@/lib/validations'
import { proposalStorage } from '@/lib/proposal-storage'

const penyusun = new Set(['SUPER_ADMIN', 'ADMIN', 'OPERATOR'])
const penyetuju = new Set(['SUPER_ADMIN', 'ADMIN'])

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth()
    if (!session?.user) return NextResponse.json({ success: false, data: null, message: 'Silakan masuk', error: 'Authentication required' }, { status: 401 })
    const { id } = await params
    const proposal = await prisma.proposal.findUnique({
      where: { id },
      select: {
        id: true, kegiatanId: true, versi: true, revisiDariId: true, rabId: true, rabSnapshot: true,
        judul: true, isi: true, fileUrl: true, status: true, submittedAt: true,
        reviewedAt: true, reviewedBy: true, reviewNote: true, createdAt: true, updatedAt: true,
        kegiatan: { select: { id: true, namaKegiatan: true, kodeKegiatan: true, lokasi: true, tanggalMulai: true, tanggalSelesai: true } },
        revisiDari: { select: { id: true, versi: true, status: true, judul: true } },
        revisiBerikut: { select: { id: true, versi: true, status: true, judul: true, createdAt: true }, orderBy: { versi: 'asc' } },
      },
    })
    if (!proposal) return NextResponse.json({ success: false, data: null, message: 'Proposal tidak ditemukan', error: 'Not found' }, { status: 404 })
    const role = session.user.role ?? ''
    return NextResponse.json({ success: true, data: proposal, permissions: { canEditDraft: penyusun.has(role), canReview: penyetuju.has(role), canCreateRevision: penyusun.has(role) }, message: 'Proposal berhasil dimuat', error: null })
  } catch (error) {
    console.error('[proposal:detail] gagal:', error)
    return NextResponse.json({ success: false, data: null, message: 'Terjadi kesalahan pada server', error: 'Internal server error' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth()
    if (!session?.user) return NextResponse.json({ success: false, data: null, message: 'Silakan masuk', error: 'Authentication required' }, { status: 401 })
    const role = session.user.role ?? ''
    const { id } = await params
    const body = await request.json().catch(() => null)
    const parsed = proposalPatchInputSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ success: false, data: null, message: parsed.error.issues[0]?.message ?? 'Data tidak valid', error: 'Validation error' }, { status: 400 })
    const data = parsed.data
    const existing = await prisma.proposal.findUnique({ where: { id } })
    if (!existing) return NextResponse.json({ success: false, data: null, message: 'Proposal tidak ditemukan', error: 'Not found' }, { status: 404 })

    let update: Prisma.ProposalUncheckedUpdateManyInput = {}
    let nextStatus = existing.status
    if (data.status === 'SUBMITTED') {
      if (!penyusun.has(role)) return NextResponse.json({ success: false, data: null, message: 'Anda tidak berhak mengirim proposal untuk review', error: 'Insufficient permissions' }, { status: 403 })
      if (existing.status !== 'DRAFT') return NextResponse.json({ success: false, data: null, message: 'Hanya draft yang dapat dikirim untuk review', error: 'Invalid status transition' }, { status: 409 })
      const judul = data.judul ?? existing.judul
      const isi = data.isi ?? existing.isi
      if (judul.trim().length < 3 || !isi?.trim() || isi.trim().length < 20) return NextResponse.json({ success: false, data: null, message: 'Judul dan isi proposal wajib lengkap sebelum dikirim', error: 'Validation error' }, { status: 400 })
      update = { status: 'SUBMITTED', submittedAt: new Date(), reviewedAt: null, reviewedBy: null, reviewNote: null }
      nextStatus = 'SUBMITTED'
    } else if (data.status === 'APPROVED' || data.status === 'REJECTED') {
      if (!penyetuju.has(role)) return NextResponse.json({ success: false, data: null, message: 'Hanya Admin yang dapat meninjau proposal', error: 'Insufficient permissions' }, { status: 403 })
      if (existing.status !== 'SUBMITTED') return NextResponse.json({ success: false, data: null, message: 'Hanya proposal dalam review yang dapat diputuskan', error: 'Invalid status transition' }, { status: 409 })
      if (data.status === 'REJECTED' && !data.reviewNote?.trim()) return NextResponse.json({ success: false, data: null, message: 'Alasan penolakan wajib diisi', error: 'Validation error' }, { status: 400 })
      update = { status: data.status, reviewedAt: new Date(), reviewedBy: session.user.id, reviewNote: data.reviewNote?.trim() || null }
      nextStatus = data.status
    } else {
      if (data.status) return NextResponse.json({ success: false, data: null, message: 'Transisi status tidak diizinkan', error: 'Invalid status transition' }, { status: 409 })
      if (!penyusun.has(role)) return NextResponse.json({ success: false, data: null, message: 'Anda tidak berhak mengubah draft proposal', error: 'Insufficient permissions' }, { status: 403 })
      if (existing.status !== 'DRAFT') return NextResponse.json({ success: false, data: null, message: 'Proposal yang sudah dikirim tidak dapat diedit; buat revisi baru', error: 'Invalid status transition' }, { status: 409 })
    }

    if (data.judul !== undefined) update.judul = data.judul
    if (data.isi !== undefined) update.isi = data.isi
    if (data.rabId !== undefined) {
      if (data.rabId) {
        const rab = await prisma.rab.findFirst({ where: { id: data.rabId, kegiatanId: existing.kegiatanId }, select: { id: true, kodeRab: true, judul: true, total: true, rabItems: { select: { namaItem: true, kategori: true, volume: true, satuan: true, hargaSatuan: true, jumlah: true, keterangan: true }, orderBy: { createdAt: 'asc' } } } })
        if (!rab) return NextResponse.json({ success: false, data: null, message: 'RAB tidak ditemukan pada kegiatan proposal', error: 'Validation error' }, { status: 400 })
        update.rabId = rab.id
        update.rabSnapshot = { id: rab.id, kodeRab: rab.kodeRab, judul: rab.judul, total: Number(rab.total), items: rab.rabItems.map((item) => ({ ...item, volume: Number(item.volume), hargaSatuan: Number(item.hargaSatuan), jumlah: Number(item.jumlah) })) }
      } else {
        update.rabId = null
        update.rabSnapshot = Prisma.JsonNull
      }
    }

    const changed = await prisma.proposal.updateMany({
      where: { id, status: existing.status, updatedAt: existing.updatedAt },
      data: update,
    })
    if (changed.count !== 1) return NextResponse.json({ success: false, data: null, message: 'Proposal berubah oleh pengguna lain. Muat ulang dan coba lagi.', error: 'Concurrent update' }, { status: 409 })
    const proposal = await prisma.proposal.findUnique({ where: { id } })
    return NextResponse.json({ success: true, data: proposal, message: nextStatus !== existing.status ? 'Status proposal berhasil diperbarui' : 'Draft berhasil disimpan', error: null })
  } catch (error) {
    console.error('[proposal:update] gagal:', error)
    return NextResponse.json({ success: false, data: null, message: 'Terjadi kesalahan pada server', error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth()
    if (!session?.user) return NextResponse.json({ success: false, data: null, message: 'Silakan masuk', error: 'Authentication required' }, { status: 401 })
    if (!penyusun.has(session.user.role ?? '')) return NextResponse.json({ success: false, data: null, message: 'Anda tidak berhak menghapus draft', error: 'Insufficient permissions' }, { status: 403 })
    const { id } = await params
    const existing = await prisma.proposal.findUnique({ where: { id }, select: { id: true, status: true, fileUrl: true, revisiBerikut: { select: { id: true }, take: 1 } } })
    if (!existing) return NextResponse.json({ success: false, data: null, message: 'Proposal tidak ditemukan', error: 'Not found' }, { status: 404 })
    if (existing.status !== 'DRAFT' || existing.revisiBerikut.length > 0) return NextResponse.json({ success: false, data: null, message: 'Proposal yang pernah dikirim atau memiliki riwayat revisi tidak dapat dihapus', error: 'History is immutable' }, { status: 409 })
    await prisma.proposal.delete({ where: { id, status: 'DRAFT' } })
    if (existing.fileUrl?.startsWith('proposal/')) {
      await proposalStorage.delete(existing.fileUrl).catch((error: unknown) => console.error('[proposal:delete] gagal menghapus lampiran:', error))
    }
    return NextResponse.json({ success: true, data: null, message: 'Draft berhasil dihapus', error: null })
  } catch (error) {
    console.error('[proposal:delete] gagal:', error)
    return NextResponse.json({ success: false, data: null, message: 'Terjadi kesalahan pada server', error: 'Internal server error' }, { status: 500 })
  }
}
