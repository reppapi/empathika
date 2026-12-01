import { Prisma } from '@prisma/client'
import type { PrismaClient, JenisEvent, StatusEvent, TipeEvent } from '@prisma/client'
import type { CreateEventInput, UpdateEventInput } from './event.schema'

// Throttle: autoUpdatePassedEvents hanya dijalankan max 1x per 60 detik
let _lastAutoUpdate = 0

export interface EventQueryInput {
  page?: number
  limit?: number
  search?: string
  jenis_event?: JenisEvent
  tipe_event?: TipeEvent
  status?: StatusEvent
}

export class EventRepository {
  constructor(private prisma: PrismaClient) {}

  /**
   * Otomatis sinkronisasi status event & buat entri EventDokumentasi:
   * 1. Jika tanggal & jam selesai event yang masih UPCOMING/ONGOING sudah lewat → update status ke COMPLETED.
   * 2. Pastikan SEMUA event yang berstatus COMPLETED memiliki entri di EventDokumentasi
   *    (baik yang baru saja lewat maupun yang ditandai COMPLETED secara manual oleh admin).
   */
  async autoUpdatePassedEvents() {
    // Throttle: skip jika sudah dijalankan dalam 60 detik terakhir
    const now = Date.now()
    if (now - _lastAutoUpdate < 60_000) return
    _lastAutoUpdate = now

    try {
      const activeEvents = await this.prisma.event.findMany({
        where: {
          status: { in: ['UPCOMING', 'ONGOING'] },
        },
        select: {
          id: true,
          judul: true,
          jenis_event: true,
          tanggal: true,
          jam_mulai: true,
          durasi_menit: true,
          deskripsi: true,
          banner_url: true,
        },
      })

      const now = new Date()
      const passedEvents: typeof activeEvents = []

      for (const ev of activeEvents) {
        const tgl = new Date(ev.tanggal)
        const jam = new Date(ev.jam_mulai)
        // Jam di DB disimpan sebagai waktu lokal WIB, konversi ke epoch UTC (-7 jam)
        const endTimeMs =
          Date.UTC(
            tgl.getUTCFullYear(),
            tgl.getUTCMonth(),
            tgl.getUTCDate(),
            jam.getUTCHours(),
            jam.getUTCMinutes() + (ev.durasi_menit || 0)
          ) -
          7 * 60 * 60 * 1000
        const endTime = new Date(endTimeMs)
        if (endTime <= now) {
          passedEvents.push(ev)
        }
      }

      if (passedEvents.length > 0) {
        const passedIds = passedEvents.map((ev) => ev.id)
        // Update status event ke COMPLETED
        await this.prisma.event.updateMany({
          where: { id: { in: passedIds } },
          data: { status: 'COMPLETED' },
        })
      }

      // Ambil seluruh event yang COMPLETED untuk memastikan ada entri di EventDokumentasi
      const allCompletedEvents = await this.prisma.event.findMany({
        where: {
          status: 'COMPLETED',
        },
        select: {
          id: true,
          judul: true,
          jenis_event: true,
          tanggal: true,
          deskripsi: true,
          banner_url: true,
        },
      })

      for (const ev of allCompletedEvents) {
        const existing = await this.prisma.eventDokumentasi.findFirst({
          where: {
            judul: ev.judul,
            tanggal: ev.tanggal,
          },
        })

        if (!existing) {
          const kategoriDokumentasi =
            ev.jenis_event === 'SEMINAR'
              ? 'SEMINAR'
              : ev.jenis_event === 'WORKSHOP'
              ? 'WORKSHOP'
              : 'KOLABORASI'

          const created = await this.prisma.eventDokumentasi.create({
            data: {
              judul: ev.judul,
              kategori: kategoriDokumentasi,
              tanggal: ev.tanggal,
              deskripsi: ev.deskripsi || '',
            },
          })

          if (ev.banner_url) {
            await this.prisma.eventDokumentasiFoto.create({
              data: {
                id_event_dokumentasi: created.id,
                foto_url: ev.banner_url,
                urutan: 0,
              },
            })
          }
        }
      }
    } catch (err) {
      console.warn('Gagal memperbarui status event yang sudah terlewat:', err)
    }
  }

