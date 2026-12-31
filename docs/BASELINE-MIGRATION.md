# Baseline Migration Prisma

Status per 2026-12-31:

- `prisma/migrations/` baru berisi satu migration: `20261029000000_proposal_versions`.
- Database lokal utama `pipanisasi_bahagia` masih kosong (0 tabel, tanpa `_prisma_migrations`),
  jadi belum ada baseline yang perlu ditandai di mesin ini.
- Database test `pipanisasi_bahagia_test` disiapkan dengan `prisma db push` + seed lewat
  `npm run test:db:setup`; jangan pakai database test sebagai bukti migration deploy.

## Keputusan

1. Lingkungan baru/kosong: buat schema dari migration, bukan `db push`.
   Karena migration pertama hanya mengubah tabel proposal yang sudah ada, schema awal
   harus dibaseline dulu sebelum `migrate deploy` pertama.
2. Lingkungan yang sudah punya tabel tetapi belum punya `_prisma_migrations`
   (kasus P3005): jangan jalankan `migrate deploy` langsung.

## Prosedur baseline untuk database existing

```bash
# 1. Backup dulu, lalu bandingkan schema database dengan schema.prisma
npx prisma migrate diff \
  --from-url "$DATABASE_URL" \
  --to-schema-datamodel prisma/schema.prisma \
  --script > /tmp/diff.sql   # tinjau manual; harus kosong / hanya selisih yang disengaja

# 2. Bila schema sudah sama dengan schema.prisma, tandai migration sebagai applied
npx prisma migrate resolve --applied 20261029000000_proposal_versions

# 3. Verifikasi
npx prisma migrate status
```

Bila diff tidak kosong, selesaikan selisihnya lewat migration baru yang ditinjau manual,
bukan dengan menandai applied. Prosedur ini butuh persetujuan operator database tujuan
sebelum dijalankan di server mana pun.
