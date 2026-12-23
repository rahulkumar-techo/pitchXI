import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { AppError } from '../../common/errors/app-error.js';

export const PLAYER_IMAGE_FOLDER = '/dream11/players/Image';

export function getImageKitUploadAuth() {
  if (!env.IMAGEKIT_PUBLIC_KEY || !env.IMAGEKIT_PRIVATE_KEY || !env.IMAGEKIT_URL_ENDPOINT) {
    throw new AppError(
      503,
      'IMAGEKIT_NOT_CONFIGURED',
      'ImageKit environment variables are not configured on the server.'
    );
  }

  const token = crypto.randomUUID();
  const expire = Math.floor(Date.now() / 1000) + 1800; // 30 minutes (< 1h limit)
  const signature = crypto
    .createHmac('sha1', env.IMAGEKIT_PRIVATE_KEY)
    .update(`${token}${expire}`)
    .digest('hex');

  return {
    token,
    expire,
    signature,
    publicKey: env.IMAGEKIT_PUBLIC_KEY,
    urlEndpoint: env.IMAGEKIT_URL_ENDPOINT,
    folder: PLAYER_IMAGE_FOLDER,
  };
}
