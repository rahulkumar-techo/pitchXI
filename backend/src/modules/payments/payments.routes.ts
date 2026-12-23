import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../common/errors/app-error.js';
import { sendSuccess } from '../../common/types/api-response.js';
import { requireAuth } from '../../common/middleware/auth.middleware.js';
import { validateRequest } from '../../common/middleware/validate.middleware.js';
import {
  createRazorpayTopupOrder,
  reconcileRazorpayOrderWithApi,
  settleRazorpayOrder,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from './razorpay.service.js';

const createOrderSchema = z.object({
  amountInr: z.number().int().min(10, 'Minimum amount is ₹10').max(100000, 'Maximum amount is ₹1,00,000'),
});

const verifyPaymentSchema = z.object({
  razorpayOrderId: z.string().min(4),
  razorpayPaymentId: z.string().min(4),
  razorpaySignature: z.string().min(16),
});

export const paymentsRouter = Router();

paymentsRouter.get('/wallet', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const [user, transactions, ledger] = await Promise.all([
      prisma.user.findUnique({ where: { id: req.user!.userId }, select: { virtualPoints: true } }),
      prisma.paymentTransaction.findMany({
        where: { userId: req.user!.userId },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
      prisma.walletLedger.findMany({
        where: { userId: req.user!.userId },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
    ]);

    sendSuccess(res, {
      balance: user?.virtualPoints ?? 0,
      razorpayConfigured: Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET),
      transactions,
      ledger,
    });
  } catch (err) {
    next(err);
  }
});

paymentsRouter.post(
  '/razorpay/order',
  requireAuth,
  validateRequest({ body: createOrderSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const order = await createRazorpayTopupOrder(req.user!.userId, req.body.amountInr);
      sendSuccess(res, order, null, 201);
    } catch (err) {
      next(err);
    }
  }
);

paymentsRouter.post(
  '/razorpay/verify',
  requireAuth,
  validateRequest({ body: verifyPaymentSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!env.RAZORPAY_KEY_SECRET) {
        throw new AppError(503, 'RAZORPAY_NOT_CONFIGURED', 'Razorpay secret is not configured on the server.');
      }
      const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;
      const isValid = verifyRazorpayPaymentSignature({
        orderId: razorpayOrderId,
        paymentId: razorpayPaymentId,
        signature: razorpaySignature,
        secret: env.RAZORPAY_KEY_SECRET,
      });

      if (!isValid) {
        throw new AppError(400, 'INVALID_PAYMENT_SIGNATURE', 'Razorpay signature verification failed.');
      }

      const settled = await settleRazorpayOrder({
        orderId: razorpayOrderId,
        paymentId: razorpayPaymentId,
        signature: razorpaySignature,
        userId: req.user!.userId,
      });

      sendSuccess(res, settled);
    } catch (err) {
      next(err);
    }
  }
);

const orderIdParams = z.object({ orderId: z.string().min(4) });

paymentsRouter.post(
  '/razorpay/reconcile/:orderId',
  requireAuth,
  validateRequest({ params: orderIdParams }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await reconcileRazorpayOrderWithApi(req.params.orderId, req.user!.userId);
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }
);

paymentsRouter.post('/razorpay/webhook', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!env.RAZORPAY_WEBHOOK_SECRET) {
      throw new AppError(503, 'WEBHOOK_NOT_CONFIGURED', 'Razorpay webhook secret is not configured.');
    }

    const signature = req.headers['x-razorpay-signature'];
    const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
    if (typeof signature !== 'string' || !rawBody) {
      throw new AppError(400, 'INVALID_WEBHOOK', 'Missing webhook signature or payload.');
    }

    if (!verifyRazorpayWebhookSignature(rawBody, signature, env.RAZORPAY_WEBHOOK_SECRET)) {
      throw new AppError(401, 'INVALID_WEBHOOK_SIGNATURE', 'Webhook signature verification failed.');
    }

    const event = req.body as {
      event?: string;
      payload?: { payment?: { entity?: { id?: string; order_id?: string } } };
    };

    if (event.event === 'payment.captured') {
      const entity = event.payload?.payment?.entity;
      if (entity?.order_id && entity?.id) {
        await settleRazorpayOrder({ orderId: entity.order_id, paymentId: entity.id });
      }
    }

    sendSuccess(res, { received: true });
  } catch (err) {
    next(err);
  }
});
