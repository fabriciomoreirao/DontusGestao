export type BaseAccessCustomer = { id: string; document_masked?: string };

export function baseIdentification(value: unknown): string {
  const text =
    typeof value === "string"
      ? value.trim()
      : typeof value === "number" && Number.isSafeInteger(value)
        ? String(value)
        : "";
  if (!/^\d+$/.test(text) || text.length > 19) return "";
  const id = BigInt(text);
  return id > BigInt(0) && id <= BigInt("9223372036854775807")
    ? id.toString()
    : "";
}

/** External IDs come from the record. Internal UUIDs and CNPJ documents are not base IDs. */
export function recordBaseIdentification(
  value: unknown,
  customerId: string | null | undefined,
  customers: readonly BaseAccessCustomer[],
) {
  const registered = baseIdentification(value);
  if (registered) return registered;
  const document =
    customers
      .find((customer) => customer.id === customerId)
      ?.document_masked?.trim() || "";
  return /^\d{6}$/.test(document) ? baseIdentification(document) : "";
}
