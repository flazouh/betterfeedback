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
    .locator("section.intro, section.workspace, section.kanban-workspace, section.admin-workspace")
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

  expect(sections.length).toBe(4);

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

test("user and moderator feedback loops are reachable", async ({ page }, testInfo) => {
  const title = `Browser smoke feedback ${testInfo.project.name} ${Date.now()}`;
  const workspace = page.getByLabel("BetterFeedback workspace");
  const kanban = page.getByLabel("BetterFeedback kanban");
  const moderation = page.getByLabel("BetterFeedback moderation");

  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Feedback lives inside the product." })).toBeVisible();
  await expect(workspace.getByRole("heading", { name: "Bug Reports", exact: true })).toBeVisible();
  await expect(workspace.getByRole("heading", { name: "Link in-app reports to GitHub issues" })).toBeVisible();
  await expect(kanban.getByRole("heading", { name: "Bug Reports board" })).toBeVisible();
  await expect(kanban.getByRole("tab", { name: "Feature Requests" })).toBeVisible();
  await kanban.getByRole("tab", { name: "Feature Requests" }).click();
  await expect(kanban.getByRole("heading", { name: "Feature Requests board" })).toBeVisible();
  await kanban.getByRole("tab", { name: "Bug Reports" }).click();
  await expect(kanban.getByRole("heading", { name: "Bug Reports board" })).toBeVisible();
  await expectNoWorkspaceOverlap(page);

  await page.getByLabel("Feedback title").fill(title);
  await page.getByLabel("Feedback description").fill("The proof app accepts feedback in a real browser.");
  await page.getByRole("button", { name: "Send feedback" }).click();

  const userItem = workspace.getByRole("listitem").filter({ has: page.getByRole("heading", { name: title }) });

  await expect(userItem).toBeVisible();
  await expect(userItem.getByText("Under review")).toBeVisible();

  await kanban.getByRole("button", { name: "Refresh" }).click();
  const underReviewColumn = kanban.locator('section[aria-label="Under review"]');
  const shippedColumn = kanban.locator('section[aria-label="Shipped"]');
  const kanbanItem = underReviewColumn
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: title }) });

  await expect(kanbanItem).toBeVisible();
  await kanbanItem.getByLabel(`Move ${title}`).selectOption("status_shipped");
  await expect(
    shippedColumn.locator("article").filter({ has: page.getByRole("heading", { name: title }) })
  ).toBeVisible();
  await expect(kanbanItem).toBeHidden();

  await userItem.getByRole("button", { name: `Upvote ${title}` }).click();
  await expect(userItem.getByRole("button", { name: `Clear vote for ${title}` })).toBeVisible();

  await userItem.getByRole("button", { name: `Clear vote for ${title}` }).click();
  await expect(userItem.getByRole("button", { name: `Clear vote for ${title}` })).toBeHidden();

  await userItem.getByRole("button", { name: `Downvote ${title}` }).click();
  await expect(userItem.getByRole("button", { name: `Clear vote for ${title}` })).toBeVisible();

  await userItem.getByLabel(`Attach file to ${title}`).setInputFiles({
    name: "bug.png",
    mimeType: "image/png",
    buffer: Buffer.from("fake screenshot")
  });
  await expect(userItem.getByRole("alert")).toContainText(
    "Attachment upload was not prepared. Check the file type, size, and storage setup."
  );

  await userItem.getByLabel(`Comment for ${title}`).fill("Browser comment is visible.");
  await userItem.getByRole("form", { name: `Comment on ${title}` }).getByRole("button", { name: "Comment" }).click();
  await expect(page.getByText("Browser comment is visible.")).toBeVisible();

  await userItem.getByRole("button", { name: `Mute email updates for ${title}` }).click();
  await expect(userItem.getByRole("button", { name: `Resume email updates for ${title}` })).toBeVisible();
  await expect(userItem.getByText("Email muted", { exact: true })).toBeVisible();

  await moderation.getByRole("button", { name: "Refresh" }).click();
  const browserItem = moderation.locator("article").filter({ has: page.getByRole("heading", { name: title }) });

  await expect(browserItem).toBeVisible();
  await expect(browserItem.getByText("Downvote by Demo Founder")).toBeVisible();
  await browserItem.getByLabel("Status").selectOption("status_shipped");
  await expect(browserItem.locator("dd").filter({ hasText: "Shipped" })).toBeVisible();

  await browserItem.getByRole("button", { name: "Lock" }).click();
  await expect(browserItem.getByRole("button", { name: "Unlock" })).toBeVisible();

  await page.reload();
  const lockedUserItem = workspace.getByRole("listitem").filter({ has: page.getByRole("heading", { name: title }) });
  await expect(lockedUserItem.getByText("Locked", { exact: true })).toBeVisible();
  await expect(lockedUserItem.getByText("Comments are locked.")).toBeVisible();
  await expect(lockedUserItem.getByLabel(`Comment for ${title}`)).toBeHidden();

  await moderation.getByRole("button", { name: "Refresh" }).click();
  const refreshedBrowserItem = moderation.locator("article").filter({ has: page.getByRole("heading", { name: title }) });

  await refreshedBrowserItem.getByRole("button", { name: "Hide", exact: true }).click();
  await expect(refreshedBrowserItem.getByRole("button", { name: "Show" })).toBeVisible();

  await refreshedBrowserItem.getByLabel(`Merge target for ${title}`).selectOption({
    label: "Link in-app reports to GitHub issues"
  });
  await expect(refreshedBrowserItem.getByRole("button", { name: "Mark duplicate" })).toBeEnabled();
  await refreshedBrowserItem.getByRole("button", { name: "Mark duplicate" }).click();
  await expect(refreshedBrowserItem.getByText("duplicate", { exact: true })).toBeVisible();

  await expect(refreshedBrowserItem.getByRole("button", { name: "Merge" })).toBeEnabled();
  await refreshedBrowserItem.getByRole("button", { name: "Merge" }).click();
  await expect(refreshedBrowserItem).toBeHidden();

  const deleteTitle = `Browser delete feedback ${testInfo.project.name} ${Date.now()}`;

  await page.getByLabel("Feedback title").fill(deleteTitle);
  await page.getByLabel("Feedback description").fill("The moderator can soft delete standalone feedback.");
  await page.getByRole("button", { name: "Send feedback" }).click();
  await expect(
    workspace.getByRole("listitem").filter({ has: page.getByRole("heading", { name: deleteTitle }) })
  ).toBeVisible();

  await moderation.getByRole("button", { name: "Refresh" }).click();
  const deleteBrowserItem = page
    .getByLabel("BetterFeedback moderation")
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: deleteTitle }) });

  await expect(deleteBrowserItem).toBeVisible();
  await deleteBrowserItem.getByRole("button", { name: "Delete" }).click();
  await expect(deleteBrowserItem).toBeHidden();
});

