# LAPORAN KEGIATAN MBKM MANDIRI
**Pengembangan dan Audit Sistem Web Platform Psikologi Empathika Berbasis Arsitektur *Shared Database Multi-Tenant***

> **Petunjuk Pengisian:**
> - Bagian **2.1 – 2.4** sengaja dikosongkan sesuai permintaan agar dapat diisi langsung menggunakan data resmi dari instansi Empathika.
> - Bagian bertanda `[Diisi ...]` atau `[Screenshot ...]` disiapkan untuk dilengkapi dengan tangkapan layar aplikasi, spesifikasi perangkat kerja lokal, dan hasil uji *Black Box* di browser.

---

## BAB I
## PENDAHULUAN

### 1.1 Latar Belakang
Perkembangan layanan kesehatan mental digital menuntut penyedia layanan psikologi tidak hanya hadir secara konvensional di klinik, tetapi juga mampu menyediakan akses informasi, skrining awal, serta manajemen layanan secara daring yang terintegrasi. Empathika sebagai platform layanan psikologi menyediakan beragam layanan yang mencakup konsultasi psikologi, psikotes daring maupun luring, asesmen psikologis, seminar, workshop, serta kemitraan dengan biro-biro mitra (*tenant*).

Dalam pengembangan platform Empathika, dibutuhkan antarmuka publik yang informatif dan dinamis (seperti halaman beranda **Home** dan **Tentang Kami**), sistem **Psikotes Gratis** daring dengan perhitungan skor otomatis yang cepat dan akurat, sistem **Psikotes Premium** dan **Asesmen** yang mendukung penjadwalan luring serta pelaporan administratif, serta sistem autentikasi terpadu (**Login Email/Password** dan **Login dengan Google**) bagi staf internal (`ADMIN`, `BIRO`, dan `PSIKOLOG`).

Selain itu, karena Empathika juga bermitra dengan berbagai biro psikologi yang masing-masing membutuhkan identitas tampilan (*subdomain*, logo, warna tema, galeri, serta pemantauan peserta dan transaksi tersendiri), sistem memerlukan arsitektur **Shared Database Multi-Tenant**. Dengan arsitektur ini, seluruh mitra biro dan platform utama berbagi satu basis data terpusat tanpa perlu menduplikasi server maupun skema database untuk setiap mitra, namun tetap menjaga isolasi data antar-tenant. Oleh karena itu, selama pelaksanaan program MBKM Mandiri dilakukan pengembangan, penyempurnaan alur bisnis, integrasi *frontend–backend*, optimasi performa, audit keamanan multi-tenant, serta pengujian sistem secara menyeluruh.

### 1.2 Identifikasi Masalah
Berdasarkan hasil analisis kebutuhan dan penelusuran sistem berjalan pada platform Empathika, permasalahan yang diidentifikasi antara lain:
1. Halaman utama (**Home**) dan **Tentang Kami** memerlukan pengelolaan konten dinamis melalui panel admin dan dukungan kustomisasi tampilan untuk setiap biro mitra (*tenant*), agar konten tidak bergantung pada teks statis (*hardcoded*) di kode sumber.
2. Fitur **Psikotes Gratis** membutuhkan skoring otomatis yang terstandar untuk berbagai alat ukur psikologis, waktu muat halaman hasil yang cepat setelah *submit*, penyajian grafik/skala hasil yang formal, rekomendasi tes lanjutan yang relevan, serta navigasi riwayat (*back-swipe*) yang tidak menjebak pengguna.
3. Perubahan alur **Psikotes Premium** dari pengerjaan daring menjadi asesmen tatap muka (*offline*) di klinik menuntut penyesuaian menyeluruh: pembersihan kode dan skema database lama (*legacy*), penambahan fitur manajemen peserta oleh admin (input manual, jadwal mingguan hingga 6 bulan ke belakang, status `BELUM_MULAI`, `SEDANG_DIREVIEW`, `SELESAI`, pencarian lintas status, sinkronisasi *snapshot* invoice, dan mekanisme retensi otomatis 6 bulanan).
4. Sistem autentikasi internal perlu mendukung login standar (*email/password*) maupun **Login dengan Google** secara terpadu untuk peran `ADMIN`, `BIRO`, dan `PSIKOLOG`.
5. Penerapan **Shared Database Multi-Tenant** pada satu database PostgreSQL memerlukan mekanisme resolusi *tenant* yang konsisten dari *frontend* hingga *backend*, serta audit keamanan untuk mencegah potensi kebocoran atau modifikasi data lintas-tenant.

### 1.3 Tujuan
Tujuan pelaksanaan kegiatan MBKM Mandiri pada pengembangan platform Empathika adalah:
1. Mengembangkan dan menyempurnakan fitur publik serta operasional platform Empathika, meliputi **Home**, **Tentang Kami**, **Psikotes Gratis**, **Psikotes Premium**, **Asesmen**, dan **Autentikasi (Login Biasa & Login dengan Google)**.
2. Merancang dan mengimplementasikan arsitektur **Shared Database Multi-Tenant** berbasis *subdomain* dan kolom diskriminator tenant (`id_biro` / `id_biro_tenant`) pada basis data PostgreSQL menggunakan Prisma ORM.
3. Melakukan optimasi performa, pembersihan struktur database/kode *legacy*, audit keamanan multi-tenant, serta pengujian sistem (*Unit Testing* dan *Black Box Testing*) untuk memastikan sistem berjalan stabil dan sesuai kebutuhan operasional.

