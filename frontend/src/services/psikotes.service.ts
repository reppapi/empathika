/** Service API client untuk katalog, booking/tiket, submit tes, dan admin psikotes. */
import apiClient from "@/lib/axios"

export interface PaketPsikotesApiResponse {
  id: string
  judul: string
  jenis_akses: "GRATIS" | "BERBAYAR"
  harga: string | number
  banner_url?: string | null
  tentang_tes?: string | null
  target_usia?: string | null
  status: "PUBLISHED" | "DRAFT"
  jumlah_soal?: number
  createdAt: string
  updatedAt: string
  alat_ukur?: {
    id: string
    kode: string
    nama: string
    kategori: string
    deskripsi?: string | null
    instruksi?: string
    instruksiSingkat?: string
    targetUsia?: string
    periode?: string
    pengembang?: string | null
    tahun?: string | null
    tujuan?: string | null
    targetResponden?: string | null
    referensi?: string | null
    rentangSkorTotal?: string | null
    cutoff?: string | null
    dimensiList?: Array<{
      nama: string
      deskripsi: string
      nomorSoal: number[]
      jumlahSoal: number
      skorMin: number
      skorMax: number
    }> | null
    aturanSkoring?: Array<{
      kelompok: string
      nomorSoal: number[]
      pembobotan: string
    }> | null
  } | null
  soal_psikotes?: Array<{
    id: string
    id_paket: string
    urutan: number
    pertanyaan: string
    pilihan_jawaban: Array<{
      id: string
      id_soal: string
      label: string
      teks_jawaban: string
      bobot: number
    }>
  }>
  interpretasi_psikotes?: Array<{
    id: string
    id_paket: string
    min_skor: number
    max_skor: number
    grade: string
    judul: string
    deskripsi: string
  }>
  statistik?: {
    total_peserta: number
    tes_selesai: number
    tes_sedang_berlangsung: number
  }
  _count?: {
    booking_psikotes: number
  }
}

export interface SubmitPsikotesPayload {
  jawaban: Array<{ id_soal: string; id_pilihan: string; teks_jawaban?: string | null }> | Record<string, string>
  id_booking?: string
  bookingId?: string
  orderId?: string
  kode_akses?: string
  nama?: string
  no_telepon?: string
  email?: string
  peserta?: {
    nama_lengkap?: string
    jenis_kelamin?: string
    status_pernikahan?: string | null
    usia?: number | null
    pekerjaan?: string | null
    pendidikan?: string | null
    [key: string]: any
  }
  klien?: {
    nama?: string
    no_telepon?: string
    email?: string
    usia?: number
    jenis_kelamin?: string
  }
  id_biro?: string
  dampak_aktivitas?: number | null
  peristiwa_lainnya?: string | null
  peristiwaLainnya?: string | null
  peristiwa_paling_mengganggu?: string | null
  peristiwaPalingMengganggu?: string | null
  choci_isian?: Record<string | number, string> | null
}

export interface SubmitPsikotesResult {
  id_booking: string
  access_token?: string
  id_paket: string
  judul_paket: string
  client: {
    id: string
    nama: string
    no_telepon?: string | null
  }
  peserta?: {
    nama_lengkap: string
    usia?: number | null
    jenis_kelamin?: string | null
    kategori_peserta?: string | null
  }
  total_skor: number
  detail_skor?: any
  hasil: {
    id: string
    grade: string
    judul: string
    deskripsi: string
    tanggal_selesai: string
  }
}

export interface RekapJawabanItem {
  nomor: number
  pertanyaan: string
  jawaban: string
  teks_jawaban?: string | null
  label?: string | null
  skor: number
  id_soal?: string
  id_pilihan?: string
}

export interface ReviewPsikotesItem {
  id: string
  id_paket: string
  id_psikolog?: string | null
  is_claimed?: boolean
  claimed_at?: string | null
  is_stale_claim?: boolean
  kode_akses: string | null
  nama_paket: string
  is_asesmen_online?: boolean
  nama_biro?: string | null
  is_biro?: boolean
  jenis_akses: string
  nama_peserta: string
  no_hp: string
  usia: number | null
  jenis_kelamin: string | null
  tanggal_pengerjaan: string
  batas_review?: string | null
  status_pengerjaan: "BELUM_MULAI" | "SEDANG_DIREVIEW" | "MENUNGGU_REVIEW" | "SELESAI"
  catatan_psikolog?: string | null
  rekomendasi_psikolog?: string | null
  file_laporan_url?: string | null
  draft_saved_at?: string | null
  tanggal_review?: string | null
  psikolog?: {
    id: string
    id_account?: string | null
    nama: string
    kategori?: string
    foto?: string | null
  } | null
  total_skor?: number | null
  detail_skor?: any
}

export interface ReviewPsikotesListResponse {
  summary: {
    total: number
    menunggu_review: number
    kolam_bersama: number
    sedang_ditelaah: number
    selesai_review: number
  }
  items: ReviewPsikotesItem[]
}

