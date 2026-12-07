import { PrismaClient, JenisAksesPsikotes } from '@prisma/client'

// ============================================================================
// DATA ALAT UKUR & PAKET MACI-II (PSIKOTES PREMIUM - OFFLINE)
// ============================================================================
export async function seedMACI2(prisma: PrismaClient) {
  console.log('\n--- Menyemai Master Data Alat Ukur MACI-II ---')

  const alatUkur = await prisma.alatUkur.upsert({
    where: { kode: 'MACI-II' },
    update: {
      nama: 'Millon Adolescent Clinical Inventory-II (MACI-II)',
      kategori: 'Kepribadian & Pola Klinis Remaja',
    },
    create: {
      kode: 'MACI-II',
      nama: 'Millon Adolescent Clinical Inventory-II (MACI-II)',
      kategori: 'Kepribadian & Pola Klinis Remaja',
    },
  })
  console.log(`    ✓ AlatUkur: ${alatUkur.nama} (${alatUkur.kode})`)

  const judulPaket = 'Tes Kepribadian & Pola Klinis Remaja (MACI-II)'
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
    tentang_tes: `Remaja masa kini menghadapi tantangan yang semakin kompleks—mulai dari tekanan akademik, dinamika relasi, hingga pengaruh lingkungan sosial dan digital. Asesmen ini membantu memetakan pola kepribadian dan kondisi psikologis remaja secara lebih relevan dengan konteks saat ini.

# Memahami Pola Kepribadian & Emosi Remaja Masa Kini

## Perubahan yang Terasa Cepat dan Penuh Tuntutan

Di usia remaja, banyak hal terjadi secara bersamaan: perubahan fisik, tuntutan kemandirian, ekspektasi masa depan, serta dinamika pertemanan dan keluarga. Wajar jika sesekali kamu merasa kewalahan, ragu terhadap diri sendiri, atau bingung memahami perasaanmu sendiri.

Cara kamu merespons semua hal tersebut dipengaruhi oleh pola kepribadian yang sedang terbentuk. Mengenali pola ini membantumu memahami mengapa situasi tertentu terasa jauh lebih berat dibandingkan situasi lainnya.

## Memahami Cara Beradaptasi, Bukan Menghakimi

Sebagian remaja belajar menghadapi tekanan dengan menjadi sangat mandiri, sementara sebagian lain mungkin merasa sangat bergantung pada penerimaan orang lain atau memendam perasaannya sendiri.

Tidak ada pola yang sepenuhnya salah. Namun, memahami bagian mana yang membantumu bertumbuh dan bagian mana yang justru menguras energimu adalah langkah penting untuk menjaga kesejahteraan mental.

## Apa yang Bisa Dipelajari dari MACI-II?

MACI-II merupakan versi pembaruan yang dirancang lebih peka terhadap kebutuhan dan tantangan remaja modern. Melalui asesmen ini, psikolog dapat mengeksplorasi pola kepribadian, strategi koping, kekhawatiran perkembangan, serta indikator klinis secara lebih akurat dan terarah.

Hasil asesmen ini bukan diagnosis akhir, melainkan peta awal yang perlu dibahas bersama psikolog melalui wawancara dan observasi langsung agar maknanya benar-benar sesuai dengan kondisimu.

## Mulai Mengenali Kebutuhan Dirimu

- Hal apa yang paling sering menguras energiku secara emosional belakangan ini?
- Saat menghadapi masalah, apakah aku cenderung memendamnya atau mencari bantuan?
- Kebiasaan atau batasan sehat apa yang ingin mulai kubangun untuk diriku sendiri?

## Langkah Menuju Keseimbangan Emosional

Kamu tidak harus memahami semuanya sendirian. Dengan pendampingan psikolog, hasil asesmen dapat menjadi bekal untuk mengenali kekuatan dirimu, mengelola stres dengan lebih sehat, dan membangun relasi yang lebih nyaman dengan diri sendiri maupun orang lain.`,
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

if (process.argv[1]?.includes('seed-maci2')) {
  const p = new PrismaClient()
  seedMACI2(p)
    .then(async () => {
      await p.$disconnect()
    })
    .catch(async (e) => {
      console.error('❌ Error saat menjalankan seed-maci2:', e)
      await p.$disconnect()
      process.exit(1)
    })
}