test("auth-required state renders in the Next widget", async ({ page }) => {
  await addApiHeader(page, "x-betterfeedback-demo-auth", "signed-out");
  await page.goto("/");

  const workspace = page.getByLabel("BetterFeedback workspace");

  await expect(workspace.getByRole("alert").first()).toContainText("Sign in before using BetterFeedback.");
});

test("permission-denied state renders in the Next widget", async ({ page }) => {
  await addApiHeader(page, "x-betterfeedback-demo-permission", "deny");
  await page.goto("/");

  const workspace = page.getByLabel("BetterFeedback workspace");

  await expect(workspace.getByRole("alert").first()).toContainText(
    "You do not have permission to perform this BetterFeedback action."
  );
});

test("rate-limited state renders in the Next widget", async ({ page }, testInfo) => {
  const title = `Browser rate limited feedback ${testInfo.project.name} ${Date.now()}`;

  await addApiHeader(page, "x-betterfeedback-demo-rate-limit", "deny");
  await page.goto("/");

  const workspace = page.getByLabel("BetterFeedback workspace");

  await workspace.getByLabel("Feedback title").fill(title);
  await workspace.getByLabel("Feedback description").fill("The proof app renders rate-limit errors.");
  await workspace.getByRole("button", { name: "Send feedback" }).click();

  await expect(workspace.getByRole("alert").first()).toContainText(
    "Too many BetterFeedback requests. Try again later."
  );
});
