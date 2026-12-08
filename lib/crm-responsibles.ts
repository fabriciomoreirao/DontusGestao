type Employee = {
  id: string;
  displayName: string;
  active: boolean;
  departmentName: string;
  departmentNames?: string[];
  departmentId?: string | null;
  departmentIds?: string[];
  blockedAt?: string | null;
};
type Card = { owner: string; description?: string };
const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("pt-BR");

export function isCsEmployee(employee: Employee) {
  return (
    employee.active &&
    [employee.departmentName, ...(employee.departmentNames ?? [])].some(
      (name) =>
        /^(cs|customer success|sucesso do cliente)(\b|$)/.test(normalize(name)),
    )
  );
}

export function crmResponsible(card: Card) {
  try {
    const detail = JSON.parse(card.description || "{}");
    if (typeof detail?.seller === "string" && detail.seller.trim())
      return detail.seller.trim();
  } catch {
    /* Registros antigos podem não conter JSON. */
  }
  return card.owner.trim();
}

export function crmResponsibleOptions(
  people: Array<{ displayName: string }>,
  cards: Card[],
) {
  const names = new Map<string, string>();
  for (const name of [
    ...cards.map(crmResponsible),
    ...people.map((person) => person.displayName),
  ]) {
    if (name.trim() && !names.has(normalize(name)))
      names.set(normalize(name), name.trim());
  }
  return [...names.values()].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

export function matchesCrmResponsible(card: Card, selected: string) {
  return (
    selected === "all" ||
    normalize(crmResponsible(card)) === normalize(selected)
  );
}

export function crmReassignmentOptions<T extends Employee>(
  people: T[],
  owner: string,
) {
  const matches = people.filter(
    (person) => normalize(person.displayName) === normalize(owner),
  );
  if (matches.length !== 1) return [];
  const responsible = matches[0];
  const ids = new Set(
    [responsible.departmentId, ...(responsible.departmentIds ?? [])].filter(
      Boolean,
    ),
  );
  const names = new Set(
    [responsible.departmentName, ...(responsible.departmentNames ?? [])]
      .map(normalize)
      .filter(Boolean),
  );
  return people
    .filter(
      (person) =>
        person.active &&
        !person.blockedAt &&
        ([person.departmentId, ...(person.departmentIds ?? [])].some(
          (id) => id && ids.has(id),
        ) ||
          [person.departmentName, ...(person.departmentNames ?? [])].some(
            (name) => names.has(normalize(name)),
          )),
    )
    .sort((a, b) => a.displayName.localeCompare(b.displayName, "pt-BR"));
}
