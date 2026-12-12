import { afterEach, expect, it, vi } from "vitest";
import { AuthStore } from "./auth-store";
import { Authentication } from "./auth";
import { BackgroundSync } from "./background-sync";
import { ProviderWorkspace } from "./runtime";
import { openStore, saveRepositories } from "./store";
import { allRepositories } from "./read-request";
import type { MaintenanceSnapshot } from "../src/maintenance/types";

const cleanup: (() => void | Promise<void>)[] = [];
afterEach(async () => {
  for (const close of cleanup.splice(0).reverse()) await close();
  vi.restoreAllMocks();
});
function fixture() {
  const db = openStore(":memory:"),
    auth = new AuthStore(
      ":memory:",
      "fixture-session-key-at-least-32-characters",
    );
  cleanup.push(() => {
    auth.close();
    db.close();
  });
  const user = {
    id: 9,
    login: "fixture",
    name: null,
    avatar_url: "",
    html_url: "",
  };
  const config = {
    origin: "https://fixture.example",
    clientId: "fixture",
    clientSecret: "fixture",
    login: user.login,
    githubId: user.id,
  };
  const authentication = new Authentication(auth, config);
  vi.spyOn(authentication, "identity").mockResolvedValue(user);
  const session = auth.session(auth.create(user, "fixture"))!;
  saveRepositories(db, ["lapismd/example", "lapismd/other"]);
  let now = Date.now();
  const snapshot: MaintenanceSnapshot = {
    items: [],
    details: [],
    fetchedAt: new Date(now).toISOString(),
    repositories: ["lapismd/example", "lapismd/other"].map((repository) => ({
      repository,
      available: true,
    })),
  };
  vi.spyOn(ProviderWorkspace.prototype, "inventory").mockResolvedValue([]);
  const read = vi
    .spyOn(ProviderWorkspace.prototype, "readSnapshot")
    .mockResolvedValue(snapshot);
  const refresh = vi
    .spyOn(ProviderWorkspace.prototype, "refresh")
    .mockResolvedValue({
      ...snapshot,
      repositories: [
        {
          repository: "lapismd/example",
          available: true,
          reason: "New observation",
        },
      ],
    });
  const worker = new BackgroundSync(db, authentication, vi.fn(), () => now);
  cleanup.push(() => worker.close());
  return {
    worker,
    read,
    refresh,
    session,
    advance: (time: number) => {
      now += time;
    },
    now: () => now,
  };
}
it("coalesces explicit command refreshes and refreshes only the affected repository before the regular sweep", async () => {
  const f = fixture();
  await f.worker.tick();
  f.worker.requestRepository(f.session.partition, "lapismd/example");
  f.worker.requestRepository(f.session.partition, "lapismd/example");
  f.advance(5_001);
  await f.worker.tick();
  expect(f.refresh).toHaveBeenCalledExactlyOnceWith(
    "lapismd/example",
    expect.any(AbortSignal),
  );
  expect(
    f.worker.resources.read(
      f.session,
      { operation: "snapshot" },
      allRepositories,
    ),
  ).toMatchObject({
    value: {
      repositories: [
        { repository: "lapismd/other", available: true },
        { repository: "lapismd/example", reason: "New observation" },
      ],
    },
  });
});
it("never bypasses provider backoff when an explicit command asks for a refresh", async () => {
  const f = fixture();
  f.read.mockRejectedValueOnce(
    Object.assign(new Error("Rate limited"), { retryAt: f.now() + 60_000 }),
  );
  await f.worker.tick();
  f.worker.requestRepository(f.session.partition, "lapismd/example");
  f.advance(5_001);
  await f.worker.tick();
  expect(f.read).toHaveBeenCalledTimes(1);
  expect(f.refresh).not.toHaveBeenCalled();
  f.advance(55_000);
  await f.worker.tick();
  expect(f.refresh).toHaveBeenCalledOnce();
});
