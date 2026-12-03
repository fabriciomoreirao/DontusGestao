export default function SaleObservation({
  text,
  compact = false,
  label = "Observação da venda",
}: {
  text?: string;
  compact?: boolean;
  label?: string;
}) {
  if (!text?.trim()) return null;
  return (
    <span
      className={`sale-observation${compact ? " compact" : ""}`}
      role="note"
    >
      <strong>{label}</strong>
      <span title={compact ? text : undefined}>{text}</span>
    </span>
  );
}
