import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { PrismaClient } from '@prisma/client'
import { generateProposalPDF } from '../src/lib/proposal-pdf'

const BASE = process.env.TEST_BASE_URL ?? 'http://localhost:3001'
const RUN = randomUUID().slice(0, 8)
const prisma = new PrismaClient()

type Json = Record<string, unknown> | null

function makeClient() {
  const cookies = new Map<string, string>()
  const keepCookies = (response: Response) => {
    for (const raw of response.headers.getSetCookie()) {
      const [pair] = raw.split(';')
      const sep = pair.indexOf('=')
      if (sep > 0) cookies.set(pair.slice(0, sep), pair.slice(sep + 1))
    }
  }
  const request = async (path: string, init: RequestInit = {}) => {
    const cookie = [...cookies].map(([k, v]) => `${k}=${v}`).join('; ')
    const response = await fetch(`${BASE}${path}`, {
      ...init,
      headers: { ...(init.headers ?? {}), ...(cookie ? { cookie } : {}) },
      redirect: 'manual',
    })
    keepCookies(response)
    const text = await response.text()
    let json: Json = null
    try { json = JSON.parse(text) as Json } catch { /* File response */ }
    return { response, text, json }
  }
  const login = async (email: string) => {
    const csrf = await request('/api/auth/csrf')
    const token = (csrf.json as { csrfToken?: string } | null)?.csrfToken
    assert.ok(token, 'csrf token harus tersedia')
    return request('/api/auth/callback/credentials', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ csrfToken: token, email, password: 'password123', callbackUrl: '/dashboard' }),
    })
  }
  const json = (path: string, method: string, body?: unknown) => request(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  return { request, login, json }
}

interface ApiProposal { id: string; kegiatanId: string; versi: number; status: string; judul: string; isi: string; rabId: string | null; rabSnapshot: { total: number } | null; revisiDariId: string | null; reviewNote: string | null; fileUrl: string | null }

let admin: ReturnType<typeof makeClient>
let operator: ReturnType<typeof makeClient>
let bendahara: ReturnType<typeof makeClient>
let adminId = ''
const kegiatanIds: string[] = []
const rabIds: string[] = []
const storageKeys: string[] = []

async function buatKegiatan(suffix: string) {
  const kegiatan = await prisma.kegiatan.create({
    data: {
      kodeKegiatan: `PT-${RUN}-${suffix}`,
      namaKegiatan: `Uji Proposal ${RUN} ${suffix}`,
      slug: `uji-proposal-${RUN}-${suffix}`,
      jenisKegiatan: 'PIPANISASI',
      createdBy: adminId,
      lokasi: 'Lokasi uji',
    },
  })
  kegiatanIds.push(kegiatan.id)
  return kegiatan
}

const payload = (kegiatanId: string, extra: Record<string, unknown> = {}) => ({
  kegiatanId,
  judul: `Proposal Uji ${RUN}`,
  isi: 'Proposal pengadaan air bersih untuk warga dan rencana pelaksanaan kegiatan.',
  ...extra,
})

async function upload(client: ReturnType<typeof makeClient>, id: string, file: File) {
  const form = new FormData()
  form.set('file', file)
  return client.request(`/api/proposal/${id}/file`, { method: 'POST', body: form })
}

