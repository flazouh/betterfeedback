import { expect, test } from "bun:test";
import { redactUserSnapshot, snapshotUser } from "./users";

const user = {
  id: "user_1",
  displayName: "Ada",
  email: "ada@example.com",
  imageUrl: "https://example.com/ada.png",
  customer: {
    plan: "pro",
    companyId: "company_1"
  }
};

test("snapshots user display and contact fields by default without customer metadata", () => {
  expect(snapshotUser(user)).toEqual({
    id: "user_1",
    displayName: "Ada",
    email: "ada@example.com",
    imageUrl: "https://example.com/ada.png"
  });
});

test("snapshots only configured fields while always retaining the user id", () => {
  expect(snapshotUser(user, ["displayName", "customer"])).toEqual({
    id: "user_1",
    displayName: "Ada",
    customer: {
      plan: "pro",
      companyId: "company_1"
    }
  });
});

test("redacts existing snapshots with the same allowlist rules", () => {
  expect(redactUserSnapshot(snapshotUser(user, ["id", "displayName", "email", "imageUrl", "customer"]), ["id"])).toEqual({
    id: "user_1"
  });
});
