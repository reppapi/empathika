"use client"

import { Suspense, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Mail, ArrowLeft, CheckCircle2, AlertCircle } from "lucide-react"
import { authService } from "@/services/auth.service"

function LupaSandiContent() {
  const searchParams = useSearchParams()
  const initialEmail = searchParams.get("email") || ""

  const [email, setEmail] = useState(initialEmail)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [successMessage, setSuccessMessage] = useState("")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setSuccessMessage("")

    const trimmed = email.trim()
    if (!trimmed) {
      setError("Alamat email wajib diisi.")
      return
    }

    setLoading(true)
    try {
      const res = await authService.forgotPassword(trimmed)
      setSuccessMessage(
        res.message || "Jika email terdaftar, tautan atur ulang kata sandi telah dikirim ke email Anda."
      )
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Gagal memproses permintaan. Silakan coba kembali."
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

        <h1 className="text-2xl font-bold text-gray-900 mb-2">Lupa Kata Sandi</h1>
        <p className="text-sm text-gray-600 mb-6 leading-relaxed">
          Masukkan alamat email yang terdaftar pada akun Anda. Kami akan mengirimkan tautan untuk mengatur ulang kata sandi.
        </p>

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
            <p className="text-xs text-gray-500">
              Silakan periksa kotak masuk atau folder spam email Anda. Tautan berlaku selama 30 menit.
            </p>
            <Link
              href="/login"
              className="block w-full text-center rounded-lg bg-[#561269] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 transition-opacity"
            >
              Kembali ke Halaman Masuk
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="email" className="block text-sm font-semibold text-gray-800">
                Alamat Email
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  required
                  className="w-full rounded-lg border border-gray-300 bg-white pl-10 pr-4 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#561269] focus:outline-none focus:ring-1 focus:ring-[#561269]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#561269] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 transition-opacity disabled:opacity-60"
            >
              {loading ? "Mengirim Tautan..." : "Kirim Tautan Atur Ulang"}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

export default function LupaSandiPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-gray-50 flex items-center justify-center text-sm text-gray-500">Memuat...</div>}>
      <LupaSandiContent />
    </Suspense>
  )
}