describe('Modul Proposal Kegiatan (E2E; database terisolasi)', () => {
  before(async () => {
    await prisma.$connect()
    const health = await fetch(`${BASE}/auth/login`)
    assert.ok(health.ok, `Server test ${BASE} harus berjalan`)
    const user = await prisma.user.findUnique({ where: { email: 'admin@example.com' }, select: { id: true } })
    assert.ok(user)
    adminId = user.id
    admin = makeClient(); operator = makeClient(); bendahara = makeClient()
    assert.equal((await admin.login('admin@example.com')).response.status, 302)
    assert.equal((await operator.login('operator@example.com')).response.status, 302)
    assert.equal((await bendahara.login('bendahara@example.com')).response.status, 302)
  })

  after(async () => {
    const proposals = await prisma.proposal.findMany({ where: { kegiatanId: { in: kegiatanIds } }, select: { fileUrl: true } })
    for (const proposal of proposals) if (proposal.fileUrl?.startsWith('proposal/')) storageKeys.push(proposal.fileUrl)
    await prisma.proposal.deleteMany({ where: { kegiatanId: { in: kegiatanIds } } })
    await prisma.rab.deleteMany({ where: { id: { in: rabIds } } })
    await prisma.kegiatan.deleteMany({ where: { id: { in: kegiatanIds } } })
    const { proposalStorage } = await import('../src/lib/proposal-storage')
    await Promise.all(storageKeys.map((key) => proposalStorage.delete(key)))
    await prisma.$disconnect()
  })

  it('menolak tamu untuk daftar, detail, mutasi, dan unduh lampiran', async () => {
    const activity = await buatKegiatan('guest')
    const created = await admin.json('/api/proposal', 'POST', payload(activity.id))
    assert.equal(created.response.status, 201)
    const id = (created.json as { data: ApiProposal }).data.id
    assert.equal((await bendahara.request(`/api/proposal/${id}`)).response.status, 200)
    assert.equal((await bendahara.json(`/api/proposal/${id}`, 'PUT', { judul: 'Akses lintas role' })).response.status, 403)
    const requests = await Promise.all([
      fetch(`${BASE}/api/proposal`), fetch(`${BASE}/api/proposal/${id}`),
      fetch(`${BASE}/api/proposal/${id}/file`),
      fetch(`${BASE}/api/proposal/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ judul: 'ubah' }) }),
      fetch(`${BASE}/api/proposal/${id}`, { method: 'DELETE' }),
    ])
    for (const response of requests) assert.equal(response.status, 401)
  })

  it('validasi field wajib, hubungan kegiatan, dan RAB lintas kegiatan', async () => {
    const activity = await buatKegiatan('relation-a')
    const other = await buatKegiatan('relation-b')
    const rab = await prisma.rab.create({ data: { kegiatanId: other.id, kodeRab: `RAB-${RUN}-cross`, judul: 'RAB silang', total: 5000 } })
    rabIds.push(rab.id)

    const empty = await admin.json('/api/proposal', 'POST', { kegiatanId: activity.id, judul: '', isi: '' })
    assert.equal(empty.response.status, 400)
    const missingActivity = await admin.json('/api/proposal', 'POST', payload(randomUUID()))
    assert.equal(missingActivity.response.status, 404)
    const crossRab = await admin.json('/api/proposal', 'POST', payload(activity.id, { rabId: rab.id }))
    assert.equal(crossRab.response.status, 400)
    const unauthorizedRole = await bendahara.json('/api/proposal', 'POST', payload(activity.id))
    assert.equal(unauthorizedRole.response.status, 403)
  })

  it('membuat dan mengubah draft, menolak transisi status tidak valid', async () => {
    const activity = await buatKegiatan('crud')
    const created = await operator.json('/api/proposal', 'POST', payload(activity.id))
    assert.equal(created.response.status, 201)
    const proposal = (created.json as { data: ApiProposal }).data
    assert.equal(proposal.versi, 1)
    assert.equal(proposal.status, 'DRAFT')
    assert.equal(proposal.kegiatanId, activity.id)

    const edit = await operator.json(`/api/proposal/${proposal.id}`, 'PUT', { judul: `Proposal Edit ${RUN}` })
    assert.equal(edit.response.status, 200)
    assert.equal((edit.json as { data: ApiProposal }).data.judul, `Proposal Edit ${RUN}`)
    const invalidTransition = await admin.json(`/api/proposal/${proposal.id}`, 'PUT', { status: 'APPROVED' })
    assert.equal(invalidTransition.response.status, 409)
    const deleteDraft = await operator.json(`/api/proposal/${proposal.id}`, 'DELETE')
    assert.equal(deleteDraft.response.status, 200)
  })

  it('transition review/approval/rejection mengikuti role dan mencatat reviewer', async () => {
    const activity = await buatKegiatan('workflow')
    const created = await operator.json('/api/proposal', 'POST', payload(activity.id))
    const proposal = (created.json as { data: ApiProposal }).data

    const approvedFromDraft = await admin.json(`/api/proposal/${proposal.id}`, 'PUT', { status: 'APPROVED' })
    assert.equal(approvedFromDraft.response.status, 409)
    const submit = await operator.json(`/api/proposal/${proposal.id}`, 'PUT', { status: 'SUBMITTED' })
    assert.equal(submit.response.status, 200)
    const operatorApprove = await operator.json(`/api/proposal/${proposal.id}`, 'PUT', { status: 'APPROVED' })
    assert.equal(operatorApprove.response.status, 403)
    const editSubmitted = await operator.json(`/api/proposal/${proposal.id}`, 'PUT', { judul: 'Tidak boleh diedit' })
    assert.equal(editSubmitted.response.status, 409)
    const approve = await admin.json(`/api/proposal/${proposal.id}`, 'PUT', { status: 'APPROVED' })
    assert.equal(approve.response.status, 200)
    assert.equal((approve.json as { data: ApiProposal }).data.status, 'APPROVED')
    assert.equal((await prisma.proposal.findUnique({ where: { id: proposal.id } }))?.reviewedBy, adminId)
    assert.equal((await admin.json(`/api/proposal/${proposal.id}`, 'DELETE')).response.status, 409)

    const rejectionActivity = await buatKegiatan('reject')
    const draft = await operator.json('/api/proposal', 'POST', payload(rejectionActivity.id))
    const rejectId = (draft.json as { data: ApiProposal }).data.id
    assert.equal((await operator.json(`/api/proposal/${rejectId}`, 'PUT', { status: 'SUBMITTED' })).response.status, 200)
    assert.equal((await admin.json(`/api/proposal/${rejectId}`, 'PUT', { status: 'REJECTED' })).response.status, 400)
    const rejected = await admin.json(`/api/proposal/${rejectId}`, 'PUT', { status: 'REJECTED', reviewNote: 'Perlu rincian biaya lebih lengkap.' })
    assert.equal(rejected.response.status, 200)
    assert.equal((rejected.json as { data: ApiProposal }).data.reviewNote, 'Perlu rincian biaya lebih lengkap.')
  })

  it('revisi versi baru mempertahankan histori dan snapshot RAB', async () => {
    const activity = await buatKegiatan('revision')
    const rab = await prisma.rab.create({
      data: { kegiatanId: activity.id, kodeRab: `RAB-${RUN}-snap`, judul: 'Anggaran awal', total: 700000, rabItems: { create: [{ namaItem: 'Pipa PVC', kategori: 'MATERIAL', volume: 10, satuan: 'batang', hargaSatuan: 70000, jumlah: 700000 }] } },
    })
    rabIds.push(rab.id)
    const draft = await operator.json('/api/proposal', 'POST', payload(activity.id, { rabId: rab.id }))
    assert.equal(draft.response.status, 201)
    const first = (draft.json as { data: ApiProposal }).data
    assert.equal(first.rabSnapshot?.total, 700000)
    assert.equal((await operator.json(`/api/proposal/${first.id}`, 'PUT', { status: 'SUBMITTED' })).response.status, 200)
    assert.equal((await admin.json(`/api/proposal/${first.id}`, 'PUT', { status: 'APPROVED' })).response.status, 200)

    await prisma.rab.update({ where: { id: rab.id }, data: { total: 990000 } })
    const revisions = await Promise.all([
      operator.json(`/api/proposal/${first.id}/revisi`, 'POST'),
      operator.json(`/api/proposal/${first.id}/revisi`, 'POST'),
    ])
    assert.deepEqual(revisions.map((result) => result.response.status).sort(), [201, 409])
    const revised = (revisions.find((result) => result.response.status === 201)?.json as { data: ApiProposal }).data
    assert.equal(revised.versi, 2)
    assert.equal(revised.revisiDariId, first.id)
    assert.equal(revised.status, 'DRAFT')
    assert.equal(revised.rabSnapshot?.total, 700000)
    assert.equal((await prisma.proposal.findUnique({ where: { id: first.id } }))?.status, 'APPROVED')
    const detail = await operator.request(`/api/proposal/${first.id}`)
    assert.equal(detail.response.status, 200)
    assert.equal(((detail.json as { data: { revisiBerikut: { versi: number }[] } }).data.revisiBerikut)[0]?.versi, 2)
  })

  it('upload valid PDF, menolak MIME/signature/ukuran, unduh privat', async () => {
    const activity = await buatKegiatan('files')
    const created = await operator.json('/api/proposal', 'POST', payload(activity.id))
    const id = (created.json as { data: ApiProposal }).data.id
    const badType = await upload(operator, id, new File(['not pdf'], 'malware.txt', { type: 'application/pdf' }))
    assert.equal(badType.response.status, 400)
    const badSignature = await upload(operator, id, new File(['plain text'], 'fake.pdf', { type: 'application/pdf' }))
    assert.equal(badSignature.response.status, 400)
    const badTrailer = await upload(operator, id, new File(['%PDF-1.4\nnot a complete PDF'], 'unfinished.pdf', { type: 'application/pdf' }))
    assert.equal(badTrailer.response.status, 400)
    const tooLarge = await upload(operator, id, new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'large.pdf', { type: 'application/pdf' }))
    assert.equal(tooLarge.response.status, 400)

    const bytes = new TextEncoder().encode('%PDF-1.4\n1 0 obj<<>>endobj\n%%EOF')
    const valid = await upload(operator, id, new File([bytes], 'valid.pdf', { type: 'application/pdf' }))
    assert.equal(valid.response.status, 201)
    const stored = await prisma.proposal.findUnique({ where: { id }, select: { fileUrl: true } })
    const fileKey = stored?.fileUrl
    assert.ok(fileKey?.startsWith('proposal/'))
    const noSession = await fetch(`${BASE}/api/proposal/${id}/file`)
    assert.equal(noSession.status, 401)
    const downloaded = await admin.request(`/api/proposal/${id}/file`)
    assert.equal(downloaded.response.status, 200)
    assert.equal(downloaded.response.headers.get('content-type'), 'application/pdf')
    assert.equal(downloaded.text.startsWith('%PDF-1.4'), true)
    if (!fileKey) throw new Error('Kunci lampiran tidak tersimpan')
    storageKeys.push(fileKey)
    assert.equal((await operator.json(`/api/proposal/${id}`, 'PUT', { status: 'SUBMITTED' })).response.status, 200)
    assert.equal((await upload(operator, id, new File([bytes], 'later.pdf', { type: 'application/pdf' }))).response.status, 409)
  })

  it('ekspor menghasilkan PDF berdasarkan object versi yang dipilih', () => {
    const document = generateProposalPDF({
      id: 'test-v2', versi: 2, judul: 'Rencana air bersih versi dua', isi: 'Narasi khusus versi kedua untuk kebutuhan warga.',
      status: 'APPROVED', createdAt: '2026-10-29T00:00:00.000Z',
      kegiatan: { namaKegiatan: 'Kegiatan PDF', kodeKegiatan: 'PDF-02', lokasi: 'Boyolali', tanggalMulai: null, tanggalSelesai: null },
      rabSnapshot: { kodeRab: 'RAB-PDF', judul: 'RAB snapshot', total: 12000, items: [{ namaItem: 'Pipa', volume: 2, satuan: 'batang', jumlah: 12000 }] },
    })
    const output = new Uint8Array(document.output('arraybuffer'))
    assert.ok(output.length > 1000)
    assert.equal(new TextDecoder().decode(output.slice(0, 5)), '%PDF-')
  })
})
