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



---

## 6. Fitur Pendukung Lainnya (Asesmen & Login Biasa Admin/Psikolog)

*(Melengkapi 5 fitur utama di atas agar seluruh cakupan pekerjaan MBKM terdokumentasi utuh.)*

### 6.1 Fitur Asesmen (Katalog & Penjadwalan Offline)
- **Halaman & Komponen Frontend:**
  - Route publik: `/layanan/asesmen` (`frontend/src/app/(public)/layanan/asesmen/page.tsx`) → merender `LayananClient` (`initialCategory="05"`) dan `AsesmenKatalogSection.tsx` (`frontend/src/features/asesmen/components/client/AsesmenKatalogSection.tsx`). *(Catatan: direktori legacy `app/(public)/asesmen/` dan `app/(public)/booking/asesmen/` sudah kosong tanpa `page.tsx`).*
  - Fitur publik: pencarian teks, filter kategori (`Semua`, `Kepribadian`, `Kesehatan Mental`, `Kognitif`, `Karier & Minat`, `Kerja & Kepemimpinan`) menggunakan React Query (`["katalog-asesmen"]`), serta CTA **"Isi Formulir Asesmen"** menuju `/kerja-sama/formulir/asesmen`.
  - Admin: `TabPaketAsesmen.tsx` (CRUD katalog modul asesmen ke `/asesmen/admin`, `POST /asesmen`, `PATCH /asesmen/:id`, `DELETE /asesmen/:id`) dan `JadwalAsesmenPicker.tsx` / `useJadwalAsesmenPicker.ts`.
- **Backend & Database:**
  - `backend/src/modules/asesmen/asesmen.route.ts`: CRUD `prisma.katalogAsesmen` (endpoint admin dilindungi `adminGuard`).
  - `backend/src/modules/layanan/layanan.service.ts`: Kategori `ASESMEN` (`'05'`) memetakan `tarif_asesmen` (`online`, `offline_weekday`, `offline_weekend`) dari `Layanan.tarif_tenaga_ahli`.
  - `backend/src/modules/booking/` (`booking.service.ts`, `booking.repository.ts`): Jadwal asesmen menggunakan `JadwalSlot.tipe_jadwal = 'ASESMEN'` yang dipaksa `metode = 'OFFLINE'`.

### 6.2 Login Biasa (Admin, Psikolog, & Biro)
- **Frontend (`frontend/src/features/auth/components/SharedLoginForm.tsx`):**
  - Login terpadu email/password untuk `ADMIN`, `PSIKOLOG`, dan `BIRO` (termasuk normalisasi login admin dan redirect `/psikolog/login` → `/login`).
  - Dukungan **`rememberMe`**: menyimpan `access_token` ke cookie 7 hari + `localStorage` jika dicentang, atau session cookie + `sessionStorage` jika tidak dicentang, lalu memperbarui `useAuthStore` (Zustand) dan melakukan redirect per role (`/admin`, `/psikolog-web/beranda`, `/admin-biro` beserta tema biro).
- **Backend (`backend/src/modules/auth/`):**
  - `POST /auth/login` (`auth.route.ts`, `auth.service.ts`): validasi `loginSchema` (Zod), pencocokan `Account.email` (case-insensitive), verifikasi `aktif && password`, verifikasi hash `bcrypt` (`bcrypt.compare`), dan penerbitan JWT (`1d` / `7d`).
  - Alur pendukung akun: `GET /auth/activation`, `POST /auth/set-password` (`bcrypt.hash` salt 10 + aktivasi akun), `POST /auth/resend-activation` (cooldown 429), `POST /auth/forgot-password` (JWT 30m), `POST /auth/reset-password` (increment `tokenVersion` & update `passwordChangedAt`), serta `changePassword` di `backend/src/modules/psikolog/account-settings.service.ts` (`bcrypt.hash` salt 12 + increment `tokenVersion`).
  - *(Catatan faktual: `login()` pada `auth.service.ts` belum menyertakan `tokenVersion` di payload JWT login biasa—berbeda dengan `loginWithGoogle()`—dan `account-guard.ts` belum membandingkan `tokenVersion` terhadap DB).*

---

# BAGIAN II: AUDIT SHARED DATABASE MULTI-TENANT SECARA MENYELURUH

## 1. Arsitektur Shared Database Multi-Tenant
Platform Empathika menerapkan arsitektur **Shared Database, Shared Schema** (*Logical Tenant Isolation*), di mana platform utama (Empathika Pusat) dan seluruh mitra biro/tenant berbagi satu instance database PostgreSQL dan satu skema Prisma yang sama (`backend/prisma/schema.prisma`), dengan pemisahan data menggunakan:
1. **Kolom Diskriminator Tenant (`id_biro` / `id_biro_tenant`)** pada entitas akun dan operasional.
2. **Pola Key-Prefix (`galeri_biro:<biroId>`)** pada tabel konfigurasi `SiteSetting`.
3. **Resolusi Tenant Berbasis Subdomain (Model 2)** pada layer frontend (`[slug].empathika.com`, `[slug].localhost:3000`, `[slug].lvh.me:3000`, atau query param dev `?biro=` / `?tenant=`).

