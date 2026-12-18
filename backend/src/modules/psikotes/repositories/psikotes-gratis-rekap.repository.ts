/** Sub-repository rekapan dan analitik pengerjaan psikotes gratis (anonim) dengan isolasi multi-tenant. */
import { type PrismaClient } from '@prisma/client'
import { getSemesterPurgeCutoffWib } from './retensi-psikotes.helper'
import type { RekapGratisQueryInput } from '../psikotes.schema'

export interface RekapGratisDistribusiItem {
  label: string
  total: number
  percentage: number
}

export interface RekapGratisPaketItem {
  id_paket: string
  judul: string
  total: number
  percentage: number
  top_kategori: string | null
  distribusi_hasil: RekapGratisDistribusiItem[]
}

export interface RekapGratisTrendItem {
  key: string
  label: string
  total: number
}

export interface RekapGratisTenantItem {
  id_biro: string | null
  nama: string
  total: number
  percentage: number
}

export interface RekapGratisResponse {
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
  trend: RekapGratisTrendItem[]
  per_paket: RekapGratisPaketItem[]
  per_tenant: RekapGratisTenantItem[]
  tenants_options: Array<{ id: string; nama: string }>
}

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000
const MONTH_NAMES_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

function toWibDateString(date: Date): string {
  const shifted = new Date(date.getTime() + WIB_OFFSET_MS)
  return shifted.toISOString().slice(0, 10)
}

