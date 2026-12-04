import { afterEach, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { mount, unmount, type Component } from "svelte";
import OperationsPublications from "../components/maintenance-operations/OperationsPublications.svelte";
import RepositoryQueue from "../components/maintenance/RepositoryQueue.svelte";
import RepositoryReleases from "../components/maintenance/RepositoryReleases.svelte";
import { operatorFixture } from "../../catalog/operations/fixtures";
import "@lapismd/design-core/styles.css";
import "@lapismd/repository-ui/styles.css";
import "../styles/global.css";

const mounted: ReturnType<typeof mount>[] = [];
function render<Props extends Record<string, unknown>>(
  Surface: Component<Props>,
  props: Props,
) {
  const target = document.createElement("div");
  document.body.appendChild(target);
  mounted.push(mount(Surface, { target, props }));
}
afterEach(async () => {
  for (const app of mounted.splice(0)) await unmount(app);
  document.body.replaceChildren();
});

it("filters publication versions in a shared list and switches density without losing the filter", async () => {
  const report = operatorFixture().coordinator!.report!;
  report.publications = [
    {
      name: "@example/ui",
      version: "1.1.0",
      integrity: "sha512-a",
      repository: "example/design",
    },
    {
      name: "@example/ui",
      version: "1.0.0",
      integrity: "sha512-b",
      repository: "example/design",
    },
    {
      name: "@example/theme",
      version: "1.0.0",
      integrity: "sha512-c",
      repository: "example/design",
    },
  ];
  render(OperationsPublications, { report, matches: () => true });
  await page
    .getByRole("button", { name: "Verified publications 1", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: "example/design 3 verified package versions published",
      exact: true,
    })
    .click();
  const list = page.getByRole("region", {
    name: "Verified versions for example/design",
    exact: true,
  });
  await expect.element(list).toBeVisible();
  await list
    .getByRole("button", { name: "Filter Package", exact: true })
    .click();
  await page
    .getByRole("menuitemcheckbox", { name: "@example/ui", exact: true })
    .click();
  await userEvent.keyboard("{Escape}");
  expect(list.element().querySelectorAll("li")).toHaveLength(2);
  await list
    .getByRole("radio", { name: "Show compact rows", exact: true })
    .click();
  await expect.element(list).toHaveAttribute("data-density", "compact");
  expect(list.element().querySelectorAll("li")).toHaveLength(2);
  await list
    .getByRole("radio", { name: "Show expanded rows", exact: true })
    .click();
  await expect.element(list).toHaveAttribute("data-density", "expanded");
  await expect
    .element(list.getByRole("link", { name: "1.1.0", exact: true }))
    .toHaveAttribute(
      "href",
      "https://www.npmjs.com/package/%40example%2Fui/v/1.1.0",
    );
  await expect
    .element(
      list.getByRole("button", {
        name: /Copy full package integrity.*sha512-a/,
      }),
    )
    .toBeVisible();
  await list
    .getByRole("button", { name: "Clear filters", exact: true })
    .click();
  expect(list.element().querySelectorAll("li")).toHaveLength(3);
});

it("uses the same list controls on repository queues and retains immutable open targets", async () => {
  const items = operatorFixture().items;
  const onOpen = vi.fn();
  render(RepositoryQueue, { items, kind: "workflow", onOpen });
  const list = page.getByRole("region", { name: "Workflow runs", exact: true });
  await expect.element(list).toBeVisible();
  await list
    .getByRole("radio", { name: "Show compact rows", exact: true })
    .click();
  await expect.element(list).toHaveAttribute("data-density", "compact");
  await list
    .getByRole("button", { name: items[0]!.title, exact: true })
    .click();
  expect(onOpen).toHaveBeenCalledExactlyOnceWith(items[0]!.id);
  await list
    .getByRole("button", { name: "Filter Status", exact: true })
    .click();
  await expect
    .element(
      page.getByRole("menuitemcheckbox", { name: "Failed", exact: true }),
    )
    .toBeVisible();
});

it("filters repository releases with the same header and keeps empty results recoverable", async () => {
  render(RepositoryReleases, {
    releases: [
      {
        name: "@example/ui",
        status: "published",
        baseline: "1.0.0",
        version: "1.1.0",
      },
      { name: "@example/theme", status: "held", baseline: "2.0.0" },
    ],
  });
  const list = page.getByRole("region", { name: "Releases", exact: true });
  await expect.element(list).toBeVisible();
  await list
    .getByRole("button", { name: "Filter Status", exact: true })
    .click();
  await page
    .getByRole("menuitemcheckbox", { name: "published", exact: true })
    .click();
  await userEvent.keyboard("{Escape}");
  expect(list.element().querySelectorAll("li")).toHaveLength(1);
  await list
    .getByRole("button", { name: "Filter Release", exact: true })
    .click();
  await page
    .getByRole("menuitemcheckbox", { name: "@example/theme", exact: true })
    .click();
  await userEvent.keyboard("{Escape}");
  await expect
    .element(list.getByText("No releases match these filters."))
    .toBeVisible();
  await list
    .getByRole("button", { name: "Clear filters", exact: true })
    .click();
  expect(list.element().querySelectorAll("li")).toHaveLength(2);
});
