"use server";

import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword, signSession, getSession } from "@/lib/auth";
import { z } from "zod";

const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters long"),
});

const signUpSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters long"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters long"),
});

export async function loginAction(prevState: any, formData: FormData) {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  const validation = loginSchema.safeParse({ email, password });
  if (!validation.success) {
    return { success: false, error: validation.error.issues[0].message };
  }

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return { success: false, error: "Invalid email or password" };
    }

    const isValidPassword = await verifyPassword(password, user.password);
    if (!isValidPassword) {
      return { success: false, error: "Invalid email or password" };
    }

    // Sign session and set cookie
    const token = await signSession({
      userId: user.id,
      email: user.email,
      name: user.name,
    });

    const cookieStore = await cookies();
    cookieStore.set("session", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 7 * 24 * 60 * 60, // 7 days
      sameSite: "lax",
    });

    return { success: true };
  } catch (err: any) {
    console.error("Login error:", err);
    return { success: false, error: "An unexpected error occurred. Please try again." };
  }
}

export async function signUpAction(prevState: any, formData: FormData) {
  const name = formData.get("name") as string;
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;
  const confirmPassword = formData.get("confirmPassword") as string;

  if (password !== confirmPassword) {
    return { success: false, error: "Passwords do not match" };
  }

  const validation = signUpSchema.safeParse({ name, email, password });
  if (!validation.success) {
    return { success: false, error: validation.error.issues[0].message };
  }

  try {
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return { success: false, error: "An account with this email already exists" };
    }

    const passwordHash = await hashPassword(password);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: passwordHash,
      },
    });

    // Automatically log user in after signing up
    const token = await signSession({
      userId: user.id,
      email: user.email,
      name: user.name,
    });

    const cookieStore = await cookies();
    cookieStore.set("session", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 7 * 24 * 60 * 60, // 7 days
      sameSite: "lax",
    });

    return { success: true };
  } catch (err: any) {
    console.error("Sign up error:", err);
    return { success: false, error: "An error occurred while creating your account." };
  }
}

export async function logoutAction() {
  const cookieStore = await cookies();
  cookieStore.delete("session");
  return { success: true };
}

export async function updateUserAction(data: { name: string; email: string; currency?: string; password?: string }) {
  const session = await getSession();
  if (!session) {
    return { success: false, error: "Unauthorized" };
  }

  try {
    const updateData: any = {
      name: data.name,
      email: data.email,
      currency: data.currency || "USD",
    };

    if (data.password && data.password.trim()) {
      if (data.password.length < 6) {
        return { success: false, error: "Password must be at least 6 characters long" };
      }
      updateData.password = await hashPassword(data.password);
    }

    // Check if email is taken
    if (data.email !== session.email) {
      const existing = await prisma.user.findUnique({ where: { email: data.email } });
      if (existing) {
        return { success: false, error: "Email is already in use by another account" };
      }
    }

    const updatedUser = await prisma.user.update({
      where: { id: session.userId },
      data: updateData,
    });

    // Re-sign session
    const token = await signSession({
      userId: updatedUser.id,
      email: updatedUser.email,
      name: updatedUser.name,
    });

    const cookieStore = await cookies();
    cookieStore.set("session", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
      sameSite: "lax",
    });

    return { success: true };
  } catch (err: any) {
    console.error("Update profile error:", err);
    return { success: false, error: "Failed to update profile. Please try again." };
  }
}