### 1.4 Ruang Lingkup
Ruang lingkup pekerjaan yang dikerjakan dan dibahas dalam laporan ini mencakup:
1. **Antarmuka Pengguna (*Frontend* — Next.js App Router & TypeScript):**
   - Portal Publik & Tenant: halaman Home (`/`), Tentang Kami (`/tentang-kami`), Katalog Layanan Psikotes & Asesmen (`/layanan/psikotes`, `/layanan/asesmen`), Detail Tes (`/psikotes/[testId]`), Pengerjaan Tes (`/psikotes/[testId]/mulai`), dan Hasil Tes (`/psikotes/[testId]/hasil`).
   - Portal Autentikasi: halaman Login terpadu (`/login`) mendukung email/password dan Google Sign-In.
   - Portal Admin Utama (`/admin`) & Portal Admin Biro (`/admin-biro`): pengelolaan Hero Banner & kontak Home (`/admin/profile`), pengelolaan konten Tentang Kami (`/admin/tentang-kami`, `/admin-biro/profile`), pengelolaan katalog & peserta Psikotes (`/admin/psikotes`, `/admin-biro/psikotes`), pengelolaan modul Asesmen, serta Agenda & Peringatan dashboard.
2. **Layanan API & Basis Data (*Backend* — Fastify, Prisma ORM, PostgreSQL):**
   - Modul `psikotes`, `asesmen`/`layanan`, `admin`, `biro`, `auth`, serta integrasi dengan modul `transaksi`, `booking`, dan `invoice`.
   - Penerapan *Shared Database Multi-Tenant* melalui `middleware.ts`, `TenantContext.tsx`, interceptor `axios.ts`, dan validasi tenant di *controller/service/repository* backend.
3. **Pengujian:**
   - Pengujian unit dan audit keamanan backend menggunakan **Vitest** serta pengecekan tipe statis **TypeScript** (`tsc --noEmit`).
   - Pengujian fungsional sistem menggunakan metode **Black Box Testing**.

---

## BAB II
## GAMBARAN UMUM INSTANSI & KAJIAN PUSTAKA

### 2.1 Sejarah Ringkas
*[Kosong — Diisi berdasarkan profil sejarah resmi instansi Empathika.]*

### 2.2 Bidang Garapan
*[Kosong — Diisi berdasarkan daftar bidang layanan dan operasional resmi instansi Empathika.]*

### 2.3 Struktur Organisasi
*[Kosong — Diisi dengan bagan dan penjelasan struktur organisasi resmi instansi Empathika.]*

### 2.4 Deskripsi Kerja Unit
*[Kosong — Diisi dengan penjelasan tugas pokok unit/divisi tempat pelaksanaan magang di Empathika.]*

### 2.5 Kajian Pustaka

#### 2.5.1 Pengembangan Web Modern (*Full-Stack TypeScript*)
Pengembangan platform Empathika menerapkan arsitektur pemisahan antara lapisan presentasi (*frontend*) dan lapisan logika bisnis serta akses data (*backend*) melalui komunikasi **RESTful API** berbasis format JSON:
- **Next.js (App Router) & React:** Kerangka kerja React yang mendukung *Server-Side Rendering* (SSR) untuk optimasi metadata SEO dinamis (seperti metadata per *tenant* pada halaman Tentang Kami) serta *Client Components* interaktif untuk pengerjaan tes dan dashboard admin.
- **TypeScript:** Superset JavaScript dengan pengetikan statis (*static typing*) yang membantu mendeteksi kesalahan struktur data sejak tahap kompilasi sebelum kode dijalankan.
- **Tailwind CSS:** Kerangka kerja CSS berbasis utilitas (*utility-first*) untuk membangun antarmuka responsif secara cepat dan konsisten.
- **Fastify:** Kerangka kerja web Node.js berkinerja tinggi untuk membangun REST API dengan dukungan *plugin*, validasi skema terintegrasi menggunakan **Zod** (`fastify-type-provider-zod`), serta dokumentasi API otomatis.

#### 2.5.2 Basis Data Relasional dan Prisma ORM
**PostgreSQL** merupakan sistem manajemen basis data relasional (*RDBMS*) yang menjaga integritas data melalui *primary key*, *foreign key*, *unique constraint*, serta transaksi atomik (ACID). Untuk berinteraksi dengan PostgreSQL dari aplikasi TypeScript, digunakan **Prisma ORM** (*Object-Relational Mapping*). Prisma menyediakan pemodelan skema deklaratif (`schema.prisma`), pembuatan tipe data *client* secara otomatis, serta dukungan transaksi `$transaction` untuk memastikan rangkaian operasi tulis (misalnya pembuatan booking, penyimpanan jawaban, dan hasil tes) berhasil seluruhnya atau dibatalkan seluruhnya jika terjadi kegagalan.

#### 2.5.3 Arsitektur *Shared Database Multi-Tenant*
*Multi-tenancy* adalah arsitektur perangkat lunak di mana satu instansi aplikasi melayani banyak penyewa (*tenant*/mitra biro) sekaligus. Terdapat tiga pendekatan umum basis data *multi-tenant*:
1. *Database-per-Tenant* (setiap tenant memiliki database terpisah),
2. *Schema-per-Tenant* (satu database dengan banyak skema/namespace), dan
3. *Shared Database, Shared Schema* (seluruh tenant berbagi satu database dan satu struktur tabel yang sama).

Empathika menerapkan pola **Shared Database, Shared Schema** karena efisiensi biaya infrastruktur, kemudahan migrasi skema terpusat, dan kemudahan agregasi laporan untuk Admin Utama. Pemisahan kepemilikan data antar-tenant (*logical tenant isolation*) dilakukan melalui kolom diskriminator seperti `id_biro` dan `id_biro_tenant`, pola *key-prefix* pada tabel konfigurasi (`galeri_biro:<id_biro>`), serta resolusi identitas tenant di lapisan *middleware* dan *guard* backend agar tenant tidak dapat mengakses maupun memodifikasi data milik tenant lain.

