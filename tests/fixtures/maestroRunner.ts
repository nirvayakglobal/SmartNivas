import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const REPO_ROOT = path.resolve(__dirname, "../..");

/**
 * Executes a Maestro YAML flow via `maestro test` with `-e KEY=VALUE` environment variables,
 * streaming stdout/stderr directly to the Playwright runner logs.
 */
export function runMaestroFlow(
  flowPath: string,
  envVars: Record<string, string> = {}
): void {
  const resolvedFlowPath = path.isAbsolute(flowPath)
    ? flowPath
    : path.resolve(REPO_ROOT, flowPath);

  if (!fs.existsSync(resolvedFlowPath)) {
    throw new Error(`Maestro flow file not found: ${resolvedFlowPath}`);
  }

  const maestroArgs: string[] = ["test"];
  for (const [envKey, envValue] of Object.entries(envVars)) {
    maestroArgs.push("-e", `${envKey}=${envValue}`);
  }
  maestroArgs.push(resolvedFlowPath);

  const maestroExecutable =
    process.platform === "win32" ? "maestro.bat" : "maestro";

  try {
    execFileSync(maestroExecutable, maestroArgs, {
      cwd: REPO_ROOT,
      stdio: "inherit",
      env: { ...process.env, ...envVars },
      shell: process.platform === "win32",
    });
  } catch (executionError) {
    const errorMessage =
      executionError instanceof Error
        ? executionError.message
        : String(executionError);
    throw new Error(
      `Maestro flow failed (${resolvedFlowPath}): ${errorMessage}`
    );
  }
}
