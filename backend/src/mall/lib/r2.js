import { randomBytes } from 'node:crypto';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { HttpError } from '../../utils/httpError.js';

const IMAGE_TYPES = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const VIDEO_TYPES = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
};

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;

let cachedClient = null;

export function r2Configured() {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET &&
      process.env.R2_PUBLIC_URL
  );
}

function getClient() {
  if (cachedClient) return cachedClient;
  const accountId = process.env.R2_ACCOUNT_ID;
  cachedClient = new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    },
  });
  return cachedClient;
}

function sanitizeBaseName(filename) {
  return String(filename || 'file')
    .toLowerCase()
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48) || 'file';
}

/** Create a short-lived PUT URL so the admin browser can upload straight to R2. */
export async function createProductUploadUrl({ filename, contentType, kind, size }) {
  if (!r2Configured()) {
    throw new HttpError(
      503,
      'Media upload is not configured yet. Add R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, and R2_PUBLIC_URL.'
    );
  }

  const type = String(contentType || '').toLowerCase();
  const mediaKind = kind === 'video' ? 'video' : 'image';
  const ext = mediaKind === 'video' ? VIDEO_TYPES[type] : IMAGE_TYPES[type];
  if (!ext) {
    throw new HttpError(
      400,
      mediaKind === 'video'
        ? 'Videos must be MP4, WebM, or MOV.'
        : 'Images must be JPG, PNG, WebP, or GIF.'
    );
  }

  const bytes = Number(size) || 0;
  const max = mediaKind === 'video' ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (bytes > max) {
    throw new HttpError(
      400,
      mediaKind === 'video'
        ? 'Video is too large. Keep it under 100 MB.'
        : 'Image is too large. Keep it under 8 MB.'
    );
  }

  const key = `products/${mediaKind}s/${Date.now()}-${randomBytes(5).toString('hex')}-${sanitizeBaseName(filename)}.${ext}`;
  const command = new PutObjectCommand({
    Bucket: process.env.R2_BUCKET,
    Key: key,
    ContentType: type === 'image/jpg' ? 'image/jpeg' : type,
  });

  const uploadUrl = await getSignedUrl(getClient(), command, { expiresIn: 10 * 60 });
  const publicBase = String(process.env.R2_PUBLIC_URL || '').replace(/\/$/, '');
  const publicUrl = `${publicBase}/${key}`;

  return {
    uploadUrl,
    publicUrl,
    key,
    contentType: type === 'image/jpg' ? 'image/jpeg' : type,
    maxBytes: max,
  };
}
