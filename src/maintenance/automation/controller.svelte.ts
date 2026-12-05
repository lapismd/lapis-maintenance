import type {
  AutomationPolicy,
  AutomationPort,
  AutomationSnapshot,
} from "./types";

/** One host-owned policy session shared by global and repository settings. */
export class AutomationController {
  snapshot = $state.raw<AutomationSnapshot | null>(null);
  loading = $state(false);
  saving = $state(false);
  error = $state("");
  saveError = $state("");
  notice = $state("");
  editEpoch = $state(0);
  private readAbort?: AbortController;
  private saveAbort?: AbortController;
  private disposed = false;
  constructor(private port: AutomationPort) {}
  async load(reset = false) {
    if (this.disposed || this.saving) return;
    this.readAbort?.abort();
    const abort = new AbortController();
    this.readAbort = abort;
    this.loading = true;
    this.error = "";
    try {
      const snapshot = await this.port.read(abort.signal);
      if (this.disposed || abort.signal.aborted) return;
      this.snapshot = snapshot;
      if (reset) {
        this.editEpoch++;
        this.saveError = "";
        this.notice = "Current policy loaded.";
      }
    } catch (error) {
      if (!this.disposed && !abort.signal.aborted)
        this.error =
          error instanceof Error
            ? error.message
            : "Automation settings are unavailable. Retry shortly.";
    } finally {
      if (this.readAbort === abort) this.loading = false;
    }
  }
  async save(
    repository: string | null,
    policy: AutomationPolicy | null,
    expectedRevision: number,
  ) {
    if (this.saving || this.disposed) return;
    this.readAbort?.abort();
    this.loading = false;
    this.saveAbort = new AbortController();
    this.saving = true;
    this.saveError = "";
    this.notice = "";
    try {
      const snapshot = await this.port.save(
        { expectedRevision, repository, policy },
        this.saveAbort.signal,
      );
      if (this.disposed || this.saveAbort.signal.aborted) return;
      this.snapshot = snapshot;
      this.editEpoch++;
      this.notice = `Saved policy revision ${snapshot.revision}. The coordinator will apply it on its next run.`;
    } catch (error) {
      if (!this.disposed && !this.saveAbort.signal.aborted)
        this.saveError =
          error instanceof Error
            ? error.message
            : "The save could not be confirmed. Reload the current policy before retrying.";
    } finally {
      if (!this.disposed) this.saving = false;
    }
  }
  dispose() {
    this.disposed = true;
    this.readAbort?.abort();
    this.saveAbort?.abort();
    this.snapshot = null;
    this.error = this.saveError = this.notice = "";
    this.loading = this.saving = false;
  }
}
