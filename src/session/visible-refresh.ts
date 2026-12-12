import type { MaintenanceController } from "../maintenance/controller.svelte";
/** The host owns the timer; hidden tabs do no periodic network work. */
export function startVisibleRefresh(
  controller: MaintenanceController,
  page: Pick<
    Document,
    "visibilityState" | "addEventListener" | "removeEventListener"
  > = document,
  host:
    | Pick<Window, "addEventListener" | "removeEventListener">
    | undefined = typeof window === "undefined" ? undefined : window,
) {
  let lastRefresh = Date.now();
  const run = (minimumAge: number) => {
    if (
      page.visibilityState !== "visible" ||
      Date.now() - lastRefresh < minimumAge ||
      ["loading", "refreshing"].includes(controller.phase)
    )
      return;
    lastRefresh = Date.now();
    void controller.refresh();
  };
  const refresh = () => run(60_000),
    wake = () => run(5_000);
  const timer = setInterval(refresh, 60_000);
  page.addEventListener("visibilitychange", wake);
  page.addEventListener("resume", wake);
  for (const event of ["focus", "pageshow", "online"])
    host?.addEventListener(event, wake);
  return () => {
    clearInterval(timer);
    page.removeEventListener("visibilitychange", wake);
    page.removeEventListener("resume", wake);
    for (const event of ["focus", "pageshow", "online"])
      host?.removeEventListener(event, wake);
  };
}
