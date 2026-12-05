import { PrismaClient, JenisAksesPsikotes } from '@prisma/client'

// ============================================================================
// DATA ALAT UKUR & PAKET CHOCI-R (PSIKOTES PREMIUM - OFFLINE)
// ============================================================================
export async function seedCHOCI(prisma: PrismaClient) {
  console.log('\n--- Menyemai Master Data Alat Ukur CHOCI-R ---')

  const alatUkur = await prisma.alatUkur.upsert({
    where: { kode: 'CHOCI-R' },
    update: {
      nama: 'Children’s Obsessive-Compulsive Inventory – Revised (CHOCI-R)',
      kategori: 'Obsesi, Kompulsi & Gejala OCD Anak/Remaja',
    },
    create: {
      kode: 'CHOCI-R',
      nama: 'Children’s Obsessive-Compulsive Inventory – Revised (CHOCI-R)',
      kategori: 'Obsesi, Kompulsi & Gejala OCD Anak/Remaja',
    },
  })
  console.log(`    ✓ AlatUkur: ${alatUkur.nama} (${alatUkur.kode})`)

  const judulPaket = 'Tes Gejala OCD Anak & Remaja (CHOCI-R)'
  let paket = await prisma.paketPsikotes.findFirst({
    where: {
      OR: [
        { judul: judulPaket },
        { judul: { contains: 'CHOCI', mode: 'insensitive' } },
        { judul: { contains: 'Obsesi', mode: 'insensitive' } },
        { judul: { contains: 'OCD', mode: 'insensitive' } },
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
    tentang_tes:
      'Pernah merasa memiliki pikiran yang muncul berulang kali dan sulit dihilangkan, atau terdorong untuk melakukan sesuatu secara berulang agar merasa lebih tenang? Tes ini membantu mengenali gejala yang berkaitan dengan obsesif-kompulsif (OCD) pada anak dan remaja, baik berupa pikiran yang muncul berulang kali (obsesi) maupun dorongan untuk melakukan tindakan tertentu secara berulang (kompulsi). Asesmen ini memadukan dua perspektif kuesioner (anak dan orang tua) serta dianalisis langsung oleh psikolog profesional.',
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

if (process.argv[1]?.includes('seed-choci')) {
  const p = new PrismaClient()
  seedCHOCI(p)
    .then(async () => {
      await p.$disconnect()
    })
    .catch(async (e) => {
      console.error('❌ Error saat menjalankan seed-choci:', e)
      await p.$disconnect()
      process.exit(1)
    })
}
