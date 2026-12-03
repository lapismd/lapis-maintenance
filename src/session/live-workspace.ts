import { ReviewController } from "../maintenance/review/controller.svelte";
import { ActivityController } from "../maintenance/activity/controller.svelte";
import { GithubReviewPort } from "../github/review-port";
import { GithubReviewCommands } from "../github/review-commands";
import { GithubActivityPort } from "../github/activity-port";
import { overviewOf } from "../github/review-mapping";
import type { GithubTransport } from "../github/transport";
import type { GithubReadPort } from "../github/read-port";
import type { MaintenanceCommandPort } from "../maintenance/types";
import type { ReviewReadPort } from "../maintenance/review/types";
import type { ActivityReadPort } from "../maintenance/activity/types";
import type { DispatchPort } from "../maintenance/dispatch/types";
import { DispatchReads } from "../github/dispatch-reads";
import { DispatchController } from "../maintenance/dispatch/controller.svelte";
import type { MaintenanceController } from "../maintenance/controller.svelte";
import type { ResponseCache } from "../cache/response-cache";
type ReviewResources = ReviewReadPort & {
  prefetch(id: string, signal: AbortSignal): Promise<void>;
  dispose(): void;
  drain(): Promise<void>;
};
type ActivityResources = ActivityReadPort & {
  dispose(): void;
  drain(): Promise<void>;
};
type WorkspaceReader = Pick<
  GithubReadPort,
  "seed" | "remember" | "version" | "hold" | "readDetails"
>;
export interface WorkspacePorts {
  resources: ReviewResources;
  events: ActivityResources;
  dispatch: Pick<DispatchPort, "discover" | "target">;
}
export class LiveWorkspace {
  readonly dispatch: DispatchController;
  readonly review: ReviewController;
  readonly activity: ActivityController;
  readonly resources: ReviewResources;
  readonly events: ActivityResources;
  constructor(
    client: GithubTransport | null,
    reader: WorkspaceReader,
    commands: MaintenanceCommandPort & { dispatch?: DispatchReads },
    inbox: MaintenanceController,
    cache: ResponseCache,
    actor: string,
    selection: () => string,
    ports?: WorkspacePorts,
  ) {
    if (!client && !ports) throw new Error("Workspace ports are required.");
    const dispatch = ports?.dispatch ?? new DispatchReads(client!);
    if (dispatch instanceof DispatchReads) commands.dispatch = dispatch;
    this.dispatch = new DispatchController({
      discover: (repo, signal) => dispatch.discover(repo, signal),
      target: (repo, workflow, ref, signal) =>
        dispatch.target(repo, workflow, ref, signal),
      execute: (command, signal) => commands.execute(command, signal),
    });
    this.resources =
      ports?.resources ??
      new GithubReviewPort(client!, reader, actor, selection, cache);
    this.events =
      ports?.events ??
      new GithubActivityPort(client!, () => inbox.snapshot, cache);
    this.activity = new ActivityController(this.events);
    this.review = new ReviewController(
      () =>
        (inbox.snapshot?.items ?? []).map((item) =>
          overviewOf(
            reader.seed(item.id) ?? { item, description: "", checks: [] },
          ),
        ),
      this.resources,
      new GithubReviewCommands(reader, this.resources, commands, inbox),
      "live",
    );
  }
  dispose() {
    this.dispatch.dispose();
    this.review.dispose();
    this.activity.dispose();
    this.resources.dispose();
    this.events.dispose();
  }
  async drain() {
    await Promise.allSettled([this.resources.drain(), this.events.drain()]);
  }
}
