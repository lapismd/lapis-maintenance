import type { Meta, StoryObj } from "@storybook/svelte-vite";
import { expect, userEvent, within, fn } from "storybook/test";
import Component from "../../src/components/session/RepositorySettings.svelte";
const meta = {
  title: "Maintenance/Components/Repository settings",
  component: Component,
  args: {
    session: {
      selection: { additions: [], exclusions: [] },
      configure: fn(async () => {}),
      repositoryDefaults: [
        { repository: "lapismd/design-core" },
        { repository: "lapismd/plugin-registry" },
      ],
    },
  },
} satisfies Meta<typeof Component>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Basic: Story = {
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement),
      page = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      c.getByRole("button", { name: "Repository settings" }),
    );
    const dialog = within(await page.findByRole("dialog"));
    await userEvent.click(
      dialog.getByRole("button", { name: "Additional repositories · 0" }),
    );
    const search = dialog.getByRole("combobox", {
      name: "Search additional repositories",
    });
    await userEvent.type(search, "https://github.com/lapismd/design-core");
    await expect(
      dialog.queryByRole("option", { name: /^Add / }),
    ).not.toBeInTheDocument();
    await userEvent.clear(search);
    await userEvent.type(search, "lapismd/example");
    await userEvent.click(
      dialog.getByRole("option", { name: "Add lapismd/example" }),
    );
    await userEvent.click(
      dialog.getByRole("button", { name: "Excluded repositories · 0" }),
    );
    await userEvent.type(
      dialog.getByRole("combobox", { name: "Search excluded repositories" }),
      "plugin-registry",
    );
    await userEvent.click(
      within(
        dialog.getByRole("listbox", { name: "Excluded repositories" }),
      ).getByRole("option", { name: "lapismd/plugin-registry" }),
    );
    await userEvent.click(
      dialog.getByRole("button", { name: "Save repositories" }),
    );
    await expect(args.session.configure).toHaveBeenCalledWith({
      additions: ["lapismd/example"],
      exclusions: ["lapismd/plugin-registry"],
    });
  },
};
export const SelectDefaults: Story = {
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement),
      page = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      c.getByRole("button", { name: "Repository settings" }),
    );
    const dialog = within(await page.findByRole("dialog"));
    await userEvent.type(
      dialog.getByRole("combobox", { name: "Search default repositories" }),
      "design",
    );
    const option = dialog.getByRole("option", { name: "lapismd/design-core" });
    await expect(option).toHaveAttribute("aria-selected", "true");
    await userEvent.click(option);
    await expect(option).toHaveAttribute("aria-selected", "false");
    await userEvent.click(
      dialog.getByRole("button", { name: "Save repositories" }),
    );
    await expect(args.session.configure).toHaveBeenCalledWith({
      additions: [],
      exclusions: ["lapismd/design-core"],
    });
  },
};
