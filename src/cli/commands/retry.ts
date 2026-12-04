/**
 * `tq retry <instance-id>` command (alias: `tq requeue`).
 *
 * Requeues one FAILED instance as its next attempt. Calls the shared core
 * in-process, so it works with the daemon stopped and the daemon picks the
 * instance up on its next poll when it is running.
 */

import { CoreError } from "../../core/service.ts";
import { openCliCore } from "../core.ts";

export async function commandRetry(
  dataDir: string,
  args: string[],
  _flags: Record<string, string | true>,
): Promise<number> {
  const rawId = args[0];
  if (!rawId) {
    console.error("Usage: tq retry <instance-id>");
    return 2;
  }

  const instanceId = Number(rawId);
  if (!Number.isInteger(instanceId) || instanceId <= 0) {
    console.error("Error: invalid instance id");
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
    const result = cli.core.retryInstance(instanceId);
    console.log(
      `Instance ${instanceId} requeued for retry (attempt ${result.attempt})`,
    );
    console.log(`Queue ${result.queueId} is ${result.queueState}`);
    if (result.queueState === "STOPPED") {
      console.log(`Start it with: tq start ${result.queueId}`);
    }
    return 0;
  } catch (err: any) {
    if (
      err instanceof CoreError &&
      ["INSTANCE_NOT_FOUND", "INVALID_TRANSITION", "TASK_NOT_FOUND"].includes(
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
