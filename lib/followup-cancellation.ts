type LinkedRecord = {
  id: string;
  module: string;
  description: string;
  created_at?: string;
  origin_id?: string | null;
  origin_type?: string;
};

export function followupCancellationLink(
  sourceId: string,
  journey: { cancellationTaskId?: string; cancellationTaskLink?: string },
  items: LinkedRecord[],
) {
  let linkedId = journey.cancellationTaskId;
  if (!linkedId && journey.cancellationTaskLink) {
    try {
      const link = new URL(
        journey.cancellationTaskLink,
        "https://workspace.invalid",
      );
      if (link.searchParams.get("mod") === "cancellations")
        linkedId =
          link.searchParams.get("cancellation") ||
          link.searchParams.get("card") ||
          undefined;
    } catch {
      /* Legacy records may have an incomplete link. */
    }
  }
  if (
    linkedId &&
    !items.some(
      (item) => item.id === linkedId && item.module !== "cancellations",
    )
  )
    return "/?mod=cancellations&cancellation=" + encodeURIComponent(linkedId);
  const candidates = items
    .filter((item) => {
      if (item.module !== "cancellations") return false;
      if (
        item.origin_id === sourceId &&
        (!item.origin_type || ["cs", "lia"].includes(item.origin_type))
      )
        return true;
      try {
        const detail = JSON.parse(item.description);
        return (
          detail?.kind === "cancellationJourney" &&
          (detail.sourceItemId === sourceId ||
            detail.linkedCsItemId === sourceId)
        );
      } catch {
        return false;
      }
    })
    .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
  return candidates[0]
    ? "/?mod=cancellations&cancellation=" + encodeURIComponent(candidates[0].id)
    : "";
}
