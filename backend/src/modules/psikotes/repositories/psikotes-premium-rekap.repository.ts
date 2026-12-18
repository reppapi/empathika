/** Sub-repository rekapan dan analitik pengerjaan psikotes berbayar (premium) dengan isolasi multi-tenant. */
import { type PrismaClient } from '@prisma/client'
import { getSemesterPurgeCutoffWib } from './retensi-psikotes.helper'
import { resolveRekapDateRange, buildTrendBuckets } from './rekap-date.helper'
import type { RekapGratisQueryInput } from '../psikotes.schema'

export interface RekapPremiumPaketItem {
  id_paket: string
  judul: string
  total: number
  percentage: number
  belum_mulai: number
  direview: number
  selesai: number
  pemasukan: number
}

export interface RekapPremiumTenantItem {
  id_biro: string | null
  nama: string
  total: number
  percentage: number
  pemasukan: number
}

export interface RekapPremiumResponse {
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
  trend: Array<{ key: string; label: string; total: number }>
  per_paket: RekapPremiumPaketItem[]
  per_tenant: RekapPremiumTenantItem[]
  tenants_options: Array<{ id: string; nama: string }>
}

function buildTenantFilter(idBiro?: string) {
  if (idBiro === 'PUSAT') {
    return [
      {
        client: { id_biro: null },
        OR: [{ transaksi: null }, { transaksi: { id_biro_tenant: null } }],
      },
    ]
  }
  if (idBiro && idBiro !== 'ALL') {
    return [
      {
        OR: [
          { client: { id_biro: idBiro } },
          { transaksi: { id_biro_tenant: idBiro } },
        ],
      },
    ]
  }
  return []
}

export class PsikotesPremiumRekapRepository {
  constructor(private prisma: PrismaClient) {}

