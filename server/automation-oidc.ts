import { createPublicKey, verify, type JsonWebKey } from "node:crypto";
import type { IncomingMessage } from "node:http";
import { HttpError } from "./http";

const issuer = "https://token.actions.githubusercontent.com";
const repository = "lapismd/dependency-automation";
const workflow = `${repository}/.github/workflows/reconcile.yml@refs/heads/main`;
export interface CoordinatorIdentity {
  runId: string;
  runAttempt: string;
  sourceSha: string;
}
/** Exact trusted main workflow, with bounded cached issuer keys and no shared secret. */
export class AutomationOidc {
  private keys: (JsonWebKey & { kid?: string; alg?: string; use?: string })[] =
    [];
  private expires = 0;
  private refreshed = 0;
  private pending?: Promise<void>;
  constructor(
    private audience: string,
    private send: typeof fetch = fetch,
    private now = Date.now,
  ) {}
  async identity(request: IncomingMessage): Promise<CoordinatorIdentity> {
    const auth = request.headers.authorization;
    if (
      typeof auth !== "string" ||
      !auth.startsWith("Bearer ") ||
      auth.length > 16_384
    )
      throw new HttpError(401, "A coordinator identity token is required.");
    const parts = auth.slice(7).split(".");
    try {
      if (
        parts.length !== 3 ||
        parts.some((part) => !/^[A-Za-z0-9_-]+$/.test(part))
      )
        throw Error();
      const header = JSON.parse(
        Buffer.from(parts[0]!, "base64url").toString("utf8"),
      );
      const c = JSON.parse(
        Buffer.from(parts[1]!, "base64url").toString("utf8"),
      );
      const seconds = this.now() / 1000;
      if (
        header.alg !== "RS256" ||
        header.crit !== undefined ||
        typeof header.kid !== "string" ||
        header.kid.length > 150 ||
        c.iss !== issuer ||
        c.aud !== this.audience ||
        c.sub !==
          "repo:lapismd@311425888/dependency-automation@1441766132:ref:refs/heads/main" ||
        c.repository !== repository ||
        c.repository_id !== "1441766132" ||
        c.ref !== "refs/heads/main" ||
        c.workflow_ref !== workflow ||
        !["schedule", "workflow_dispatch", "repository_dispatch"].includes(
          c.event_name,
        ) ||
        !/^[a-f0-9]{40}$/.test(c.sha ?? "") ||
        c.workflow_sha !== c.sha ||
        ![c.iat, c.nbf, c.exp].every(Number.isSafeInteger) ||
        c.iat > seconds + 30 ||
        c.nbf > seconds + 30 ||
        c.exp <= seconds ||
        c.exp - c.iat > 600 ||
        c.exp <= c.iat ||
        // GitHub backdates nbf ten minutes; the issued lifetime stays bounded.
        c.nbf < c.iat - 600 ||
        typeof c.run_id !== "string" ||
        !/^[1-9]\d{0,19}$/.test(c.run_id) ||
        typeof c.run_attempt !== "string" ||
        !/^[1-9]\d{0,5}$/.test(c.run_attempt)
      )
        throw Error();
      if (this.expires <= this.now()) await this.refresh();
      let key = this.keys.find((key) => key.kid === header.kid);
      if (!key && this.now() - this.refreshed >= 30_000) {
        await this.refresh();
        key = this.keys.find((key) => key.kid === header.kid);
      }
      if (
        !key ||
        key.kty !== "RSA" ||
        (key.alg && key.alg !== "RS256") ||
        (key.use && key.use !== "sig")
      )
        throw Error();
      if (
        !verify(
          "RSA-SHA256",
          Buffer.from(`${parts[0]}.${parts[1]}`),
          createPublicKey({ key, format: "jwk" }),
          Buffer.from(parts[2]!, "base64url"),
        )
      )
        throw Error();
      return { runId: c.run_id, runAttempt: c.run_attempt, sourceSha: c.sha };
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new HttpError(
        401,
        "The coordinator identity is invalid or expired.",
      );
    }
  }
  private async refresh() {
    this.pending ??= (async () => {
      this.refreshed = this.now();
      try {
        const response = await this.send(`${issuer}/.well-known/jwks`, {
          signal: AbortSignal.timeout(5000),
          redirect: "error",
          cache: "no-store",
        });
        if (
          !response.ok ||
          Number(response.headers.get("content-length") ?? 0) > 65_536
        )
          throw Error();
        const reader = response.body?.getReader();
        if (!reader) throw Error();
        const chunks: Uint8Array[] = [];
        let size = 0;
        try {
          for (;;) {
            const next = await reader.read();
            if (next.done) break;
            size += next.value.length;
            if (size > 65_536) throw Error();
            chunks.push(next.value);
          }
        } finally {
          await reader.cancel();
        }
        const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        if (
          !Array.isArray(data.keys) ||
          !data.keys.length ||
          data.keys.length > 20
        )
          throw Error();
        this.keys = data.keys;
        this.expires = this.now() + 300_000;
      } catch {
        this.keys = [];
        this.expires = 0;
        throw new HttpError(
          503,
          "Coordinator identity verification is temporarily unavailable.",
        );
      }
    })().finally(() => {
      this.pending = undefined;
    });
    await this.pending;
  }
}