#### 2.5.4 Autentikasi, Otorisasi, dan Keamanan Aplikasi Web
- **JSON Web Token (JWT) & *bcrypt*:** Kata sandi akun internal (`Account`) disimpan dalam bentuk *hash* menggunakan algoritma **bcrypt**, sedangkan sesi pengguna dikelola menggunakan token JWT bertandatangan digital (`@fastify/jwt`).
- **Role-Based Access Control (RBAC):** Pembatasan akses *endpoint* berdasarkan peran pengguna (`ADMIN`, `BIRO`, `PSIKOLOG`) melalui *middleware guard* (`adminGuard`, `adminOrBiroGuard`, `authGuard`, `accountSecurityGuard`).
- **Google Identity Services (OAuth 2.0 / OpenID Connect ID Token):** Memungkinkan autentikasi menggunakan akun Google di sisi klien untuk memperoleh *ID Token* (`credential`), yang kemudian diverifikasi keasliannya di server menggunakan pustaka resmi `google-auth-library` (`OAuth2Client.verifyIdToken`).
- **HMAC-SHA256 & Sanitasi Input:** Penggunaan *Hash-based Message Authentication Code* (`node:crypto`) untuk mengamankan tautan hasil psikotes berbayar agar tidak dapat ditebak melalui ID booking saja (*IDOR prevention*), validasi input menggunakan **Zod**, sanitasi URL untuk mencegah skema berbahaya (`javascript:`), serta pencegahan *CSV Formula Injection* pada ekspor laporan admin.

#### 2.5.5 Instrumen Skrining Psikologis Terstandar
Fitur psikotes pada platform mengimplementasikan perhitungan skor (*scoring engine*) dan kategorisasi interpretasi untuk instrumen skrining psikologis awal (bukan alat diagnosis klinis final), yaitu:
- **Psikotes Gratis (Daring):** **GAD-7** (*Generalized Anxiety Disorder-7*), **PHQ-9** (*Patient Health Questionnaire-9*), **DASS-42** (*Depression Anxiety Stress Scales-42*), **IGDS9-SF** (*Internet Gaming Disorder Scale-Short Form*), **RCMAS** (*Revised Children's Manifest Anxiety Scale*), **CDI** (*Children's Depression Inventory*), dan **CATS** (*Child and Adolescent Trauma Screen*).
- **Psikotes Premium (Asesmen Luring):** **MCMI-IV**, **MACI**, **MACI-II**, **M-PACI**, **CHOCI-R**, dan **PBQ**.

#### 2.5.6 Pemodelan UML dan Pengujian Perangkat Lunak
- **Unified Modeling Language (UML):** Standar pemodelan visual perangkat lunak berorientasi objek yang digunakan dalam perancangan sistem, meliputi *Use Case Diagram* (kebutuhan fungsional aktor), *Activity Diagram* (alur aktivitas bisnis), *Sequence Diagram* (interaksi antar-komponen berdasarkan urutan waktu), dan *Class Diagram* / *ERD* (struktur relasi entitas basis data).
- **Unit Testing & Black Box Testing:** *Unit testing* (menggunakan **Vitest**) memverifikasi kebenaran logika internal per modul secara terisolasi (seperti rumus skoring alat ukur, retensi data, dan kontrol keamanan token). *Black Box Testing* menguji fungsionalitas perangkat lunak dari sisi pengguna akhir (*input–output*) tanpa memeriksa struktur kode internal untuk memastikan setiap fitur berjalan sesuai spesifikasi.

---

## BAB III
## ANALISIS DAN PERANCANGAN SISTEM (UML)

### 3.1 Analisis

#### 3.1.1 Analisis Sistem Berjalan dan Permasalahan
Pada tahap pengembangan sebelumnya, terdapat beberapa kendala teknis dan operasional yang perlu diselesaikan:
1. Konten halaman utama (**Home**) dan **Tentang Kami** perlu dikelola secara dinamis oleh Admin Utama maupun Admin Biro tanpa mengubah kode program.
2. Pada fitur **Psikotes**, perubahan kebijakan operasional membuat **Psikotes Premium** tidak lagi dikerjakan secara daring, melainkan tatap muka (*offline*) di klinik melalui koordinasi Admin via WhatsApp. Hal ini menyebabkan kode dan skema lama (seperti tabel `PesertaPsikotes` terpisah, kolom kode akses online, dan alur review psikolog online) menjadi tidak relevan dan menimbulkan beban pemeliharaan.
3. Pada **Psikotes Gratis**, perhitungan skor dan penyisipan basis data di dalam satu transaksi besar memperlambat waktu tunggu setelah *submit*, dan manipulasi `window.history` menyebabkan kesalahan navigasi *back-swipe* pada browser.
4. Pada sisi autentikasi dan multi-tenancy, sistem harus menyatukan login standar dan Login Google dalam satu gerbang serta memastikan data antar-biro dalam satu database bersama tidak saling tercampur.

#### 3.1.2 Analisis Kebutuhan Sistem
**A. Kebutuhan Fungsional:**
1. **Pengunjung / Klien (Tamu):**
   - Melihat halaman Home (banner promo, daftar event, layanan, psikolog, psikotes gratis, lokasi klinik) dan Tentang Kami sesuai domain utama atau *subdomain* biro mitra.
   - Melihat katalog Asesmen dan melakukan pencarian/filter kategori.
   - Mengikuti Psikotes Gratis secara anonim hingga memperoleh hasil skor, interpretasi visual, dan rekomendasi tes relevan.
   - Melihat informasi Psikotes Premium dan menghubungi Admin lewat WhatsApp dengan keterangan asal biro.
2. **Admin Utama:**
   - Login menggunakan email/password atau akun Google.
   - Mengelola Hero Banners & info kontak Home (`/admin/profile`) serta konten 5 seksi Tentang Kami (`/admin/tentang-kami`).
   - Mengelola katalog paket Psikotes & Asesmen (CRUD paket, soal, dan interpretasi).
   - Mengelola peserta Psikotes Premium (tambah manual, edit, hapus, ubah status `BELUM_MULAI` / `SEDANG_DIREVIEW` / `SELESAI`, pantau jadwal mingguan 6 bulan, lihat agenda terdekat di dashboard, ekspor CSV reguler & arsip masa tenggang 3 hari, serta sinkronisasi snapshot Invoice).
3. **Admin Biro (Tenant):**
   - Login menggunakan email/password atau akun Google menuju portal `/admin-biro`.
   - Mengelola profil biro (warna tema, logo) serta galeri & narasi Tentang Kami milik biro.
   - Memantau daftar peserta Psikotes Premium dan statistik total pengguna Psikotes Gratis & Premium khusus milik tenant-nya.
