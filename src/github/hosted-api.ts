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
    return this.response(
      await this.send("/api/maintenance", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        redirect: "error",
        signal,
        headers: {
          "content-type": "application/json",
          "x-csrf-token": this.csrf,
        },
        body: JSON.stringify({
          operation,
          selection: this.selection,
          ...value,
        }),
      }),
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
}
