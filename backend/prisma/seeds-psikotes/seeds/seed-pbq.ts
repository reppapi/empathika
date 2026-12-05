import { PrismaClient, JenisAksesPsikotes } from '@prisma/client'

// ============================================================================
// DATA ALAT UKUR & PAKET PBQ (PSIKOTES PREMIUM - OFFLINE)
// ============================================================================
export async function seedPBQ(prisma: PrismaClient) {
  console.log('\n--- Menyemai Master Data Alat Ukur PBQ ---')

  const alatUkur = await prisma.alatUkur.upsert({
    where: { kode: 'PBQ' },
    update: {
      nama: 'Personality Belief Questionnaire (PBQ)',
      kategori: 'Pola Keyakinan & Kepribadian',
    },
    create: {
      kode: 'PBQ',
      nama: 'Personality Belief Questionnaire (PBQ)',
      kategori: 'Pola Keyakinan & Kepribadian',
    },
  })
  console.log(`    ✓ AlatUkur: ${alatUkur.nama} (${alatUkur.kode})`)

  const judulPaket = 'Tes Pola Kepribadian (PBQ)'
  let paket = await prisma.paketPsikotes.findFirst({
    where: {
      OR: [
        { judul: judulPaket },
        { judul: { contains: 'PBQ', mode: 'insensitive' } },
        { judul: { contains: 'Pola Kepribadian', mode: 'insensitive' } },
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
      'Cara kita memandang diri sendiri, orang lain, dan lingkungan dapat memengaruhi bagaimana kita menjalani kehidupan. Tes ini mengeksplorasi berbagai keyakinan yang berkaitan dengan pola kepribadian, termasuk cara seseorang memahami dirinya, menjalin hubungan, dan menyikapi situasi di sekitarnya.',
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

if (process.argv[1]?.includes('seed-pbq')) {
  const p = new PrismaClient()
  seedPBQ(p)
    .then(async () => {
      await p.$disconnect()
    })
    .catch(async (e) => {
      console.error('❌ Error saat menjalankan seed-pbq:', e)
      await p.$disconnect()
      process.exit(1)
    })
}
