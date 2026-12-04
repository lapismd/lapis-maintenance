import type { Meta, StoryObj } from "@storybook/svelte-vite";
import { expect, userEvent, within, waitFor } from "storybook/test";
import Demo from "./lists/ListDemo.svelte";

export default {
  title: "Maintenance/Tables",
  component: Demo,
  parameters: {
    docs: {
      description: {
        component:
          "Shared GitHub-style list, header filters and row density used by Operations publications and repository landing-page queues/releases. Fixture-only review; visual-pending.",
      },
    },
  },
} satisfies Meta<typeof Demo>;
type Story = StoryObj<typeof Demo>;
export const RepositoryNavigation: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(
      await c.findByRole("button", {
        name: /^example\/consumer Expected upstream wait/,
      }),
    );
    const repository = c.getAllByRole("link", {
      name: "example/foundation",
    })[0]!;
    await expect(repository).toHaveAttribute(
      "href",
      "#repo/example/foundation",
    );
    await userEvent.click(repository);
    const workspace = within(
      await c.findByRole("region", { name: "Repository workspace" }),
    );
    await expect(
      workspace.getByRole("heading", { name: "example/foundation" }),
    ).toBeVisible();
    await expect(
      workspace.getByRole("link", { name: "GitHub" }),
    ).toHaveAttribute("href", "https://github.com/example/foundation");
  },
};
async function openPublications(canvasElement: HTMLElement, count = 12) {
  const c = within(canvasElement);
  await userEvent.click(
    await c.findByRole("button", {
      name: /^Downstream progress and attention/,
    }),
  );
  await userEvent.click(
    await c.findByRole("button", {
      name: "Verified publications 2",
    }),
  );
  await userEvent.click(
    await c.findByRole("button", {
      name: `example/design ${count} verified package versions published`,
    }),
  );
  await userEvent.tab();
  return within(
    await c.findByRole("region", {
      name: "Verified versions for example/design",
    }),
  );
}
export const OperationsPublications: Story = {
  play: async ({ canvasElement }) => {
    const list = await openPublications(canvasElement);
    await expect(
      list.getByRole("radio", { name: "Show expanded rows" }),
    ).toHaveAttribute("data-state", "on");
    await expect(list.getAllByRole("listitem")).toHaveLength(12);
    await expect(list.getAllByText("Published", { exact: true })).toHaveLength(
      12,
    );
    await expect(
      list.getAllByText("Registry checked", { exact: true }),
    ).toHaveLength(12);
    const table = within(canvasElement).getByRole("region", {
      name: "Verified versions for example/design",
    });
    const row = table.closest<HTMLElement>(".operations-timeline-row")!;
    const line = getComputedStyle(row, "::before");
    const lineRight =
      row.getBoundingClientRect().left +
      parseFloat(line.insetInlineStart) +
      parseFloat(line.borderInlineStartWidth);
    await expect(table.getBoundingClientRect().left).toBeGreaterThanOrEqual(
      lineRight + 2,
    );
    await expect(table.getBoundingClientRect().left).toBeLessThanOrEqual(
      lineRight + 10,
    );
    await expect(
      row.getBoundingClientRect().right - table.getBoundingClientRect().right,
    ).toBeLessThanOrEqual(1);
  },
};
export const CompactPublications: Story = {
  play: async ({ canvasElement }) => {
    const list = await openPublications(canvasElement);
    await userEvent.click(
      list.getByRole("radio", { name: "Show compact rows" }),
    );
    await expect(
      list.queryByText("Published", { exact: true }),
    ).not.toBeInTheDocument();
  },
};
export const FilteredVersions: Story = {
  play: async ({ canvasElement }) => {
    const list = await openPublications(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(list.getByRole("button", { name: "Filter Package" }));
    await userEvent.click(
      await body.findByRole("option", {
        name: "@example/agent-ui",
      }),
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(body.queryByRole("combobox")).not.toBeInTheDocument(),
    );
    await expect(list.getAllByRole("listitem")).toHaveLength(6);
    await expect(list.getByRole("status")).toHaveTextContent(
      "6 of 12 versions",
    );
    await userEvent.click(
      list.getByRole("radio", { name: "Show compact rows" }),
    );
    await expect(list.getAllByRole("listitem")).toHaveLength(6);
  },
};
export const SearchableFilters: Story = {
  args: { packageCount: 36 },
  play: async ({ canvasElement }) => {
    const list = await openPublications(canvasElement, 36);
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(list.getByRole("button", { name: "Filter Package" }));
    const search = await body.findByRole("combobox", {
      name: "Search package",
    });
    await userEvent.type(search, "package-27");
    await expect(
      body.getByRole("option", { name: "@example/package-27" }),
    ).toBeVisible();
    await expect(
      body.queryByRole("option", { name: "@example/package-26" }),
    ).not.toBeInTheDocument();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(list.getAllByRole("listitem")).toHaveLength(1));
    await expect(
      body.getByRole("option", { name: "@example/package-27" }),
    ).toHaveAttribute("aria-selected", "true");
    await userEvent.clear(search);
    await userEvent.type(search, "no-matching-package");
    await expect(body.getByText("No matching values.")).toBeVisible();
    await userEvent.click(body.getByRole("button", { name: "Any package" }));
    await expect(search).toHaveValue("");
    await waitFor(() => expect(list.getAllByRole("listitem")).toHaveLength(36));
    await userEvent.click(
      body.getByRole("option", { name: "@example/package-27" }),
    );
    await userEvent.click(
      body.getByRole("option", { name: "@example/package-28" }),
    );
    await expect(list.getAllByRole("listitem")).toHaveLength(2);
    await userEvent.type(search, "package-27");
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(body.queryByRole("combobox")).not.toBeInTheDocument(),
    );
    await userEvent.click(
      list.getByRole("button", { name: "Filter Package 2" }),
    );
    await expect(
      await body.findByRole("combobox", { name: "Search package" }),
    ).toHaveValue("");
    await expect(
      body.getByRole("option", { name: "@example/package-28" }),
    ).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{Escape}");
  },
};
export const HeaderControls: Story = {
  play: async ({ canvasElement }) => {
    const list = await openPublications(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(list.getByRole("button", { name: "Filter Version" }));
    await userEvent.click(
      await body.findByRole("radio", { name: "Ascending" }),
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(body.queryByRole("combobox")).not.toBeInTheDocument(),
    );
    await expect(list.getAllByRole("link")[0]).toHaveTextContent("0.2.4");
    await userEvent.click(list.getByRole("button", { name: "Filter Package" }));
    await userEvent.click(
      await body.findByRole("option", { name: "@example/agent-ui" }),
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(body.queryByRole("combobox")).not.toBeInTheDocument(),
    );
    await expect(list.getAllByRole("listitem")).toHaveLength(6);
    await userEvent.click(
      list.getByRole("button", { name: "Choose filter columns" }),
    );
    await userEvent.click(
      await body.findByRole("menuitemcheckbox", { name: "Package" }),
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(body.queryByRole("menu")).not.toBeInTheDocument(),
    );
    await expect(
      list.queryByRole("button", { name: "Filter Package" }),
    ).not.toBeInTheDocument();
    await expect(list.getAllByRole("listitem")).toHaveLength(12);
  },
};
export const RepositoryPullRequests: Story = {
  args: { surface: "repository" },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(
      await c.findByRole("tab", { name: /^Pull requests/ }),
    );
    const list = within(
      await c.findByRole("region", { name: "Pull requests" }),
    );
    await expect(list.getAllByRole("listitem")).toHaveLength(5);
    await expect(
      list.getByRole("button", { name: "Filter Status" }),
    ).toBeVisible();
  },
};
export const RepositoryWorkflows: Story = {
  args: { surface: "repository" },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(await c.findByRole("tab", { name: /^Workflows/ }));
    const list = within(
      await c.findByRole("region", { name: "Workflow runs" }),
    );
    await expect(list.getAllByRole("listitem")).toHaveLength(3);
  },
};
export const RepositoryReleases: Story = {
  args: { surface: "repository" },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(await c.findByRole("tab", { name: /^Releases/ }));
    const list = within(await c.findByRole("region", { name: "Releases" }));
    await expect(list.getAllByRole("listitem")).toHaveLength(3);
    await expect(
      list.getByRole("button", { name: "Filter Version" }),
    ).toBeVisible();
  },
};
export const Dark: Story = { ...OperationsPublications, args: { dark: true } };
export const Narrow: Story = {
  args: { surface: "standalone", width: 390 },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const list = await c.findByRole("region", {
      name: "Pull requests",
    });
    await expect(list.scrollWidth).toBeLessThanOrEqual(list.clientWidth + 1);
    await userEvent.click(c.getByRole("radio", { name: "Show compact rows" }));
    await expect(list.scrollWidth).toBeLessThanOrEqual(list.clientWidth + 1);
  },
};
export const Empty: Story = { args: { surface: "standalone", empty: true } };
