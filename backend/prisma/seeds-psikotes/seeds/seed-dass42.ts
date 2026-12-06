import { PrismaClient, JenisAksesPsikotes } from '@prisma/client'

// ============================================================================
// DATA ALAT UKUR & PAKET DASS-42 (DEPRESSION ANXIETY STRESS SCALE)
// ============================================================================
export const DASS42_SOAL = [
  { no: 1, text: 'Saya merasa bahwa diri saya menjadi marah karena hal-hal sepele.', scale: 'stress' },
  { no: 2, text: 'Saya merasa bibir saya sering kering.', scale: 'anxiety' },
  { no: 3, text: 'Saya sama sekali tidak dapat merasakan perasaan positif.', scale: 'depression' },
  { no: 4, text: 'Saya mengalami kesulitan bernapas (misalnya: seringkali terengah-engah atau tidak dapat bernapas padahal tidak melakukan aktivitas fisik sebelumnya).', scale: 'anxiety' },
  { no: 5, text: 'Saya sepertinya tidak kuat lagi untuk melakukan suatu kegiatan.', scale: 'depression' },
  { no: 6, text: 'Saya cenderung bereaksi berlebihan terhadap suatu situasi.', scale: 'stress' },
  { no: 7, text: 'Saya merasa goyah (misalnya: kaki terasa mau \'copot\').', scale: 'anxiety' },
  { no: 8, text: 'Saya merasa sulit untuk bersantai.', scale: 'stress' },
  { no: 9, text: 'Saya menemukan diri saya berada dalam situasi yang membuat saya merasa sangat cemas dan saya akan merasa sangat lega jika semua ini berakhir.', scale: 'anxiety' },
  { no: 10, text: 'Saya merasa tidak ada hal yang dapat diharapkan di masa depan.', scale: 'depression' },
  { no: 11, text: 'Saya menemukan diri saya mudah merasa kesal.', scale: 'stress' },
  { no: 12, text: 'Saya merasa telah menghabiskan banyak energi untuk merasa cemas.', scale: 'stress' },
  { no: 13, text: 'Saya merasa sedih dan tertekan.', scale: 'depression' },
  { no: 14, text: 'Saya menemukan diri saya menjadi tidak sabar ketika mengalami penundaan (misalnya: kemacetan lalu lintas, menunggu sesuatu).', scale: 'stress' },
  { no: 15, text: 'Saya merasa lemas seperti mau pingsan.', scale: 'anxiety' },
  { no: 16, text: 'Saya merasa saya kehilangan minat akan segala hal.', scale: 'depression' },
  { no: 17, text: 'Saya merasa bahwa saya tidak berharga sebagai seorang manusia.', scale: 'depression' },
  { no: 18, text: 'Saya merasa bahwa saya mudah tersinggung.', scale: 'stress' },
  { no: 19, text: 'Saya berkeringat secara berlebihan (misalnya: tangan berkeringat), padahal temperatur tidak panas atau tidak melakukan aktivitas fisik sebelumnya.', scale: 'anxiety' },
  { no: 20, text: 'Saya merasa takut tanpa alasan yang jelas.', scale: 'anxiety' },
  { no: 21, text: 'Saya merasa bahwa hidup tidak bermanfaat.', scale: 'depression' },
  { no: 22, text: 'Saya merasa sulit untuk beristirahat.', scale: 'stress' },
  { no: 23, text: 'Saya mengalami kesulitan dalam menelan.', scale: 'anxiety' },
  { no: 24, text: 'Saya tidak dapat merasakan kenikmatan dari berbagai hal yang saya lakukan.', scale: 'depression' },
  { no: 25, text: 'Saya menyadari kegiatan jantung, walaupun saya tidak sedang habis melakukan aktivitas fisik (misalnya: merasa detak jantung meningkat atau melemah).', scale: 'anxiety' },
  { no: 26, text: 'Saya merasa putus asa dan sedih.', scale: 'depression' },
  { no: 27, text: 'Saya merasa bahwa saya sangat mudah marah.', scale: 'stress' },
  { no: 28, text: 'Saya merasa saya hampir panik.', scale: 'anxiety' },
  { no: 29, text: 'Saya merasa sulit untuk tenang setelah sesuatu membuat saya kesal.', scale: 'stress' },
  { no: 30, text: 'Saya takut bahwa saya akan \'terhambat\' oleh tugas-tugas sepele yang tidak biasa saya lakukan.', scale: 'anxiety' },
  { no: 31, text: 'Saya tidak merasa antusias dalam hal apapun.', scale: 'depression' },
  { no: 32, text: 'Saya sulit untuk sabar dalam menghadapi gangguan terhadap hal yang sedang saya lakukan.', scale: 'stress' },
  { no: 33, text: 'Saya sedang merasa gelisah.', scale: 'stress' },
  { no: 34, text: 'Saya merasa bahwa saya tidak berharga.', scale: 'depression' },
  { no: 35, text: 'Saya tidak dapat memaklumi hal apapun yang menghalangi saya untuk menyelesaikan hal yang sedang saya lakukan.', scale: 'stress' },
  { no: 36, text: 'Saya merasa sangat ketakutan.', scale: 'anxiety' },
  { no: 37, text: 'Saya melihat tidak ada harapan untuk masa depan.', scale: 'depression' },
  { no: 38, text: 'Saya merasa bahwa hidup tidak berarti.', scale: 'depression' },
  { no: 39, text: 'Saya menemukan diri saya mudah gelisah.', scale: 'stress' },
  { no: 40, text: 'Saya merasa khawatir dengan situasi dimana saya mungkin menjadi panik dan mempermalukan diri sendiri.', scale: 'anxiety' },
  { no: 41, text: 'Saya merasa gemetar (misalnya: pada tangan).', scale: 'anxiety' },
  { no: 42, text: 'Saya merasa sulit untuk meningkatkan inisiatif dalam melakukan sesuatu.', scale: 'depression' },
]