  async findAll(query?: EventQueryInput) {
    // Sinkronisasi otomatis saat query dijalankan
    await this.autoUpdatePassedEvents()

    const page = query?.page ?? 1
    const limit = query?.limit ?? 10
    const skip = (page - 1) * limit

    const where: Prisma.EventWhereInput = {}

    if (query?.search) {
      where.OR = [
        { judul: { contains: query.search, mode: 'insensitive' } },
        { deskripsi: { contains: query.search, mode: 'insensitive' } },
        { nama_pembicara: { contains: query.search, mode: 'insensitive' } },
      ]
    }

    if (query?.jenis_event) {
      where.jenis_event = query.jenis_event
    }

    if (query?.tipe_event) {
      where.tipe_event = query.tipe_event
    }

    if (query?.status) {
      where.status = query.status
    }

    const [items, total] = await Promise.all([
      this.prisma.event.findMany({
        where,
        skip,
        take: limit,
        orderBy: [
          { tanggal: 'desc' },
          { jam_mulai: 'desc' },
        ],
        include: {
          booking_event: {
            where: {
              OR: [
                { status: 'CONFIRMED' },
                { transaksi: { status_pembayaran: 'PAID' } },
              ],
            },
            select: {
              jumlah_peserta: true,
            },
          },
        },
      }),
      this.prisma.event.count({ where }),
    ])

    return {
      items: items.map((item) => {
        const totalPesertaBooked = item.booking_event.reduce((acc, curr) => acc + (curr.jumlah_peserta || 1), 0)
        const { booking_event: _booking_event, ...eventData } = item
        return {
          ...eventData,
          harga: item.harga.toString(),
          harga_coret: item.harga_coret ? item.harga_coret.toString() : null,
          harga_bundling: item.harga_bundling ? item.harga_bundling.toString() : null,
          kuota_tiket_bundling: item.kuota_tiket_bundling ?? 2,
          nama_bundling: item.nama_bundling ?? null,
          paket_bundling: item.paket_bundling ?? null,
          jumlah_booking: totalPesertaBooked,
          sisa_kuota: item.kuota - totalPesertaBooked,
        }
      }),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    }
  }

  async findById(id: string) {
    await this.autoUpdatePassedEvents()
    const item = await this.prisma.event.findUnique({
      where: { id },
      include: {
        booking_event: {
          where: {
            OR: [
              { status: 'CONFIRMED' },
              { transaksi: { status_pembayaran: 'PAID' } },
            ],
          },
          select: {
            jumlah_peserta: true,
          },
        },
      },
    })

    if (!item) return null

    const totalPesertaBooked = item.booking_event.reduce((acc, curr) => acc + (curr.jumlah_peserta || 1), 0)
    const { booking_event: _booking_event, ...eventData } = item

    return {
      ...eventData,
      harga: item.harga.toString(),
      harga_coret: item.harga_coret ? item.harga_coret.toString() : null,
      harga_bundling: item.harga_bundling ? item.harga_bundling.toString() : null,
      kuota_tiket_bundling: item.kuota_tiket_bundling ?? 2,
      nama_bundling: item.nama_bundling ?? null,
      paket_bundling: item.paket_bundling ?? null,
      jumlah_booking: totalPesertaBooked,
      sisa_kuota: item.kuota - totalPesertaBooked,
    }
  }

