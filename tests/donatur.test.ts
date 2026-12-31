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
let donaturId = ''
const email = `uji-${RUN}@example.com`

before(async () => {
  admin = makeClient(); operator = makeClient(); bendahara = makeClient()
  await admin.login('admin@example.com')
  await operator.login('operator@example.com')
  await bendahara.login('bendahara@example.com')
})
after(async () => { await prisma.$disconnect() })

describe('Menu 7 Master Donatur', () => {
  it('tamu 401, operator boleh baca tapi tidak menulis', async () => {
    assert.equal((await makeClient().json('/api/donatur', 'GET')).response.status, 401)
    assert.equal((await operator.json('/api/donatur', 'GET')).response.status, 200)
    assert.equal((await operator.json('/api/donatur', 'POST', { nama: 'Uji Operator' })).response.status, 403)
  })
  it('bendahara membuat donatur, phone dinormalisasi 62', async () => {
    const r = await bendahara.json('/api/donatur', 'POST', { nama: `Donatur Uji ${RUN}`, email, phone: '0812-9999-0001' })
    assert.equal(r.response.status, 201, r.text)
    const data = (r.json as { data: { id: string; phone: string } }).data
    donaturId = data.id
    assert.equal(data.phone, '6281299990001')
  })
  it('duplikat email/phone 409, nama sama boleh', async () => {
    assert.equal((await admin.json('/api/donatur', 'POST', { nama: 'Lain', email })).response.status, 409)
    assert.equal((await admin.json('/api/donatur', 'POST', { nama: 'Lain', phone: '+62 812 9999 0001' })).response.status, 409)
    const ok = await admin.json('/api/donatur', 'POST', { nama: `Donatur Uji ${RUN}` })
    assert.equal(ok.response.status, 201, ok.text)
    const id2 = (ok.json as { data: { id: string } }).data.id
    assert.equal((await admin.json(`/api/donatur/${id2}`, 'DELETE')).response.status, 200)
  })
  it('validasi email dan phone tidak valid 400', async () => {
    assert.equal((await admin.json('/api/donatur', 'POST', { nama: 'X Y', email: 'bukan-email' })).response.status, 400)
    assert.equal((await admin.json('/api/donatur', 'POST', { nama: 'X Y', phone: '123' })).response.status, 400)
  })
  it('agregat total terverifikasi dan delete guard', async () => {
    const kegiatan = await prisma.kegiatan.findFirst({ select: { id: true } })
    assert.ok(kegiatan)
    await prisma.donasi.create({ data: { kegiatanId: kegiatan.id, donaturId, namaDonatur: 'Uji', nominal: 750000, metode: 'TRANSFER', status: 'VERIFIED' } })
    await prisma.donasi.create({ data: { kegiatanId: kegiatan.id, donaturId, namaDonatur: 'Uji', nominal: 250000, metode: 'QRIS', status: 'PENDING' } })
    const r = await operator.json(`/api/donatur/${donaturId}`, 'GET')
    assert.equal(r.response.status, 200, r.text)
    const data = (r.json as { data: { totalVerified: number; donasis: unknown[] } }).data
    assert.equal(data.totalVerified, 750000)
    assert.equal(data.donasis.length, 2)
    assert.equal((await admin.json(`/api/donatur/${donaturId}`, 'DELETE')).response.status, 409)
    assert.equal((await bendahara.json(`/api/donatur/${donaturId}`, 'DELETE')).response.status, 403)
  })
})