export const DASS42_OPSI = [
  { label: '0', text: 'Tidak pernah', bobot: 0 },
  { label: '1', text: 'Kadang-kadang', bobot: 1 },
  { label: '2', text: 'Lumayan sering', bobot: 2 },
  { label: '3', text: 'Sering sekali', bobot: 3 },
]

export const DASS42_INTERPRETASI = [
  {
    min_skor: 0,
    max_skor: 30,
    grade: 'Normal',
    judul: 'Distres Psikologis Umum: Normal',
    deskripsi:
      'Hasil skrining menunjukkan bahwa skor distres psikologis yang kamu peroleh berada dalam rentang normal. Berdasarkan jawaban yang kamu berikan, gejala terkait suasana hati, kecemasan, dan ketegangan secara keseluruhan berada pada tingkat yang relatif rendah.\n\nTetap jaga keseimbangan aktivitas, istirahat, dan kesehatan emosionalmu. Jika suatu saat kamu merasa membutuhkan dukungan, tidak ada salahnya untuk berbagi dengan orang yang kamu percaya.',
  },
  {
    min_skor: 31,
    max_skor: 40,
    grade: 'Ringan',
    judul: 'Distres Psikologis Umum: Ringan',
    deskripsi:
      'Hasil skrining menunjukkan adanya gejala distres psikologis pada kategori ringan. Kamu mungkin sedang mengalami beberapa hal yang membuat suasana hati, kecemasan, atau ketegangan terasa kurang nyaman.\n\nCobalah memberi ruang untuk beristirahat, mengenali hal-hal yang sedang membebani pikiran, dan melakukan aktivitas yang membantu kamu merasa lebih tenang. Jika keluhan terus berlangsung atau mulai mengganggu keseharian, kamu dapat mempertimbangkan untuk berkonsultasi dengan profesional.',
  },
  {
    min_skor: 41,
    max_skor: 60,
    grade: 'Sedang',
    judul: 'Distres Psikologis Umum: Sedang',
    deskripsi:
      'Hasil skrining menunjukkan bahwa distres psikologis yang kamu laporkan berada pada kategori sedang. Kondisi ini dapat menjadi tanda bahwa kamu sedang menghadapi tekanan emosional yang perlu mendapat perhatian.\n\nKamu bisa mulai dengan mengenali hal-hal yang membuatmu merasa terbebani, menjaga rutinitas yang mendukung kesejahteraanmu, dan berbagi cerita dengan orang yang kamu percaya. Jika keluhan terasa menetap atau mengganggu aktivitas sehari-hari, pertimbangkan untuk mencari dukungan dari psikolog.',
  },
  {
    min_skor: 61,
    max_skor: 70,
    grade: 'Berat',
    judul: 'Distres Psikologis Umum: Berat',
    deskripsi:
      'Hasil skrining menunjukkan bahwa distres psikologis yang kamu laporkan berada pada kategori berat. Kondisi ini menunjukkan bahwa pengalaman emosional yang kamu rasakan perlu mendapat perhatian lebih.\n\nJangan ragu untuk mencari dukungan dari orang yang kamu percaya. Kamu juga disarankan untuk berkonsultasi dengan psikolog agar dapat memahami kondisi yang sedang kamu alami dan memperoleh dukungan yang sesuai.',
  },
  {
    min_skor: 71,
    max_skor: 126,
    grade: 'Sangat Berat',
    judul: 'Distres Psikologis Umum: Sangat Berat',
    deskripsi:
      'Hasil skrining menunjukkan bahwa distres psikologis yang kamu laporkan berada pada kategori sangat berat. Kondisi ini perlu mendapat perhatian dan dukungan yang memadai.\n\nKamu tidak harus menghadapi semuanya sendirian. Cobalah menghubungi orang yang kamu percaya dan pertimbangkan untuk segera berkonsultasi dengan psikolog atau tenaga profesional kesehatan mental agar kamu bisa mendapatkan bantuan yang sesuai.',
  },
]

