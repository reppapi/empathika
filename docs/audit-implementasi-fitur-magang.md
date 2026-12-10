# Audit Implementasi Fitur Platform Empathika (Bahan Laporan Magang)

Dokumen ini berisi hasil audit menyeluruh dan faktual terhadap implementasi aktual di codebase Empathika (`frontend/src`, `backend/src`, `backend/prisma/schema.prisma`, dan `backend/tests`) untuk lima fitur utama:

1. **Psikotes Gratis**
2. **Psikotes Premium**
3. **Tentang Kami**
4. **Home**
5. **Login dengan Google**

Seluruh temuan pada dokumen ini disusun berdasarkan penelusuran langsung kode sumber, membedakan bagian yang **berjalan penuh (*end-to-end*)**, bagian yang **bersifat statis / UI saja**, serta **keterbatasan / catatan teknis** yang ditemukan.

---

## Ringkasan Status Implementasi

| No | Fitur | Status Utama | Penyimpanan Database | Akses Multi-Tenant (Biro) |
| --- | --- | --- | --- | --- |
| 1 | **Psikotes Gratis** | Berjalan penuh (*end-to-end*) | `AlatUkur`, `PaketPsikotes`, `SoalPsikotes`, `PilihanJawaban`, `InterpretasiPsikotes`, `BookingPsikotes`, `JawabanPsikotes`, `HasilTes`, `Client` (`Tamu Anonim`) | Didukung (subdomain / query `?biro=`, isolasi statistik per `id_biro`) |
| 2 | **Psikotes Premium** | Berjalan penuh (*offline clinic + admin/biro management*) | `PaketPsikotes` (`BERBAYAR`), `BookingPsikotes`, `Transaksi`, `Invoice`, `Client`, `Psikolog`, `Biro` | Didukung (`id_biro` & `id_biro_tenant`, read-only untuk Admin Biro, CRUD oleh Admin Pusat) |
| 3 | **Tentang Kami** | Berjalan penuh (pusat & biro), ada catatan minor validasi tab 1 | `SiteSetting` (`tentang_kami`, `galeri_biro:<id>`), `Biro` | Didukung penuh (`[slug]` subdomain + header `x-biro-slug` + SSR metadata) |
| 4 | **Home** | Berjalan penuh (gabungan data DB + section layanan statis) | `SiteSetting` (`hero_banners`, `tentang_kami`), `Event`, `Psikolog`, `PaketPsikotes`, `Account`, `Biro` | Didukung (branding biro, tema CSS `--biro-theme-color`, psikolog & link bertenant) |
| 5 | **Login dengan Google** | Berjalan penuh (berbasis Google Identity Services ID Token), ada catatan teknis | `Account` | Didukung penuh (redirect & tema biro otomatis untuk role `BIRO`) |

---

## 1. Fitur Psikotes Gratis

### 1.1 Tujuan dan Fungsi
Menyediakan layanan asesmen psikologis mandiri secara daring tanpa biaya bagi pengunjung publik (*guest/anonymous*) untuk melakukan skrining awal kondisi psikologis (depresi, kecemasan, stres, trauma anak/remaja, dan kecanduan gim), lengkap dengan perhitungan skor otomatis, interpretasi terstandar, saran tindak lanjut, serta rekomendasi tes lanjutan yang relevan.

### 1.2 Halaman, Komponen, dan Route
- **Route Publik (`frontend/src/app/(public)/`):**
  - `/layanan/psikotes` → `layanan/psikotes/page.tsx` (katalog layanan kategori `02`)
  - `/psikotes/[testId]` → `psikotes/[testId]/page.tsx` (`PsikotesDetailClient`)
  - `/psikotes/[testId]/mulai` → `psikotes/[testId]/mulai/page.tsx` (`PsikotesMulaiClient`)
  - `/psikotes/[testId]/hasil` → `psikotes/[testId]/hasil/page.tsx` (`PsikotesHasilClient` → `PsikotesHasilGratisClient`)
- **Komponen Client (`frontend/src/features/psikotes/components/client/`):**
  - `catalog/PsikotesDetailClient.tsx`: Halaman detail informasi tes, target usia, jumlah soal, panduan, benefit gratis, dan tombol mulai.
  - `catalog/PsikotesMulaiClient.tsx`: Antarmuka pengerjaan soal per butir, progress bar, penyimpanan progres otomatis ke `sessionStorage`, auto-advance 350ms, dan pengiriman jawaban.
  - `hasil/PsikotesHasilClient.tsx`: Router tampilan hasil tes.
  - `hasil/PsikotesHasilGratisClient.tsx`: Tampilan hasil skor, grafik/skala subdimensi (CDI, RCMAS, CATS, CHOCI-R, PBQ), `InterpretasiCard`, ilustrasi `SelfCareIllustration`, tombol ulangi tes, CTA konseling, dan rekomendasi tes.
  - `hasil/PsikotesRekomendasiSection.tsx`: Seksi 2 kartu rekomendasi tes relevan.
  - `hasil/InterpretasiCard.tsx`: Kartu kategori/grade dan deskripsi interpretasi.
