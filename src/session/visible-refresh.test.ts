import { expect, it, vi } from "vitest";
import { startVisibleRefresh } from "./visible-refresh";
import { MaintenanceController } from "../maintenance/controller.svelte";
import { MemoryMaintenancePort } from "../../catalog/memory-port";
it("checks stored server snapshots every minute without forcing provider reads", async () => {
  vi.useFakeTimers();
  const port = new MemoryMaintenancePort("populated", 0);
  const controller = new MaintenanceController(port, port);
  const refresh = vi.spyOn(controller, "refresh").mockResolvedValue();
  const events = new EventTarget();
  const stop = startVisibleRefresh(controller, {
    visibilityState: "visible",
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
  });
  try {
    await vi.advanceTimersByTimeAsync(60_000);
    expect(refresh).toHaveBeenCalledExactlyOnceWith();
  } finally {
    stop();
    controller.dispose();
    vi.useRealTimers();
  }
});
it("catches up on focus and page restoration, coalesces wakeups and removes listeners", async () => {
  vi.useFakeTimers();
  const port = new MemoryMaintenancePort("populated", 0);
  const controller = new MaintenanceController(port, port);
  const refresh = vi.spyOn(controller, "refresh").mockResolvedValue();
  const events = new EventTarget(),
    host = new EventTarget();
  const page = {
    visibilityState: "hidden" as DocumentVisibilityState,
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
  };
  const stop = startVisibleRefresh(controller, page, host);
  try {
    await vi.advanceTimersByTimeAsync(61_000);
    expect(refresh).not.toHaveBeenCalled();
    page.visibilityState = "visible";
    host.dispatchEvent(new Event("focus"));
    expect(refresh).toHaveBeenCalledOnce();
    host.dispatchEvent(new Event("pageshow"));
    expect(refresh).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(6_000);
    host.dispatchEvent(new Event("pageshow"));
    expect(refresh).toHaveBeenCalledTimes(2);
    stop();
    await vi.advanceTimersByTimeAsync(61_000);
    host.dispatchEvent(new Event("focus"));
    events.dispatchEvent(new Event("visibilitychange"));
    expect(refresh).toHaveBeenCalledTimes(2);
  } finally {
    stop();
    controller.dispose();
    vi.useRealTimers();
  }
});
it("pauses periodic reads while hidden and disposes the timer/listener", async () => {
  vi.useFakeTimers();
  try {
    const port = new MemoryMaintenancePort("populated", 0);
    const controller = new MaintenanceController(port, port);
    const refresh = vi.spyOn(controller, "refresh").mockResolvedValue();
    const events = new EventTarget();
    const page = {
      visibilityState: "hidden" as DocumentVisibilityState,
      addEventListener: events.addEventListener.bind(events),
      removeEventListener: events.removeEventListener.bind(events),
    };
    const stop = startVisibleRefresh(controller, page);
    await vi.advanceTimersByTimeAsync(300_000);
    expect(refresh).not.toHaveBeenCalled();
    page.visibilityState = "visible";
    events.dispatchEvent(new Event("visibilitychange"));
    expect(refresh).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(59_999);
    expect(refresh).toHaveBeenCalledOnce();
    stop();
    await vi.advanceTimersByTimeAsync(300_001);
    events.dispatchEvent(new Event("visibilitychange"));
    expect(refresh).toHaveBeenCalledOnce();
    controller.dispose();
  } finally {
    vi.useRealTimers();
  }
});
