const MOBILE_QUERY = "(max-width: 959.98px)";
const ALIGN_PROPS = ["left", "right", "width", "max-width", "top"] as const;
const ALIGNED_ATTR = "data-mobile-header-popup";

const overlayContentFor = (sheet: Element | null) =>
  sheet?.closest<HTMLElement>(".v-overlay__content") ?? null;

const isVisible = (el: Element | null) =>
  Boolean(el && el.getClientRects().length);

const clearAlign = (content: HTMLElement) => {
  if (!content.hasAttribute(ALIGNED_ATTR)) return;
  ALIGN_PROPS.forEach((prop) => content.style.removeProperty(prop));
  content.removeAttribute(ALIGNED_ATTR);
};

const setImportant = (content: HTMLElement, prop: string, value: string) => {
  if (
    content.style.getPropertyValue(prop) === value &&
    content.style.getPropertyPriority(prop) === "important"
  ) {
    return;
  }
  content.style.setProperty(prop, value, "important");
};

const placeToHeader = (
  content: HTMLElement,
  headerRect: DOMRect,
  top?: number,
) => {
  content.setAttribute(ALIGNED_ATTR, "true");
  setImportant(content, "left", `${headerRect.left}px`);
  setImportant(content, "right", "auto");
  setImportant(content, "width", `${headerRect.width}px`);
  setImportant(content, "max-width", `${headerRect.width}px`);
  if (top != null) {
    setImportant(content, "top", `${top}px`);
  }
};

const visibleSheets = (selector: string) =>
  [...document.querySelectorAll<HTMLElement>(selector)].filter(isVisible);

const syncMobileHeaderPopups = () => {
  const aligned = [
    ...document.querySelectorAll<HTMLElement>(`[${ALIGNED_ATTR}]`),
  ];
  if (!window.matchMedia(MOBILE_QUERY).matches) {
    aligned.forEach(clearAlign);
    return;
  }

  const header = document.querySelector<HTMLElement>(".v-app-bar");
  if (!header) return;
  const headerRect = header.getBoundingClientRect();
  const overflowSheets = visibleSheets(".mobile-overflow-sheet");
  overflowSheets.forEach((sheet) => {
    const content = overlayContentFor(sheet);
    if (content) placeToHeader(content, headerRect, headerRect.bottom + 8);
  });

  const overflowSheet = overflowSheets[0];
  const nestedTop = overflowSheet
    ? overflowSheet.getBoundingClientRect().bottom + 8
    : undefined;

  [".profile-menu-sheet", ".notif-dropdown"].forEach((selector) => {
    visibleSheets(selector).forEach((sheet) => {
      const content = overlayContentFor(sheet);
      if (!content) return;
      placeToHeader(content, headerRect, nestedTop);
    });
  });
};

export default defineNuxtPlugin((nuxtApp) => {
  let frame = 0;
  const schedule = () => {
    if (frame) return;
    frame = window.requestAnimationFrame(() => {
      frame = 0;
      syncMobileHeaderPopups();
    });
  };

  nuxtApp.hook("app:mounted", () => {
    schedule();
    window.addEventListener("resize", schedule);
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["style", "class"],
    });
  });

  nuxtApp.hook("page:finish", schedule);
});
