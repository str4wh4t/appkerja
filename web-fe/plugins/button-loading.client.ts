export default defineNuxtPlugin(() => {
  const { setButtonLoading } = useGraphqlLoading();

  const syncButtonLoading = () => {
    setButtonLoading(Boolean(document.querySelector(".v-btn--loading")));
  };

  const observer = new MutationObserver(() => {
    syncButtonLoading();
  });

  const startObserver = () => {
    if (!document.body) return;
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["class"],
    });
    document.addEventListener(
      "click",
      (event) => {
        const target = event.target;
        if (!(target instanceof Element) || !target.closest(".v-btn")) return;
        setButtonLoading(true);
        window.setTimeout(syncButtonLoading, 50);
      },
      true,
    );
    syncButtonLoading();
  };

  if (document.body) startObserver();
  else window.addEventListener("DOMContentLoaded", startObserver, { once: true });
});