export const DASS42_SUBSCALE_INTERPRETASI = {
  depresi: [
    {
      min_skor: 0,
      max_skor: 9,
      grade: 'Normal',
      judul: 'Depresi: Normal',
      deskripsi:
        'Hasil skrining menunjukkan bahwa gejala depresi yang kamu laporkan berada dalam rentang normal. Saat ini, skor yang kamu peroleh belum menunjukkan tingkat gejala depresi yang tinggi berdasarkan kategori yang digunakan. Tetap beri perhatian pada kebutuhan emosionalmu, lakukan aktivitas yang kamu sukai, dan jaga hubungan dengan orang-orang yang membuatmu merasa nyaman.',
    },
    {
      min_skor: 10,
      max_skor: 13,
      grade: 'Ringan',
      judul: 'Depresi Ringan',
      deskripsi:
        'Hasil skrining menunjukkan adanya gejala depresi pada kategori ringan. Kamu mungkin sesekali merasa sedih, kurang bersemangat, atau kehilangan minat terhadap beberapa hal yang biasanya kamu nikmati. Cobalah menjaga rutinitas yang positif, memberi waktu untuk diri sendiri, dan berbagi cerita dengan orang yang kamu percaya. Jika perasaan tersebut terus berlangsung atau semakin mengganggu, kamu dapat mencari dukungan profesional.',
    },
    {
      min_skor: 14,
      max_skor: 20,
      grade: 'Sedang',
      judul: 'Depresi Sedang',
      deskripsi:
        'Hasil skrining menunjukkan bahwa gejala depresi yang kamu laporkan berada pada kategori sedang. Pengalaman seperti suasana hati yang menurun, berkurangnya minat, atau perasaan putus asa mungkin menjadi hal yang perlu kamu perhatikan. Berikan ruang bagi dirimu untuk memahami apa yang sedang dirasakan. Jika keluhan menetap atau mulai memengaruhi aktivitas sehari-hari, disarankan untuk berkonsultasi dengan psikolog agar memperoleh dukungan yang sesuai.',
    },
    {
      min_skor: 21,
      max_skor: 27,
      grade: 'Berat',
      judul: 'Depresi Berat',
      deskripsi:
        'Hasil skrining menunjukkan bahwa gejala depresi yang kamu laporkan berada pada kategori berat. Gejala seperti perasaan sedih yang intens, hilangnya antusiasme, atau rasa putus asa dapat menjadi pengalaman yang perlu mendapat perhatian lebih. Kamu tidak perlu menghadapinya sendirian. Cobalah berbagi dengan orang yang kamu percaya dan pertimbangkan untuk segera berkonsultasi dengan psikolog atau tenaga profesional kesehatan mental.',
    },
    {
      min_skor: 28,
      max_skor: 42,
      grade: 'Sangat Berat',
      judul: 'Depresi Sangat Berat',
      deskripsi:
        'Hasil skrining menunjukkan bahwa gejala depresi yang kamu laporkan berada pada kategori sangat berat. Kondisi ini perlu mendapatkan perhatian dan dukungan profesional. Jika memungkinkan, hubungi orang yang kamu percaya agar kamu tidak harus menghadapi situasi ini sendirian. Disarankan untuk segera berkonsultasi dengan psikolog atau tenaga profesional kesehatan mental untuk mendapatkan bantuan yang tepat.',
    },
  ],
  kecemasan: [
    {
      min_skor: 0,
      max_skor: 7,
      grade: 'Normal',
      judul: 'Kecemasan: Normal',
      deskripsi:
        'Hasil skrining menunjukkan bahwa gejala kecemasan yang kamu laporkan berada dalam rentang normal. Saat ini, skor yang kamu peroleh belum menunjukkan tingkat gejala kecemasan yang tinggi berdasarkan kategori yang digunakan. Tetap jaga keseimbangan aktivitas dan istirahat, serta lakukan hal-hal yang membantumu merasa nyaman dan tenang.',
    },
    {
      min_skor: 8,
      max_skor: 9,
      grade: 'Ringan',
      judul: 'Kecemasan Ringan',
      deskripsi:
        'Hasil skrining menunjukkan adanya gejala kecemasan pada kategori ringan. Kamu mungkin sesekali merasa gugup, khawatir, atau mengalami ketegangan dalam situasi tertentu. Cobalah meluangkan waktu untuk beristirahat, melakukan latihan pernapasan, dan mengenali situasi yang membuatmu merasa cemas. Jika keluhan terus berlangsung atau terasa mengganggu, kamu dapat mempertimbangkan untuk mencari dukungan profesional.',
    },
    {
      min_skor: 10,
      max_skor: 14,
      grade: 'Sedang',
      judul: 'Kecemasan Sedang',
      deskripsi:
        'Hasil skrining menunjukkan bahwa gejala kecemasan yang kamu laporkan berada pada kategori sedang. Kamu mungkin mengalami kekhawatiran, ketegangan, atau sensasi fisik seperti jantung berdebar dan sulit bernapas dalam situasi tertentu. Cobalah mengenali pemicu kecemasan dan memberi waktu bagi dirimu untuk menenangkan diri. Jika gejala terasa menetap atau mengganggu aktivitas sehari-hari, pertimbangkan untuk berkonsultasi dengan psikolog.',
    },
    {
      min_skor: 15,
      max_skor: 19,
      grade: 'Berat',
      judul: 'Kecemasan Berat',
      deskripsi:
        'Hasil skrining menunjukkan bahwa gejala kecemasan yang kamu laporkan berada pada kategori berat. Pengalaman seperti rasa khawatir yang intens, ketegangan, atau sensasi fisik yang tidak nyaman mungkin perlu mendapat perhatian lebih. Kamu dapat mencoba berbagi cerita dengan orang yang kamu percaya dan mencari bantuan profesional untuk memahami serta mengelola kecemasan yang kamu alami.',
    },
    {
      min_skor: 20,
      max_skor: 42,
      grade: 'Sangat Berat',
      judul: 'Kecemasan Sangat Berat',
      deskripsi:
        'Hasil skrining menunjukkan bahwa gejala kecemasan yang kamu laporkan berada pada kategori sangat berat. Kondisi ini perlu mendapat perhatian dan dukungan yang memadai. Kamu tidak harus menghadapinya sendirian. Cobalah menghubungi orang yang kamu percaya dan pertimbangkan untuk segera berkonsultasi dengan psikolog atau tenaga profesional kesehatan mental.',
    },
  ],
  stres: [
    {
      min_skor: 0,
      max_skor: 14,
      grade: 'Normal',
      judul: 'Stres: Normal',
      deskripsi:
        'Hasil skrining menunjukkan bahwa gejala stres yang kamu laporkan berada dalam rentang normal. Saat ini, skor yang kamu peroleh belum menunjukkan tingkat gejala stres yang tinggi berdasarkan kategori yang digunakan. Tetap jaga keseimbangan antara aktivitas dan istirahat, serta luangkan waktu untuk melakukan hal-hal yang membantu kamu merasa lebih rileks.',
    },
    {
      min_skor: 15,
      max_skor: 18,
      grade: 'Ringan',
      judul: 'Stres Ringan',
      deskripsi:
        'Hasil skrining menunjukkan adanya gejala stres pada kategori ringan. Kamu mungkin sesekali merasa tegang, mudah kesal, atau kurang sabar ketika menghadapi situasi tertentu. Cobalah memberi waktu untuk beristirahat, mengatur aktivitas, dan melakukan hal-hal yang membantumu merasa lebih tenang. Jika keluhan terus berlangsung, kamu dapat mempertimbangkan untuk mencari dukungan.',
    },
    {
      min_skor: 19,
      max_skor: 25,
      grade: 'Sedang',
      judul: 'Stres Sedang',
      deskripsi:
        'Hasil skrining menunjukkan bahwa gejala stres yang kamu laporkan berada pada kategori sedang. Kamu mungkin mengalami ketegangan, mudah merasa kesal, atau kesulitan untuk bersantai ketika menghadapi berbagai tuntutan. Cobalah mengenali hal-hal yang membuatmu tertekan dan memberi ruang untuk pemulihan. Jika stres mulai terasa menetap atau mengganggu keseharian, kamu dapat berkonsultasi dengan psikolog.',
    },
    {
      min_skor: 26,
      max_skor: 33,
      grade: 'Berat',
      judul: 'Stres Berat',
      deskripsi:
        'Hasil skrining menunjukkan bahwa gejala stres yang kamu laporkan berada pada kategori berat. Pengalaman seperti ketegangan yang meningkat, mudah tersinggung, atau kesulitan menenangkan diri mungkin perlu mendapat perhatian lebih. Kamu bisa mulai dengan mengurangi beban yang memungkinkan untuk dikelola, menjaga waktu istirahat, dan berbagi cerita dengan orang yang kamu percaya. Jika keluhan terus berlangsung, pertimbangkan untuk mencari dukungan profesional.',
    },
    {
      min_skor: 34,
      max_skor: 42,
      grade: 'Sangat Berat',
      judul: 'Stres Sangat Berat',
      deskripsi:
        'Hasil skrining menunjukkan bahwa gejala stres yang kamu laporkan berada pada kategori sangat berat. Kondisi ini perlu mendapat perhatian agar kamu bisa memperoleh dukungan yang sesuai. Cobalah untuk tidak menghadapi semuanya sendirian. Berbagi dengan orang yang kamu percaya dan berkonsultasi dengan psikolog dapat menjadi langkah untuk memahami serta mengelola tekanan yang sedang kamu alami.',
    },
  ],
}

