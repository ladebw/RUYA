import type { ProcessingState } from '@prisma/client';

export const PROCESSING_STATE_ORDER: ProcessingState[] = [
  'UPLOADED',
  'PARSING',
  'CHUNKING',
  'EMBEDDING',
  'READY',
  'FAILED',
];

export const PROCESSING_STATE_LABEL: Record<ProcessingState, string> = {
  UPLOADED: 'Uploaded',
  PARSING: 'Parsing',
  CHUNKING: 'Chunking',
  EMBEDDING: 'Embedding',
  READY: 'Ready',
  FAILED: 'Failed',
};

export type ProcessingTone = 'default' | 'accent' | 'success' | 'warning' | 'danger';

export function processingStateTone(state: ProcessingState): ProcessingTone {
  switch (state) {
    case 'READY':
      return 'success';
    case 'FAILED':
      return 'danger';
    case 'UPLOADED':
      return 'default';
    default:
      return 'warning';
  }
}
