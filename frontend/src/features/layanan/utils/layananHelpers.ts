export function mapCategoryToId(cat?: string): string {
  const c = (cat || "").toUpperCase()
  if (c === "KONSULTASI") return "01"
  if (c === "PSIKOTES") return "02"
  if (c === "WORKSHOP") return "03"
  if (c === "SEMINAR") return "04"
  if (c === "ASESMEN") return "05"
  return cat || "01"
}

export function parseRupiahNumber(val: unknown): number {
  if (typeof val === "number") return isNaN(val) ? 0 : val
  if (!val) return 0
  const str = String(val).trim()
  const withoutDecimals = str.replace(/[,.]00$/, "")
  const cleaned = withoutDecimals.replace(/[^0-9]/g, "")
  return parseInt(cleaned || "0", 10)
}

export function formatRupiahDisplay(val: unknown): string {
  const num = parseRupiahNumber(val)
  return `Rp ${num.toLocaleString("id-ID")},00`
}

export function formatRupiahStandard(val: unknown, fallbackStr: string = "Rp 0"): string {
  if (val === undefined || val === null || val === "") return fallbackStr
  const num = parseRupiahNumber(val)
  return `Rp\u00A0${num.toLocaleString("id-ID")}`
}

export function formatDateIndo(dateStr?: string): string {
  if (!dateStr) return "-"
  try {
    const d = new Date(dateStr)
    if (isNaN(d.getTime())) return "-"
    return d.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  } catch {
    return dateStr
  }
}

export function formatInputNumber(val: unknown): string {
  if (val === "" || val === null || val === undefined) return ""
  const num = parseRupiahNumber(val)
  return num.toLocaleString("id-ID")
}

export function cleanInputRaw(val: string | number | undefined | null): string {
  if (val === "" || val === undefined || val === null) return ""
  const withoutDecimals = String(val).replace(/[,.]00$/, "")
  const cleaned = withoutDecimals.replace(/[^0-9]/g, "")
  if (!cleaned) return ""
  const num = parseInt(cleaned, 10)
  return isNaN(num) ? "" : String(num)
}
