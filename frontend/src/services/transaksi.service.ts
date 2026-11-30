import apiClient from "@/lib/axios"

export interface CreateCheckoutInput {
  tipe: "KONSELING" | "EVENT" | "PSIKOTES"
  id_item: string
  id_biro?: string
  nama: string
  email?: string
  no_telepon: string
  usia?: number
  jenis_kelamin?: string
  metode_layanan?: "ONLINE" | "OFFLINE"
  catatan?: string
  metode_pembayaran?: "TRANSFER_BANK" | "E_WALLET" | "QRIS"
  channel_pembayaran?: string
  kuota_bundling?: number
  nama_bundling?: string
  nama_peserta_tambahan?: { nama: string; whatsapp?: string }[]
  success_redirect_url?: string
  failure_redirect_url?: string
}

export interface AdminTransaksiQueryParams {
  page?: number
  limit?: number
  search?: string
  status?: string
  clientId?: string
  all?: boolean
}

export interface TransaksiSummary {
  totalPendapatan: number
  transaksiBerhasil: number
  menungguBayar: number
}

export interface SummaryQueryParams {
  bulan?: number
  tahun?: number
  tanggal?: string
}

export interface PaginationMeta {
  total: number
  page: number
  limit: number
  totalPages: number
  hasNext: boolean
  hasPrev: boolean
}

export interface PendapatanBulanSaya {
  totalKeseluruhan: number
  belumDicairkan: number
  sudahDicairkan: number
  jumlahSesi: number
}

export const transaksiService = {
  getMyTransaksi: () =>
    apiClient.get("/transaksi/me").then((r) => r.data),

  getById: (id: string) =>
    apiClient.get(`/transaksi/${id}`).then((r) => r.data),

  getAllAdmin: (params?: AdminTransaksiQueryParams) =>
    apiClient
      .get<{
        success: boolean
        data: any[]
        pagination?: PaginationMeta
      }>("/transaksi/admin", { params })
      .then((r) => r.data),

  getSummary: (params?: SummaryQueryParams) =>
    apiClient
      .get<{ success: boolean; data: TransaksiSummary }>("/transaksi/admin/summary", { params })
      .then((r) => r.data),

  checkout: (data: CreateCheckoutInput) =>
    apiClient.post<{
      success: boolean
      message: string
      data: {
        transaksi: any
        booking: any
        invoiceUrl: string
        invoiceId: string
      }
    }>("/transaksi/checkout", data).then((r) => r.data),

  confirmPaymentSimulation: (transaksiId: string) =>
    apiClient.post<{ success: boolean; message: string; data?: any }>(`/transaksi/${transaksiId}/confirm-simulation`).then((r) => r.data),

  processRefund: (transaksiId: string, payload: { alasan: string }) =>
    apiClient.post(`/transaksi/${transaksiId}/refund`, payload).then((r) => r.data),

  getRekapPembagian: (params?: { id_psikolog?: string; status?: string; search?: string; bulan?: number; tahun?: number; tanggal?: string }) =>
    apiClient.get<{ success: boolean; data: any[] }>("/transaksi/admin/pembagian-rekap", { params }).then((r) => r.data),

  markPembagianDibayarkan: (payload: {
    idPembagian?: string
    idPsikolog?: string
    tanggalDibayarkan?: string
    dibayarkanOleh?: string
    catatan?: string
  }) =>
    apiClient.post<{ success: boolean; message: string; data?: any }>("/transaksi/admin/pembagian/bayar", payload).then((r) => r.data),

  getPendapatanSaya: (params: { bulan: number; tahun: number }) =>
    apiClient
      .get<{ success: boolean; data: PendapatanBulanSaya }>("/transaksi/psikolog/pendapatan-saya", { params })
      .then((r) => r.data),
}
