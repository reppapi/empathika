# PLATFORM HOSTING FIX — EMPATHIKA

Dokumen ini berisi daftar final arsitektur platform hosting untuk aplikasi **Empathika** (Frontend, Backend, Database, Penyimpanan Media/Dokumen, dan DNS).

---

## 1. Frontend: Cloudflare Pages *(Rp 0, Legal untuk Bisnis)* — Cadangan: Railway

**Catatan & Kuota:**
* **Custom Domain & SSL HTTPS:** Gratis Rp 0 (menggunakan domain sendiri, tidak ada embel-embel `.pages.dev`).
* **Bandwidth & File Statis (JS, CSS, HTML):** Unlimited (Gratis tanpa batas).
* **Halaman Dinamis / SSR & `middleware.ts`:** Gratis **100.000 request PER HARI** *(reset setiap hari! Itu setara ~3 juta kali/bulan — sangat jauh lebih dari cukup untuk website klinik)*.
* **Auto-Deploy dari GitHub:** Gratis **500 kali build per bulan** *(sekitar 16 kali `git push` setiap hari)*.
* **Catatan Teknis:** Next.js 14 Empathika dipasangkan adapter `@opennextjs/cloudflare` dan `images: { unoptimized: true }` di `next.config.js`. Jika saat build muncul kendala kompatibilitas Edge Runtime, cadangan tercepatnya adalah menaruh Frontend di **Railway**.

---

## 2. Backend & Database: Railway *(Fastify Service + PostgreSQL Service dalam 1 Project)*

**Estimasi Biaya:** **Rp 0** saat masa *Trial* (saldo awal gratis **$5** selama 30 hari), lalu **Hobby Plan $5 / bulan (~Rp 80.000)** *(biaya $5 tersebut sudah termasuk kuota pemakaian Backend + PostgreSQL sekaligus)*.

**Catatan & Fasilitas:**
* **Arsitektur 2 Service dalam 1 Project:** Service **Fastify (Backend)** dan Service **PostgreSQL (Database)** dipisah mesinnya tapi berada dalam 1 atap & 1 tagihan. Saat kode backend di-update, database tetap menyala aman.
* **Server Aktif 24/7 Tanpa *Cold Start*:** Backend tidak pernah "tidur", sehingga *webhook* notifikasi pembayaran **Midtrans** selalu diterima instan tanpa *timeout*.
* **Jaringan Privat Internal 0 ms:** Komunikasi antara Backend Fastify dan PostgreSQL melewati jaringan internal Railway (tidak lewat internet publik), sehingga query data sangat cepat dan aman.
* **Kapasitas Awal Lega:** Di Hobby Plan mendukung volume penyimpanan database hingga **5 GB** (bisa di-*resize*), RAM & CPU fleksibel sesuai pemakaian (untuk Fastify + PostgreSQL umumnya sangat hemat memori).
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
