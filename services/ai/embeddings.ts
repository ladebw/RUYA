/**
 * Embeddings.
 *
 * The default (`local`) embedder is a dependency-free, deterministic hashing
 * model. It is not a semantic model — but it is stable, offline, free, and
 * good enough to power lexical-plus-vector retrieval and dream similarity in
 * development and CI. Point `EMBEDDING_PROVIDER` at OpenAI or Gemini for
 * production-quality vectors; the storage format and retrieval code are
 * unchanged.
 */

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

export function fnv1a(input: string): number {
  let hash = FNV_OFFSET;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, FNV_PRIME) >>> 0;
  }
  return hash >>> 0;
}

/** Unicode-aware tokenizer that keeps Arabic and accented Latin words intact. */
const TOKEN_PATTERN = /[\p{L}\p{N}]+/gu;

const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'if', 'then', 'than', 'that', 'this', 'these', 'those',
  'is', 'are', 'was', 'were', 'be', 'been', 'being', 'am', 'do', 'does', 'did', 'have', 'has',
  'had', 'of', 'in', 'on', 'at', 'to', 'from', 'by', 'with', 'for', 'as', 'it', 'its', 'i',
  'you', 'he', 'she', 'we', 'they', 'me', 'him', 'her', 'us', 'them', 'my', 'your', 'his',
  'our', 'their', 'there', 'here', 'not', 'no', 'so', 'up', 'down', 'out', 'about', 'into',
  'le', 'la', 'les', 'un', 'une', 'des', 'et', 'ou', 'de', 'du', 'en', 'que', 'qui', 'je',
  'tu', 'il', 'elle', 'nous', 'vous', 'ils', 'elles', 'est', 'sont', 'avec', 'pour', 'dans',
  'في', 'من', 'على', 'إلى', 'عن', 'أن', 'هذا', 'هذه', 'كان', 'كانت', 'مع', 'التي', 'الذي',
]);

export function tokenize(text: string): string[] {
  const matches = text.toLowerCase().match(TOKEN_PATTERN);
  if (!matches) return [];
  return matches.filter((token) => token.length > 1 && !STOPWORDS.has(token));
}

function addFeature(
  vector: Float64Array,
  feature: string,
  weight: number,
): void {
  const hash = fnv1a(feature);
  const index = hash % vector.length;
  // Second hash decides the sign, which keeps the projection unbiased.
  const sign = (fnv1a(`${feature}#sign`) & 1) === 0 ? 1 : -1;
  vector[index] = (vector[index] ?? 0) + sign * weight;
}

/**
 * Deterministic local embedding.
 * Uses word unigrams plus character trigrams so near-misses still score.
 */
export function localEmbed(text: string, dimensions = 256): number[] {
  const vector = new Float64Array(dimensions);
  const tokens = tokenize(text);

  if (tokens.length === 0) return Array.from(vector);

  const counts = new Map<string, number>();
  for (const token of tokens) {
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }

  for (const [token, count] of counts) {
    const tf = 1 + Math.log(count);
    addFeature(vector, `w:${token}`, tf);
    for (let index = 0; index < token.length - 2; index += 1) {
      addFeature(vector, `g:${token.slice(index, index + 3)}`, tf * 0.4);
    }
  }

  return normalize(Array.from(vector));
}

export function normalize(vector: number[]): number[] {
  let sum = 0;
  for (const value of vector) sum += value * value;
  const magnitude = Math.sqrt(sum);
  if (magnitude === 0) return vector;
  return vector.map((value) => value / magnitude);
}

/** Cosine similarity in [-1, 1]. Safe on zero vectors. */
export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  const length = Math.min(a.length, b.length);
  if (length === 0) return 0;

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let index = 0; index < length; index += 1) {
    const left = a[index] ?? 0;
    const right = b[index] ?? 0;
    dot += left * right;
    normA += left * left;
    normB += right * right;
  }

  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Lexical overlap (Jaccard over token sets), used to blend with the vector
 * score so retrieval rewards exact symbol terminology.
 */
export function lexicalOverlap(a: string, b: string): number {
  const left = new Set(tokenize(a));
  const right = new Set(tokenize(b));
  if (left.size === 0 || right.size === 0) return 0;

  let intersection = 0;
  for (const token of left) {
    if (right.has(token)) intersection += 1;
  }

  const union = left.size + right.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Fraction of the query's terms that occur anywhere in the passage.
 *
 * Jaccard overlap is the wrong measure for matching a short query against a
 * retrieval-sized passage. A 700-token chunk holds several hundred distinct
 * terms, so a passage that answers the question directly still scores a few
 * thousandths — which made long reference chunks effectively unrankable against
 * short summaries. Coverage asks the question retrieval actually cares about:
 * how much of what was asked appears here.
 */
export function queryCoverage(query: string, passage: string): number {
  const queryTokens = new Set(tokenize(query));
  if (queryTokens.size === 0) return 0;

  const passageTokens = new Set(tokenize(passage));
  let hits = 0;
  for (const token of queryTokens) {
    if (passageTokens.has(token)) hits += 1;
  }

  return hits / queryTokens.size;
}
