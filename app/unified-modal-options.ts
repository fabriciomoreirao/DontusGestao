import { COPY_LINK_SELECTOR, DETAIL_HEADER_SELECTOR } from "./detail-header";

const TOOLBARS =
  ".customer-drawer-actions,.lead-header-actions,.development-drawer-head-actions,.task-overlay-header-actions,.suggestion-detail-actions,.marketing-drawer-head-actions,.cs-drawer-head-actions,.button-row,.detail-header-actions";
type MenuState = {
  trigger: HTMLButtonElement;
  panel: HTMLDivElement;
  sources: HTMLButtonElement[];
  signature: string;
  dispose: () => void;
};
const menus = new Map<HTMLElement, MenuState>();
const dots =
  '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';

function actionIcon(label: string) {
  const path = /lembret/i.test(label)
    ? '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>'
    : /agend|horário/i.test(label)
      ? '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>'
      : /checklist/i.test(label)
        ? '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="m7 9 1 1 2-2m-3 7 1 1 2-2m3-5h4m-4 6h4"/>'
        : /alerta/i.test(label)
          ? '<path d="m12 3 10 18H2L12 3Z M12 9v4m0 4h.01"/>'
          : /ficha|perfil/i.test(label)
            ? '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="12" cy="9" r="3"/><path d="M7 20v-2a5 5 0 0 1 10 0v2"/>'
            : /excluir/i.test(label)
              ? '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>'
              : /editar|alterar/i.test(label)
                ? '<path d="m16 3 5 5-12 12-6 1 1-6L16 3Z M14 5l5 5"/>'
                : '<circle cx="12" cy="12" r="9"/><path d="M8 12h8m-4-4 4 4-4 4"/>';
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = path;
  return svg;
}

function actions(header: HTMLElement) {
  return Array.from(
    header.querySelectorAll<HTMLButtonElement>("button"),
  ).filter((button) => {
    if (
      button.closest(DETAIL_HEADER_SELECTOR) !== header ||
      button.closest(".record-options-menu,.unified-modal-options-panel") ||
      button.matches(".unified-modal-options-trigger")
    )
      return false;
    if (
      button.matches(
        `${COPY_LINK_SELECTOR},.task-protocol-chip,[type=submit],[role=combobox]`,
      ) ||
      button.closest("h1,h2,h3")
    )
      return false;
    const label =
      button.getAttribute("aria-label") ||
      button.textContent?.trim() ||
      button.getAttribute("title") ||
      "";
    if (!label.trim()) return false;
    if (
      /^(fechar|close|copiar link|voltar|retornar|cancelar)/i.test(
        label.trim(),
      ) ||
      (button.form && button.type === "submit") ||
      button.querySelector("svg.lucide-x")
    )
      return false;
    return Boolean(button.closest(TOOLBARS)) || button.parentElement === header;
  });
}

function createMenu(header: HTMLElement): MenuState {
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "unified-modal-options-trigger";
  trigger.innerHTML = `Opções ${dots}`;
  trigger.setAttribute("aria-haspopup", "true");
  trigger.setAttribute("aria-expanded", "false");
  const panel = document.createElement("div");
  panel.className = "unified-modal-options-panel";
  panel.setAttribute("popover", "auto");
  panel.setAttribute("role", "group");
  panel.setAttribute("aria-label", "Opções do registro");
  let open = false;
  const close = (restoreFocus = false) => {
    if (!open) return;
    open = false;
    panel.hidePopover();
    trigger.setAttribute("aria-expanded", "false");
    if (restoreFocus) trigger.focus();
  };
  const position = () => {
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(288, window.innerWidth - 24);
    panel.style.width = `${width}px`;
    panel.style.left = `${Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12))}px`;
    panel.style.top = `${Math.max(12, Math.min(rect.bottom + 8, window.innerHeight - panel.offsetHeight - 12))}px`;
  };
  const controls = () =>
    Array.from(
      panel.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"),
    );
  const show = () => {
    panel.showPopover();
    open = true;
    trigger.setAttribute("aria-expanded", "true");
    position();
    controls()[0]?.focus();
  };
  trigger.addEventListener("click", () => {
    if (open) close();
    else show();
  });
  panel.addEventListener("toggle", () => {
    if (!panel.matches(":popover-open")) {
      open = false;
      trigger.setAttribute("aria-expanded", "false");
    }
  });
  const key = (event: KeyboardEvent) => {
    if (!open) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    const buttons = controls();
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      const next =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? buttons.length - 1
            : (index + (event.key === "ArrowUp" ? -1 : 1) + buttons.length) %
              buttons.length;
      buttons[next]?.focus();
    }
    if (
      event.key === "Tab" &&
      ((event.shiftKey && index <= 0) ||
        (!event.shiftKey && index === buttons.length - 1))
    ) {
      event.preventDefault();
      close(true);
    }
  };
  panel.addEventListener("keydown", key);
  const dismiss = () => close();
  window.addEventListener("resize", dismiss);
  // React retains ownership of its controls; menu choices forward to the originals.
  const host = header.querySelector<HTMLElement>(TOOLBARS) ?? header;
  const closeButton = Array.from(host.children).find((child) =>
    child.matches('button[aria-label^="Fechar"],button[aria-label^="Close"]'),
  );
  host.insertBefore(trigger, closeButton ?? null);
  header.appendChild(panel);
  const state: MenuState = {
    trigger,
    panel,
    sources: [],
    signature: "",
    dispose: () => {
      close();
      window.removeEventListener("resize", dismiss);
      state.sources.forEach((source) =>
        source.removeAttribute("data-unified-menu-source"),
      );
      trigger.remove();
      panel.remove();
      menus.delete(header);
    },
  };
  panel.addEventListener("click", (event) => {
    const button =
      event.target instanceof Element
        ? event.target.closest<HTMLButtonElement>("button[data-action-index]")
        : null;
    if (!button || button.disabled) return;
    event.stopPropagation();
    const source = state.sources[Number(button.dataset.actionIndex)];
    close();
    if (
      source?.isConnected &&
      !source.disabled &&
      source.getAttribute("aria-disabled") !== "true"
    )
      source.click();
  });
  return state;
}

