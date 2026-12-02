import { inDateRange } from "./date-range.ts";

type Request = {
  status: string;
  created_at: string;
  updated_at: string;
  description: string;
};
export const isCompletedServiceRequest = (item: Pick<Request, "status">) =>
  item.status
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase() === "concluido";

export function serviceRequestVisibleInPeriod(
  item: Request,
  period: string,
  completedOnly: boolean,
): boolean {
  const completed = isCompletedServiceRequest(item);
  if (completedOnly !== completed) return false;
  if (!completed)
    return (
      inDateRange(item.created_at, period) ||
      inDateRange(item.updated_at, period)
    );
  let completedAt = item.updated_at;
  try {
    const detail = JSON.parse(item.description);
    if (typeof detail?.completedAt === "string" && detail.completedAt)
      completedAt = detail.completedAt;
  } catch {
    /* Legacy completed requests use their last recorded update. */
  }
  return inDateRange(completedAt, period);
}