- **Utilitas & Service Frontend:**
  - `frontend/src/services/psikotes.service.ts` (`psikotesService`)
  - `frontend/src/features/psikotes/utils/navigationHistory.ts` (`navigateToPsikotesHasil`, `markPsikotesDetailOrigin`, `clearPsikotesDetailOrigin`)
  - `frontend/src/features/psikotes/utils/instrumentDetector.ts` (`getInstrumentCode`, `getInstrumentTargetUsia`)
  - `frontend/src/features/psikotes/hooks/usePsikotesTest.ts`
- **Backend (`backend/src/modules/psikotes/`):**
  - `psikotes.route.ts`, `psikotes.controller.ts`, `psikotes.service.ts`, `psikotes.repository.ts`, `psikotes.schema.ts`, `hasil-token.ts`
  - `repositories/psikotes-paket.repository.ts`, `repositories/psikotes-pengerjaan.repository.ts`, `repositories/psikotes-booking.repository.ts`, `repositories/psikotes-peserta.repository.ts`, `repositories/retensi-psikotes.helper.ts`
  - `alat-ukur/index.ts` & modul instrumen: `gad-7`, `phq-9`, `dass-42`, `igds9-sf`, `rcmas`, `cdi`, `cats` (masing-masing memiliki `config.ts` dan `scoring.ts`).

### 1.3 Alur Penggunaan End-to-End
1. **Katalog → Detail (`/psikotes/[testId]`):**
   Pengguna memilih tes gratis dari Home/Layanan → `PsikotesDetailClient` memanggil `GET /psikotes/:id` → menampilkan informasi tes (`judul`, `target_usia`, `tentang_tes`, `jumlah_soal`, panduan `DEFAULT_GUIDELINES`, `UNIVERSAL_FREE_BENEFITS`) → pengguna menekan CTA **"Mulai Tes Gratis"**.
2. **Pengerjaan Tes (`/psikotes/[testId]/mulai`):**
   `PsikotesMulaiClient` memuat soal asli dari database (`soal_psikotes` + `pilihan_jawaban`). Tidak ada pengisian formulir identitas untuk tes gratis. Progres jawaban disimpan otomatis ke `sessionStorage` (`empathika_psikotes_progress_${testId}`) agar aman jika halaman di-refresh.
   - Mendukung logika khusus instrumen: pertanyaan fungsional tambahan pada `GAD-7`/`PHQ-9`, skrining kejadian traumatis (*PTE*) & distress pada `CATS` (mode kuesioner anak tunggal), serta dukungan multi-item/isian teks pada `CHOCI-R`.
3. **Submit & Pemrosesan Skor (`POST /psikotes/:id/submit`):**
   - Backend memvalidasi jawaban melalui `submitPsikotesSchema` dan memverifikasi bahwa seluruh `id_soal` dan `id_pilihan` berasal dari paket terkait (mencegah duplikasi atau manipulasi pilihan).
   - Perhitungan skor `hitungSkorAlatUkur` (dan pencocokan `interpretasi_psikotes`) dilakukan **di luar `$transaction`** untuk mempercepat waktu transaksi database.
   - Di dalam `$transaction`: sistem mencari/membuat `Client` **`Tamu Anonim`** (`no_telepon: null`, `id_biro` sesuai tenant), membuat baris `BookingPsikotes` baru (`id_transaksi: null`, `status_pengerjaan: 'SELESAI'`), menyimpan butir jawaban ke `JawabanPsikotes` (jika soal dari DB), dan menyimpan skor akhir + `snapshot_jawaban` ke `HasilTes`.
4. **Instant Result (`sessionStorage`) & Navigasi Back-Swipe:**
   - Frontend menghapus progres sementara, menyimpan cache hasil ke `sessionStorage` (`empathika_hasil_instant_${id_booking}` berisi `dbPackage` & `detailSkor`), lalu memanggil `navigateToPsikotesHasil` yang mengeksekusi `router.replace(...)`.
   - Penggunaan `router.replace` menggantikan entri `/mulai` dengan `/hasil` di riwayat browser sehingga *back-swipe* pertama dari halaman hasil kembali ke halaman detail, dan *back-swipe* kedua kembali ke Home/Layanan.
5. **Halaman Hasil & Rekomendasi (`/psikotes/[testId]/hasil`):**
   - `PsikotesHasilGratisClient` membaca cache `sessionStorage` terlebih dahulu agar hasil tampil instan tanpa menunggu fetch ulang; jika cache tidak tersedia (misalnya akses URL langsung), frontend melakukan fetch ke `GET /psikotes/:id` dan `GET /psikotes/booking/:bookingId/hasil`.
   - Menampilkan tingkat/grade, penjelasan kondisi, skala visual formal (CDI, RCMAS, CATS), saran tindak lanjut, tombol **"Ulangi Tes"** (`router.replace` ke `/mulai`), CTA **"Jadwalkan Konsultasi"** (`/konseling`), dan 2 kartu **Rekomendasi Tes untuk Kamu** (`PsikotesRekomendasiSection`) yang diprioritaskan berdasarkan `RELEVANT_INSTRUMENT_MAP` (tes serumpun/kategori serupa).

