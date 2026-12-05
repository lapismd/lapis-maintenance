import { expect, userEvent, within } from "storybook/test";
export async function expectRepairCategory(canvasElement: HTMLElement) {
  const c = within(canvasElement);
  const root = c.getByRole("list", {
    name: "example/repair status tags",
  });
  const repairTags = within(
    root.querySelector<HTMLElement>('[data-ui-part="row"]')!,
  );
  const category = repairTags.queryByText("branch reconciliation", {});
  if (category) await expect(category).toBeVisible();
  else {
    await userEvent.click(
      repairTags.getByRole("button", {
        name: /more .*status tags; show all 3/,
      }),
    );
    const page = within(canvasElement.ownerDocument.body);
    const popup = within(
      await page.findByRole("dialog", {
        name: "example/repair status tags (3)",
      }),
    );
    await expect(
      popup.getByText("branch reconciliation", { exact: true }),
    ).toBeVisible();
    await userEvent.click(
      page.getByRole("button", { name: "Close example/repair status tags" }),
    );
  }
}
