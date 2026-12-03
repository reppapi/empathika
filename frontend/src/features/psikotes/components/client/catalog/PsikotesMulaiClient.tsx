/** Halaman pengerjaan tes psikotes (soal berurutan, pengisian identitas, proteksi reload, dan submit jawaban). */
"use client"

import { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTenantContext } from "@/context/TenantContext";
import { usePsikotesTest } from "@/features/psikotes/hooks/usePsikotesTest";
import { psikotesService, type PaketPsikotesApiResponse } from "@/services/psikotes.service";
import { useAuthStore } from "@/store/authStore";
import {
  Loader2,
  AlertCircle,
  WifiOff,
  RefreshCw,
} from "lucide-react";
import PsikotesFormIdentitas, { type IdentityData } from "./PsikotesFormIdentitas";
import { navigateToPsikotesHasil } from "@/features/psikotes/utils/navigationHistory";
import {
  isCATS as checkCATS,
  isCDI as checkCDI,
  isCHOCI as checkCHOCI,
  isDASS as checkDASS,
  isGAD as checkGAD,
  isIGDS as checkIGDS,
  isPHQ as checkPHQ,
  isMCMI as checkMCMI,
  isPackagePaid,
} from "@/features/psikotes/utils/instrumentDetector";

/**
 * Format teks opsi jawaban untuk web pengguna.
 * Untuk MCMI-IV, menyederhanakan teks yang panjang/bergaris miring menjadi "Sesuai" dan "Tidak Sesuai".
 */
function cleanOptionText(text: string, isMcmiTest?: boolean): string {
  if (!text) return text;
  const lower = text.toLowerCase().trim();
  if (
    lower === "sesuai / benar (true)" ||
    lower === "(+) sesuai / benar (true)" ||
    lower === "sesuai (true)" ||
    lower === "benar (true)" ||
    lower === "benar" ||
    (isMcmiTest && (lower.includes("sesuai") && !lower.includes("tidak")))
  ) {
    return "Sesuai";
  }
  if (
    lower === "tidak sesuai / salah (false)" ||
    lower === "(-) tidak sesuai / salah (false)" ||
    lower === "tidak sesuai (false)" ||
    lower === "salah (false)" ||
    lower === "salah" ||
    (isMcmiTest && (lower.includes("tidak sesuai") || lower.includes("salah")))
  ) {
    return "Tidak Sesuai";
  }
  return text;
}

// Helper pengecekan kelengkapan data identitas peserta berbayar
const isIdentityFullyCompleted = (data: IdentityData) => {
  const numUmur = parseInt(data.umur || "", 10);
  const isUnderAge = !isNaN(numUmur) && numUmur > 0 && numUmur < 18;

  if (isUnderAge) {
    return Boolean(
      data.nama?.trim() &&
      data.tempatLahir?.trim() &&
      data.tanggalLahir?.trim() &&
      data.umur?.trim() &&
      data.jenisKelamin?.trim() &&
      data.namaOrangTua?.trim() &&
      data.noTeleponOrangTua?.trim() &&
      data.pendidikan?.trim()
    );
  }

  return Boolean(
    data.nama?.trim() &&
    data.noTelepon?.trim() &&
    data.tempatLahir?.trim() &&
    data.tanggalLahir?.trim() &&
    data.status?.trim() &&
    data.umur?.trim() &&
    data.jenisKelamin?.trim() &&
    data.pekerjaan?.trim() &&
    data.pendidikan?.trim()
  );
};

