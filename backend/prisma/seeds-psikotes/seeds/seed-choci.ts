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
    tentang_tes: `Pikiran yang muncul berulang kali dan sulit dihilangkan, atau dorongan untuk melakukan tindakan tertentu secara berulang, sering kali membuat anak maupun remaja merasa lelah dan cemas. Asesmen ini membantu memahami pengalaman tersebut secara menyeluruh dari sudut pandang anak dan orang tua.

# Memahami Pikiran Berulang & Dorongan Kebiasaan pada Anak dan Remaja

## Mengapa Anak Bisa Terjebak dalam Kebiasaan yang Berulang?

Setiap anak sesekali memiliki kebiasaan tertentu, seperti mengecek ulang tas sekolah atau merapikan barang sebelum tidur. Namun, pada sebagian anak dan remaja, muncul pikiran yang terasa mengganggu dan terus berulang (obsesi), sehingga mendorong mereka melakukan tindakan tertentu berulang kali (kompulsi) demi meredakan rasa cemas.

Kondisi ini bukanlah bentuk "kenakalan" atau perilaku yang dibuat-buat. Anak sering kali menyadari bahwa dorongan tersebut melelahkan, tetapi merasa sulit menghentikannya tanpa bantuan.

## Melihat dari Dua Sudut Pandang: Anak dan Orang Tua

Anak dan orang tua sering kali melihat situasi yang sama dari sisi yang berbeda. Ada kalanya anak menyembunyikan pikiran cemasnya karena takut dianggap aneh, sementara orang tua lebih banyak melihat perilaku berulang yang tampak di rumah atau sekolah.

Dengan memahami pengalaman dari kedua sisi, psikolog dapat memperoleh gambaran yang lebih utuh tanpa menyalahkan anak maupun orang tua.

## Apa yang Bisa Dipelajari dari CHOCI-R?

Melalui Children’s Obsessive-Compulsive Inventory – Revised (CHOCI-R), psikolog dapat mengevaluasi tingkat keparahan gejala obsesif-kompulsif pada anak dan remaja usia 7–17 tahun, serta melihat sejauh mana hal tersebut memengaruhi kenyamanan aktivitas sehari-hari.

Hasil asesmen ini bukan diagnosis akhir, melainkan dasar awal untuk diskusi klinis bersama psikolog guna menentukan langkah pendampingan yang paling tepat bagi anak dan keluarga.

## Hal yang Dapat Diperhatikan Orang Tua

- Kebiasaan atau ritual berulang apa yang tampak paling sering menyita waktu dan energi anak?
- Bagaimana reaksi emosional anak ketika rutinitas atau kebiasaan tersebut terganggu?
- Situasi apa yang membuat anak tampak lebih tenang dan merasa didukung tanpa tekanan?

## Mendampingi Anak dengan Lebih Tenang & Tepat

Penanganan gejala obsesif-kompulsif pada anak dan remaja membutuhkan kesabaran serta pendekatan profesional yang hangat. Melalui konsultasi dan pendampingan bersama psikolog Empathika, keluarga dapat belajar cara mendukung anak mengelola kecemasannya secara bertahap dan aman.`,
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
