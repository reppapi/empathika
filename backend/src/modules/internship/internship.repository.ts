import { Prisma, type PrismaClient } from '@prisma/client'
import type {
  CreateInternshipApplicationInput,
  CreateInternshipPositionInput,
  UpdateInternshipPositionInput,
} from './internship.schema'

function normalizeJsonArray(value: unknown): any[] {
  if (Array.isArray(value)) return value
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

function formatPosition<
  T extends { responsibilities: unknown; qualifications: unknown; questions: unknown }
>(row: T) {
  return {
    ...row,
    responsibilities: normalizeJsonArray(row.responsibilities),
    qualifications: normalizeJsonArray(row.qualifications),
    questions: normalizeJsonArray(row.questions),
  }
}

function formatApplication<T extends { jawaban: unknown }>(row: T) {
  return {
    ...row,
    jawaban: normalizeJsonArray(row.jawaban),
  }
}

export class InternshipRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async getPositions(onlyOpen = false) {
    const rows = await this.prisma.internshipPosition.findMany({
      where: onlyOpen ? { isOpen: true } : undefined,
      orderBy: { createdAt: 'desc' },
    })
    return rows.map(formatPosition)
  }

  async getPositionById(id: string) {
    const row = await this.prisma.internshipPosition.findUnique({ where: { id } })
    return row ? formatPosition(row) : null
  }

  async createPosition(
    data: CreateInternshipPositionInput,
    tx: Prisma.TransactionClient | PrismaClient = this.prisma
  ) {
    const id = data.id || `intern-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    const row = await tx.internshipPosition.create({
      data: {
        id,
        judul: data.judul,
        divisi: data.divisi || null,
        durasi: data.durasi,
        lokasi: data.lokasi,
        workMode: data.workMode,
        kompensasi: data.kompensasi,
        deadline: data.deadline,
        deskripsi: data.deskripsi || null,
        responsibilities: (data.responsibilities || []) as Prisma.InputJsonValue,
        qualifications: (data.qualifications || []) as Prisma.InputJsonValue,
        questions: (data.questions || []) as Prisma.InputJsonValue,
        applyUrl: data.applyUrl,
        isOpen: data.isOpen !== undefined ? Boolean(data.isOpen) : true,
      },
    })
    return formatPosition(row)
  }

  async updatePosition(id: string, data: UpdateInternshipPositionInput) {
    const current = await this.getPositionById(id)
    if (!current) throw new Error('Posisi internship tidak ditemukan')

    const row = await this.prisma.internshipPosition.update({
      where: { id },
      data: {
        judul: data.judul ?? current.judul,
        divisi: data.divisi !== undefined ? data.divisi : current.divisi,
        durasi: data.durasi ?? current.durasi,
        lokasi: data.lokasi ?? current.lokasi,
        workMode: data.workMode ?? current.workMode,
        kompensasi: data.kompensasi ?? current.kompensasi,
        deadline: data.deadline ?? current.deadline,
        deskripsi: data.deskripsi !== undefined ? data.deskripsi : current.deskripsi,
        responsibilities: (data.responsibilities ?? current.responsibilities) as Prisma.InputJsonValue,
        qualifications: (data.qualifications ?? current.qualifications) as Prisma.InputJsonValue,
        questions: (data.questions ?? current.questions) as Prisma.InputJsonValue,
        applyUrl: data.applyUrl ?? current.applyUrl,
        isOpen: data.isOpen !== undefined ? Boolean(data.isOpen) : current.isOpen,
      },
    })
    return formatPosition(row)
  }

  async togglePositionStatus(id: string) {
    const current = await this.getPositionById(id)
    if (!current) throw new Error('Posisi internship tidak ditemukan')

    const row = await this.prisma.internshipPosition.update({
      where: { id },
      data: { isOpen: !current.isOpen },
    })
    return formatPosition(row)
  }

  async deletePosition(id: string) {
    return this.prisma.internshipPosition.delete({ where: { id } })
  }

  async syncAllPositions(positions: CreateInternshipPositionInput[]) {
    return this.prisma.$transaction(async (tx) => {
      await tx.internshipPosition.deleteMany()
      const created = []
      for (const pos of positions) {
        created.push(await this.createPosition(pos, tx))
      }
      return created
    })
  }

  async getApplications() {
    const rows = await this.prisma.internshipApplication.findMany({
      orderBy: { createdAt: 'desc' },
    })
    return rows.map(formatApplication)
  }

  async getApplicationById(id: string) {
    const row = await this.prisma.internshipApplication.findUnique({ where: { id } })
    return row ? formatApplication(row) : null
  }

  async findRecentApplicationByEmailAndPosition(
    email: string,
    positionId: string,
    withinHours = 24
  ) {
    const cutoff = new Date(Date.now() - withinHours * 60 * 60 * 1000)
    const row = await this.prisma.internshipApplication.findFirst({
      where: {
        positionId,
        email: { equals: email.trim(), mode: 'insensitive' },
        createdAt: { gte: cutoff },
      },
      orderBy: { createdAt: 'desc' },
    })
    return row ? formatApplication(row) : null
  }

  async createApplication(data: CreateInternshipApplicationInput) {
    const id = `app-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    const row = await this.prisma.internshipApplication.create({
      data: {
        id,
        positionId: data.positionId,
        positionTitle: data.positionTitle,
        nama: data.nama,
        email: data.email,
        telepon: data.telepon,
        universitas: data.universitas,
        jurusan: data.jurusan || null,
        semester: data.semester || null,
        cvUrl: data.cvUrl,
        portfolioUrl: data.portfolioUrl || null,
        jawaban: (data.jawaban || []) as Prisma.InputJsonValue,
        status: 'MENUNGGU',
      },
    })
    return formatApplication(row)
  }

  async updateApplicationStatus(id: string, status: string, catatanAdmin?: string | null) {
    const current = await this.getApplicationById(id)
    if (!current) throw new Error('Lamaran internship tidak ditemukan')

    const row = await this.prisma.internshipApplication.update({
      where: { id },
      data: {
        status,
        catatanAdmin: catatanAdmin !== undefined ? catatanAdmin : current.catatanAdmin,
      },
    })
    return formatApplication(row)
  }

  async deleteApplication(id: string) {
    return this.prisma.internshipApplication.delete({ where: { id } })
  }
}