### 1.4 Form, Interaksi, & Kondisi State (Loading, Error, Empty, Fallback)
- **Interaksi Pengerjaan:** Radio-card pilihan jawaban dengan auto-advance 350ms (`advanceTimeoutRef`), tombol **Sebelumnya** / **Lanjutkan** / **Selesai & Lihat Hasil**, progress bar persentase, serta input teks/checklist khusus untuk skrining CATS.
- **Loading State:** Spinner `Loader2` saat memuat detail paket, daftar soal, dan proses submit (`isSubmitting` mencegah klik ganda).
- **Error & Empty State:** Tampilan `WifiOff` + tombol **"Coba Lagi"** dan **"Kembali"** jika koneksi backend gagal; pesan `AlertCircle` jika paket tidak ditemukan, belum memiliki soal di DB, atau terjadi kesalahan validasi jawaban belum lengkap.
- **Fallback:** `PsikotesDetailClient` fallback `target_usia` ke `getInstrumentTargetUsia` bila kosong (meski kini seluruh 13 paket sudah disinkronkan di DB); `PsikotesHasilGratisClient` fallback ke API apabila cache `sessionStorage` kosong.

### 1.5 Struktur Database, Validasi, Keamanan, & Retensi
- **Tabel Terkait:** `AlatUkur`, `PaketPsikotes` (`jenis_akses = GRATIS`), `SoalPsikotes`, `PilihanJawaban`, `InterpretasiPsikotes`, `BookingPsikotes`, `JawabanPsikotes` (`@@unique([id_booking, id_soal_psikotes])`), `HasilTes` (`snapshot_jawaban`, `detail_skor`), dan `Client` (`Tamu Anonim`).
- **Validasi & Keamanan:**
  - Rate limiter `submitLimiter` (maksimal 10 request/menit/IP) dan `hasilLimiter` (30 request/menit/IP).
  - Validasi Zod (`submitPsikotesSchema`) serta validasi kepemilikan `id_soal` & `id_pilihan` pada paket yang bersangkutan.
  - Isolasi tenant melalui `resolveBiroIdFromRequest` sehingga pengerjaan gratis di subdomain biro terhitung pada statistik **Pengguna Psikotes Gratis** milik biro terkait.
- **Retensi Otomatis 6 Bulanan (`retensi-psikotes.helper.ts`):**
  - `purgeExpiredPsikotesData` membersihkan `HasilTes`, `JawabanPsikotes`, dan `BookingPsikotes` (baik `GRATIS` maupun `BERBAYAR`) per periode semester (Jan–Jun & Jul–Des) setelah masa tenggang 3 hari (**1–3 Jan** & **1–3 Jul WIB**). Data `Transaksi` tidak ikut dihapus.

### 1.6 Fitur Admin & Pengujian
- **Admin Pusat (`/admin/psikotes` & `/admin/psikotes/[id]`):**
  - Kartu statistik **Pengguna Psikotes Gratis** (total agregat pusat + seluruh biro).
  - Manajemen katalog (`TabPaketPsikotes` & `AdminDetailPaketClient`): tambah/edit/hapus paket, edit `judul`, `tentang_tes`, `target_usia`, upload `banner_url`, daftar soal (pagination 10/halaman), dan edit rentang skor `InterpretasiPsikotes` (`PATCH /psikotes/:id/interpretasi`).
- **Admin Biro (`/admin-biro/psikotes`):**
  - Kartu statistik **Pengguna Psikotes Gratis** khusus milik biro/tenant terkait (read-only katalog & statistik).
- **Automated Tests (`backend/tests/`):**
  - `cdi-scoring.test.ts`, `cdi-audit.test.ts`, `rcmas-scoring.test.ts`, `cats-scoring.test.ts`, `cats-audit.test.ts`, `psikotes-pipeline-audit.test.ts`, `psikotes-purge.test.ts`, `psikotes-security.test.ts`.

### 1.7 Permasalahan yang Ditemukan & Perbaikan yang Sudah Diterapkan
1. **Performa Submit Lambat & Double-Submit:** Perhitungan skor & pembacaan soal dipindahkan ke luar `$transaction` dan hasil langsung di-cache di `sessionStorage` untuk render instan halaman hasil.
2. **CATS Multi-Kuesioner:** Disederhanakan menjadi kuesioner anak tunggal (menghapus section orang tua) dan perbaikan tampilan skala visual (CDI, RCMAS, CATS).
3. **Bug Back-Swipe History Loop:** Menghapus manipulasi `window.history.replaceState({ _N: true })` / `pushState` di `navigationHistory.ts` dan `PsikotesHasilClient.tsx` dan menggantinya dengan `router.replace` murni.
4. **Pembersihan Data & Schema Lama:** Menghapus paket legacy *"Instrumen Skrining Awal Asesmen"*, menghapus kolom kosong `psikoedukasi` & `perlu_review_psikolog` pada `PaketPsikotes`, menyinkronkan `target_usia` 13 paket di DB, serta memperluas auto-purge 6 bulanan untuk mencakup data `GRATIS`.

---

## 2. Fitur Psikotes Premium

### 2.1 Tujuan dan Fungsi
Menyediakan layanan asesmen psikologis berbayar (`CHOCI-R`, `M-PACI`, `MACI-II`, `MACI`, `MCMI-IV`, `PBQ`) yang dilaksanakan secara **tatap muka (*offline*) di klinik**, dengan alur pendaftaran/konsultasi awal melalui Admin via WhatsApp, serta pengelolaan peserta, jadwal mingguan, penugasan psikolog, status review, pencatatan transaksi/invoice, dan arsip retensi 6 bulanan di panel Admin & Biro.

