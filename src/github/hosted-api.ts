import { GithubError } from "./transport";
import type {
  AutomationPort,
  AutomationSnapshot,
} from "../maintenance/automation/types";
import type {
  GithubUser,
  RepositoryDefault,
  RepositorySelection,
} from "./models";
export interface HostedIdentity {
  user: GithubUser;
  csrf: string;
  partition: string;
  repositories: RepositoryDefault[];
}
/** The hosted browser sends only typed domain operations and a CSRF token. */
export class HostedApi {
  csrf = "";
  selection: RepositorySelection = { additions: [], exclusions: [] };
  onUnauthorized = () => {};
  constructor(private send: typeof fetch = globalThis.fetch.bind(globalThis)) {}
  async identity(signal: AbortSignal): Promise<HostedIdentity> {
    return bounded(signal, 20_000, async (signal) =>
      this.response(
        await this.send("/api/session", {
          credentials: "same-origin",
          cache: "no-store",
          signal,
          redirect: "error",
        }),
      ),
    );
  }
  async request<T>(
    operation: string,
    value: Record<string, unknown>,
    signal: AbortSignal,
  ): Promise<T> {
    return bounded(
      signal,
      operation === "command" ? 60_000 : 20_000,
      async (signal) => {
        for (let attempt = 0; ; attempt++) {
          signal.throwIfAborted();
          const response = await this.send("/api/maintenance", {
            method: "POST",
            credentials: "same-origin",
            cache: "no-store",
            redirect: "error",
            signal,
            headers: {
              "content-type": "application/json",
              "x-csrf-token": this.csrf,
              "x-maintenance-client": "2",
            },
            body: JSON.stringify({
              operation,
              selection: this.selection,
              ...value,
            }),
          });
          if (response.status !== 202) return this.response(response);
          const pending = await response.json();
          if (pending.pending !== true || operation === "command")
            throw new GithubError(503, "Unexpected server response.");
          if (attempt >= 19)
            throw new GithubError(
              503,
              "The server is still synchronizing this resource. Retry shortly; GitHub may be temporarily unavailable or rate limited.",
            );
          await waitForSync(signal);
        }
      },
      operation === "command",
    );
  }
  private async response<T>(response: Response): Promise<T> {
    if (response.status === 401) this.onUnauthorized();
    const value = await response.json();
    if (!response.ok)
      throw new GithubError(
        response.status,
        typeof value.error === "string"
          ? value.error
          : "Maintenance data is unavailable.",
      );
    return value as T;
  }
  async signout() {
    await this.send("/auth/signout", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
      headers: { "x-csrf-token": this.csrf },
      signal: AbortSignal.timeout(20_000),
    });
  }
  automationPort(): AutomationPort {
    const call = (
      method: "GET" | "POST",
      value: unknown,
      signal: AbortSignal,
    ) =>
      bounded(
        signal,
        method === "POST" ? 60_000 : 20_000,
        async (signal) =>
          this.response<AutomationSnapshot>(
            await this.send("/api/automation", {
              method,
              signal,
              credentials: "same-origin",
              cache: "no-store",
              redirect: "error",
              headers: {
                "content-type": "application/json",
                "x-csrf-token": this.csrf,
              },
              ...(method === "POST" ? { body: JSON.stringify(value) } : {}),
            }),
          ),
        method === "POST",
      );
    return {
      read: (signal) => call("GET", undefined, signal),
      save: (value, signal) => call("POST", value, signal),
    };
  }
}
/** Bounds the whole operation, including response bodies and pending sync waits. */
function bounded<T>(
  signal: AbortSignal,
  milliseconds: number,
  run: (signal: AbortSignal) => Promise<T>,
  command = false,
): Promise<T> {
  signal.throwIfAborted();
  const abort = new AbortController();
  const combined = AbortSignal.any([signal, abort.signal]);
  const timer = setTimeout(
    () =>
      abort.abort(
        new GithubError(
          503,
          command
            ? "The command response timed out. Check the target before retrying; its outcome may be uncertain."
            : "The Maintenance server did not finish this read. Retry shortly; background synchronization may be delayed.",
        ),
      ),
    milliseconds,
  );
  let cancelled!: () => void;
  const interrupted = new Promise<never>((_, reject) => {
    cancelled = () => reject(combined.reason);
    combined.addEventListener("abort", cancelled, { once: true });
  });
  return Promise.race([run(combined), interrupted]).finally(() => {
    clearTimeout(timer);
    combined.removeEventListener("abort", cancelled);
  });
}
function waitForSync(signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const finish = () => {
      signal.removeEventListener("abort", abort);
      resolve();
    };
    const timer = setTimeout(finish, 1000);
    const abort = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
      reject(signal.reason);
    };
    signal.addEventListener("abort", abort, { once: true });
    if (signal.aborted) abort();
  });
}
