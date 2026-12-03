import { expect, it, vi } from "vitest";
import { HostedMaintenanceSession } from "./hosted-session.svelte";
import { BrowserDeviceStore, credentialKey } from "./device-store";
import { MemoryResponseCache } from "../cache/response-cache";
import type { MaintenanceSnapshot } from "../maintenance/types";
const user = {
  id: 9,
  login: "fixture",
  name: "Fixture Maintainer",
  avatar_url: "https://avatars.githubusercontent.com/u/9",
  html_url: "https://github.com/fixture",
};
const snapshot: MaintenanceSnapshot = {
  items: [
    {
      id: "run:lapismd/example:3",
      repository: "lapismd/example",
      title: "Fixture workflow",
      kind: "workflow",
      status: "failed",
      category: "product",
      updatedAt: new Date().toISOString(),
      url: "https://github.com/lapismd/example/actions/runs/3",
      reasons: [],
      target: { kind: "workflow", sha: "a".repeat(40), runId: 3, attempt: 1 },
      actions: [{ kind: "rerun-failed", label: "Rerun", available: true }],
    },
  ],
  repositories: [
    {
      repository: "lapismd/example",
      available: true,
      inventory: { pullRequests: true, workflows: true },
    },
  ],
  fetchedAt: new Date().toISOString(),
};
it("uses server ports with the shared controllers, never reads a Pages token and clears its cache on logout", async () => {
  localStorage.setItem(
    credentialKey,
    JSON.stringify({ version: 1, token: "fixture-pages-only-token" }),
  );
  const store = new BrowserDeviceStore(),
    token = vi.spyOn(store, "token"),
    cache = new MemoryResponseCache();
  const clear = vi.spyOn(cache, "clear"),
    close = vi.spyOn(cache, "close"),
    operations: string[] = [];
  const send = vi.fn<typeof fetch>(async (input, init) => {
    expect(new Headers(init?.headers).has("authorization")).toBe(false);
    expect(String(init?.body ?? "")).not.toContain("fixture-pages-only-token");
    if (input === "/api/session")
      return Response.json({
        user,
        csrf: "fixture-csrf",
        partition: "fixture-account",
        repositories: [{ repository: "lapismd/example" }],
      });
    if (input === "/auth/signout") return new Response(null, { status: 204 });
    const body = JSON.parse(String(init?.body));
    operations.push(body.operation);
    expect(new Headers(init?.headers).get("x-csrf-token")).toBe("fixture-csrf");
    if (body.operation === "report")
      return Response.json({
        state: "unavailable",
        reason: "Fixture report unavailable",
      });
    if (body.operation === "command")
      return Response.json({
        status: "accepted",
        message: "Fixture rerun accepted",
      });
    return Response.json(snapshot);
  });
  const session = new HostedMaintenanceSession(store, send, async () => ({
    cache,
  }));
  try {
    await session.restore();
    expect(session.phase).toBe("connected");
    expect(session.profile?.details.display_name).toBe(user.name);
    expect(operations).not.toContain("command");
    expect(token).not.toHaveBeenCalled();
    await session.controller!.commands.invoke(
      snapshot.items[0]!,
      "rerun-failed",
    );
    expect(operations.filter((value) => value === "command")).toHaveLength(1);
    const old = session.controller!;
    await session.disconnect();
    expect(old.snapshot).toBeNull();
    expect(session.profile).toBeNull();
    expect(clear).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledOnce();
    expect(localStorage.getItem(credentialKey)).toContain(
      "fixture-pages-only-token",
    );
  } finally {
    await session.dispose();
    localStorage.removeItem(credentialKey);
  }
});
it("returns to GitHub login on an expired cookie without opening private caches", async () => {
  const open = vi.fn(async () => ({ cache: new MemoryResponseCache() }));
  const session = new HostedMaintenanceSession(
    new BrowserDeviceStore(),
    async () => Response.json({ error: "Sign in" }, { status: 401 }),
    open,
  );
  try {
    await session.restore();
    expect(session.phase).toBe("login");
    expect(session.controller).toBeNull();
    expect(open).not.toHaveBeenCalled();
  } finally {
    await session.dispose();
  }
});
