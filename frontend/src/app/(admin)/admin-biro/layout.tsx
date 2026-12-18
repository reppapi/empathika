"use client"

import { useState, useEffect } from "react"
import { usePathname } from "next/navigation"
import SidebarBiro from "@/components/layout/SidebarBiro"
import AdminNavbar from "@/components/layout/AdminNavbar"
import { useAuthStore } from "@/store/authStore"
import { biroAdminService } from "@/services/biro.service"

import { AuthGuard } from "@/components/shared/AuthGuard"

export default function AdminBiroLayout({ children }: { children: React.ReactNode }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const pathname = usePathname()
  const { user } = useAuthStore()
  const [biroName, setBiroName] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const cached = localStorage.getItem("biro_name")
      if (cached) return cached
    }
    return user?.name || ""
  })
  const [biroColor, setBiroColor] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const cached = localStorage.getItem("biro_theme_color") || sessionStorage.getItem("biro_theme_color")
      if (cached) return cached
    }
    return "#561269"
  })
  const [biroLogo, setBiroLogo] = useState<string | null>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("biro_logo") || null
    }
    return null
  })

  useEffect(() => {
    let isMounted = true
    if (user?.name && !biroName) {
      setBiroName(user.name)
    }

    const loadBiroData = () => {
      biroAdminService
        .getMyAccount()
        .then((res) => {
          if (!isMounted || !res?.data) return
          const beBiro = (res.data as any).owned_biro?.[0] || res.data.biro
          if (beBiro?.nama_biro) {
            setBiroName(beBiro.nama_biro)
            if (typeof window !== "undefined") {
              localStorage.setItem("biro_name", beBiro.nama_biro)
            }
          } else if (res.data.nama) {
            setBiroName(res.data.nama)
            if (typeof window !== "undefined") {
              localStorage.setItem("biro_name", res.data.nama)
            }
          }
          if (beBiro?.warna_tema) {
            setBiroColor(beBiro.warna_tema)
            if (typeof window !== "undefined") {
              localStorage.setItem("biro_theme_color", beBiro.warna_tema)
              sessionStorage.setItem("biro_theme_color", beBiro.warna_tema)
            }
          }
          if (beBiro?.logoURI) {
            setBiroLogo(beBiro.logoURI)
            if (typeof window !== "undefined") {
              localStorage.setItem("biro_logo", beBiro.logoURI)
            }
          } else if (beBiro) {
            setBiroLogo(null)
            if (typeof window !== "undefined") {
              localStorage.removeItem("biro_logo")
            }
          }
        })
        .catch((err) => {
          console.error("AdminBiroLayout: Gagal memuat data akun biro dari backend:", err)
        })
    }

    loadBiroData()

    const handleUpdated = () => {
      loadBiroData()
    }
    window.addEventListener("biro_profile_updated", handleUpdated)

    return () => {
      isMounted = false
      window.removeEventListener("biro_profile_updated", handleUpdated)
    }
  }, [user])

  // Terapkan tema warna biro ke seluruh halaman portal admin biro
  useEffect(() => {
    if (typeof document !== "undefined" && biroColor) {
      document.documentElement.style.setProperty("--biro-theme-color", biroColor)
      document.documentElement.setAttribute("data-biro-theme", "true")
    }
    return () => {
      // Hapus hanya jika pengguna bernavigasi KELUAR dari portal admin biro
      if (typeof window !== "undefined" && !window.location.pathname.startsWith("/admin-biro")) {
        document.documentElement.style.removeProperty("--biro-theme-color")
        document.documentElement.removeAttribute("data-biro-theme")
      }
    }
  }, [biroColor])

  // Menentukan judul navbar berdasarkan URL
  let pageTitle = "Ringkasan Operasional"
  if (pathname === "/admin-biro") pageTitle = "Ringkasan Operasional"
  else if (pathname?.startsWith("/admin-biro/jadwal")) pageTitle = "Jadwal Konsultasi"
  else if (pathname?.startsWith("/admin-biro/transaksi")) pageTitle = "Riwayat Transaksi & Pembayaran"
  else if (pathname?.startsWith("/admin-biro/psikotes")) pageTitle = "Data Klien Psikotes"
  else if (pathname?.startsWith("/admin-biro/pengaturan-akun")) pageTitle = "Pengaturan Akun Tenant"
  else if (pathname?.startsWith("/admin-biro/profile")) pageTitle = "Pengaturan Profil Tenant"

  return (
    <AuthGuard allowedRoles={["BIRO"]}>
      <div 
        className="min-h-screen bg-[#FBFBFC] font-poppins text-gray-800 flex"
        data-biro-theme="true"
        style={{ "--biro-theme-color": biroColor } as React.CSSProperties}
      >
        {/* 1. Sidebar Navigasi Biro */}
        <SidebarBiro
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
          biroName={biroName}
          biroColor={biroColor}
          biroLogo={biroLogo}
        />

        {/* 2. Area Konten Kanan */}
        <div className="flex-1 lg:ml-[280px] flex flex-col min-w-0 w-full transition-all duration-300">
          {/* Top Header Navbar */}
          <AdminNavbar
            title={pageTitle}
            adminName="Admin Tenant"
            subtitle="Mitra Tenant"
            onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
          />

          {/* Banner Keterangan Naungan Biro */}
          <div className="bg-amber-50/80 border-b border-amber-200/60 px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-amber-900">
              <span className="flex h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
              <p>
                Mode <strong>Akses Admin Tenant</strong> — Terintegrasi dengan sistem pusat Empathika
              </p>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-[11px] font-semibold text-amber-800">
              Mitra Tenant
            </span>
          </div>

          {/* Konten Halaman */}
          <main className="flex-1 p-4 sm:p-6 md:p-8">
            {children}
          </main>

          {/* Footer */}
          <footer className="border-t border-gray-200/80 bg-white py-4 px-6 sm:px-8 text-xs text-gray-500 flex flex-col sm:flex-row items-center justify-between gap-1">
            <p>© {new Date().getFullYear()} Empathika x Tenant Mitra. All rights reserved.</p>
            <p className="text-gray-400 font-medium">Tenant Dashboard Management System</p>
          </footer>
        </div>
      </div>
    </AuthGuard>
  )
}

