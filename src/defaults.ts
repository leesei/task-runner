/**
 * Conventional directory names used as defaults.
 *
 * The literal `.task-runner` name belongs here only; callers receive resolved
 * paths and must not hardcode the name themselves.
 */

import { homedir } from "node:os";
import { join } from "node:path";

/** Default data directory name, relative to a project root or the user's config home. */
export const DEFAULT_DATA_DIR_NAME = ".task-runner";

/** Config home directory name under the user's home. */
export const DEFAULT_CONFIG_HOME_NAME = ".config";

/**
 * The user-level default data directory, used when no project is discovered:
 * `<home>/.config/.task-runner`.
 */
export function defaultDataDir(home: string = homedir()): string {
  return join(home, DEFAULT_CONFIG_HOME_NAME, DEFAULT_DATA_DIR_NAME);
}
