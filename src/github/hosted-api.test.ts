import { afterEach, expect, it, vi } from "vitest";
import { HostedApi } from "./hosted-api";
afterEach(() => vi.useRealTimers());
it("polls only the server for pending synchronization and aborts pending waits", async () => {
  vi.useFakeTimers();
  const send = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ pending: true }, { status: 202 }))
    .mockResolvedValueOnce(Response.json({ items: ["synced"] }));
  const api = new HostedApi(send),
    abort = new AbortController();
  const pending = api.request("snapshot", { force: true }, abort.signal);
  await vi.advanceTimersByTimeAsync(1000);
  expect(await pending).toEqual({ items: ["synced"] });
  expect(send.mock.calls.map((call) => call[0])).toEqual([
    "/api/maintenance",
    "/api/maintenance",
  ]);
  send.mockResolvedValue(Response.json({ pending: true }, { status: 202 }));
  const cancelled = api.request("details", { id: "fixture" }, abort.signal);
  const assertion = expect(cancelled).rejects.toThrow();
  await vi.advanceTimersByTimeAsync(0);
  abort.abort();
  await assertion;
  expect(vi.getTimerCount()).toBe(0);
});
it("never polls or replays a command after an unexpected pending response", async () => {
  const send = vi
    .fn<typeof fetch>()
    .mockResolvedValue(Response.json({ pending: true }, { status: 202 }));
  await expect(
    new HostedApi(send).request("command", {}, new AbortController().signal),
  ).rejects.toThrow("Unexpected server response");
  expect(send).toHaveBeenCalledTimes(1);
});