### 2.2 Halaman, Komponen, dan Route
- **Route Publik:** `/layanan/psikotes` & `/psikotes/[testId]` (`PsikotesDetailClient` mode berbayar).
  - Rute `/psikotes/bayar` dan `/psikotes/checkout` sudah dialihkan (*redirect*) ke alur katalog karena transaksi premium kini ditangani offline oleh Admin.
- **Route Admin Pusat:**
  - `/admin/psikotes` → `AdminPsikotesClient` (tab **Peserta & Jadwal Psikotes** + tab **Katalog Tes**).
  - `/admin/psikotes/[id]` → `AdminDetailPaketClient`.
- **Route Admin Biro:**
  - `/admin-biro/psikotes` → `AdminPsikotesClient` (`isBiroContext={true}`).
- **Komponen Admin (`frontend/src/features/psikotes/components/admin/`):**
  - `AdminPsikotesClient.tsx`: Pengelola state terpusat, fetch data peserta & katalog, sinkronisasi status ke backend.
  - `TabPesertaPsikotes.tsx`: 2 kartu statistik (*Peserta Psikotes Premium* & *Pengguna Psikotes Gratis*), banner peringatan retensi 3 hari + export CSV arsip, filter dropdown paket/rentang waktu/status tab, pencarian lintas status, tabel peserta, modal tambah/edit peserta, dan tombol export CSV.
  - `JadwalMingguanPsikotes.tsx`: Kalender grid mingguan (Senin–Minggu) dengan navigasi mundur hingga 26 minggu (6 bulan), penanda warna status, dan klik kartu ke detail peserta.
  - `ModalDetailPeserta.tsx`: Modal detail peserta, status pengerjaan (`Sedang Direview` & `Selesai`), kontak WA, informasi transaksi/biro, dan hapus peserta.

### 2.3 Alur Penggunaan End-to-End
1. **Halaman Detail Publik (`/psikotes/[testId]`):**
   - Backend (`PsikotesController.sanitizePaidPaketForPublic`) mengosongkan `soal_psikotes` dan `interpretasi_psikotes` agar materi tes berbayar tidak terekspos ke publik.
   - `PsikotesDetailClient` menampilkan konten `tentang_tes` berformat markdown (`#`, `##`, `-`), informasi `Metode Pelaksanaan: Tatap Muka (Offline)`, tarif per sesi, `UNIVERSAL_PAID_BENEFITS`, dan tombol CTA **"Tertarik dengan tes ini? Hubungi lewat Admin"** yang membuka WhatsApp (`wa.me/6287878785498`) dengan template pesan otomatis mencakup judul tes serta asal biro (`Asal Biro: ...` jika diakses dari tenant biro, atau `Empathika Pusat`).
2. **Input Manual Peserta oleh Admin (`POST /psikotes/booking`):**
   - Admin Pusat membuka modal **Tambah Peserta** di `TabPesertaPsikotes`, mengisi: Paket Psikotes Berbayar, Nominal (`harga`), Nama Lengkap, No WhatsApp (dinormalisasi ke `628...`), Metode Pembayaran (`TRANSFER_BANK`, `E_WALLET`, `QRIS`), Tanggal Transaksi (`tanggal_bayar` dengan offset `+07:00`), Tanggal & Jam Tes (`tanggal_tes` `+07:00`), Psikolog Pemeriksa (`id_psikolog`), Asal Biro (`id_biro`), dan Catatan.
   - Backend membuat/mencari `Client`, membuat `Transaksi` (`tipe_transaksi: 'PSIKOTES'`, `status_pembayaran: 'PAID'`, `id_biro_tenant`), dan membuat `BookingPsikotes` (`status_pengerjaan: 'BELUM_MULAI'`, `riwayat_kesehatan: { tanggal_tes, catatan }`).
3. **Monitoring Jadwal & Pengelolaan Status (`PATCH /psikotes/booking/:bookingId`):**
   - Peserta tampil di `JadwalMingguanPsikotes` dan `TabPesertaPsikotes`. Pada tab tabel, peserta berstatus **Belum Mulai** diurutkan secara *ascending* berdasarkan jadwal tes terdekat (paling atas = paling dekat), diikuti **Sedang Direview**, lalu **Selesai** di bagian bawah.
   - Kotak pencarian pada `TabPesertaPsikotes` mencari lintas seluruh status (`Semua`, `Belum Selesai`, `Selesai`) meskipun admin sedang membuka tab tertentu.
   - Pada `ModalDetailPeserta`, Admin dapat menandai status **Sedang Direview** (`SEDANG_DIREVIEW`) atau **Selesai** (`SELESAI`).
   - Pada **Agenda & Peringatan** di Dashboard Utama (`AdminService.getDashboardAgenda`), jadwal psikotes terdekat dengan status `BELUM_MULAI` ikut ditampilkan (yang berstatus `SEDANG_DIREVIEW` dan `SELESAI` tidak ditampilkan di agenda mendatang).
