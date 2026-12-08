// ============================================================================
// Exact Hypergeometric Probability Math (Log-Factorial, zero overflow)
// ============================================================================
const DA_LOG_FACT = [0];
for (let i = 1; i <= 200; i++) {
  DA_LOG_FACT[i] = DA_LOG_FACT[i - 1] + Math.log(i);
}

function daLogChoose(n, k) {
  if (k < 0 || k > n || n < 0) return -Infinity;
  return DA_LOG_FACT[n] - DA_LOG_FACT[k] - DA_LOG_FACT[n - k];
}

export function hypergeomExact(N, K, n, k) {
  if (N <= 0 || n <= 0) return k === 0 ? 1 : 0;
  const safeN = Math.min(200, Math.floor(N));
  const safeK = Math.max(0, Math.min(safeN, Math.floor(K)));
  const safeDraw = Math.max(0, Math.min(safeN, Math.floor(n)));
  const minK = Math.max(0, safeDraw - (safeN - safeK));
  const maxK = Math.min(safeK, safeDraw);
  if (k < minK || k > maxK) return 0;
  const logP = daLogChoose(safeK, k) + daLogChoose(safeN - safeK, safeDraw - k) - daLogChoose(safeN, safeDraw);
  return Math.exp(logP);
}

export function hypergeomAtLeast(N, K, n, minHits) {
  if (minHits <= 0) return 1;
  let sum = 0;
  const maxK = Math.min(K, n);
  for (let k = minHits; k <= maxK; k++) {
    sum += hypergeomExact(N, K, n, k);
  }
  return Math.max(0, Math.min(1, sum));
}

export function hypergeomAtMost(N, K, n, maxHits) {
  let sum = 0;
  for (let k = 0; k <= Math.min(maxHits, K, n); k++) {
    sum += hypergeomExact(N, K, n, k);
  }
  return Math.max(0, Math.min(1, sum));
}
