import { afterEach, expect, it } from "vitest";
import { AuthStore, equal, hash } from "./auth-store";
import { Authentication } from "./auth";
import { openStore, saveRepositories } from "./store";
import { createMaintenanceServer } from "./app";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const key = "fixture-session-key-with-at-least-32-characters";
const user = {
  id: 46745434,
  login: "stevejuma",
  name: "Fixture user",
  avatar_url: "https://avatars.githubusercontent.com/u/1",
  html_url: "https://github.com/stevejuma",
};
const config = {
  origin: "https://maintenance.example",
  clientId: "fixture-client",
  clientSecret: "fixture-secret",
  login: user.login,
  githubId: user.id,
};
const cleanup: (() => Promise<void> | void)[] = [];
afterEach(async () => {
  for (const close of cleanup.splice(0).reverse()) await close();
});
it("binds encrypted credentials and one-time state to their identity and expires sessions", () => {
  const store = new AuthStore(":memory:", key);
  cleanup.push(() => store.close());
  const state = store.state("/#inbox", 1000);
  expect(store.consume(state.state, 2000)?.returnTo).toBe("/#inbox");
  expect(store.consume(state.state, 2000)).toBeUndefined();
  expect(store.consume(store.state("/", 1000).state, 601001)).toBeUndefined();
  const cookie = store.create(user, "fixture-oauth-credential", 1000),
    session = store.session(cookie, 2000)!;
  expect(session.token).toBe("fixture-oauth-credential");
  const encrypted = String(
    store.db.prepare("SELECT token FROM sessions").get()!.token,
  );
  expect(encrypted).not.toContain("fixture-oauth-credential");
  expect(() => store.open(encrypted, "wrong-session")).toThrow();
  expect(store.session(cookie, 1000 + 7 * 86_400_000)).toBeUndefined();
  expect(equal("å", "a")).toBe(false);
});
it("serves a public install shell while enforcing OAuth, identity, CSRF and API boundaries", async () => {
  const directory = await mkdtemp(join(tmpdir(), "maintenance-host-"));
  cleanup.push(() => rm(directory, { recursive: true, force: true }));
  await writeFile(
    join(directory, "index.html"),
    "<!doctype html><title>Maintenance</title>",
  );
  await writeFile(
    join(directory, "manifest.webmanifest"),
    JSON.stringify({ scope: "/", start_url: "/#inbox" }),
  );
  const db = openStore(":memory:"),
    store = new AuthStore(":memory:", key);
  saveRepositories(db, ["lapismd/example"]);
  cleanup.push(() => {
    store.close();
    db.close();
  });
  let exchanged = 0;
  const send: typeof fetch = async (input, init) => {
    if (String(input).includes("/login/oauth/access_token")) {
      exchanged++;
      expect(String(init?.body)).toContain("code_verifier=");
      return Response.json({
        access_token: "fixture-oauth-credential",
        scope: "repo",
      });
    }
    if (String(input) === "https://api.github.com/user")
      return Response.json(user);
    throw Error("Unexpected provider request");
  };
  const app = createMaintenanceServer({
    db,
    auth: store,
    config,
    assets: directory,
    send,
  });
  await new Promise<void>((resolve) =>
    app.server.listen(0, "127.0.0.1", resolve),
  );
  cleanup.push(() => app.close());
  const address = app.server.address();
  if (!address || typeof address === "string") throw Error();
  const root = `http://127.0.0.1:${address.port}`;
  expect((await fetch(root + "/")).status).toBe(200);
  expect((await fetch(root + "/manifest.webmanifest")).status).toBe(200);
  expect((await fetch(root + "/api/session")).status).toBe(401);
  expect((await fetch(root + "/server/auth-store.ts")).status).toBe(404);
  const signin = await fetch(root + "/auth/signin?return_to=%2F%23inbox", {
    redirect: "manual",
  });
  const location = new URL(signin.headers.get("location")!);
  expect(location.searchParams.get("scope")).toBe("repo");
  expect(location.searchParams.get("code_challenge_method")).toBe("S256");
  const state = location.searchParams.get("state")!;
  const invalid = await fetch(
    root + `/auth/callback?code=fixture&state=${state}`,
    { redirect: "manual" },
  );
  expect(invalid.status).toBe(400);
  expect(exchanged).toBe(0);
  const callback = await fetch(
    root + `/auth/callback?code=fixture&state=${state}`,
    {
      redirect: "manual",
      headers: { cookie: `__Host-maintenance_oauth=${state}` },
    },
  );
  expect(callback.status).toBe(303);
  expect(callback.headers.get("location")).toBe("/#inbox");
  const sessionCookie = callback.headers
    .getSetCookie()
    .find((value) => value.startsWith("__Host-maintenance_session="))!;
  expect(sessionCookie).toContain("HttpOnly; Secure; SameSite=Lax");
  const cookie = sessionCookie.split(";")[0]!;
  const identityResponse = await fetch(root + "/api/session", {
      headers: { cookie },
    }),
    identity = await identityResponse.json();
  expect(identityResponse.headers.get("cache-control")).toBe("no-store");
  expect(identity.user.id).toBe(user.id);
  expect(JSON.stringify(identity)).not.toContain("fixture-oauth-credential");
  expect(
    (
      await fetch(root + "/api/maintenance", {
        method: "POST",
        headers: { cookie, "content-type": "application/json" },
        body: '{"operation":"snapshot"}',
      })
    ).status,
  ).toBe(403);
  const headers = {
    cookie,
    origin: config.origin,
    "x-csrf-token": identity.csrf,
    "content-type": "application/json",
  };
  expect(
    (
      await fetch(root + "/api/maintenance", {
        method: "POST",
        headers,
        body: JSON.stringify({
          operation: "dispatch-target",
          selection: { additions: [], exclusions: [] },
          repository: "lapismd/example",
          workflow: { id: "../../../user", path: ".github/workflows/ci.yml" },
          ref: { ref: "refs/heads/main", sha: "a".repeat(40) },
        }),
      })
    ).status,
  ).toBe(400);
  expect(
    (
      await fetch(root + "/api/maintenance", {
        method: "POST",
        headers,
        body: JSON.stringify({
          operation: "arbitrary-github-write",
          selection: { additions: [], exclusions: [] },
        }),
      })
    ).status,
  ).toBe(400);
  expect(
    (await fetch(root + "/auth/signout", { method: "POST", headers })).status,
  ).toBe(204);
  expect(
    (await fetch(root + "/api/session", { headers: { cookie } })).status,
  ).toBe(401);
  expect(
    store.db
      .prepare("SELECT 1 FROM sessions WHERE id=?")
      .get(hash(cookie.split("=")[1]!)),
  ).toBeUndefined();
});
it("rejects a substituted GitHub numeric identity", async () => {
  const store = new AuthStore(":memory:", key);
  cleanup.push(() => store.close());
  const auth = new Authentication(store, config, async () =>
    Response.json({ ...user, id: 123 }),
  );
  const cookie = store.create(user, "fixture"),
    session = store.session(cookie)!;
  await expect(auth.identity(session)).rejects.toMatchObject({ status: 401 });
  expect(store.session(cookie)).toBeUndefined();
});
it("retains sign-in during rate limits and transient failures but revokes invalid credentials", async () => {
  const store = new AuthStore(":memory:", key);
  cleanup.push(() => store.close());
  const cookie = store.create(user, "fixture"),
    session = store.session(cookie)!;
  for (const status of [403, 429, 503]) {
    const auth = new Authentication(store, config, async () =>
      Response.json(
        {},
        {
          status,
          headers: {
            "x-ratelimit-reset": String(Math.ceil(Date.now() / 1000) + 3600),
          },
        },
      ),
    );
    await expect(auth.identity(session)).rejects.toMatchObject({
      status: 503,
      retryAt: expect.any(Number),
    });
    expect(store.session(cookie)).toBeDefined();
  }
  const invalid = new Authentication(store, config, async () =>
    Response.json({}, { status: 401 }),
  );
  await expect(invalid.identity(session)).rejects.toMatchObject({
    status: 401,
  });
  expect(store.session(cookie)).toBeUndefined();
});
