import type { ProviderWorkspace } from "./runtime";
import type { DisplayRead } from "./read-request";

/** This module is invoked only by the scheduled collector, never by HTTP reads. */
export async function collectRead(
  workspace: ProviderWorkspace,
  read: DisplayRead,
  signal: AbortSignal,
) {
  switch (read.operation) {
    case "snapshot":
      return workspace.readSnapshot(signal, true);
    case "details":
      return workspace.detail(read.id, signal, true);
    case "review":
      await workspace.authorize(read.id.split(":")[1]!, signal);
      return workspace.review.read(read.id, read.resource, signal, {
        cursor: read.cursor,
        force: true,
      });
    case "report":
      await workspace.authorize("lapismd/dependency-automation", signal);
      return workspace.reader.readCoordinatorReport(signal, { force: true });
    case "activity":
      return workspace.activityPage(read.query, read.cursor, signal, true);
    case "dispatch-discover":
      await workspace.authorize(read.repository, signal);
      return workspace.dispatch.discover(read.repository, signal);
    case "dispatch-target":
      await workspace.authorize(read.repository, signal);
      return workspace.dispatch.target(
        read.repository,
        read.workflow,
        read.ref,
        signal,
        { force: true },
      );
  }
}
