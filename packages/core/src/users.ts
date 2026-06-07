export type CurrentUser = {
  id: string;
  displayName?: string | null;
  email?: string | null;
  imageUrl?: string | null;
  customer?: Record<string, unknown>;
};

export type UserSnapshotField = "id" | "displayName" | "email" | "imageUrl" | "customer";

export type UserSnapshot = {
  id: string;
  displayName?: string | null;
  email?: string | null;
  imageUrl?: string | null;
  customer?: Record<string, unknown>;
};

const defaultSnapshotFields = ["id", "displayName", "email", "imageUrl"] as const satisfies readonly UserSnapshotField[];

const allowedFields = (fields?: readonly UserSnapshotField[]): Set<UserSnapshotField> =>
  new Set(["id", ...(fields ?? defaultSnapshotFields)]);

export const snapshotUser = (user: CurrentUser, fields?: readonly UserSnapshotField[]): UserSnapshot => {
  const allowed = allowedFields(fields);
  const snapshot: UserSnapshot = { id: user.id };

  if (allowed.has("displayName")) {
    snapshot.displayName = user.displayName ?? null;
  }

  if (allowed.has("email")) {
    snapshot.email = user.email ?? null;
  }

  if (allowed.has("imageUrl")) {
    snapshot.imageUrl = user.imageUrl ?? null;
  }

  if (allowed.has("customer") && user.customer) {
    snapshot.customer = user.customer;
  }

  return snapshot;
};

export const redactUserSnapshot = (
  snapshot: UserSnapshot | undefined,
  fields?: readonly UserSnapshotField[]
): UserSnapshot | undefined => {
  if (!snapshot) {
    return undefined;
  }

  const allowed = allowedFields(fields);
  const redacted: UserSnapshot = { id: snapshot.id };

  if (allowed.has("displayName") && "displayName" in snapshot) {
    redacted.displayName = snapshot.displayName ?? null;
  }

  if (allowed.has("email") && "email" in snapshot) {
    redacted.email = snapshot.email ?? null;
  }

  if (allowed.has("imageUrl") && "imageUrl" in snapshot) {
    redacted.imageUrl = snapshot.imageUrl ?? null;
  }

  if (allowed.has("customer") && snapshot.customer) {
    redacted.customer = snapshot.customer;
  }

  return redacted;
};
