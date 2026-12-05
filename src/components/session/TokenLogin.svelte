<script lang="ts">
  import type { Snippet } from "svelte";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import { Input } from "@lapismd/design-core/shadcn/input";
  import { Checkbox } from "@lapismd/design-core/shadcn/checkbox";
  import { Skeleton } from "@lapismd/design-core/shadcn/skeleton";
  import GitHubIcon from "../maintenance/GitHubIcon.svelte";
  import FeedbackFeed from "../feedback/FeedbackFeed.svelte";
  import logo from "../../assets/maintenance-logo.png";
  let {
    busy = false,
    restoring = false,
    error = "",
    notice = "",
    onConnect,
    onSignIn,
    actions,
  }: {
    actions?: Snippet;
    busy?: boolean;
    restoring?: boolean;
    error?: string;
    notice?: string;
    onConnect: (token: string, remember: boolean) => Promise<void>;
    onSignIn?: () => void;
  } = $props();
  let token = $state("");
  let remember = $state(true);
  const id = $props.id();
</script>

<FeedbackFeed
  scope="login"
  pending={busy || restoring}
  notices={notice
    ? [
        {
          id: "session:notice",
          title: "Session notice",
          message: notice,
          severity: "info",
        },
      ]
    : []}
/>

<main class="maintenance-login" data-ui-theme="lapis">
  <section class="maintenance-login-card" aria-labelledby={`${id}-title`}>
    <img src={logo} alt="Lapis" width="42" height="42" />
    <h1 id={`${id}-title`}>Lapis Maintenance</h1>
    {#if restoring}<div role="status" aria-label="Restoring your session">
        <Skeleton style="height:2.5rem;width:100%" /><Skeleton
          style="height:6rem;width:100%;margin-top:1rem"
        />
      </div>
    {:else}
      <p>Connect GitHub to see what needs your attention.</p>
      {#if onSignIn}
        {#if error}<p role="alert">{error}</p>{/if}
        <Button onclick={onSignIn} disabled={busy}
          ><GitHubIcon />Sign in with GitHub</Button
        >
        <p class="maintenance-muted">
          GitHub credentials stay on the server. Actions use your GitHub
          identity.
        </p>
      {:else}
        <form
          onsubmit={async (event) => {
            event.preventDefault();
            const entered = token;
            token = "";
            await onConnect(entered, remember);
          }}
        >
          <label for={`${id}-token`}>GitHub token</label>
          <Input
            id={`${id}-token`}
            type="password"
            bind:value={token}
            autocomplete="off"
            autocapitalize="off"
            spellcheck={false}
            placeholder="Personal access token"
            required
            disabled={busy}
          />
          <div class="maintenance-login-remember">
            <Checkbox
              id={`${id}-remember`}
              bind:checked={remember}
              disabled={busy}
            /><label for={`${id}-remember`}>Remember token on this device</label
            >
          </div>
          <small
            >The remembered token is stored in this browser. Disconnect removes
            it and the active cache.</small
          >
          {#if error}<p role="alert">{error}</p>{/if}
          <Button type="submit" disabled={busy || !token.trim()}
            ><GitHubIcon />{busy ? "Connecting…" : "Connect GitHub"}</Button
          >
        </form>
        <p class="maintenance-muted">
          Use repository read access for metadata, pull requests, checks, commit
          statuses, Actions and environments. To take actions, add Pull requests
          write, Contents write for merges, Actions write for workflows and
          Deployments write plus eligible reviewer status for environment
          reviews. Fine-grained tokens cover one resource owner.
        </p>
        <a
          href="https://github.com/settings/personal-access-tokens"
          target="_blank"
          rel="noreferrer">Manage GitHub tokens</a
        >
      {/if}
    {/if}
    {@render actions?.()}
  </section>
</main>
