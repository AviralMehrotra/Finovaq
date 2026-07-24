import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import crypto from "crypto";

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-razorpay-signature");

    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

    // Signature Verification using HMAC SHA-256
    if (webhookSecret && signature) {
      const expectedSignature = crypto
        .createHmac("sha256", webhookSecret)
        .update(rawBody)
        .digest("hex");

      if (expectedSignature !== signature) {
        console.error("Razorpay webhook signature verification failed.");
        return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
      }
    }

    const payload = JSON.parse(rawBody);
    const event = payload.event;
    const entity = payload.payload?.payment?.entity || payload.payload?.subscription?.entity;

    const userId = entity?.notes?.userId;
    const email = entity?.email;

    if (!userId && !email) {
      console.warn("Razorpay webhook received without userId or email notes.");
      return NextResponse.json({ status: "ignored" }, { status: 200 });
    }

    // Identify user in database
    const user = await prisma.user.findFirst({
      where: userId ? { id: userId } : { email },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Process event types
    if (event === "payment.captured" || event === "subscription.charged") {
      await prisma.user.update({
        where: { id: user.id },
        data: {
          plan: "PRO",
          subscriptionStatus: "ACTIVE",
          razorpaySubscriptionId: entity?.subscription_id || entity?.id || `pay_${Date.now()}`,
        },
      });
      console.log(`Razorpay Webhook: Upgraded user ${user.email} to PRO.`);
    } else if (event === "subscription.cancelled" || event === "subscription.halted") {
      await prisma.user.update({
        where: { id: user.id },
        data: {
          plan: "FREE",
          subscriptionStatus: "CANCELLED",
        },
      });
      console.log(`Razorpay Webhook: Downgraded user ${user.email} to FREE.`);
    }

    return NextResponse.json({ status: "ok" }, { status: 200 });
  } catch (error: any) {
    console.error("Razorpay Webhook error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