```mermaid
flowchart LR
    User["Pengunjung / Staf Biro"] -->|"Subdomain [slug] / ?biro="| MW["Next.js Middleware (middleware.ts)"]
    MW -->|"Inject x-biro-slug & x-biro-theme-color"| TC["TenantContext & useTenant"]
    TC -->|"GET /biro/public/:slug"| API["Fastify Backend"]
    TC -->|"Simpan biro_profile_[slug] + CSS --biro-theme-color"| AX["Axios Interceptor (axios.ts)"]
    AX -->|"Authorization Bearer JWT + x-biro-slug + x-biro-id"| API
    API -->|"Validasi JWT (role=BIRO -> resolveBiroForAccount)"| DB[("PostgreSQL Shared Schema")]
```

### Alur Resolusi & Propagasi Tenant Context (Frontend → Backend)
1. **`frontend/src/middleware.ts` (`extractSubdomain`, L21–L72):**
   - Mengekstrak `slug` dari hostname (`*.localhost`, `*.lvh.me`, `*.empathika.com`, mengabaikan `www`) atau fallback query `?biro=` / `?tenant=`.
   - Menyuntikkan header `x-biro-slug`, `x-tenant-slug`, dan `x-biro-theme-color` (dari cookie `biro_theme_${slug}`).
   - *Catatan:* Middleware hanya mengecek keberadaan cookie `access_token` untuk `adminRoutes` (`/admin`, `/admin-biro`, `/psikolog-web`, dll.), tanpa memvalidasi role atau kepemilikan tenant di Edge.
2. **`frontend/src/hooks/useTenant.ts` & `frontend/src/context/TenantContext.tsx`:**
   - Memanggil `biroPublicService.getProfile(slug)` untuk memuat profil, logo, dan `warna_tema` biro, lalu menyimpannya ke `localStorage` (`biro_profile_${slug}`) serta menyetel CSS variable `--biro-theme-color` pada `document.documentElement` (kecuali di `/admin-biro` dan `/login`).
   - Helper `withBiro(path)` mengembalikan path absolut tanpa prefix `/biro/[slug]` karena routing telah bermigrasi ke Model 2 (subdomain).
3. **`frontend/src/lib/axios.ts` (L15–L44):**
   - Otomatis menyisipkan `Authorization: Bearer <token>`, `x-biro-slug`, dan `x-biro-id` pada setiap request API. Karena header HTTP dapat dimodifikasi oleh pengguna (*untrusted input*), backend wajib me-resolve ulang `biroId` dari JWT pada seluruh endpoint terproteksi.

---

## 2. Struktur Tabel, Relasi, & Keterkaitan Entitas dengan Tenant

### 2.1 Klasifikasi Entitas dalam Shared Database
1. **Tabel Master Tenant:**
   - **`Biro` (`biros`, `schema.prisma:207–234`)**: Menyimpan identitas tenant (`id`, `slug @unique`, `nama_biro`, `id_account` ke owner, `logoURI`, `warna_tema`, `komisi_persen`, `bank_code`, `nomor_rekening`, `status StatusBiro`).
2. **Tabel dengan Kolom Diskriminator Tenant Langsung:**
   - **`Account` (`accounts`, L135–168)**: `id_biro String?` (relasi `BiroStaff`) dan `owned_biro Biro[]` (relasi `BiroOwner`).
   - **`Client` (`clients`, L187–205)**: `id_biro String?` (`null` = klien Pusat, terisi = klien tenant Biro).
   - **`Transaksi` (`transaksis`, L332–370)**: `id_biro_tenant String?` dan `komisi_biro Decimal?`.
   - **`RiwayatReschedule` (`riwayat_reschedules`, L395–416)**: `id_biro String?` (belum memiliki relasi FK ke `Biro`).
   - **`Payout` (`payouts`, L793–814)**: `id_biro String?` (`null` jika payout ke psikolog).
3. **Tabel dengan Isolasi Key-Prefix:**
   - **`SiteSetting` (`site_settings`, L820–828)**: Key global (`tentang_kami`, `hero_banners`) dan key khusus tenant (`galeri_biro:<biro.id>`).
4. **Tabel Shared Global (Tanpa Kolom `id_biro`):**
   - **Master Global:** `Layanan`, `Spesialisasi`, `AlatUkur`, `PaketPsikotes`, `SoalPsikotes`, `PilihanJawaban`, `InterpretasiPsikotes`, `KatalogAsesmen`, `Event`, `EventDokumentasi`, `ArtikelBlog`, `ProgramKerjaSama`, `FormulirKerjaSama`, `InternshipPosition`.
   - **Operasional Terkait Biro Secara Tidak Langsung:** `Psikolog` (via `Account.id_biro`), `BookingKonsultasi` & `BookingEvent` & `BookingPsikotes` (via `Client.id_biro` dan/atau `Transaksi.id_biro_tenant`), `JadwalSlot`, `JawabanPsikotes`, `HasilTes`, `Invoice`, `PembagianTransaksi` (`penerima_id` polimorfik).

### 2.2 ERD Konseptual Keterkaitan Tenant (`Biro`)

