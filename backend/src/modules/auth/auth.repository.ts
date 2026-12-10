import type { PrismaClient } from "@prisma/client"

export class AuthRepository {
  constructor(private prisma: PrismaClient) {}

  async findByEmail(email: string) {
    const cleanEmail = email.trim().toLowerCase()
    return this.prisma.account.findFirst({
      where: {
        OR: [
          { email: { equals: cleanEmail, mode: "insensitive" } },
          { email: cleanEmail },
          { email },
        ],
      },
      include: {
        biro: true,
        owned_biro: true,
      },
    })
  }

  async findByEmailOrName(identifier: string) {
    const clean = identifier.trim().toLowerCase()
    return this.prisma.account.findFirst({
      where: {
        OR: [
          { email: { equals: clean, mode: "insensitive" } },
          { nama: { equals: clean, mode: "insensitive" } },
          { email: clean },
          { nama: clean },
        ],
      },
      include: {
        biro: true,
        owned_biro: true,
      },
    })
  }

  async findById(id: string) {
    return this.prisma.account.findUnique({
      where: { id },
      include: {
        biro: true,
        owned_biro: true,
      },
    })
  }

  async findByActivationToken(token: string) {
    return this.prisma.account.findUnique({
      where: { token_aktivasi: token },
      include: {
        biro: true,
        owned_biro: true,
      },
    })
  }

  async updatePasswordAndActivate(accountId: string, hashedPassword: string) {
    return this.prisma.account.update({
      where: { id: accountId },
      data: {
        password: hashedPassword,
        aktif: true,
      },
    })
  }

  async updateActivationToken(accountId: string, token: string, expiresAt: Date) {
    return this.prisma.account.update({
      where: { id: accountId },
      data: {
        token_aktivasi: token,
        token_aktivasi_exp: expiresAt,
      },
    })
  }

  async updatePasswordByReset(accountId: string, hashedPassword: string) {
    return this.prisma.account.update({
      where: { id: accountId },
      data: {
        password: hashedPassword,
        passwordChangedAt: new Date(),
        tokenVersion: { increment: 1 },
      },
    })
  }
}