  async create(data: CreateEventInput) {
    // Parse tanggal dan jam_mulai menjadi objek Date yang kompatibel dengan Prisma @db.Date dan @db.Time
    const tanggalDate = new Date(`${data.tanggal}T00:00:00.000Z`)
    const jamMulaiDate = new Date(`1970-01-01T${data.jam_mulai}:00.000Z`)

    const isOnline = data.tipe_event === 'ONLINE'
    const linkMeet = isOnline ? (data.link_meet || null) : null

    const created = await this.prisma.event.create({
      data: {
        judul: data.judul,
        jenis_event: data.jenis_event,
        tipe_event: data.tipe_event ?? 'ONLINE',
        link_meet: linkMeet,
        link_wa: data.link_wa || null,
        deskripsi: data.deskripsi,
        tanggal: tanggalDate,
        jam_mulai: jamMulaiDate,
        durasi_menit: data.durasi_menit,
        lokasi: data.lokasi ?? null,
        kuota: data.kuota,
        harga: data.harga,
        harga_coret: data.harga_coret !== undefined && data.harga_coret !== null ? data.harga_coret : null,
        harga_bundling: data.harga_bundling !== undefined && data.harga_bundling !== null ? data.harga_bundling : null,
        kuota_tiket_bundling: data.kuota_tiket_bundling !== undefined && data.kuota_tiket_bundling !== null ? data.kuota_tiket_bundling : 2,
        nama_bundling: data.nama_bundling ?? null,
        paket_bundling: data.paket_bundling !== undefined && data.paket_bundling !== null ? (data.paket_bundling as Prisma.InputJsonValue) : Prisma.JsonNull,
        benefit: data.benefit ?? [],
        banner_url: data.banner_url ?? null,
        nama_pembicara: data.nama_pembicara,
        status: data.status ?? 'UPCOMING',
      },
      include: {
        booking_event: {
          where: {
            OR: [
              { status: 'CONFIRMED' },
              { transaksi: { status_pembayaran: 'PAID' } },
            ],
          },
          select: {
            jumlah_peserta: true,
          },
        },
      },
    })

    const totalPesertaCreated = created.booking_event.reduce((acc, curr) => acc + (curr.jumlah_peserta || 1), 0)
    const { booking_event: _createdBookings, ...createdEventData } = created

    return {
      ...createdEventData,
      harga: created.harga.toString(),
      harga_coret: created.harga_coret ? created.harga_coret.toString() : null,
      harga_bundling: created.harga_bundling ? created.harga_bundling.toString() : null,
      kuota_tiket_bundling: created.kuota_tiket_bundling ?? 2,
      nama_bundling: created.nama_bundling ?? null,
      paket_bundling: created.paket_bundling ?? null,
      jumlah_booking: totalPesertaCreated,
      sisa_kuota: created.kuota - totalPesertaCreated,
    }
  }

