import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  // Clean existing data
  await prisma.$executeRaw`TRUNCATE TABLE "activity_logs" CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "notifications" CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "laporans" CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "dokumentasis" CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "agendas" CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "pengeluarans" CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "donasis" CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "donaturs" CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "rab_items" CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "rabs" CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "proposals" CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "kegiatans" CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "user_roles" CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "role_permissions" CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "roles" CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "permissions" CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "media" CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "settings" CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "verification_tokens" CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "accounts" CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "sessions" CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE "users" CASCADE`;

  // Create Roles
  const roles = await Promise.all([
    prisma.role.create({ data: { name: 'SUPER_ADMIN', description: 'Akses seluruh sistem' } }),
    prisma.role.create({ data: { name: 'ADMIN', description: 'Mengelola kegiatan dan operasional' } }),
    prisma.role.create({ data: { name: 'BENDAHARA', description: 'Mengelola keuangan' } }),
    prisma.role.create({ data: { name: 'OPERATOR', description: 'Input kegiatan dan dokumentasi' } }),
    prisma.role.create({ data: { name: 'DONATUR', description: 'Melihat kegiatan dan riwayat donasi' } }),
  ]);

  // Create Permissions
  const permissions = await Promise.all([
    prisma.permission.create({ data: { name: 'manage_users', description: 'Mengelola pengguna', module: 'users' } }),
    prisma.permission.create({ data: { name: 'manage_roles', description: 'Mengelola role', module: 'roles' } }),
    prisma.permission.create({ data: { name: 'manage_kegiatan', description: 'Mengelola kegiatan', module: 'kegiatan' } }),
    prisma.permission.create({ data: { name: 'manage_proposal', description: 'Mengelola proposal', module: 'proposal' } }),
    prisma.permission.create({ data: { name: 'manage_rab', description: 'Mengelola RAB', module: 'rab' } }),
    prisma.permission.create({ data: { name: 'manage_donasi', description: 'Mengelola donasi', module: 'donasi' } }),
    prisma.permission.create({ data: { name: 'verify_donasi', description: 'Verifikasi donasi', module: 'donasi' } }),
    prisma.permission.create({ data: { name: 'manage_pengeluaran', description: 'Mengelola pengeluaran', module: 'pengeluaran' } }),
    prisma.permission.create({ data: { name: 'verify_pengeluaran', description: 'Verifikasi pengeluaran', module: 'pengeluaran' } }),
    prisma.permission.create({ data: { name: 'manage_agenda', description: 'Mengelola agenda', module: 'agenda' } }),
    prisma.permission.create({ data: { name: 'manage_dokumentasi', description: 'Mengelola dokumentasi', module: 'dokumentasi' } }),
    prisma.permission.create({ data: { name: 'manage_laporan', description: 'Mengelola laporan', module: 'laporan' } }),
    prisma.permission.create({ data: { name: 'view_reports', description: 'Melihat laporan', module: 'reports' } }),
    prisma.permission.create({ data: { name: 'manage_settings', description: 'Mengelola pengaturan', module: 'settings' } }),
    prisma.permission.create({ data: { name: 'allow_negative_balance', description: 'Izinkan saldo negatif', module: 'finance' } }),
  ]);

  // Assign permissions to roles
  const superAdminPerms = permissions.map(p => p.id);
  const adminPerms = permissions.filter(p => !['manage_users', 'manage_roles', 'manage_settings'].includes(p.name)).map(p => p.id);
  const bendaharaPerms = permissions.filter(p => ['manage_donasi', 'verify_donasi', 'manage_pengeluaran', 'verify_pengeluaran', 'view_reports', 'allow_negative_balance'].includes(p.name)).map(p => p.id);
  const operatorPerms = permissions.filter(p => ['manage_kegiatan', 'manage_agenda', 'manage_dokumentasi', 'view_reports'].includes(p.name)).map(p => p.id);
  const donaturPerms = permissions.filter(p => ['view_reports'].includes(p.name)).map(p => p.id);

  // Assign role permissions
  for (const permId of superAdminPerms) {
    await prisma.rolePermission.create({ data: { roleId: roles[0].id, permissionId: permId } });
  }
  for (const permId of adminPerms) {
    await prisma.rolePermission.create({ data: { roleId: roles[1].id, permissionId: permId } });
  }
  for (const permId of bendaharaPerms) {
    await prisma.rolePermission.create({ data: { roleId: roles[2].id, permissionId: permId } });
  }
  for (const permId of operatorPerms) {
    await prisma.rolePermission.create({ data: { roleId: roles[3].id, permissionId: permId } });
  }
  for (const permId of donaturPerms) {
    await prisma.rolePermission.create({ data: { roleId: roles[4].id, permissionId: permId } });
  }

  // Create Users
  const hashedPassword = await bcrypt.hash('password123', 12);
  
  const superAdmin = await prisma.user.create({
    data: {
      name: 'Super Admin',
      email: 'admin@example.com',
      password: hashedPassword,
      phone: '081234567890',
      isActive: true,
    }
  });

  const bendahara = await prisma.user.create({
    data: {
      name: 'Bendahara Utama',
      email: 'bendahara@example.com',
      password: hashedPassword,
      phone: '081234567891',
      isActive: true,
    }
  });

  const operator = await prisma.user.create({
    data: {
      name: 'Operator Lapangan',
      email: 'operator@example.com',
      password: hashedPassword,
      phone: '081234567892',
      isActive: true,
    }
  });

  // Assign roles to users
  await prisma.userRole.create({ data: { userId: superAdmin.id, roleId: roles[0].id } });
  await prisma.userRole.create({ data: { userId: bendahara.id, roleId: roles[2].id } });
  await prisma.userRole.create({ data: { userId: operator.id, roleId: roles[3].id } });

  // Create Kegiatan — data contoh realistis: nama deskriptif, target sesuai
  // lingkup pekerjaan, dan total keuangan dihitung dari transaksi di bawah
  // agar danaTerkumpul/totalPengeluaran/saldo selalu konsisten.
  const kegiatanData = [
    { kode: 'PB-0031', nama: 'Pipanisasi Air Bersih Dukuh Candi Krikil', slug: 'pipanisasi-dukuh-candi-krikil', jenis: 'PIPANISASI' as const, status: 'SELESAI' as const, lokasi: 'Dukuh Candi Krikil, Penggung', desa: 'Penggung', kecamatan: 'Boyolali', kabupaten: 'Boyolali', target: 48500000, terkumpulPct: 100, keluarPct: 96, penerima: 168, masjid: 2, kk: 47, pipa: 1250, mulai: '2026-03-02', selesai: '2026-05-30', sumber: 'Sumur Bor 60 m' },
    { kode: 'PB-0032', nama: 'Pipanisasi Air Bersih Dukuh Krajan', slug: 'pipanisasi-dukuh-krajan', jenis: 'PIPANISASI' as const, status: 'PELAKSANAAN' as const, lokasi: 'Dukuh Krajan, Penggung', desa: 'Penggung', kecamatan: 'Boyolali', kabupaten: 'Boyolali', target: 62000000, terkumpulPct: 83, keluarPct: 61, penerima: 214, masjid: 1, kk: 58, pipa: 1600, mulai: '2026-10-05', selesai: '2027-01-31', sumber: 'Sumur Bor 72 m' },
    { kode: 'PB-0033', nama: 'Sumur Bor Masjid Al Iman Sragen', slug: 'sumur-bor-masjid-al-iman-sragen', jenis: 'SUMUR' as const, status: 'PENGGALANGAN_DANA' as const, lokasi: 'Masjid Al Iman, Sragen Kota', desa: 'Sragen Kulon', kecamatan: 'Sragen', kabupaten: 'Sragen', target: 21500000, terkumpulPct: 46, keluarPct: 0, penerima: 320, masjid: 1, kk: 0, pipa: 0, mulai: '2027-01-11', selesai: '2027-02-27', sumber: 'Sumur Bor 48 m' },
    { kode: 'PB-0034', nama: 'Pipanisasi Air Bersih Dusun Ngemplak', slug: 'pipanisasi-dusun-ngemplak', jenis: 'PIPANISASI' as const, status: 'SELESAI' as const, lokasi: 'Dusun Ngemplak, Karangnongko', desa: 'Ngemplak', kecamatan: 'Karangnongko', kabupaten: 'Klaten', target: 54750000, terkumpulPct: 100, keluarPct: 94, penerima: 196, masjid: 2, kk: 54, pipa: 1450, mulai: '2026-05-04', selesai: '2026-08-29', sumber: 'Mata Air Pegunungan' },
    { kode: 'PB-0035', nama: 'Sumur Bor Musholla An Nur Dukuh Sawit', slug: 'sumur-bor-musholla-an-nur-sawit', jenis: 'SUMUR' as const, status: 'SELESAI' as const, lokasi: 'Dukuh Sawit, Ngemplak', desa: 'Sawahan', kecamatan: 'Ngemplak', kabupaten: 'Boyolali', target: 18750000, terkumpulPct: 100, keluarPct: 92, penerima: 145, masjid: 1, kk: 0, pipa: 0, mulai: '2026-06-08', selesai: '2026-07-25', sumber: 'Sumur Bor 42 m' },
    { kode: 'PB-0036', nama: 'Pipanisasi Air Bersih Kampung Tegalrejo', slug: 'pipanisasi-kampung-tegalrejo', jenis: 'PIPANISASI' as const, status: 'PENGGALANGAN_DANA' as const, lokasi: 'Kampung Tegalrejo, Gondangrejo', desa: 'Tubuhan', kecamatan: 'Gondangrejo', kabupaten: 'Karanganyar', target: 73800000, terkumpulPct: 37, keluarPct: 0, penerima: 265, masjid: 3, kk: 72, pipa: 1900, mulai: '2027-02-01', selesai: '2027-05-29', sumber: 'Sumur Bor 80 m' },
    { kode: 'PB-0037', nama: 'Pipanisasi Air Bersih Dukuh Banyuanyar', slug: 'pipanisasi-dukuh-banyuanyar', jenis: 'PIPANISASI' as const, status: 'PELAKSANAAN' as const, lokasi: 'Dukuh Banyuanyar, Ampel', desa: 'Banyuanyar', kecamatan: 'Ampel', kabupaten: 'Boyolali', target: 41900000, terkumpulPct: 91, keluarPct: 74, penerima: 152, masjid: 1, kk: 41, pipa: 1050, mulai: '2026-11-02', selesai: '2027-01-23', sumber: 'Sumur Bor 55 m' },
    { kode: 'PB-0038', nama: 'Sumur Bor Masjid Baiturrahman Gemolong', slug: 'sumur-bor-masjid-baiturrahman-gemolong', jenis: 'SUMUR' as const, status: 'PENGGALANGAN_DANA' as const, lokasi: 'Masjid Baiturrahman, Gemolong', desa: 'Gemolong', kecamatan: 'Gemolong', kabupaten: 'Sragen', target: 24300000, terkumpulPct: 22, keluarPct: 0, penerima: 410, masjid: 1, kk: 0, pipa: 0, mulai: '2027-03-01', selesai: '2027-04-17', sumber: 'Sumur Bor 54 m' },
  ];

  const donaturNames = ['MT Al Iman','Hamba Allah','Dekap','iRoom','SMB','Jamillah SAHL','Al Furqon','GSM Repair Group','Al Hidayah Sragen','Keluarga Bapak Haryanto','Majelis Taklim An Nur','Ibu Sri Wahyuni','Komunitas Sedekah Subuh','Bapak Andi Prasetyo','Yayasan Amal Sholeh','Ibu Ratna Dewi'];
  const donaturs = await Promise.all(donaturNames.map((nama, i) =>
    prisma.donatur.create({ data: { nama, email: `donatur${i + 1}@example.com`, phone: `0812345678${String(i + 1).padStart(2, '0')}` } })
  ));

  // Nominal donasi bervariasi seperti donatur nyata (bukan kelipatan seragam).
  const nominalPool = [50000, 75000, 100000, 150000, 200000, 250000, 300000, 500000, 750000, 1000000, 1500000, 2000000, 2500000, 3000000, 5000000, 7500000];
  const banks = ['BCA', 'Mandiri', 'BRI', 'BNI', 'BSI'];
  let trxCounter = 1;

  for (const [idx, k] of kegiatanData.entries()) {
    const kegiatan = await prisma.kegiatan.create({
      data: {
        kodeKegiatan: k.kode, namaKegiatan: k.nama, slug: k.slug, jenisKegiatan: k.jenis,
        deskripsi: k.jenis === 'SUMUR'
          ? `Pembangunan sumur bor untuk kebutuhan air bersih jamaah dan warga sekitar ${k.lokasi}.`
          : `Pembangunan jaringan pipa air bersih sepanjang ${k.pipa.toLocaleString('id-ID')} meter untuk ${k.kk} KK di ${k.lokasi}.`,
        latarBelakang: `Warga ${k.lokasi} selama ini mengandalkan sumur dangkal yang mengering di musim kemarau dan kualitas airnya kurang layak.`,
        tujuan: `Menyediakan akses air bersih yang layak dan berkelanjutan bagi ${k.penerima} penerima manfaat di ${k.lokasi}.`,
        lokasi: k.lokasi, alamat: `${k.lokasi}, ${k.kabupaten}, Jawa Tengah`,
        desa: k.desa, kecamatan: k.kecamatan, kabupaten: k.kabupaten, provinsi: 'Jawa Tengah',
        tanggalMulai: new Date(k.mulai), tanggalSelesai: new Date(k.selesai), status: k.status,
        targetDana: k.target, danaTerkumpul: 0, totalPengeluaran: 0, saldo: 0,
        jumlahPenerimaManfaat: k.penerima, jumlahMasjid: k.masjid, jumlahKk: k.kk,
        panjangPipa: k.pipa, sumberAir: k.sumber, createdBy: superAdmin.id,
      },
    });

    await prisma.proposal.create({
      data: {
        kegiatanId: kegiatan.id, judul: `Proposal ${k.nama}`,
        isi: `Proposal kegiatan ${k.nama} dengan target dana Rp${k.target.toLocaleString('id-ID')} untuk ${k.penerima} penerima manfaat.`,
        status: k.status === 'PENGGALANGAN_DANA' ? 'APPROVED' as const : 'APPROVED' as const,
        submittedAt: new Date(k.mulai), reviewedAt: new Date(k.mulai), reviewedBy: superAdmin.id,
      },
    });

    // RAB: item-item yang jumlahnya tepat sama dengan total RAB (= target).
    const rabItems = k.jenis === 'SUMUR'
      ? [
          { namaItem: 'Pengeboran sumur + casing PVC', kategori: 'MATERIAL' as const, volume: 1, satuan: 'paket', pct: 52 },
          { namaItem: 'Pompa submersible + panel', kategori: 'MATERIAL' as const, volume: 1, satuan: 'unit', pct: 18 },
          { namaItem: 'Tandon air 2.000 liter + menara', kategori: 'MATERIAL' as const, volume: 1, satuan: 'unit', pct: 14 },
          { namaItem: 'Instalasi listrik & pipa distribusi', kategori: 'TENAGA' as const, volume: 1, satuan: 'paket', pct: 9 },
          { namaItem: 'Transportasi & konsumsi relawan', kategori: 'TRANSPORTASI' as const, volume: 1, satuan: 'paket', pct: 4 },
          { namaItem: 'Cadangan tak terduga', kategori: 'LAINNYA' as const, volume: 1, satuan: 'paket', pct: 3 },
        ]
      : [
          { namaItem: 'Pipa PVC 3" & 4"', kategori: 'MATERIAL' as const, volume: Math.round(k.pipa / 70), satuan: 'roll', pct: 30 },
          { namaItem: 'Pengeboran sumber air', kategori: 'MATERIAL' as const, volume: 1, satuan: 'paket', pct: 24 },
          { namaItem: 'Tandon distribusi + pompa', kategori: 'MATERIAL' as const, volume: 1, satuan: 'unit', pct: 15 },
          { namaItem: 'Fitting, klep & sambungan rumah', kategori: 'MATERIAL' as const, volume: k.kk, satuan: 'titik', pct: 11 },
          { namaItem: 'Tenaga instalasi & penggalian', kategori: 'TENAGA' as const, volume: 1, satuan: 'paket', pct: 12 },
          { namaItem: 'Transportasi material', kategori: 'TRANSPORTASI' as const, volume: 6, satuan: 'trip', pct: 4 },
          { namaItem: 'Konsumsi relawan & cadangan', kategori: 'KONSUMSI' as const, volume: 1, satuan: 'paket', pct: 4 },
        ];
    let rabSisa = k.target;
    const rab = await prisma.rab.create({
      data: { kegiatanId: kegiatan.id, kodeRab: `RAB-${k.kode.slice(3)}`, judul: `RAB ${k.nama}`, total: k.target, status: 'APPROVED' as const },
    });
    for (const [i, item] of rabItems.entries()) {
      const jumlah = i === rabItems.length - 1 ? rabSisa : Math.round((k.target * item.pct) / 100 / 1000) * 1000;
      rabSisa -= jumlah;
      await prisma.rabItem.create({
        data: { rabId: rab.id, namaItem: item.namaItem, kategori: item.kategori, volume: item.volume, satuan: item.satuan, hargaSatuan: Math.round(jumlah / item.volume), jumlah },
      });
    }

    // Donasi: dipecah menjadi banyak transaksi kecil-besar hingga mencapai
    // persentase terkumpul; transaksi terakhir menyesuaikan sisa persis.
    const targetTerkumpul = Math.round((k.target * k.terkumpulPct) / 100 / 1000) * 1000;
    let terkumpul = 0; let dIdx = idx * 3;
    const mulaiMs = new Date(k.mulai).getTime();
    while (terkumpul < targetTerkumpul) {
      const sisa = targetTerkumpul - terkumpul;
      let nominal = nominalPool[(dIdx * 7 + idx) % nominalPool.length];
      if (nominal >= sisa) nominal = sisa;
      const donatur = donaturs[dIdx % donaturs.length];
      const tanggal = new Date(mulaiMs - 45 * 86400000 + dIdx * 5 * 86400000);
      await prisma.donasi.create({
        data: {
          kegiatanId: kegiatan.id, donaturId: donatur.id, namaDonatur: donatur.nama,
          tanggal, nominal, metode: dIdx % 5 === 4 ? 'QRIS' as const : 'TRANSFER' as const,
          bank: dIdx % 5 === 4 ? null : banks[dIdx % banks.length],
          status: 'VERIFIED' as const, verifiedAt: tanggal, verifiedBy: bendahara.id,
        },
      });
      terkumpul += nominal; dIdx++;
    }

    // Pengeluaran mengikuti item RAB secara bertahap hingga persentase keluar.
    const targetKeluar = Math.round((terkumpul * k.keluarPct) / 100 / 1000) * 1000;
    let keluar = 0;
    for (const [i, item] of rabItems.entries()) {
      if (keluar >= targetKeluar) break;
      const porsi = Math.round((k.target * item.pct) / 100 / 1000) * 1000;
      const nominal = Math.min(porsi, targetKeluar - keluar);
      if (nominal <= 0) continue;
      const tanggal = new Date(mulaiMs + (i * 12 + 7) * 86400000);
      await prisma.pengeluaran.create({
        data: {
          kegiatanId: kegiatan.id, tanggal,
          nomorTransaksi: `TRX-${String(trxCounter++).padStart(5, '0')}`,
          kategori: item.kategori === 'KONSUMSI' ? 'KONSUMSI' as const : item.kategori,
          deskripsi: item.namaItem, nominal,
          vendor: item.kategori === 'TENAGA' ? 'Tim instalasi lapangan' : 'Toko material setempat',
          status: 'VERIFIED' as const, verifiedAt: tanggal, verifiedBy: bendahara.id,
        },
      });
      keluar += nominal;
    }

    await prisma.kegiatan.update({
      where: { id: kegiatan.id },
      data: { danaTerkumpul: terkumpul, totalPengeluaran: keluar, saldo: terkumpul - keluar },
    });

    // Agenda + dokumentasi untuk kegiatan yang sudah berjalan/selesai.
    if (k.status !== 'PENGGALANGAN_DANA') {
      const tahapan = [
        ['Survey lokasi', 'SURVEY' as const, 0], ['Pembukaan & doa bersama', 'PELAKSANAAN' as const, 14],
        ['Pengiriman material', 'MATERIAL' as const, 21], ['Pengerjaan utama', 'PELAKSANAAN' as const, 35],
        ['Penyaluran air ke warga', 'PENYALURAN' as const, 63],
        ...(k.status === 'SELESAI' ? [['Serah terima & syukuran', 'SELESAI' as const, 84] as const] : []),
      ] as const;
      for (const [judul, kategori, hari] of tahapan) {
        const tanggal = new Date(mulaiMs + hari * 86400000);
        await prisma.agenda.create({
          data: { kegiatanId: kegiatan.id, judul, tanggal, waktuMulai: tanggal, lokasi: k.lokasi, status: 'COMPLETED' as const, penanggungJawab: 'Operator Lapangan' },
        });
        await prisma.dokumentasi.create({
          data: { kegiatanId: kegiatan.id, judul: `${judul} — ${k.lokasi}`, deskripsi: `Dokumentasi tahap ${judul.toLowerCase()} pada kegiatan ${k.nama}.`, tanggal, kategori, caption: judul },
        });
      }
    }

    if (k.status === 'SELESAI') {
      await prisma.laporan.create({
        data: {
          kegiatanId: kegiatan.id, judul: `Laporan Pertanggungjawaban ${k.nama}`,
          isi: `Dana terkumpul Rp${terkumpul.toLocaleString('id-ID')}, terserap Rp${keluar.toLocaleString('id-ID')} untuk ${k.penerima} penerima manfaat di ${k.lokasi}. Sisa saldo Rp${(terkumpul - keluar).toLocaleString('id-ID')} dialokasikan untuk perawatan.`,
          tipeLaporan: 'PERTANGGUNGJAWABAN' as const, status: 'PUBLISHED' as const,
          publishedAt: new Date(k.selesai), createdBy: superAdmin.id,
        },
      });
    }
  }

  console.log('Seed data created successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