```mermaid
erDiagram
    BIRO ||--o{ ACCOUNT : "staff (id_biro)"
    ACCOUNT ||--o{ BIRO : "owner (id_account)"
    BIRO ||--o{ CLIENT : "memiliki (id_biro)"
    BIRO ||--o{ TRANSAKSI : "tenant (id_biro_tenant)"
    BIRO ||--o{ PAYOUT : "pencairan (id_biro)"
    BIRO ||--o| SITE_SETTING : "key galeri_biro:id"
    ACCOUNT ||--o| PSIKOLOG : "profil"
    CLIENT ||--o{ BOOKING_KONSULTASI : "memesan"
    CLIENT ||--o{ BOOKING_PSIKOTES : "mengerjakan"
    CLIENT ||--o{ BOOKING_EVENT : "mendaftar"
    TRANSAKSI ||--o| BOOKING_KONSULTASI : "membayar"
    TRANSAKSI ||--o| BOOKING_PSIKOTES : "membayar"
    TRANSAKSI ||--o| BOOKING_EVENT : "membayar"
    TRANSAKSI ||--o{ PEMBAGIAN_TRANSAKSI : "komisi"
```

---

## 3. Status Implementasi Multi-Tenant pada Seluruh Modul Backend

Dari total **16 modul** di `backend/src/modules/`:

| Modul | Status Multi-Tenant | Mekanisme Isolasi / Keterangan |
| --- | --- | --- |
| **`biro`** | Terimplementasi (ada celah) | Portal biro (`/biro/account`, `/profile`, `/gallery`, `/jadwal`, `/clients`) memakai `authGuard` & `resolveBiroForAccount(user.id)`. |
| **`admin`** | Terimplementasi (ada celah) | Dashboard metrics/chart/sessions/recent-tx & `/admin/jadwal` memakai `AdminController.resolveBiroId` yang memaksa `BIRO` memakai `biroId` dari akun JWT. |
| **`transaksi`** | Terimplementasi (ada celah) | `GET /transaksi/admin` & `/summary` memaksa `biroId` dari akun `BIRO` (dengan guard sentinel `'__UNLINKED_BIRO__'` jika belum terhubung). Checkout menyimpan `id_biro_tenant`. |
| **`psikotes`** | Terimplementasi | `GET /psikotes/peserta` memaksa `id_biro` dari akun `BIRO`; `GET /booking/:id/hasil` mengecek `isBookingPsikotesOwnedByBiro`; submit/booking publik membaca `id_biro` tenant. |
| **`booking`** | Sebagian / Perlu Perbaikan | `POST /booking/` membaca `x-biro-slug` & `x-biro-id`, tetapi `GET /booking/` memakai `adminGuard` dan `getAllBookings` membaca `user?.id_biro` dari JWT padahal JWT tidak memuat `id_biro`. |
| **`upload`** | Terimplementasi | `GET /upload/dokumen/*` memverifikasi kepemilikan file untuk `BIRO` melalui `isDokumenKeyOwnedByBiro`. |
| **`event`, `blog`, `layanan`, `asesmen`, `kerja-sama`, `internship`, `testimoni`** | Shared Global (Non-Tenant) | Tidak memiliki `id_biro`; data katalog/konten dibagikan secara global dan mutasi dibatasi hanya untuk `ADMIN` pusat (`adminGuard`). |
| **`psikolog`** | Shared Global + Afiliasi | `GET /psikolog` publik bersifat global; di sisi `Biro`, afiliasi psikolog mengacu ke `Account.id_biro`. |
| **`invoice`** | Admin Pusat Only | Tidak punya `id_biro`; seluruh endpoint dilindungi `adminGuard`. |
| **`auth`** | Global + Tenant Lookup | `GET /auth/lookup-tenant` & login mendukung identifikasi `biro` pemilik/staff dan tema tenant saat redirect. |

---

## 4. Temuan Bug, Potensi Kebocoran Data Lintas-Tenant, & Rekomendasi

### 4.1 Temuan Kritis (Perlu Prioritas Perbaikan Sebelum Produksi)
1. **Endpoint Manajemen Biro Tanpa Guard (`backend/src/modules/biro/biro.route.ts:29–66`):**
   `GET /biro/accounts`, `POST /biro/admin/create`, `GET /biro/admin/:accountId`, dan `PUT /biro/admin/:accountId` belum memiliki `preHandler` (`adminGuard`), sehingga berisiko diakses tanpa autentikasi.
2. **Endpoint `GET /transaksi/:id` Tanpa Autentikasi (`backend/src/modules/transaksi/transaksi.route.ts:105–108`):**
   Belum memiliki `preHandler` (`authGuard`/`adminOrBiroGuard`), sehingga detail transaksi beserta `komisi_biro` dan data klien dapat diakses jika ID/kode transaksi diketahui.
3. **Bug Logika `createAccountGuard` (`backend/src/middlewares/account-guard.ts:40`):**
   Kondisi `if (!allowedRoles.includes(user.role) && !allowedRoles.includes("ADMIN"))` selalu mengevaluasi `!allowedRoles.includes("ADMIN")` sebagai `false` karena `"ADMIN"` selalu ada di `psikologOnlyGuard` maupun `adminBiroOrPsikologGuard`, membuat pengecekan `allowedRoles` tidak memblokir role terautentikasi lain.
4. **Aksi Status, Reschedule, & Slot Jadwal oleh `BIRO` Belum Terisolasi Penuh:**
   - `AdminController.updateBookingStatus` & `rescheduleBooking` (`admin.controller.ts:235–262`) tidak meneruskan `request.user` ke `BookingService`, sehingga pengecekan kepemilikan tenant dilewati.
   - `BookingService.deleteJadwalSlot` (`booking.service.ts:1187–1197`) dan `createAdminJadwalSlot` (`L265`) tidak memvalidasi kepemilikan `id_biro` psikolog ketika dipanggil oleh role `BIRO`.

