import { PrismaClient, JenisAksesPsikotes } from '@prisma/client'

// ============================================================================
// DATA ALAT UKUR & PAKET M-PACI (PSIKOTES PREMIUM - OFFLINE)
// ============================================================================
export async function seedMPACI(prisma: PrismaClient) {
  console.log('\n--- Menyemai Master Data Alat Ukur M-PACI ---')

  const alatUkur = await prisma.alatUkur.upsert({
    where: { kode: 'M-PACI' },
    update: {
      nama: 'Millon Pre-Adolescent Clinical Inventory (M-PACI)',
      kategori: 'Kepribadian & Pola Klinis Pra-Remaja',
    },
    create: {
      kode: 'M-PACI',
      nama: 'Millon Pre-Adolescent Clinical Inventory (M-PACI)',
      kategori: 'Kepribadian & Pola Klinis Pra-Remaja',
    },
  })
  console.log(`    ✓ AlatUkur: ${alatUkur.nama} (${alatUkur.kode})`)

  const judulPaket = 'Tes Kepribadian & Pola Klinis Pra-Remaja (M-PACI)'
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
    tentang_tes: `Masa pra-remaja adalah jembatan penting antara dunia anak-anak dan remaja. Pada usia 9–12 tahun, anak mulai memiliki perasaan yang lebih kompleks, lebih peka terhadap pertemanan, dan mulai membentuk cara pandang terhadap dirinya sendiri.

# Memahami Dunia Emosi & Kepribadian Pra-Remaja

## Fase Transisi yang Sering Kali Tidak Mudah

Di usia 9–12 tahun, anak tidak lagi sepenuhnya merasa seperti anak kecil, tetapi juga belum siap memikul tanggung jawab seperti remaja atau orang dewasa. Perubahan ini kadang memunculkan perilaku yang membingungkan bagi orang tua maupun bagi anak itu sendiri—seperti lebih sensitif, mudah tersinggung, atau mulai menarik diri.

Memahami bagaimana anak berpikir, merasakan, dan menyikapi lingkungan membantunya merasa lebih dimengerti dan aman dalam bertumbuh.

## Melihat Makna di Balik Perilaku Anak

Perilaku yang tampak di permukaan—seperti pendiam, sulit fokus, mudah cemas, atau sering membantah—sering kali merupakan cara anak pra-remaja mengekspresikan kebutuhan atau ketakutan yang belum mampu ia jelaskan dengan kata-kata.

Dengan pendekatan yang hangat dan tidak menghakimi, orang tua dan psikolog dapat membantu anak mengenali perasaannya tanpa membuatnya merasa disalahkan.

## Apa yang Bisa Dipelajari dari M-PACI?

Melalui Millon Pre-Adolescent Clinical Inventory (M-PACI), psikolog dapat memahami pola kepribadian yang mulai terbentuk pada anak usia 9–12 tahun beserta potensi keluhan emosional atau perilaku yang menyertainya.

Hasil asesmen ini bukanlah label permanen bagi anak, karena kepribadian di usia pra-remaja masih sangat dinamis. Interpretasi dilakukan secara hati-hati oleh psikolog bersama wawancara orang tua dan observasi anak.

## Hal yang Dapat Diperhatikan Orang Tua & Pendamping

- Dalam situasi apa anak terlihat paling nyaman, percaya diri, dan antusias?
- Perubahan suasana hati atau perilaku apa yang muncul saat anak menghadapi sekolah atau teman sebaya?
- Bagaimana cara komunikasi yang paling membuat anak merasa aman untuk bercerita?

## Mendampingi Tumbuh Kembang dengan Lebih Tepat

Setiap anak memiliki ritme perkembangan yang berbeda. Hasil asesmen M-PACI dapat menjadi panduan bagi orang tua dan psikolog untuk memberikan dukungan emosional yang hangat, tepat sasaran, dan membantu anak melangkah ke masa remaja dengan lebih percaya diri.`,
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

if (process.argv[1]?.includes('seed-mpaci')) {
  const p = new PrismaClient()
  seedMPACI(p)
    .then(async () => {
      await p.$disconnect()
    })
    .catch(async (e) => {
      console.error('❌ Error saat menjalankan seed-mpaci:', e)
      await p.$disconnect()
      process.exit(1)
    })
}

