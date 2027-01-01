import type {
  ConsoleMessage,
  Page,
  Response,
} from "../e2e/node_modules/@playwright/test";

export interface ErrorListenerOptions {
  allowedConsoleErrorPatterns?: RegExp[];
  allowedServerErrorUrlPatterns?: RegExp[];
}

export interface CapturedPageErrors {
  consoleErrors: string[];
  pageErrors: string[];
  serverErrors: string[];
}

export function attachGlobalErrorListeners(
  page: Page,
  options: ErrorListenerOptions = {}
): {
  captured: CapturedPageErrors;
  assertNoUnexpectedErrors: () => void;
  detach: () => void;
} {
  const captured: CapturedPageErrors = {
    consoleErrors: [],
    pageErrors: [],
    serverErrors: [],
  };

  const allowedConsolePatterns = options.allowedConsoleErrorPatterns || [];
  const allowedServerUrlPatterns = options.allowedServerErrorUrlPatterns || [];

  const handleConsole = (message: ConsoleMessage) => {
    if (message.type() !== "error") {
      return;
    }
    const text = message.text();
    const isAllowed = allowedConsolePatterns.some((pattern) => pattern.test(text));
    if (!isAllowed) {
      captured.consoleErrors.push(text);
    }
  };

  const handlePageError = (error: Error) => {
    captured.pageErrors.push(error.stack || error.message || String(error));
  };

  const handleResponse = (response: Response) => {
    const status = response.status();
    if (status < 500) {
      return;
    }
    const url = response.url();
    const isAllowed = allowedServerUrlPatterns.some((pattern) =>
      pattern.test(url)
    );
    if (!isAllowed) {
      captured.serverErrors.push(`HTTP ${status} ${response.request().method()} ${url}`);
    }
  };

  page.on("console", handleConsole);
  page.on("pageerror", handlePageError);
  page.on("response", handleResponse);

  const assertNoUnexpectedErrors = () => {
    const failures: string[] = [];
    if (captured.pageErrors.length > 0) {
      failures.push(`Unhandled pageerror(s):\n  - ${captured.pageErrors.join("\n  - ")}`);
    }
    if (captured.consoleErrors.length > 0) {
      failures.push(`Unhandled console.error(s):\n  - ${captured.consoleErrors.join("\n  - ")}`);
    }
    if (captured.serverErrors.length > 0) {
      failures.push(`Unexpected HTTP 5xx response(s):\n  - ${captured.serverErrors.join("\n  - ")}`);
    }
    if (failures.length > 0) {
      throw new Error(failures.join("\n\n"));
    }
  };

  const detach = () => {
    page.off("console", handleConsole);
    page.off("pageerror", handlePageError);
    page.off("response", handleResponse);
  };

  return { captured, assertNoUnexpectedErrors, detach };
}
