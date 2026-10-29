import { Prisma } from '@prisma/client'
import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { auth } from '@/lib/auth'

const penyusun = new Set(['SUPER_ADMIN', 'ADMIN', 'OPERATOR'])

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ success: false, data: null, message: 'Silakan masuk', error: 'Authentication required' }, { status: 401 })
  if (!penyusun.has(session.user.role ?? '')) return NextResponse.json({ success: false, data: null, message: 'Anda tidak berhak membuat revisi', error: 'Insufficient permissions' }, { status: 403 })
  const { id } = await params

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const created = await prisma.$transaction(async (tx) => {
        const previous = await tx.proposal.findUnique({ where: { id } })
        if (!previous) return { kind: 'missing' as const }
        if (previous.status !== 'APPROVED' && previous.status !== 'REJECTED') return { kind: 'locked' as const }
        const priorRevision = await tx.proposal.findFirst({ where: { revisiDariId: previous.id }, select: { id: true } })
        if (priorRevision) return { kind: 'exists' as const }
        const latest = await tx.proposal.findFirst({ where: { kegiatanId: previous.kegiatanId }, orderBy: { versi: 'desc' }, select: { versi: true } })
        const revision = await tx.proposal.create({
          data: {
            kegiatanId: previous.kegiatanId,
            versi: (latest?.versi ?? previous.versi) + 1,
            revisiDariId: previous.id,
            rabId: previous.rabId,
            rabSnapshot: previous.rabSnapshot ?? Prisma.JsonNull,
            judul: previous.judul,
            isi: previous.isi,
            status: 'DRAFT',
          },
        })
        return { kind: 'created' as const, revision }
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })

      if (created.kind === 'missing') return NextResponse.json({ success: false, data: null, message: 'Proposal tidak ditemukan', error: 'Not found' }, { status: 404 })
      if (created.kind === 'locked') return NextResponse.json({ success: false, data: null, message: 'Revisi hanya dapat dibuat dari proposal yang sudah disetujui atau ditolak', error: 'Invalid status transition' }, { status: 409 })
      if (created.kind === 'exists') return NextResponse.json({ success: false, data: null, message: 'Versi ini sudah memiliki revisi. Gunakan versi terbaru.', error: 'Revision already exists' }, { status: 409 })
      return NextResponse.json({ success: true, data: created.revision, message: `Draft revisi versi ${created.revision.versi} berhasil dibuat`, error: null }, { status: 201 })
    } catch (error) {
      const retryable = error instanceof Prisma.PrismaClientKnownRequestError && (error.code === 'P2002' || error.code === 'P2034')
      if (retryable && attempt < 2) continue
      if (retryable) return NextResponse.json({ success: false, data: null, message: 'Revisi bersamaan terdeteksi. Muat ulang lalu coba lagi.', error: 'Concurrent revision' }, { status: 409 })
      console.error('[proposal:revision] gagal:', error)
      return NextResponse.json({ success: false, data: null, message: 'Terjadi kesalahan pada server', error: 'Internal server error' }, { status: 500 })
    }
  }
  return NextResponse.json({ success: false, data: null, message: 'Gagal membuat revisi', error: 'Concurrent revision' }, { status: 409 })
}