4. **Psikolog:**
   - Login menggunakan email/password atau akun Google menuju portal `/psikolog-web` untuk melihat jadwal dan profil praktik.

**B. Kebutuhan Non-Fungsional:**
1. **Keamanan:** Proteksi *endpoint* berbasis peran (`adminGuard`, `adminOrBiroGuard`, `authGuard`), validasi input skema Zod, enkripsi hash kata sandi dengan `bcrypt`, token akses hasil psikotes berbayar berbasis HMAC-SHA256, sanitasi URL galeri, dan isolasi data multi-tenant.
2. **Kinerja:** Pengoptimalan transaksi submit psikotes dan pemanfaatan `sessionStorage` agar halaman hasil tes gratis tampil instan.
3. **Pemeliharaan Data:** Retensi pembersihan otomatis data pengerjaan psikotes per periode 6 bulanan (semester) setelah masa tenggang 3 hari tanpa menghapus catatan transaksi keuangan.

#### 3.1.3 Analisis Arsitektur *Shared Database Multi-Tenant*
Sistem menggunakan arsitektur **Shared Database, Shared Schema** dengan dua mekanisme utama:
1. **Identifikasi Tenant di Sisi Klien:** `middleware.ts` mengekstrak *slug* dari subdomain (`[slug].empathika.com` / `[slug].localhost:3000`) atau parameter `?biro=`, menyuntikkan header `x-biro-slug`, lalu `TenantContext` memuat profil biro dan tema warna (`--biro-theme-color`).
2. **Isolasi Data di Sisi Server:** Tabel master (`PaketPsikotes`, `AlatUkur`, `SoalPsikotes`, `KatalogAsesmen`, `Layanan`) bersifat *shared* global, sedangkan data operasional & akun dipisahkan menggunakan `id_biro` (`Account`, `Client`, `Payout`), `id_biro_tenant` (`Transaksi`), dan key `galeri_biro:<biroId>` (`SiteSetting`).

#### 3.1.4 Use Case Diagram
```mermaid
flowchart LR
    Tamu(["Pengunjung / Klien"])
    Admin(["Admin Utama"])
    Biro(["Admin Biro"])
    Psikolog(["Psikolog"])

    subgraph Platform Empathika
        UC1["Melihat Home & Tentang Kami (Pusat/Tenant)"]
        UC2["Mengerjakan Psikotes Gratis & Lihat Hasil"]
        UC3["Melihat Psikotes Premium & Hubungi Admin WA"]
        UC4["Melihat Katalog Asesmen"]
        UC5["Login Biasa / Login dengan Google"]
        UC6["Kelola Banner Home & Tentang Kami Pusat"]
        UC7["Kelola Katalog Psikotes & Asesmen"]
        UC8["Kelola Peserta, Jadwal & Status Psikotes Premium"]
        UC9["Kelola Galeri Tentang Kami & Pantau Peserta Biro"]
        UC10["Akses Portal Jadwal & Profil Psikolog"]
    end

    Tamu --> UC1
    Tamu --> UC2
    Tamu --> UC3
    Tamu --> UC4
    Admin --> UC5
    Admin --> UC6
    Admin --> UC7
    Admin --> UC8
    Biro --> UC5
    Biro --> UC9
    Psikolog --> UC5
    Psikolog --> UC10
```

---

### 3.2 Perancangan

#### 3.2.1 Perancangan Proses (*Activity* & *Sequence Diagram*)

**A. Sequence Diagram — Alur Psikotes Gratis:**
```mermaid
sequenceDiagram
    actor K as Klien (Tamu)
    participant FE as PsikotesMulaiClient
    participant SS as sessionStorage
    participant API as Fastify (POST /psikotes/:id/submit)
    participant DB as PostgreSQL (Prisma)

    K->>FE: Mengisi seluruh soal & klik Selesai
    FE->>API: Kirim jawaban + id_biro (jika dari tenant)
    API->>API: Validasi Zod, verifikasi soal/pilihan & hitungSkorAlatUkur()
    API->>DB: $transaction: upsert Client (Tamu Anonim), create BookingPsikotes, JawabanPsikotes, HasilTes
    DB-->>API: Data id_booking, access_token (HMAC), detail_skor, hasil
    API-->>FE: HTTP 200 OK + payload hasil
    FE->>SS: Simpan cache empathika_hasil_instant_[id_booking] & hapus progress
    FE->>FE: router.replace('/psikotes/[testId]/hasil?...')
    FE-->>K: Tampilkan hasil instan, skala visual & rekomendasi relevan
```

**B. Sequence Diagram — Alur Login dengan Google:**
```mermaid
sequenceDiagram
    actor U as Staf (Admin/Biro/Psikolog)
    participant FE as SharedLoginForm
    participant GSI as Google Identity Services
    participant API as Fastify (POST /auth/google)
    participant DB as PostgreSQL (Account)

    U->>FE: Klik "Lanjutkan dengan Google"
    FE->>GSI: Pemicu autentikasi akun Google
    GSI-->>FE: Kembalikan ID Token (credential)
    FE->>API: POST /auth/google { credential, rememberMe }
    API->>API: OAuth2Client.verifyIdToken(credential) -> ekstrak email
    API->>DB: findByEmail(email) (case-insensitive)
    DB-->>API: Data Account (role, aktif, password, tokenVersion)
    API->>API: Cek aktif & terbitkan JWT (@fastify/jwt)
    API-->>FE: accessToken + data user & biro
    FE->>FE: Simpan sesi & redirect (/admin, /admin-biro, atau /psikolog-web/beranda)
```

**C. Sequence Diagram — Resolusi Multi-Tenant:**
```mermaid
sequenceDiagram
    actor U as Pengguna
    participant MW as Next.js Middleware
    participant TC as TenantContext & Axios
    participant BE as Backend Guard & Controller
    participant DB as PostgreSQL

    U->>MW: Akses [slug].empathika.com
    MW->>MW: Ekstrak slug subdomain -> inject x-biro-slug
    MW-->>TC: Render halaman + konteks slug
    TC->>BE: Request API (Authorization Bearer JWT + x-biro-slug)
    BE->>BE: Jika role === 'BIRO', resolve biroId dari JWT user.id
    BE->>DB: Query terfilter id_biro / id_biro_tenant
    DB-->>BE: Data khusus tenant terkait
    BE-->>TC: Response JSON terisolasi
```

