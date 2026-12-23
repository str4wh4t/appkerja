export default defineNuxtPlugin((nuxtApp) => {
  const { startPageLoad, finishPageLoad } = useGraphqlLoading();
  let firstPaintDone = false;
  let navPending = false;
  let firstPageFinished = false;
  let appMounted = false;

  const finishFirstPaint = () => {
    if (firstPaintDone || !firstPageFinished || !appMounted) return;
    firstPaintDone = true;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        finishPageLoad();
      });
    });
  };

  nuxtApp.hook("app:mounted", () => {
    appMounted = true;
    finishFirstPaint();
  });

  useRouter().beforeEach((to, from) => {
    if (to.path === from.path) return;
    if (!firstPaintDone || navPending) return;
    navPending = true;
    startPageLoad();
  });

  nuxtApp.hook("page:finish", () => {
    if (!firstPaintDone) {
      firstPageFinished = true;
      finishFirstPaint();
      return;
    }
    if (!navPending) return;
    navPending = false;
    finishPageLoad();
  });

  window.setTimeout(() => {
    if (firstPaintDone) return;
    firstPageFinished = true;
    appMounted = true;
    finishFirstPaint();
  }, 8000);
});
