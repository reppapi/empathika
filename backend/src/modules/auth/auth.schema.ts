import { z } from "zod"

export const loginSchema = z.object({
  email: z.string().email({ message: "Format email tidak valid" }),
  password: z.string().min(1, { message: "Password wajib diisi" }),
  rememberMe: z.boolean().optional(),
})

export const biroInfoSchema = z.object({
  id: z.string(),
  nama_biro: z.string(),
  slug: z.string(),
  warna_tema: z.string().nullable().optional(),
  logoURI: z.string().nullable().optional(),
})

export const loginResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  data: z.object({
    user: z.object({
      id: z.string(),
      nama: z.string(),
      email: z.string(),
      role: z.string(),
      id_biro: z.string().nullable().optional(),
      biro: biroInfoSchema.nullable().optional(),
    }),
    accessToken: z.string(),
  }),
})

export const userProfileResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  data: z.object({
    user: z.object({
      id: z.string(),
      nama: z.string(),
      email: z.string(),
      role: z.string(),
      id_biro: z.string().nullable().optional(),
      biro: biroInfoSchema.nullable().optional(),
    }),
  }),
})

export type LoginInput = z.infer<typeof loginSchema>
export type LoginResponse = z.infer<typeof loginResponseSchema>
export type UserProfileResponse = z.infer<typeof userProfileResponseSchema>

export const setPasswordSchema = z.object({
  token: z.string().min(1, { message: "Token aktivasi wajib diisi" }),
  password: z.string().min(8, { message: "Password minimal 8 karakter" }),
})

export type SetPasswordInput = z.infer<typeof setPasswordSchema>

export const resendActivationSchema = z.object({
  accountId: z.string().min(1, { message: "ID Akun wajib diisi" }),
})

export const checkActivationQuerySchema = z.object({
  token: z.string().min(1, { message: "Token aktivasi wajib disertakan" }),
})

export type ResendActivationInput = z.infer<typeof resendActivationSchema>

export const googleLoginSchema = z.object({
  credential: z.string().min(1, { message: "Credential token Google wajib diisi" }),
  rememberMe: z.boolean().optional(),
})

export type GoogleLoginInput = z.infer<typeof googleLoginSchema>

export const forgotPasswordSchema = z.object({
  email: z.string().email({ message: "Format email tidak valid" }),
})

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>

export const resetPasswordSchema = z.object({
  token: z.string().min(1, { message: "Token reset wajib disertakan" }),
  password: z
    .string()
    .min(8, { message: "Kata sandi minimal 8 karakter" })
    .regex(/[a-z]/, { message: "Kata sandi harus mengandung huruf (a-z)" })
    .regex(/[0-9]/, { message: "Kata sandi harus mengandung angka (0-9)" }),
})

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>