export const psikotesService = {
  getList: (params?: { search?: string; status?: string; jenis_akses?: string; include_draft?: boolean | string }) =>
    apiClient.get<{ success: boolean; message: string; data: PaketPsikotesApiResponse[] }>("/psikotes", { params }).then((r) => r.data),

  getById: (
    testId: string,
    params?: { allowDraft?: boolean | string; bookingId?: string; token?: string }
  ) =>
    apiClient.get<{ success: boolean; message: string; data: PaketPsikotesApiResponse }>(`/psikotes/${testId}`, { params }).then((r) => r.data),

  create: (data: any) =>
    apiClient.post<{ success: boolean; message: string; data: PaketPsikotesApiResponse }>("/psikotes", data).then((r) => r.data),

  update: (id: string, data: any) =>
    apiClient.put<{ success: boolean; message: string; data: PaketPsikotesApiResponse }>(`/psikotes/${id}`, data).then((r) => r.data),

  delete: (id: string) =>
    apiClient.delete<{ success: boolean; message: string }>(`/psikotes/${id}`).then((r) => r.data),

  submitJawaban: (testId: string, payload: SubmitPsikotesPayload) =>
    apiClient.post<{ success: boolean; message: string; data: SubmitPsikotesResult }>(`/psikotes/${testId}/submit`, payload).then((r) => r.data),

  getPeserta: (params?: { search?: string; jenis_akses?: string; id_paket?: string; is_asesmen_online?: boolean; page?: number; limit?: number }) =>
    apiClient
      .get<{
        success: boolean
        message: string
        data: {
          summary: {
            total_peserta: number
            total_gratis: number
            total_berbayar: number
            total_selesai: number
            total_menunggu_review?: number
          }
          items: Array<{
            id: string
            id_paket: string
            nama_paket: string
            jenis_akses: string
            harga: any
            nama_peserta: string
            no_hp: string
            usia: number | null
            jenis_kelamin: string | null
            tanggal: string
            status: string
            skor: string
            total_skor: number | null
            hasil: any
            wa_sent_at?: string | null
            is_wa_sent?: boolean
          }>
        }
      }>("/psikotes/peserta", { params })
      .then((r) => r.data),

  createBooking: (payload: {
    id_paket?: string
    testId?: string
    metode_pembayaran?: string
    channel_pembayaran?: string | null
    status_pembayaran?: string
    kode_transaksi?: string
    harga?: number
    nama?: string
    no_telepon?: string
    email?: string
    klien?: {
      nama?: string
      no_telepon?: string
      email?: string
      usia?: number
      jenis_kelamin?: string
    }
    id_biro?: string | null
    id_psikolog?: string | null
    catatan?: string | null
    tanggal_tes?: string | null
    tanggal_bayar?: string | null
  }) =>
    apiClient
      .post<{
        success: boolean
        message: string
        data: {
          booking: any
          transaksi: any
          paket: any
          client: any
        }
      }>("/psikotes/booking", payload)
      .then((r) => r.data),

  updateInterpretasi: (
    paketId: string,
    items: Array<{
      id?: string
      min_skor: number
      max_skor: number
      judul?: string | null
      grade?: string
      deskripsi: string
    }>
  ) =>
    apiClient
      .patch<{ success: boolean; message: string }>(`/psikotes/${paketId}/interpretasi`, {
        items,
      })
      .then((r) => r.data),

  deleteBooking: (bookingId: string) =>
    apiClient
      .delete<{ success: boolean; message: string }>(`/psikotes/booking/${bookingId}`)
      .then((r) => r.data),

  updateBooking: (
    bookingId: string,
    payload: {
      id_paket?: string
      nama?: string
      no_telepon?: string
      harga?: number
      metode_pembayaran?: string
      id_biro?: string | null
      id_psikolog?: string | null
      catatan?: string | null
      tanggal_tes?: string | null
      tanggal_bayar?: string | null
      status_pengerjaan?: "BELUM_MULAI" | "MENUNGGU_REVIEW" | "SELESAI"
    }
  ) =>
    apiClient
      .patch<{ success: boolean; message: string }>(`/psikotes/booking/${bookingId}`, payload)
      .then((r) => r.data),

  getHasilByBooking: (bookingId: string, accessToken?: string | null) =>
    apiClient
      .get<{
        success: boolean
        message: string
        data: {
          id_booking: string
          id_paket: string
          kode_akses: string | null
          status_pengerjaan: string
          paket: PaketPsikotesApiResponse
          client: {
            id: string
            nama: string
            no_telepon?: string | null
            usia?: number | null
            jenis_kelamin?: string | null
          }
          peserta: {
            nama_lengkap: string
            no_telepon?: string | null
            usia?: number | null
            jenis_kelamin?: string | null
            tempat_lahir?: string | null
            tanggal_lahir?: string | null
            pendidikan?: string | null
            pekerjaan?: string | null
          }
          hasil: {
            id: string
            total_skor: number
            detail_skor: any
            tanggal_selesai: string
            grade?: string | null
            judul?: string | null
            deskripsi?: string | null
            catatan_psikolog?: string | null
            rekomendasi_psikolog?: string | null
            file_laporan_url?: string | null
            draft_saved_at?: string | null
            tanggal_review?: string | null
          }
          psikolog?: {
            id: string
            nama_gelar: string
            kategori?: string
            foto?: string | null
          } | null
          rekap_jawaban?: RekapJawabanItem[]
          total_jawaban?: number
          snapshot_jawaban?: any
        }
      }>(`/psikotes/booking/${bookingId}/hasil`, {
        params: accessToken ? { token: accessToken } : undefined,
      })
      .then((r) => r.data),

  getReviewList: (params?: { status?: string; search?: string; page?: number; limit?: number }) =>
    apiClient
      .get<{
        success: boolean
        message: string
        data: ReviewPsikotesListResponse
      }>("/psikotes/review-list", { params })
      .then((r) => r.data),

  submitReview: (
    bookingId: string,
    payload: {
      catatan_psikolog?: string | null
      rekomendasi_psikolog?: string | null
      file_laporan_url?: string | null
      id_psikolog?: string | null
      is_draft?: boolean
    }
  ) =>
    apiClient
      .post<{
        success: boolean
        message: string
        data: any
      }>(`/psikotes/booking/${bookingId}/review`, payload)
      .then((r) => r.data),

  assignPsikolog: (bookingId: string, id_psikolog: string) =>
    apiClient
      .post<{
        success: boolean
        message: string
        data: {
          id: string
          status_pengerjaan: string
          id_psikolog: string
          claimed_at: string
          psikolog: {
            id: string
            nama: string
            nama_gelar: string
            kategori?: string
            spesialisasi?: string | null
            foto?: string | null
            no_telepon?: string | null
            email?: string | null
          }
        }
      }>(`/psikotes/booking/${bookingId}/assign`, { id_psikolog })
      .then((r) => r.data),

  releaseReviewTicket: (bookingId: string) =>
    apiClient
      .post<{
        success: boolean
        message: string
        data: {
          id: string
          status_pengerjaan: string
          is_claimed: boolean
          claimed_by: null
          message: string
        }
      }>(`/psikotes/booking/${bookingId}/release`)
      .then((r) => r.data),

  toggleWaStatus: (bookingId: string, sent?: boolean) =>
    apiClient
      .patch<{
        success: boolean
        message: string
        data: {
          id: string
          wa_sent_at: string | null
          is_wa_sent: boolean
        }
      }>(`/psikotes/booking/${bookingId}/toggle-wa`, { sent })
      .then((r) => r.data),

  getRekapGratis: (params?: { start_date?: string; end_date?: string; id_biro?: string }) =>
    apiClient
      .get<{
        success: boolean
        message: string
        data: RekapGratisApiResponse
      }>("/psikotes/rekap-gratis", { params })
      .then((r) => r.data),

  getRekapPremium: (params?: { start_date?: string; end_date?: string; id_biro?: string }) =>
    apiClient
      .get<{
        success: boolean
        message: string
        data: RekapPremiumApiResponse
      }>("/psikotes/rekap-premium", { params })
      .then((r) => r.data),
}

