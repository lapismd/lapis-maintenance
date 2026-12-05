import { afterEach, expect, it, vi } from "vitest";
import { HostedApi } from "./hosted-api";
afterEach(() => vi.useRealTimers());
it("uses the private same-origin settings API and retains uncertain save outcomes without replay", async () => {
  const send = vi
    .fn<typeof fetch>()
    .mockResolvedValue(
      Response.json(
        { error: "Automation settings changed. Reload before saving." },
        { status: 409 },
      ),
    );
  const api = new HostedApi(send),
    port = api.automationPort();
  await expect(
    port.save(
      { expectedRevision: 1, repository: "lapismd/example", policy: null },
      new AbortController().signal,
    ),
  ).rejects.toThrow(/settings changed/);
  expect(send).toHaveBeenCalledTimes(1);
  expect(send.mock.calls[0]![0]).toBe("/api/automation");
  expect(send.mock.calls[0]![1]).toMatchObject({
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",
  });
  expect(
    new Headers(send.mock.calls[0]![1]?.headers).has("authorization"),
  ).toBe(false);
  send.mockResolvedValue(new Response(new ReadableStream({ start() {} })));
  vi.useFakeTimers();
  const read = port.read(new AbortController().signal);
  const assertion = expect(read).rejects.toThrow(/did not finish/);
  await vi.advanceTimersByTimeAsync(20_001);
  await assertion;
  expect(send).toHaveBeenCalledTimes(2);
  expect(vi.getTimerCount()).toBe(0);
});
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
it("settles endless pending reads and hanging response bodies within twenty seconds", async () => {
  vi.useFakeTimers();
  for (const response of [
    () => Promise.resolve(Response.json({ pending: true }, { status: 202 })),
    () => Promise.resolve(new Response(new ReadableStream({ start() {} }))),
  ]) {
    const send = vi.fn<typeof fetch>(response);
    const pending = new HostedApi(send).request(
      "review",
      {},
      new AbortController().signal,
    );
    const assertion = expect(pending).rejects.toThrow(
      /synchroniz|did not finish/,
    );
    await vi.advanceTimersByTimeAsync(20_001);
    await assertion;
    expect(vi.getTimerCount()).toBe(0);
  }
});
it("bounds a lost connection and preserves caller cancellation without replay", async () => {
  vi.useFakeTimers();
  const send = vi.fn<typeof fetch>(() => new Promise(() => {}));
  const api = new HostedApi(send);
  const pending = api.identity(new AbortController().signal);
  const assertion = expect(pending).rejects.toThrow("did not finish");
  await vi.advanceTimersByTimeAsync(20_001);
  await assertion;
  const command = api.request("command", {}, new AbortController().signal);
  const uncertain = expect(command).rejects.toThrow("outcome may be uncertain");
  await vi.advanceTimersByTimeAsync(60_001);
  await uncertain;
  expect(send).toHaveBeenCalledTimes(2);
  expect(vi.getTimerCount()).toBe(0);
});
