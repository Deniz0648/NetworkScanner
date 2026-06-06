import { expect, test } from "@playwright/test";

test("topology load/filter/expand/alarm/snapshot flow", async ({ page }) => {
  await page.goto("/topology");
  await expect(page.getByText("Topology")).toBeVisible();
  await page.getByPlaceholder("Search hostname/ip/id").fill("core");
  await page.getByRole("button", { name: "L2" }).click();
  await page.getByRole("button", { name: "Expand zone-a" }).click();
  await page.getByText("Alarm Panel").click();
  await page.getByText("Snapshot Diff").click();
});
