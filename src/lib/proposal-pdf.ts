import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { formatDate, formatDateTime, formatRupiah } from '@/lib/utils'

export interface ProposalPdfData {
  id: string
  versi: number
  judul: string
  isi: string | null
  status: string
  createdAt: string | Date
  kegiatan: {
    namaKegiatan: string
    kodeKegiatan: string
    lokasi: string | null
    tanggalMulai: string | Date | null
    tanggalSelesai: string | Date | null
  }
  rabSnapshot: {
    kodeRab: string
    judul: string
    total: number
    items: Array<{ namaItem: string; volume: number; satuan: string; jumlah: number }>
  } | null
}

const labelStatus: Record<string, string> = {
  DRAFT: 'Draft', SUBMITTED: 'Dalam Review', APPROVED: 'Disetujui', REJECTED: 'Ditolak',
}

export function generateProposalPDF(data: ProposalPdfData): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const margin = 16
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.text('PIPANISASI BAHAGIA', margin, 18)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text('Proposal Kegiatan', margin, 25)
  doc.setDrawColor(0, 75, 79)
  doc.line(margin, 29, 194, 29)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  const titleLines = doc.splitTextToSize(data.judul, 178) as string[]
  doc.text(titleLines, margin, 39)
  let y = 39 + titleLines.length * 7 + 4

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  const period = `${data.kegiatan.tanggalMulai ? formatDate(data.kegiatan.tanggalMulai) : '—'} s.d. ${data.kegiatan.tanggalSelesai ? formatDate(data.kegiatan.tanggalSelesai) : '—'}`
  const info = [
    `Kegiatan: ${data.kegiatan.kodeKegiatan} — ${data.kegiatan.namaKegiatan}`,
    `Lokasi: ${data.kegiatan.lokasi || '—'}`,
    `Periode: ${period}`,
    `Versi: ${data.versi} · Status: ${labelStatus[data.status] ?? data.status} · Dibuat: ${formatDateTime(data.createdAt)}`,
  ]
  doc.text(info, margin, y)
  y += info.length * 6 + 5
  doc.setFont('helvetica', 'bold')
  doc.text('Uraian Proposal', margin, y)
  y += 6
  doc.setFont('helvetica', 'normal')
  const lines = doc.splitTextToSize(data.isi || '—', 178) as string[]
  for (const line of lines) {
    if (y > 275) {
      doc.addPage()
      y = 18
    }
    doc.text(line, margin, y)
    y += 5
  }

  if (data.rabSnapshot) {
    if (y > 245) {
      doc.addPage()
      y = 18
    }
    y += 5
    doc.setFont('helvetica', 'bold')
    doc.text(`RAB ${data.rabSnapshot.kodeRab} — ${data.rabSnapshot.judul}`, margin, y)
    autoTable(doc, {
      startY: y + 4,
      head: [['Uraian', 'Volume', 'Satuan', 'Jumlah']],
      body: data.rabSnapshot.items.map((item) => [item.namaItem, String(item.volume), item.satuan, formatRupiah(item.jumlah)]),
      foot: [['', '', 'Total', formatRupiah(data.rabSnapshot.total)]],
      margin: { left: margin, right: margin },
      styles: { fontSize: 8 },
    })
  }
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(120)
  doc.text(`Dicetak pada ${new Date().toLocaleDateString('id-ID')} · Pipanisasi Bahagia`, margin, 287)
  return doc
}
