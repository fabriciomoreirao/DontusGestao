// Formatadores de data dos cancelamentos. Registros antigos ou digitados com
// erro (ex.: ano de seis dígitos) não podem derrubar a tela: valor inválido
// vira "—" em vez de lançar RangeError ao formatar.
const EMPTY = "—";

const dayFormatter = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" });
const timeFormatter = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
});
const monthFormatter = new Intl.DateTimeFormat("pt-BR", {
  month: "long",
  year: "numeric",
});

const valid = (date: Date) => Number.isFinite(date.getTime());

// Data de calendário (AAAA-MM-DD) que existe de fato. Rejeita dias
// inexistentes (ex.: 31/02), que o JS empurraria para o mês seguinte.
function calendarDay(value?: unknown): Date | null {
  if (typeof value !== "string") return null;
  const day = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const date = new Date(`${day}T12:00:00`);
  if (!valid(date)) return null;
  const [year, month, dayOfMonth] = day.split("-").map(Number);
  return date.getFullYear() === year &&
    date.getMonth() + 1 === month &&
    date.getDate() === dayOfMonth
    ? date
    : null;
}

export function cancellationDate(value?: unknown): string {
  const date = calendarDay(value);
  return date ? dayFormatter.format(date) : EMPTY;
}

// Faixa aceita nos campos de data do formulário (evita ano com 5+ dígitos).
export const CANCELLATION_MIN_DATE = "2000-01-01";
export const CANCELLATION_MAX_DATE = "2100-12-31";

/** Mensagem de erro para um campo de data do formulário, ou "" se válido. */
export function cancellationDateError(
  value: string,
  label: string,
  required = false,
): string {
  if (!value) return required ? `Informe a ${label}.` : "";
  if (
    value.length !== 10 ||
    !calendarDay(value) ||
    value < CANCELLATION_MIN_DATE ||
    value > CANCELLATION_MAX_DATE
  )
    return `Informe uma ${label} válida (dd/mm/aaaa).`;
  return "";
}

/** Mensagem de erro para o telefone, ou "" se válido. Aceita DDD + número, com ou sem 55. */
export function cancellationPhoneError(value: string): string {
  const digits = value.replace(/\D/g, "");
  const local = digits.length >= 12 && digits.startsWith("55") ? digits.slice(2) : digits;
  if (/[^\d\s()+-]/.test(value) || !/^[1-9]{2}9?\d{8}$/.test(local))
    return "Informe um telefone válido com DDD, por exemplo (11) 91234-5678.";
  return "";
}

export function cancellationDateTime(value?: unknown): string {
  if (typeof value !== "string" || !value) return EMPTY;
  const date = new Date(value);
  return valid(date) ? timeFormatter.format(date) : EMPTY;
}

export function cancellationMonthLabel(value?: unknown): string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}$/.test(value)) return EMPTY;
  const date = new Date(`${value}-02T12:00:00`);
  return valid(date) ? monthFormatter.format(date) : EMPTY;
}