4. **Sinkronisasi Invoice (`backend/src/modules/invoice/invoice.service.ts` & `psikotes.route.ts`):**
   - Saat invoice diterbitkan (`terbitkanInvoice`) maupun saat admin mengedit peserta (`PATCH /psikotes/booking/:bookingId`), snapshot `Invoice` disinkronkan dengan data psikotes: `nama_psikolog` dari `bookingPsikotes.psikolog` (fallback `'Belum Ditentukan'`), `jenis_sesi = 'OFFLINE'`, `tanggal_sesi` dari `tanggal_tes`, dan `tanggal_bayar` dari `transaksi.tanggal_bayar`.
5. **Retensi 6 Bulanan & Peringatan Export CSV (Masa Tenggang 3 Hari):**
   - Pada tanggal **1–3 Januari** dan **1–3 Juli WIB**, jika terdapat data peserta berbayar dari semester sebelumnya, `TabPesertaPsikotes` menampilkan banner peringatan amber beserta tombol **"Download CSV Arsip"** (dengan proteksi CSV formula injection).
   - Mulai **4 Januari** / **4 Juli WIB**, `purgeExpiredPsikotesData` otomatis menghapus `BookingPsikotes`, `JawabanPsikotes`, dan `HasilTes` semester lalu, sementara data keuangan (`Transaksi`, `Invoice`, `PembagianTransaksi`) **tetap utuh** tidak ikut dihapus.

### 2.4 Validasi, Otorisasi, & Isolasi Tenant
- **Validasi:** `createBookingPsikotesSchema` (Zod), validasi whitelist `BELUM_MULAI` / `SEDANG_DIREVIEW` / `SELESAI` pada `PATCH /booking/:bookingId`, dan `bookingLimiter` (10 req/menit/IP).
- **Otorisasi:**
  - Mutasi booking (`POST/PATCH/DELETE /booking`) dan CRUD katalog paket menggunakan `adminGuard` (khusus `ADMIN` pusat).
  - Pembacaan daftar peserta & statistik (`GET /psikotes/peserta`) menggunakan `adminOrBiroGuard`.
  - Akses endpoint hasil (`GET /psikotes/booking/:bookingId/hasil`) pada paket `BERBAYAR` dilindungi token HMAC-SHA256 (`hasil-token.ts` dengan `crypto.timingSafeEqual`) kecuali diakses oleh `ADMIN`, `PSIKOLOG`, atau `BIRO` pemilik data.
- **Isolasi Tenant:** Untuk akun `BIRO`, `PsikotesController.getPeserta` memaksa `id_biro` dari akun JWT, dan frontend menyembunyikan baris Pusat serta menonaktifkan aksi tambah/edit/hapus/ubah status agar Admin Biro hanya memantau peserta tenant-nya secara *read-only*.

### 2.5 Perubahan & Catatan Teknis yang Teridentifikasi
1. **Pembersihan Kode & Schema Legacy:** Model `PesertaPsikotes` serta kolom `id_layanan`, `is_asesmen_online`, `kode_akses`, `claimed_at`, `wa_sent_at` pada `BookingPsikotes` telah dihapus; enum `StatusPengerjaan` diubah dari `SEDANG_MENGERJAKAN` menjadi `SEDANG_DIREVIEW`. *(Pastikan `npx prisma db push` & `npx prisma generate` dijalankan pada server lokal/produksi).*
2. **Alur Review Psikolog Online Lama:** Method review online (`getReviewList`, `submitReview`, `releaseReviewTicket`, `assignPsikolog`) pada `psikotes.repository.ts` saat ini berstatus stub nonaktif karena digantikan alur offline; sisa props legacy pada `ModalDetailPeserta.tsx` tidak aktif dipakai pada alur offline.
3. **Catatan Test:** `backend/tests/psikotes-purge.test.ts` lulus 100% (4/4), namun deskripsi blok `describe` masih berlabel `3-Month Retention Lifecycle` dari versi sebelumnya.

---

## 3. Fitur Tentang Kami

### 3.1 Tujuan dan Fungsi
Menyajikan profil institusi Empathika (identitas, galeri kegiatan, narasi perkenalan, nilai organisasi, latar belakang pendirian, profil pimpinan/manajemen, serta ringkasan 5 layanan) secara dinamis kepada pengunjung, dengan dukungan penuh penyesuaian konten dan *branding* untuk setiap tenant/biro mitra.

### 3.2 Halaman, Komponen, dan Route
- **Publik:**
  - `/tentang-kami` → `frontend/src/app/(public)/tentang-kami/page.tsx` (SSR `generateMetadata` membaca header `x-biro-slug` untuk SEO dinamis tenant) → `frontend/src/features/tentang-kami/components/client/TentangKamiClient.tsx` + `CtaSection.tsx`.
  - Akses tenant/biro dilakukan lewat subdomain (`[slug].empathika.com` / `[slug].localhost:3000`) atau query `?biro=slug` yang diproses oleh `frontend/src/middleware.ts` dan `TenantContext.tsx` (tidak memakai path route terpisah `/biro/[slug]/tentang-kami`).
- **Admin Utama:**
  - `/admin/tentang-kami` → `frontend/src/app/(admin)/admin/tentang-kami/page.tsx` → `AdminTentangKamiClient.tsx`.
