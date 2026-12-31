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


let admin: ReturnType<typeof makeClient>

let operator: ReturnType<typeof makeClient>
let bendahara: ReturnType<typeof makeClient>
let kegiatanId = ''
let rabId = ''
const item = { namaItem: 'Pipa PVC 4"', kategori: 'MATERIAL', volume: 10, satuan: 'roll', hargaSatuan: 450000, jumlah: 1 }

before(async () => {
  admin = makeClient(); operator = makeClient(); bendahara = makeClient()
  await admin.login('admin@example.com')
  await operator.login('operator@example.com')
  await bendahara.login('bendahara@example.com')
  const k = await prisma.kegiatan.findFirst({ select: { id: true } })
  assert.ok(k); kegiatanId = k.id
})
after(async () => { await prisma.$disconnect() })

describe('Menu 6 RAB', () => {
  it('tamu ditolak 401', async () => {
    const guest = makeClient()
    assert.equal((await guest.json('/api/rab', 'GET')).response.status, 401)
    assert.equal((await guest.json('/api/rab', 'POST', {})).response.status, 401)
  })
  it('bendahara read-only: baca 200, buat 403', async () => {
    assert.equal((await bendahara.json('/api/rab', 'GET')).response.status, 200)
    assert.equal((await bendahara.json('/api/rab', 'POST', { kegiatanId, judul: 'RAB Uji', items: [item] })).response.status, 403)
  })
  it('operator membuat RAB, jumlah dihitung server', async () => {
    const r = await operator.json('/api/rab', 'POST', { kegiatanId, judul: `RAB Uji ${RUN}`, items: [item, { namaItem: 'Tenaga instalasi', kategori: 'TENAGA', volume: 2, satuan: 'paket', hargaSatuan: 1000000 }] })
    assert.equal(r.response.status, 201, r.text)
    const data = (r.json as { data: { id: string; kodeRab: string; total: string; rabItems: { jumlah: string }[] } }).data
    rabId = data.id
    assert.match(data.kodeRab, /^RAB-/)
    assert.equal(Number(data.rabItems[0].jumlah), 4500000)
    assert.equal(Number(data.total), 6500000)
  })
  it('validasi: item kosong dan volume negatif 400', async () => {
    assert.equal((await operator.json('/api/rab', 'POST', { kegiatanId, judul: 'RAB X', items: [] })).response.status, 400)
    assert.equal((await operator.json('/api/rab', 'POST', { kegiatanId, judul: 'RAB X', items: [{ ...item, volume: -1 }] })).response.status, 400)
  })
  it('operator tidak bisa approve; revisi tanpa alasan 400', async () => {
    assert.equal((await operator.json(`/api/rab/${rabId}`, 'PUT', { status: 'APPROVED' })).response.status, 403)
    assert.equal((await admin.json(`/api/rab/${rabId}`, 'PUT', { status: 'REVISION' })).response.status, 400)
  })
  it('admin minta revisi, operator edit kembali ke DRAFT', async () => {
    const r = await admin.json(`/api/rab/${rabId}`, 'PUT', { status: 'REVISION', catatanRevisi: 'Harga pipa perlu survei ulang' })
    assert.equal(r.response.status, 200, r.text)
    const e = await operator.json(`/api/rab/${rabId}`, 'PUT', { items: [{ ...item, hargaSatuan: 500000 }] })
    assert.equal(e.response.status, 200, e.text)
    const data = (e.json as { data: { status: string; total: string } }).data
    assert.equal(data.status, 'DRAFT')
    assert.equal(Number(data.total), 5000000)
  })
  it('approve mengunci RAB dan menjadikan total target dana kegiatan', async () => {
    const r = await admin.json(`/api/rab/${rabId}`, 'PUT', { status: 'APPROVED' })
    assert.equal(r.response.status, 200, r.text)
    const kegiatan = await prisma.kegiatan.findUnique({ where: { id: kegiatanId }, select: { targetDana: true } })
    assert.equal(Number(kegiatan?.targetDana), 5000000)
    assert.equal((await operator.json(`/api/rab/${rabId}`, 'PUT', { judul: 'Ubah' })).response.status, 409)
    assert.equal((await admin.json(`/api/rab/${rabId}`, 'DELETE')).response.status, 409)
  })
  it('buat revisi dari RAB approved menghasilkan draft baru', async () => {
    const r = await operator.json(`/api/rab/${rabId}/revisi`, 'POST')
    assert.equal(r.response.status, 201, r.text)
    const data = (r.json as { data: { id: string; status: string; judul: string } }).data
    assert.equal(data.status, 'DRAFT')
    assert.match(data.judul, /Revisi/)
    assert.equal((await operator.json(`/api/rab/${data.id}`, 'DELETE')).response.status, 200)
  })
})
