import type { Meta, StoryObj } from "@storybook/svelte-vite";
import { expect, userEvent, within } from "storybook/test";
import Demo from "./operations/RecoveryDemo.svelte";
import { recoveryId, stateRevision } from "./operations/recovery-fixture";
export default {
  title: "Maintenance/Operations/Recovery",
  component: Demo,
  tags: ["visual-pending"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Exact originating-operation diagnosis and guarded manual recovery in the real Operations page. All data and commands are synthetic.",
      },
    },
  },
} satisfies Meta<typeof Demo>;
type Story = StoryObj<typeof Demo>;
async function open(canvasElement: HTMLElement) {
  const c = within(canvasElement);
  await userEvent.click(
    await c.findByRole("button", {
      name: /example\/consumer Dependency operation requires reconciliation/,
    }),
  );
  return c;
}
export const RetainedBranches: Story = {
  play: async ({ canvasElement }) => {
    const c = await open(canvasElement);
    await expect(c.getByText(/Two retained dependency branches/)).toBeVisible();
    await expect(
      c.queryByRole("button", { name: "Review guarded retry" }),
    ).not.toBeInTheDocument();
    await expect(
      c.getByRole("link", { name: "Inspect originating run" }),
    ).toHaveAttribute(
      "href",
      "https://github.com/lapismd/dependency-automation/actions/runs/123",
    );
    await expect(
      c.getByLabelText("Simulated recovery submissions"),
    ).toHaveTextContent("0");
  },
};
export const GuardedRetry: Story = {
  args: { mode: "retry-empty" },
  play: async ({ canvasElement }) => {
    const c = await open(canvasElement),
      page = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      c.getByRole("button", { name: "Review guarded retry" }),
    );
    const dialog = within(await page.findByRole("dialog"));
    await expect(dialog.getByLabelText("recover-operation")).toHaveValue(
      recoveryId,
    );
    await expect(dialog.getByLabelText("expected-state-revision")).toHaveValue(
      stateRevision,
    );
    await expect(dialog.getByLabelText("recover-source-revision")).toHaveValue(
      "a".repeat(40),
    );
    await expect(
      c.getByLabelText("Simulated recovery submissions"),
    ).toHaveTextContent("0");
    await userEvent.click(
      dialog.getByRole("button", { name: "Simulate workflow dispatch" }),
    );
    await expect(
      c.getByLabelText("Simulated recovery submissions"),
    ).toHaveTextContent("1");
  },
};
export const PartialReconciliation: Story = {
  args: { mode: "reconcile-partial" },
  play: async ({ canvasElement }) => {
    const c = await open(canvasElement),
      page = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      c.getByRole("button", { name: "Review partial reconciliation" }),
    );
    const dialog = within(await page.findByRole("dialog"));
    await expect(dialog.getByLabelText("reconcile-operation")).toHaveValue(
      recoveryId,
    );
    await expect(dialog.getByLabelText("recover-operation")).toHaveValue("");
    await expect(
      c.getByLabelText("Simulated recovery submissions"),
    ).toHaveTextContent("0");
  },
};
export const StaleAssessment: Story = {
  args: { mode: "retry-empty", stale: true },
  play: async ({ canvasElement }) => {
    const c = await open(canvasElement);
    await expect(
      c.queryByRole("button", { name: "Review guarded retry" }),
    ).not.toBeInTheDocument();
    await expect(c.getByText(/Recovery evidence is stale/)).toBeVisible();
  },
};

export const VerifyAppAccess: Story = {
  args: { mode: "retry-empty", appFailure: true },
  play: async ({ canvasElement }) => {
    const c = await open(canvasElement),
      page = within(canvasElement.ownerDocument.body);
    await expect(
      c.getByText(/failed to create a GitHub App token/),
    ).toBeVisible();
    await userEvent.click(c.getByRole("button", { name: "Verify App access" }));
    const dialog = within(await page.findByRole("dialog"));
    await expect(
      dialog.getByRole("combobox", { name: "Choose repository" }),
    ).toHaveTextContent("consumer");
    await expect(
      c.getByLabelText("Simulated recovery submissions"),
    ).toHaveTextContent("0");
  },
};