- **Admin Biro:**
  - `/admin-biro/profile` → `frontend/src/app/(admin)/admin-biro/profile/page.tsx` → `ProfilBiroClient.tsx` (bagian `2.5. Konten Halaman Tentang Kami`).
- **Service & Backend:**
  - `frontend/src/services/tentang-kami.service.ts` (`tentangKamiService`), `frontend/src/services/biro.service.ts` (`biroPublicService`, `biroAdminService`).
  - `backend/src/modules/admin/` (`admin.route.ts`, `admin.controller.ts`, `admin.service.ts`, `admin.repository.ts`, `admin.schema.ts`).
  - `backend/src/modules/biro/` (`biro.route.ts`, `biro.controller.ts`, `biro.service.ts`, `biro.schema.ts`).

### 3.3 Section UI, Form Input, & Alur Data
- **Section Halaman Publik (`TentangKamiClient.tsx`):**
  1. **Hero & Bento Grid 6 Foto:** Judul `"Tentang {brandName}"` dengan warna dinamis tema biro (`generateBiroColorShades`), tagline, dan grid 6 foto. Pada mode biro, slot foto kosong otomatis disembunyikan.
  2. **Mari Berkenalan / Sekilas Tentang Biro:** 2 kolom narasi perkenalan (mengambil `mengenalParagraf1` & `mengenalParagraf2` milik biro jika tenant, dengan fallback template nama biro).
  3. **Nilai yang Kami Bawa:** 4 pilar berbentuk chevron interlocking (*hanya tampil pada website utama Empathika, disembunyikan saat `isBiro`*).
  4. **Kenapa Empathika Hadir / Berkolaborasi dengan Empathika:** Foto tim + 3 paragraf narasi.
  5. **Berawal dari Mereka (Pemimpin Section):** Tata letak zigzag profil Pendiri dan Manajer (hanya tampil jika nama/foto terisi).
  6. **Ada untuk Setiap Langkahmu:** 5 kartu bento layanan (Konsultasi, Psikotes, Seminar, Asesmen, Workshop) yang **bersifat statis/hardcoded** di frontend dan terhubung ke `/layanan?category=...` dengan helper `withBiro(...)`.
  7. **Closing CTA (`CtaSection.tsx`):** Ajakan statis dengan tombol **"Daftar Konseling"** menuju `withBiro('/konseling')`.
- **Form Admin Utama (`AdminTentangKamiClient.tsx`):**
  - 5 Tab editor (`Hero & Galeri Foto`, `Mari Berkenalan`, `Nilai yang Kami Bawa`, `Kenapa Kami Hadir`, `Pendiri & Manajer`), upload gambar via `uploadService.uploadImage`, indikator *unsaved changes*, tombol **"Simpan Perubahan"**, dan notifikasi toast.
- **Form Admin Biro (`ProfilBiroClient.tsx`):**
  - Upload 6 slot foto galeri kegiatan (`processAndUploadImage(file, 'biro')`), tombol hapus slot, 2 textarea narasi perkenalan (`maxLength={2000}`), dan tombol **"Simpan Tentang Kami"**.
- **Alur Data API & Database (`SiteSetting` / `site_settings`):**
  - Platform utama: `GET /admin/tentang-kami/public`, `GET /admin/tentang-kami`, `PUT /admin/tentang-kami` → `SiteSetting` dengan `key = 'tentang_kami'`.
  - Tenant biro: `GET /biro/public/:slug/gallery`, `GET /biro/gallery`, `PUT /biro/gallery` → `SiteSetting` dengan `key = 'galeri_biro:<biro.id>'`.

### 3.4 Validasi, Keamanan, & Fallback
- **Validasi & Sanitasi:** `updateTentangKamiSchema` dan `updateBiroGallerySchema` (Zod) memvalidasi URL gambar dengan `safeUrlRegex` (`/^(https?:\/\/|\/uploads\/|\/images\/|\/)/i`) dan `BiroService.sanitizeGalleryUrl` membuang skema berbahaya seperti `javascript:`.
- **Otorisasi & Isolasi:** Endpoint tulis Admin Utama diproteksi `adminGuard`; endpoint Biro diproteksi `authGuard` dengan resolusi `biro.id` langsung dari `accountId` JWT (`resolveBiroForAccount`) sehingga tenant tidak dapat mengubah data tenant lain. Endpoint publik menolak biro berstatus `INACTIVE`/`SUSPENDED` (`404`).
- **Fallback:** Backend fallback ke `DEFAULT_TENTANG_KAMI` jika DB kosong; frontend memiliki cache `localStorage` (`empathika_tentang_kami_content_cache`).

### 3.5 Catatan & Keterbatasan yang Ditemukan
1. **Ketidaksesuaian Validasi Hapus Foto di Tab 1 Admin Utama:** Di `AdminTentangKamiClient.tsx`, tombol **"Hapus"** pada slot galeri mengosongkan URL menjadi `""`, namun `updateTentangKamiSchema` di backend mewajibkan ke-6 slot `hero.gallery` memiliki panjang `.min(1)` sehingga simpan akan ditolak jika ada slot kosong (sedangkan untuk Biro di `updateBiroGallerySchema`, slot kosong `""` diizinkan).
2. **Field `icon` pada 4 Pilar Nilai:** Tidak tersedia input pemilih ikon pada UI `AdminTentangKamiClient.tsx`, sehingga nilai ikon menggunakan bawaan state/DB.

