const COMPACT_CLASS = "mobile-icon-btn--compact";
const ICON_START_CLASS = "mobile-actions--icon-start";
const MOBILE_QUERY = "(max-width: 959.98px)";

const groupFor = (button: HTMLElement) =>
  button.closest<HTMLElement>(".messages-toolbar-actions") ||
  button.closest<HTMLElement>(".v-toolbar__content") ||
  button.closest<HTMLElement>(".v-card-actions") ||
  button.closest<HTMLElement>(".dash-user-card") ||
  button.parentElement;

const groupOverflows = (group: HTMLElement) => {
  const groupRect = group.getBoundingClientRect();
  if (group.scrollWidth > group.clientWidth + 1) return true;
  return [...group.querySelectorAll<HTMLElement>(".v-btn")].some((button) => {
    const rect = button.getBoundingClientRect();
    return (
      rect.right > groupRect.right + 1 || rect.left < groupRect.left - 1
    );
  });
};

const visibleButtons = (group: HTMLElement) =>
  [...group.querySelectorAll<HTMLElement>(".v-btn")].filter((button) => {
    const style = window.getComputedStyle(button);
    return style.display !== "none" && style.visibility !== "hidden";
  });

const groupIsIconOnly = (group: HTMLElement) => {
  const buttons = visibleButtons(group);
  if (!buttons.length) return false;
  return buttons.every(
    (button) =>
      button.classList.contains("v-btn--icon") ||
      button.classList.contains(COMPACT_CLASS),
  );
};

const syncMobileButtonLabels = () => {
  const buttons = [
    ...document.querySelectorAll<HTMLElement>(".mobile-icon-btn"),
  ];
  buttons.forEach((button) => button.classList.remove(COMPACT_CLASS));
  document
    .querySelectorAll<HTMLElement>(`.${ICON_START_CLASS}`)
    .forEach((group) => group.classList.remove(ICON_START_CLASS));
  if (!window.matchMedia(MOBILE_QUERY).matches) return;

  const groups = new Set<HTMLElement>();
  buttons.forEach((button) => {
    const group = groupFor(button);
    if (group) groups.add(group);
  });
  document
    .querySelectorAll<HTMLElement>(
      ".list-toolbar .v-toolbar__content, .crud-tbl .v-toolbar__content, .list-toolbar-row, .messages-toolbar-actions, .v-card-actions, .dash-user-card",
    )
    .forEach((group) => groups.add(group));

  groups.forEach((group) => {
    if (groupOverflows(group)) {
      group
        .querySelectorAll<HTMLElement>(".mobile-icon-btn")
        .forEach((button) => button.classList.add(COMPACT_CLASS));
    }
    if (groupIsIconOnly(group)) {
      group.classList.add(ICON_START_CLASS);
    }
  });
};

export default defineNuxtPlugin((nuxtApp) => {
  let frame = 0;
  const schedule = () => {
    if (frame) return;
    frame = window.requestAnimationFrame(() => {
      frame = 0;
      syncMobileButtonLabels();
    });
  };

  nuxtApp.hook("app:mounted", () => {
    schedule();
    window.addEventListener("resize", schedule);
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });
  });

  nuxtApp.hook("page:finish", schedule);
});
