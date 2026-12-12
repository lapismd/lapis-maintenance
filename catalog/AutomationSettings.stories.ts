import type { Meta, StoryObj } from "@storybook/svelte-vite";
import { expect, userEvent, within } from "storybook/test";
import Demo from "./automation/AutomationDemo.svelte";
export default {
  title: "Maintenance/Automation settings",
  component: Demo,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Fixture-only shared policy, source readiness and repository overrides in the production shell. Visual review pending.",
      },
    },
  },
  tags: ["visual-pending"],
} satisfies Meta<typeof Demo>;
type Story = StoryObj<typeof Demo>;
export const OrganizationDefaults: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const form = within(
      await c.findByRole("form", { name: "Organization automation defaults" }),
    );
    await expect(
      c.getByRole("link", { name: "lapismd/example-notes" }),
    ).toBeVisible();
    await userEvent.click(
      form.getByRole("switch", {
        name: "Auto-merge qualified compatible updates",
      }),
    );
    await userEvent.click(form.getByRole("button", { name: "Save changes" }));
    await expect(await c.findByText(/Saved policy revision 1/)).toBeVisible();
  },
};
export const RepositoryOverride: Story = {
  args: { repository: "lapismd/example-notes" },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const form = within(
      await c.findByRole("form", {
        name: "Automation policy for lapismd/example-notes",
      }),
    );
    await expect(
      c.getByText("Needs source setup", { exact: true }),
    ).toBeVisible();
    await userEvent.click(
      form.getByRole("switch", { name: "Use organization defaults" }),
    );
    await userEvent.click(
      form.getByRole("switch", { name: "Enable dependency automation" }),
    );
    await userEvent.type(
      form.getByRole("textbox", { name: "Pause reason" }),
      "Review source setup",
    );
    await userEvent.click(form.getByRole("button", { name: "Save changes" }));
    await expect(await c.findByText(/Saved policy revision 1/)).toBeVisible();
    await expect(c.getByText("Paused", { exact: true })).toBeVisible();
  },
};
export const SearchAndPackageScope: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement),
      page = within(canvasElement.ownerDocument.body);
    await c.findByRole("form", { name: "Organization automation defaults" });
    await userEvent.type(
      c.getByRole("textbox", { name: "Search automation repositories" }),
      "example-plugin",
    );
    await expect(
      c.queryByRole("link", { name: "lapismd/example-notes" }),
    ).not.toBeInTheDocument();
    await userEvent.click(
      c.getByRole("button", { name: "Excluded packages (0)" }),
    );
    await userEvent.type(
      await page.findByRole("combobox", { name: "Search excluded packages" }),
      "@lapis-notes/api",
    );
    await userEvent.click(
      page.getByRole("option", { name: "@lapis-notes/api" }),
    );
    await expect(
      page.getByRole("option", { name: "@lapis-notes/api" }),
    ).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{Escape}");
    await userEvent.click(c.getByRole("button", { name: "Save changes" }));
    await expect(await c.findByText(/Saved policy revision 1/)).toBeVisible();
  },
};
export const Conflict: Story = {
  args: { mode: "conflict" },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await c.findByRole("form", { name: "Organization automation defaults" });
    await userEvent.click(
      c.getByRole("switch", {
        name: "Auto-merge qualified compatible updates",
      }),
    );
    await userEvent.click(c.getByRole("button", { name: "Save changes" }));
    await expect(await c.findByRole("alert")).toHaveTextContent(
      /settings changed/,
    );
    await expect(
      c.getByRole("switch", {
        name: "Auto-merge qualified compatible updates",
      }),
    ).toHaveAttribute("aria-checked", "false");
  },
};
export const PermissionDenied: Story = {
  ...Conflict,
  args: { mode: "denied" },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await c.findByRole("form", { name: "Organization automation defaults" });
    await userEvent.click(
      c.getByRole("switch", {
        name: "Auto-merge qualified compatible updates",
      }),
    );
    await userEvent.click(c.getByRole("button", { name: "Save changes" }));
    await expect(await c.findByRole("alert")).toHaveTextContent(
      /administration is required/,
    );
  },
};
export const Unavailable: Story = {
  args: { mode: "unavailable" },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(await c.findByRole("alert")).toHaveTextContent(
      /service unavailable/,
    );
    await expect(
      c.getByRole("button", { name: "Reload current policy" }),
    ).toBeVisible();
    await expect(c.queryByRole("form")).not.toBeInTheDocument();
  },
};
export const PendingCoordinator: Story = { args: { mode: "pending" } };
export const NarrowRepository: Story = {
  args: { repository: "lapismd/example-notes", width: 390 },
};

export const ScrollLongSettings: Story = {
  args: { width: 700 },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await c.findByRole("form", { name: "Organization automation defaults" });
    const viewport = c.getByRole("region", {
      name: "Automation settings content",
    });
    await expect(viewport.scrollHeight).toBeGreaterThan(viewport.clientHeight);
    viewport.scrollTop = viewport.scrollHeight;
    await expect(viewport.scrollTop).toBeGreaterThan(0);
    const last = c.getByRole("link", { name: "lapismd/example-tooling" });
    const bounds = last.getBoundingClientRect();
    const visible = viewport.getBoundingClientRect();
    await expect(bounds.top).toBeGreaterThanOrEqual(visible.top);
    await expect(bounds.bottom).toBeLessThanOrEqual(visible.bottom);
  },
};