### 4.2 Temuan Tinggi & Sedang (Kebocoran Data Lintas-Tenant)
5. **Cross-Tenant Client Pollution pada Checkout & Booking Publik (`transaksi.service.ts:129–163`, `biro.service.ts:1215–1256`):**
   Pencarian `Client` memakai `no_telepon` + `nama` tanpa memfilter `id_biro`. Jika klien yang sama pernah mendaftar di Biro A lalu bertransaksi di Biro B, `client.id_biro` tetap milik Biro A sehingga filter `OR: [{ id_biro_tenant: biroId }, { client: { id_biro: biroId } }]` membuat transaksi Biro B ikut muncul di dashboard Biro A.
6. **Endpoint Publik Biro Belum Memfilter Tenant (`biro.service.ts`):**
   - `getPublicBiroBookingStatus` (`L1347–1407`) mencari `kode_pesanan` tanpa memvalidasi kepemilikan `biro.id`.
   - `getPublicBiroJadwal` (`L1087–1149`) mengambil seluruh `JadwalSlot` global tanpa filter psikolog milik biro tersebut.
   - `getPublicBiroPsikolog` (`L918–939`) melakukan fallback ke seluruh psikolog platform jika biro belum memiliki staf psikolog.
7. **Fallback Header `x-account-id` di `BiroController` (`biro.controller.ts:36, 53, 122, ...`):**
   Memakai `user?.id || request.headers["x-account-id"]` yang berisiko impersonasi jika guard dilewati pada mode tertentu.
8. **Ketidakcocokan JWT `user?.id_biro` (`booking.service.ts:1242–1244`):**
   Membaca `user?.id_biro` dari payload JWT yang tidak pernah diisi oleh `auth.service.ts`.

### 4.3 Rekomendasi Perbaikan
1. Pasang `adminGuard` pada seluruh rute admin di `biro.route.ts` (`L29–66`) dan `authGuard` / `adminOrBiroGuard` + cek kepemilikan pada `GET /transaksi/:id`.
2. Perbaiki kondisi `account-guard.ts:40` menjadi `if (!allowedRoles.includes(user.role))` dan aktifkan verifikasi `tokenVersion` terhadap database.
3. Teruskan `request.user` di `AdminController.updateBookingStatus`/`rescheduleBooking`, dan tambahkan validasi kepemilikan `psikolog.id_biro === userBiroId` pada `createAdminJadwalSlot` & `deleteJadwalSlot`.
4. Sertakan `id_biro` pada pencarian/pembuatan `Client` di checkout & booking publik (`transaksi.service.ts`, `biro.service.ts`), serta filter `JadwalSlot` dan `getPublicBiroBookingStatus` berdasarkan `biro.id`.
5. Tambahkan `@@index([id_biro])` pada `Client` dan `@@index([id_biro_tenant])` pada `Transaksi` di `schema.prisma` untuk performa query multi-tenant, serta satukan helper `resolveBiroId` di satu middleware terpusat.

---

# BAGIAN III: OUTLINE & PANDUAN PENYUSUNAN LAPORAN MBKM MANDIRI

Berikut adalah struktur lengkap laporan MBKM sampai tingkat subbab, disertai panduan konkret isi, pemetaan pekerjaan aktual, serta daftar dokumen/diagram/screenshot yang perlu disiapkan.

> **Prinsip Pemisahan BAB III vs BAB IV:**
> - **BAB III (Analisis & Perancangan Sistem)** membahas *kondisi masalah, kebutuhan sistem, alur/arsitektur yang dirancang, serta pemodelan UML dan rancangan database/mockup* (bersifat konseptual & rancangan sebelum/selama pembangunan).
> - **BAB IV (Hasil Kegiatan MBKM Mandiri)** membahas *lingkungan kerja nyata (tools & versi), hasil implementasi nyata berupa tampilan antarmuka jadi, potongan logika/API, perbaikan bug, hasil audit keamanan/multi-tenant, serta hasil pengujian (Unit Test & Black Box Testing) yang benar-benar dijalankan*.

---

## BAB I PENDAHULUAN

### 1.1 Latar Belakang
- **Apa yang perlu ditulis:** Konteks program MBKM Mandiri, profil singkat bidang layanan kesehatan mental digital Empathika (konsultasi, psikotes, asesmen, seminar, workshop, dan mitra biro/tenant), serta kebutuhan pengembangan platform web terintegrasi yang mendukung multi-tenant (*shared database*) agar mitra biro dapat memiliki etalase subdomain sendiri namun tetap terkelola terpusat.
- **Pekerjaan relevan yang dimasukkan:** Gambaran umum cakupan peran selama magang sebagai pengembang *full-stack* pada modul inti publik & admin (Home, Tentang Kami, Psikotes Gratis & Premium, Asesmen, Autentikasi Login Biasa & Google, serta rancangan/implementasi *Shared Database Multi-Tenant*).
- **Dokumentasi pendukung:** Kutipan konteks dari `docs/architecture.md` dan `docs/ringkasan-audit-database.md`.

