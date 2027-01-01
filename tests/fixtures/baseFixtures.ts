import {
  test as baseTest,
  expect,
} from "../e2e/node_modules/@playwright/test";
import {
  attachGlobalErrorListeners,
  ErrorListenerOptions,
} from "./playwrightErrorListener";
import {
  CleanupRegistry,
  createCleanupRegistry,
} from "./apiSeedHelpers";
import { runMaestroFlow } from "./maestroRunner";

export interface SmartNivasFixtures {
  errorListenerOptions: ErrorListenerOptions;
  cleanupRegistry: CleanupRegistry;
  runMaestro: typeof runMaestroFlow;
}

export const test = baseTest.extend<SmartNivasFixtures>({
  errorListenerOptions: [{}, { option: true }],

  page: async ({ page, errorListenerOptions }, use) => {
    const { assertNoUnexpectedErrors, detach } = attachGlobalErrorListeners(
      page,
      errorListenerOptions
    );
    try {
      await use(page);
    } finally {
      detach();
    }
    assertNoUnexpectedErrors();
  },

  cleanupRegistry: async ({}, use) => {
    const registry = createCleanupRegistry();
    await use(registry);
  },

  runMaestro: async ({}, use) => {
    await use(runMaestroFlow);
  },
});

export { expect };
