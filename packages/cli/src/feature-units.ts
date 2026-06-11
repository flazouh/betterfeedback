import { Schema } from "effect";

const FeatureUnitArtifactSchema = Schema.Struct({
  path: Schema.String,
  kind: Schema.String,
  owner: Schema.Literal("app", "betterfeedback")
});

const FeatureUnitPromptSchema = Schema.Struct({
  path: Schema.String,
  purpose: Schema.String
});

const FeatureUnitDoctorCheckSchema = Schema.Struct({
  label: Schema.String,
  statusWhenMissing: Schema.Literal("warn", "fail")
});

const FeatureUnitUpgradePolicySchema = Schema.Struct({
  mode: Schema.Literal("additive"),
  preservesAppOwnedFiles: Schema.Literal(true),
  requiresReviewBeforeDatabaseApply: Schema.Literal(true),
  recovery: Schema.Array(Schema.String)
});

export const FeatureUnitSchema = Schema.Struct({
  id: Schema.String,
  featureNames: Schema.Array(Schema.String),
  summary: Schema.String,
  schemaArtifacts: Schema.Array(FeatureUnitArtifactSchema),
  generatedFiles: Schema.Array(FeatureUnitArtifactSchema),
  prompts: Schema.Array(FeatureUnitPromptSchema),
  doctorChecks: Schema.Array(FeatureUnitDoctorCheckSchema),
  docs: Schema.Array(Schema.String),
  tests: Schema.Array(Schema.String),
  upgradePolicy: FeatureUnitUpgradePolicySchema
});

export type BetterFeedbackFeatureUnit = Schema.Schema.Type<typeof FeatureUnitSchema>;

export const coreFeedbackFeatureUnit = {
  id: "core-feedback",
  featureNames: ["cli", "doctor", "prompts", "prisma"],
  summary:
    "Generated Next.js, Prisma, React, shadcn-style, prompt, and doctor surface for the v0.1 BetterFeedback install path.",
  schemaArtifacts: [
    {
      path: ".betterfeedback/prisma/schema.prisma",
      kind: "prisma-schema",
      owner: "app"
    },
    {
      path: ".betterfeedback/prisma/migrations/0001_betterfeedback_init.sql",
      kind: "postgres-migration",
      owner: "app"
    },
    {
      path: ".betterfeedback/prisma/seed.sql",
      kind: "postgres-seed",
      owner: "app"
    }
  ],
  generatedFiles: [
    {
      path: ".betterfeedback/manifest.json",
      kind: "manifest",
      owner: "betterfeedback"
    },
    {
      path: "betterfeedback/config.ts",
      kind: "config",
      owner: "app"
    },
    {
      path: "betterfeedback/repository.ts",
      kind: "repository-adapter",
      owner: "app"
    },
    {
      path: "betterfeedback/route-handlers.ts",
      kind: "next-route-handlers",
      owner: "app"
    },
    {
      path: "betterfeedback/components/feedback-widget.tsx",
      kind: "react-feedback-widget",
      owner: "app"
    },
    {
      path: "betterfeedback/components/moderation-panel.tsx",
      kind: "react-moderation-panel",
      owner: "app"
    }
  ],
  prompts: [
    {
      path: ".betterfeedback/prompts/current-user-adapter.md",
      purpose: "Wire the host app current-user adapter."
    },
    {
      path: ".betterfeedback/prompts/permission-adapter.md",
      purpose: "Wire the host app capability-based permission adapter."
    },
    {
      path: ".betterfeedback/prompts/doctor-fixes.md",
      purpose: "Resolve doctor warnings and failures."
    }
  ],
  doctorChecks: [
    {
      label: "Generated files",
      statusWhenMissing: "fail"
    },
    {
      label: "Permission adapter",
      statusWhenMissing: "fail"
    },
    {
      label: "Route handlers",
      statusWhenMissing: "warn"
    },
    {
      label: "Prisma",
      statusWhenMissing: "warn"
    }
  ],
  docs: [
    "docs/install/quickstart.md",
    "docs/install/next-prisma-shadcn.md",
    "docs/release-checklist.md",
    "docs/upgrades.md"
  ],
  tests: [
    "packages/cli/src/manifest.test.ts",
    "packages/cli/src/doctor.test.ts",
    "packages/core/src/feedback-service.test.ts",
    "packages/prisma/src/index.test.ts",
    "packages/react/src/index.test.tsx"
  ],
  upgradePolicy: {
    mode: "additive",
    preservesAppOwnedFiles: true,
    requiresReviewBeforeDatabaseApply: true,
    recovery: [
      "Rerun betterfeedback upgrade if an additive file write is interrupted.",
      "Review git diff before applying generated database artifacts.",
      "Run betterfeedback doctor after applying generated files."
    ]
  }
} as const satisfies BetterFeedbackFeatureUnit;

export const featureUnits = [coreFeedbackFeatureUnit] as const satisfies readonly BetterFeedbackFeatureUnit[];

export const installedFeatureNames = (): string[] => [
  ...new Set(featureUnits.flatMap((unit) => unit.featureNames))
];

export const validateFeatureUnits = (units: readonly BetterFeedbackFeatureUnit[] = featureUnits): BetterFeedbackFeatureUnit[] => {
  const decoded = units.map((unit) => Schema.decodeUnknownSync(FeatureUnitSchema)(unit));
  const ids = new Set<string>();
  const featureNames = new Set<string>();

  for (const unit of decoded) {
    if (ids.has(unit.id)) {
      throw new Error(`Duplicate BetterFeedback feature unit id '${unit.id}'.`);
    }
    ids.add(unit.id);

    for (const featureName of unit.featureNames) {
      if (featureNames.has(featureName)) {
        throw new Error(`Duplicate BetterFeedback manifest feature name '${featureName}'.`);
      }
      featureNames.add(featureName);
    }

    if (unit.prompts.length === 0 || unit.doctorChecks.length === 0 || unit.tests.length === 0) {
      throw new Error(`Feature unit '${unit.id}' must declare prompts, doctor checks, and tests.`);
    }

    if (unit.upgradePolicy.mode !== "additive" || !unit.upgradePolicy.preservesAppOwnedFiles) {
      throw new Error(`Feature unit '${unit.id}' must preserve additive app-owned upgrades.`);
    }
  }

  return decoded;
};
