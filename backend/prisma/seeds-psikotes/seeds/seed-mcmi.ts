import { PrismaClient, JenisAksesPsikotes } from '@prisma/client'

// ============================================================================
// DATA ALAT UKUR & PAKET MCMI-IV (PSIKOTES PREMIUM - OFFLINE)
// ============================================================================
export async function seedMCMI(prisma: PrismaClient) {
  console.log('\n--- Menyemai Master Data Alat Ukur MCMI-IV ---')

  const alatUkur = await prisma.alatUkur.upsert({
    where: { kode: 'MCMI-IV' },
    update: {
      nama: 'Millon Clinical Multiaxial Inventory-IV (MCMI-IV)',
      kategori: 'Kepribadian Klinis & Sindroma Multiaxial',
    },
    create: {
      kode: 'MCMI-IV',
      nama: 'Millon Clinical Multiaxial Inventory-IV (MCMI-IV)',
      kategori: 'Kepribadian Klinis & Sindroma Multiaxial',
    },
  })
  console.log(`    ✓ AlatUkur: ${alatUkur.nama} (${alatUkur.kode})`)

  const judulPaket = 'Tes Kepribadian dan Pola Klinis (MCMI-IV)'
  let paket = await prisma.paketPsikotes.findFirst({
    where: {
      OR: [
        { judul: judulPaket },
        { judul: { contains: 'MCMI', mode: 'insensitive' } },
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
      'Pernah bertanya-tanya mengapa kamu memiliki cara tertentu dalam berpikir, merasakan sesuatu, atau menjalin hubungan dengan orang lain? Tes ini mengajak kamu mengenali pola kepribadian dan karakteristik psikologis dirimu, mulai dari cara membangun relasi, mengelola emosi, dan memandang diri sendiri, hingga berbagai kecenderungan pola klinis yang mungkin berkaitan dengan kondisi psikologismu.',
    psikoedukasi: `# Mengenal dan Memahami Dirimu

## Setiap Orang Memiliki Pola yang Berbeda

Pernahkah kamu bertanya-tanya mengapa kamu merespons suatu situasi dengan cara tertentu, merasa nyaman dengan hal-hal tertentu, atau memiliki cara yang berbeda dalam menjalin hubungan dengan orang lain?

Kepribadian merupakan bagian dari bagaimana kita berpikir, merasakan, dan berinteraksi dengan lingkungan. Pola ini terbentuk melalui berbagai pengalaman dan dapat memengaruhi cara kita menghadapi kehidupan sehari-hari.

Memahami diri bukan berarti mencari kekurangan atau menentukan apakah dirimu sudah cukup baik. Sebaliknya, ini merupakan kesempatan untuk mengenali kebutuhan, memahami respons emosional, dan melihat bagaimana pengalaman membentuk cara kita menjalani kehidupan.

## Mengenali Pola, Bukan Memberi Label

Dalam proses mengenali diri, terkadang kita menemukan pola yang terasa membantu, tetapi ada pula pola yang mungkin membuat kita kesulitan menghadapi situasi tertentu.

Misalnya, keinginan untuk melakukan segala sesuatu dengan sempurna dapat membantu seseorang menjadi teliti. Namun, ketika tuntutan terhadap diri sendiri terasa terlalu tinggi, hal tersebut mungkin membuatnya sulit beristirahat atau menerima kesalahan.

Begitu pula dengan kebutuhan akan dukungan dari orang lain. Hal tersebut merupakan bagian wajar dari hubungan manusia, tetapi penting juga untuk membangun kepercayaan terhadap diri sendiri.

Tidak ada satu pola yang dapat menjelaskan keseluruhan dirimu. Setiap orang memiliki sisi yang beragam, dan memahami konteks di balik suatu perilaku merupakan bagian penting dalam mengenali diri.

## Apa yang Bisa Kamu Pelajari dari Hasil Asesmen?

Hasil asesmen psikologis dapat menjadi salah satu bahan untuk membantu memahami pola kepribadian dan pengalaman psikologis yang mungkin sedang kamu alami.

Melalui MCMI-IV, psikolog dapat mengeksplorasi berbagai aspek kepribadian dan gejala klinis sebagai bagian dari pemahaman yang lebih menyeluruh mengenai dirimu.

Namun, hasil asesmen bukanlah label yang menentukan siapa dirimu. Interpretasinya perlu mempertimbangkan wawancara, pengalaman hidup, serta konteks pribadi. Karena itu, hasil sebaiknya dipahami bersama psikolog agar tidak disalahartikan atau dijadikan kesimpulan tentang diri sendiri.

## Mulai dari Memahami, Bukan Menghakimi

Saat mengenali pola diri, cobalah bertanya kepada dirimu:

- Situasi seperti apa yang membuatku merasa nyaman atau justru tertekan?
- Bagaimana biasanya aku merespons ketika menghadapi konflik atau kesulitan?
- Apa yang selama ini menjadi kekuatanku?
- Adakah pola yang ingin kupahami atau kuubah secara perlahan?

Tidak perlu menjawab semuanya sekaligus. Mengenali diri merupakan proses yang membutuhkan waktu, pengalaman, dan kesediaan untuk melihat diri dengan lebih terbuka.

## Bertumbuh dengan Lebih Mengenal Diri

Perubahan tidak harus dimulai dari langkah besar. Memahami kebutuhan diri, belajar mengelola emosi, membangun hubungan yang sehat, dan memberi ruang untuk beristirahat dapat menjadi bagian dari proses pertumbuhan.

Jika ada bagian dari hasil asesmen yang membuatmu bertanya-tanya atau merasa kurang nyaman, kamu dapat membicarakannya bersama psikolog. Pendampingan profesional dapat membantumu memahami hasil dengan lebih tepat dan menemukan langkah yang sesuai dengan kebutuhanmu.`,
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

if (process.argv[1]?.includes('seed-mcmi')) {
  const p = new PrismaClient()
  seedMCMI(p)
    .then(async () => {
      await p.$disconnect()
    })
    .catch(async (e) => {
      console.error('❌ Error saat menjalankan seed-mcmi:', e)
      await p.$disconnect()
      process.exit(1)
    })
}