### 1.2 Identifikasi Masalah
- **Apa yang perlu ditulis:** Poin-poin permasalahan teknis dan operasional yang dihadapi sebelum/selama pengembangan:
  1. Kebutuhan memisahkan pengelolaan konten dinamis (Home, Tentang Kami) agar tidak hardcoded namun tetap mendukung kustomisasi per mitra biro.
  2. Kebutuhan alur Psikotes Gratis daring dengan skoring otomatis instan vs Psikotes Premium luring (*offline*) yang membutuhkan manajemen peserta, jadwal mingguan, status pengerjaan/review, sinkronisasi invoice, dan retensi data berkala 6 bulan.
  3. Kebutuhan mekanisme autentikasi terpadu (Login Email/Password dan Login Google) untuk peran internal (`ADMIN`, `BIRO`, `PSIKOLOG`) dengan kontrol sesi yang aman.
  4. Tantangan merancang *Shared Database Multi-Tenant* dalam satu skema PostgreSQL agar data klien, transaksi, peserta psikotes, dan galeri biro terisolasi antar-tenant tanpa duplikasi database.

### 1.3 Tujuan
- **Apa yang perlu ditulis:** Tujuan penyusunan laporan dan tujuan teknis dari pekerjaan magang:
  1. Mengembangkan dan menyempurnakan fitur publik & operasional Empathika (Home, Tentang Kami, Psikotes Gratis & Premium, Asesmen, serta Login Biasa & Google).
  2. Merancang dan mengimplementasikan arsitektur *Shared Database Multi-Tenant* berbasis subdomain/header dan diskriminator `id_biro`/`id_biro_tenant`.
  3. Melakukan audit sistem, optimasi performa, pembersihan skema database/kode legacy, serta pengujian (*unit test* dan *black box testing*) guna memastikan keandalan sistem.

### 1.4 Ruang Lingkup
- **Apa yang perlu ditulis:** Batasan sistem dan modul yang dikerjakan selama MBKM:
  - **Sisi Frontend:** Next.js App Router (Portal Publik/Tenant, Portal Admin Utama `/admin`, Portal Admin Biro `/admin-biro`, dan Login `/login`).
  - **Sisi Backend & Database:** Fastify REST API + Prisma ORM + PostgreSQL untuk modul `psikotes`, `layanan`/`asesmen`, `admin` (Home, Tentang Kami, Dashboard Agenda), `biro` (Multi-Tenant), `auth` (Login Biasa & Google), dan integrasi `transaksi`/`invoice`.
  - **Pengujian:** Pengujian unit backend (Vitest) pada modul psikotes dan pengujian *black box* pada seluruh fitur yang dikerjakan.

---

## BAB II GAMBARAN UMUM INSTANSI & KAJIAN PUSTAKA

> **Catatan Penting:** Jangan mengarang data legalitas, tahun berdiri, atau struktur organisasi Empathika yang tidak ada di codebase. Lengkapi data resmi BAB II dari dokumen profil resmi perusahaan / pembimbing lapangan Empathika.

### 2.1 Sejarah Ringkas
- **Apa yang perlu ditulis:** Sejarah pendirian Empathika, visi-misi, dan perkembangan layanan psikologi dari praktik konvensional menuju platform digital dan kemitraan biro. *(Referensi narasi awal platform dapat dilihat dari konten `DEFAULT_TENTANG_KAMI` di `tentang-kami.service.ts`, namun wajib diverifikasi dengan data resmi instansi).*

### 2.2 Bidang Garapan
- **Apa yang perlu ditulis:** Layanan utama Empathika sesuai katalog sistem: **Konsultasi** (Psikolog, Peer Konselor, Hipnoterapi, Home Visit), **Psikotes** (Gratis Daring & Premium Luring), **Workshop**, **Seminar**, **Asesmen**, serta **Kemitraan B2B / Multi-Tenant Biro**.

### 2.3 Struktur Organisasi
- **Apa yang perlu ditulis:** Bagan struktur organisasi instansi Empathika beserta posisi unit tempat pelaksanaan magang (Tim IT / Software Engineering).
- **Dokumentasi yang perlu disiapkan:** Bagan struktur organisasi resmi dari instansi Empathika.

### 2.4 Deskripsi Kerja Unit
- **Apa yang perlu ditulis:** Tugas dan alur kerja unit pengembang perangkat lunak selama magang: analisis kebutuhan bersama tim, perancangan skema Prisma & API, implementasi frontend–backend, audit bug & keamanan (*code review*), serta pengujian sebelum rilis.

