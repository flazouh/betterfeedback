import { expect, test, type Page } from "@playwright/test";

const addApiHeader = async (page: Page, name: string, value: string) => {
  await page.route("**/api/betterfeedback/feedback**", async (route) => {
    await route.continue({
      headers: {
        ...route.request().headers(),
        [name]: value
      }
    });
  });
};

const expectNoWorkspaceOverlap = async (page: Page) => {
  const hasHorizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
  );

  expect(hasHorizontalOverflow).toBe(false);

  const sections = await page
    .locator("section.intro, section.workspace, section.admin-workspace")
    .evaluateAll((nodes) =>
      nodes.map((node) => {
        const rect = node.getBoundingClientRect();

        return {
          label: node.getAttribute("aria-label") ?? node.getAttribute("aria-labelledby") ?? node.className,
          top: rect.top,
          right: rect.right,
          bottom: rect.bottom,
          left: rect.left,
          width: rect.width,
          height: rect.height
        };
      })
    );

  expect(sections.length).toBe(3);

  for (const section of sections) {
    expect(section.width, `${section.label} should have a visible width`).toBeGreaterThan(0);
    expect(section.height, `${section.label} should have a visible height`).toBeGreaterThan(0);
  }

  for (let index = 0; index < sections.length; index += 1) {
    for (let compareIndex = index + 1; compareIndex < sections.length; compareIndex += 1) {
      const first = sections[index]!;
      const second = sections[compareIndex]!;
      const width = Math.max(0, Math.min(first.right, second.right) - Math.max(first.left, second.left));
      const height = Math.max(0, Math.min(first.bottom, second.bottom) - Math.max(first.top, second.top));

      expect(width * height, `${first.label} should not overlap ${second.label}`).toBe(0);
    }
  }
};

test("private report author view and moderator triage are reachable", async ({ page }, testInfo) => {
  const title = `Private browser report ${testInfo.project.name} ${Date.now()}`;
  const workspace = page.getByLabel("BetterFeedback workspace");

  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Bug reports stay inside the account." })).toBeVisible();
  await expect(workspace.getByText("No feedback yet.")).toBeVisible();
  await expect(workspace.getByRole("heading", { name: "Checkout invoice export fails" })).toBeHidden();
  await expect(workspace.getByRole("heading", { name: "Other account cannot load exports" })).toBeHidden();
  await expectNoWorkspaceOverlap(page);

  await page.getByLabel("Feedback title").fill(title);
  await page.getByLabel("Feedback description").fill("This private report should stay visible to its author.");
  await page.getByRole("button", { name: "Send feedback" }).click();

  const userItem = workspace.locator("li.feedback-widget__item").filter({ has: page.getByRole("heading", { name: title }) });

  await expect(userItem).toBeVisible();
  await expect(userItem.getByText("Under review")).toBeVisible();
  await expect(userItem.locator(".feedback-widget__meta").getByText("Visible", { exact: true })).toBeVisible();
  await expect(userItem.getByText("None")).toBeVisible();
  await expect(userItem.getByText("your vote")).toBeVisible();
  await expect(userItem.getByRole("button", { name: `Upvote ${title}` })).toBeHidden();
  await expect(userItem.getByRole("button", { name: `Downvote ${title}` })).toBeHidden();

  await userItem.getByLabel(`Comment for ${title}`).fill("Private browser comment is visible to the author.");
  await userItem.locator(".feedback-widget__comment-form").getByRole("button", { name: "Comment" }).click();
  await expect(userItem.getByText("Private browser comment is visible to the author.")).toBeVisible();

  await userItem.getByLabel(`Attach file to ${title}`).setInputFiles({
    name: "private-report.png",
    mimeType: "image/png",
    buffer: Buffer.from("fake private screenshot")
  });
  await expect(userItem.getByText("private-report.png")).toBeVisible();
  await expect(userItem.getByRole("link", { name: "Upload" })).toBeVisible();

  await page.getByRole("button", { name: "Refresh" }).click();
  const moderatorItem = page.locator("article.admin-item").filter({ has: page.getByRole("heading", { name: title }) });
  const otherAuthorItem = page
    .locator("article.admin-item")
    .filter({ has: page.getByRole("heading", { name: "Other account cannot load exports" }) });
  const seededAuthorItem = page
    .locator("article.admin-item")
    .filter({ has: page.getByRole("heading", { name: "Checkout invoice export fails" }) });

  await expect(moderatorItem).toBeVisible();
  await expect(seededAuthorItem).toBeVisible();
  await expect(otherAuthorItem).toBeVisible();
  await moderatorItem.getByLabel("Status").selectOption("status_in_progress");
  await expect(moderatorItem.locator("dd").filter({ hasText: "In progress" })).toBeVisible();

  await moderatorItem.getByRole("button", { name: "Lock" }).click();
  await expect(moderatorItem.getByRole("button", { name: "Unlock" })).toBeVisible();

  await page.reload();
  const lockedUserItem = workspace.locator("li.feedback-widget__item").filter({ has: page.getByRole("heading", { name: title }) });
  await expect(lockedUserItem.getByText("Locked", { exact: true })).toBeVisible();
  await expect(lockedUserItem.getByText("Comments are locked.")).toBeVisible();
  await expect(lockedUserItem.getByLabel(`Comment for ${title}`)).toBeHidden();
  await lockedUserItem.getByRole("button", { name: "Get access to private-report.png" }).click();
  await expect(lockedUserItem.getByRole("link", { name: "Open" })).toHaveAttribute(
    "href",
    /https:\/\/storage\.example\.test\/download\/private-reports\/feedback_\d+\/private-report\.png\?expires=300/
  );
  await expect(workspace.getByRole("heading", { name: "Other account cannot load exports" })).toBeHidden();
});

test("auth-required state renders for private reports", async ({ page }) => {
  await addApiHeader(page, "x-betterfeedback-demo-auth", "signed-out");
  await page.goto("/");

  await expect(page.getByRole("alert").first()).toContainText("Sign in before using BetterFeedback.");
});

test("permission-denied state renders for private reports", async ({ page }) => {
  await addApiHeader(page, "x-betterfeedback-demo-permission", "deny");
  await page.goto("/");

  await expect(page.getByRole("alert").first()).toContainText(
    "You do not have permission to perform this BetterFeedback action."
  );
});
