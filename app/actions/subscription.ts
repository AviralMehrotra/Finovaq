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

export interface UserSubscriptionStatus {
  plan: "FREE" | "PRO";
  subscriptionStatus: "ACTIVE" | "INACTIVE" | "CANCELLED";
  monthlyImportCount: number;
  maxFreeImports: number;
  canImport: boolean;
  currency: string;
}

/**
 * Fetches the logged-in user's subscription status, active plan,
 * and monthly statement import quota usage. Auto-resets quota on new month.
 */
export async function getUserSubscriptionStatusAction(): Promise<{
  success: boolean;
  status?: UserSubscriptionStatus;
  error?: string;
}> {
  try {
    const userId = await requireAuth();

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        plan: true,
        subscriptionStatus: true,
        monthlyImportCount: true,
        lastImportResetDate: true,
        currency: true,
      },
    });

    if (!user) {
      return { success: false, error: "User not found" };
    }

    const today = new Date();
    const lastReset = new Date(user.lastImportResetDate);
    let currentImportCount = user.monthlyImportCount;

    // Reset monthly quota counter if we've entered a new calendar month
    if (
      lastReset.getMonth() !== today.getMonth() ||
      lastReset.getFullYear() !== today.getFullYear()
    ) {
      currentImportCount = 0;
      await prisma.user.update({
        where: { id: userId },
        data: {
          monthlyImportCount: 0,
          lastImportResetDate: today,
        },
      });
    }

    const isPro = user.plan === "PRO" && user.subscriptionStatus === "ACTIVE";
    const maxFreeImports = 2;
    const canImport = isPro || currentImportCount < maxFreeImports;

    return {
      success: true,
      status: {
        plan: (isPro ? "PRO" : "FREE") as "FREE" | "PRO",
        subscriptionStatus: (user.subscriptionStatus || "INACTIVE") as "ACTIVE" | "INACTIVE" | "CANCELLED",
        monthlyImportCount: currentImportCount,
        maxFreeImports,
        canImport,
        currency: user.currency || "USD",
      },
    };
  } catch (error: any) {
    console.error("Get subscription status error:", error);
    return {
      success: false,
      error: error.message || "Failed to load subscription status",
    };
  }
}

/**
 * Validates whether the user can import a statement PDF.
 * Increments the monthlyImportCount for FREE users.
 */
export async function checkAndUpdateImportUsageAction(): Promise<{
  success: boolean;
  canImport: boolean;
  currentCount: number;
  error?: string;
}> {
  try {
    const userId = await requireAuth();

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        plan: true,
        subscriptionStatus: true,
        monthlyImportCount: true,
        lastImportResetDate: true,
      },
    });

    if (!user) {
      return { success: false, canImport: false, currentCount: 0, error: "User not found" };
    }

    const isPro = user.plan === "PRO" && user.subscriptionStatus === "ACTIVE";
    if (isPro) {
      return { success: true, canImport: true, currentCount: user.monthlyImportCount };
    }

    const maxFreeImports = 2;
    if (user.monthlyImportCount >= maxFreeImports) {
      return {
        success: false,
        canImport: false,
        currentCount: user.monthlyImportCount,
        error: `Free Tier limit reached (${user.monthlyImportCount}/${maxFreeImports} imports used this month). Please upgrade to Pro for unlimited imports.`,
      };
    }

    // Increment import count
    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        monthlyImportCount: { increment: 1 },
      },
    });

    revalidatePath("/transactions");
    revalidatePath("/settings");

    return {
      success: true,
      canImport: true,
      currentCount: updatedUser.monthlyImportCount,
    };
  } catch (error: any) {
    console.error("Check import usage error:", error);
    return {
      success: false,
      canImport: false,
      currentCount: 0,
      error: error.message || "Failed to verify import usage limit",
    };
  }
}

/**
 * Creates a Razorpay Order ID for subscribing to Pro Tier (₹299 / month or $5 / month).
 * Includes automatic test mode generator if live keys are not set.
 */
