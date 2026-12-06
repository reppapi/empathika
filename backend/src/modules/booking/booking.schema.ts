import { z } from 'zod'

// ── 1. Slot Jadwal Tersedia untuk Klien (Publik) ──
export const getJadwalTersediaQuerySchema = z.object({
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD').optional(),
  id_psikolog: z.string().optional(),
  tipe_jadwal: z.enum(['KONSULTASI', 'ASESMEN']).default('KONSULTASI'),
  metode: z.string().optional(),
  layanan: z.string().optional(),
})

// ── 2. Jadwal Milik Psikolog (Portal Psikolog) ──
export const getJadwalPsikologMeQuerySchema = z.object({
  id_psikolog: z.string().optional(),
  start_date: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal('')]).optional(),
  end_date: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal('')]).optional(),
})

export const createJadwalSlotSchema = z.object({
  id_psikolog: z.string().optional(),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD'),
  jam_mulai: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Format jam_mulai harus HH:mm'),
  jam_selesai: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Format jam_selesai harus HH:mm'),
  tipe_jadwal: z.enum(['KONSULTASI', 'ASESMEN']).default('KONSULTASI'),
  metode: z.string().optional().default('ONLINE'),
  layanan: z.string().optional(),
  force_release: z.boolean().optional(),
})

export const createBulkJadwalSlotSchema = z.object({
  id_psikolog: z.string().optional(),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD'),
  tipe_jadwal: z.enum(['KONSULTASI', 'ASESMEN']).default('KONSULTASI'),
  metode: z.string().optional().default('ONLINE'),
  layanan: z.string().optional(),
  force_release: z.boolean().optional(),
  slots: z
    .array(
      z.object({
        jam_mulai: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Format jam_mulai harus HH:mm'),
        jam_selesai: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Format jam_selesai harus HH:mm'),
        force_release: z.boolean().optional(),
      })
    )
    .min(1, 'Minimal pilih 1 slot jam'),
})

// ── 3. Jadwal & Sesi Konsultasi di Admin ──
export const getAdminJadwalQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  layanan: z.string().optional(),
  status: z.string().optional(),
  id_biro: z.string().optional(),
  biroId: z.string().optional(),
})

export const createAdminJadwalSlotSchema = z.object({
  id_psikolog: z.string().uuid().optional(),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD'),
  jam_mulai: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Format jam_mulai harus HH:mm'),
  jam_selesai: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Format jam_selesai harus HH:mm'),
  tipe_jadwal: z.string().optional().default('ASESMEN'),
  metode: z.string().optional().default('OFFLINE'),
  layanan: z.string().optional(),
  force_release: z.boolean().optional(),
})

export const createAdminSesiSchema = z.object({
  id_psikolog: z.string().optional(),
  id_layanan: z.string().min(1, 'Layanan wajib dipilih'),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD'),
  jam_mulai: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Format jam_mulai harus HH:mm'),
  jam_selesai: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Format jam_selesai harus HH:mm'),
  metode: z.enum(['ONLINE', 'OFFLINE']).default('OFFLINE'),
  tipe_jadwal: z.enum(['KONSULTASI', 'ASESMEN']).optional(),
  deskripsi_trauma: z.string().optional(),
  id_biro: z.string().optional(),
  biroId: z.string().optional(),
  klien: z.object({
    nama: z.string().min(1, 'Nama klien wajib diisi'),
    no_telepon: z.string().min(8, 'Nomor telepon minimal 8 digit'),
    usia: z.number().optional(),
    jenis_kelamin: z.string().optional(),
  }),
})

export const updateBookingStatusSchema = z.object({
  status: z.enum(['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED']),
})

export const rescheduleBookingSchema = z.object({
  newDate: z.string().min(1, 'Tanggal baru wajib diisi'),
  newWaktu: z.string().min(1, 'Jam baru wajib diisi'),
  alasan: z.string().optional(),
})

// ── 4. Booking Mandiri oleh Klien (Public) ──
export const createClientBookingSchema = z.object({
  id_jadwal: z.string().optional(),
  id_layanan: z.string().optional(),
  layanan: z.string().optional(),
  nama_layanan: z.string().optional(),
  id_psikolog: z.string().optional(),
  tanggal: z.string().optional(),
  jam_mulai: z.string().optional(),
  metode: z.enum(['ONLINE', 'OFFLINE']).default('ONLINE'),
  tipe_jadwal: z.string().optional(),
  deskripsi_trauma: z.string().optional(),
  metode_pembayaran: z.string().optional(),
  channel_pembayaran: z.string().optional(),
  id_biro: z.string().optional(),
  biro_slug: z.string().optional(),
  klien: z.object({
    nama: z.string().min(1, 'Nama klien wajib diisi'),
    no_telepon: z.string().min(8, 'Nomor WhatsApp minimal 8 digit'),
    email: z.string().email('Format email tidak valid').optional().or(z.literal('')),
    usia: z.number().optional(),
    jenis_kelamin: z.string().optional(),
  }),
})

export type GetJadwalTersediaQuery = z.infer<typeof getJadwalTersediaQuerySchema>
export type GetJadwalPsikologMeQuery = z.infer<typeof getJadwalPsikologMeQuerySchema>
export type CreateJadwalSlotInput = z.infer<typeof createJadwalSlotSchema>
export type CreateBulkJadwalSlotInput = z.infer<typeof createBulkJadwalSlotSchema>
export type GetAdminJadwalQuery = z.infer<typeof getAdminJadwalQuerySchema>
export type CreateAdminJadwalSlotInput = z.infer<typeof createAdminJadwalSlotSchema>
export type CreateAdminSesiInput = z.infer<typeof createAdminSesiSchema>
export type UpdateBookingStatusInput = z.infer<typeof updateBookingStatusSchema>
export type RescheduleBookingInput = z.infer<typeof rescheduleBookingSchema>
export type CreateClientBookingInput = z.infer<typeof createClientBookingSchema>