### 2.5 Kajian Pustaka
- **Apa yang perlu ditulis (konsep, teori, dan teknologi yang benar-benar dipakai pada proyek):**
  1. **Arsitektur Web Modern & RESTful API:** Konsep pemisahan *Frontend* (**Next.js App Router**, **React**, **TypeScript**, **Tailwind CSS**) dan *Backend* (**Fastify** REST API dengan validasi skema **Zod**).
  2. **Basis Data Relasional & ORM:** Konsep RDBMS **PostgreSQL** dan Object-Relational Mapping menggunakan **Prisma ORM** (migrasi skema, relasi *one-to-many* / *one-to-one*, transaksi atomik `$transaction`).
  3. **Arsitektur Shared Database Multi-Tenant:** Perbandingan pola multi-tenancy (*Database-per-Tenant*, *Schema-per-Tenant*, dan *Shared Database, Shared Schema*), penggunaan kolom diskriminator (`id_biro` / `id_biro_tenant`), resolusi subdomain (`middleware.ts`), serta isolasi data (*tenant isolation*).
  4. **Autentikasi, Otorisasi, & Keamanan Web:** Konsep **JSON Web Token (JWT)**, hashing kata sandi (**bcrypt**), **Role-Based Access Control (RBAC)** (`ADMIN`, `BIRO`, `PSIKOLOG`), **OAuth 2.0 / Google Identity Services (ID Token)** via `google-auth-library`, **HMAC-SHA256** (untuk token akses hasil psikotes), serta pencegahan *cross-tenant leak* dan *CSV injection*.
  5. **Instrumen Skrining Psikologis Terstandar (Psikometri Ringkas):** Gambaran singkat fungsi alat ukur yang diimplementasikan di sistem sebagai instrumen skrining awal (bukan diagnosis klinis): `GAD-7`, `PHQ-9`, `DASS-42`, `IGDS9-SF`, `RCMAS`, `CDI`, dan `CATS` untuk tes gratis, serta asesmen klinis offline (`MCMI-IV`, `MACI`, `MACI-II`, `M-PACI`, `CHOCI-R`, `PBQ`).
  6. **Pemodelan Sistem (UML) & Metode Pengujian:** Konsep **Unified Modeling Language (UML)** (*Use Case Diagram*, *Activity Diagram*, *Sequence Diagram*, *Class Diagram* / *ERD*) serta konsep **Unit Testing** (Vitest) dan **Black Box Testing** untuk verifikasi fungsional sistem.

---

## BAB III ANALISIS DAN PERANCANGAN SISTEM (UML)

> **Fokus BAB III:** Menjelaskan *bagaimana sistem dianalisis dan dirancang* (kebutuhan fungsional/non-fungsional, pemodelan perilaku & struktur dengan UML, serta rancangan database & antarmuka). **Jangan** menaruh screenshot aplikasi jadi atau log error pengujian di bab ini.

### 3.1 Analisis
- **3.1.1 Analisis Sistem Berjalan & Masalah:**
  - Jelaskan keterbatasan alur lama (mis. psikotes premium yang sebelumnya online diubah menjadi offline via admin sehingga butuh penjadwalan & status baru; konfigurasi konten statis dipindah ke `SiteSetting`; kebutuhan login Google terintegrasi; kebutuhan pemisahan data antar-tenant biro).
- **3.1.2 Analisis Kebutuhan Fungsional & Non-Fungsional:**
  - **Kebutuhan Fungsional per Aktor:**
    - *Pengunjung/Tamu:* Akses Home, Tentang Kami (sesuai tenant), Katalog Asesmen, mengerjakan 7 Psikotes Gratis hingga melihat hasil & rekomendasi, melihat detail Psikotes Premium & menghubungi Admin via WhatsApp.
    - *Admin Utama:* Kelola Hero Banners & Kontak Home, kelola 5 tab Tentang Kami, kelola Katalog Psikotes & Asesmen, kelola peserta Psikotes Premium (tambah/edit/hapus, jadwal mingguan, status, export CSV, sinkronisasi invoice), login biasa/Google.
    - *Admin Biro:* Kelola profil/tema & 6 galeri Tentang Kami biro, memantau peserta psikotes gratis & premium milik tenant-nya secara *read-only*, login biasa/Google.
    - *Psikolog:* Login biasa/Google ke portal `/psikolog-web` dan melihat jadwal.
  - **Kebutuhan Non-Fungsional:** Keamanan akses (*role guard*, token HMAC hasil psikotes, sanitasi URL, isolasi multi-tenant), performa submit cepat (`sessionStorage` cache & transaksi DB ringkas), dan retensi otomatis 6 bulanan.
- **3.1.3 Analisis Arsitektur Shared Database Multi-Tenant:**
  - Jelaskan pemilihan pola **Shared Database, Shared Schema** dibanding *Database-per-Tenant* (efisiensi biaya & pemeliharaan satu skema Prisma), beserta mekanisme resolusi subdomain (`[slug].empathika.com`) dan diskriminator `id_biro` / `id_biro_tenant`.
- **Diagram yang perlu disiapkan:**
  - **Use Case Diagram** (4 Aktor: Tamu/Klien, Admin Utama, Admin Biro, Psikolog mencakup seluruh fitur: Home, Tentang Kami, Psikotes Gratis/Premium, Asesmen, Login Biasa & Google).

### 3.2 Perancangan
- **3.2.1 Perancangan Proses (Activity Diagram & Sequence Diagram):**
  - *Activity Diagram:* Alur pengerjaan Psikotes Gratis (Detail → Mulai → Submit → Hasil), alur Psikotes Premium (WA Admin → Input Admin → Jadwal → Review → Selesai), dan alur Login Biasa/Google.
  - *Sequence Diagram:*
    1. Submit Psikotes Gratis (`PsikotesMulaiClient` → `POST /psikotes/:id/submit` → `Scoring Engine` → `PostgreSQL` → `sessionStorage` → `Hasil`).
    2. Autentikasi Google (`SharedLoginForm` → `Google GSI` → `POST /auth/google` → `OAuth2Client.verifyIdToken` → `Account` → `JWT`).
    3. Resolusi Multi-Tenant (`Browser` → `Next.js Middleware` → `TenantContext` → `Axios Interceptor` → `Backend Guard/Controller` → `DB`).