  async update(id: string, data: UpdateEventInput) {
    const updateData: Prisma.EventUpdateInput = {}

    if (data.judul !== undefined) updateData.judul = data.judul
    if (data.jenis_event !== undefined) updateData.jenis_event = data.jenis_event
    if (data.tipe_event !== undefined) {
      updateData.tipe_event = data.tipe_event
      // Jika diupdate jadi OFFLINE, otomatis bersihkan link_meet
      if (data.tipe_event === 'OFFLINE') {
        updateData.link_meet = null
      }
    }
    if (data.link_meet !== undefined) {
      // Jika tipe_event sedang diubah jadi OFFLINE atau tidak ditentukan tetapi form mengirimkan nilai
      if (data.tipe_event === 'OFFLINE') {
        updateData.link_meet = null
      } else {
        updateData.link_meet = data.link_meet || null
      }
    }
    if (data.link_wa !== undefined) updateData.link_wa = data.link_wa || null
    if (data.deskripsi !== undefined) updateData.deskripsi = data.deskripsi
    if (data.tanggal !== undefined) updateData.tanggal = new Date(`${data.tanggal}T00:00:00.000Z`)
    if (data.jam_mulai !== undefined)
      updateData.jam_mulai = new Date(`1970-01-01T${data.jam_mulai}:00.000Z`)
    if (data.durasi_menit !== undefined) updateData.durasi_menit = data.durasi_menit
    if (data.lokasi !== undefined) updateData.lokasi = data.lokasi
    if (data.kuota !== undefined) updateData.kuota = data.kuota
    if (data.harga !== undefined) updateData.harga = data.harga
    if (data.harga_coret !== undefined) {
      updateData.harga_coret = data.harga_coret !== null ? data.harga_coret : null
    }
    if (data.harga_bundling !== undefined) {
      updateData.harga_bundling = data.harga_bundling !== null ? data.harga_bundling : null
    }
    if (data.kuota_tiket_bundling !== undefined) {
      updateData.kuota_tiket_bundling = data.kuota_tiket_bundling !== null ? data.kuota_tiket_bundling : 2
    }
    if (data.nama_bundling !== undefined) {
      updateData.nama_bundling = data.nama_bundling !== null ? data.nama_bundling : null
    }
    if (data.paket_bundling !== undefined) {
      updateData.paket_bundling = data.paket_bundling !== null ? (data.paket_bundling as Prisma.InputJsonValue) : Prisma.JsonNull
    }
    if (data.benefit !== undefined) {
      updateData.benefit = data.benefit
    }
    if (data.banner_url !== undefined) updateData.banner_url = data.banner_url
    if (data.nama_pembicara !== undefined) updateData.nama_pembicara = data.nama_pembicara
    if (data.status !== undefined) updateData.status = data.status

    const updated = await this.prisma.event.update({
      where: { id },
      data: updateData,
      include: {
        booking_event: {
          where: {
            OR: [
              { status: 'CONFIRMED' },
              { transaksi: { status_pembayaran: 'PAID' } },
            ],
          },
          select: {
            jumlah_peserta: true,
          },
        },
      },
    })

    const totalPesertaUpdated = updated.booking_event.reduce((acc, curr) => acc + (curr.jumlah_peserta || 1), 0)
    const { booking_event: _updatedBookings, ...updatedEventData } = updated

    return {
      ...updatedEventData,
      harga: updated.harga.toString(),
      harga_coret: updated.harga_coret ? updated.harga_coret.toString() : null,
      harga_bundling: updated.harga_bundling ? updated.harga_bundling.toString() : null,
      kuota_tiket_bundling: updated.kuota_tiket_bundling ?? 2,
      nama_bundling: updated.nama_bundling ?? null,
      paket_bundling: updated.paket_bundling ?? null,
      jumlah_booking: totalPesertaUpdated,
      sisa_kuota: updated.kuota - totalPesertaUpdated,
    }
  }

  async delete(id: string) {
    return this.prisma.event.delete({
      where: { id },
    })
  }

  async countBookings(id: string) {
    const agg = await this.prisma.bookingEvent.aggregate({
      where: {
        id_event: id,
        status: { in: ['PENDING', 'CONFIRMED'] },
      },
      _sum: {
        jumlah_peserta: true,
      },
    })
    return agg._sum.jumlah_peserta || 0
  }

