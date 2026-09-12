import type { EmbeddingState, ProcessingState, SourceQuality } from '@prisma/client';

/**
 * Processing and embedding vocabulary for the admin reference library.
 *
 * Processing and embedding are tracked separately on purpose. A document can be
 * fully chunked and searchable while its vectors are still outstanding, which
 * is the normal state right after a corpus import with no embedding provider
 * configured. Collapsing the two would make "ready" a lie in that case.
 */

export const PROCESSING_STATE_ORDER: ProcessingState[] = [
  'DISCOVERED',
  'CLEANING',
  'CLASSIFIED',
  'CHUNKED',
  'INDEXED',
  'EMBEDDING_PENDING',
  'READY',
  'UPLOADED',
  'PARSING',
  'CHUNKING',
  'EMBEDDING',
  'FAILED',
];

export const PROCESSING_STATE_LABEL: Record<ProcessingState, string> = {
  DISCOVERED: 'Discovered',
  CLEANING: 'Cleaning',
  CLASSIFIED: 'Classified',
  CHUNKED: 'Chunked',
  INDEXED: 'Indexed',
  EMBEDDING_PENDING: 'Awaiting embeddings',
  UPLOADED: 'Uploaded',
  PARSING: 'Parsing',
  CHUNKING: 'Chunking',
  EMBEDDING: 'Embedding',
  READY: 'Ready',
  FAILED: 'Failed',
};

export const EMBEDDING_STATE_LABEL: Record<EmbeddingState, string> = {
  PENDING: 'Pending',
  COMPLETE: 'Complete',
  FAILED: 'Failed',
};

export const QUALITY_LABEL: Record<SourceQuality, string> = {
  HIGH: 'High',
  MEDIUM: 'Medium',
  LOW: 'Low',
};

export type ProcessingTone = 'default' | 'accent' | 'success' | 'warning' | 'danger';

export function processingStateTone(state: ProcessingState): ProcessingTone {
  switch (state) {
    case 'READY':
    case 'INDEXED':
      return 'success';
    case 'FAILED':
      return 'danger';
    case 'EMBEDDING_PENDING':
      return 'accent';
    case 'DISCOVERED':
    case 'UPLOADED':
      return 'default';
    default:
      return 'warning';
  }
}

export function qualityTone(quality: SourceQuality | null): ProcessingTone {
  switch (quality) {
    case 'HIGH':
      return 'success';
    case 'MEDIUM':
      return 'accent';
    case 'LOW':
      return 'warning';
    default:
      return 'default';
  }
}

export function embeddingStateTone(state: EmbeddingState): ProcessingTone {
  switch (state) {
    case 'COMPLETE':
      return 'success';
    case 'FAILED':
      return 'danger';
    default:
      return 'warning';
  }
}
