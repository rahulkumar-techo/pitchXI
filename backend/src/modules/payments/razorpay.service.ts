import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../common/errors/app-error.js';

export function verifyRazorpayPaymentSignature(input: {
  orderId: string;
  paymentId: string;
  signature: string;
  secret: string;
}): boolean {
  const expected = crypto
    .createHmac('sha256', input.secret)
    .update(`${input.orderId}|${input.paymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(input.signature.trim(), 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export function verifyRazorpayWebhookSignature(rawBody: Buffer, signature: string, webhookSecret: string): boolean {
  const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(signature.trim(), 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

function assertRazorpayConfigured(): { keyId: string; keySecret: string } {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    throw new AppError(
      503,
      'RAZORPAY_NOT_CONFIGURED',
      'Razorpay API credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured on the server.'
    );
  }
  return { keyId: env.RAZORPAY_KEY_ID, keySecret: env.RAZORPAY_KEY_SECRET };
}

export async function createRazorpayTopupOrder(userId: string, amountInr: number) {
  const { keyId, keySecret } = assertRazorpayConfigured();
  const amountPaise = Math.round(amountInr * 100);
  const creditsAwarded = amountInr; // 1 INR = 1 contest credit unit
  const receipt = `pxi_${Date.now()}_${userId.slice(0, 8)}`;

  const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authHeader}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: 'INR',
      receipt,
      notes: { userId, purpose: 'WALLET_TOPUP', creditsAwarded: String(creditsAwarded) },
    }),
  });

  const body = (await response.json()) as { id?: string; amount?: number; currency?: string; error?: { description?: string } };
  if (!response.ok || !body.id) {
    throw new AppError(
      502,
      'RAZORPAY_ORDER_FAILED',
      body.error?.description ?? 'Razorpay order creation failed.'
    );
  }

  const txRow = await prisma.paymentTransaction.create({
    data: {
      userId,
      razorpayOrderId: body.id,
      amountPaise,
      currency: body.currency ?? 'INR',
      purpose: 'WALLET_TOPUP',
      creditsAwarded,
      status: 'CREATED',
    },
  });

  return {
    transactionId: txRow.id,
    orderId: body.id,
    amountPaise,
    currency: txRow.currency,
    creditsAwarded,
    keyId,
  };
}

export async function settleRazorpayOrder(input: {
  orderId: string;
  paymentId: string;
  signature?: string;
  userId?: string;
}) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "PaymentTransaction" WHERE "razorpayOrderId" = ${input.orderId} FOR UPDATE`;

    const paymentTx = await tx.paymentTransaction.findUnique({
      where: { razorpayOrderId: input.orderId },
    });
    if (!paymentTx) {
      throw new AppError(404, 'PAYMENT_ORDER_NOT_FOUND', 'Payment order not found.');
    }
    if (input.userId && paymentTx.userId !== input.userId) {
      throw new AppError(403, 'FORBIDDEN', 'Order does not belong to current user.');
    }

    if (paymentTx.status === 'PAID') {
      const user = await tx.user.findUnique({ where: { id: paymentTx.userId }, select: { virtualPoints: true } });
      return { alreadySettled: true, status: paymentTx.status, balance: user?.virtualPoints ?? 0 };
    }

    await tx.paymentTransaction.update({
      where: { id: paymentTx.id },
      data: {
        status: 'PAID',
        razorpayPaymentId: input.paymentId,
        ...(input.signature ? { razorpaySignature: input.signature } : {}),
      },
    });

    const updatedUser = await tx.user.update({
      where: { id: paymentTx.userId },
      data: { virtualPoints: { increment: paymentTx.creditsAwarded } },
      select: { virtualPoints: true },
    });

    await tx.walletLedger.create({
      data: {
        userId: paymentTx.userId,
        deltaAmount: paymentTx.creditsAwarded,
        balanceAfter: updatedUser.virtualPoints,
        type: 'CREDIT_TOPUP',
        referenceId: paymentTx.razorpayOrderId,
        description: `Razorpay top-up (${paymentTx.razorpayOrderId})`,
      },
    });

    return { alreadySettled: false, status: 'PAID', balance: updatedUser.virtualPoints };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

// Reconciles a pending order directly via Razorpay Orders Payments API (works even without webhooks in Test Mode)
export async function reconcileRazorpayOrderWithApi(orderId: string, userId: string) {
  const { keyId, keySecret } = assertRazorpayConfigured();
  const existing = await prisma.paymentTransaction.findUnique({ where: { razorpayOrderId: orderId } });
  if (!existing) {
    throw new AppError(404, 'PAYMENT_ORDER_NOT_FOUND', 'Payment order not found.');
  }
  if (existing.userId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'Order does not belong to current user.');
  }
  if (existing.status === 'PAID') {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { virtualPoints: true } });
    return { settled: true, status: 'PAID', balance: user?.virtualPoints ?? 0 };
  }

  const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const res = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}/payments`, {
    headers: { Authorization: `Basic ${authHeader}` },
  });
  const body = (await res.json()) as {
    items?: { id: string; status: string }[];
    error?: { description?: string };
  };

  if (!res.ok) {
    throw new AppError(502, 'RAZORPAY_SYNC_FAILED', body.error?.description ?? 'Unable to query Razorpay order.');
  }

  const captured = (body.items ?? []).find((item) => item.status === 'captured');
  if (!captured) {
    const failed = (body.items ?? []).some((item) => item.status === 'failed');
    if (failed) {
      await prisma.paymentTransaction.update({ where: { id: existing.id }, data: { status: 'FAILED' } });
    }
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { virtualPoints: true } });
    return { settled: false, status: failed ? 'FAILED' : 'CREATED', balance: user?.virtualPoints ?? 0 };
  }

  const result = await settleRazorpayOrder({ orderId, paymentId: captured.id, userId });
  return { settled: true, status: 'PAID', balance: result.balance };
}