  /**
   * Ambil booking peserta yang sudah LUNAS untuk suatu event.
   * Filter: booking.status = CONFIRMED (selalu sinkron dengan transaksi.status_pembayaran = PAID)
   * Diurutkan berdasarkan tanggal booking terbaru.
   */
  async findBookingsByEventId(eventId: string) {
    const bookings = await this.prisma.bookingEvent.findMany({
      where: {
        id_event: eventId,
        // Hanya ambil yang sudah dikonfirmasi lunas
        OR: [
          { status: 'CONFIRMED' },
          { transaksi: { status_pembayaran: 'PAID' } },
        ],
      },
      include: {
        client: {
          select: {
            id: true,
            nama: true,
            no_telepon: true,
          },
        },
        transaksi: {
          select: {
            id: true,
            kode_transaksi: true,
            total: true,
            status_pembayaran: true,
            metode_pembayaran: true,
            tanggal_bayar: true,
            data_pembayaran: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    return bookings.map((b) => {
      let namaPemesan = b.client.nama
      let noTeleponPemesan = b.client.no_telepon

      if (b.transaksi?.data_pembayaran) {
        try {
          const parsed = JSON.parse(b.transaksi.data_pembayaran)
          if (parsed.nama_pemesan || parsed.nama) {
            namaPemesan = parsed.nama_pemesan || parsed.nama
          }
          if (parsed.no_telepon_pemesan || parsed.no_telepon || parsed.phone) {
            noTeleponPemesan = parsed.no_telepon_pemesan || parsed.no_telepon || parsed.phone
          }
        } catch {
          // Abaikan json parse error jika bukan json valid
        }
      }

      const rawPhone = noTeleponPemesan || ''
      const cleanPhone = rawPhone.replace(/\D/g, '')
      const waNumber = cleanPhone.startsWith('0') ? '62' + cleanPhone.slice(1) : cleanPhone

      return {
        id: b.id,
        kode_tiket: b.kode_tiket,
        jumlah_peserta: b.jumlah_peserta,
        status: b.status,
        createdAt: b.createdAt,
        client: {
          id: b.client.id,
          nama: namaPemesan,
          no_telepon: noTeleponPemesan,
          wa_link: waNumber ? `https://wa.me/${waNumber}` : null,
        },
        transaksi: b.transaksi
          ? {
              id: b.transaksi.id,
              kode_transaksi: b.transaksi.kode_transaksi,
              total: b.transaksi.total.toString(),
              status_pembayaran: b.transaksi.status_pembayaran,
              metode_pembayaran: b.transaksi.metode_pembayaran,
              tanggal_bayar: b.transaksi.tanggal_bayar,
            }
          : null,
      }
    })
  }

  /**
   * Batalkan event dan refund 100% seluruh transaksi peserta yang sudah PAID.
   */
  async cancelEventAndRefund(params: {
    eventId: string
    alasan: string
    adminName: string
  }) {
    const { eventId, alasan, adminName } = params

    return this.prisma.$transaction(async (tx) => {
      const event = await tx.event.findUnique({ where: { id: eventId } })
      if (!event) {
        throw Object.assign(new Error('Event tidak ditemukan'), { statusCode: 404 })
      }
      if (event.status === 'CANCELLED') {
        throw Object.assign(new Error('Event ini sudah dibatalkan sebelumnya'), { statusCode: 409 })
      }
      if (event.status === 'COMPLETED') {
        throw Object.assign(new Error('Event yang sudah selesai tidak dapat dibatalkan'), { statusCode: 422 })
      }

      // 1. Update status event menjadi CANCELLED
      await tx.event.update({
        where: { id: eventId },
        data: { status: 'CANCELLED' },
      })

      // 2. Ambil semua booking yang belum CANCELLED
      const activeBookings = await tx.bookingEvent.findMany({
        where: {
          id_event: eventId,
          status: { not: 'CANCELLED' },
        },
        include: { transaksi: true },
      })

      let totalBookingDibatalkan = 0
      let totalTransaksiDirefund = 0
      let totalNominalRefund = 0

      for (const b of activeBookings) {
        totalBookingDibatalkan += 1

        if (b.transaksi) {
          if (b.transaksi.status_pembayaran === 'PAID') {
            const totalBayar = Number(b.transaksi.total)
            await tx.transaksi.update({
              where: { id: b.transaksi.id },
              data: {
                status_pembayaran: 'REFUNDED',
                refund_amount: totalBayar,
                refund_at: new Date(),
                refund_reason: `[Event Dibatalkan 100%] ${alasan}`,
                nominal_ditahan: 0,
                nominal_dikembalikan: totalBayar,
              },
            })
            totalTransaksiDirefund += 1
            totalNominalRefund += totalBayar
          } else if (b.transaksi.status_pembayaran === 'PENDING') {
            await tx.transaksi.update({
              where: { id: b.transaksi.id },
              data: { status_pembayaran: 'FAILED' },
            })
          }
        }
      }

      return {
        eventId,
        totalBookingDibatalkan,
        totalTransaksiDirefund,
        totalNominalRefund,
      }
    })
  }
}
