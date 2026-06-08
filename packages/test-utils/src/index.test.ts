import { expect, test } from "bun:test";
import { InMemoryBetterFeedbackRepository } from "@betterfeedback/core";
import {
  betterFeedbackTestUtils,
  repositoryContractScenarios,
  runRepositoryContractSuite
} from "./index";

test("identifies the test-utils package role", () => {
  expect(betterFeedbackTestUtils).toEqual({
    name: "@betterfeedback/test-utils",
    role: "adapter-contracts",
    scenarios: repositoryContractScenarios
  });
});

test("repository contract suite passes against the in-memory repository", async () => {
  const result = await runRepositoryContractSuite({
    createRepository: () => new InMemoryBetterFeedbackRepository(),
    listActivityEvents: (repository) => {
      expect(repository).toBeInstanceOf(InMemoryBetterFeedbackRepository);
      return (repository as InMemoryBetterFeedbackRepository).data.activity;
    }
  });

  expect(result.scenarios).toEqual([...repositoryContractScenarios]);
});
