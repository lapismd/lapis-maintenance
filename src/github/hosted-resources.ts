import { ResourceCache } from "../cache/resource-cache";
import type { ResponseCache } from "../cache/response-cache";
import type {
  ReviewReadPort,
  ReviewResource,
  ReviewResources,
} from "../maintenance/review/types";
import type {
  ActivityReadPort,
  ActivityPage,
} from "../maintenance/activity/types";
import type { DispatchPort } from "../maintenance/dispatch/types";
import type { HostedApi } from "./hosted-api";
import type { HostedReadPort } from "./hosted-read-port";
export class HostedReviewPort implements ReviewReadPort {
  private resources: ResourceCache;
  constructor(
    private api: HostedApi,
    private reader: HostedReadPort,
    cache: ResponseCache,
  ) {
    this.resources = new ResourceCache(cache);
  }
  private key(id: string, resource: ReviewResource, cursor?: string) {
    return `hosted-review:v1:${JSON.stringify(this.api.selection)}:${id}:${resource}:${cursor ?? ""}`;
  }
  accepts(id: string) {
    return /^(?:pr|run|deployment):lapismd\/[^:]+:[1-9]\d*(?::[1-9]\d*)?$/.test(
      id,
    );
  }
  preview(id: string): Partial<ReviewResources> {
    const result: Partial<ReviewResources> = {
      ...this.reader.reviewPreview(id),
    };
    for (const resource of ["overview", "checks", "approvals"] as const) {
      const value = this.resources.preview(
        this.key(id, resource),
        this.reader.version(id.split(":")[1] ?? ""),
      );
      if (value && result[resource] === undefined)
        Object.assign(result, { [resource]: value });
    }
    return result;
  }
  read<K extends ReviewResource>(
    id: string,
    resource: K,
    signal: AbortSignal,
    options: {
      cursor?: string;
      force?: boolean;
      onProgress?: (value: ReviewResources[K]) => void;
    } = {},
  ): Promise<ReviewResources[K]> {
    signal.throwIfAborted();
    const prepared = this.reader.reviewPreview(id)?.[resource];
    if (!options.force && prepared !== undefined && !options.cursor)
      return Promise.resolve(prepared);
    return this.resources.read(
      this.key(id, resource, options.cursor),
      () => this.reader.version(id.split(":")[1] ?? ""),
      (_read, owned) =>
        this.api.request<ReviewResources[K]>(
          "review",
          { id, resource, cursor: options.cursor, force: options.force },
          owned,
        ),
      signal,
      options,
    );
  }
  async prefetch(id: string, signal: AbortSignal) {
    await this.read(id, "overview", signal);
    await this.read(id, "checks", signal);
  }
  dispose() {
    this.resources.dispose();
  }
  drain() {
    return this.resources.drain();
  }
}
export function hostedActivity(
  api: HostedApi,
): ActivityReadPort & { dispose(): void; drain(): Promise<void> } {
  return {
    readPage: (query, cursor, signal, options) =>
      api.request<ActivityPage>(
        "activity",
        { query, cursor, force: options?.force },
        signal,
      ),
    dispose() {},
    async drain() {},
  };
}
export function hostedDispatch(
  api: HostedApi,
): Pick<DispatchPort, "discover" | "target"> {
  return {
    discover: (repository, signal) =>
      api.request("dispatch-discover", { repository }, signal),
    target: (repository, workflow, ref, signal) =>
      api.request("dispatch-target", { repository, workflow, ref }, signal),
  };
}
