"use client"

import { Suspense, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Lock, Eye, EyeOff, CheckCircle2, AlertCircle, ArrowLeft } from "lucide-react"
import { authService } from "@/services/auth.service"

function ResetPasswordContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams.get("token") || ""

  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [successMessage, setSuccessMessage] = useState("")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setSuccessMessage("")

    if (!token) {
      setError("Tautan atur ulang kata sandi tidak valid atau tidak lengkap.")
      return
    }
    if (password.length < 8) {
      setError("Kata sandi baru minimal harus terdiri dari 8 karakter.")
      return
    }
    if (!/[a-z]/.test(password)) {
      setError("Kata sandi baru harus mengandung huruf (a-z).")
      return
    }
    if (!/[0-9]/.test(password)) {
      setError("Kata sandi baru harus mengandung angka (0-9).")
      return
    }
    if (password !== confirmPassword) {
      setError("Konfirmasi kata sandi tidak sesuai.")
      return
    }

    setLoading(true)
    try {
      const res = await authService.resetPassword(token, password)
      setSuccessMessage(
        res.message || "Kata sandi berhasil diperbarui. Silakan masuk menggunakan kata sandi baru Anda."
      )
      setTimeout(() => {
        router.push("/login")
      }, 2500)
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Gagal mengatur ulang kata sandi. Tautan mungkin sudah kedaluwarsa."
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white border border-gray-200 rounded-xl shadow-sm p-8">
        <div className="mb-6">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Halaman Masuk
          </Link>
        </div>

        <h1 className="text-2xl font-bold text-gray-900 mb-2">Atur Ulang Kata Sandi</h1>
        <p className="text-sm text-gray-600 mb-6 leading-relaxed">
          Silakan masukkan kata sandi baru untuk akun Empathika Anda.
        </p>

        {!token && !successMessage && (
          <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>Tautan atur ulang kata sandi tidak ditemukan. Silakan ajukan permintaan baru.</span>
          </div>
        )}

        {error && (
          <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successMessage ? (
          <div className="space-y-5">
            <div className="flex items-start gap-2.5 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{successMessage}</span>
            </div>
            <Link
              href="/login"
              className="block w-full text-center rounded-lg bg-[#561269] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 transition-opacity"
            >
              Masuk Sekarang
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="password" className="block text-sm font-semibold text-gray-800">
                Kata Sandi Baru
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  required
                  className="w-full rounded-lg border border-gray-300 bg-white pl-10 pr-10 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#561269] focus:outline-none focus:ring-1 focus:ring-[#561269]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-gray-400 hover:text-gray-600"
                  aria-label="Tampilkan kata sandi"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <ul className="mt-2 space-y-1 text-xs">
                <li className={password.length >= 8 ? "text-emerald-600 font-medium" : "text-gray-500"}>
                  Minimal 8 karakter
                </li>
                <li className={/[a-z]/.test(password) ? "text-emerald-600 font-medium" : "text-gray-500"}>
                  Mengandung huruf (a-z)
                </li>
                <li className={/[0-9]/.test(password) ? "text-emerald-600 font-medium" : "text-gray-500"}>
                  Mengandung angka (0-9)
                </li>
                <li className={/[A-Z]/.test(password) && /[^A-Za-z0-9]/.test(password) ? "text-emerald-600 font-medium" : "text-gray-500"}>
                  Huruf besar &amp; simbol (opsional)
                </li>
              </ul>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="confirmPassword" className="block text-sm font-semibold text-gray-800">
                Konfirmasi Kata Sandi Baru
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  id="confirmPassword"
                  type={showConfirm ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi baru"
                  required
                  className="w-full rounded-lg border border-gray-300 bg-white pl-10 pr-10 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#561269] focus:outline-none focus:ring-1 focus:ring-[#561269]"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-gray-400 hover:text-gray-600"
                  aria-label="Tampilkan konfirmasi kata sandi"
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !token}
              className="w-full rounded-lg bg-[#561269] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 transition-opacity disabled:opacity-60"
            >
              {loading ? "Menyimpan..." : "Simpan Kata Sandi Baru"}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-gray-50 flex items-center justify-center text-sm text-gray-500">Memuat...</div>}>
      <ResetPasswordContent />
    </Suspense>
  )
}
