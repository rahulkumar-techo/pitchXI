import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../src/modules/payments/razorpay.service.js';

describe('Razorpay Signature Verification', () => {
  const secret = 'rzp_test_secret_example_key';

  it('verifies valid Razorpay payment HMAC-SHA256 signatures and rejects tampered ones', () => {
    const orderId = 'order_Q1234567890';
    const paymentId = 'pay_Q0987654321';
    const validSignature = crypto
      .createHmac('sha256', secret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    expect(
      verifyRazorpayPaymentSignature({ orderId, paymentId, signature: validSignature, secret })
    ).toBe(true);

    expect(
      verifyRazorpayPaymentSignature({ orderId, paymentId, signature: '0'.repeat(64), secret })
    ).toBe(false);
  });

  it('verifies raw webhook body signature cleanly', () => {
    const rawBody = Buffer.from(JSON.stringify({ event: 'payment.captured' }), 'utf8');
    const webhookSig = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

    expect(verifyRazorpayWebhookSignature(rawBody, webhookSig, secret)).toBe(true);
    expect(verifyRazorpayWebhookSignature(rawBody, 'bad_signature', secret)).toBe(false);
  });
});
