import type { IncomingMessage, ServerResponse } from "node:http";
import { AuthStore, equal, type AuthSession } from "./auth-store";
import { cookie, cookies, redirect, HttpError } from "./http";
import type { GithubUser } from "../src/github/models";
export const SESSION_COOKIE = "__Host-maintenance_session",
  STATE_COOKIE = "__Host-maintenance_oauth";
export interface AuthConfig {
  origin: string;
  clientId: string;
  clientSecret: string;
  login: string;
  githubId: number;
}
function publicIdentity(user: GithubUser): GithubUser {
  return {
    id: user.id,
    login: user.login,
    name: user.name,
    avatar_url: user.avatar_url,
    html_url: user.html_url,
  };
}
export class Authentication {
  private attempts = new Map<string, { start: number; count: number }>();
  constructor(
    readonly store: AuthStore,
    readonly config: AuthConfig,
    private send: typeof fetch = fetch,
  ) {}
  allowed(session: AuthSession) {
    return (
      session.user.id === this.config.githubId &&
      session.user.login.toLowerCase() === this.config.login.toLowerCase()
    );
  }
  require(request: IncomingMessage) {
    const session = this.store.session(cookies(request).get(SESSION_COOKIE));
    if (!session || !this.allowed(session))
      throw new HttpError(401, "Sign in with GitHub to continue.");
    return session;
  }
  csrf(request: IncomingMessage, session: AuthSession) {
    if (
      request.headers.origin !== this.config.origin ||
      typeof request.headers["x-csrf-token"] !== "string" ||
      !equal(request.headers["x-csrf-token"], session.csrf)
    )
      throw new HttpError(
        403,
        "The session or form expired. Reload before continuing.",
      );
  }
  async identity(session: AuthSession, signal?: AbortSignal) {
    const response = await this.send("https://api.github.com/user", {
      headers: {
        authorization: "Bearer " + session.token,
        accept: "application/vnd.github+json",
      },
      redirect: "error",
      signal: AbortSignal.any([
        AbortSignal.timeout(20_000),
        ...(signal ? [signal] : []),
      ]),
    });
    if (response.status === 401) {
      this.store.delete(session.id);
      throw new HttpError(401, "GitHub authorization ended. Sign in again.");
    }
    if (!response.ok) {
      const error = new HttpError(
        503,
        "GitHub could not validate the session. Your sign-in is retained; retry after background sync recovers.",
      );
      const reset = Number(response.headers.get("x-ratelimit-reset")) * 1000;
      const retry = Number(response.headers.get("retry-after")) * 1000;
      throw Object.assign(error, {
        retryAt: Math.max(
          Date.now() + 60_000,
          reset || 0,
          Date.now() + (retry || 0),
        ),
      });
    }
    const identity = (await response.json()) as GithubUser;
    if (
      identity.id !== session.user.id ||
      identity.login.toLowerCase() !== session.user.login.toLowerCase()
    ) {
      this.store.delete(session.id);
      throw new HttpError(401, "GitHub identity changed. Sign in again.");
    }
    return publicIdentity(identity);
  }
  async handle(request: IncomingMessage, response: ServerResponse, url: URL) {
    if (
      request.method === "GET" &&
      ["/auth/signin", "/auth/callback"].includes(url.pathname)
    ) {
      const now = Date.now(),
        key = request.socket.remoteAddress ?? "proxy";
      for (const [address, value] of this.attempts)
        if (now - value.start > 600_000) this.attempts.delete(address);
      const current = this.attempts.get(key) ?? { start: now, count: 0 };
      if (++current.count > 60 || this.attempts.size > 1000)
        throw new HttpError(429, "Too many sign-in attempts. Retry shortly.");
      this.attempts.set(key, current);
    }
    if (request.method === "GET" && url.pathname === "/auth/signin") {
      const raw = url.searchParams.get("return_to") ?? "/";
      const safe =
        raw.startsWith("/") &&
        !raw.startsWith("//") &&
        !/[\\\x00-\x1f]/.test(raw)
          ? raw
          : "/";
      const state = this.store.state(safe);
      const query = new URLSearchParams({
        client_id: this.config.clientId,
        redirect_uri: this.config.origin + "/auth/callback",
        state: state.state,
        code_challenge: state.challenge,
        code_challenge_method: "S256",
        scope: "repo",
        allow_signup: "false",
      });
      redirect(response, "https://github.com/login/oauth/authorize?" + query, [
        cookie(STATE_COOKIE, state.state, 600),
      ]);
      return true;
    }
    if (request.method === "GET" && url.pathname === "/auth/callback") {
      const state = url.searchParams.get("state") ?? "",
        expected = cookies(request).get(STATE_COOKIE) ?? "";
      response.setHeader("set-cookie", cookie(STATE_COOKIE, "", 0));
      if (!state || !expected || !equal(state, expected))
        throw new HttpError(400, "GitHub sign-in expired. Start again.");
      const stored = this.store.consume(state),
        code = url.searchParams.get("code");
      if (!stored || !code)
        throw new HttpError(400, "GitHub sign-in expired. Start again.");
      const exchange = await this.send(
        "https://github.com/login/oauth/access_token",
        {
          method: "POST",
          headers: {
            accept: "application/json",
            "content-type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams({
            client_id: this.config.clientId,
            client_secret: this.config.clientSecret,
            code,
            code_verifier: stored.verifier,
            redirect_uri: this.config.origin + "/auth/callback",
          }),
          redirect: "error",
          signal: AbortSignal.timeout(20_000),
        },
      );
      if (!exchange.ok)
        throw new HttpError(503, "GitHub sign-in is temporarily unavailable.");
      const token = (await exchange.json()) as {
        access_token?: string;
        scope?: string;
      };
      if (!token.access_token || !token.scope?.split(/[ ,]+/).includes("repo"))
        throw new HttpError(
          403,
          "Repository authorization is required for Maintenance controls.",
        );
      const who = await this.send("https://api.github.com/user", {
        headers: {
          authorization: "Bearer " + token.access_token,
          accept: "application/vnd.github+json",
        },
        redirect: "error",
        signal: AbortSignal.timeout(20_000),
      });
      if (!who.ok)
        throw new HttpError(
          403,
          "GitHub did not confirm the approved identity.",
        );
      const user = publicIdentity((await who.json()) as GithubUser);
      if (
        user.id !== this.config.githubId ||
        user.login?.toLowerCase() !== this.config.login.toLowerCase()
      )
        throw new HttpError(
          403,
          "This GitHub account is not authorized for Maintenance.",
        );
      const session = this.store.create(user, token.access_token);
      redirect(response, stored.returnTo, [
        cookie(STATE_COOKIE, "", 0),
        cookie(SESSION_COOKIE, session, 7 * 86_400),
      ]);
      return true;
    }
    if (request.method === "POST" && url.pathname === "/auth/signout") {
      const session = this.require(request);
      this.csrf(request, session);
      this.store.delete(session.id);
      response.writeHead(204, {
        "set-cookie": cookie(SESSION_COOKIE, "", 0),
        "cache-control": "no-store",
      });
      response.end();
      return true;
    }
    return false;
  }
}
