<script lang="ts">
  import type { Snippet } from "svelte";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import GitHubIcon from "../maintenance/GitHubIcon.svelte";
  import FeedbackFeed from "../feedback/FeedbackFeed.svelte";
  import logo from "../../assets/maintenance-logo.png";
  let {
    busy = false,
    restoring = false,
    error = "",
    notice = "",
    onSignIn,
    actions,
  }: {
    busy?: boolean;
    restoring?: boolean;
    error?: string;
    notice?: string;
    onSignIn: () => void;
    actions?: Snippet;
  } = $props();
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
    {#if restoring}<p role="status">Checking your session…</p>{:else}
      <p>Sign in with GitHub to see what needs your attention.</p>
      {#if error}<p role="alert">{error}</p>{/if}
      <Button onclick={onSignIn} disabled={busy}
        ><GitHubIcon />Sign in with GitHub</Button
      >
      <p class="maintenance-muted">
        GitHub credentials stay on the server. Actions use your GitHub identity.
      </p>
    {/if}
    {@render actions?.()}
  </section>
</main>
