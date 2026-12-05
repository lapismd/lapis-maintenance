import { afterEach, expect, it } from "vitest";
import { generateKeyPairSync, sign } from "node:crypto";
import { AutomationStore } from "./automation-store";
import { AuthStore } from "./auth-store";
import { createMaintenanceServer } from "./app";
import { openStore, saveRepositories } from "./store";
import { SyncedResources } from "./synced-resources";
import { defaultAutomationPolicy } from "../src/maintenance/automation/policy";

const cleanup: (() => Promise<void> | void)[] = [];
afterEach(async () => {
  for (const fn of cleanup.splice(0).reverse()) await fn();
});
const user = {
  id: 42,
  login: "fixture",
  name: "Fixture",
  avatar_url: "",
  html_url: "https://github.com/fixture",
};
const config = {
  origin: "https://maintenance.example",
  clientId: "fixture",
  clientSecret: "fixture",
  login: user.login,
  githubId: user.id,
};
const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
});
const jwk = {
  ...publicKey.export({ format: "jwk" }),
  kid: "fixture-key",
  alg: "RS256",
  use: "sig",
};
function token(changes: Record<string, unknown> = {}) {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(
    JSON.stringify({ alg: "RS256", kid: jwk.kid }),
  ).toString("base64url");
  const claims = Buffer.from(
    JSON.stringify({
      iss: "https://token.actions.githubusercontent.com",
      aud: config.origin + "/api/automation/policy",
      sub: "repo:lapismd@311425888/dependency-automation@1441766132:ref:refs/heads/main",
      repository: "lapismd/dependency-automation",
      repository_id: "1441766132",
      ref: "refs/heads/main",
      workflow_ref:
        "lapismd/dependency-automation/.github/workflows/reconcile.yml@refs/heads/main",
      event_name: "workflow_dispatch",
      sha: "a".repeat(40),
      workflow_sha: "a".repeat(40),
      iat: now,
      nbf: now - 600,
      exp: now + 300,
      run_id: "123",
      run_attempt: "1",
      ...changes,
    }),
  ).toString("base64url");
  return `${header}.${claims}.${sign("RSA-SHA256", Buffer.from(`${header}.${claims}`), privateKey).toString("base64url")}`;
}
async function fixture() {
  const db = openStore(":memory:");
  const auth = new AuthStore(
    ":memory:",
    "fixture-session-secret-at-least-thirty-two-bytes",
  );
  saveRepositories(db, [
    "lapismd/lapis-notes",
    "lapismd/dependency-automation",
  ]);
  const cookie = auth.create(user, "fixture-oauth");
  const session = auth.session(cookie)!;
  new SyncedResources(db).authorize(session.partition, [
    "lapismd/lapis-notes",
    "lapismd/dependency-automation",
  ]);
  let admin = true;
  const calls: string[] = [];
  const send: typeof fetch = async (input) => {
    const url = String(input);
    calls.push(url);
    if (url === "https://api.github.com/user") return Response.json(user);
    if (url.startsWith("https://api.github.com/repos/"))
      return Response.json({
        full_name: url.slice("https://api.github.com/repos/".length),
        permissions: { admin },
        archived: false,
      });
    if (url === "https://token.actions.githubusercontent.com/.well-known/jwks")
      return Response.json({ keys: [jwk] });
    throw Error("Unexpected provider IO");
  };
  const app = createMaintenanceServer({
    db,
    auth,
    config,
    assets: "/nonexistent",
    send,
    backgroundSync: false,
  });
  await new Promise<void>((done) => app.server.listen(0, "127.0.0.1", done));
  const address = app.server.address();
  if (!address || typeof address === "string") throw Error();
  cleanup.push(() => {
    auth.close();
    db.close();
  });
  cleanup.push(() => app.close());
  const root = `http://127.0.0.1:${address.port}`;
  const headers = {
    cookie: `__Host-maintenance_session=${cookie}`,
    origin: config.origin,
    "x-csrf-token": session.csrf,
    "content-type": "application/json",
  };
  return {
    db,
    root,
    headers,
    calls,
    deny: () => {
      admin = false;
    },
  };
}
it("reads policy without GitHub IO and saves only with CSRF, fresh admin permission and revision CAS", async () => {
  const f = await fixture();
  const get = () => fetch(f.root + "/api/automation", { headers: f.headers });
  const response = await get();
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  const initial = await response.json();
  expect(initial.document.defaults.enabled).toBe(true);
  expect(f.calls).toEqual([]);
  const input = {
    expectedRevision: 0,
    repository: "lapismd/lapis-notes",
    policy: {
      ...defaultAutomationPolicy(),
      enabled: false,
      reason: "Source review",
    },
  };
  const save = (value = input, headers = f.headers) =>
    fetch(f.root + "/api/automation", {
      method: "POST",
      headers,
      body: JSON.stringify(value),
    });
  expect(
    (await save(input, { ...f.headers, "x-csrf-token": "wrong" })).status,
  ).toBe(403);
  expect(f.calls).toHaveLength(0);
  expect((await save()).status).toBe(503);
  const store = new AutomationStore(f.db);
  const p = store.policy();
  store.observe({
    revision: p.revision,
    digest: p.digest,
    runId: "100",
    runAttempt: "1",
    sourceSha: "a".repeat(40),
    observedAt: new Date().toISOString(),
    repositories: [],
  });
  expect((await save()).status).toBe(200);
  expect(f.calls).toEqual([
    "https://api.github.com/user",
    "https://api.github.com/repos/lapismd/lapis-notes",
  ]);
  expect((await save()).status).toBe(409);
  expect(f.calls).toHaveLength(2);
  f.deny();
  expect((await save({ ...input, expectedRevision: 1 })).status).toBe(403);
  expect((await (await get()).json()).revision).toBe(1);
  expect(
    f.db.prepare("SELECT count(*) n FROM maintenance_automation_audit").get()
      ?.n,
  ).toBe(1);
});
it("accepts only the exact signed coordinator identity and binds application to its policy and run", async () => {
  const f = await fixture();
  const read = (identity: string) =>
    fetch(f.root + "/api/automation/policy", {
      headers: { authorization: `Bearer ${identity}` },
    });
  expect((await read(token({ ref: "refs/heads/untrusted" }))).status).toBe(401);
  expect((await read(token({ aud: "another-service" }))).status).toBe(401);
  expect(
    (
      await read(
        token({
          sub: "repo:lapismd/dependency-automation:ref:refs/heads/main",
        }),
      )
    ).status,
  ).toBe(401);
  expect(
    (
      await read(
        token({
          sub: "repo:lapismd@1/dependency-automation@1441766132:ref:refs/heads/main",
        }),
      )
    ).status,
  ).toBe(401);
  expect((await read(token({ repository_id: "1" }))).status).toBe(401);
  expect((await read(token({ event_name: "pull_request" }))).status).toBe(401);
  expect((await read(token({ exp: 1 }))).status).toBe(401);
  const now = Math.floor(Date.now() / 1000);
  for (const times of [
    { nbf: now - 601 },
    { nbf: now + 60 },
    { iat: now + 60 },
    { exp: now + 601 },
    { exp: now - 1 },
    { exp: now },
  ])
    expect((await read(token({ iat: now, ...times }))).status).toBe(401);
  expect(
    (
      await read(
        token({
          workflow_ref:
            "lapismd/dependency-automation/.github/workflows/other.yml@refs/heads/main",
        }),
      )
    ).status,
  ).toBe(401);
  expect((await read(token({ workflow_sha: "b".repeat(40) }))).status).toBe(
    401,
  );
  expect(
    (
      await fetch(f.root + "/api/automation/applied", {
        method: "POST",
        headers: {
          authorization: `Bearer ${token()}`,
          "content-type": "application/json",
        },
        body: "{}",
      })
    ).status,
  ).toBe(400);
  const invalid = token().split(".");
  invalid[2] = "a".repeat(342);
  expect((await read(invalid.join("."))).status).toBe(401);
  const response = await read(token());
  expect(response.status).toBe(200);
  const p = await response.json();
  expect(p.revision).toBe(0);
  const apply = (digest = p.digest) =>
    fetch(f.root + "/api/automation/applied", {
      method: "POST",
      headers: {
        authorization: `Bearer ${token()}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        revision: p.revision,
        digest,
        repositories: [
          {
            repository: "lapismd/lapis-notes",
            sourceSha: "b".repeat(40),
            packages: ["@lapis-notes/api"],
            supportedPackages: [],
            profile: "workspace",
            qualification: "qualified",
            holds: [],
          },
        ],
      }),
    });
  expect((await apply("c".repeat(64))).status).toBe(409);
  expect((await apply()).status).toBe(200);
  const visible = await (
    await fetch(f.root + "/api/automation", { headers: f.headers })
  ).json();
  expect(visible.application.runId).toBe("123");
  expect(visible.application.repositories[0].supportedPackages).toEqual([]);
  expect(JSON.stringify(visible)).not.toContain("fixture-oauth");
  expect(f.calls.filter((url) => url.includes("token.actions"))).toHaveLength(
    1,
  );
});
