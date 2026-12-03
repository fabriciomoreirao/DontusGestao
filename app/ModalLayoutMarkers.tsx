"use client";

import { useEffect } from "react";
import { DETAIL_HEADER_SELECTOR } from "./detail-header";
import {
  pruneModalMenus,
  standardizeModalHeader,
} from "./unified-modal-options";

// Structural layout belongs to the modal, rather than expensive :has() selectors
// that the browser reevaluates across every message while a textarea changes.
export default function ModalLayoutMarkers() {
  useEffect(() => {
    const update = (modal: Element) => {
      modal.classList.toggle(
        "form-grid-layout",
        Boolean(modal.querySelector(".form-grid")),
      );
      modal.classList.toggle(
        "scroll-form-layout",
        Array.from(modal.children).some((child) =>
          child.matches("form.form-grid,.form-grid"),
        ),
      );
    };
    document.querySelectorAll(".modal,.modal-shell").forEach(update);
    document
      .querySelectorAll<HTMLElement>(DETAIL_HEADER_SELECTOR)
      .forEach(standardizeModalHeader);
    const observer = new MutationObserver((records) => {
      const modals = new Set<Element>();
      const headers = new Set<HTMLElement>();
      for (const record of records) {
        if (record.target instanceof Element) {
          if (record.target.closest(".unified-modal-options-panel")) continue;
          const header = record.target.closest<HTMLElement>(
            DETAIL_HEADER_SELECTOR,
          );
          if (header) headers.add(header);
          const owner = record.target.closest(".modal,.modal-shell");
          if (owner) modals.add(owner);
        }
        for (const node of record.addedNodes) {
          if (!(node instanceof Element)) continue;
          if (node.matches(".modal,.modal-shell")) modals.add(node);
          node
            .querySelectorAll(".modal,.modal-shell")
            .forEach((modal) => modals.add(modal));
          if (node.matches(DETAIL_HEADER_SELECTOR))
            headers.add(node as HTMLElement);
          node
            .querySelectorAll<HTMLElement>(DETAIL_HEADER_SELECTOR)
            .forEach((header) => headers.add(header));
        }
      }
      modals.forEach(update);
      headers.forEach(standardizeModalHeader);
      pruneModalMenus();
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled", "aria-disabled"],
    });
    return () => {
      observer.disconnect();
      pruneModalMenus(true);
    };
  }, []);
  return null;
}
