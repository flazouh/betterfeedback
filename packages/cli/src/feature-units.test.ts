import { expect, test } from "bun:test";
import { coreFeedbackFeatureUnit, installedFeatureNames, validateFeatureUnits } from "./feature-units";

test("feature units describe additive upgrade surfaces", () => {
  const units = validateFeatureUnits();

  expect(units).toHaveLength(1);
  expect(units[0]).toMatchObject({
    id: "core-feedback",
    upgradePolicy: {
      mode: "additive",
      preservesAppOwnedFiles: true,
      requiresReviewBeforeDatabaseApply: true
    }
  });
  expect(coreFeedbackFeatureUnit.schemaArtifacts.map((artifact) => artifact.kind)).toContain("prisma-schema");
  expect(coreFeedbackFeatureUnit.schemaArtifacts.map((artifact) => artifact.kind)).toContain("postgres-migration");
  expect(coreFeedbackFeatureUnit.schemaArtifacts.map((artifact) => artifact.kind)).toContain("postgres-seed");
  expect(coreFeedbackFeatureUnit.generatedFiles.map((artifact) => artifact.kind)).toContain("react-feedback-widget");
  expect(coreFeedbackFeatureUnit.prompts.map((prompt) => prompt.path)).toContain(
    ".betterfeedback/prompts/permission-adapter.md"
  );
  expect(coreFeedbackFeatureUnit.doctorChecks.map((check) => check.label)).toContain("Permission adapter");
  expect(coreFeedbackFeatureUnit.docs).toContain("docs/upgrades.md");
  expect(coreFeedbackFeatureUnit.tests).toContain("packages/cli/src/manifest.test.ts");
});

test("manifest feature names are derived from feature units", () => {
  expect(installedFeatureNames()).toEqual(["cli", "doctor", "prompts", "prisma"]);
  expect(coreFeedbackFeatureUnit.featureNames).not.toContain("native-ui");
});

test("feature unit validation rejects duplicate manifest feature names", () => {
  expect(() =>
    validateFeatureUnits([
      coreFeedbackFeatureUnit,
      {
        ...coreFeedbackFeatureUnit,
        id: "duplicate-core-feedback"
      }
    ])
  ).toThrow("Duplicate BetterFeedback manifest feature name 'cli'.");
});
