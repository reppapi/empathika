/**
 * Facade Repository untuk modul Psikotes.
 * Mengagregasi sub-repositories terpisah (Paket, Pengerjaan, Booking, Review, Peserta)
 * agar antarmuka API publik tetap 100% backward-compatible dengan psikotes.service.ts dan unit tests.
 */
import type { PrismaClient } from '@prisma/client'
import type {
  CreatePsikotesInput,
  UpdatePsikotesInput,
  PsikotesQueryInput,
  SubmitPsikotesInput,
  PesertaQueryInput,
  RekapGratisQueryInput,
  CreateBookingPsikotesInput,
  ReviewPsikotesQueryInput,
  SubmitReviewPsikotesInput,
} from './psikotes.schema'
import {
  determineKategoriPeserta,
  purgeExpiredPsikotesData,
  PsikotesPaketRepository,
  PsikotesPengerjaanRepository,
  PsikotesBookingRepository,
  PsikotesPesertaRepository,
  PsikotesGratisRekapRepository,
  PsikotesPremiumRekapRepository,
} from './repositories'

// Re-export helper penentuan kategori usia peserta dan fungsi retensi
export { determineKategoriPeserta, purgeExpiredPsikotesData }

export class PsikotesRepository {
  private paketRepo: PsikotesPaketRepository
  private pengerjaanRepo: PsikotesPengerjaanRepository
  private bookingRepo: PsikotesBookingRepository
  private pesertaRepo: PsikotesPesertaRepository
  private rekapGratisRepo: PsikotesGratisRekapRepository
  private rekapPremiumRepo: PsikotesPremiumRekapRepository

  constructor(prisma: PrismaClient) {
    this.paketRepo = new PsikotesPaketRepository(prisma)
    this.pengerjaanRepo = new PsikotesPengerjaanRepository(prisma)
    this.bookingRepo = new PsikotesBookingRepository(prisma)
    this.pesertaRepo = new PsikotesPesertaRepository(prisma)
    this.rekapGratisRepo = new PsikotesGratisRekapRepository(prisma)
    this.rekapPremiumRepo = new PsikotesPremiumRekapRepository(prisma)
  }

  // ── 1. Domain Paket & Soal Psikotes ──────────────────────────────────────────
  async findAll(params?: PsikotesQueryInput) {
    return this.paketRepo.findAll(params)
  }

  async findById(id: string, allowDraft: boolean = false) {
    return this.paketRepo.findById(id, allowDraft)
  }

  async create(data: CreatePsikotesInput) {
    return this.paketRepo.create(data)
  }

  async update(id: string, data: UpdatePsikotesInput) {
    return this.paketRepo.update(id, data)
  }

  async delete(id: string) {
    return this.paketRepo.delete(id)
  }

  // ── 2. Domain Pengerjaan & Kalkulasi Skoring ─────────────────────────────────
  async submit(idPaket: string, input: SubmitPsikotesInput) {
    return this.pengerjaanRepo.submit(idPaket, input)
  }

  // ── 3. Domain Booking, Tiket, & Laporan Hasil ────────────────────────────────
  async createBooking(input: CreateBookingPsikotesInput) {
    return this.bookingRepo.createBooking(input)
  }

  async getHasilByBookingId(
    bookingId: string,
    options?: { accessToken?: string; isAdmin?: boolean }
  ) {
    this.purgeExpiredPsikotesData().catch(() => {})
    return this.bookingRepo.getHasilByBookingId(bookingId, options)
  }

  // ── 4. Domain Review / Telaah Klinis Psikolog ─────────────────────────────────
  async getReviewList(
    _params?: ReviewPsikotesQueryInput,
    _userId?: string,
    _userRole?: string
  ) {
    return { items: [], total: 0, page: 1, limit: 10, totalPages: 0 }
  }

  async submitReview(
    _bookingId: string,
    _input: SubmitReviewPsikotesInput,
    _userId?: string,
    _userRole?: string
  ) {
    throw new Error('Alur review psikotes berbayar telah dinonaktifkan')
  }

  async releaseReviewTicket(_bookingId: string, _userId?: string, _userRole?: string) {
    return { released: false }
  }

  async assignPsikolog(_bookingId: string, _idPsikolog: string) {
    throw new Error('Alur review psikotes berbayar telah dinonaktifkan')
  }

  // ── 5. Domain Peserta & Manajemen Retensi Lifecycle ─────────────────────────
  async findPeserta(params?: PesertaQueryInput) {
    this.purgeExpiredPsikotesData().catch(() => {})
    return this.pesertaRepo.findPeserta(params)
  }

  async getRekapGratis(params: RekapGratisQueryInput & { isAdmin?: boolean }) {
    this.purgeExpiredPsikotesData().catch(() => {})
    return this.rekapGratisRepo.getRekapGratis(params)
  }

  async getRekapPremium(params: RekapGratisQueryInput & { isAdmin?: boolean }) {
    this.purgeExpiredPsikotesData().catch(() => {})
    return this.rekapPremiumRepo.getRekapPremium(params)
  }

  async cleanupOldAnonymousGuests(daysOld: number = 60) {
    this.purgeExpiredPsikotesData().catch(() => {})
    return this.pesertaRepo.cleanupOldAnonymousGuests(daysOld)
  }

  async purgeExpiredPsikotesData() {
    return this.pesertaRepo.purgeExpiredPsikotesData()
  }
}
