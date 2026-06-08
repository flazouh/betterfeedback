export const defaultPrismaSchemaPrefix = "betterfeedback_";

export type PrismaSchemaOptions = {
  tablePrefix?: string;
};

const cleanPrefix = (prefix: string): string => {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(prefix)) {
    throw new Error("BetterFeedback Prisma table prefix must be a valid SQL identifier fragment.");
  }

  return prefix;
};

export const createPrismaSchema = (options: PrismaSchemaOptions = {}): string => {
  const prefix = cleanPrefix(options.tablePrefix ?? defaultPrismaSchemaPrefix);

  return `/// BetterFeedback app-owned Prisma models.
/// Paste these models into the host app schema, then run Prisma Migrate.
/// User references are snapshots and host-user ids, not foreign keys.

model BetterFeedbackBoard {
  id              String   @id @default(cuid())
  slug            String
  name            String
  description     String?
  icon            String?
  color           String?
  visibility      String   @default("authenticated")
  submissionMode  String   @default("public_post")
  votingMode      String   @default("upvote_downvote")
  votePresentation String   @default("net_score")
  commentsEnabled Boolean  @default(true)
  defaultStatusId String?
  scope           Json?
  metadata        Json?
  statuses        BetterFeedbackStatus[]
  feedback        BetterFeedbackFeedback[]
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  @@index([slug])
  @@map("${prefix}boards")
}

model BetterFeedbackStatus {
  id        String   @id @default(cuid())
  boardId   String
  board     BetterFeedbackBoard @relation(fields: [boardId], references: [id], onDelete: Cascade)
  name      String
  key       String
  color     String?
  icon      String?
  visibility String   @default("public")
  behavior  Json?
  position  Int      @default(0)
  isDefault Boolean  @default(false)
  feedback  BetterFeedbackFeedback[]
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([boardId, position])
  @@map("${prefix}statuses")
}

model BetterFeedbackFeedback {
  id             String   @id @default(cuid())
  boardId        String
  board          BetterFeedbackBoard @relation(fields: [boardId], references: [id], onDelete: Cascade)
  statusId       String
  status         BetterFeedbackStatus @relation(fields: [statusId], references: [id])
  title          String
  description    String?
  metadata       Json?
  priority       Int?
  authorId       String?
  authorSnapshot Json?
  scope          Json?
  visibility     String   @default("visible")
  moderation     Json?
  upvotes        Int      @default(0)
  downvotes      Int      @default(0)
  score          Int      @default(0)
  votes          BetterFeedbackVote[]
  comments       BetterFeedbackComment[]
  attachments    BetterFeedbackAttachment[]
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  @@index([boardId, createdAt])
  @@index([boardId, statusId])
  @@map("${prefix}feedback")
}

model BetterFeedbackVote {
  id         String   @id @default(cuid())
  feedbackId String
  feedback   BetterFeedbackFeedback @relation(fields: [feedbackId], references: [id], onDelete: Cascade)
  voterId    String
  voterSnapshot Json?
  value      Int
  scope      Json?
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt

  @@unique([feedbackId, voterId])
  @@map("${prefix}votes")
}

model BetterFeedbackComment {
  id             String   @id @default(cuid())
  feedbackId     String
  feedback       BetterFeedbackFeedback @relation(fields: [feedbackId], references: [id], onDelete: Cascade)
  body           String
  authorId       String?
  authorSnapshot Json?
  visibility     String   @default("visible")
  scope          Json?
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  @@index([feedbackId, createdAt])
  @@map("${prefix}comments")
}

model BetterFeedbackAttachment {
  id             String   @id @default(cuid())
  feedbackId     String
  feedback       BetterFeedbackFeedback @relation(fields: [feedbackId], references: [id], onDelete: Cascade)
  objectKey      String
  fileName       String
  contentType    String
  byteSize       Int
  uploaderId     String?
  uploaderSnapshot Json?
  visibility     String   @default("visible")
  uploadUrl      String?
  scope          Json?
  metadata       Json?
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  @@index([feedbackId])
  @@map("${prefix}attachments")
}

model BetterFeedbackNotificationPreference {
  id          String   @id @default(cuid())
  userId      String
  boardId     String?
  feedbackId  String?
  channel     String
  enabled     Boolean  @default(true)
  scope       Json?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  @@index([userId, boardId, feedbackId, channel])
  @@map("${prefix}notification_preferences")
}

model BetterFeedbackActivity {
  id        String   @id @default(cuid())
  name      String
  actor     Json?
  resource  Json
  scope     Json?
  before    Json?
  after     Json?
  metadata  Json?
  createdAt DateTime @default(now())

  @@index([name, createdAt])
  @@map("${prefix}activity")
}
`;
};