#### 3.2.2 Perancangan Basis Data (ERD & Kamus Data Inti)
Diagram kelas / relasi lengkap basis data platform Empathika (mencakup 24 tabel termasuk `SiteSetting`, `PaketPsikotes`, `BookingPsikotes`, `AlatUkur`, `Biro`, `Account`, `Client`, `Transaksi`, dan `Invoice`) mengacu pada spesifikasi pada `docs/ringkasan-audit-database.md`.

**Ringkasan Tabel Inti Terkait Pekerjaan:**

| Nama Tabel | Model Prisma | Peran Utama | Keterkaitan Multi-Tenant |
| --- | --- | --- | --- |
| `biros` | `Biro` | Master profil, slug subdomain, tema, dan komisi mitra biro | Entitas induk tenant (`id`) |
| `accounts` | `Account` | Akun login `ADMIN`, `BIRO`, `PSIKOLOG`, hash `bcrypt`, `tokenVersion` | `id_biro` (staff) & `owned_biro` (owner) |
| `clients` | `Client` | Data tamu/klien & peserta psikotes (`Tamu Anonim` untuk tes gratis) | `id_biro` (`null` = Pusat) |
| `site_settings` | `SiteSetting` | Konfigurasi JSON dinamis Home (`hero_banners`) & Tentang Kami | Key global vs `galeri_biro:<biroId>` |
| `alat_ukurs` | `AlatUkur` | Master kode instrumen psikotes (`GAD-7`, `CDI`, `MCMI-IV`, dll.) | Shared Global |
| `paket_psikotes` | `PaketPsikotes` | Katalog tes `GRATIS` & `BERBAYAR` (`tentang_tes`, `target_usia`) | Shared Global |
| `booking_psikotes` | `BookingPsikotes` | Sesi pengerjaan gratis & jadwal tes offline premium (`StatusPengerjaan`) | Terhubung ke `Client.id_biro` & `Transaksi.id_biro_tenant` |
| `jawaban_psikotes` | `JawabanPsikotes` | Butir jawaban tes gratis per `id_booking` | Mengikuti `BookingPsikotes` |
| `hasil_tes` | `HasilTes` | Skor akhir, `detail_skor` JSON, dan `snapshot_jawaban` | Mengikuti `BookingPsikotes` |
| `transaksis` | `Transaksi` | Catatan pembayaran `PSIKOTES`, `KONSULTASI`, `EVENT` | `id_biro_tenant` & `komisi_biro` |
| `invoices` | `Invoice` | Snapshot invoice pembayaran (psikolog, jenis sesi `OFFLINE`, tanggal bayar) | Mengikuti `Transaksi` |
| `katalog_asesmens` | `KatalogAsesmen` | Master katalog modul asesmen non-psikotes daring | Shared Global |

#### 3.2.3 Perancangan Antarmuka (*Wireframe / Mockup*)
*[Siapkan gambar wireframe/mockup tata letak halaman: Home, Tentang Kami (Pusat & Biro), Detail & Pengerjaan Psikotes, Hasil Psikotes, Dashboard Tabel & Jadwal Mingguan Psikotes Premium, serta Halaman Login.]*

---

## BAB IV
## HASIL KEGIATAN MBKM MANDIRI

### 4.1 Lingkungan Implementasi

#### 4.1.1 Perangkat Keras
*[Diisi sesuai spesifikasi laptop/komputer kerja selama magang, contoh: Prosesor, RAM, Penyimpanan, Sistem Operasi Windows.]*

#### 4.1.2 Perangkat Lunak dan Teknologi (*Tech Stack* Aktual)
Berdasarkan konfigurasi `backend/package.json`, `frontend/package.json`, dan `backend/prisma/schema.prisma`:
- **Frontend:** Next.js `^14.2.0` (App Router), React `^18.3.0`, TypeScript `^5.4.0`, Tailwind CSS `^3.4.0`, Axios `^1.7.0`, Zustand `^4.5.0`, TanStack React Query `^5.0.0`, Lucide React `^1.52.0`, Zod `^3.23.0`.
- **Backend:** Fastify `^4.28.0` (`@fastify/jwt` `^8.0.0`, `@fastify/cors` `^9.0.0`, `@fastify/multipart` `^8.0.0`, `@fastify/swagger` `^8.14.0`, `fastify-type-provider-zod` `^2.0.0`), Prisma `5.22.0` (`@prisma/client` `^5.15.0`), PostgreSQL (Supabase), `bcrypt` `^5.1.0`, `google-auth-library` `^11.3.1`, Zod `^3.23.0`.
- **Pengujian:** Vitest `^1.6.0`.

### 4.2 Hasil Implementasi

#### 4.2.1 Implementasi Home & Tentang Kami
- **Home (`HomeClient.tsx`):** Mengimplementasikan *Hero Carousel* otomatis (`useHomeSlider.ts`, interval 6 detik, jeda saat *hover*) yang menggabungkan banner promo terjadwal dari `GET /admin/banners/public` dan slide default dengan foto pendiri, seksi *Overlapping Stats*, event mendatang (`UPCOMING`), seksi layanan statis, *coverflow slider* psikolog (`usePsikologSlider.ts`), daftar hingga 8 paket Psikotes Gratis, serta peta Google Maps & info kontak klinik (`GET /admin/profile/public`).
- **Tentang Kami (`TentangKamiClient.tsx`, `AdminTentangKamiClient.tsx`, `ProfilBiroClient.tsx`):** Menyajikan 5 seksi konten utama dengan *rendering* dinamis berdasarkan konteks domain. Pada website pusat menampilkan seluruh nilai organisasi dan profil pimpinan; pada subdomain biro (`isBiro === true`), judul, warna tema (`--biro-theme-color`), galeri 6 foto, serta 2 paragraf perkenalan diambil dari `SiteSetting` key `galeri_biro:<biro.id>` dengan sanitasi URL di `BiroService.sanitizeGalleryUrl`. Metadata halaman di-*render* secara SSR (`generateMetadata` di `tentang-kami/page.tsx`).
- *[Screenshot UI Halaman Home, Tentang Kami Pusat, Tentang Kami Biro, dan Form Admin Kelola Banner/Tentang Kami]*