  async getRekapPremium(
    params: RekapGratisQueryInput & { isAdmin?: boolean }
  ): Promise<RekapPremiumResponse> {
    const range = resolveRekapDateRange(params.start_date, params.end_date)
    const cutoffDate = getSemesterPurgeCutoffWib()
    const effectiveStart = range.startDate < cutoffDate ? cutoffDate : range.startDate

    const basePremiumWhere = {
      paket: { jenis_akses: 'BERBAYAR' as const },
      client: { nama: { not: 'Tamu Anonim' } },
      OR: [{ id_transaksi: { not: null } }, { hasil_tes: { isNot: null } }],
    }

    const tenantFilters = buildTenantFilter(params.id_biro)

    const [currentBookings, biroList, tenantBookings] = await Promise.all([
      range.endDate < cutoffDate
        ? Promise.resolve([])
        : this.prisma.bookingPsikotes.findMany({
            where: {
              ...basePremiumWhere,
              AND: [
                ...tenantFilters,
                {
                  createdAt: {
                    gte: effectiveStart,
                    lte: range.endDate,
                  },
                },
              ],
            },
            select: {
              id: true,
              id_paket: true,
              status_pengerjaan: true,
              createdAt: true,
              paket: {
                select: {
                  id: true,
                  judul: true,
                },
              },
              transaksi: {
                select: {
                  total: true,
                  status_pembayaran: true,
                  id_biro_tenant: true,
                },
              },
              client: {
                select: {
                  id_biro: true,
                  biro: {
                    select: {
                      id: true,
                      nama_biro: true,
                    },
                  },
                },
              },
            },
            orderBy: { createdAt: 'asc' },
          }),

      params.isAdmin
        ? this.prisma.biro.findMany({
            select: { id: true, nama_biro: true },
            orderBy: { nama_biro: 'asc' },
          })
        : Promise.resolve([]),

      params.isAdmin && range.endDate >= cutoffDate
        ? this.prisma.bookingPsikotes.findMany({
            where: {
              ...basePremiumWhere,
              createdAt: {
                gte: effectiveStart,
                lte: range.endDate,
              },
            },
            select: {
              transaksi: {
                select: {
                  total: true,
                  status_pembayaran: true,
                  id_biro_tenant: true,
                },
              },
              client: {
                select: {
                  id_biro: true,
                  biro: {
                    select: {
                      id: true,
                      nama_biro: true,
                    },
                  },
                },
              },
            },
          })
        : Promise.resolve([]),
    ])

    let totalPemasukan = 0
    let totalBelumMulai = 0
    let totalDireview = 0
    let totalSelesai = 0

    const paketMap = new Map<
      string,
      {
        id_paket: string
        judul: string
        total: number
        belum_mulai: number
        direview: number
        selesai: number
        pemasukan: number
      }
    >()

    for (const row of currentBookings) {
      const paidAmount =
        row.transaksi?.status_pembayaran === 'PAID' ? Number(row.transaksi.total || 0) : 0
      totalPemasukan += paidAmount

      if (row.status_pengerjaan === 'SELESAI') totalSelesai += 1
      else if (row.status_pengerjaan === 'SEDANG_DIREVIEW') totalDireview += 1
      else totalBelumMulai += 1

      const existing = paketMap.get(row.id_paket) || {
        id_paket: row.id_paket,
        judul: row.paket.judul,
        total: 0,
        belum_mulai: 0,
        direview: 0,
        selesai: 0,
        pemasukan: 0,
      }
      existing.total += 1
      existing.pemasukan += paidAmount
      if (row.status_pengerjaan === 'SELESAI') existing.selesai += 1
      else if (row.status_pengerjaan === 'SEDANG_DIREVIEW') existing.direview += 1
      else existing.belum_mulai += 1

      paketMap.set(row.id_paket, existing)
    }

    const totalPeserta = currentBookings.length

    const perPaket: RekapPremiumPaketItem[] = Array.from(paketMap.values())
      .sort((a, b) => b.total - a.total)
      .map((item) => ({
        ...item,
        percentage: totalPeserta > 0 ? Math.round((item.total / totalPeserta) * 1000) / 10 : 0,
      }))

    const paketTerpopuler = perPaket[0]
      ? {
          id_paket: perPaket[0].id_paket,
          judul: perPaket[0].judul,
          total: perPaket[0].total,
        }
      : null

    const trend = buildTrendBuckets(
      currentBookings.map((r) => r.createdAt),
      range
    )

    // Breakdown per Tenant (khusus Admin Utama)
    const perTenantMap = new Map<
      string,
      { id_biro: string | null; nama: string; total: number; pemasukan: number }
    >()

    if (params.isAdmin) {
      perTenantMap.set('PUSAT', { id_biro: null, nama: 'Empathika (Pusat)', total: 0, pemasukan: 0 })
      for (const biro of biroList) {
        perTenantMap.set(biro.id, { id_biro: biro.id, nama: biro.nama_biro, total: 0, pemasukan: 0 })
      }

      for (const row of tenantBookings) {
        const biroId = row.transaksi?.id_biro_tenant || row.client?.id_biro || null
        const mapKey = biroId || 'PUSAT'
        const paidAmount =
          row.transaksi?.status_pembayaran === 'PAID' ? Number(row.transaksi.total || 0) : 0
        const existing = perTenantMap.get(mapKey) || {
          id_biro: biroId,
          nama: row.client?.biro?.nama_biro || 'Empathika (Pusat)',
          total: 0,
          pemasukan: 0,
        }
        existing.total += 1
        existing.pemasukan += paidAmount
        perTenantMap.set(mapKey, existing)
      }
    }

    const totalAllTenants = Array.from(perTenantMap.values()).reduce((sum, t) => sum + t.total, 0)
    const perTenant: RekapPremiumTenantItem[] = Array.from(perTenantMap.values())
      .sort((a, b) => b.total - a.total)
      .map((t) => ({
        id_biro: t.id_biro,
        nama: t.nama,
        total: t.total,
        pemasukan: t.pemasukan,
        percentage: totalAllTenants > 0 ? Math.round((t.total / totalAllTenants) * 1000) / 10 : 0,
      }))

    return {
      period: {
        start_date: range.startStr,
        end_date: range.endStr,
      },
      summary: {
        total_peserta: totalPeserta,
        total_pemasukan: totalPemasukan,
        total_belum_mulai: totalBelumMulai,
        total_direview: totalDireview,
        total_selesai: totalSelesai,
        paket_terpopuler: paketTerpopuler,
      },
      trend,
      per_paket: perPaket,
      per_tenant: perTenant,
      tenants_options: biroList.map((b) => ({ id: b.id, nama: b.nama_biro })),
    }
  }
}