- **3.2.2 Perancangan Basis Data (Class Diagram / ERD):**
  - Gunakan ERD & Class Diagram terbaru dari `docs/ringkasan-audit-database.md` yang sudah disinkronkan dengan `schema.prisma` (mencakup `AlatUkur`, `PaketPsikotes`, `SoalPsikotes`, `PilihanJawaban`, `JawabanPsikotes`, `InterpretasiPsikotes`, `HasilTes`, `BookingPsikotes` dengan `StatusPengerjaan`, `KatalogAsesmen`, `Layanan`, `SiteSetting`, `Biro`, `Account`, `Client`, `Transaksi`, `Invoice`).
  - Sertakan **Tabel Struktur Basis Data (Kamus Data)** untuk tabel utama yang dikerjakan beserta keterangan relasi multi-tenant.
- **3.2.3 Perancangan Antarmuka (Wireframe / Mockup):**
  - Sketsa/mockup tata letak halaman Home, Tentang Kami (Pusat & Biro), Detail & Pengerjaan Psikotes, Dashboard Tabel Peserta Admin, dan Halaman Login Terpadu.

---

## BAB IV HASIL KEGIATAN MBKM MANDIRI

> **Fokus BAB IV:** Menunjukkan *apa yang benar-benar dibangun, diperbaiki, diaudit, dan diuji* di sistem nyata Empathika.

### 4.1 Lingkungan Implementasi
- **Perangkat Keras & OS:** Spesifikasi perangkat kerja yang digunakan selama magang (diisi sesuai laptop/PC masing-masing).
- **Perangkat Lunak & Tech Stack Aktual (dari `package.json`):**
  - *Frontend:* Next.js `^14.2.0` (App Router), React `^18.3.0`, TypeScript `^5.4.0`, Tailwind CSS `^3.4.0`, Axios `^1.7.0`, Zustand `^4.5.0`, TanStack React Query `^5.0.0`, Lucide React `^1.52.0`, Zod `^3.23.0`.
  - *Backend:* Fastify `^4.28.0` (`@fastify/jwt`, `@fastify/cors`, `@fastify/swagger`, `@fastify/multipart`, `fastify-type-provider-zod`), Prisma `5.22.0` (`@prisma/client`), PostgreSQL (Supabase), `bcrypt` `^5.1.0`, `google-auth-library` `^11.3.1`, Zod `^3.23.0`.
  - *Pengujian:* Vitest `^1.6.0` (backend unit & audit tests).

### 4.2 Hasil Implementasi
Susun per kelompok pekerjaan nyata beserta **screenshot UI jadi**, **daftar endpoint API**, dan **penjelasan alur teknis**:
1. **Implementasi Fitur Home & Tentang Kami:**
   - Penerapan Hero Carousel (`CardBannerPromoAdmin` + `useHomeSlider`), section dinamis Event/Psikolog/Psikotes/Maps, serta halaman Tentang Kami 5-section dengan dukungan multi-tenant (`SiteSetting`: `hero_banners`, `tentang_kami`, `galeri_biro:<id>`).
2. **Implementasi Fitur Psikotes Gratis:**
   - Integrasi 7 alat ukur (`GAD-7`, `PHQ-9`, `DASS-42`, `IGDS9-SF`, `RCMAS`, `CDI`, `CATS`) dengan *scoring engine* modular, form pengerjaan dengan *session recovery*, penyimpanan instan via `sessionStorage`, perbaikan skala visual formal, rekomendasi tes relevan (`RELEVANT_INSTRUMENT_MAP`), serta perbaikan riwayat *back-swipe* (`router.replace`).
3. **Implementasi Fitur Psikotes Premium & Asesmen:**
   - Halaman detail offline dengan CTA WhatsApp dinamis asal biro, manajemen peserta di `TabPesertaPsikotes` (kartu statistik premium & gratis, pengurutan jadwal terdekat, pencarian lintas status, jadwal mingguan 26 minggu / 6 bulan, status `BELUM_MULAI` / `SEDANG_DIREVIEW` / `SELESAI`, sinkronisasi `Invoice`, banner peringatan & export CSV 3 hari, retensi otomatis 6 bulanan tanpa menghapus transaksi), serta katalog & penjadwalan Asesmen (`KatalogAsesmen`, `Layanan`, `JadwalSlot`).
4. **Implementasi Autentikasi (Login Biasa & Login dengan Google):**
   - Form login terpadu (`SharedLoginForm.tsx`) mendukung login email/password (`bcrypt`) dan Google Identity Services (`POST /auth/google` + `OAuth2Client.verifyIdToken`), fitur `rememberMe`, aktivasi/reset password (`tokenVersion` & `passwordChangedAt`), serta redirect berbasis role (`ADMIN`, `BIRO`, `PSIKOLOG`).
5. **Implementasi & Audit Shared Database Multi-Tenant:**
   - Mekanisme subdomain middleware (`middleware.ts`), `TenantContext`, header propagation di `axios.ts`, isolasi query `id_biro` / `id_biro_tenant` di modul `biro`, `admin`, `psikotes`, `transaksi`, `upload`, serta temuan audit keamanan lintas-tenant dan perbaikan yang telah diterapkan (mis. pengaman sentinel `transaksi.controller.ts` dan pembersihan skema/kolom legacy DB).
6. **Perbaikan Sistem & Optimasi yang Dilakukan:**
   - Daftar ringkas perbaikan nyata (optimasi transaksi submit psikotes, penyederhanaan CATS, pembersihan tabel `PesertaPsikotes` & kolom legacy, sinkronisasi `target_usia` 13 paket, perbaikan urutan tabel & agenda operasional dashboard, perbaikan back-swipe history).

