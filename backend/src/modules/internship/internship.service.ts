import { InternshipRepository } from './internship.repository'
import type {
  CreateInternshipApplicationInput,
  CreateInternshipPositionInput,
  UpdateInternshipPositionInput,
} from './internship.schema'

export class InternshipService {
  constructor(private readonly repo: InternshipRepository) {}

  async getPositions(onlyOpen = false) {
    return this.repo.getPositions(onlyOpen)
  }

  async getPositionById(id: string, onlyOpen = false) {
    const pos = await this.repo.getPositionById(id)
    if (!pos || (onlyOpen && !pos.isOpen)) {
      throw new Error('Posisi internship tidak ditemukan atau sudah ditutup')
    }
    return pos
  }

  async createPosition(data: CreateInternshipPositionInput) {
    return this.repo.createPosition(data)
  }

  async updatePosition(id: string, data: UpdateInternshipPositionInput) {
    return this.repo.updatePosition(id, data)
  }

  async togglePositionStatus(id: string) {
    return this.repo.togglePositionStatus(id)
  }

  async deletePosition(id: string) {
    await this.repo.deletePosition(id)
  }

  async syncAllPositions(positions: CreateInternshipPositionInput[]) {
    return this.repo.syncAllPositions(positions)
  }

  async getApplications() {
    return this.repo.getApplications()
  }

  async getApplicationById(id: string) {
    const app = await this.repo.getApplicationById(id)
    if (!app) throw new Error('Lamaran internship tidak ditemukan')
    return app
  }

  async createApplication(data: CreateInternshipApplicationInput) {
    const pos = await this.repo.getPositionById(data.positionId)
    if (!pos || !pos.isOpen) {
      throw new Error('Posisi internship tidak ditemukan atau sudah ditutup')
    }

    const recentDuplicate = await this.repo.findRecentApplicationByEmailAndPosition(
      data.email,
      data.positionId,
      24
    )
    if (recentDuplicate) {
      throw new Error(
        'Email ini sudah mengirimkan lamaran untuk posisi tersebut dalam 24 jam terakhir.'
      )
    }

    return this.repo.createApplication({
      ...data,
      positionTitle: pos.judul || data.positionTitle,
    })
  }

  async updateApplicationStatus(id: string, status: string, catatanAdmin?: string | null) {
    return this.repo.updateApplicationStatus(id, status, catatanAdmin)
  }

  async deleteApplication(id: string) {
    await this.repo.deleteApplication(id)
  }
}
