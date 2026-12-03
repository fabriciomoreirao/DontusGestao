import { dateKey, inDateRange } from "./date-range.ts";

type Lead = {
  entryDate?: string;
  clientId?: string;
  customer?: string;
  phone?: string;
};
type Item = {
  created_at: string;
  title: string;
  customer_name: string;
  owner: string;
};

export function commercialLeadInPeriod(
  item: Pick<Item, "created_at">,
  lead: Lead | null,
  period: string,
) {
  const entry = lead?.entryDate?.trim();
  return inDateRange(entry && dateKey(entry) ? entry : item.created_at, period);
}

const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

export function matchesCommercialLeadSearch(
  item: Omit<Item, "created_at">,
  lead: Lead | null,
  query: string,
) {
  if (!query.trim()) return true;
  const fields = [
    item.title,
    item.customer_name,
    item.owner,
    lead?.customer || "",
    lead?.phone || "",
    lead?.clientId ? `ID ${lead.clientId}` : "",
  ];
  if (/^[\d\s()+.\-]+$/.test(query.trim())) {
    const digits = query.replace(/\D/g, "");
    return Boolean(
      digits &&
      fields.some((value) => value.replace(/\D/g, "").includes(digits)),
    );
  }
  const text = normalize(fields.join(" "));
  return normalize(query)
    .split(/\s+/)
    .every((word) => text.includes(word));
}
