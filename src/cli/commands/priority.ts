/**
 * `tq priority <instance-id> <priority>` command.
 *
 * Reprioritizes PENDING work through the shared core. The CLI updates SQLite
 * in-process, so no daemon is required.
 */

import { CoreError } from "../../core/service.ts";
import { openCliCore } from "../core.ts";

const INTEGER_PATTERN = /^[+-]?\d+$/;

export async function commandPriority(
  dataDir: string,
  args: string[],
  _flags: Record<string, string | true>,
): Promise<number> {
  if (args.length !== 2) {
    console.error("Usage: tq priority <instance-id> <priority>");
    return 2;
  }

  const [rawId, rawPriority] = args;
  if (!/^\d+$/.test(rawId!) || !Number.isSafeInteger(Number(rawId))) {
    console.error("Error: invalid instance id");
    return 2;
  }

  if (!INTEGER_PATTERN.test(rawPriority!)) {
    console.error("Error: priority must be an integer between -100 and 100");
    return 2;
  }

  const instanceId = Number(rawId);
  const priority = Number(rawPriority);
  if (instanceId <= 0) {
    console.error("Error: invalid instance id");
    return 2;
  }
  if (!Number.isSafeInteger(priority) || priority < -100 || priority > 100) {
    console.error("Error: priority must be an integer between -100 and 100");
    return 2;
  }

  let cli;
  try {
    cli = openCliCore(dataDir);
  } catch (err: any) {
    console.error(`Error opening database: ${err.message}`);
    return 1;
  }

  try {
    const result = cli.core.setPriority(instanceId, priority);
    console.log(
      `Instance ${result.instanceId} priority set to ${result.priority}`,
    );
    return 0;
  } catch (err: any) {
    if (
      err instanceof CoreError &&
      ["INSTANCE_NOT_FOUND", "INVALID_REQUEST", "INVALID_TRANSITION"].includes(
        err.code,
      )
    ) {
      console.error(err.message);
      return 2;
    }
    console.error(err.message);
    return 1;
  } finally {
    cli.close();
  }
}