#### 4.2.2 Implementasi Psikotes Gratis
- **Katalog & Pengerjaan (`PsikotesDetailClient.tsx`, `PsikotesMulaiClient.tsx`):** Mendukung 7 instrumen (`GAD-7`, `PHQ-9`, `DASS-42`, `IGDS9-SF`, `RCMAS`, `CDI`, `CATS`) dengan penyimpanan progres otomatis di `sessionStorage`, auto-advance 350ms, serta dukungan kondisi khusus (dampak aktivitas `GAD-7`/`PHQ-9` dan kuesioner anak tunggal `CATS`).
- **Backend & Optimasi (`psikotes-pengerjaan.repository.ts`):** Pemrosesan skor (`hitungSkorAlatUkur`) dilakukan di luar `$transaction` untuk mengurangi durasi penguncian transaksi DB. Data peserta gratis dicatat di `BookingPsikotes` di bawah klien `Tamu Anonim` per `id_biro` tanpa menduplikasi baris `Client`.
- **Halaman Hasil & Navigasi (`PsikotesHasilGratisClient.tsx`, `PsikotesRekomendasiSection.tsx`, `navigationHistory.ts`):** Pembacaan hasil memanfaatkan cache `sessionStorage` (`empathika_hasil_instant_${id_booking}`) agar tampil instan. Tampilan hasil menampilkan skala visual formal untuk `CDI`, `RCMAS`, dan `CATS`, kartu rekomendasi 2 tes relevan (`RELEVANT_INSTRUMENT_MAP`), dan navigasi `router.replace` agar gestur *back-swipe* kembali dengan benar ke Detail Tes lalu ke Home/Layanan.
- *[Screenshot UI Halaman Detail, Pengerjaan Soal, Hasil Psikotes Gratis, dan Rekomendasi]*

#### 4.2.3 Implementasi Psikotes Premium & Asesmen
- **Katalog & CTA Publik (`PsikotesDetailClient.tsx`):** Menyembunyikan soal dan interpretasi paket `BERBAYAR` pada API publik (`sanitizePaidPaketForPublic`), menampilkan informasi `Metode Pelaksanaan: Tatap Muka (Offline)`, dan menyediakan tombol WhatsApp admin yang otomatis menyisipkan nama tes serta keterangan asal biro (`Asal Biro: ...` atau `Empathika Pusat`).
- **Panel Admin & Biro (`TabPesertaPsikotes.tsx`, `JadwalMingguanPsikotes.tsx`, `ModalDetailPeserta.tsx`):**
  - 2 kartu statistik bersih (*Peserta Psikotes Premium* dan *Pengguna Psikotes Gratis*) dengan agregasi pusat+tenant untuk Admin Utama dan terisolasi per `id_biro` untuk Admin Biro.
  - Pengurutan tabel otomatis menempatkan status **Belum Mulai** paling atas urut jadwal tes terdekat (*ascending*), diikuti **Sedang Direview**, dan **Selesai**. Kotak pencarian mendukung pencarian lintas seluruh status.
  - Kalender **Jadwal Mingguan** mendukung navigasi mundur hingga 26 minggu (6 bulan) dengan indikator warna status.
  - Perubahan data peserta (`PATCH /psikotes/booking/:bookingId`) langsung menyinkronkan *snapshot* `Invoice` (`nama_psikolog`, `jenis_sesi = 'OFFLINE'`, `tanggal_sesi`, `tanggal_bayar`) serta memperbarui daftar **Agenda & Peringatan** di dashboard utama (khusus status `BELUM_MULAI`).
  - Sistem retensi otomatis 6 bulanan (`retensi-psikotes.helper.ts`) menghapus data pengerjaan periode lalu setelah masa tenggang 1–3 Jan / 1–3 Jul WIB tanpa menghapus `Transaksi`/`Invoice`, disertai banner peringatan dan ekspor CSV aman (*anti-formula injection*) di UI admin.
- **Asesmen (`AsesmenKatalogSection.tsx`, `TabPaketAsesmen.tsx`, `asesmen.route.ts`):** Pengelolaan CRUD modul asesmen oleh Admin Utama dan katalog filter kategori publik dengan CTA ke formulir asesmen (`/kerja-sama/formulir/asesmen`).
- *[Screenshot UI Tabel Peserta & Kartu Statistik, Jadwal Mingguan, Modal Detail/Edit, dan Export CSV]*

#### 4.2.4 Implementasi Login Biasa & Login dengan Google
- **Login Terpadu (`SharedLoginForm.tsx`, `auth.service.ts`, `auth.route.ts`):**
  - **Login Email/Password (`POST /auth/login`):** Validasi `loginSchema`, verifikasi status aktif & hash `bcrypt`, dukungan `rememberMe` (`1d` vs `7d` JWT, `sessionStorage` vs `localStorage`), aktivasi akun, dan reset kata sandi dengan increment `tokenVersion`.
  - **Login dengan Google (`POST /auth/google`):** Integrasi SDK Google Identity Services di frontend yang mengirim ID Token ke backend untuk diverifikasi melalui `OAuth2Client.verifyIdToken` (`google-auth-library`), mencocokkan email pada tabel `Account`, memeriksa status aktif, lalu menerbitkan JWT dan mengarahkan ke `/admin`, `/admin-biro`, atau `/psikolog-web/beranda`.
- *[Screenshot UI Halaman Login Terpadu & Tampilan Pop-up/Tombol Google Sign-In]*