### 4.3 Pengujian
- **4.3.1 Pengujian Unit & Audit Backend (Vitest — Terverifikasi di Codebase):**
  - Dokumentasikan hasil eksekusi aktual `vitest run`: **8 file test (67/67 test cases lulus)** mencakup `cdi-scoring.test.ts` (8), `cdi-audit.test.ts` (18), `rcmas-scoring.test.ts` (5), `cats-scoring.test.ts` (11), `cats-audit.test.ts` (5), `psikotes-purge.test.ts` (4), `psikotes-pipeline-audit.test.ts` (12), dan `psikotes-security.test.ts` (4), serta verifikasi kompilasi TypeScript (`tsc --noEmit` backend & frontend lulus 0 error).
- **4.3.2 Pengujian Black Box Testing (Skenario Uji Fungsional):**
  - Buat tabel uji *Black Box* (Kolom: `ID Uji`, `Fitur`, `Skenario Pengujian`, `Input / Langkah`, `Hasil yang Diharapkan`, `Hasil Aktual`, `Status`) yang harus **kamu jalankan langsung di browser dan isi hasil aktualnya** untuk:
    1. Home (tampil banner promo aktif, daftar psikotes gratis, maps, subdomain biro).
    2. Tentang Kami (tampil konten pusat vs galeri biro, simpan form admin utama Tab 1–5 & admin biro).
    3. Psikotes Gratis (detail → mulai → refresh recovery → submit → hasil instan → rekomendasi → back-swipe 2x ke Home/Layanan).
    4. Psikotes Premium (detail offline → klik WA bawa asal biro → tambah/edit peserta → cek urutan terdekat, pencarian lintas status, jadwal mingguan, agenda dashboard, sinkronisasi invoice, export CSV).
    5. Asesmen (katalog filter kategori → CTA formulir → kelola modul di admin).
    6. Login Biasa & Login dengan Google (login valid `ADMIN`/`BIRO`/`PSIKOLOG`, login password salah/email tidak terdaftar, Google login akun terdaftar vs belum terdaftar, cek `rememberMe` dan proteksi akses route tanpa login).
    7. Multi-Tenant (akses subdomain biro A vs biro B, cek isolasi statistik & daftar peserta di `/admin-biro/psikotes`).
- **Dokumentasi yang perlu disiapkan:** Screenshot aplikasi untuk setiap skenario utama (Home, Tentang Kami, Soal & Hasil Psikotes, Tabel Peserta & Jadwal Mingguan Admin, Portal Biro, Halaman Login Google) serta tangkapan layar terminal hasil `vitest run`.

---

## BAB V PENUTUP

### 5.1 Kesimpulan
- **Apa yang perlu ditulis:** Ringkasan objektif pencapaian pekerjaan MBKM berdasarkan hasil implementasi dan pengujian:
  - Seluruh fitur inti yang ditugaskan (Home, Tentang Kami, Psikotes Gratis & Premium, Asesmen, Login Biasa & Google, serta pondasi *Shared Database Multi-Tenant*) telah diimplementasikan dan terintegrasi *end-to-end* antara Next.js, Fastify, dan PostgreSQL.
  - Perbaikan performa, arsitektur skema database, keamanan token hasil tes, serta konsistensi navigasi telah meningkatkan kualitas sistem dan terverifikasi lewat 67 unit test psikotes serta kompilasi TypeScript tanpa error.

### 5.2 Saran
- **Apa yang perlu ditulis:** Saran pengembangan lanjutan berdasarkan temuan audit faktual di codebase:
  1. Menutup celah keamanan multi-tenant hasil audit (memasang `adminGuard`/`authGuard` pada endpoint manajemen biro di `biro.route.ts` dan `GET /transaksi/:id`, memperbaiki logika `createAccountGuard`, memfilter `Client` berdasarkan `id_biro` saat checkout, serta memvalidasi kepemilikan `biroId` pada aksi booking/jadwal di `AdminController`).
  2. Menyempurnakan fitur Login dengan Google (mengatasi *stale closure* `rememberMe`, mengaktifkan pengecekan `tokenVersion` di guard dan `email_verified` di `verifyIdToken`, serta menambah *automated test* `/auth/google`).
  3. Menyelaraskan validasi penghapusan foto galeri Tab 1 Admin Tentang Kami dan menambahkan *database index* pada `id_biro` / `id_biro_tenant` sebelum skala produksi membesar.

---

## DAFTAR PUSTAKA
- **Sumber yang dapat dicantumkan:**
  - Dokumentasi resmi Next.js App Router (`https://nextjs.org/docs`), React (`https://react.dev`), TypeScript (`https://www.typescriptlang.org/docs/`), Fastify (`https://fastify.dev/docs/latest/`), Prisma ORM (`https://www.prisma.io/docs`), PostgreSQL (`https://www.postgresql.org/docs/`), Tailwind CSS (`https://tailwindcss.com/docs`), Zod (`https://zod.dev`), Google Identity Services & `google-auth-library` (`https://developers.google.com/identity/gsi/web`), serta referensi standar alat ukur psikologis yang diimplementasikan (`GAD-7`, `PHQ-9`, `DASS-42`, `IGDS9-SF`, `RCMAS`, `CDI`, `CATS`).
