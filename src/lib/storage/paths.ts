import { sanitizeFileName } from '@/lib/utils';

export type StorageEntityFolder = 'tasks' | 'announcements' | 'content';

const CANONICAL_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SAFE_OBJECT_SEGMENT_RE = /^[a-zA-Z0-9._-]+$/;

export function isCanonicalUuid(value: string): boolean {
  return CANONICAL_UUID_RE.test(value);
}

/**
 * Builds the canonical Storage object path bound to an entity and server-generated intent UUID.
 * Format: <folder>/<entity_uuid>/<intent_uuid>-<sanitized_filename>
 */
export function buildCanonicalStoragePath(params: {
  folder: StorageEntityFolder;
  entityId: string;
  intentId: string;
  fileName: string;
}): { storagePath: string; cleanName: string; objectName: string } {
  if (!isCanonicalUuid(params.entityId)) {
    throw new Error('Invalid entity UUID for storage path.');
  }
  if (!isCanonicalUuid(params.intentId)) {
    throw new Error('Invalid upload intent UUID for storage path.');
  }
  const cleanName = sanitizeFileName(params.fileName);
  const objectName = `${params.intentId.toLowerCase()}-${cleanName}`;
  const storagePath = `${params.folder}/${params.entityId.toLowerCase()}/${objectName}`;
  return { storagePath, cleanName, objectName };
}

/**
 * Strictly validates that a storage path conforms to the canonical 3-segment format
 * with no traversal, URL encoding, backslashes, or ambiguous characters.
 */
export function parseCanonicalStoragePath(
  storagePath: string
): { folder: StorageEntityFolder; entityId: string; objectName: string } | null {
  if (!storagePath || storagePath.length > 500) return null;
  if (
    storagePath.includes('..') ||
    storagePath.includes('\\') ||
    storagePath.includes('%') ||
    storagePath.includes('\0') ||
    storagePath.startsWith('/') ||
    storagePath.endsWith('/')
  ) {
    return null;
  }

  const parts = storagePath.split('/');
  if (parts.length !== 3) return null;
  const [folder, entityId, objectName] = parts;
  if (folder !== 'tasks' && folder !== 'announcements' && folder !== 'content') {
    return null;
  }
  if (!entityId || !isCanonicalUuid(entityId)) return null;
  if (!objectName || objectName.startsWith('.') || !SAFE_OBJECT_SEGMENT_RE.test(objectName)) {
    return null;
  }

  return { folder, entityId: entityId.toLowerCase(), objectName };
}