#### 4.2.5 Implementasi & Audit *Shared Database Multi-Tenant*
- Implementasi subdomain routing (`middleware.ts`), `TenantContext.tsx`, injeksi header `Axios`, serta isolasi data pada modul `biro`, `admin`, `psikotes`, `transaksi`, dan `upload`.
- Selama kegiatan audit menyeluruh terhadap kode sumber, ditemukan beberapa celah isolasi lintas-tenant (seperti rute manajemen biro tanpa guard di `biro.route.ts:29–66`, `GET /transaksi/:id` tanpa autentikasi, bug logika `createAccountGuard` di `account-guard.ts:40`, *cross-tenant client pollution* saat checkout, serta endpoint status/jadwal publik biro yang belum memfilter `biro.id`) serta telah dilakukan perbaikan langsung pada pengamanan guard `transaksi.controller.ts` dan pembersihan skema database (`PesertaPsikotes`, kolom *legacy* `BookingPsikotes`, serta pembaruan enum `StatusPengerjaan` menjadi `SEDANG_DIREVIEW`).

### 4.3 Pengujian

#### 4.3.1 Hasil Pengujian Unit & Audit Keamanan Backend (Vitest & TypeScript)
Pengujian otomatis yang telah dijalankan pada codebase setelah pembaruan terakhir menunjukkan hasil sebagai berikut:
1. **Kompilasi TypeScript (`tsc --noEmit`):**
   - `pnpm.cmd --filter backend exec tsc --noEmit`: **Lulus (0 error)**.
   - `pnpm.cmd --filter frontend exec tsc --noEmit`: **Lulus (0 error)**.
2. **Eksekusi Unit Test & Audit Psikotes (`vitest run`):**
   Total **8 berkas uji (67 kasus uji) seluruhnya lulus (100% passed)**:

| Berkas Uji (`backend/tests/`) | Jumlah Kasus Uji | Cakupan Pengujian | Hasil |
| --- | :---: | --- | --- |
| `cdi-scoring.test.ts` | 8 | Perhitungan skor & kategori instrumen CDI | Lulus |
| `cdi-audit.test.ts` | 18 | Audit subskala & batas klinis instrumen CDI | Lulus |
| `rcmas-scoring.test.ts` | 5 | Perhitungan skor & subskala kecemasan RCMAS | Lulus |
| `cats-scoring.test.ts` | 11 | Perhitungan skor trauma & PTE instrumen CATS | Lulus |
| `cats-audit.test.ts` | 5 | Audit kuesioner anak tunggal & validasi CATS | Lulus |
| `psikotes-purge.test.ts` | 4 | Logika retensi & pembersihan data psikotes berkala | Lulus |
| `psikotes-pipeline-audit.test.ts` | 12 | Alur submit, validasi Zod, atomic claim, status bayar | Lulus |
| `psikotes-security.test.ts` | 4 | Verifikasi token HMAC hasil berbayar & nonaktifnya dev-bypass di production | Lulus |

*(Catatan: Pengujian integrasi yang membutuhkan koneksi database langsung ke PostgreSQL jarak jauh hanya dapat dijalankan di luar lingkungan sandbox dengan akses jaringan aktif).*

#### 4.3.2 Pengujian *Black Box Testing* (Seluruh Fitur)
Tabel skenario berikut disiapkan untuk pengujian fungsional langsung pada browser (*isi kolom Hasil Aktual & Status setelah seluruh skenario dijalankan*):

| ID | Fitur | Skenario Pengujian | Langkah / Input | Hasil yang Diharapkan | Hasil Aktual | Status |
| --- | --- | --- | --- | --- | --- | --- |
| BB-01 | **Home** | Tampil Hero Banner & konten dinamis | Buka `/` (Pusat) dan subdomain biro | Banner aktif, event, psikolog, psikotes gratis, dan peta tampil sesuai data DB/tema biro | `[Diisi setelah uji]` | `[Pass/Fail]` |
| BB-02 | **Home Admin** | Tambah & aktifkan Hero Banner Promo | Login Admin → `/admin/profile` → tambah banner promo & tanggal tayang → Simpan | Banner baru tersimpan dan tampil di carousel Home | `[Diisi setelah uji]` | `[Pass/Fail]` |
| BB-03 | **Tentang Kami** | Tampil & edit Tentang Kami Pusat dan Biro | Buka `/tentang-kami` (pusat & biro), ubah konten di `/admin/tentang-kami` & `/admin-biro/profile` | Konten dan 6 galeri foto tampil terpisah antara Pusat dan Biro | `[Diisi setelah uji]` | `[Pass/Fail]` |
| BB-04 | **Psikotes Gratis** | Pengerjaan tes gratis hingga hasil & back-swipe | Pilih tes gratis → Mulai → isi semua soal → Submit → cek hasil & rekomendasi → *back-swipe* 2x | Hasil tampil instan, rekomendasi relevan muncul, back-swipe 1 ke Detail & ke-2 ke Home/Layanan | `[Diisi setelah uji]` | `[Pass/Fail]` |
| BB-05 | **Psikotes Gratis** | *Session recovery* saat reload halaman soal | Isi sebagian soal di `/mulai` → refresh browser | Jawaban sementara tetap tersimpan dan tidak hilang | `[Diisi setelah uji]` | `[Pass/Fail]` |
| BB-06 | **Psikotes Premium** | CTA WhatsApp dengan asal biro | Buka detail tes berbayar dari Pusat vs subdomain Biro → klik Hubungi Admin | Pesan WA otomatis memuat nama tes dan keterangan `Empathika Pusat` atau `Asal Biro: ...` | `[Diisi setelah uji]` | `[Pass/Fail]` |
| BB-07 | **Psikotes Premium Admin** | Tambah, edit, ubah status, cari, & cek urutan | Admin tambah/edit peserta → ubah status `Sedang Direview` / `Selesai` → cari di tab lain | `Belum Mulai` terdekat di baris atas, pencarian temukan peserta lintas tab, invoice tersinkron | `[Diisi setelah uji]` | `[Pass/Fail]` |
| BB-08 | **Psikotes Premium Admin** | Agenda Dashboard & Export CSV | Cek Agenda & Peringatan di `/admin` & klik Export CSV di tabel peserta | Hanya status `BELUM_MULAI` masuk agenda; file CSV terunduh rapi | `[Diisi setelah uji]` | `[Pass/Fail]` |
| BB-09 | **Asesmen** | Filter katalog & kelola modul asesmen | Buka `/layanan/asesmen` → filter kategori; Admin tambah/edit di tab Asesmen | Daftar modul tampil sesuai filter dan perubahan admin langsung tersinkron | `[Diisi setelah uji]` | `[Pass/Fail]` |
| BB-10 | **Login Biasa** | Login valid & invalid (`ADMIN`, `BIRO`, `PSIKOLOG`) | Input email & password benar/salah + centang/lepas *Ingat Saya* | Redirect ke dashboard sesuai role; password salah ditolak dengan pesan error | `[Diisi setelah uji]` | `[Pass/Fail]` |
| BB-11 | **Login Google** | Login dengan akun Google terdaftar & tidak terdaftar | Klik *Lanjutkan dengan Google* pakai akun terdaftar vs belum terdaftar | Akun terdaftar masuk ke dashboard role-nya; email belum terdaftar ditolak (401) | `[Diisi setelah uji]` | `[Pass/Fail]` |
| BB-12 | **Multi-Tenant** | Isolasi data antar-tenant Biro | Login sebagai Admin Biro A → buka `/admin-biro/psikotes` & `/admin-biro/transaksi` | Hanya data & statistik milik Biro A yang tampil; tombol CRUD pusat disembunyikan | `[Diisi setelah uji]` | `[Pass/Fail]` |