function parseWibStartOfDay(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00.000+07:00`)
}

function parseWibEndOfDay(dateStr: string): Date {
  return new Date(`${dateStr}T23:59:59.999+07:00`)
}

function formatDayLabel(dateStr: string): string {
  const parts = dateStr.split('-')
  const monthIdx = parseInt(parts[1] || '1', 10) - 1
  const dayNum = parseInt(parts[2] || '1', 10)
  return `${dayNum} ${MONTH_NAMES_ID[monthIdx] || parts[1]}`
}

function formatMonthLabel(monthStr: string): string {
  const parts = monthStr.split('-')
  const monthIdx = parseInt(parts[1] || '1', 10) - 1
  return `${MONTH_NAMES_ID[monthIdx] || parts[1]} ${parts[0]}`
}

function isValidIsoDateString(dateStr?: string): dateStr is string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false
  const parsed = new Date(`${dateStr}T00:00:00.000+07:00`)
  return !Number.isNaN(parsed.getTime()) && toWibDateString(parsed) === dateStr
}

function resolveDateRange(startInput?: string, endInput?: string) {
  const nowWib = toWibDateString(new Date())
  const [nowYear, nowMonth] = nowWib.split('-')
  const defaultStart = `${nowYear}-${nowMonth}-01`
  const defaultEnd = nowWib

  let startStr = isValidIsoDateString(startInput) ? startInput : defaultStart
  let endStr = isValidIsoDateString(endInput) ? endInput : defaultEnd

  if (startStr > endStr) {
    const tmp = startStr
    startStr = endStr
    endStr = tmp
  }

  const startDate = parseWibStartOfDay(startStr)
  const endDate = parseWibEndOfDay(endStr)

  // Hitung periode pembanding dengan panjang hari yang sama tepat sebelum startStr
  const diffDays = Math.max(
    1,
    Math.round((parseWibStartOfDay(endStr).getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000)) + 1
  )
  const prevEndDate = new Date(startDate.getTime() - 1)
  const prevEndStr = toWibDateString(prevEndDate)
  const prevStartDate = new Date(parseWibStartOfDay(prevEndStr).getTime() - (diffDays - 1) * 24 * 60 * 60 * 1000)
  const prevStartStr = toWibDateString(prevStartDate)

  return {
    startStr,
    endStr,
    startDate,
    endDate,
    prevStartStr,
    prevEndStr,
    prevStartDate: parseWibStartOfDay(prevStartStr),
    prevEndDate: parseWibEndOfDay(prevEndStr),
    diffDays,
  }
}

function extractKategoriHasil(hasilTes: any): string {
  if (!hasilTes) return 'Selesai'
  const fromInterpretasi = hasilTes.interpretasi?.judul || hasilTes.interpretasi?.grade
  if (fromInterpretasi) return String(fromInterpretasi)

  const detail = hasilTes.detail_skor
  if (detail && typeof detail === 'object') {
    const candidate = detail.kategori || detail.tingkat || detail.level || detail.label
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim()
    }
  }
  return 'Selesai'
}

export class PsikotesGratisRekapRepository {
  constructor(private prisma: PrismaClient) {}

  async getRekapGratis(
    params: RekapGratisQueryInput & { isAdmin?: boolean }
  ): Promise<RekapGratisResponse> {
    const range = resolveDateRange(params.start_date, params.end_date)
    const cutoffDate = getSemesterPurgeCutoffWib()

    const effectiveStart = range.startDate < cutoffDate ? cutoffDate : range.startDate
    const effectivePrevStart = range.prevStartDate < cutoffDate ? cutoffDate : range.prevStartDate

    const tenantFilter =
      params.id_biro === 'PUSAT'
        ? { client: { id_biro: null } }
        : params.id_biro && params.id_biro !== 'ALL'
          ? { client: { id_biro: params.id_biro } }
          : {}

    const baseGratisWhere = {
      paket: { jenis_akses: 'GRATIS' as const },
      status_pengerjaan: 'SELESAI' as const,
      ...tenantFilter,
    }

    const [currentBookings, previousTotal, biroList, tenantBookings] = await Promise.all([
      range.endDate < cutoffDate
        ? Promise.resolve([])
        : this.prisma.bookingPsikotes.findMany({
            where: {
              ...baseGratisWhere,
              createdAt: {
                gte: effectiveStart,
                lte: range.endDate,
              },
            },
            select: {
              id: true,
              id_paket: true,
              createdAt: true,
              paket: {
                select: {
                  id: true,
                  judul: true,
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
              hasil_tes: {
                select: {
                  detail_skor: true,
                  interpretasi: {
                    select: {
                      judul: true,
                      grade: true,
                    },
                  },
                },
              },
            },
            orderBy: { createdAt: 'asc' },
          }),

      range.prevEndDate < cutoffDate
        ? Promise.resolve(0)
        : this.prisma.bookingPsikotes.count({
            where: {
              ...baseGratisWhere,
              createdAt: {
                gte: effectivePrevStart,
                lte: range.prevEndDate,
              },
            },
          }),

      params.isAdmin
        ? this.prisma.biro.findMany({
            select: { id: true, nama_biro: true },
            orderBy: { nama_biro: 'asc' },
          })
        : Promise.resolve([]),

      // Untuk Admin Utama: ambil breakdown seluruh tenant pada periode ini (tanpa filter id_biro tunggal agar perbandingan tetap terlihat)
      params.isAdmin && range.endDate >= cutoffDate
        ? this.prisma.bookingPsikotes.findMany({
            where: {
              paket: { jenis_akses: 'GRATIS' },
              status_pengerjaan: 'SELESAI',
              createdAt: {
                gte: effectiveStart,
                lte: range.endDate,
              },
            },
            select: {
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

    const totalPeserta = currentBookings.length
    const growthPercent =
      previousTotal > 0
        ? Math.round(((totalPeserta - previousTotal) / previousTotal) * 1000) / 10
        : totalPeserta > 0
          ? 100
          : 0

    // 1. Agregasi per Paket & Distribusi Hasil
    const paketMap = new Map<
      string,
      {
        id_paket: string
        judul: string
        total: number
        kategoriCount: Map<string, number>
      }
    >()

    for (const row of currentBookings) {
      const existing = paketMap.get(row.id_paket) || {
        id_paket: row.id_paket,
        judul: row.paket.judul,
        total: 0,
        kategoriCount: new Map<string, number>(),
      }
      existing.total += 1
      const kategori = extractKategoriHasil(row.hasil_tes)
      existing.kategoriCount.set(kategori, (existing.kategoriCount.get(kategori) || 0) + 1)
      paketMap.set(row.id_paket, existing)
    }

    const perPaket: RekapGratisPaketItem[] = Array.from(paketMap.values())
      .sort((a, b) => b.total - a.total)
      .map((item) => {
        const distribusi = Array.from(item.kategoriCount.entries())
          .sort((a, b) => b[1] - a[1])
          .map(([label, count]) => ({
            label,
            total: count,
            percentage: item.total > 0 ? Math.round((count / item.total) * 1000) / 10 : 0,
          }))

        return {
          id_paket: item.id_paket,
          judul: item.judul,
          total: item.total,
          percentage: totalPeserta > 0 ? Math.round((item.total / totalPeserta) * 1000) / 10 : 0,
          top_kategori: distribusi[0]?.label || null,
          distribusi_hasil: distribusi,
        }
      })

    const paketTerpopuler = perPaket[0]
      ? {
          id_paket: perPaket[0].id_paket,
          judul: perPaket[0].judul,
          total: perPaket[0].total,
        }
      : null

    // 2. Agregasi Tren Harian (<= 62 hari) atau Bulanan (> 62 hari)
    const useMonthly = range.diffDays > 62
    const trendCounts = new Map<string, number>()

    for (const row of currentBookings) {
      const dayKey = toWibDateString(row.createdAt)
      const key = useMonthly ? dayKey.slice(0, 7) : dayKey
      trendCounts.set(key, (trendCounts.get(key) || 0) + 1)
    }

    const trend: RekapGratisTrendItem[] = []
    if (useMonthly) {
      const startMonth = range.startStr.slice(0, 7)
      const endMonth = range.endStr.slice(0, 7)
      let [y, m] = startMonth.split('-').map(Number)
      const [endY, endM] = endMonth.split('-').map(Number)
      while (y < endY || (y === endY && m <= endM)) {
        const key = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}`
        trend.push({
          key,
          label: formatMonthLabel(key),
          total: trendCounts.get(key) || 0,
        })
        m += 1
        if (m > 12) {
          m = 1
          y += 1
        }
      }
    } else {
      let cursor = parseWibStartOfDay(range.startStr)
      const endCursor = parseWibStartOfDay(range.endStr)
      while (cursor.getTime() <= endCursor.getTime()) {
        const key = toWibDateString(cursor)
        trend.push({
          key,
          label: formatDayLabel(key),
          total: trendCounts.get(key) || 0,
        })
        cursor = new Date(cursor.getTime() + 24 * 60 * 60 * 1000)
      }
    }

    // 3. Breakdown per Tenant (khusus Admin Utama)
    const perTenantMap = new Map<string, { id_biro: string | null; nama: string; total: number }>()
    if (params.isAdmin) {
      perTenantMap.set('PUSAT', { id_biro: null, nama: 'Empathika (Pusat)', total: 0 })
      for (const biro of biroList) {
        perTenantMap.set(biro.id, { id_biro: biro.id, nama: biro.nama_biro, total: 0 })
      }

      for (const row of tenantBookings) {
        const biroId = row.client?.id_biro || null
        const mapKey = biroId || 'PUSAT'
        const existing = perTenantMap.get(mapKey) || {
          id_biro: biroId,
          nama: row.client?.biro?.nama_biro || 'Empathika (Pusat)',
          total: 0,
        }
        existing.total += 1
        perTenantMap.set(mapKey, existing)
      }
    }

    const totalAllTenants = Array.from(perTenantMap.values()).reduce((sum, t) => sum + t.total, 0)
    const perTenant: RekapGratisTenantItem[] = Array.from(perTenantMap.values())
      .sort((a, b) => b.total - a.total)
      .map((t) => ({
        id_biro: t.id_biro,
        nama: t.nama,
        total: t.total,
        percentage: totalAllTenants > 0 ? Math.round((t.total / totalAllTenants) * 1000) / 10 : 0,
      }))

    return {
      period: {
        start_date: range.startStr,
        end_date: range.endStr,
        previous_start_date: range.prevStartStr,
        previous_end_date: range.prevEndStr,
      },
      summary: {
        total_peserta: totalPeserta,
        previous_total: previousTotal,
        growth_percent: growthPercent,
        paket_terpopuler: paketTerpopuler,
      },
      trend,
      per_paket: perPaket,
      per_tenant: perTenant,
      tenants_options: biroList.map((b) => ({ id: b.id, nama: b.nama_biro })),
    }
  }
}
