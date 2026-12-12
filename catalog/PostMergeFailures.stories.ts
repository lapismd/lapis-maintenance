import type { Meta, StoryObj } from "@storybook/svelte-vite";
import { expect, userEvent, within } from "storybook/test";
import Demo from "./review/PostMergeDemo.svelte";
export default {
  title: "Maintenance/Post-merge failures",
  component: Demo,
  parameters: { layout: "fullscreen" },
  tags: ["visual-pending"],
} satisfies Meta<typeof Demo>;
type Story = StoryObj<typeof Demo>;
export const RepositoryOverview: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const banner = await c.findByRole("alert", { name: "Post-merge failures" });
    await expect(
      within(banner).getByText("Post-merge check failed"),
    ).toBeVisible();
    await expect(within(banner).getByText(/^main/)).toBeVisible();
    await expect(within(banner).getByText(/attempt 2/)).toBeVisible();
    await userEvent.click(
      within(banner).getByRole("button", { name: "View failure: CI" }),
    );
    await c.findByRole("heading", { name: "Desktop CI · package acceptance" });
    await userEvent.click(c.getByRole("tab", { name: /Workflows/ }));
    await expect(
      c.queryByRole("alert", { name: "Post-merge failures" }),
    ).not.toBeInTheDocument();
  },
};
export const DarkOverview: Story = { args: { theme: "dark" } };
export const NarrowOverview: Story = { args: { width: 390 } };
export const InboxColumn: Story = {
  args: { repository: false },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const expand = await c.findByRole("button", {
      name: "Column options for Post-merge failures",
    });
    const lane = expand.closest('[data-ui-component="kanban-column"]')!;
    await expect(
      within(lane as HTMLElement).getByRole("button", {
        name: /Open card: Desktop CI/,
      }),
    ).toBeVisible();
  },
};
