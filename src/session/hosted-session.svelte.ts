import type { PersonalProfile } from "@lapismd/repository-ui/settings";
import { MaintenanceController } from "../maintenance/controller.svelte";
import type { RepositorySelection, RepositoryDefault } from "../github/models";
import { HostedApi } from "../github/hosted-api";
import { HostedReadPort, hostedCommands } from "../github/hosted-read-port";
import {
  HostedReviewPort,
  hostedActivity,
  hostedDispatch,
} from "../github/hosted-resources";
import { GithubError } from "../github/transport";
import { openResponseCache } from "../cache/browser-cache";
import type { ResponseCache } from "../cache/response-cache";
import { BrowserDeviceStore } from "./device-store";
import { personalProfile } from "./session-identity";
import { LiveWorkspace } from "./live-workspace";
import { AutomationController } from "../maintenance/automation/controller.svelte";

/** Cookie-authenticated host; selection/preferences never contain OAuth credentials. */
export class HostedMaintenanceSession {
  phase = $state<"restoring" | "login" | "connecting" | "connected">(
    "restoring",
  );
  controller = $state.raw<MaintenanceController | null>(null);
  live = $state.raw<LiveWorkspace | null>(null);
  automation = $state.raw<AutomationController | null>(null);
  profile = $state.raw<PersonalProfile | null>(null);
  selection = $state.raw<RepositorySelection>({
    additions: [],
    exclusions: [],
  });
  repositoryDefaults = $state.raw<RepositoryDefault[]>([]);
  readonly discoveryLabel =
    "Defaults include the lapismd repositories accessible to the server’s read-only GitHub credential.";
  error = $state("");
  notice = $state("");
  cacheKind = $state("Server mirror");
  private api: HostedApi;
  private cache?: ResponseCache;
  private abort?: AbortController;
  private generation = 0;
  private disposed = false;
  private channel?: BroadcastChannel;
  constructor(
    private store = new BrowserDeviceStore(),
    send?: typeof fetch,
    private open = openResponseCache,
  ) {
    this.selection = store.selection();
    this.api = new HostedApi(send);
    if (typeof BroadcastChannel !== "undefined") {
      this.channel = new BroadcastChannel("lapis-maintenance-hosted-session");
      this.channel.onmessage = () => {
        void this.disconnect(
          "The server session ended in another window.",
          false,
        );
      };
    }
  }
  async restore() {
    const generation = ++this.generation;
    this.abort?.abort();
    this.abort = new AbortController();
    this.phase = "restoring";
    this.error = "";
    try {
      const identity = await this.api.identity(this.abort.signal);
      if (this.disposed || generation !== this.generation) return;
      if (
        !Number.isSafeInteger(identity.user.id) ||
        !identity.user.login ||
        !identity.csrf ||
        !identity.partition
      )
        throw new Error("The server returned an invalid identity.");
      this.api.csrf = identity.csrf;
      this.api.selection = this.selection;
      this.api.onUnauthorized = () => {
        void this.disconnect(
          "GitHub authorization ended. Sign in again.",
          false,
        );
      };
      const opened = await this.open(
        `hosted:${location.origin}:${identity.partition}`,
        () => {
          this.notice =
            "Persistent cache unavailable; using a memory cache for this session.";
        },
      );
      if (this.disposed || generation !== this.generation) {
        await opened.cache.close();
        return;
      }
      this.cache = opened.cache;
      const reader = new HostedReadPort(
          this.api,
          opened.cache,
          (repositories) => {
            if (!this.disposed && generation === this.generation)
              this.repositoryDefaults = repositories;
          },
        ),
        commands = hostedCommands(this.api);
      this.controller = new MaintenanceController(reader, commands);
      this.automation = new AutomationController(this.api.automationPort());
      this.live = new LiveWorkspace(
        null,
        reader,
        commands,
        this.controller,
        opened.cache,
        identity.user.login,
        () => JSON.stringify(this.selection),
        {
          resources: new HostedReviewPort(this.api, reader, opened.cache),
          events: hostedActivity(this.api),
          dispatch: hostedDispatch(this.api),
        },
      );
      reader.onSnapshot = (snapshot) => {
        if (!this.disposed && generation === this.generation)
          this.live?.review.reconcile(snapshot.items.map((item) => item.id));
      };
      this.profile = personalProfile(identity.user);
      this.repositoryDefaults = identity.repositories;
      this.cacheKind =
        opened.cache.kind === "memory"
          ? "Server mirror · Session cache"
          : "Server mirror · Cached on this device";
      this.phase = "connected";
      void this.controller.reports.refresh();
      await this.controller.refresh();
    } catch (error) {
      if (this.disposed || generation !== this.generation) return;
      await this.retire(true);
      this.phase = "login";
      if (!(error instanceof GithubError && error.status === 401))
        this.error =
          error instanceof Error
            ? error.message
            : "The server is unavailable. Retry shortly.";
    }
  }
  async connect(_token?: string, _remember?: boolean) {
    location.assign(
      "/auth/signin?" + new URLSearchParams({ return_to: "/" + location.hash }),
    );
  }
  private async retire(clear: boolean) {
    const live = this.live,
      controller = this.controller,
      cache = this.cache;
    this.live = null;
    this.automation?.dispose();
    this.automation = null;
    this.controller = null;
    this.profile = null;
    this.cache = undefined;
    this.repositoryDefaults = [];
    live?.dispose();
    controller?.disconnect();
    controller?.dispose();
    await live?.drain();
    try {
      if (clear) await cache?.clear();
    } finally {
      await cache?.close();
    }
  }
  async disconnect(message = "", revoke = true) {
    ++this.generation;
    this.abort?.abort();
    this.phase = "login";
    this.error = message;
    if (revoke) this.channel?.postMessage("signed-out");
    await this.retire(true);
    if (revoke)
      try {
        await this.api.signout();
      } catch {
        this.error =
          "The local session was cleared, but server sign-out failed. Reconnect and sign out again.";
      }
  }
  async configure(selection: RepositorySelection) {
    this.store.saveSelection(selection);
    this.selection = selection;
    this.api.selection = selection;
    await this.controller?.refresh(true);
  }
  async dispose() {
    this.disposed = true;
    ++this.generation;
    this.abort?.abort();
    this.channel?.close();
    await this.retire(false);
  }
}
