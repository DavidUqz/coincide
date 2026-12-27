import os from 'node:os';

/** Results end up here so the engine cannot skip a call whose result nobody uses. */
let sink = 0;
export const sinkValue = () => sink;

/**
 * Time of one call to fn, in milliseconds.
 *
 * - Warm-up: V8 interprets a function first and only optimizes it once it is hot.
 * - Batches: one call can be shorter than the resolution of the clock, so each sample repeats it
 *   until the batch lasts at least minSampleMs.
 * - Median: a garbage collection pause ruins an average but hardly moves a median.
 *
 * @param {() => { length: number }} fn
 */
export function measure(fn, { warmupMs = 500, minSampleMs = 20, samples = 15 } = {}) {
  const warmupEnd = performance.now() + warmupMs;
  while (performance.now() < warmupEnd) sink += fn().length;

  let iterations = 1;
  while (timeBatch(fn, iterations) < minSampleMs) iterations *= 2;

  const times = Array.from({ length: samples }, () => timeBatch(fn, iterations) / iterations);
  return { medianMs: median(times), p95Ms: percentile(times, 0.95), iterations };
}

function timeBatch(fn, iterations) {
  const start = performance.now();
  for (let i = 0; i < iterations; i++) sink += fn().length;
  return performance.now() - start;
}

export function median(values) {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Nearest-rank percentile, with q in (0, 1]. */
export function percentile(values, q) {
  const sorted = values.toSorted((a, b) => a - b);
  return sorted[Math.ceil(q * sorted.length) - 1];
}

/** A number without its context cannot be compared with anything. */
export function environment() {
  const cpus = os.cpus();
  return {
    date: new Date().toISOString().slice(0, 10),
    node: process.version,
    cpu: `${cpus[0].model.trim()} (${cpus.length} cores)`,
    os: `${os.type()} ${os.release()}`,
  };
}

export function markdownTable(header, rows) {
  const line = (cells) => `| ${cells.join(' | ')} |`;
  return [line(header), line(header.map(() => '---:')), ...rows.map(line)].join('\n');
}
