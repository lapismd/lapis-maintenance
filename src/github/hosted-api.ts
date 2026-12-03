import { GithubError } from "./transport";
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
    return this.response(
      await this.send("/api/session", {
        credentials: "same-origin",
        cache: "no-store",
        signal,
        redirect: "error",
      }),
    );
  }
  async request<T>(
    operation: string,
    value: Record<string, unknown>,
    signal: AbortSignal,
  ): Promise<T> {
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
      if (attempt >= 150)
        throw new GithubError(
          503,
          "Background synchronization has not collected this data yet. Retry shortly.",
        );
      await waitForSync(signal);
    }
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
