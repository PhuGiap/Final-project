import type { Response } from "express";
import {
  changePasswordSchema,
  updateProfileSchema,
} from "./user.schema";
import {
  changeUserPassword,
  getUserProfile,
  updateUserProfile,
} from "./user.service";
import type { AuthenticatedRequest } from "../../middlewares/auth.middleware";

export async function getMe(
  req: AuthenticatedRequest,
  res: Response,
) {
  if (!req.userId) {
    return res.status(401).json({
      success: false,
      message: "Bạn chưa đăng nhập.",
    });
  }

  try {
    const user = await getUserProfile(req.userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy tài khoản.",
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        user,
      },
    });
  } catch (error) {
    console.error("Get profile error:", error);

    return res.status(500).json({
      success: false,
      message: "Không thể lấy thông tin tài khoản.",
    });
  }
}

export async function updateMe(
  req: AuthenticatedRequest,
  res: Response,
) {
  if (!req.userId) {
    return res.status(401).json({
      success: false,
      message: "Bạn chưa đăng nhập.",
    });
  }

  const result = updateProfileSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      success: false,
      message: "Dữ liệu cập nhật không hợp lệ.",
      errors: result.error.flatten().fieldErrors,
    });
  }

  try {
    const user = await updateUserProfile(
      req.userId,
      result.data,
    );

    return res.status(200).json({
      success: true,
      message: "Cập nhật thông tin thành công.",
      data: {
        user,
      },
    });
  } catch (error) {
    console.error("Update profile error:", error);

    if (
      error instanceof Error &&
      error.message === "PHONE_ALREADY_EXISTS"
    ) {
      return res.status(409).json({
        success: false,
        message: "Số điện thoại đã được sử dụng.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Không thể cập nhật thông tin tài khoản.",
    });
  }
}

export async function changePassword(
  req: AuthenticatedRequest,
  res: Response,
) {
  if (!req.userId) {
    return res.status(401).json({
      success: false,
      message: "Bạn chưa đăng nhập.",
    });
  }

  const result = changePasswordSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      success: false,
      message: "Dữ liệu đổi mật khẩu không hợp lệ.",
      errors: result.error.flatten().fieldErrors,
    });
  }

  try {
    await changeUserPassword(req.userId, result.data);

    return res.status(200).json({
      success: true,
      message: "Đổi mật khẩu thành công.",
    });
  } catch (error) {
    console.error("Change password error:", error);

    if (
      error instanceof Error &&
      error.message === "INVALID_CURRENT_PASSWORD"
    ) {
      return res.status(401).json({
        success: false,
        message: "Mật khẩu hiện tại không đúng.",
      });
    }

    if (
      error instanceof Error &&
      error.message === "USER_NOT_FOUND"
    ) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy tài khoản.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Không thể đổi mật khẩu.",
    });
  }
}