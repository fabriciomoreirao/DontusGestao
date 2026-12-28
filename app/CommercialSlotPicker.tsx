"use client";

import { CalendarDays } from "lucide-react";
import { COMMERCIAL_SLOT_TIMES } from "@/lib/commercial-scheduling";

type Day = { date: string; slots: string[] };

const dayFormat = new Intl.DateTimeFormat("pt-BR", {
  weekday: "short",
  day: "2-digit",
  month: "2-digit",
});

/** "ter., 29/12" a partir de uma data pura (AAAA-MM-DD). */
export const scheduleDayLabel = (date: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? dayFormat.format(new Date(`${date}T12:00:00`))
    : "";

/**
 * Agenda do CS em uma tabela só: dias nas linhas e horários nas colunas. O horário cheio continua no
 * lugar dele, riscado. Sem `onPick` é apenas consulta e os horários não são clicáveis.
 */
export default function CommercialSlotPicker({
  days,
  chosenDay,
  date,
  slot,
  minimumDate,
  onDate,
  onPick,
}: {
  days: Day[];
  /** Dia escolhido no calendário; aparece no topo quando não está entre os próximos dias. */
  chosenDay: Day;
  date: string;
  slot: string;
  minimumDate: string;
  onDate: (date: string) => void;
  onPick?: (date: string, slot: string) => void;
}) {
  const other =
    Boolean(chosenDay.date) && !days.some((day) => day.date === chosenDay.date);
  const rows = other ? [chosenDay, ...days] : days;
  const hasFull = rows.some(
    (day) =>
      day.slots.length > 0 && day.slots.length < COMMERCIAL_SLOT_TIMES.length,
  );
  return (
    <section className="csp" aria-label="Horários da agenda do CS">
      <header>
        <h3>
          <CalendarDays size={17} aria-hidden="true" /> Próximos dias úteis
        </h3>
        <label>
          Ver outra data
          <input
            type="date"
            min={minimumDate}
            value={date}
            onChange={(event) => onDate(event.target.value)}
          />
        </label>
      </header>
      <ul>
        {rows.map((day) => (
          <li
            key={day.date}
            className={day.date === date ? "current" : undefined}
          >
            <b>{scheduleDayLabel(day.date)}</b>
            {day.slots.length ? (
              COMMERCIAL_SLOT_TIMES.map((time) => {
                const free = day.slots.includes(time);
                if (!free)
                  return (
                    <s key={time} title="Horário cheio ou bloqueado">
                      {time}
                    </s>
                  );
                return onPick ? (
                  <button
                    type="button"
                    key={time}
                    aria-pressed={day.date === date && slot === time}
                    aria-label={`${scheduleDayLabel(day.date)} às ${time}`}
                    onClick={() =>
                      // Clicar de novo no horário escolhido desfaz a escolha.
                      onPick(
                        day.date,
                        day.date === date && slot === time ? "" : time,
                      )
                    }
                  >
                    {time}
                  </button>
                ) : (
                  <span key={time}>{time}</span>
                );
              })
            ) : (
              <small>Sem horários neste dia</small>
            )}
          </li>
        ))}
      </ul>
      {hasFull && <p>Horário riscado está cheio ou bloqueado.</p>}
    </section>
  );
}
