export type CurrentUser = {
  id: string;
  displayName?: string | null;
  email?: string | null;
  imageUrl?: string | null;
  customer?: Record<string, unknown>;
};

export type UserSnapshot = {
  id: string;
  displayName?: string | null;
  email?: string | null;
  imageUrl?: string | null;
  customer?: Record<string, unknown>;
};

export const snapshotUser = (user: CurrentUser): UserSnapshot => {
  const snapshot: UserSnapshot = {
    id: user.id,
    displayName: user.displayName ?? null,
    email: user.email ?? null,
    imageUrl: user.imageUrl ?? null
  };

  if (user.customer) {
    snapshot.customer = user.customer;
  }

  return snapshot;
};
