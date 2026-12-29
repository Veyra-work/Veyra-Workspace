/**
 * Validates post-auth redirect destinations strictly to same-origin relative paths.
 * Rejects protocol-relative URLs (`//evil.com`), backslash tricks (`/\evil.com`),
 * control characters, and any absolute cross-origin URL.
 */
export function sanitizeNextPath(
  rawNext: string | null | undefined,
  origin = 'http://localhost:3000'
): string {
  if (!rawNext || typeof rawNext !== 'string') return '/';
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith('/')) return '/';
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return '/';
  if (/[\u0000-\u001F\u007F\\]/.test(trimmed)) return '/';

  try {
    const base = new URL(origin);
    const resolved = new URL(trimmed, base);
    if (resolved.origin !== base.origin) return '/';
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return '/';
  }
}
