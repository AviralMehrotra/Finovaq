"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

// Helper: Require user session
async function requireAuth() {
  const session = await getSession();
  if (!session) {
    throw new Error("Unauthorized access. Please log in.");
  }
  return session.userId;
}

/**
 * Fetches all default system categories (userId == null)
 * AND the logged-in user's custom categories (userId == currentUserId).
 */
export async function getCategoriesAction() {
  try {
    const userId = await requireAuth();

    const categories = await prisma.category.findMany({
      where: {
        OR: [
          { userId: null },
          { userId },
        ],
      },
      orderBy: { name: "asc" },
    });

    return {
      success: true,
      categories: categories.map((c) => ({
        id: c.id,
        name: c.name,
        isCustom: Boolean(c.userId),
      })),
    };
  } catch (error: any) {
    console.error("Get categories error:", error);
    return { success: false, error: error.message || "Failed to load categories", categories: [] };
  }
}

/**
 * Creates a new custom category for the logged-in user.
 */
export async function createCustomCategoryAction(name: string) {
  try {
    const userId = await requireAuth();

    const trimmedName = name.trim();
    if (!trimmedName) {
      return { success: false, error: "Category name cannot be empty." };
    }

    // Check if category name already exists for this user or as a system category
    const existing = await prisma.category.findFirst({
      where: {
        name: { equals: trimmedName, mode: "insensitive" },
        OR: [{ userId: null }, { userId }],
      },
    });

    if (existing) {
      return { success: false, error: `Category "${trimmedName}" already exists.` };
    }

    const category = await prisma.category.create({
      data: {
        name: trimmedName,
        userId,
      },
    });

    revalidatePath("/expenses");
    revalidatePath("/transactions");
    revalidatePath("/settings");
    revalidatePath("/dashboard");
    revalidatePath("/insights");

    return { success: true, category };
  } catch (error: any) {
    console.error("Create category error:", error);
    return { success: false, error: error.message || "Failed to create category" };
  }
}

/**
 * Deletes a custom category created by the logged-in user.
 */
export async function deleteCustomCategoryAction(categoryId: string) {
  try {
    const userId = await requireAuth();

    const category = await prisma.category.findUnique({
      where: { id: categoryId },
    });

    if (!category || category.userId !== userId) {
      return { success: false, error: "Category not found or unauthorized to delete default category." };
    }

    await prisma.category.delete({
      where: { id: categoryId },
    });

    revalidatePath("/expenses");
    revalidatePath("/transactions");
    revalidatePath("/settings");
    revalidatePath("/dashboard");

    return { success: true };
  } catch (error: any) {
    console.error("Delete category error:", error);
    return { success: false, error: error.message || "Failed to delete category" };
  }
}
