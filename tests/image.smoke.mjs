import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";
const image = process.env.LAPIS_TEST_IMAGE ?? "lapis-maintenance:ci";
const docker = (...args) =>
  execFileSync("docker", args, { encoding: "utf8", timeout: 60_000 }).trim();
test("cold image serves the Maintenance PWA, authenticates private APIs and contains no AI runtime", async (t) => {
  const container = docker(
    "run",
    "-d",
    "--read-only",
    "--tmpfs",
    "/tmp:mode=1777",
    "--cap-drop",
    "ALL",
    "--security-opt",
    "no-new-privileges:true",
    "--mount",
    "type=volume,destination=/data",
    "-p",
    "127.0.0.1::3005",
    "-e",
    "LAPIS_ORIGIN=https://fixture.example",
    "-e",
    "LAPIS_OAUTH_CLIENT_ID=fixture-client",
    "-e",
    "LAPIS_OAUTH_CLIENT_SECRET=fixture-secret",
    "-e",
    "LAPIS_SESSION_KEY=fixture-session-key-at-least-32-characters",
    image,
  );
  t.after(() => docker("rm", "-f", "-v", container));
  const port = JSON.parse(docker("inspect", container))[0].NetworkSettings
    .Ports["3005/tcp"][0].HostPort;
  const url = `http://127.0.0.1:${port}`;
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      ready = (await fetch(url + "/readyz")).ok;
    } catch {}
    if (ready) break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.equal(ready, true, "Cold server must become ready");
  const shell = await fetch(url + "/");
  assert.equal(shell.status, 200);
  assert.match(await shell.text(), /Lapis Maintenance/);
  const manifest = await (await fetch(url + "/manifest.webmanifest")).json();
  assert.equal(manifest.display, "standalone");
  assert.equal(new URL(manifest.scope, url + "/").pathname, "/");
  assert.equal((await fetch(url + "/api/session")).status, 401);
  assert.equal(
    (await fetch(url + "/api/maintenance", { method: "POST" })).status,
    401,
  );
  assert.equal((await fetch(url + "/freshz")).status, 503);
  assert.equal((await fetch(url + "/server/auth-store.ts")).status, 404);
  const signin = await fetch(url + "/auth/signin", { redirect: "manual" });
  assert.equal(signin.status, 303);
  assert.equal(
    new URL(signin.headers.get("location")).searchParams.get("scope"),
    "repo",
  );
  docker(
    "exec",
    container,
    "node",
    "-e",
    "if(require('node:fs').existsSync('/usr/local/bin/opencode'))process.exit(1)",
  );
});
