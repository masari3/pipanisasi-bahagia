import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { auth } from '@/lib/auth'
import { proposalStorage } from '@/lib/proposal-storage'

export const runtime = 'nodejs'
const MAX_FILE_SIZE = 10 * 1024 * 1024
const penyusun = new Set(['SUPER_ADMIN', 'ADMIN', 'OPERATOR'])

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth()
    if (!session?.user) return NextResponse.json({ success: false, message: 'Silakan masuk', error: 'Authentication required' }, { status: 401 })
    if (!penyusun.has(session.user.role ?? '')) return NextResponse.json({ success: false, message: 'Anda tidak berhak mengunggah lampiran', error: 'Insufficient permissions' }, { status: 403 })
    const { id } = await params
    const proposal = await prisma.proposal.findUnique({ where: { id }, select: { id: true, status: true, fileUrl: true, updatedAt: true } })
    if (!proposal) return NextResponse.json({ success: false, message: 'Proposal tidak ditemukan', error: 'Not found' }, { status: 404 })
    if (proposal.status !== 'DRAFT') return NextResponse.json({ success: false, message: 'Lampiran hanya dapat diubah pada draft', error: 'Invalid status transition' }, { status: 409 })

    const formData = await request.formData()
    const part = formData.get('file')
    if (!(part instanceof File)) return NextResponse.json({ success: false, message: 'Pilih berkas PDF', error: 'Validation error' }, { status: 400 })
    if (!part.name.toLowerCase().endsWith('.pdf') || part.type !== 'application/pdf') return NextResponse.json({ success: false, message: 'Lampiran harus PDF (.pdf)', error: 'Validation error' }, { status: 400 })
    if (part.size <= 0 || part.size > MAX_FILE_SIZE) return NextResponse.json({ success: false, message: 'Ukuran PDF harus 1 byte hingga 10 MB', error: 'Validation error' }, { status: 400 })
    const bytes = new Uint8Array(await part.arrayBuffer())
    const signature = new TextDecoder().decode(bytes.subarray(0, 5))
    const trailerStart = Math.max(0, bytes.length - 1024)
    const trailer = new TextDecoder().decode(bytes.subarray(trailerStart)).trimEnd()
    if (signature !== '%PDF-' || !trailer.endsWith('%%EOF')) return NextResponse.json({ success: false, message: 'Isi berkas bukan PDF yang valid', error: 'Validation error' }, { status: 400 })

    const key = await proposalStorage.put(bytes)
    const changed = await prisma.proposal.updateMany({ where: { id, status: 'DRAFT', updatedAt: proposal.updatedAt }, data: { fileUrl: key } })
    if (changed.count !== 1) {
      await proposalStorage.delete(key)
      return NextResponse.json({ success: false, message: 'Proposal berubah saat unggah. Muat ulang dan coba lagi.', error: 'Concurrent update' }, { status: 409 })
    }
    if (proposal.fileUrl?.startsWith('proposal/')) await proposalStorage.delete(proposal.fileUrl).catch((error: unknown) => console.error('[proposal:file] gagal menghapus lampiran lama:', error))
    return NextResponse.json({ success: true, data: { hasFile: true }, message: 'Lampiran berhasil diunggah', error: null }, { status: 201 })
  } catch (error) {
    console.error('[proposal:file:upload] gagal:', error)
    return NextResponse.json({ success: false, message: 'Terjadi kesalahan saat mengunggah lampiran', error: 'Internal server error' }, { status: 500 })
  }
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth()
    if (!session?.user) return NextResponse.json({ success: false, message: 'Silakan masuk', error: 'Authentication required' }, { status: 401 })
    const { id } = await params
    const proposal = await prisma.proposal.findUnique({ where: { id }, select: { id: true, versi: true, judul: true, fileUrl: true } })
    if (!proposal || !proposal.fileUrl) return NextResponse.json({ success: false, message: 'Lampiran tidak ditemukan', error: 'Not found' }, { status: 404 })
    if (!proposal.fileUrl.startsWith('proposal/')) return NextResponse.json({ success: false, message: 'Lampiran lama tidak tersedia melalui unduhan privat', error: 'Not found' }, { status: 404 })
    const bytes = await proposalStorage.get(proposal.fileUrl)
    const filename = `proposal-${proposal.id}-v${proposal.versi}.pdf`
    return new Response(new Uint8Array(bytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Length': String(bytes.byteLength),
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') {
      return NextResponse.json({ success: false, message: 'File lampiran tidak ditemukan', error: 'Not found' }, { status: 404 })
    }
    console.error('[proposal:file:download] gagal:', error)
    return NextResponse.json({ success: false, message: 'Lampiran tidak dapat diunduh', error: 'Internal server error' }, { status: 500 })
  }
}
