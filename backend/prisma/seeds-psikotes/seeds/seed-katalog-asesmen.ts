import { PrismaClient } from '@prisma/client'

export const KATALOG_ASESMEN_ITEMS = [
  { kategori: 'Kepribadian', judul: 'OCEAN Big Five', deskripsi: 'Memetakan lima dimensi kepribadian untuk kerja dan kolaborasi.' },
  { kategori: 'Kesehatan Mental', judul: 'Mental Health Check-Up', deskripsi: 'Skrining awal kondisi kesehatan mental.' },
  { kategori: 'Karier & Minat', judul: 'Tes Minat Bakat & Karier', deskripsi: 'Memetakan minat dan arah karier.' },
  { kategori: 'Kerja & Kepemimpinan', judul: 'Tes Kepemimpinan', deskripsi: 'Memetakan gaya dan potensi kepemimpinan.' },
  { kategori: 'Kognitif', judul: 'IQ Test', deskripsi: 'Mengukur logika, analitis, dan pemecahan masalah.' },
  { kategori: 'Kepribadian', judul: 'DISC / Peta Perilaku', deskripsi: 'Memahami gaya perilaku dan cara bekerja dengan orang lain.' },
  { kategori: 'Kesehatan Mental', judul: 'Tes Tingkat Stres', deskripsi: 'Melihat tingkat dan sumber stres.' },
  { kategori: 'Karier & Minat', judul: 'Tes RIASEC', deskripsi: 'Membaca enam tipe minat karier.' },
  { kategori: 'Kerja & Kepemimpinan', judul: 'Tes Komunikasi', deskripsi: 'Mengevaluasi efektivitas komunikasi.' },
  { kategori: 'Kognitif', judul: 'Learning Agility', deskripsi: 'Membaca kecepatan belajar dan adaptasi pada situasi baru.' },
  { kategori: 'Kepribadian', judul: 'Tes Kepribadian MBTI', deskripsi: 'Membaca preferensi, komunikasi, dan pengambilan keputusan.' },
  { kategori: 'Kesehatan Mental', judul: 'Tes Burnout', deskripsi: 'Mengenali kelelahan emosional dan risiko burnout.' },
  { kategori: 'Karier & Minat', judul: 'Tes Kesiapan Kerja', deskripsi: 'Menilai kesiapan siswa, mahasiswa, dan pencari kerja.' },
  { kategori: 'Kerja & Kepemimpinan', judul: 'Tes Potensi Manajer', deskripsi: 'Melihat kesiapan untuk peran manajerial.' },
  { kategori: 'Kognitif', judul: 'Tes Pauli', deskripsi: 'Melihat konsistensi, ketahanan, dan sikap kerja.' },
  { kategori: 'Kepribadian', judul: 'Enneagram', deskripsi: 'Memetakan motivasi inti dan pola perilaku.' },
  { kategori: 'Kesehatan Mental', judul: 'Tes Resiliensi', deskripsi: 'Mengukur ketahanan saat menghadapi tekanan.' },
  { kategori: 'Karier & Minat', judul: 'Tes Gaya Belajar', deskripsi: 'Membantu siswa dan guru memahami cara belajar.' },
  { kategori: 'Kerja & Kepemimpinan', judul: 'Tes Manajemen Konflik', deskripsi: 'Memahami cara menghadapi dan mengelola konflik.' },
  { kategori: 'Kognitif', judul: 'Tes Kemampuan Bahasa Inggris', deskripsi: 'Mengukur kemampuan bahasa Inggris untuk kerja atau studi.' },
  { kategori: 'Kepribadian', judul: 'Tes Gaya Kerja', deskripsi: 'Melihat preferensi bekerja mandiri, tim, dan struktur.' },
  { kategori: 'Kesehatan Mental', judul: 'Tes Anxiety', deskripsi: 'Skrining awal kecemasan dan dampaknya.' },
  { kategori: 'Karier & Minat', judul: 'Tes Tujuan Hidup', deskripsi: 'Menjelaskan arah, nilai, dan tujuan peserta.' },
  { kategori: 'Kerja & Kepemimpinan', judul: 'Tes Etika & Integritas', deskripsi: 'Mengukur kejujuran, tanggung jawab, dan kepatuhan.' },
  { kategori: 'Kognitif', judul: 'Tes Kepercayaan Diri Bahasa Inggris', deskripsi: 'Melihat rasa percaya diri saat menggunakan bahasa Inggris.' },
  { kategori: 'Kepribadian', judul: 'Personal Values', deskripsi: 'Menemukan nilai yang memengaruhi keputusan dan motivasi.' },
  { kategori: 'Kesehatan Mental', judul: 'Tes Pengendalian Emosi', deskripsi: 'Melihat cara mengelola emosi dan pemicunya.' },
  { kategori: 'Karier & Minat', judul: 'Tes Rekomendasi Karier', deskripsi: 'Memberi rekomendasi karier berdasarkan profil.' },
  { kategori: 'Kerja & Kepemimpinan', judul: 'Tes Tipe Produktivitas', deskripsi: 'Melihat cara mengatur prioritas dan pekerjaan.' },
]

export async function seedKatalogAsesmen(prisma: PrismaClient) {
  console.log('\n--- Menyemai Katalog Asesmen (29 Modul) ---')
  for (let i = 0; i < KATALOG_ASESMEN_ITEMS.length; i++) {
    const item = KATALOG_ASESMEN_ITEMS[i]
    await prisma.katalogAsesmen.upsert({
      where: { judul: item.judul },
      update: {
        kategori: item.kategori,
        deskripsi: item.deskripsi,
        urutan: i + 1,
        aktif: true,
      },
      create: {
        judul: item.judul,
        kategori: item.kategori,
        deskripsi: item.deskripsi,
        urutan: i + 1,
        aktif: true,
      },
    })
  }
  console.log(`    ✓ ${KATALOG_ASESMEN_ITEMS.length} Modul Katalog Asesmen tersimpan di database.`)
}

if (process.argv[1]?.includes('seed-katalog-asesmen')) {
  const p = new PrismaClient()
  seedKatalogAsesmen(p)
    .then(async () => {
      await p.$disconnect()
    })
    .catch(async (e) => {
      console.error('❌ Error saat menjalankan seed-katalog-asesmen:', e)
      await p.$disconnect()
      process.exit(1)
    })
}

