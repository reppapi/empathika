/** Helper tanggal WIB dan rentang periode bersama untuk rekapan psikotes gratis & premium. */

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000
const MONTH_NAMES_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

export function toWibDateString(date: Date): string {
  const shifted = new Date(date.getTime() + WIB_OFFSET_MS)
  return shifted.toISOString().slice(0, 10)
}

export function parseWibStartOfDay(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00.000+07:00`)
}

export function parseWibEndOfDay(dateStr: string): Date {
  return new Date(`${dateStr}T23:59:59.999+07:00`)
}

export function formatDayLabel(dateStr: string): string {
  const parts = dateStr.split('-')
  const monthIdx = parseInt(parts[1] || '1', 10) - 1
  const dayNum = parseInt(parts[2] || '1', 10)
  return `${dayNum} ${MONTH_NAMES_ID[monthIdx] || parts[1]}`
}

export function formatMonthLabel(monthStr: string): string {
  const parts = monthStr.split('-')
  const monthIdx = parseInt(parts[1] || '1', 10) - 1
  return `${MONTH_NAMES_ID[monthIdx] || parts[1]} ${parts[0]}`
}

export function isValidIsoDateString(dateStr?: string): dateStr is string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false
  const parsed = new Date(`${dateStr}T00:00:00.000+07:00`)
  return !Number.isNaN(parsed.getTime()) && toWibDateString(parsed) === dateStr
}

export function resolveRekapDateRange(startInput?: string, endInput?: string) {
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

export function buildTrendBuckets(
  dates: Date[],
  range: { startStr: string; endStr: string; diffDays: number }
): Array<{ key: string; label: string; total: number }> {
  const useMonthly = range.diffDays > 62
  const trendCounts = new Map<string, number>()

  for (const d of dates) {
    const dayKey = toWibDateString(d)
    const key = useMonthly ? dayKey.slice(0, 7) : dayKey
    trendCounts.set(key, (trendCounts.get(key) || 0) + 1)
  }

  const trend: Array<{ key: string; label: string; total: number }> = []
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

  return trend
}

