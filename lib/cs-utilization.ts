import { customerSuccessScore } from "./commission-rules.ts";

type Features = {
  featuresBase?: unknown;
  featuresActive?: unknown;
  featuresPlus?: unknown;
};

/** Each filtered journey contributes once; 50% belongs to low utilization. */
export function csUtilization<T extends { journey: Features }>(
  records: readonly T[],
  defaultBase: string[] = [],
) {
  const entries = records.map((record) => ({
    ...record,
    score: customerSuccessScore(record.journey, defaultBase),
  }));
  const high = entries.filter((entry) => entry.score > 50);
  const low = entries.filter((entry) => entry.score <= 50);
  return {
    entries,
    high,
    low,
    total: entries.length,
    rate: entries.length ? (high.length / entries.length) * 100 : 0,
  };
}
