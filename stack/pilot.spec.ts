import { expect, test, type Page } from "@playwright/test";
import { mockJsonResponse } from "../helpers/api-mocks";
import { seedAuthedSession, TEST_USER } from "../helpers/auth-seed";
import { installShellMocks } from "../helpers/shell-mocks";

const grant = "Permissions.Dashboard.View";

async function openPilot(page: Page, culture: string, granted: boolean) {
  // Use opposite token claims to catch any reliance on stale client-side grants.
  await seedAuthedSession(page, { ...TEST_USER, permissions: granted ? [] : [grant] });
  await installShellMocks(page);
  await mockJsonResponse(page, "**/api/v1/identity/permissions", granted ? [grant] : []);
  await page.goto(`/pilot?culture=${culture}`);
  await expect(page).toHaveURL(/\/pilot(?:\?|$)/);
}

// The dashboard may keep reading shell data. Pilot previews must never submit
// a command or attempt a mutation. The shell mock already aborts hub handshakes.
async function guardPreview(page: Page) {
  const violations: string[] = [];
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const mutation = !["GET", "HEAD", "OPTIONS"].includes(request.method());
    const leaked = request.url().includes("pilot-sentinel-947") ||
      request.postData()?.includes("pilot-sentinel-947");
    if (leaked || /^\/api\/v\d+\/pilot(?:\/|$)/.test(url.pathname) ||
        (mutation && !url.pathname.endsWith("/negotiate"))) {
      violations.push(request.method());
      await route.abort();
      return;
    }
    await route.fallback();
  });
  return violations;
}

test.describe("Ghayl Pilot (/pilot)", () => {
  for (const locale of [
    { culture: "en-US", dir: "ltr", command: "open calculator\nscroll down 3", first: /calculator/i, last: /scroll down/i },
    { culture: "ar-OM", dir: "rtl", command: "افتح الحاسبة\nمرر للأسفل ٣", first: /الحاسبة/, last: /تمرير للأسفل/ },
  ] as const) {
    test(`reviews a local plan in ${locale.culture} and clears it on rejection`, async ({ page }) => {
      if (locale.dir === "rtl") {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.addInitScript(() => localStorage.setItem("fsh.theme", "dark"));
      }
      await openPilot(page, locale.culture, true);
      await expect(page.locator("html")).toHaveAttribute("dir", locale.dir);
      const command = page.getByTestId("pilot-command");
      const preview = page.getByTestId("pilot-preview");
      const result = page.getByTestId("pilot-result");
      const blocked = page.getByTestId("pilot-blocked");
      await expect(command).toBeVisible();
      const violations = await guardPreview(page);
      await command.fill(locale.command);
      await preview.press("Enter");
      await expect(result).toBeVisible();
      const steps = result.getByTestId("pilot-step");
      await expect(steps).toHaveCount(2);
      await expect(steps.first()).toContainText(locale.first);
      await expect(steps.last()).toContainText(locale.last);
      await expect(blocked).toHaveCount(0);

      await command.fill("zoom in\npilot-sentinel-947\nzoom out");
      await preview.click();
      await expect(blocked).toBeVisible();
      await expect(blocked).toHaveAttribute("role", "alert");
      await expect(blocked).not.toContainText("pilot-sentinel-947");
      await expect(result).toHaveCount(0);
      await expect(page.getByTestId("pilot-step")).toHaveCount(0);
      await page.getByTestId("pilot-reset").click();
      await expect(command).toHaveValue("");
      await expect(command).toBeFocused();
      await expect(blocked).toHaveCount(0);
      expect(violations).toEqual([]);
    });
  }

  test("a signed-in account without Dashboard.View cannot preview plans", async ({ page }) => {
    await openPilot(page, "en-US", false);
    await expect(page.getByTestId("pilot-denied")).toBeVisible();
    for (const id of ["pilot-command", "pilot-preview", "pilot-result", "pilot-step"]) {
      await expect(page.getByTestId(id)).toHaveCount(0);
    }
  });

  test("an anonymous direct visit follows the dashboard sign-in redirect", async ({ page }) => {
    await installShellMocks(page);
    await page.goto("/pilot");
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
    await expect(page.getByTestId("pilot-command")).toHaveCount(0);
  });
});