export function standardizeModalHeader(header: HTMLElement) {
  header.classList.add("standard-record-header");
  const drawer = header.parentElement;
  if (drawer?.matches('.drawer[role="dialog"]:not(.employee-profile-drawer)')) {
    const body = Array.from(drawer.children).find((child) =>
      child.matches(
        ".drawer-body,.drawer-content,.service-request-drawer-body,.candidate-detail-body,.cs-drawer-body,.journey-drawer-body,.development-drawer-content,.hr-drawer-body,.commercial-lead-drawer-content,.retention-detail-body,.suggestion-detail-body,.marketing-drawer-body,.network-customer-record-body,.survey-detail-body,.survey-results-body",
      ),
    );
    if (body instanceof HTMLElement) {
      drawer.dataset.detailDrawerLayout = "true";
      body.dataset.detailScrollBody = "true";
    }
  }
  markHeaderControls(header);
  const sources =
    header.querySelector(".record-options-menu") ||
    header.dataset.layoutOwned === "task"
      ? []
      : actions(header);
  let state = menus.get(header);
  if (state && !header.contains(state.trigger)) {
    state.dispose();
    state = undefined;
  }
  if (!sources.length) {
    state?.dispose();
    return;
  }
  if (!state) {
    state = createMenu(header);
    menus.set(header, state);
  }
  const signature = sources
    .map(
      (source) =>
        `${source.innerHTML}|${source.disabled}|${source.getAttribute("aria-disabled")}|${source.getAttribute("aria-label")}`,
    )
    .join("\n");
  if (
    signature === state.signature &&
    sources.every((source, index) => source === state.sources[index])
  )
    return;
  state.sources.forEach((source) =>
    source.removeAttribute("data-unified-menu-source"),
  );
  state.sources = sources;
  state.signature = signature;
  state.panel.replaceChildren(
    ...sources.map((source, index) => {
      source.dataset.unifiedMenuSource = "true";
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.actionIndex = String(index);
      button.disabled =
        source.disabled || source.getAttribute("aria-disabled") === "true";
      const label =
        source.getAttribute("aria-label") || source.getAttribute("title");
      const text =
        source.textContent?.trim().replace(/^[◷▣!☑↗]\s*/, "") ||
        label ||
        "Opção";
      const icon =
        source.querySelector("svg")?.cloneNode(true) || actionIcon(text);
      button.append(icon, document.createTextNode(text));
      if (label) button.setAttribute("aria-label", label);
      if (
        source.matches(".danger-button,.danger-action,.delete-button") ||
        /excluir/i.test(source.textContent || label || "")
      )
        button.classList.add("danger-action");
      return button;
    }),
  );
}

/** Mark layout slots without moving React-owned controls or their handlers. */
function markHeaderControls(header: HTMLElement) {
  const dialog = header.closest('[role="dialog"]');
  const own = (element: Element) =>
    element.closest(DETAIL_HEADER_SELECTOR) === header &&
    element.closest('[role="dialog"]') === dialog &&
    !element.closest(".record-options-panel,.unified-modal-options-panel");
  const copy = Array.from(
    header.querySelectorAll<HTMLElement>(COPY_LINK_SELECTOR),
  ).find(own);
  const options = Array.from(
    header.querySelectorAll<HTMLElement>(
      ".record-options-menu,.unified-modal-options-trigger",
    ),
  ).find(own);
  const close = Array.from(
    header.querySelectorAll<HTMLButtonElement>(
      'button[aria-label^="Fechar"],button[aria-label^="Close"]',
    ),
  ).find(own);
  for (const [slot, element] of [
    ["copy", copy],
    ["options", options],
    ["close", close],
  ] as const) {
    if (!element) continue;
    element.dataset.headerControl = slot;
    let parent = element.parentElement;
    while (parent && parent !== header) {
      parent.dataset.headerBridge = "true";
      parent = parent.parentElement;
    }
  }
  header.dataset.headerUtilities = String(Boolean(copy || options));
  const title =
    header.querySelector<HTMLElement>("h1,h2,h3") ??
    header.querySelector<HTMLElement>(":scope > strong");
  if (title) {
    let heading = title;
    while (heading.parentElement && heading.parentElement !== header)
      heading = heading.parentElement;
    heading.dataset.headerHeading = "true";
  }
  const icon = Array.from(header.children).find((element) =>
    element.matches(
      ".reference-record-icon,.unified-cs-icon,.marketing-header-icon",
    ),
  );
  header.dataset.headerLeadingIcon = String(Boolean(icon));
  if (icon instanceof HTMLElement) icon.dataset.headerIcon = "true";
  const host = header.querySelector<HTMLElement>(
    TOOLBARS + ",.reference-record-actions,.marketing-drawer-head-actions",
  );
  if (host && !host.hasAttribute("data-header-heading"))
    host.dataset.headerActions = "true";
}

export function pruneModalMenus(all = false) {
  for (const [header, state] of menus)
    if (all || !header.isConnected) state.dispose();
}
