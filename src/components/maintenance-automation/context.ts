import { getContext, setContext } from "svelte";
import type { AutomationController } from "../../maintenance/automation/controller.svelte";
const key = Symbol("maintenance-automation-settings");
export function provideAutomation(
  controller: () => AutomationController | null,
  navigate?: (repository?: string) => void,
  reconcile?: () => void,
) {
  setContext(key, { controller, navigate, reconcile });
}
export function automationContext() {
  return getContext<
    | {
        controller: () => AutomationController | null;
        navigate?: (repository?: string) => void;
        reconcile?: () => void;
      }
    | undefined
  >(key);
}