---

## 4. Fitur Home (Beranda)

### 4.1 Tujuan dan Fungsi
Menjadi halaman pendaratan utama (*landing page*) bagi klien untuk melihat promo/highlight terbaru, ringkasan statistik kredibilitas, daftar event mendatang, akses cepat ke layanan konseling/asesmen/blog, profil psikolog, daftar psikotes gratis yang tersedia, serta informasi lokasi klinik dan kontak Empathika (maupun biro mitra saat diakses melalui domain tenant).

### 4.2 Halaman, Komponen, dan Route
- **Publik:** `/` → `frontend/src/app/(public)/page.tsx` → `HomeClient.tsx`.
- **Komponen & Hooks Pendukung:**
  - `frontend/src/features/home/hooks/useHomeSlider.ts` (auto-slide 6000ms, pause on hover).
  - `frontend/src/features/home/hooks/usePsikologSlider.ts` (coverflow horizontal scroll).
  - `frontend/src/features/psikolog/components/client/PsikologCard.tsx`
  - `frontend/src/components/layout/Footer.tsx`
- **Admin Pengelola Konten Home (`/admin/profile`):**
  - `ProfileAdminClient.tsx` → `CardBannerPromoAdmin.tsx` (kelola Hero Banner Promo & Default Slide) & `CardInformasiKontakAdmin.tsx` (kelola alamat, embed link Google Maps, email, nomor WhatsApp).
- **Backend & Database:**
  - `SiteSetting` (`hero_banners`, `tentang_kami`), `Event`, `Psikolog`, `PaketPsikotes`, `Account` (Admin Utama), dan `Biro`.

### 4.3 Section UI & Sumber Data (Dinamis DB vs Statis)
1. **Hero Carousel (Dinamis):** Menggabungkan banner promo aktif (`GET /admin/banners/public`, difilter di server berdasarkan `aktif === true` dan rentang `tanggalMulai`–`tanggalBerakhir`) serta `defaultSlide` dengan foto pendiri dari `tentang_kami`. Tombol CTA dinamis menuju link tujuan (`"Lihat Selengkapnya"` / `"Booking Sesi"`).
2. **Overlapping Stats Section (Campuran):** Angka `"1.000+"` sesi dan `"100%"` kerahasiaan bersifat **statis**, sedangkan jumlah psikolog bersifat **dinamis** (`psychologists.length+`, fallback `"10+"`).
3. **Event Mendatang (`#event`, Dinamis):** Mengambil hingga 4 event `UPCOMING` (`eventService.getList`). Menyediakan tombol **"Daftar"** (`/event/checkout?...` dengan parameter `?biro=slug` bila di tenant) dan empty state menuju `/event?tab=past`.
4. **Jelajahi Layanan Kami (`#layanan`, Statis):** 3 kartu layanan (Konsultasi, Asesmen, Blog) beserta teks dan ikonnya bersifat **hardcoded** di `HomeClient.tsx`.
5. **Kenali Psikolog Kami (`#psikolog`, Dinamis):** Coverflow slider. Pada domain biro, mengambil daftar psikolog dari `biroPublicService.getPsikolog(slug)` dengan fallback ke daftar psikolog pusat jika kosong.
6. **Psikotes Gratis (`#psikotes`, Dinamis):** Grid 4 kolom mengambil paket `PUBLISHED` dengan `jenis_akses !== 'BERBAYAR'` (maksimal 8 paket), tombol **"Ikuti Tes"** ke `/psikotes/{id}`, spinner loading, dan empty state ke `/layanan?category=02`.
7. **Kunjungi Kami & Footer (`#tentang-kami`, Dinamis):** Iframe Google Maps (`linkMapsEmbed`), alamat, email, dan no telepon dari profil Admin Utama (`GET /admin/profile/public`), serta identitas biro pada Footer saat berada di tenant biro.

### 4.4 Manajemen Admin & Keamanan
- **CardBannerPromoAdmin (`/admin/profile`):** Form tambah/edit banner promo (upload gambar dengan fallback DataURL base64, nama iklan, tautan tombol, tanggal mulai/akhir, toggle aktif), editor slide default + reset bawaan, badge status (`Aktif`/`Kadaluarsa`/`Nonaktif`).
- **Keamanan:** Endpoint konfigurasi `GET/PUT /admin/banners` dan `PUT/PATCH /admin/profile` diproteksi `adminGuard` dan validasi Zod (`updateHeroBannersSchema`).

---

## 5. Fitur Login dengan Google

### 5.1 Tujuan dan Fungsi
Memungkinkan staf internal Empathika (`ADMIN`, `BIRO`, `PSIKOLOG`) masuk ke dashboard masing-masing secara cepat menggunakan akun Google tanpa mengetikkan kata sandi, selama email Google tersebut sudah terdaftar dan diaktivasi di sistem.

