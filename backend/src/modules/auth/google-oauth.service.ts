import { OAuth2Client } from 'google-auth-library';
import { AppError } from '../../common/errors/app-error.js';
import { env } from '../../config/env.js';

export interface VerifiedGoogleProfile {
  sub: string;
  email: string;
  name: string;
  picture?: string;
}

const oauthClient = new OAuth2Client();

interface TokenInfoResponse {
  sub?: string;
  email?: string;
  email_verified?: boolean | string;
  aud?: string;
  azp?: string;
}

interface UserInfoResponse {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

function deriveDisplayName(name: string | undefined, email: string): string {
  const trimmed = name?.trim();
  if (trimmed && trimmed.length >= 2) return trimmed.slice(0, 80);
  const local = email.split('@')[0]?.trim() || 'PitchXI Player';
  return local.slice(0, 80);
}

export async function verifyGoogleToken(
  input: { idToken?: string; accessToken?: string },
  deps?: {
    allowedClientIds?: string[];
    fetchFn?: typeof fetch;
    verifyIdTokenFn?: (idToken: string, audiences: string[]) => Promise<{
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    } | undefined>;
  }
): Promise<VerifiedGoogleProfile> {
  const allowedClientIds = deps?.allowedClientIds ?? env.googleClientIds;
  if (allowedClientIds.length === 0) {
    throw new AppError(503, 'GOOGLE_OAUTH_NOT_CONFIGURED', 'Google OAuth client ID is not configured on the server.');
  }

  if (input.idToken) {
    const payload = deps?.verifyIdTokenFn
      ? await deps.verifyIdTokenFn(input.idToken, allowedClientIds)
      : (
          await oauthClient.verifyIdToken({
            idToken: input.idToken,
            audience: allowedClientIds,
          })
        ).getPayload();

    if (!payload?.sub || !payload.email || payload.email_verified !== true) {
      throw new AppError(401, 'INVALID_GOOGLE_TOKEN', 'Google ID token could not be verified.');
    }

    const email = payload.email.trim().toLowerCase();
    return {
      sub: payload.sub,
      email,
      name: deriveDisplayName(payload.name, email),
      picture: payload.picture,
    };
  }

  if (!input.accessToken) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Google idToken or accessToken is required.');
  }

  const fetchImpl = deps?.fetchFn ?? fetch;
  const tokenInfoRes = await fetchImpl(
    `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(input.accessToken)}`
  );
  if (!tokenInfoRes.ok) {
    throw new AppError(401, 'INVALID_GOOGLE_TOKEN', 'Google access token is invalid or expired.');
  }

  const tokenInfo = (await tokenInfoRes.json()) as TokenInfoResponse;
  const tokenClientId = tokenInfo.azp || tokenInfo.aud || '';
  if (!allowedClientIds.includes(tokenClientId)) {
    throw new AppError(401, 'INVALID_GOOGLE_AUDIENCE', 'Google token was not issued for this application.');
  }

  let sub = tokenInfo.sub;
  let email = tokenInfo.email;
  let emailVerified = tokenInfo.email_verified === true || tokenInfo.email_verified === 'true';
  let name: string | undefined;
  let picture: string | undefined;

  const userInfoRes = await fetchImpl('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${input.accessToken}` },
  });
  if (userInfoRes.ok) {
    const profile = (await userInfoRes.json()) as UserInfoResponse;
    sub = profile.sub ?? sub;
    email = profile.email ?? email;
    if (typeof profile.email_verified === 'boolean') {
      emailVerified = profile.email_verified;
    }
    name = profile.name;
    picture = profile.picture;
  }

  if (!sub || !email || !emailVerified) {
    throw new AppError(401, 'INVALID_GOOGLE_TOKEN', 'Verified Google account details were not returned.');
  }

  const normalizedEmail = email.trim().toLowerCase();
  return {
    sub,
    email: normalizedEmail,
    name: deriveDisplayName(name, normalizedEmail),
    picture,
  };
}
