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
    tentang_tes: `Cara kita memandang diri sendiri, orang lain, dan dunia di sekitar kita sangat memengaruhi bagaimana kita merasakan sesuatu dan bertindak. Asesmen ini membantu mengenali keyakinan dasar yang membentuk pola kepribadianmu.

# Mengenali Keyakinan Dasar di Balik Pola Kepribadianmu

## Mengapa Kita Memiliki Cara Pandang yang Berbeda?

Pernahkah kamu menyadari bahwa dua orang yang mengalami kejadian serupa bisa bereaksi dengan cara yang sangat berbeda? Hal ini sering kali dipengaruhi oleh keyakinan dasar (core beliefs) yang terbentuk dari pengalaman hidup, pola asuh, dan relasi sosial sejak lama.

Keyakinan tersebut bekerja seperti "kacamata" yang tanpa sadar kita pakai untuk menilai diri sendiri, membaca niat orang lain, dan merespons berbagai situasi dalam hidup.

## Memahami Pola Keyakinan, Bukan Menyalahkan Diri

Sebagian keyakinan membantu kita bertahan dan berhati-hati, namun keyakinan yang terlalu kaku—seperti merasa harus selalu sempurna, takut ditolak, atau merasa tidak boleh bergantung pada siapa pun—justru dapat membuat kita mudah kelelahan secara emosional dan terjebak dalam konflik berulang.

Mengenali keyakinan ini bukan berarti mencari kesalahan dalam dirimu, melainkan membuka ruang untuk melihat apakah cara pandang tersebut masih membantumu bertumbuh saat ini.

## Apa yang Bisa Dipelajari dari PBQ?

Melalui Personality Belief Questionnaire (PBQ), psikolog dapat memetakan berbagai pola keyakinan yang berkaitan dengan karakteristik kepribadian seseorang—mulai dari cara memandang kemandirian, kepercayaan terhadap orang lain, kebutuhan akan penerimaan, hingga standar terhadap diri sendiri.

Hasil asesmen ini bukanlah label kepribadian, melainkan bahan refleksi dan diskusi bersama psikolog agar kamu dapat memahami akar dari pola perasaan atau relasi yang selama ini kamu alami.

## Pertanyaan Reflektif untuk Diri Sendiri

- Keyakinan atau aturan tak tertulis apa yang paling sering memengaruhiku saat mengambil keputusan?
- Dalam situasi seperti apa aku merasa paling rentan kecewa, cemas, atau menarik diri dari orang lain?
- Cara pandang baru apa yang ingin mulai kubangun agar hidup terasa lebih ringan dan sehat?

## Bertumbuh Melalui Kesadaran Diri

Ketika kita mulai menyadari keyakinan yang selama ini mengendalikan reaksi kita, kita memiliki kesempatan untuk memilih respons yang lebih sehat. Bersama psikolog Empathika, hasil PBQ dapat menjadi langkah awal untuk memahami diri lebih dalam dan membangun pola pikir yang lebih adaptif.`,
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
