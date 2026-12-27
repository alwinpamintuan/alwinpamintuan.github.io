import { createHash } from 'node:crypto';
import type { Resume } from './content.ts';

export function contentRevision(data: Resume): string {
  return createHash('sha256').update(JSON.stringify(data)).digest('hex');
}
