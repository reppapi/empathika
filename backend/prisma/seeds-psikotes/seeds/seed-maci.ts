import { PrismaClient, JenisAksesPsikotes } from '@prisma/client'

// ============================================================================
// DATA ALAT UKUR & PAKET MACI (PSIKOTES PREMIUM - OFFLINE)
// ============================================================================
export async function seedMACI(prisma: PrismaClient) {
  console.log('\n--- Menyemai Master Data Alat Ukur MACI ---')

  const alatUkur = await prisma.alatUkur.upsert({
    where: { kode: 'MACI' },
    update: {
      nama: 'Millon Adolescent Clinical Inventory (MACI)',
      kategori: 'Kepribadian & Pola Klinis Remaja',
    },
    create: {
      kode: 'MACI',
      nama: 'Millon Adolescent Clinical Inventory (MACI)',
      kategori: 'Kepribadian & Pola Klinis Remaja',
    },
  })
  console.log(`    ✓ AlatUkur: ${alatUkur.nama} (${alatUkur.kode})`)

  const judulPaket = 'Tes Kepribadian & Pola Klinis Remaja (MACI)'
  let paket = await prisma.paketPsikotes.findFirst({
    where: {
      OR: [
        { judul: judulPaket },
        { id_alat_ukur: alatUkur.id },
      ],
    },
  })

  const paketPayload = {
    judul: judulPaket,
    id_alat_ukur: alatUkur.id,
    jenis_akses: JenisAksesPsikotes.BERBAYAR,
    harga: 75000,
    banner_url: '/images/psikotes/banner-default.jpg',
    tentang_tes: `Masa remaja adalah fase penuh perubahan—dari cara memandang diri sendiri, membangun pertemanan, hingga menghadapi tuntutan sekolah dan keluarga. Asesmen ini membantu memahami dinamika kepribadian dan pengalaman emosional remaja secara lebih utuh.

# Mengenal Dinamika Dirimu di Masa Remaja

## Masa Pencarian Jati Diri yang Penuh Warna

Pernahkah kamu merasa sulit menjelaskan mengapa emosimu mudah berubah, mengapa penilaian teman sebaya terasa sangat penting, atau mengapa kamu merasa tertekan oleh harapan orang di sekitarmu?

Di usia remaja, cara kita berpikir, merasakan sesuatu, dan merespons lingkungan sedang aktif bertumbuh. Pengalaman di rumah, sekolah, maupun pergaulan ikut membentuk pola perilaku dan cara kita melindungi diri.

Memahami diri di masa remaja bukan berarti mencari kesalahan atau memberi penilaian apakah dirimu sudah cukup baik. Sebaliknya, ini adalah kesempatan untuk mengenali kebutuhan emosionalmu dengan lebih jujur.

## Mengenali Pola, Bukan Memberi Label

Setiap remaja memiliki cara unik dalam menghadapi tekanan. Ada yang cenderung menarik diri saat kecewa, ada yang berusaha terlihat sempurna agar diterima, dan ada pula yang bereaksi impulsif ketika merasa tidak didengar.

Pola-pola tersebut sering kali muncul sebagai bentuk usaha untuk beradaptasi. Namun, jika pola tertentu membuatmu sering merasa lelah, cemas, atau terjebak dalam konflik, hal tersebut layak untuk dipahami lebih dalam.

Tidak ada satu hasil pun yang bisa merangkum seluruh kepribadianmu. Kamu tetaplah pribadi yang terus berkembang.

## Apa yang Bisa Dipelajari dari MACI?

Melalui Millon Adolescent Clinical Inventory (MACI), psikolog dapat melihat gambaran menyeluruh mengenai pola kepribadian yang sedang berkembang, kekhawatiran khas remaja (seperti citra diri, penerimaan sosial, dan relasi keluarga), serta kecenderungan gejala klinis yang mungkin dialami.

Hasil asesmen ini bukanlah label atau vonis. Interpretasinya selalu dipadukan dengan wawancara bersama psikolog dan konteks kehidupanmu agar tidak disalahartikan.

## Pertanyaan Reflektif untuk Mengenal Diri

- Situasi apa yang paling sering membuatku merasa nyaman atau justru tertekan akhir-akhir ini?
- Bagaimana caraku biasanya meluapkan rasa marah, sedih, atau kecewa?
- Dukungan seperti apa yang sebenarnya paling kubutuhkan dari keluarga atau teman?

## Bertumbuh dengan Dukungan yang Tepat

Mengenal diri sendiri sejak remaja membantumu membangun cara menghadapi masalah yang lebih sehat. Jika ada hal yang terasa berat atau membingungkan dari hasil asesmen, kamu bisa mendiskusikannya secara terbuka bersama psikolog Empathika untuk menemukan langkah pendampingan yang sesuai.`,
    status: 'PUBLISHED',
    perlu_review_psikolog: false,
  }

  if (paket) {
    paket = await prisma.paketPsikotes.update({
      where: { id: paket.id },
      data: paketPayload,
    })
  } else {
    paket = await prisma.paketPsikotes.create({
      data: paketPayload,
    })
  }
  console.log(`    ✓ Paket: ${paket.judul} (Psikotes Premium / Offline)`)

  return paket
}

if (process.argv[1]?.includes('seed-maci.ts')) {
  const p = new PrismaClient()
  seedMACI(p)
    .then(async () => {
      await p.$disconnect()
    })
    .catch(async (e) => {
      console.error('❌ Error saat menjalankan seed-maci:', e)
      await p.$disconnect()
      process.exit(1)
    })
}