export default function PsikotesMulaiClient({ params }: { params: { testId: string } }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { biroProfile } = useTenantContext();
  const [dbData, setDbData] = useState<PaketPsikotesApiResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [localError, setLocalError] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // State Identitas Peserta Khusus Paket Berbayar (DASS-42 / Berbayar)
  const [identityData, setIdentityData] = useState<IdentityData>({
    nama: "",
    noTelepon: "",
    tempatLahir: "",
    tanggalLahir: "",
    status: "",
    umur: "",
    jenisKelamin: "",
    pekerjaan: "",
    pendidikan: "",
    namaOrangTua: "",
    noTeleponOrangTua: "",
    persetujuanWali: false,
  });
  const [isIdentityCompleted, setIsIdentityCompleted] = useState(false);
  // State Pertanyaan Tambahan (Functional Impairment) khusus GAD-7 & PHQ-9 (Wajib dideklarasikan di top-level hooks)
  const [isAtFunctionalStep, setIsAtFunctionalStep] = useState(false);
  const [functionalAnswer, setFunctionalAnswer] = useState<number | null>(null);
  // State Khusus Instrumen CATS (Child and Adolescent Trauma Screen)
  const [catsPeristiwaLainnya, setCatsPeristiwaLainnya] = useState<string>("");
  const [catsPeristiwaPalingMengganggu, setCatsPeristiwaPalingMengganggu] = useState<string>("");
  const [catsShowDistressPrompt, setCatsShowDistressPrompt] = useState<boolean>(false);
  const [catsShowZeroPTEComplete, setCatsShowZeroPTEComplete] = useState<boolean>(false);
  // State Khusus Instrumen CHOCI-R (Isian Kualitatif Kebiasaan & Pikiran)
  const [chociIsian, setChociIsian] = useState<Record<number, string>>({});
  // State Khusus Multi-Informant CHOCI-R (Hub, Anak & Orang Tua)
  const [chociAnakSubmitted, setChociAnakSubmitted] = useState<boolean>(false);
  const [chociOrtuSubmitted, setChociOrtuSubmitted] = useState<boolean>(false);
  const [activeDualSection, setActiveDualSection] = useState<"hub" | "anak" | "ortu">("hub");
  const [sectionSubmitToast, setSectionSubmitToast] = useState<string | null>(null);
  const advanceTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const submitLockRef = useRef(false);

  useEffect(() => {
    return () => {
      if (advanceTimeoutRef.current) {
        clearTimeout(advanceTimeoutRef.current);
      }
    };
  }, []);

  const fetchPackage = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const rawBooking = searchParams.get("bookingId") || searchParams.get("orderId") || "";
      const savedToken =
        searchParams.get("token") ||
        (rawBooking && typeof window !== "undefined"
          ? localStorage.getItem(`empathika_psikotes_token_${rawBooking}`) || ""
          : "");
      const res = await psikotesService.getById(
        params.testId,
        rawBooking && savedToken ? { bookingId: rawBooking, token: savedToken } : undefined
      );
      if (res && res.success && res.data) {
        setDbData(res.data);
      } else {
        setErrorMessage("Paket psikotes tidak ditemukan di database.");
      }
    } catch (err: any) {
      console.error("Gagal mengambil instrumen psikotes:", err);
      setErrorMessage("Tidak dapat terhubung ke server backend. Silakan periksa koneksi atau coba lagi.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPackage();
  }, [params.testId]);

  // Cegah pengerjaan ulang jika tiket sudah selesai atau sudah diterbitkan hasilnya
  useEffect(() => {
    const rawBooking = searchParams.get("bookingId") || searchParams.get("orderId");
    if (!rawBooking) return;

    const savedToken =
      searchParams.get("token") ||
      (typeof window !== "undefined"
        ? localStorage.getItem(`empathika_psikotes_token_${rawBooking}`)
        : null);

    // 1. Cek dari localStorage jika baru saja menyelesaikan tes di browser ini
    try {
      const completedId = localStorage.getItem(`empathika_psikotes_done_${rawBooking}`);
      if (completedId) {
        const isPaidTest = Boolean(
          params.testId === "2fe42061-fbb8-47b3-8c4f-b991e4d04fe2" ||
          params.testId === "e0e97a5d-4bea-466e-aa8c-2cff1345b2fa" ||
          checkDASS(null, params.testId) ||
          checkMCMI(null, params.testId) ||
          checkCHOCI(null, params.testId) ||
          params.testId.toLowerCase().includes("dass") ||
          params.testId.toLowerCase().includes("depresi-kecemasan-dan-stres") ||
          params.testId.toLowerCase().includes("mcmi") ||
          params.testId.toLowerCase().includes("pola-klinis") ||
          params.testId.toLowerCase().includes("choci") ||
          params.testId.toLowerCase().includes("ocd") ||
          Boolean(rawBooking)
        );
        const paketParam = isPaidTest ? "paket=berbayar" : "paket=gratis";
        const tokenParam = savedToken ? `&token=${encodeURIComponent(savedToken)}` : "";
        navigateToPsikotesHasil(
          router,
          params.testId,
          `/psikotes/${params.testId}/hasil?${paketParam}&bookingId=${encodeURIComponent(completedId)}${tokenParam}`
        );
        return;
      }
    } catch {}

    // 2. Cek langsung ke database server: jika status pengerjaan sudah SELESAI / MENUNGGU_REVIEW, langsung alihkan ke halaman hasil
    psikotesService
      .getHasilByBooking(rawBooking, savedToken)
      .then((res) => {
        if (res?.success && res?.data) {
          const status = res.data.status_pengerjaan;
          const hasHasil = Boolean(res.data.hasil || (res.data as any).hasil_tes);
          if (status === "SELESAI" || status === "MENUNGGU_REVIEW" || hasHasil) {
            const isPaidTest = Boolean(
              params.testId === "2fe42061-fbb8-47b3-8c4f-b991e4d04fe2" ||
              params.testId === "e0e97a5d-4bea-466e-aa8c-2cff1345b2fa" ||
              checkDASS(null, params.testId) ||
              checkMCMI(null, params.testId) ||
              checkCHOCI(null, params.testId) ||
              params.testId.toLowerCase().includes("dass") ||
              params.testId.toLowerCase().includes("depresi-kecemasan-dan-stres") ||
              params.testId.toLowerCase().includes("mcmi") ||
              params.testId.toLowerCase().includes("pola-klinis") ||
              params.testId.toLowerCase().includes("choci") ||
              params.testId.toLowerCase().includes("ocd") ||
              Boolean(rawBooking)
            );
            const paketParam = isPaidTest ? "paket=berbayar" : "paket=gratis";
            const canonicalId = res.data.id_booking || rawBooking;
            const tokenParam = savedToken ? `&token=${encodeURIComponent(savedToken)}` : "";
            navigateToPsikotesHasil(
              router,
              params.testId,
              `/psikotes/${params.testId}/hasil?${paketParam}&bookingId=${encodeURIComponent(canonicalId)}${tokenParam}`
            );
          }
        }
      })
      .catch(() => {
        // Tiket baru yang belum dikerjakan akan lanjut ke form identitas / soal
      });
  }, [params.testId, searchParams, router]);

  const questions = (dbData?.soal_psikotes && dbData.soal_psikotes.length > 0)
    ? dbData.soal_psikotes.map((s) => {
        const sortedPilihan = [...(s.pilihan_jawaban || [])].sort((a, b) => {
          const numA = Number(a.label);
          const numB = Number(b.label);
          if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
          return (Number(a.bobot) || 0) - (Number(b.bobot) || 0);
        });
        return {
          id: s.id,
          urutan: s.urutan,
          text: s.pertanyaan,
          options: sortedPilihan.map((p) => p.teks_jawaban),
          weights: sortedPilihan.map((p) => Number(p.bobot) || 0),
          pilihanList: sortedPilihan,
        };
      })
    : [];

  const totalQuestions = questions.length;

  // Verifikasi keabsahan butir soal dari database:
  // Data Kritis: TIDAK BOLEH ADA FALLBACK SOAL ATAU OPSI RUSAK.
  const hasInvalidOptions = dbData?.soal_psikotes?.some(
    (s) => !s.pertanyaan || !s.pilihan_jawaban || s.pilihan_jawaban.length < 2
  );

  const calculateScore = (ans: Record<number, number>) => {
    return Object.entries(ans).reduce((sum, [qIdx, optIdx]) => {
      const q = questions[Number(qIdx)];
      return sum + Number(q?.weights[optIdx] ?? 0);
    }, 0);
  };

  const {
    currentIndex,
    setCurrentIndex,
    answers,
    setAnswers,
    showError,
    handleOptionSelect,
    handleNext,
    handlePrev,
    goToNext,
  } = usePsikotesTest(totalQuestions, params.testId, calculateScore);

  const isIGDS = checkIGDS(dbData, params.testId);
  const isDASS = checkDASS(dbData, params.testId);
  const isPHQ = checkPHQ(dbData, params.testId);
  const isGAD = checkGAD(dbData, params.testId);
  const isCDI = checkCDI(dbData, params.testId);
  const isCATS = checkCATS(dbData, params.testId);
  const isCHOCI = checkCHOCI(dbData, params.testId);
  const isMCMI = checkMCMI(dbData, params.testId);

  const isPaidInstrument = Boolean(
    isDASS ||
    isMCMI ||
    isCHOCI ||
    (dbData ? isPackagePaid(dbData) : false) ||
    params.testId === "2fe42061-fbb8-47b3-8c4f-b991e4d04fe2" ||
    params.testId === "e0e97a5d-4bea-466e-aa8c-2cff1345b2fa"
  );

  const isPaidFlow = isPaidInstrument && Boolean(
    searchParams.get("paket") !== "gratis" &&
    (
      (dbData ? isPackagePaid(dbData) : true) ||
      searchParams.get("paket") === "berbayar" ||
      searchParams.get("plan") === "berbayar" ||
      Boolean(searchParams.get("bookingId")) ||
      Boolean(searchParams.get("orderId"))
    )
  );

  // 0. Prefill Data Diri Peserta dari localStorage
  useEffect(() => {
    try {
      let savedNama = "";
      let savedPhone = "";
      let savedTempatLahir = "";
      let savedTanggalLahir = "";
      let savedStatus = "";
      let savedUmur = "";
      let savedGender = "";
      let savedPekerjaan = "";
      let savedPendidikan = "";
      let savedNamaOrangTua = "";
      let savedNoTeleponOrangTua = "";
      let savedPersetujuanWali = false;

      const raw = localStorage.getItem("empathika_peserta_psikotes");
      if (raw) {
        const parsed = JSON.parse(raw);
        // HANYA ambil nama jika ini data peserta yang sudah mengisi form identitas lengkap sebelumnya
        // JANGAN gunakan nama pembeli dari transaksi/checkout
        if (parsed.tempatLahir && parsed.tanggalLahir && parsed.nama) {
          savedNama = parsed.nama;
          savedPhone = parsed.noTelepon || parsed.no_telepon || parsed.whatsapp || "";
          savedTempatLahir = parsed.tempatLahir;
          savedTanggalLahir = parsed.tanggalLahir;
          savedStatus = parsed.status || "";
          savedUmur = parsed.umur ? String(parsed.umur) : "";
          savedGender = parsed.jenisKelamin || "";
          savedPekerjaan = parsed.pekerjaan || "";
          savedPendidikan = parsed.pendidikan || "";
          savedNamaOrangTua = parsed.namaOrangTua || parsed.nama_orang_tua || "";
          savedNoTeleponOrangTua = parsed.noTeleponOrangTua || parsed.no_telepon_orang_tua || "";
          savedPersetujuanWali = parsed.persetujuanWali ?? false;
        }
      }

      const mergedData: IdentityData = {
        nama: savedNama || "",
        noTelepon: savedPhone || "",
        tempatLahir: savedTempatLahir || "",
        tanggalLahir: savedTanggalLahir || "",
        status: savedStatus || "",
        umur: savedUmur || "",
        jenisKelamin: savedGender || "",
        pekerjaan: savedPekerjaan || "",
        pendidikan: savedPendidikan || "",
        namaOrangTua: savedNamaOrangTua || "",
        noTeleponOrangTua: savedNoTeleponOrangTua || "",
        persetujuanWali: Boolean(savedPersetujuanWali),
      };

      setIdentityData(mergedData);

      // Cek apakah data identitas sudah benar-benar lengkap terisi
      const isComplete = isIdentityFullyCompleted(mergedData);
      const rawSession = sessionStorage.getItem(`empathika_psikotes_progress_${params.testId}`);
      if (rawSession && isComplete) {
        const parsedSession = JSON.parse(rawSession);
        if (parsedSession?.identityCompleted) {
          setIsIdentityCompleted(true);
        } else {
          setIsIdentityCompleted(false);
        }
      } else {
        // Jika data identitas belum lengkap, WAJIB tampilkan formulir identitas
        setIsIdentityCompleted(false);
      }
    } catch {}
  }, [params.testId, searchParams]);

  // 1. Session Recovery: Pulihkan progres jika halaman tidak sengaja ter-refresh
  useEffect(() => {
    if (questions.length === 0) return;
    try {
      const raw = sessionStorage.getItem(`empathika_psikotes_progress_${params.testId}`);
      if (raw) {
        const saved = JSON.parse(raw);
        const currentOrderId = searchParams.get("orderId");
        // Jika terdapat orderId di URL namun berbeda dari orderId sesi sebelumnya, bersihkan sesi lama
        if (currentOrderId && saved.orderId && saved.orderId !== currentOrderId) {
          sessionStorage.removeItem(`empathika_psikotes_progress_${params.testId}`);
          setIsIdentityCompleted(false);
          return;
        }

        // Pada paket berbayar, jika data identitas belum lengkap, jangan pulihkan progres jawaban
        const isCompleted = isIdentityFullyCompleted(identityData);
        if (isPaidFlow && !isCompleted) {
          setIsIdentityCompleted(false);
          return;
        }

        if (saved && typeof saved.answers === "object" && Object.keys(saved.answers).length > 0) {
          setAnswers(saved.answers);
          if (typeof saved.currentIndex === "number" && saved.currentIndex < questions.length) {
            let idx = saved.currentIndex;
            if (isCHOCI) {
              if (idx === 11 || idx === 12) idx = 10;
              if (idx === 30 || idx === 31) idx = 29;
              if (idx === 49 || idx === 50) idx = 48;
              if (idx === 68 || idx === 69) idx = 67;
            }
            setCurrentIndex(idx);
          }
          if (typeof saved.functionalAnswer === "number") {
            setFunctionalAnswer(saved.functionalAnswer);
          }
          if (typeof saved.isAtFunctionalStep === "boolean") {
            setIsAtFunctionalStep(saved.isAtFunctionalStep);
          }
          if (typeof saved.catsPeristiwaLainnya === "string") {
            setCatsPeristiwaLainnya(saved.catsPeristiwaLainnya);
          }
          if (typeof saved.catsPeristiwaPalingMengganggu === "string") {
            setCatsPeristiwaPalingMengganggu(saved.catsPeristiwaPalingMengganggu);
          }
          if (typeof saved.catsShowDistressPrompt === "boolean") {
            setCatsShowDistressPrompt(saved.catsShowDistressPrompt);
          }
          if (saved.chociIsian && typeof saved.chociIsian === "object") {
            setChociIsian(saved.chociIsian);
          }
          if (typeof saved.chociAnakSubmitted === "boolean") {
            setChociAnakSubmitted(saved.chociAnakSubmitted);
          }
          if (typeof saved.chociOrtuSubmitted === "boolean") {
            setChociOrtuSubmitted(saved.chociOrtuSubmitted);
          }
          if (
            saved.activeDualSection === "hub" ||
            saved.activeDualSection === "anak" ||
            saved.activeDualSection === "ortu"
          ) {
            setActiveDualSection(saved.activeDualSection);
          }
          if (typeof saved.identityCompleted === "boolean" && isCompleted) {
            setIsIdentityCompleted(saved.identityCompleted);
          }
        }
      }
    } catch {}
  }, [params.testId, questions.length, setAnswers, setCurrentIndex, searchParams, isPaidFlow, identityData]);

  // 2. Simpan progres sementara ke sessionStorage
  useEffect(() => {
    if (questions.length === 0) return;
    if (Object.keys(answers).length === 0 && !isAtFunctionalStep && !isIdentityCompleted) return;
    try {
      sessionStorage.setItem(
        `empathika_psikotes_progress_${params.testId}`,
        JSON.stringify({
          orderId: searchParams.get("orderId") || null,
          answers,
          currentIndex,
          functionalAnswer,
          isAtFunctionalStep,
          catsPeristiwaLainnya,
          catsPeristiwaPalingMengganggu,
          catsShowDistressPrompt,
          chociIsian,
          chociAnakSubmitted,
          chociOrtuSubmitted,
          activeDualSection,
          identityCompleted: isIdentityCompleted,
        })
      );
    } catch {}
  }, [
    answers,
    currentIndex,
    functionalAnswer,
    isAtFunctionalStep,
    isIdentityCompleted,
    catsPeristiwaLainnya,
    catsPeristiwaPalingMengganggu,
    catsShowDistressPrompt,
    chociIsian,
    chociAnakSubmitted,
    chociOrtuSubmitted,
    activeDualSection,
    params.testId,
    questions.length,
    searchParams,
  ]);

  const currentQuestion = questions[currentIndex] || questions[0] || {
    id: "",
    urutan: currentIndex + 1,
    text: "",
    options: [] as string[],
    weights: [] as number[],
    pilihanList: [],
  };
  const currentUrutan = currentQuestion.urutan ?? (currentIndex + 1);
  const isCHOCIDual = Boolean(isCHOCI && totalQuestions >= 76);
  const isCHOCIParentSection = Boolean(isCHOCIDual && currentIndex >= 38);
  const isCHOCIKebiasaanStep = Boolean(isCHOCI && (currentIndex === 10 || (isCHOCIDual && currentIndex === 48)));
  const isCHOCIPikiranStep = Boolean(isCHOCI && (currentIndex === 29 || (isCHOCIDual && currentIndex === 67)));

  // Deteksi apakah ada gejala kompulsi anak (butir 1–10, index 0–9) pada CHOCI
  const chociHasCompulsionSymptoms = useMemo(() => {
    if (!isCHOCI) return false;
    for (let i = 0; i < 10; i++) {
      const a = answers[i] ?? (answers as Record<string, number>)[String(i)];
      const q = questions[i];
      if (a !== undefined && Number(q?.weights?.[Number(a)] ?? 0) > 0) {
        return true;
      }
    }
    return false;
  }, [isCHOCI, questions, answers]);

  // Deteksi apakah ada gejala obsesi anak (butir 20–29, index 19–28) pada CHOCI
  const chociHasObsessionSymptoms = useMemo(() => {
    if (!isCHOCI) return false;
    for (let i = 19; i < 29; i++) {
      const a = answers[i] ?? (answers as Record<string, number>)[String(i)];
      const q = questions[i];
      if (a !== undefined && Number(q?.weights?.[Number(a)] ?? 0) > 0) {
        return true;
      }
    }
    return false;
  }, [isCHOCI, questions, answers]);

  // Deteksi apakah ada gejala kompulsi orang tua (butir 39–48, index 38–47) pada CHOCI
  const chociParentHasCompulsionSymptoms = useMemo(() => {
    if (!isCHOCIDual) return false;
    for (let i = 38; i < 48; i++) {
      const a = answers[i] ?? (answers as Record<string, number>)[String(i)];
      const q = questions[i];
      if (a !== undefined && Number(q?.weights?.[Number(a)] ?? 0) > 0) {
        return true;
      }
    }
    return false;
  }, [isCHOCIDual, questions, answers]);

  // Deteksi apakah ada gejala obsesi orang tua (butir 58–67, index 57–66) pada CHOCI
  const chociParentHasObsessionSymptoms = useMemo(() => {
    if (!isCHOCIDual) return false;
    for (let i = 57; i < 67; i++) {
      const a = answers[i] ?? (answers as Record<string, number>)[String(i)];
      const q = questions[i];
      if (a !== undefined && Number(q?.weights?.[Number(a)] ?? 0) > 0) {
        return true;
      }
    }
    return false;
  }, [isCHOCIDual, questions, answers]);

  // Cek kelengkapan Kuesioner Anak (Butir 0..37)
  const isCHOCIAnakCompleted = useMemo(() => {
    if (!isCHOCIDual) return false;
    for (let i = 0; i < 38; i++) {
      if (i === 10 || i === 11 || i === 12) {
        if (chociHasCompulsionSymptoms && !chociIsian[10]?.trim() && !chociIsian[11]?.trim() && !chociIsian[12]?.trim()) return false;
        continue;
      }
      if (i === 29 || i === 30 || i === 31) {
        if (chociHasObsessionSymptoms && !chociIsian[29]?.trim() && !chociIsian[30]?.trim() && !chociIsian[31]?.trim()) return false;
        continue;
      }
      if (answers[i] === undefined) return false;
    }
    return true;
  }, [isCHOCIDual, answers, chociHasCompulsionSymptoms, chociHasObsessionSymptoms, chociIsian]);

  // Cek kelengkapan Kuesioner Orang Tua (Butir 38..75)
  const isCHOCIOrtuCompleted = useMemo(() => {
    if (!isCHOCIDual) return false;
    for (let i = 38; i < 76; i++) {
      if (i === 48 || i === 49 || i === 50) {
        if (chociParentHasCompulsionSymptoms && !chociIsian[48]?.trim() && !chociIsian[49]?.trim() && !chociIsian[50]?.trim()) return false;
        continue;
      }
      if (i === 67 || i === 68 || i === 69) {
        if (chociParentHasObsessionSymptoms && !chociIsian[67]?.trim() && !chociIsian[68]?.trim() && !chociIsian[69]?.trim()) return false;
        continue;
      }
      if (answers[i] === undefined) return false;
    }
    return true;
  }, [isCHOCIDual, answers, chociParentHasCompulsionSymptoms, chociParentHasObsessionSymptoms, chociIsian]);

  // Hitung jumlah butir terjawab untuk indikator section hub
  const answeredAnakCount = useMemo(() => {
    if (!isCHOCIDual) return 0;
    let count = 0;
    for (let i = 0; i < 38; i++) {
      if (i === 10 || i === 11 || i === 12) {
        if (chociIsian[10]?.trim() || chociIsian[11]?.trim() || chociIsian[12]?.trim()) count++;
      } else if (i === 29 || i === 30 || i === 31) {
        if (chociIsian[29]?.trim() || chociIsian[30]?.trim() || chociIsian[31]?.trim()) count++;
      } else if (answers[i] !== undefined) {
        count++;
      }
    }
    return count;
  }, [isCHOCIDual, answers, chociIsian]);

  const answeredOrtuCount = useMemo(() => {
    if (!isCHOCIDual) return 0;
    let count = 0;
    for (let i = 38; i < 76; i++) {
      if (i === 48 || i === 49 || i === 50) {
        if (chociIsian[48]?.trim() || chociIsian[49]?.trim() || chociIsian[50]?.trim()) count++;
      } else if (i === 67 || i === 68 || i === 69) {
        if (chociIsian[67]?.trim() || chociIsian[68]?.trim() || chociIsian[69]?.trim()) count++;
      } else if (answers[i] !== undefined) {
        count++;
      }
    }
    return count;
  }, [isCHOCIDual, answers, chociIsian]);

  const progressPercentage = isCHOCIDual
    ? (activeDualSection === "anak"
        ? ((Math.min(currentIndex, 37) + 1) / 38) * 100
        : (((Math.max(currentIndex - 38, 0)) + 1) / 38) * 100)
    : totalQuestions > 0 ? ((currentIndex + 1) / totalQuestions) * 100 : 0;

  const handleStartAnakSection = () => {
    if (chociAnakSubmitted) return;
    setLocalError(false);
    setSubmitError(null);
    setSectionSubmitToast(null);
    let targetIdx = 0;
    for (let i = 0; i < 38; i++) {
      if (i === 10 || i === 11 || i === 12) {
        if (!chociIsian[10]?.trim() && !chociIsian[11]?.trim() && !chociIsian[12]?.trim()) {
          targetIdx = 10;
          break;
        }
        continue;
      }
      if (i === 29 || i === 30 || i === 31) {
        if (!chociIsian[29]?.trim() && !chociIsian[30]?.trim() && !chociIsian[31]?.trim()) {
          targetIdx = 29;
          break;
        }
        continue;
      }
      if (answers[i] === undefined) {
        targetIdx = i;
        break;
      }
    }
    setCurrentIndex(targetIdx);
    setActiveDualSection("anak");
  };

  const handleStartOrtuSection = () => {
    if (chociOrtuSubmitted) return;
    setLocalError(false);
    setSubmitError(null);
    setSectionSubmitToast(null);
    let targetIdx = 38;
    for (let i = 38; i < 76; i++) {
      if (i === 48 || i === 49 || i === 50) {
        if (!chociIsian[48]?.trim() && !chociIsian[49]?.trim() && !chociIsian[50]?.trim()) {
          targetIdx = 48;
          break;
        }
        continue;
      }
      if (i === 67 || i === 68 || i === 69) {
        if (!chociIsian[67]?.trim() && !chociIsian[68]?.trim() && !chociIsian[69]?.trim()) {
          targetIdx = 67;
          break;
        }
        continue;
      }
      if (answers[i] === undefined) {
        targetIdx = i;
        break;
      }
    }
    setCurrentIndex(targetIdx);
    setActiveDualSection("ortu");
  };

  // Instruksi / Timeframe dinamis per instrumen psikotes:
  // 1. Prioritaskan instruksiSingkat dari metadata alat ukur backend
  // 2. Deteksi kode instrumen baku (IGDS: 12 bulan, DASS: 1 minggu, PHQ/GAD: 2 minggu)
  // 3. Fallback netral untuk tes umum: "Pilihlah opsi yang paling menggambarkan kondisimu:"
  // Identifikasi Instrumen Fungsional GAD-7 & PHQ-9
  const isFunctionalInstrument = isPHQ || isGAD;

  const FUNCTIONAL_QUESTION = {
    title:
      "Seberapa besar kesulitan yang Anda alami dalam melakukan pekerjaan, mengurus rumah tangga, atau berinteraksi dengan orang lain akibat keluhan tersebut?",
    options: [
      "Tidak menyulitkan sama sekali",
      "Sedikit menyulitkan",
      "Sangat menyulitkan",
      "Luar biasa menyulitkan",
    ],
  };

  // Cek apakah ada minimal 1 jawaban dengan skor > 0 pada butir utama
  const hasSymptomScoreGreaterThanZero = (currentAnswers = answers) => {
    return Object.entries(currentAnswers).some(([qIdx, optIdx]) => {
      const q = questions[Number(qIdx)];
      const weight = q?.weights[optIdx] ?? 0;
      return weight > 0;
    });
  };

  const timeframeText = isCATS
    ? currentIndex < 15
      ? "Berikut adalah beberapa peristiwa yang mungkin pernah dialami anak. Pilih Ya jika pernah dialami dan Tidak jika tidak pernah dialami."
      : currentIndex < 35
      ? "Dalam 2 minggu terakhir, seberapa sering anak mengalami hal-hal berikut:"
      : "Pilih Ya atau Tidak untuk menunjukkan apakah masalah yang dialami anak mengganggu aspek-aspek berikut:"
    : isCHOCI
    ? isCHOCIKebiasaanStep
      ? (isCHOCIParentSection
          ? "Bagian A: Kompulsi (Orang Tua) — Isian Kebiasaan yang Diamati"
          : "Bagian A: Kompulsi — Isian Refleksi Kebiasaan")
      : isCHOCIPikiranStep
      ? (isCHOCIParentSection
          ? "Bagian B: Obsesi (Orang Tua) — Isian Pikiran yang Diamati"
          : "Bagian B: Obsesi — Isian Refleksi Pikiran")
      : isCHOCIParentSection
      ? (currentIndex < 48
          ? "Pilihlah seberapa banyak anak Anda merasakan atau melakukan hal berikut (pengamatan orang tua):"
          : currentIndex < 57
          ? "Jawab pertanyaan berikut terkait kebiasaan anak yang Anda sebutkan:"
          : currentIndex < 67
          ? "Pilihlah seberapa banyak anak Anda memikirkan hal-hal berikut (pengamatan orang tua):"
          : "Jawab pertanyaan berikut terkait pikiran anak yang Anda sebutkan:")
      : currentUrutan <= 10
      ? "Pilihlah seberapa banyak kamu merasakan atau melakukan hal berikut:"
      : currentUrutan <= 19
      ? "Jawab pertanyaan berikut terkait kebiasaan yang kamu sebutkan sebelumnya:"
      : currentUrutan <= 29
      ? "Pilihlah seberapa banyak kamu memikirkan hal-hal berikut:"
      : "Jawab pertanyaan berikut terkait pikiran yang kamu sebutkan sebelumnya:"
    : dbData?.alat_ukur?.instruksiSingkat ||
      (isIGDS
        ? "Dalam 12 bulan terakhir, seberapa sering kamu:"
        : isDASS
        ? "Dalam 1 minggu terakhir, seberapa sering kamu:"
        : isPHQ || isGAD || isCDI
        ? "Dalam 2 minggu terakhir, seberapa sering kamu:"
        : "Pilihlah opsi yang paling menggambarkan kondisimu:");

  const shouldShowIdentityForm = isPaidFlow && !isIdentityCompleted;

  const isLastQuestion = currentIndex === totalQuestions - 1;

  const handleSelectOption = (optionIdx: number) => {
    if (isAdvancing || isSubmitting) return;

    handleOptionSelect(optionIdx);
    setLocalError(false);
    setSubmitError(null);

    // Khusus CATS butir 15 (index 14) jika memilih "Ya", jangan langsung auto-advance agar peserta dapat mengisi teks peristiwa lainnya
    if (isCATS && currentIndex === 14 && optionIdx === 1) {
      return;
    }

    // Khusus CHOCI Dual: Jangan auto-advance jika berada di butir terakhir pada bagian masing-masing
    if (isCHOCIDual) {
      if (activeDualSection === "anak" && currentIndex === 37) {
        return;
      }
      if (activeDualSection === "ortu" && currentIndex === 75) {
        return;
      }
    }

    // Di butir terakhir:
    if (isLastQuestion) {
      // Jika instrumen GAD-7 / PHQ-9 dan ada jawaban dengan skor > 0, lanjut ke pertanyaan tambahan
      if (isFunctionalInstrument) {
        const nextAnswers = { ...answers, [currentIndex]: optionIdx };
        const hasScore = hasSymptomScoreGreaterThanZero(nextAnswers);
        if (hasScore) {
          setIsAdvancing(true);
          if (advanceTimeoutRef.current) clearTimeout(advanceTimeoutRef.current);
          advanceTimeoutRef.current = setTimeout(() => {
            setIsAtFunctionalStep(true);
            setIsAdvancing(false);
          }, 350);
          return;
        }
      }
      return;
    }

    // Auto-advance dengan debouncing ketat agar tidak ada soal terlewat saat klik cepat
    setIsAdvancing(true);
    if (advanceTimeoutRef.current) clearTimeout(advanceTimeoutRef.current);
    advanceTimeoutRef.current = setTimeout(() => {
      // Khusus CATS butir 15 (index 14) jika dijawab "Tidak":
      if (isCATS && currentIndex === 14) {
        const nextAnswers: Record<number, number> = { ...answers, [14]: optionIdx };
        const pteCount = questions.slice(0, 15).filter((q, idx) => {
          const a = nextAnswers[idx];
          return a !== undefined && q.weights[a] > 0;
        }).length;
        if (pteCount === 0) {
          setCatsShowZeroPTEComplete(true);
          setIsAdvancing(false);
          return;
        } else {
          setCatsShowDistressPrompt(true);
          setIsAdvancing(false);
          return;
        }
      }

      goToNext();
      setIsAdvancing(false);
    }, 350);
  };

  const handleSafePrev = () => {
    if (advanceTimeoutRef.current) clearTimeout(advanceTimeoutRef.current);
    setIsAdvancing(false);
    setLocalError(false);

    // Khusus CHOCI Dual: Jangan mundur melewati batas awal kuesioner bagian aktif
    if (isCHOCIDual) {
      if (activeDualSection === "anak" && currentIndex === 0) {
        return;
      }
      if (activeDualSection === "ortu" && currentIndex === 38) {
        return;
      }
    }

    if (isAtFunctionalStep) {
      setIsAtFunctionalStep(false);
      setCurrentIndex(totalQuestions - 1);
      return;
    }

    if (isCATS && catsShowZeroPTEComplete) {
      setCatsShowZeroPTEComplete(false);
      setCurrentIndex(14);
      return;
    }

    if (isCATS && catsShowDistressPrompt) {
      setCatsShowDistressPrompt(false);
      setCurrentIndex(14);
      return;
    }

    if (isCATS && currentIndex === 15) {
      const pteCount = questions.slice(0, 15).filter((q, idx) => {
        const a = answers[idx];
        return a !== undefined && q.weights[a] > 0;
      }).length;
      if (pteCount > 0) {
        setCatsShowDistressPrompt(true);
        setCurrentIndex(14);
        return;
      }
    }

    // Khusus CHOCI: kembali dari nomor 14 langsung ke layar gabungan 11–13 (index 10)
    if (isCHOCI && currentIndex === 13) {
      setCurrentIndex(10);
      return;
    }

    // Khusus CHOCI: kembali dari nomor 33 langsung ke layar gabungan 30–32 (index 29)
    if (isCHOCI && currentIndex === 32) {
      setCurrentIndex(29);
      return;
    }

    // Khusus CHOCI (Orang Tua): kembali dari nomor 52 langsung ke layar gabungan 49–51 (index 48)
    if (isCHOCI && currentIndex === 51) {
      setCurrentIndex(48);
      return;
    }

    // Khusus CHOCI (Orang Tua): kembali dari nomor 71 langsung ke layar gabungan 68–70 (index 67)
    if (isCHOCI && currentIndex === 70) {
      setCurrentIndex(67);
      return;
    }

    handlePrev();
  };

  const handleSafeNext = () => {
    if (advanceTimeoutRef.current) clearTimeout(advanceTimeoutRef.current);
    setIsAdvancing(false);
    setLocalError(false);

    // Jika sedang di layar CATS: Pilih Peristiwa Paling Mengganggu
    if (isCATS && catsShowDistressPrompt) {
      setCatsShowDistressPrompt(false);
      setCurrentIndex(15);
      return;
    }

    // Jika sedang di layar CATS: 0 PTE Selesai
    if (isCATS && catsShowZeroPTEComplete) {
      handleFinish();
      return;
    }

    // Khusus CHOCI saat di layar gabungan Kebiasaan (11–13, index 10)
    if (isCHOCIKebiasaanStep && currentIndex === 10) {
      const hasFilledCompulsion = Boolean(
        chociIsian[10]?.trim() || chociIsian[11]?.trim() || chociIsian[12]?.trim()
      );

      // Jika ada gejala kompulsi yang dilaporkan sebelumnya, wajib isi minimal 1 kebiasaan
      if (chociHasCompulsionSymptoms && !hasFilledCompulsion) {
        setLocalError(true);
        return;
      }

      setAnswers((prev) => ({
        ...prev,
        [10]: chociIsian[10]?.trim() ? 1 : 0,
        [11]: chociIsian[11]?.trim() ? 1 : 0,
        [12]: chociIsian[12]?.trim() ? 1 : 0,
      }));
      setLocalError(false);
      setCurrentIndex(13); // Lompat ke nomor 14 (skala keparahan kompulsi)
      return;
    }

    // Khusus CHOCI saat di layar gabungan Kebiasaan Orang Tua (49–51, index 48)
    if (isCHOCIKebiasaanStep && currentIndex === 48) {
      const hasFilledCompulsion = Boolean(
        chociIsian[48]?.trim() || chociIsian[49]?.trim() || chociIsian[50]?.trim()
      );

      if (chociParentHasCompulsionSymptoms && !hasFilledCompulsion) {
        setLocalError(true);
        return;
      }

      setAnswers((prev) => ({
        ...prev,
        [48]: chociIsian[48]?.trim() ? 1 : 0,
        [49]: chociIsian[49]?.trim() ? 1 : 0,
        [50]: chociIsian[50]?.trim() ? 1 : 0,
      }));
      setLocalError(false);
      setCurrentIndex(51); // Lompat ke nomor 52 (skala keparahan kompulsi ortu)
      return;
    }

    // Khusus CHOCI saat di layar gabungan Pikiran (30–32, index 29)
    if (isCHOCIPikiranStep && currentIndex === 29) {
      const hasFilledObsession = Boolean(
        chociIsian[29]?.trim() || chociIsian[30]?.trim() || chociIsian[31]?.trim()
      );

      // Jika ada gejala obsesi yang dilaporkan sebelumnya, wajib isi minimal 1 pikiran
      if (chociHasObsessionSymptoms && !hasFilledObsession) {
        setLocalError(true);
        return;
      }

      setAnswers((prev) => ({
        ...prev,
        [29]: chociIsian[29]?.trim() ? 1 : 0,
        [30]: chociIsian[30]?.trim() ? 1 : 0,
        [31]: chociIsian[31]?.trim() ? 1 : 0,
      }));
      setLocalError(false);
      setCurrentIndex(32); // Lompat ke nomor 33 (skala keparahan obsesi)
      return;
    }

    // Khusus CHOCI saat di layar gabungan Pikiran Orang Tua (68–70, index 67)
    if (isCHOCIPikiranStep && currentIndex === 67) {
      const hasFilledObsession = Boolean(
        chociIsian[67]?.trim() || chociIsian[68]?.trim() || chociIsian[69]?.trim()
      );

      if (chociParentHasObsessionSymptoms && !hasFilledObsession) {
        setLocalError(true);
        return;
      }

      setAnswers((prev) => ({
        ...prev,
        [67]: chociIsian[67]?.trim() ? 1 : 0,
        [68]: chociIsian[68]?.trim() ? 1 : 0,
        [69]: chociIsian[69]?.trim() ? 1 : 0,
      }));
      setLocalError(false);
      setCurrentIndex(70); // Lompat ke nomor 71 (skala keparahan obsesi ortu)
      return;
    }

    if (answers[currentIndex] === undefined) {
      setLocalError(true);
      return;
    }

    // Khusus CATS saat di butir 15 (index 14):
    if (isCATS && currentIndex === 14) {
      const pteCount = questions.slice(0, 15).filter((q, idx) => {
        const a = answers[idx];
        return a !== undefined && q.weights[a] > 0;
      }).length;

      if (pteCount === 0) {
        setCatsShowZeroPTEComplete(true);
        return;
      }

      if (!catsShowDistressPrompt) {
        setCatsShowDistressPrompt(true);
        return;
      }
    }

    // Khusus CHOCI Dual: Tangani tombol selesai/kirim pada butir akhir masing-masing bagian
    if (isCHOCIDual) {
      if (activeDualSection === "anak" && currentIndex === 37) {
        handleFinishAnakSection();
        return;
      }
      if (activeDualSection === "ortu" && currentIndex === 75) {
        handleFinishOrtuSection();
        return;
      }
    }

    if (isLastQuestion) {
      if (isFunctionalInstrument && hasSymptomScoreGreaterThanZero()) {
        setIsAtFunctionalStep(true);
        return;
      }
      handleFinish();
      return;
    }

    handleNext();
  };

  const handleFinish = async () => {
    if (submitLockRef.current || isSubmitting) return;
    if (advanceTimeoutRef.current) clearTimeout(advanceTimeoutRef.current);
    setIsAdvancing(false);

    // Validasi kelengkapan kedua kuesioner CHOCI (Anak & Orang Tua)
    if (isCHOCIDual) {
      if (!isCHOCIAnakCompleted) {
        setSubmitError("Kuesioner Anak belum lengkap. Silakan lengkapi bagian Anak terlebih dahulu.");
        setLocalError(true);
        setActiveDualSection("anak");
        setCurrentIndex(0);
        return;
      }
      if (!isCHOCIOrtuCompleted) {
        setSubmitError("Kuesioner Orang Tua belum lengkap. Silakan lengkapi bagian Orang Tua terlebih dahulu.");
        setLocalError(true);
        setActiveDualSection("ortu");
        setCurrentIndex(38);
        return;
      }
    }

    // Jika belum berada di functional step tapi instrumen ini memenuhi syarat pemicu:
    if (!isAtFunctionalStep && isFunctionalInstrument && hasSymptomScoreGreaterThanZero()) {
      if (answers[currentIndex] === undefined) {
        setLocalError(true);
        return;
      }
      setIsAtFunctionalStep(true);
      return;
    }

    // Hitung jawaban efektif (khusus CATS jika 0 PTE dialami, butir 16–40 otomatis bernilai 0 / Tidak Pernah)
    const effectiveAnswers = { ...answers };
    if (isCATS) {
      const pteCount = questions.slice(0, 15).filter((q, idx) => {
        const a = effectiveAnswers[idx];
        return a !== undefined && q.weights[a] > 0;
      }).length;
      if (pteCount === 0) {
        for (let i = 15; i < totalQuestions; i++) {
          effectiveAnswers[i] = 0;
        }
      }
    }

    // Jika sedang di functional step, validasi jawaban fungsional wajib dipilih
    if (isAtFunctionalStep && functionalAnswer === null) {
      setLocalError(true);
      return;
    }

    // Validasi 1: Butir saat ini wajib dijawab
    if (!isAtFunctionalStep && !catsShowZeroPTEComplete && effectiveAnswers[currentIndex] === undefined) {
      setLocalError(true);
      return;
    }

    // Validasi 2: Integritas butir lengkap - tidak boleh ada butir terlewat
    const missingIdx = questions.findIndex((_, idx) => effectiveAnswers[idx] === undefined);
    if (missingIdx !== -1) {
      setIsAtFunctionalStep(false);
      setCatsShowZeroPTEComplete(false);
      setCatsShowDistressPrompt(false);
      setCurrentIndex(missingIdx);
      setLocalError(true);
      setSubmitError(`Pertanyaan nomor ${missingIdx + 1} belum dijawab. Mohon lengkapi seluruh pertanyaan terlebih dahulu.`);
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);
    let pesertaNama = "";
    let pesertaWa = "";
    let pesertaEmail = "";

    try {
      // Ambil data diri peserta:
      // Pada psikotes gratis, peserta tidak mengisi formulir identitas (anonim).
      // Data diri hanya diambil jika paket berbayar dari pendaftaran / formulir identitas peserta.
      if (isPaidFlow) {
        pesertaNama = identityData.nama.trim();
        pesertaWa = identityData.noTelepon?.trim() || "";
        pesertaEmail = searchParams.get("email") || "";

        if (!pesertaNama || !pesertaWa) {
          try {
            const raw = localStorage.getItem("empathika_peserta_psikotes");
            if (raw) {
              const parsed = JSON.parse(raw);
              if (!pesertaNama && parsed.nama) pesertaNama = parsed.nama;
              if (!pesertaWa && (parsed.noTelepon || parsed.no_telepon || parsed.whatsapp)) {
                pesertaWa = parsed.noTelepon || parsed.no_telepon || parsed.whatsapp;
              }
              if (!pesertaEmail && parsed.email) pesertaEmail = parsed.email;
            }
          } catch {}
        }
      } else {
        pesertaNama = searchParams.get("nama") || "";
        pesertaWa = searchParams.get("whatsapp") || searchParams.get("no_telepon") || "";
        pesertaEmail = searchParams.get("email") || "";

        if (!pesertaNama || !pesertaWa || !pesertaEmail) {
          try {
            const raw = localStorage.getItem("empathika_peserta_psikotes");
            if (raw) {
              const parsed = JSON.parse(raw);
              if (!pesertaNama && parsed.nama) pesertaNama = parsed.nama;
              if (!pesertaWa && (parsed.no_telepon || parsed.whatsapp)) pesertaWa = parsed.no_telepon || parsed.whatsapp;
              if (!pesertaEmail && parsed.email) pesertaEmail = parsed.email;
            }
          } catch {}
        }

        // Fallback dari user yang sedang login jika bukan akun admin
        const authUser = useAuthStore.getState().user;
        if (authUser && authUser.role !== "ADMIN" && (authUser as any).role !== "admin") {
          if (!pesertaNama && authUser.name) pesertaNama = authUser.name;
          if (!pesertaEmail && authUser.email) pesertaEmail = authUser.email;
        }
      }

      // Validasi integritas butir soal: tidak boleh ada submit jika data soal kosong
      if (questions.length === 0) {
        throw new Error("Tidak ada butir soal yang dapat dikirim.");
      }

      // Susun payload jawaban untuk dikirim ke backend sesuai urutan pilihan yang ditampilkan
      const jawabanPayload = questions.map((q, idx) => {
        const selectedOptIdx = effectiveAnswers[idx] ?? 0;
        const pilihan = q.pilihanList[selectedOptIdx];
        const isianTeks = isCHOCI && chociIsian[idx] !== undefined ? chociIsian[idx] : undefined;
        return {
          id_soal: q.id,
          id_pilihan: pilihan ? pilihan.id : q.pilihanList[0]?.id,
          teks_jawaban: isianTeks,
        };
      });

      const bookingIdParam = searchParams.get("bookingId") || searchParams.get("orderId") || undefined;
      const parsedUmur = identityData.umur ? parseInt(identityData.umur, 10) : undefined;
      const isUnderAge = !isNaN(Number(parsedUmur)) && Number(parsedUmur) < 18;
      const calculatedKategori = !isNaN(Number(parsedUmur))
        ? (Number(parsedUmur) < 12 ? "ANAK" : Number(parsedUmur) <= 17 ? "REMAJA" : "DEWASA")
        : undefined;

      const res = await psikotesService.submitJawaban(params.testId, {
        jawaban: jawabanPayload,
        dampak_aktivitas: (isPHQ || isGAD) && functionalAnswer !== null ? functionalAnswer : undefined,
        peristiwa_lainnya: isCATS && catsPeristiwaLainnya.trim() ? catsPeristiwaLainnya.trim() : undefined,
        peristiwaLainnya: isCATS && catsPeristiwaLainnya.trim() ? catsPeristiwaLainnya.trim() : undefined,
        peristiwa_paling_mengganggu: isCATS && catsPeristiwaPalingMengganggu.trim() ? catsPeristiwaPalingMengganggu.trim() : undefined,
        peristiwaPalingMengganggu: isCATS && catsPeristiwaPalingMengganggu.trim() ? catsPeristiwaPalingMengganggu.trim() : undefined,
        choci_isian: isCHOCI ? chociIsian : undefined,
        id_booking: bookingIdParam,
        bookingId: bookingIdParam,
        id_biro: biroProfile?.id || undefined,
        orderId: searchParams.get("orderId") || undefined,
        kode_akses: searchParams.get("orderId") || undefined,
        nama: isPaidFlow ? (identityData.nama.trim() || pesertaNama || undefined) : (pesertaNama || undefined),
        no_telepon: isPaidFlow
          ? (isUnderAge
              ? (identityData.noTeleponOrangTua?.trim() || identityData.noTelepon?.trim() || pesertaWa || undefined)
              : (identityData.noTelepon?.trim() || pesertaWa || undefined))
          : (pesertaWa || undefined),
        email: pesertaEmail || undefined,
        peserta: isPaidFlow
          ? {
              nama_lengkap: identityData.nama.trim() || pesertaNama || "Peserta Psikotes",
              no_telepon: identityData.noTelepon?.trim() || undefined,
              nama_orang_tua: isUnderAge ? (identityData.namaOrangTua?.trim() || undefined) : undefined,
              no_telepon_orang_tua: isUnderAge ? (identityData.noTeleponOrangTua?.trim() || undefined) : undefined,
              tempat_lahir: identityData.tempatLahir.trim() || undefined,
              tanggal_lahir: identityData.tanggalLahir.trim() || undefined,
              status_pernikahan: !isUnderAge ? (identityData.status.trim() || undefined) : undefined,
              usia: !isNaN(Number(parsedUmur)) ? Number(parsedUmur) : undefined,
              kategori_peserta: calculatedKategori,
              jenis_kelamin: identityData.jenisKelamin.trim() || undefined,
              pekerjaan: !isUnderAge ? (identityData.pekerjaan.trim() || undefined) : undefined,
              pendidikan: identityData.pendidikan.trim() || undefined,
              persetujuan_wali: isUnderAge ? Boolean(identityData.persetujuanWali) : undefined,
            }
          : undefined,
        klien: (pesertaNama || (isPaidFlow && identityData.nama)) ? {
          nama: (isPaidFlow ? identityData.nama.trim() : pesertaNama) || undefined,
          no_telepon: (isPaidFlow ? (identityData.noTelepon?.trim() || pesertaWa) : pesertaWa) || undefined,
          email: pesertaEmail || undefined,
          usia: !isNaN(Number(parsedUmur)) ? Number(parsedUmur) : undefined,
          jenis_kelamin: identityData.jenisKelamin.trim() || undefined,
        } : undefined,
      });

      if (res && res.success && res.data) {
        const query = new URLSearchParams(searchParams.toString());
        if (res.data.detail_skor?.tanpaSkorTotal) {
          query.delete("skor");
        } else {
          query.set("skor", String(res.data.total_skor));
        }
        query.set("bookingId", res.data.id_booking);
        if (res.data.access_token) {
          query.set("token", res.data.access_token);
          try {
            localStorage.setItem(`empathika_psikotes_token_${res.data.id_booking}`, res.data.access_token);
          } catch {}
        }

        // Jika ada data subscales (DASS-42 / RCMAS / CDI), simpan skor per dimensi ke URL
        if (res.data.detail_skor?.subscales) {
          const subs = res.data.detail_skor.subscales;
          if (subs.depression?.skor !== undefined) query.set("dep", String(subs.depression.skor));
          if (subs.anxiety?.skor !== undefined) query.set("anx", String(subs.anxiety.skor));
          if (subs.stress?.skor !== undefined) query.set("str", String(subs.stress.skor));
          if (subs.physiological?.skor !== undefined) query.set("phys", String(subs.physiological.skor));
          if (subs.worry?.skor !== undefined) query.set("worry", String(subs.worry.skor));
          if (subs.concentration?.skor !== undefined) query.set("conc", String(subs.concentration.skor));
          if (subs.negativeMood?.skor !== undefined) query.set("cdi_nm", String(subs.negativeMood.skor));
          if (subs.interpersonalProblem?.skor !== undefined) query.set("cdi_ip", String(subs.interpersonalProblem.skor));
          if (subs.ineffectiveness?.skor !== undefined) query.set("cdi_ineff", String(subs.ineffectiveness.skor));
          if (subs.anhedonia?.skor !== undefined) query.set("cdi_anh", String(subs.anhedonia.skor));
          if (subs.negativeSelfEsteem?.skor !== undefined) query.set("cdi_nse", String(subs.negativeSelfEsteem.skor));
          if (subs.intrusion?.skor !== undefined) query.set("cats_b", String(subs.intrusion.skor));
          if (subs.avoidance?.skor !== undefined) query.set("cats_c", String(subs.avoidance.skor));
          if (subs.cognitionMood?.skor !== undefined) query.set("cats_d", String(subs.cognitionMood.skor));
          if (subs.arousal?.skor !== undefined) query.set("cats_e", String(subs.arousal.skor));
        }

        // Jika ada skor CATS (PTE & Fungsi Psikososial), simpan ke URL
        if (res.data.detail_skor?.pte?.totalDialami !== undefined) {
          query.set("cats_pte", String(res.data.detail_skor.pte.totalDialami));
        }
        if (res.data.detail_skor?.fungsiPsikososial?.totalTerganggu !== undefined) {
          query.set("cats_f", String(res.data.detail_skor.fungsiPsikososial.totalTerganggu));
        }

        // Jika ada skor Lie Scale (RCMAS), simpan ke URL (untuk dashboard psikolog)
        if (res.data.detail_skor?.lieScale?.skor !== undefined) {
          query.set("lie", String(res.data.detail_skor.lieScale.skor));
        }

        // Jika ada data evaluasi DSM (IGDS9-SF), simpan ke URL
        if (res.data.detail_skor?.dsmEvaluation) {
          const dsm = res.data.detail_skor.dsmEvaluation;
          if (dsm.kriteriaSangatSering !== undefined) query.set("dsm5", String(dsm.kriteriaSangatSering));
          if (dsm.isIndikasiEvaluasi) query.set("dsmAlert", "1");
        }

        // Simpan jawaban pertanyaan tambahan (Functional Impairment) ke query param & localStorage
        if (functionalAnswer !== null) {
          query.set("impairment", String(functionalAnswer));
          try {
            localStorage.setItem(`empathika_impairment_${params.testId}`, String(functionalAnswer));
          } catch {}
        }

        // Bersihkan progres sesi karena tes sudah berhasil diselesaikan & disimpan
        try {
          sessionStorage.removeItem(`empathika_psikotes_progress_${params.testId}`);
        } catch {}

        if (isPaidFlow) {
          query.set("paket", "berbayar");
          const rawBooking = searchParams.get("bookingId") || searchParams.get("orderId");
          const canonicalBookingId = res.data.id_booking || rawBooking || "";
          if (canonicalBookingId) {
            query.set("bookingId", canonicalBookingId);
            try {
              localStorage.setItem(`empathika_psikotes_done_${canonicalBookingId}`, canonicalBookingId);
              if (res.data.access_token) {
                localStorage.setItem(`empathika_psikotes_token_${canonicalBookingId}`, res.data.access_token);
                if (rawBooking) {
                  localStorage.setItem(`empathika_psikotes_token_${rawBooking}`, res.data.access_token);
                }
              }
              if (rawBooking) {
                localStorage.setItem(`empathika_psikotes_done_${rawBooking}`, canonicalBookingId);
              }
            } catch {}
          }
          const finalNama = identityData.nama.trim() || pesertaNama;
          const finalWa = identityData.noTelepon?.trim() || "";
          if (finalNama) query.set("nama", finalNama);
          if (finalWa) query.set("whatsapp", finalWa);
          if (calculatedKategori) query.set("kategori", calculatedKategori);
          if (!isUnderAge && identityData.status) query.set("status", identityData.status.trim());
          if (identityData.umur) query.set("umur", identityData.umur.trim());
          if (identityData.jenisKelamin) query.set("gender", identityData.jenisKelamin.trim());
          if (!isUnderAge && identityData.pekerjaan) query.set("pekerjaan", identityData.pekerjaan.trim());
          if (identityData.pendidikan) query.set("pendidikan", identityData.pendidikan.trim());
          if (pesertaEmail) query.set("email", pesertaEmail);
        } else {
          query.set("paket", "gratis");
          if (pesertaNama) query.set("nama", pesertaNama);
          if (pesertaWa) query.set("whatsapp", pesertaWa);
          if (pesertaEmail) query.set("email", pesertaEmail);
        }
        navigateToPsikotesHasil(router, params.testId, `/psikotes/${params.testId}/hasil?${query.toString()}`);
        return;
      }

      throw new Error(res?.message || "Server tidak dapat memproses jawaban psikotes.");
    } catch (err: any) {
      console.error("Gagal menyimpan jawaban psikotes ke server:", err);
      const status = err?.response?.status;
      const backendMessage = err?.response?.data?.message;
      const existingBooking = searchParams.get("bookingId") || searchParams.get("orderId");

      // Jika tiket ternyata sudah selesai (misal karena double-submit atau sesi sebelumnya), langsung arahkan ke hasil
      if (
        status === 400 &&
        existingBooking &&
        typeof backendMessage === "string" &&
        backendMessage.toLowerCase().includes("sudah selesai")
      ) {
        try {
          sessionStorage.removeItem(`empathika_psikotes_progress_${params.testId}`);
        } catch {}
        let existingToken = searchParams.get("token") || "";
        if (!existingToken) {
          try {
            existingToken = localStorage.getItem(`empathika_psikotes_token_${existingBooking}`) || "";
          } catch {}
        }
        const tokenParam = existingToken ? `&token=${encodeURIComponent(existingToken)}` : "";
        const isPaidTest = Boolean(
          isPaidFlow ||
          params.testId === "2fe42061-fbb8-47b3-8c4f-b991e4d04fe2" ||
          params.testId === "e0e97a5d-4bea-466e-aa8c-2cff1345b2fa" ||
          checkDASS(dbData, params.testId) ||
          checkMCMI(dbData, params.testId) ||
          checkCHOCI(dbData, params.testId) ||
          params.testId.toLowerCase().includes("dass") ||
          params.testId.toLowerCase().includes("depresi-kecemasan-dan-stres") ||
          params.testId.toLowerCase().includes("mcmi") ||
          params.testId.toLowerCase().includes("pola-klinis") ||
          params.testId.toLowerCase().includes("choci") ||
          params.testId.toLowerCase().includes("ocd") ||
          Boolean(existingBooking)
        );
        const paketParam = isPaidTest ? "paket=berbayar" : "paket=gratis";
        navigateToPsikotesHasil(
          router,
          params.testId,
          `/psikotes/${params.testId}/hasil?${paketParam}&bookingId=${encodeURIComponent(existingBooking)}${tokenParam}`
        );
        return;
      }

      setSubmitError(
        backendMessage ||
          err?.message ||
          "Terjadi kendala saat mengirim jawaban ke server. Pastikan koneksi internet stabil lalu coba lagi."
      );
      submitLockRef.current = false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFinishAnakSection = () => {
    if (isSubmitting) return;

    // Pastikan butir 38 (index 37) terisi
    if (answers[37] === undefined) {
      setLocalError(true);
      return;
    }

    // Validasi kelengkapan semua butir bagian anak (0..37)
    for (let i = 0; i < 38; i++) {
      if (i === 10 || i === 11 || i === 12) {
        if (
          chociHasCompulsionSymptoms &&
          !chociIsian[10]?.trim() &&
          !chociIsian[11]?.trim() &&
          !chociIsian[12]?.trim()
        ) {
          setCurrentIndex(10);
          setLocalError(true);
          setSubmitError("Mohon lengkapi isian kebiasaan anak terlebih dahulu.");
          return;
        }
        continue;
      }
      if (i === 29 || i === 30 || i === 31) {
        if (
          chociHasObsessionSymptoms &&
          !chociIsian[29]?.trim() &&
          !chociIsian[30]?.trim() &&
          !chociIsian[31]?.trim()
        ) {
          setCurrentIndex(29);
          setLocalError(true);
          setSubmitError("Mohon lengkapi isian pikiran anak terlebih dahulu.");
          return;
        }
        continue;
      }
      if (answers[i] === undefined) {
        setCurrentIndex(i);
        setLocalError(true);
        setSubmitError(`Pertanyaan Bagian Anak nomor ${i + 1} belum dijawab.`);
        return;
      }
    }

    setChociAnakSubmitted(true);
    setLocalError(false);
    setSubmitError(null);

    // Jika bagian orang tua juga SUDAH selesai dikirim:
    if (chociOrtuSubmitted) {
      handleFinish();
    } else {
      setActiveDualSection("hub");
      setSectionSubmitToast("Kuesioner Bagian Anak berhasil disimpan! Silakan lanjutkan dengan mengisi Kuesioner Bagian Orang Tua.");
    }
  };

  const handleFinishOrtuSection = () => {
    if (isSubmitting) return;

    // Pastikan butir 76 (index 75) terisi
    if (answers[75] === undefined) {
      setLocalError(true);
      return;
    }

    // Validasi kelengkapan semua butir bagian orang tua (38..75)
    for (let i = 38; i < 76; i++) {
      if (i === 48 || i === 49 || i === 50) {
        if (
          chociParentHasCompulsionSymptoms &&
          !chociIsian[48]?.trim() &&
          !chociIsian[49]?.trim() &&
          !chociIsian[50]?.trim()
        ) {
          setCurrentIndex(48);
          setLocalError(true);
          setSubmitError("Mohon lengkapi isian kebiasaan anak menurut orang tua terlebih dahulu.");
          return;
        }
        continue;
      }
      if (i === 67 || i === 68 || i === 69) {
        if (
          chociParentHasObsessionSymptoms &&
          !chociIsian[67]?.trim() &&
          !chociIsian[68]?.trim() &&
          !chociIsian[69]?.trim()
        ) {
          setCurrentIndex(67);
          setLocalError(true);
          setSubmitError("Mohon lengkapi isian pikiran anak menurut orang tua terlebih dahulu.");
          return;
        }
        continue;
      }
      if (answers[i] === undefined) {
        setCurrentIndex(i);
        setLocalError(true);
        setSubmitError(`Pertanyaan Bagian Orang Tua nomor ${i - 38 + 1} belum dijawab.`);
        return;
      }
    }

    setChociOrtuSubmitted(true);
    setLocalError(false);
    setSubmitError(null);

    // Jika bagian anak juga SUDAH selesai dikirim:
    if (chociAnakSubmitted) {
      handleFinish();
    } else {
      setActiveDualSection("hub");
      setSectionSubmitToast("Kuesioner Bagian Orang Tua berhasil disimpan! Silakan lanjutkan dengan mengisi Kuesioner Bagian Anak.");
    }
  };

  const isSelesaiButton = isCHOCIDual
    ? (activeDualSection === "anak" && currentIndex === 37) ||
      (activeDualSection === "ortu" && currentIndex === 75)
    : isAtFunctionalStep ||
      catsShowZeroPTEComplete ||
      (!catsShowDistressPrompt &&
        isLastQuestion &&
        (!isFunctionalInstrument || !hasSymptomScoreGreaterThanZero()));

  const handlePrimaryButtonClick = () => {
    if (isSubmitting || isAdvancing) return;
    if (isCHOCIDual) {
      if (activeDualSection === "anak" && currentIndex === 37) {
        handleFinishAnakSection();
        return;
      }
      if (activeDualSection === "ortu" && currentIndex === 75) {
        handleFinishOrtuSection();
        return;
      }
    }
    if (isSelesaiButton) {
      handleFinish();
    } else {
      handleSafeNext();
    }
  };

  const effectiveProgressPercentage =
    isAtFunctionalStep || catsShowZeroPTEComplete
      ? 100
      : catsShowDistressPrompt
      ? Math.round((15 / (totalQuestions || 40)) * 100)
      : progressPercentage;

  // 4. Keyboard Shortcuts Listener (Desktop: 1-4, A-D, Panah Kiri/Kanan, Enter)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (shouldShowIdentityForm) return;
      if (isCHOCIDual && activeDualSection === "hub") return;
      if (isLoading || !dbData || questions.length === 0 || hasInvalidOptions) return;
      const targetTag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (targetTag === "input" || targetTag === "textarea" || targetTag === "select") return;
      if (isSubmitting || isAdvancing) return;

      const key = e.key.toLowerCase();

      // Pilihan opsi jawaban 1-5 atau A-E
      let optIdx: number | null = null;
      if (key === "1" || key === "a") optIdx = 0;
      else if (key === "2" || key === "b") optIdx = 1;
      else if (key === "3" || key === "c") optIdx = 2;
      else if (key === "4" || key === "d") optIdx = 3;
      else if (key === "5" || key === "e") optIdx = 4;

      if (optIdx !== null) {
        if (isAtFunctionalStep) {
          if (optIdx < FUNCTIONAL_QUESTION.options.length) {
            setFunctionalAnswer(optIdx);
            setLocalError(false);
            setSubmitError(null);
          }
        } else {
          const numOptions = currentQuestion?.options?.length || 0;
          if (optIdx < numOptions) {
            handleSelectOption(optIdx);
          }
        }
        return;
      }

      // Panah Kiri: Sebelumnya
      if (e.key === "ArrowLeft") {
        if (currentIndex > 0 || isAtFunctionalStep) {
          handleSafePrev();
        }
        return;
      }

      // Panah Kanan atau Enter: Lanjut / Selesai
      if (e.key === "ArrowRight" || e.key === "Enter") {
        e.preventDefault();
        handlePrimaryButtonClick();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    isLoading,
    dbData,
    questions.length,
    hasInvalidOptions,
    currentIndex,
    isAtFunctionalStep,
    isSubmitting,
    isAdvancing,
    currentQuestion,
    isSelesaiButton,
    answers,
    functionalAnswer,
    isCHOCIDual,
    activeDualSection,
  ]);

  // Layar Loading
  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#fbfbfb] flex flex-col items-center justify-center font-sans">
        <Loader2 className="w-10 h-10 animate-spin text-[#561269] mb-4" />
        <p className="text-sm text-gray-500 font-medium">Memuat soal psikotes...</p>
      </div>
    );
  }

  // Layar Error Koneksi — Jika backend mati
  if (errorMessage) {
    return (
      <div className="min-h-screen bg-[#fbfbfb] font-sans pt-28 sm:pt-32 lg:pt-36 pb-12 px-4 flex flex-col items-center justify-center">
        <div className="max-w-md w-full bg-white p-8 rounded-3xl border border-red-100 shadow-sm text-center">
          <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4">
            <WifiOff className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Gagal Menghubungkan ke Server</h2>
          <p className="text-sm text-gray-500 mb-6 leading-relaxed">
            {errorMessage}
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={fetchPackage}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#561269] text-white text-xs font-bold hover:bg-[#763E8B] transition shadow-sm cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Coba Lagi</span>
            </button>
            <Link
              href={`/psikotes/${params.testId}`}
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-full border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold transition shadow-sm"
            >
              Kembali
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // DATA KRITIS: Integritas Klinis Soal & Opsi Jawaban
  if (!dbData || questions.length === 0 || hasInvalidOptions) {
    return (
      <div className="min-h-screen bg-[#fbfbfb] font-sans pt-28 sm:pt-32 lg:pt-36 pb-12 px-4 flex flex-col items-center justify-center">
        <div className="max-w-md w-full bg-white p-8 rounded-3xl border border-amber-200 shadow-sm text-center">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">{dbData?.judul || "Instrumen Psikotes"}</h2>
          <p className="text-sm font-semibold text-gray-800 mb-2">
            Instrumen Soal Belum Dikonfigurasi
          </p>
          <p className="text-xs text-gray-500 mb-6 leading-relaxed">
            Demi menjaga integritas dan akurasi klinis, tes ini tidak dapat dimulai karena butir pertanyaan atau opsi pilihan jawaban belum terdaftar di database. Silakan hubungi tim Empathika.
          </p>
          <Link
            href="/layanan/psikotes"
            className="inline-flex items-center justify-center px-6 py-2.5 rounded-full bg-[#561269] hover:bg-[#763E8B] text-white text-xs font-bold transition shadow-sm cursor-pointer"
          >
            Kembali ke Daftar Psikotes
          </Link>
        </div>
      </div>
    );
  }

  // Layar Formulir Identitas Peserta (Khusus Paket Berbayar / DASS-42)
  if (shouldShowIdentityForm) {
    return (
      <PsikotesFormIdentitas
        data={identityData}
        onChange={setIdentityData}
        onComplete={() => setIsIdentityCompleted(true)}
      />
    );
  }

  // Layar Menu Pemilihan Bagian Asesmen Khusus Multi-Informan CHOCI-R
  if (isCHOCIDual && activeDualSection === "hub") {
    return (
      <div className="min-h-screen bg-[#fbfbfb] pt-28 sm:pt-32 lg:pt-36 pb-16 px-4 sm:px-6 lg:px-8 font-sans selection:bg-[#561269] selection:text-white flex flex-col justify-between">
        <div className="max-w-4xl w-full mx-auto flex-1 flex flex-col">
          {/* Section Submit Notification Toast */}
          {sectionSubmitToast && (
            <div className="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm flex items-start gap-3 shadow-xs animate-fadeIn">
              <div className="flex-1">
                <p className="font-semibold text-emerald-900 leading-relaxed">{sectionSubmitToast}</p>
              </div>
              <button
                type="button"
                onClick={() => setSectionSubmitToast(null)}
                className="text-emerald-500 hover:text-emerald-800 text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {/* Header Asesmen */}
          <div className="text-center mb-8 sm:mb-10">
            <p className="text-xs sm:text-sm text-gray-600 max-w-2xl mx-auto leading-relaxed">
              Asesmen ini mengintegrasikan dua sudut pandang terpisah untuk memberikan evaluasi klinis yang menyeluruh dan akurat. Silakan pilih bagian di bawah untuk memulai atau melanjutkan pengisian.
            </p>
          </div>

          {/* Daftar Bagian Kuesioner (Persegi Panjang Atas-Bawah) */}
          <div className="flex flex-col gap-5 mb-8">
            {/* Kartu 1: Kuesioner Anak */}
            <div
              className={`rounded-3xl p-6 sm:p-7 border-2 transition-all duration-300 ${
                chociAnakSubmitted
                  ? "bg-white border-gray-200 shadow-2xs"
                  : "bg-white border-purple-100 hover:border-[#561269]/40 hover:shadow-md"
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                {/* Informasi Kuesioner (Kiri) */}
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2 flex-wrap">
                    <span className="text-[11px] font-bold text-[#561269] tracking-wider uppercase">
                      Bagian 1 • Self-Report
                    </span>
                    {!chociAnakSubmitted && answeredAnakCount > 0 ? (
                      <span className="px-3 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                        Dalam Proses ({answeredAnakCount}/38)
                      </span>
                    ) : null}
                  </div>

                  <h3 className="text-xl font-bold text-gray-900 mb-2">
                    Kuesioner Anak
                  </h3>
                  <p className="text-xs sm:text-sm text-gray-600 leading-relaxed max-w-2xl">
                    Diisi secara langsung dan mandiri oleh anak/remaja mengenai kebiasaan berulang, dorongan perilaku, dan pikiran yang dirasakan mengganggu dalam aktivitas sehari-hari.
                  </p>

                  <p className="mt-3 text-xs font-medium text-gray-500">
                    38 Butir Pertanyaan
                  </p>
                </div>

                {/* Tombol Aksi (Kanan) */}
                <div className="sm:w-56 sm:shrink-0 sm:pl-6 sm:border-l sm:border-gray-100 flex sm:flex-col justify-center">
                  {chociAnakSubmitted ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-3.5 px-4 rounded-xl bg-gray-100 border border-gray-200 text-gray-400 font-bold text-xs sm:text-sm flex items-center justify-center cursor-not-allowed select-none text-center"
                    >
                      Bagian ini sudah selesai
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleStartAnakSection}
                      className="w-full py-3.5 px-4 rounded-xl bg-[#EAB308] hover:bg-[#CA8A04] text-gray-950 font-extrabold text-xs sm:text-sm flex items-center justify-center shadow-sm hover:shadow-md transition cursor-pointer text-center"
                    >
                      Mulai
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Kartu 2: Kuesioner Orang Tua */}
            <div
              className={`rounded-3xl p-6 sm:p-7 border-2 transition-all duration-300 ${
                chociOrtuSubmitted
                  ? "bg-white border-gray-200 shadow-2xs"
                  : "bg-white border-purple-100 hover:border-[#561269]/40 hover:shadow-md"
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                {/* Informasi Kuesioner (Kiri) */}
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2 flex-wrap">
                    <span className="text-[11px] font-bold text-[#561269] tracking-wider uppercase">
                      Bagian 2 • Parent-Report
                    </span>
                    {!chociOrtuSubmitted && answeredOrtuCount > 0 ? (
                      <span className="px-3 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                        Dalam Proses ({answeredOrtuCount}/38)
                      </span>
                    ) : null}
                  </div>

                  <h3 className="text-xl font-bold text-gray-900 mb-2">
                    Kuesioner Orang Tua / Wali
                  </h3>
                  <p className="text-xs sm:text-sm text-gray-600 leading-relaxed max-w-2xl">
                    Diisi oleh orang tua atau pengasuh utama mengenai pengamatan objektif terhadap rutinitas berulang, kebiasaan, dan kecemasan yang teramati pada anak.
                  </p>

                  <p className="mt-3 text-xs font-medium text-gray-500">
                    38 Butir Pertanyaan
                  </p>
                </div>

                {/* Tombol Aksi (Kanan) */}
                <div className="sm:w-56 sm:shrink-0 sm:pl-6 sm:border-l sm:border-gray-100 flex sm:flex-col justify-center">
                  {chociOrtuSubmitted ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-3.5 px-4 rounded-xl bg-gray-100 border border-gray-200 text-gray-400 font-bold text-xs sm:text-sm flex items-center justify-center cursor-not-allowed select-none text-center"
                    >
                      Bagian ini sudah selesai
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleStartOrtuSection}
                      className="w-full py-3.5 px-4 rounded-xl bg-[#EAB308] hover:bg-[#CA8A04] text-gray-950 font-extrabold text-xs sm:text-sm flex items-center justify-center shadow-sm hover:shadow-md transition cursor-pointer text-center"
                    >
                      Mulai
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Banner Keduanya Selesai */}
          {chociAnakSubmitted && chociOrtuSubmitted && (
            <div className="p-6 bg-emerald-50 border-2 border-emerald-300 rounded-3xl text-center shadow-xs">
              <h3 className="text-lg font-bold text-gray-900 mb-1">
                Kedua Bagian Kuesioner Telah Selesai!
              </h3>
              <p className="text-xs sm:text-sm text-gray-600 max-w-lg mx-auto mb-5 leading-relaxed">
                Seluruh data kuesioner anak dan orang tua telah berhasil dikumpulkan. Klik tombol di bawah untuk menyelesaikan asesmen dan melihat laporan hasil.
              </p>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleFinish}
                className="inline-flex items-center justify-center px-8 py-3.5 rounded-xl bg-[#EAB308] hover:bg-[#CA8A04] text-gray-950 font-extrabold text-sm shadow-sm hover:shadow-md transition cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-gray-950 mr-2" />
                    <span>Mengirim Jawaban ke Server...</span>
                  </>
                ) : (
                  <span>Kirim &amp; Terbitkan Hasil Asesmen</span>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#fbfbfb] pt-28 sm:pt-32 lg:pt-36 pb-12 px-4 sm:px-6 lg:px-8 font-sans selection:bg-[#561269] selection:text-white flex flex-col justify-between">
      <div className="max-w-3xl w-full mx-auto flex-1 flex flex-col">
        {/* Top Progress Bar */}
        <div className="mb-6 md:mb-8">
          {/* Progress Bar */}
          <div className="w-full bg-gray-200 h-2.5 rounded-full overflow-hidden">
            <div 
              className="bg-[#561269] h-full rounded-full transition-all duration-300 ease-out"
              style={{ width: `${effectiveProgressPercentage}%` }}
            />
          </div>

          <div className="mt-2.5 flex justify-between items-center text-xs text-gray-500">
            {!isAtFunctionalStep && !catsShowZeroPTEComplete && (
              <span className="text-xs sm:text-sm font-semibold text-gray-500 tracking-wide">
                {isCATS && catsShowDistressPrompt ? (
                  <span className="text-[#561269] font-bold">Peristiwa Paling Mengganggu</span>
                ) : isCHOCIDual ? (
                  currentIndex < 38 ? (
                    isCHOCIKebiasaanStep ? (
                      <>Kuesioner Anak • Pertanyaan <span className="font-bold text-gray-800">11–13</span> dari 38</>
                    ) : isCHOCIPikiranStep ? (
                      <>Kuesioner Anak • Pertanyaan <span className="font-bold text-gray-800">30–32</span> dari 38</>
                    ) : (
                      <>Kuesioner Anak • Pertanyaan <span className="font-bold text-gray-800">{currentIndex + 1}</span> dari 38</>
                    )
                  ) : (
                    isCHOCIKebiasaanStep ? (
                      <>Kuesioner Orang Tua • Pertanyaan <span className="font-bold text-gray-800">11–13</span> dari 38</>
                    ) : isCHOCIPikiranStep ? (
                      <>Kuesioner Orang Tua • Pertanyaan <span className="font-bold text-gray-800">30–32</span> dari 38</>
                    ) : (
                      <>Kuesioner Orang Tua • Pertanyaan <span className="font-bold text-gray-800">{currentIndex - 38 + 1}</span> dari 38</>
                    )
                  )
                ) : isCHOCIKebiasaanStep ? (
                  <>
                    Pertanyaan <span className="font-bold text-gray-800">11–13</span> dari {totalQuestions}
                  </>
                ) : isCHOCIPikiranStep ? (
                  <>
                    Pertanyaan <span className="font-bold text-gray-800">30–32</span> dari {totalQuestions}
                  </>
                ) : (
                  <>
                    Pertanyaan <span className="font-bold text-gray-800">{currentIndex + 1}</span> dari {totalQuestions}
                  </>
                )}
              </span>
            )}
            {isCATS && catsShowZeroPTEComplete && (
              <span className="text-xs sm:text-sm font-semibold text-gray-500 tracking-wide">
                Konfirmasi Penyelesaian
              </span>
            )}
          </div>
        </div>

        {/* Question Area */}
        <div className="flex-1 flex flex-col">
          <div className="bg-white rounded-3xl p-6 sm:p-8 md:p-10 shadow-sm border border-gray-100 mb-6 flex-1 flex flex-col justify-center transition-all duration-300">
            {isAtFunctionalStep ? (
              <>
                <h2 className="text-lg md:text-xl font-bold text-gray-900 leading-relaxed text-center mb-6 md:mb-8 max-w-xl mx-auto">
                  {FUNCTIONAL_QUESTION.title}
                </h2>

                {/* Options Khusus Functional Impairment */}
                <div className="flex flex-col gap-3">
                  {FUNCTIONAL_QUESTION.options.map((opt, idx) => {
                    const isSelected = functionalAnswer === idx;
                    return (
                      <button
                        key={idx}
                        disabled={isSubmitting}
                        onClick={() => {
                          setFunctionalAnswer(idx);
                          setLocalError(false);
                          setSubmitError(null);
                        }}
                        className={`text-left w-full p-3.5 sm:p-4 rounded-xl border-2 transition-all duration-200 flex items-center gap-3.5 group cursor-pointer ${
                          isSelected 
                            ? "border-[#561269] bg-[#561269]/5 shadow-xs scale-[1.005]" 
                            : "border-gray-100 hover:border-[#561269]/30 hover:bg-gray-50/80"
                        }`}
                      >
                        <div className={`w-7 h-7 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors duration-200 font-bold text-xs ${
                          isSelected ? "border-[#561269] bg-[#561269] text-white" : "border-gray-300 text-gray-500 group-hover:border-[#561269]/50 group-hover:text-[#561269]"
                        }`}>
                          {String.fromCharCode(65 + idx)}
                        </div>
                        <span className={`text-sm sm:text-base font-medium leading-relaxed transition-colors duration-200 ${
                          isSelected ? "text-[#561269]" : "text-gray-700"
                        }`}>
                          {opt}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : isCATS && catsShowZeroPTEComplete ? (
              <div className="text-center py-4 px-2 space-y-4 max-w-lg mx-auto">
                <h2 className="text-xl md:text-2xl font-bold text-gray-900 leading-snug">
                  Tidak Ada Paparan Peristiwa Traumatis Dilaporkan
                </h2>
                <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                  Berdasarkan jawaban yang diberikan, tidak ditemukan peristiwa yang berpotensi menimbulkan trauma pada anak/remaja. Oleh karena itu, pemeriksaan gejala stres pascatrauma tidak dilanjutkan dan asesmen dinyatakan selesai.
                </p>
                <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleFinish}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#561269] hover:bg-[#763E8B] text-white text-xs sm:text-sm font-bold shadow-md transition cursor-pointer"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Menyimpan Hasil...</span>
                      </>
                    ) : (
                      <span>Selesaikan Asesmen & Lihat Hasil</span>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setCatsShowZeroPTEComplete(false)}
                    className="w-full sm:w-auto px-5 py-3 rounded-full border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs sm:text-sm font-semibold transition cursor-pointer"
                  >
                    Cek Kembali Jawaban
                  </button>
                </div>
              </div>
            ) : isCATS && catsShowDistressPrompt ? (
              <div className="space-y-6 max-w-xl mx-auto w-full">
                <div className="text-center">
                  <h2 className="text-xl md:text-2xl font-bold text-gray-900 leading-snug">
                    Mana yang paling mengganggu anak sekarang?
                  </h2>
                  <p className="text-xs sm:text-sm text-gray-500 mt-2">
                    Dari peristiwa yang telah dipilih sebelumnya, tuliskan peristiwa yang paling mengganggu anak saat ini.
                  </p>
                </div>

                {/* Input Teks Bebas */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-gray-700">
                    Jawaban:
                  </label>
                  <textarea
                    rows={3}
                    value={catsPeristiwaPalingMengganggu}
                    onChange={(e) => {
                      setCatsPeristiwaPalingMengganggu(e.target.value);
                      setLocalError(false);
                    }}
                    placeholder="Tuliskan peristiwa yang paling mengganggu anak di sini..."
                    className="w-full text-xs sm:text-sm p-4 rounded-2xl border border-gray-200 bg-white text-gray-800 placeholder:text-gray-400 focus:outline-none focus:border-[#561269] focus:ring-2 focus:ring-[#561269]/20 transition shadow-xs"
                  />
                </div>
              </div>
            ) : isCHOCIKebiasaanStep ? (
              (() => {
                const isParent = isCHOCIParentSection;
                const k1 = isParent ? 48 : 10;
                const k2 = isParent ? 49 : 11;
                const k3 = isParent ? 50 : 12;
                const isRequired = isParent ? chociParentHasCompulsionSymptoms : chociHasCompulsionSymptoms;
                const hasFilled = Boolean(chociIsian[k1]?.trim() || chociIsian[k2]?.trim() || chociIsian[k3]?.trim());

                return (
                  <div className="space-y-6 animate-fadeIn">
                    <div className="text-center space-y-2">
                      <p className="text-xs sm:text-sm text-gray-400 font-medium">
                        {timeframeText}
                      </p>
                      <p className="text-sm sm:text-base text-gray-700 max-w-2xl mx-auto leading-relaxed font-medium">
                        {isParent
                          ? "Coba sebutkan 3 (tiga) kebiasaan paling menjengkelkan yang menurut Anda harus dilakukan anak Anda dan tidak bisa dihentikan. Misalnya, merasa harus sering mencuci tangan, mengulangi tindakan yang sama berulang-ulang, atau terus-menerus memeriksa pintu dan jendela."
                          : "Sebutkan hingga 3 kebiasaan atau tindakan berulang yang paling mengganggu dan kamu merasa sulit untuk menghentikannya. Misalnya, merasa harus sering mencuci tangan, mengulangi suatu tindakan, atau memeriksa pintu dan jendela berkali-kali untuk memastikan semuanya sudah tertutup."}
                      </p>
                    </div>

                    <div className="space-y-5 pt-1">
                      {/* Kebiasaan 1 */}
                      <div className="space-y-1.5">
                        <label className="block text-xs sm:text-sm font-bold text-gray-900">
                          Kebiasaan 1 (paling mengganggu/menjengkelkan):
                          {isRequired && (
                            <span className="text-red-500 font-bold ml-1" title="Wajib diisi">*</span>
                          )}
                        </label>
                        <textarea
                          rows={2}
                          value={chociIsian[k1] || ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            setChociIsian((prev) => ({ ...prev, [k1]: val }));
                            setLocalError(false);
                            setSubmitError(null);
                          }}
                          placeholder={isParent ? "Tuliskan kebiasaan anak 1 di sini..." : "Tuliskan kebiasaan 1 di sini..."}
                          className={`w-full text-xs sm:text-sm p-3.5 sm:p-4 rounded-2xl border-2 transition shadow-xs ${
                            localError && isRequired && !hasFilled
                              ? "border-red-400 bg-red-50/20 text-gray-800 placeholder:text-gray-400 focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-200"
                              : "border-purple-100 bg-white text-gray-800 placeholder:text-gray-400 focus:outline-none focus:border-[#561269] focus:ring-2 focus:ring-[#561269]/20"
                          }`}
                        />
                      </div>

                      {/* Kebiasaan 2 */}
                      <div className="space-y-1.5">
                        <label className="block text-xs sm:text-sm font-bold text-gray-900">
                          Kebiasaan 2:
                        </label>
                        <textarea
                          rows={2}
                          value={chociIsian[k2] || ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            setChociIsian((prev) => ({ ...prev, [k2]: val }));
                            setLocalError(false);
                            setSubmitError(null);
                          }}
                          placeholder={isParent ? "Tuliskan kebiasaan anak 2 di sini..." : "Tuliskan kebiasaan 2 di sini..."}
                          className="w-full text-xs sm:text-sm p-3.5 sm:p-4 rounded-2xl border-2 border-purple-100 bg-white text-gray-800 placeholder:text-gray-400 focus:outline-none focus:border-[#561269] focus:ring-2 focus:ring-[#561269]/20 transition shadow-xs"
                        />
                      </div>

                      {/* Kebiasaan 3 */}
                      <div className="space-y-1.5">
                        <label className="block text-xs sm:text-sm font-bold text-gray-900">
                          Kebiasaan 3:
                        </label>
                        <textarea
                          rows={2}
                          value={chociIsian[k3] || ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            setChociIsian((prev) => ({ ...prev, [k3]: val }));
                            setLocalError(false);
                            setSubmitError(null);
                          }}
                          placeholder={isParent ? "Tuliskan kebiasaan anak 3 di sini..." : "Tuliskan kebiasaan 3 di sini..."}
                          className="w-full text-xs sm:text-sm p-3.5 sm:p-4 rounded-2xl border-2 border-purple-100 bg-white text-gray-800 placeholder:text-gray-400 focus:outline-none focus:border-[#561269] focus:ring-2 focus:ring-[#561269]/20 transition shadow-xs"
                        />
                      </div>
                    </div>

                    <p className="text-xs text-gray-400 italic text-center pt-1">
                      *Tidak perlu mengisi semua kolom jika tidak ada kebiasaan lain untuk disebutkan. Kolom yang tidak relevan boleh dilewati.*
                    </p>
                  </div>
                );
              })()
            ) : isCHOCIPikiranStep ? (
              (() => {
                const isParent = isCHOCIParentSection;
                const p1 = isParent ? 67 : 29;
                const p2 = isParent ? 68 : 30;
                const p3 = isParent ? 69 : 31;
                const isRequired = isParent ? chociParentHasObsessionSymptoms : chociHasObsessionSymptoms;
                const hasFilled = Boolean(chociIsian[p1]?.trim() || chociIsian[p2]?.trim() || chociIsian[p3]?.trim());

                return (
                  <div className="space-y-6 animate-fadeIn">
                    <div className="text-center space-y-2">
                      <p className="text-xs sm:text-sm text-gray-400 font-medium">
                        {timeframeText}
                      </p>
                      <p className="text-sm sm:text-base text-gray-700 max-w-2xl mx-auto leading-relaxed font-medium">
                        {isParent
                          ? "Coba sebutkan 3 (tiga) pikiran paling mengganggu yang sering dimiliki anak Anda dan tidak bisa dihentikan. Misalnya, berpikir tentang menyakiti seseorang, atau memikirkan hal-hal buruk tentang Tuhan."
                          : "Sebutkan hingga 3 pikiran atau kekhawatiran paling mengganggu yang terus muncul di kepala kamu dan sulit untuk dihentikan. Misalnya, takut kotor atau kuman, takut terjadi hal buruk pada keluarga, atau perasaan bahwa segala sesuatu harus dilakukan dengan sempurna."}
                      </p>
                    </div>

                    <div className="space-y-5 pt-1">
                      {/* Pikiran 1 */}
                      <div className="space-y-1.5">
                        <label className="block text-xs sm:text-sm font-bold text-gray-900">
                          Pikiran 1 (paling mengganggu):
                          {isRequired && (
                            <span className="text-red-500 font-bold ml-1" title="Wajib diisi">*</span>
                          )}
                        </label>
                        <textarea
                          rows={2}
                          value={chociIsian[p1] || ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            setChociIsian((prev) => ({ ...prev, [p1]: val }));
                            setLocalError(false);
                            setSubmitError(null);
                          }}
                          placeholder={isParent ? "Tuliskan pikiran anak 1 di sini..." : "Tuliskan pikiran 1 di sini..."}
                          className={`w-full text-xs sm:text-sm p-3.5 sm:p-4 rounded-2xl border-2 transition shadow-xs ${
                            localError && isRequired && !hasFilled
                              ? "border-red-400 bg-red-50/20 text-gray-800 placeholder:text-gray-400 focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-200"
                              : "border-purple-100 bg-white text-gray-800 placeholder:text-gray-400 focus:outline-none focus:border-[#561269] focus:ring-2 focus:ring-[#561269]/20"
                          }`}
                        />
                      </div>

                      {/* Pikiran 2 */}
                      <div className="space-y-1.5">
                        <label className="block text-xs sm:text-sm font-bold text-gray-900">
                          Pikiran 2:
                        </label>
                        <textarea
                          rows={2}
                          value={chociIsian[p2] || ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            setChociIsian((prev) => ({ ...prev, [p2]: val }));
                            setLocalError(false);
                            setSubmitError(null);
                          }}
                          placeholder={isParent ? "Tuliskan pikiran anak 2 di sini..." : "Tuliskan pikiran 2 di sini..."}
                          className="w-full text-xs sm:text-sm p-3.5 sm:p-4 rounded-2xl border-2 border-purple-100 bg-white text-gray-800 placeholder:text-gray-400 focus:outline-none focus:border-[#561269] focus:ring-2 focus:ring-[#561269]/20 transition shadow-xs"
                        />
                      </div>

                      {/* Pikiran 3 */}
                      <div className="space-y-1.5">
                        <label className="block text-xs sm:text-sm font-bold text-gray-900">
                          Pikiran 3:
                        </label>
                        <textarea
                          rows={2}
                          value={chociIsian[p3] || ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            setChociIsian((prev) => ({ ...prev, [p3]: val }));
                            setLocalError(false);
                            setSubmitError(null);
                          }}
                          placeholder={isParent ? "Tuliskan pikiran anak 3 di sini..." : "Tuliskan pikiran 3 di sini..."}
                          className="w-full text-xs sm:text-sm p-3.5 sm:p-4 rounded-2xl border-2 border-purple-100 bg-white text-gray-800 placeholder:text-gray-400 focus:outline-none focus:border-[#561269] focus:ring-2 focus:ring-[#561269]/20 transition shadow-xs"
                        />
                      </div>
                    </div>

                    <p className="text-xs text-gray-400 italic text-center pt-1">
                      *Tidak perlu mengisi semua kolom jika tidak ada pikiran lain untuk disebutkan. Kolom yang tidak relevan boleh dilewati.*
                    </p>
                  </div>
                );
              })()
            ) : (
              <>
                <p className="text-xs sm:text-sm text-gray-400 font-medium text-center mb-2">
                  {timeframeText}
                </p>
                <h2 className="text-xl md:text-2xl font-bold text-gray-900 leading-snug md:leading-normal text-center mb-6 md:mb-8">
                  {currentQuestion.text}
                </h2>

                {/* Options */}
                <div className="flex flex-col gap-3">
                  {currentQuestion.options.map((opt, idx) => {
                    const isSelected = answers[currentIndex] === idx;
                    const displayLabel = cleanOptionText(opt, isMCMI);
                    return (
                      <button
                        key={idx}
                        disabled={isAdvancing || isSubmitting}
                        onClick={() => handleSelectOption(idx)}
                        className={`text-left w-full p-3.5 sm:p-4 rounded-xl border-2 transition-all duration-200 flex items-center gap-3.5 group cursor-pointer ${
                          isSelected 
                            ? "border-[#561269] bg-[#561269]/5 shadow-xs scale-[1.005]" 
                            : "border-gray-100 hover:border-[#561269]/30 hover:bg-gray-50/80"
                        }`}
                      >
                        <div className={`w-7 h-7 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors duration-200 font-bold text-xs ${
                          isSelected ? "border-[#561269] bg-[#561269] text-white" : "border-gray-300 text-gray-500 group-hover:border-[#561269]/50 group-hover:text-[#561269]"
                        }`}>
                          {String.fromCharCode(65 + idx)}
                        </div>
                        <span className={`text-sm sm:text-base font-medium leading-relaxed transition-colors duration-200 ${
                          isSelected ? "text-[#561269]" : "text-gray-700"
                        }`}>
                          {displayLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Khusus CATS butir 15 (index 14): Jika dijawab "Ya", sediakan kolom essay singkat untuk menyebutkan peristiwanya */}
                {isCATS && currentIndex === 14 && answers[14] === 1 && (
                  <div className="mt-4 animate-fadeIn space-y-1.5">
                    <label className="block text-xs font-semibold text-gray-700">
                      Sebutkan peristiwa tersebut:
                    </label>
                    <textarea
                      rows={2}
                      value={catsPeristiwaLainnya}
                      onChange={(e) => setCatsPeristiwaLainnya(e.target.value)}
                      placeholder="Contoh: Mengalami perundungan parah di lingkungan sekolah..."
                      className="w-full text-xs sm:text-sm p-3.5 rounded-xl border border-gray-200 bg-white text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#561269] focus:border-transparent transition shadow-2xs"
                    />
                  </div>
                )}
              </>
            )}
            
            {(showError || localError) && (
              <p className="text-red-500 text-xs sm:text-sm font-medium text-center mt-5 animate-pulse">
                {isCHOCIKebiasaanStep
                  ? (isCHOCIParentSection
                      ? "Mohon tuliskan minimal 1 kebiasaan anak yang paling mengganggu/menjengkelkan."
                      : "Mohon tuliskan minimal 1 kebiasaan yang paling mengganggu kamu.")
                  : isCHOCIPikiranStep
                  ? (isCHOCIParentSection
                      ? "Mohon tuliskan minimal 1 pikiran anak yang paling mengganggu."
                      : "Mohon tuliskan minimal 1 pikiran yang paling mengganggu kamu.")
                  : "Silakan pilih jawaban terlebih dahulu."}
              </p>
            )}

            {submitError && (
              <div className="mt-5 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm text-center flex flex-col items-center gap-2">
                <p className="font-semibold">{submitError}</p>
                <button
                  type="button"
                  onClick={handleFinish}
                  className="px-4 py-1.5 rounded-full bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition cursor-pointer"
                >
                  Coba Kirim Ulang
                </button>
              </div>
            )}
          </div>

          {/* Navigation Controls */}
          <div className="flex items-center justify-between gap-3 mt-auto pt-1">
            <button
              type="button"
              onClick={handleSafePrev}
              disabled={
                (isCHOCIDual &&
                  ((activeDualSection === "anak" && currentIndex === 0) ||
                    (activeDualSection === "ortu" && currentIndex === 38))) ||
                (!isCHOCIDual &&
                  currentIndex === 0 &&
                  !isAtFunctionalStep &&
                  !catsShowDistressPrompt &&
                  !catsShowZeroPTEComplete) ||
                isSubmitting ||
                isAdvancing
              }
              className={`px-5 py-2.5 sm:py-3 rounded-xl font-bold transition-all duration-200 text-xs sm:text-sm cursor-pointer ${
                (isCHOCIDual &&
                  ((activeDualSection === "anak" && currentIndex === 0) ||
                    (activeDualSection === "ortu" && currentIndex === 38))) ||
                (!isCHOCIDual &&
                  currentIndex === 0 &&
                  !isAtFunctionalStep &&
                  !catsShowDistressPrompt &&
                  !catsShowZeroPTEComplete)
                  ? "opacity-0 pointer-events-none"
                  : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50 hover:text-gray-900 shadow-xs"
              }`}
            >
              Sebelumnya
            </button>

            <button
              type="button"
              onClick={handlePrimaryButtonClick}
              disabled={isSubmitting || isAdvancing}
              className={`px-6 py-2.5 sm:py-3 rounded-xl font-extrabold transition-all duration-200 text-xs sm:text-sm flex items-center gap-2 bg-[#EAB308] hover:bg-[#CA8A04] text-gray-950 shadow-sm hover:shadow-md cursor-pointer ${
                isSubmitting || isAdvancing ? "opacity-80 cursor-not-allowed" : ""
              }`}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-gray-950" />
                  <span>Memproses...</span>
                </>
              ) : isCHOCIDual ? (
                activeDualSection === "anak" && currentIndex === 37 ? (
                  <span>Kirim Bagian Anak</span>
                ) : activeDualSection === "ortu" && currentIndex === 75 ? (
                  <span>Kirim Bagian Orang Tua</span>
                ) : (
                  <>
                    <span>Berikutnya</span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7"></path></svg>
                  </>
                )
              ) : isSelesaiButton ? (
                <span>Selesai</span>
              ) : catsShowDistressPrompt ? (
                <>
                  <span>Lanjut ke Pertanyaan Gejala</span>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7"></path></svg>
                </>
              ) : (
                <>
                  <span>Berikutnya</span>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7"></path></svg>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
