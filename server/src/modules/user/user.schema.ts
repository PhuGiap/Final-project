import { z } from "zod";

export const updateProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Họ và tên phải có ít nhất 2 ký tự."),

  phone: z
    .string()
    .trim()
    .regex(
      /^(0|\+84)(3|5|7|8|9)[0-9]{8}$/,
      "Số điện thoại không hợp lệ.",
    ),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z
    .string()
    .min(1, "Vui lòng nhập mật khẩu hiện tại."),

  newPassword: z
    .string()
    .min(8, "Mật khẩu mới phải có ít nhất 8 ký tự.")
    .regex(/[A-Z]/, "Mật khẩu mới phải có ít nhất 1 chữ hoa.")
    .regex(/[a-z]/, "Mật khẩu mới phải có ít nhất 1 chữ thường.")
    .regex(/[0-9]/, "Mật khẩu mới phải có ít nhất 1 chữ số."),
});

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;