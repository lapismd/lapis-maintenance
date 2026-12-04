import type { Meta, StoryObj } from "@storybook/svelte-vite";
import { expect, userEvent, within } from "storybook/test";
import Demo from "./operations/OperationsDemo.svelte";
export default {
  title: "Maintenance/Operations/Collection",
  component: Demo,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Fixture-only coordinator collection recovery. Visual review pending.",
      },
    },
  },
} satisfies Meta<typeof Demo>;
type Story = StoryObj<typeof Demo>;
export const GlobalCollection: Story = {
  args: { shell: true, currentState: true, collectionCoverage: "global" },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const collection = await c.findByRole("button", {
      name: /^Coordinator collection Dependency planning paused for 2 repositories/,
    });
    await expect(
      c.getAllByRole("button", { name: /^Coordinator collection / }),
    ).toHaveLength(1);
    await expect(
      c.getByRole("img", { name: "1 items need attention" }),
    ).toBeVisible();
    await userEvent.click(collection);
    await expect(c.getByText(/Recollection pending/)).toBeVisible();
    await expect(
      c.getByText(/Check source visibility, GitHub read access/),
    ).toBeVisible();
    await expect(
      c.getByRole("link", { name: "Open coordinator workflow" }),
    ).toHaveAttribute(
      "href",
      "https://github.com/lapismd/dependency-automation/actions/workflows/reconcile.yml",
    );
    await userEvent.click(
      c.getByRole("button", {
        name: /^example\/consumer Waiting for coordinator collection/,
      }),
    );
    await expect(
      c.queryByText(
        "Review this hold in the source repository, then refresh coordinator evidence.",
      ),
    ).not.toBeInTheDocument();
    await expect(
      c.queryByRole("region", { name: "What needs attention" }),
    ).not.toBeInTheDocument();
    await expect(
      within(
        c
          .getByRole("button", {
            name: /^example\/consumer Waiting for coordinator collection/,
          })
          .closest("li")!,
      ).getByText(
        "Dependency planning is waiting for coordinator collection. Recovery details are in the Coordinator collection item.",
      ),
    ).toBeVisible();
  },
};
export const DependencyChain: Story = {
  args: {
    shell: true,
    currentState: true,
    collectionCoverage: "dependency-chain",
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(
      await c.findByRole("button", { name: /^Coordinator collection / }),
    );
    await expect(
      c.getByText(/Planning is paused only for the affected dependency chains/),
    ).toBeVisible();
    const repository = c.getAllByRole("link", { name: "example/consumer" })[0]!;
    await expect(repository).toHaveAttribute("href", "#repo/example/consumer");
  },
};
export const Narrow: Story = {
  args: {
    shell: true,
    currentState: true,
    collectionCoverage: "global",
    width: 390,
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(
      await c.findByRole("button", { name: /^Coordinator collection / }),
    );
    await expect(c.getByText(/Recollection pending/)).toBeVisible();
    const scroll = canvasElement.querySelector<HTMLElement>(
      ".operations-scroll-viewport",
    )!;
    await expect(scroll.scrollWidth).toBeLessThanOrEqual(
      scroll.clientWidth + 1,
    );
  },
};