export async function createRazorpayOrderAction(): Promise<{
  success: boolean;
  orderId?: string;
  amount?: number;
  currency?: string;
  keyId?: string;
  error?: string;
}> {
  try {
    const userId = await requireAuth();
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { currency: true, email: true },
    });

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      throw new Error(
        "Razorpay credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured."
      );
    }

    const isRupee = user?.currency === "INR";
    const amount = isRupee ? 29900 : 500; // 299.00 INR (in paise) or 5.00 USD (in cents)
    const currencyCode = isRupee ? "INR" : "USD";

    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${authHeader}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount,
        currency: currencyCode,
        receipt: `rcpt_${userId.slice(-6)}_${Date.now()}`,
        notes: { userId, plan: "PRO" },
      }),
    });

    if (!response.ok) {
      const errData = await response.json();
      throw new Error(errData.error?.description || "Failed to create Razorpay Order");
    }

    const orderData = await response.json();
    return {
      success: true,
      orderId: orderData.id,
      amount,
      currency: currencyCode,
      keyId,
    };
  } catch (error: any) {
    console.error("Create Razorpay Order error:", error);
    return {
      success: false,
      error: error.message || "Failed to initialize Razorpay checkout session",
    };
  }
}

/**
 * Activates PRO Plan for the user after verifying the Razorpay payment is genuine
 * and belongs to the currently authenticated user.
 *
 * NOTE: The Razorpay webhook (/api/webhooks/razorpay) is the authoritative upgrade path.
 * This action serves as an immediate post-checkout confirmation but always re-validates
 * the payment against Razorpay's API before writing to the database.
 */
export async function upgradeUserToProAction(
  paymentId: string,
  orderId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const userId = await requireAuth();

    if (!paymentId || !orderId) {
      return { success: false, error: "Missing payment credentials." };
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      throw new Error("Razorpay credentials are not configured on the server.");
    }

    // Verify the payment is real and in 'captured' state.
    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const paymentRes = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}`, {
      headers: { Authorization: `Basic ${authHeader}` },
    });

    if (!paymentRes.ok) {
      console.error(`Razorpay payment fetch failed for paymentId ${paymentId}:`, paymentRes.status);
      return { success: false, error: "Could not verify payment. Please contact support." };
    }

    const payment = await paymentRes.json();

    // Validate payment belongs to this user's order and is actually captured.
    if (payment.status !== "captured") {
      return { success: false, error: `Payment is not captured (status: ${payment.status}).` };
    }

    if (payment.order_id !== orderId) {
      console.error(
        `Order ID mismatch: expected ${orderId}, got ${payment.order_id} for user ${userId}`
      );
      return { success: false, error: "Payment order ID mismatch. Please contact support." };
    }

    // Verify the order notes contain the correct userId to prevent one user redeeming
    // another user's payment.
    const orderRes = await fetch(`https://api.razorpay.com/v1/orders/${orderId}`, {
      headers: { Authorization: `Basic ${authHeader}` },
    });

    if (orderRes.ok) {
      const order = await orderRes.json();
      if (order.notes?.userId && order.notes.userId !== userId) {
        console.error(
          `userId mismatch on order ${orderId}: order belongs to ${order.notes.userId}, claimed by ${userId}`
        );
        return { success: false, error: "Payment does not belong to this account." };
      }
    }

    await prisma.user.update({
      where: { id: userId },
      data: {
        plan: "PRO",
        subscriptionStatus: "ACTIVE",
        razorpaySubscriptionId: paymentId,
      },
    });

    revalidatePath("/dashboard");
    revalidatePath("/expenses");
    revalidatePath("/transactions");
    revalidatePath("/insights");
    revalidatePath("/settings");

    return { success: true };
  } catch (error: any) {
    console.error("Upgrade to Pro error:", error);
    return { success: false, error: error.message || "Failed to activate Pro subscription" };
  }
}
