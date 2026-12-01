# PLATFORM HOSTING FIX — EMPATHIKA

Dokumen ini berisi daftar final arsitektur platform hosting untuk aplikasi **Empathika** (Frontend, Backend, Database, Penyimpanan Media/Dokumen, dan DNS).

---

## 1. Frontend: Railway *(Next.js Service — 1 Project dengan Backend & Database)*

**Estimasi Biaya:** Gabungan dalam **1 akun / 1 tagihan Railway** bersama Backend & Database (*Trial $5* selama 30 hari pertama, lalu **Hobby Plan** mulai **$5 / bulan (~Rp 80.000)**; estimasi total gabungan FE + BE + DB sekitar **$5 – $8 / bulan** atau **~Rp 80.000 – Rp 130.000 / bulan** tergantung trafik).

**Catatan & Fasilitas:**
* **100% Legal untuk Bisnis Komersial:** Dapat digunakan untuk operasional bisnis dan transaksi klien tanpa batasan non-komersial.
* **Node.js Murni (Tanpa Adapter Tambahan):** Next.js 14 Empathika (`middleware.ts`, `rewrites`, rute dinamis `[slug]`, subdomain biro, dan `next/image`) berjalan native persis seperti di lokal tanpa perlu adapter `@opennextjs/cloudflare` atau penyesuaian Edge Runtime.
* **Mesin Terpisah (*Isolated Container*):** Meskipun satu dashboard project dengan Backend & Database, Frontend berjalan di container/service sendiri. Jika Backend sedang restart atau update, Frontend tetap menyala normal (dan sebaliknya).
* **Custom Domain & SSL HTTPS:** Gratis dipasang ke domain sendiri (diarahkan lewat Cloudflare DNS).
* **Kapasitas Aplikasi (*Ephemeral Storage*):** Hingga **100 GB** di Hobby Plan untuk kode dan hasil build Next.js *(tidak dipakai untuk menyimpan file upload)*.
* **Auto-Deploy dari GitHub:** Otomatis *build* dan *deploy* setiap kali ada `git push` ke branch target (misal `main`).
* *(Cadangan Alternatif: **Cloudflare Pages** Rp 0 jika suatu saat ingin memisahkan Frontend dari tagihan Railway, dengan memasang adapter `@opennextjs/cloudflare` dan `images: { unoptimized: true }`).*

---

## 2. Backend & Database: Railway *(Fastify Service + PostgreSQL Service dalam 1 Project)*

**Catatan & Fasilitas:**
* **Arsitektur 3 Service dalam 1 Project:** Service **Frontend (Next.js)**, **Backend (Fastify)**, dan **Database (PostgreSQL)** dipisah mesinnya tapi berada dalam 1 atap & 1 tagihan. Saat kode backend/frontend di-update, database tetap menyala aman.
* **Server Aktif 24/7 Tanpa *Cold Start*:** Backend tidak pernah "tidur", sehingga *webhook* notifikasi pembayaran **Midtrans** selalu diterima instan tanpa *timeout*.
* **Jaringan Privat Internal 0 ms:** Komunikasi antara Backend Fastify dan PostgreSQL melewati jaringan internal Railway (tidak lewat internet publik), sehingga query data sangat cepat dan aman.
* **Kapasitas Penyimpanan Database & Backend:**
  * **Database PostgreSQL (*Volume Storage*):** Hingga **5 GB** di Hobby Plan (30 hari pertama Trial: 0,5 GB), dan bisa diperbesar jika perlu. Karena file berat masuk ke Cloudflare R2, 5 GB data teks/transaksi di PostgreSQL cukup untuk jutaan baris data (puluhan tahun operasional).
  * **Backend Fastify (*Ephemeral Storage* & RAM):** Ruang aplikasi hingga **100 GB** di Hobby Plan; RAM sangat hemat (~150–300 MB saat berjalan, batas atas hingga 48 GB di Hobby Plan).
* **Auto-Deploy dari GitHub:** Otomatis *build* dan *deploy* setiap kali ada `git push` ke branch target.

---

## 3. Semua Media & Dokumen (Gambar, Video, PDF): Cloudflare R2 *(10 GB Gratis + $0 Bandwidth)*

**Estimasi Biaya:** **Rp 0 / bulan** *(selama total penyimpanan $\le$ 10 GB)*. Jika suatu saat melebihi 10 GB, kelebihan penyimpanan dikenakan **$0.015 per GB/bulan (~Rp 240/GB)**.

**Catatan & Fasilitas:**
* **Kapasitas Penyimpanan Gratis:** **10 GB per bulan** untuk gabungan Gambar, Video, dan PDF dalam 1 akun Cloudflare.
* **Bandwidth Transfer ($0 Egress Fee):** **GRATIS tanpa batas!** Mau gambar dilihat atau video ditonton ratusan ribu kali oleh klien, tidak ada biaya bandwidth sama sekali.
* **Kuota Akses Bulanan (Reset Tiap Bulan):**
  * **Lihat Gambar / Putar Video / Unduh PDF (Class B):** Gratis **10.000.000 kali / bulan** *(jika lewat: $0.36 / ~Rp 5.800 per 1 juta kali)*.
  * **Upload / Hapus File (Class A):** Gratis **1.000.000 kali / bulan** *(jika lewat: $4.50 / ~Rp 72.000 per 1 juta kali)*.
* **Pemisahan Keamanan (2 Bucket dalam 1 Akun):**
  * 📁 **Bucket Public (`empathika-media`):** Khusus Gambar (profil, banner, blog, dokumentasi) & Video Perkenalan Psikolog.
  * 🔒 **Bucket Private (`empathika-dokumen`):** Khusus PDF rahasia (Laporan Psikotes/Asesmen, CV pelamar, Proposal) agar tidak bisa diakses sembarang orang.
* **Catatan Teknis & Akun:**
  * Membutuhkan verifikasi kartu debit/kredit (Visa/Mastercard) atau PayPal saat aktivasi pertama (Rp 0 selama di bawah batas gratis).
  * Di backend (`backend/src/modules/upload/upload.route.ts`), endpoint upload perlu disambungkan ke R2 agar file tidak hilang saat server Railway *restart*.
  * **Export CSV Transaksi Admin:** Tetap **0 byte** di R2 karena diproses langsung oleh browser via `Blob` (`AdminPembagianClient.tsx`).

---

## 4. Domain & DNS: Cloudflare DNS *(Rp 0 / Gratis)*

**Catatan & Fasilitas:**
* Arahkan *Nameserver* dari penyedia domain ke Cloudflare.
* Mengatur seluruh alamat subdomain dalam 1 dashboard (`empathika.id` $\rightarrow$ Railway Frontend, `api.empathika.id` $\rightarrow$ Railway Backend, `media.empathika.id` $\rightarrow$ Cloudflare R2 Public).
* SSL HTTPS otomatis, proteksi DDoS bawaan, dan akses lancar bebas blokir di seluruh jaringan internet Indonesia.
