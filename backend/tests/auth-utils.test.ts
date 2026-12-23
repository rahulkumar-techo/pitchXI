import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { AppError } from '../src/common/errors/app-error.js';
import { googleLoginSchema } from '../src/modules/auth/auth.schema.js';
import { verifyGoogleToken } from '../src/modules/auth/google-oauth.service.js';

describe('Auth Hashing and Token Validation', () => {
  it('hashes passwords securely and verifies matching credentials', async () => {
    const plain = 'Strong#PitchXI2026';
    const hash = await bcrypt.hash(plain, 10);

    expect(hash).not.toBe(plain);
    expect(await bcrypt.compare(plain, hash)).toBe(true);
    expect(await bcrypt.compare('WrongPassword', hash)).toBe(false);
  });

  it('signs and verifies JWT access payloads and rejects tampered secrets', () => {
    const secret = 'test_secret_min_32_characters_long_2026';
    const token = jwt.sign({ userId: 'u-1', role: 'USER', email: 'demo@pitchxi.app' }, secret, { expiresIn: '15m' });

    const verified = jwt.verify(token, secret) as { userId: string; role: string; email: string };
    expect(verified.userId).toBe('u-1');
    expect(verified.role).toBe('USER');

    expect(() => jwt.verify(token, 'wrong_secret_key')).toThrow();
  });

  it('constructs structured AppError payloads cleanly', () => {
    const err = new AppError(422, 'INVALID_TEAM', 'Team must have 11 players', [
      { field: 'playerIds', message: 'Expected 11 players' },
    ]);
    expect(err.statusCode).toBe(422);
    expect(err.code).toBe('INVALID_TEAM');
    expect(err.details).toHaveLength(1);
  });

  it('validates Google login schema and rejects tokens issued to an unknown audience', async () => {
    expect(googleLoginSchema.safeParse({}).success).toBe(false);
    expect(googleLoginSchema.safeParse({ idToken: 'a'.repeat(30) }).success).toBe(true);
    expect(googleLoginSchema.safeParse({ accessToken: 'b'.repeat(30) }).success).toBe(true);

    const mockFetch: typeof fetch = async (url) => {
      const target = String(url);
      if (target.includes('tokeninfo')) {
        return new Response(
          JSON.stringify({
            sub: 'sub-123',
            email: 'player@gmail.com',
            email_verified: 'true',
            azp: 'wrong-client-id.apps.googleusercontent.com',
          }),
          { status: 200 }
        );
      }
      return new Response('{}', { status: 200 });
    };

    await expect(
      verifyGoogleToken(
        { accessToken: 'x'.repeat(30) },
        {
          allowedClientIds: ['test-client-id.apps.googleusercontent.com'],
          fetchFn: mockFetch,
        }
      )
    ).rejects.toMatchObject({ statusCode: 401, code: 'INVALID_GOOGLE_AUDIENCE' });
  });

  it('accepts a verified Google accessToken whose azp matches GOOGLE_CLIENT_ID', async () => {
    const mockFetch: typeof fetch = async (url) => {
      const target = String(url);
      if (target.includes('tokeninfo')) {
        return new Response(
          JSON.stringify({
            sub: 'sub-999',
            email: 'Rahul@Gmail.com',
            email_verified: 'true',
            azp: 'test-client-id.apps.googleusercontent.com',
          }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          sub: 'sub-999',
          email: 'Rahul@Gmail.com',
          email_verified: true,
          name: 'Rahul Cricket',
          picture: 'https://lh3.googleusercontent.com/avatar.png',
        }),
        { status: 200 }
      );
    };

    const profile = await verifyGoogleToken(
      { accessToken: 'valid-token-value-12345' },
      {
        allowedClientIds: ['test-client-id.apps.googleusercontent.com'],
        fetchFn: mockFetch,
      }
    );

    expect(profile).toEqual({
      sub: 'sub-999',
      email: 'rahul@gmail.com',
      name: 'Rahul Cricket',
      picture: 'https://lh3.googleusercontent.com/avatar.png',
    });
  });
});