### 5.2 Halaman, Komponen, Service, & Backend
- **Frontend:**
  - `frontend/src/app/(auth)/login/page.tsx` (mendeteksi konteks tenant biro via query/header/subdomain).
  - `frontend/src/app/(auth)/psikolog/login/page.tsx` (`redirect('/login')`).
  - `frontend/src/features/auth/components/SharedLoginForm.tsx` (inisialisasi SDK Google Identity Services, tombol **"Lanjutkan dengan Google"**, handling credential & redirect).
  - `frontend/src/services/auth.service.ts` (`authService.loginGoogle`).
  - `frontend/src/lib/axios.ts` (interceptor Bearer token, header tenant `x-biro-slug` / `x-biro-id`, auto-logout pada 401).
  - `frontend/src/store/authStore.ts` (Zustand store `empathika-auth`).
- **Backend:**
  - `backend/package.json`: `google-auth-library` (`^11.3.1`).
  - `backend/src/config/env.ts`: `GOOGLE_CLIENT_ID` (opsional).
  - `backend/src/modules/auth/`: `auth.route.ts` (`POST /auth/google`), `auth.controller.ts`, `auth.service.ts` (`loginWithGoogle`), `auth.repository.ts` (`findByEmail`), `auth.schema.ts` (`googleLoginSchema`).
  - `backend/src/plugins/jwt.ts` (`@fastify/jwt`).
  - `backend/src/middlewares/`: `auth-guard.ts`, `admin-guard.ts`, `account-guard.ts`, `dev-bypass.ts`.
- **Database:** Tabel `accounts` (`Account`: `id`, `email`, `password`, `role`, `aktif`, `id_biro`, `tokenVersion`, relasi `biro` & `owned_biro`).

### 5.3 Alur Teknis End-to-End
1. Saat `SharedLoginForm` dimuat dan `NEXT_PUBLIC_GOOGLE_CLIENT_ID` tersedia, frontend menyuntikkan skrip `https://accounts.google.com/gsi/client`, memanggil `google.accounts.id.initialize(...)`, dan merender tombol GSI di `#google-hidden-btn-container`.
2. Ketika pengguna menekan **"Lanjutkan dengan Google"**, frontend memicu klik tombol GSI tersembunyi (atau fallback `google.accounts.id.prompt()`). Pada mode development tanpa `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, muncul `window.prompt` untuk mengirim `mock-google-token:<email>`.
3. Setelah Google mengembalikan `credential` (ID Token), frontend mengirim `POST /auth/google` dengan payload `{ credential, rememberMe }`.
4. Di backend (`AuthService.loginWithGoogle`):
   - Pada non-production, jika `credential` diawali `mock-google-token:`, email diambil langsung untuk pengujian lokal.
   - Pada kondisi normal, `OAuth2Client.verifyIdToken({ idToken: credential, audience })` memverifikasi token dan mengekstrak `email` (lowercase).
   - Mencocokkan `email` secara *case-insensitive* di tabel `accounts` (**tidak ada auto-register**; jika tidak terdaftar mengembalikan `401`).
   - Memeriksa `account.aktif && account.password`; jika belum diaktivasi mengembalikan `403`.
   - Menerbitkan JWT Fastify (`expiresIn`: `'7d'` jika `rememberMe`, `'1d'` jika tidak) berisi `{ id, email, role, nama, tokenVersion }`.
5. Di frontend (`handleSuccessLogin`): menyimpan `access_token` ke cookie + `localStorage` (jika `rememberMe`) atau `sessionStorage` (jika tidak), memperbarui `useAuthStore`, lalu redirect sesuai `role` (`PSIKOLOG` → `/psikolog-web/beranda`, `ADMIN` → `/admin`, `BIRO` → `/admin-biro`).

### 5.4 Status, Keterbatasan, & Temuan Keamanan
1. **Stale Closure `rememberMe` (`SharedLoginForm.tsx`):** `useEffect` inisialisasi GSI memakai dependency array `[]`, sehingga callback menangkap nilai awal `rememberMe = false` meskipun user mencentang "Ingat saya" sebelum klik Google.
2. **Kontainer Tombol GSI Tersembunyi (`className="hidden"`):** Pemicuan `.click()` secara programatik pada elemen di dalam `display: none` berpotensi diblokir di beberapa browser modern atau kebijakan FedCM; fallback `accounts.id.prompt()` juga dapat gagal jika One Tap pernah ditutup user.
3. **`tokenVersion` Belum Dicek di Middleware Guard:** JWT menyertakan `tokenVersion`, namun `auth-guard.ts`, `admin-guard.ts`, dan `account-guard.ts` belum membandingkan `user.tokenVersion` terhadap `account.tokenVersion` di database saat memverifikasi request.
4. **Pengecekan `email_verified` & `GOOGLE_CLIENT_ID` Opsional:** `loginWithGoogle` belum memeriksa `payload.email_verified === true`, dan `GOOGLE_CLIENT_ID` bertipe opsional di `env.ts` sehingga jika kosong parameter `audience` menjadi `undefined`.
5. **Syarat `!account.password`:** Akun yang belum mengatur password aktivasi tidak diizinkan login dengan Google meskipun emailnya cocok di DB.
6. **Endpoint & Test Belum Lengkap:** `auth.service.ts` di frontend mendefinisikan `refreshToken` ke `POST /auth/refresh`, namun route tersebut belum tersedia di `auth.route.ts`; selain itu belum terdapat automated test khusus untuk `/auth/google` di `backend/tests/`.

