import bcrypt from "bcrypt";
import prisma from "../../lib/prisma";
import type {
  ChangePasswordInput,
  UpdateProfileInput,
} from "./user.schema";

export async function getUserProfile(userId: number) {
  return prisma.user.findUnique({
    where: {
      id: userId,
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

export async function updateUserProfile(
  userId: number,
  data: UpdateProfileInput,
) {
  const existingUser = await prisma.user.findFirst({
    where: {
      phone: data.phone,
      NOT: {
        id: userId,
      },
    },
  });

  if (existingUser) {
    throw new Error("PHONE_ALREADY_EXISTS");
  }

  return prisma.user.update({
    where: {
      id: userId,
    },
    data: {
      fullName: data.fullName,
      phone: data.phone,
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

export async function changeUserPassword(
  userId: number,
  data: ChangePasswordInput,
) {
  const user = await prisma.user.findUnique({
    where: {
      id: userId,
    },
    select: {
      id: true,
      password: true,
    },
  });

  if (!user) {
    throw new Error("USER_NOT_FOUND");
  }

  const passwordMatches = await bcrypt.compare(
    data.currentPassword,
    user.password,
  );

  if (!passwordMatches) {
    throw new Error("INVALID_CURRENT_PASSWORD");
  }

  const hashedPassword = await bcrypt.hash(data.newPassword, 12);

  await prisma.user.update({
    where: {
      id: userId,
    },
    data: {
      password: hashedPassword,
    },
  });
}