// ============================================================================
// SEEDER FUNCTION: DASS-42
// Menjamin Idempotency (aman dijalankan berkali-kali tanpa duplikasi)
// ============================================================================
export async function seedDASS42(prisma: PrismaClient) {
  console.log('--- Menyemai Master Alat Ukur DASS-42 ---')

  // 1. Master Alat Ukur DASS-42
  const alatUkurDASS42 = await prisma.alatUkur.upsert({
    where: { kode: 'DASS-42' },
    update: {
      nama: 'Depression Anxiety Stress Scale (DASS-42)',
      kategori: 'Kesehatan Mental',
    },
    create: {
      kode: 'DASS-42',
      nama: 'Depression Anxiety Stress Scale (DASS-42)',
      kategori: 'Kesehatan Mental',
    },
  })
  console.log(`    ✓ AlatUkur: ${alatUkurDASS42.nama} (${alatUkurDASS42.kode})`)

  // 2. Produk Paket DASS-42 (Gratis)
  console.log('\n--- Menyemai Produk Paket DASS-42 (Gratis) ---')
  const judulPaketDASS42 = 'Tes Depresi, Kecemasan & Stres (DASS-42)'
  let paketDASS42 = await prisma.paketPsikotes.findFirst({
    where: {
      OR: [
        { judul: judulPaketDASS42 },
        { judul: { contains: 'DASS-42', mode: 'insensitive' } },
        { id_alat_ukur: alatUkurDASS42.id },
      ],
    },
  })

  const paketDASS42Payload = {
    judul: judulPaketDASS42,
    id_alat_ukur: alatUkurDASS42.id,
    jenis_akses: JenisAksesPsikotes.GRATIS,
    harga: 0,
    banner_url: '/images/psikotes/banner-dass42.jpg',
    tentang_tes:
      'Setiap orang bisa mengalami tekanan emosional dengan cara yang berbeda. Tes ini membantu memberikan gambaran tentang tiga aspek, yaitu depresi, kecemasan, dan stres. Kamu dapat mengenali pengalaman seperti perasaan sedih, ketegangan, kekhawatiran, hingga kesulitan untuk merasa tenang dalam menghadapi berbagai situasi.',
    status: 'PUBLISHED',
    perlu_review_psikolog: false,
  }

  if (paketDASS42) {
    paketDASS42 = await prisma.paketPsikotes.update({
      where: { id: paketDASS42.id },
      data: paketDASS42Payload,
    })
  } else {
    paketDASS42 = await prisma.paketPsikotes.create({
      data: paketDASS42Payload,
    })
  }
  console.log(`    ✓ Paket: ${paketDASS42.judul} (Gratis)`)

  // 3. 42 Butir Soal & 168 Opsi Jawaban DASS-42
  for (const q of DASS42_SOAL) {
    let soal = await prisma.soalPsikotes.findFirst({
      where: { id_paket: paketDASS42.id, urutan: q.no },
    })

    if (soal) {
      soal = await prisma.soalPsikotes.update({
        where: { id: soal.id },
        data: { pertanyaan: q.text },
      })
    } else {
      soal = await prisma.soalPsikotes.create({
        data: { id_paket: paketDASS42.id, urutan: q.no, pertanyaan: q.text },
      })
    }

    for (const opt of DASS42_OPSI) {
      const existingOpt = await prisma.pilihanJawaban.findFirst({
        where: { id_soal: soal.id, bobot: opt.bobot },
      })
      if (existingOpt) {
        await prisma.pilihanJawaban.update({
          where: { id: existingOpt.id },
          data: { label: opt.label, teks_jawaban: opt.text },
        })
      } else {
        await prisma.pilihanJawaban.create({
          data: {
            id_soal: soal.id,
            label: opt.label,
            teks_jawaban: opt.text,
            bobot: opt.bobot,
          },
        })
      }
    }
  }
  console.log('    ✓ 42 Soal & 168 Pilihan Jawaban tersimpan di database.')

  // 4. Kategori Interpretasi DASS-42
  for (const item of DASS42_INTERPRETASI) {
    const existing = await prisma.interpretasiPsikotes.findFirst({
      where: {
        id_paket: paketDASS42.id,
        min_skor: item.min_skor,
        max_skor: item.max_skor,
      },
    })
    if (existing) {
      await prisma.interpretasiPsikotes.update({
        where: { id: existing.id },
        data: {
          grade: item.grade,
          judul: item.judul,
          deskripsi: item.deskripsi,
        },
      })
    } else {
      await prisma.interpretasiPsikotes.create({
        data: {
          id_paket: paketDASS42.id,
          min_skor: item.min_skor,
          max_skor: item.max_skor,
          grade: item.grade,
          judul: item.judul,
          deskripsi: item.deskripsi,
        },
      })
    }
  }
  console.log('    ✓ 5 Kategori Interpretasi DASS-42 tersimpan di database.')

  return paketDASS42
}

if (process.argv[1]?.includes('seed-dass42')) {
  const p = new PrismaClient()
  seedDASS42(p)
    .then(async () => {
      await p.$disconnect()
    })
    .catch(async (e) => {
      console.error('❌ Error saat menjalankan seed-dass42:', e)
      await p.$disconnect()
      process.exit(1)
    })
}