export interface RekapGratisApiResponse {
  period: {
    start_date: string
    end_date: string
    previous_start_date: string
    previous_end_date: string
  }
  summary: {
    total_peserta: number
    previous_total: number
    growth_percent: number | null
    paket_terpopuler: {
      id_paket: string
      judul: string
      total: number
    } | null
  }
  trend: Array<{
    key: string
    label: string
    total: number
  }>
  per_paket: Array<{
    id_paket: string
    judul: string
    total: number
    percentage: number
    top_kategori: string | null
    distribusi_hasil: Array<{
      label: string
      total: number
      percentage: number
    }>
  }>
  per_tenant: Array<{
    id_biro: string | null
    nama: string
    total: number
    percentage: number
  }>
  tenants_options: Array<{
    id: string
    nama: string
  }>
}

export interface RekapPremiumApiResponse {
  period: {
    start_date: string
    end_date: string
  }
  summary: {
    total_peserta: number
    total_pemasukan: number
    total_belum_mulai: number
    total_direview: number
    total_selesai: number
    paket_terpopuler: {
      id_paket: string
      judul: string
      total: number
    } | null
  }
  trend: Array<{
    key: string
    label: string
    total: number
  }>
  per_paket: Array<{
    id_paket: string
    judul: string
    total: number
    percentage: number
    belum_mulai: number
    direview: number
    selesai: number
    pemasukan: number
  }>
  per_tenant: Array<{
    id_biro: string | null
    nama: string
    total: number
    percentage: number
    pemasukan: number
  }>
  tenants_options: Array<{
    id: string
    nama: string
  }>
}