---

## BAB V
## PENUTUP

### 5.1 Kesimpulan
Berdasarkan hasil pengembangan, audit kode, dan pengujian sistem pada platform Empathika selama program MBKM Mandiri, dapat disimpulkan bahwa:
1. Seluruh fitur utama yang menjadi tanggung jawab pengembangan—meliputi **Home**, **Tentang Kami**, **Psikotes Gratis** (7 alat ukur), **Psikotes Premium** (alur *offline* + manajemen peserta, jadwal mingguan, sinkronisasi invoice, dan retensi 6 bulanan), **Asesmen**, serta **Login Biasa dan Login dengan Google**—telah diimplementasikan dan terintegrasi secara *end-to-end* antara Next.js, Fastify, dan PostgreSQL.
2. Arsitektur **Shared Database Multi-Tenant** berbasis *subdomain* dan diskriminator `id_biro` / `id_biro_tenant` berhasil menyatukan pengelolaan Empathika Pusat dan mitra biro dalam satu basis data terpusat dengan dukungan kustomisasi tema, galeri, serta isolasi pemantauan peserta.
3. Optimasi transaksi, pemanfaatan `sessionStorage` untuk hasil tes instan, perbaikan riwayat navigasi *back-swipe*, pembersihan skema *legacy*, dan pengujian otomatis menunjukkan seluruh 8 berkas uji psikotes (67 kasus uji) serta pemeriksaan tipe TypeScript pada *frontend* dan *backend* berjalan tanpa error.

### 5.2 Saran
Berdasarkan temuan audit faktual terhadap codebase dan arsitektur *multi-tenant*, beberapa saran pengembangan lanjutan untuk tahap produksi adalah:
1. Menutup celah otorisasi dan isolasi lintas-tenant yang ditemukan saat audit, khususnya menambahkan `adminGuard` pada endpoint manajemen biro (`biro.route.ts:29–66`), autentikasi pada `GET /transaksi/:id`, perbaikan kondisi role pada `createAccountGuard`, pemfilteran `id_biro` pada pencarian `Client` saat *checkout*, serta validasi kepemilikan `biroId` pada aksi jadwal/booking di `AdminController` dan endpoint publik biro.
2. Menyempurnakan implementasi Login dengan Google dengan memperbaiki *stale closure* `rememberMe` pada inisialisasi GSI, mengaktifkan pengecekan `tokenVersion` pada *guard* dan `email_verified` saat verifikasi ID Token, serta menambahkan *automated test* untuk endpoint `/auth/google`.
3. Menambahkan indeks basis data (`@@index`) pada kolom `Client.id_biro` dan `Transaksi.id_biro_tenant` guna menjaga performa kueri *dashboard* saat volume data meningkat, serta menyelaraskan validasi penghapusan foto galeri pada form Admin Tentang Kami.

---

## DAFTAR PUSTAKA
1. Vercel. (2024). *Next.js App Router Documentation*. Tersedia pada: https://nextjs.org/docs
2. Meta Open Source. (2024). *React Documentation*. Tersedia pada: https://react.dev
3. Microsoft. (2024). *TypeScript Documentation*. Tersedia pada: https://www.typescriptlang.org/docs/
4. Fastify. (2024). *Fastify Web Framework Documentation*. Tersedia pada: https://fastify.dev/docs/latest/
5. Prisma Data, Inc. (2024). *Prisma ORM Documentation*. Tersedia pada: https://www.prisma.io/docs
6. PostgreSQL Global Development Group. (2024). *PostgreSQL Documentation*. Tersedia pada: https://www.postgresql.org/docs/
7. Tailwind Labs. (2024). *Tailwind CSS Documentation*. Tersedia pada: https://tailwindcss.com/docs
8. Colinhacks. (2024). *Zod — TypeScript-first schema validation*. Tersedia pada: https://zod.dev
9. Google LLC. (2024). *Google Identity Services (Sign In With Google for Web)*. Tersedia pada: https://developers.google.com/identity/gsi/web
10. Vitest Team. (2024). *Vitest — Next Generation Testing Framework*. Tersedia pada: https://vitest.dev
11. Pressman, R. S., & Maxim, B. R. (2020). *Software Engineering: A Practitioner's Approach* (9th ed.). McGraw-Hill Education.
12. Referensi Instrumen Skrining Psikologis: Spitzer et al. (2006) *GAD-7*; Kroenke et al. (2001) *PHQ-9*; Lovibond & Lovibond (1995) *DASS-42*; Pontes & Griffiths (2015) *IGDS9-SF*; Reynolds & Richmond (1978) *RCMAS*; Kovacs (1992) *CDI*; Sachser et al. (2017) *CATS*.

