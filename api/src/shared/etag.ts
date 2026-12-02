import crypto from 'node:crypto';

export function buildWeakETag(parts: Array<string | number | null | undefined>): string {
  const raw = parts.map((p) => String(p ?? '')).join(':');
  const hash = crypto.createHash('sha1').update(raw).digest('hex').slice(0, 16);
  return `W/"${hash}"`;
}
