import { expect, it } from "vitest";
import { openStore } from "./store";
import { providerFetch } from "./provider-fetch";
it("shares durable cooldown across collector instances for the same credential and records safe usage", async () => {
  const db = openStore(":memory:");
  try {
    let calls = 0;
    const send: typeof fetch = async () => {
      calls++;
      return Response.json(
        {},
        {
          status: 403,
          headers: {
            "x-ratelimit-remaining": "0",
            "x-ratelimit-reset": String(Math.ceil(Date.now() / 1000) + 3600),
          },
        },
      );
    };
    await providerFetch(
      db,
      "fixture-secret",
      "mirror",
      send,
    )("https://api.github.com/user");
    await expect(
      providerFetch(
        db,
        "fixture-secret",
        "account",
        send,
      )("https://api.github.com/user"),
    ).rejects.toMatchObject({ status: 429, retryAt: expect.any(Number) });
    expect(calls).toBe(1);
    const row = db.prepare("SELECT * FROM maintenance_provider_usage").get()!;
    expect(row.requests).toBe(1);
    expect(row.remaining).toBe(0);
    expect(JSON.stringify(row)).not.toContain("fixture-secret");
    await providerFetch(
      db,
      "independent-fixture",
      "account",
      send,
    )("https://api.github.com/user");
    expect(calls).toBe(2);
  } finally {
    db.close();
  }
});
