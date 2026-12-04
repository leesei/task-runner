/**
 * Project and data-directory resolution for the CLI.
 *
 * A directory is a project when it contains a `package.json` at its root —
 * that's what marks a dev checkout. The CLI is normally run from inside that
 * folder, so the current working directory is the project root.
 *
 * Resolution order:
 * 1. `--data-dir` flag
 * 2. `TQ_DATA_DIR` environment variable
 * 3. `<cwd>/.task-runner` when the cwd contains a `package.json` (dev mode)
 * 4. `~/.config/.task-runner` otherwise, shared by every invocation
 */

import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { DEFAULT_DATA_DIR_NAME, defaultDataDir } from "../defaults.ts";

export interface ResolvedCliDataDir {
  dataDir: string;
  projectRoot: string;
}

export function resolveCliDataDir(
  flags: Record<string, string | true>,
  _argvPath: string | undefined = process.argv[1],
  cwd: string = process.cwd(),
): ResolvedCliDataDir {
  cwd = resolve(cwd);

  // An explicit data directory is the caller's choice; only its relative
  // basis (the cwd) is defined here.
  const flag = flags["data-dir"];
  if (flag !== undefined && flag !== true) {
    return { dataDir: resolve(cwd, String(flag)), projectRoot: cwd };
  }

  const env = process.env.TQ_DATA_DIR;
  if (env !== undefined && env !== "") {
    return { dataDir: resolve(cwd, env), projectRoot: cwd };
  }

  const project = existsSync(join(cwd, "package.json")) ? cwd : null;
  const projectRoot = project ?? cwd;

  return {
    dataDir: project ? join(project, DEFAULT_DATA_DIR_NAME) : defaultDataDir(),
    projectRoot,
  };
}
