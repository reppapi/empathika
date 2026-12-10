/** Utilitas penjaga riwayat navigasi psikotes agar gestur back-swipe dari hasil tes selalu kembali ke halaman detail tes. */

const DETAIL_ORIGIN_KEY = "empathika_psikotes_detail_origin";

interface AppRouterLike {
  push: (href: any) => void;
  replace: (href: any) => void;
}

/** Tandai bahwa pengguna masuk ke sesi tes langsung dari halaman detail tes ini. */
export function markPsikotesDetailOrigin(testId: string): void {
  try {
    sessionStorage.setItem(DETAIL_ORIGIN_KEY, testId);
  } catch {}
}

/** Hapus penanda asal halaman detail tes (misal saat masuk alur checkout/pembayaran). */
export function clearPsikotesDetailOrigin(): void {
  try {
    sessionStorage.removeItem(DETAIL_ORIGIN_KEY);
  } catch {}
}

/** Periksa apakah entri riwayat tepat di bawah halaman mulai/hasil saat ini adalah detail tes yang sama. */
export function hasPsikotesDetailOrigin(testId: string): boolean {
  try {
    return sessionStorage.getItem(DETAIL_ORIGIN_KEY) === testId;
  } catch {
    return false;
  }
}

/**
 * Arahkan dari halaman pengerjaan tes ke halaman hasil dengan `router.replace`
 * agar entri `/mulai` digantikan oleh `/hasil` dan riwayat back-swipe tetap bersih:
 * Home/Layanan -> Detail -> Hasil.
 */
export function navigateToPsikotesHasil(
  router: AppRouterLike,
  _testId: string,
  hasilUrl: string
): void {
  router.replace(hasilUrl as any);
}

