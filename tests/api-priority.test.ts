import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, rmSync, writeFileSync } from "fs";
import { join } from "path";
import { createApi } from "../src/api/index.ts";
import {
  bootstrapDataDir,
  closeDatabase,
  configureDatabase,
  openDatabase,
  resolveDataDir,
} from "../src/db/database.ts";
import { loadAllTasks } from "../src/tasks/discovery.ts";
import { createHarness, type TestHarness } from "./support/harness.ts";

function fixturePath(name: string): string {
  return join(".test-artifacts", `api-priority-${process.pid}-${name}`);
}

describe("HTTP instance priority", () => {
  let dataDir: string;
  let projectDir: string;
  let db: ReturnType<typeof openDatabase>;
  let harness: TestHarness;
  let api: (req: Request) => Promise<Response>;

  beforeEach(() => {
    dataDir = fixturePath(`data-${crypto.randomUUID()}`);
    projectDir = fixturePath(`project-${crypto.randomUUID()}`);
    mkdirSync(dataDir, { recursive: true });

    const dbConfig = resolveDataDir(dataDir);
    bootstrapDataDir(dbConfig);
    db = openDatabase(dbConfig.dbPath);
    configureDatabase(db);

    const taskDir = join(projectDir, "tasks", "work");
    mkdirSync(taskDir, { recursive: true });
    writeFileSync(
      join(taskDir, "settings.json"),
      JSON.stringify({
        namespace: "default",
        id: "work",
        name: "Work",
        concurrency: 1,
      }),
    );
    writeFileSync(
      join(taskDir, "index.ts"),
      "export default async function(ctx) { ctx.done(0); }",
    );
    writeFileSync(join(taskDir, "README.md"), "# work");

    loadAllTasks(db, projectDir, []);
    harness = createHarness(db, dataDir, projectDir);
    harness.lifecycle.syncQueues();
    api = createApi({
      core: harness.core,
      events: harness.events,
      dataDir,
      cwd: projectDir,
    });
  });

  afterEach(() => {
    closeDatabase(db);
    rmSync(dataDir, { recursive: true, force: true });
    rmSync(projectDir, { recursive: true, force: true });
  });

  function request(
    path: string,
    method = "GET",
    body?: unknown,
  ): Promise<Response> {
    return api(
      new Request(`http://localhost${path}`, {
        method,
        headers:
          body === undefined
            ? undefined
            : { "Content-Type": "application/json" },
        body:
          body === undefined
            ? undefined
            : typeof body === "string"
              ? body
              : JSON.stringify(body),
      }),
    );
  }

  test("enqueue defaults, accepts, and exposes priority", async () => {
    const explicitRes = await request("/api/instances", "POST", {
      task: "default:work",
      input: {},
      priority: -7,
    });
    expect(explicitRes.status).toBe(200);
    const explicit = (await explicitRes.json()) as {
      id: number;
      priority: number;
    };
    expect(explicit.priority).toBe(-7);

    const defaultRes = await request("/api/instances", "POST", {
      task: "default:work",
      input: {},
    });
    const fallback = (await defaultRes.json()) as {
      id: number;
      priority: number;
    };
    expect(fallback.priority).toBe(10);

    const detail = await request(`/api/instances/${explicit.id}`);
    expect(((await detail.json()) as { priority: number }).priority).toBe(-7);

    const list = await request("/api/queues/default%3Awork/instances");
    const instances = (await list.json()) as Array<{
      id: number;
      priority: number;
    }>;
    expect(instances.find(({ id }) => id === explicit.id)?.priority).toBe(-7);
    expect(instances.find(({ id }) => id === fallback.id)?.priority).toBe(10);
  });

  test("enqueue delegates malformed priority to core validation", async () => {
    for (const priority of [null, "5", 1.5, -101, 101]) {
      const before = harness.core.listInstances("default:work").length;
      const res = await request("/api/instances", "POST", {
        task: "default:work",
        input: {},
        priority,
      });
      expect(res.status).toBe(400);
      expect(((await res.json()) as { code: string }).code).toBe(
        "INVALID_REQUEST",
      );
      expect(harness.core.listInstances("default:work").length).toBe(before);
    }
  });

  test("reprioritizes PENDING instances and repeats idempotently", async () => {
    const { id } = harness.core.enqueue("default:work", {});
    harness.lifecycle.stop("default:work");

    for (const priority of [-100, 100, -100]) {
      const res = await request(`/api/instances/${id}/priority`, "PUT", {
        priority,
      });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({
        instanceId: id,
        state: "PENDING",
        priority,
      });
    }
  });

  test("reprioritization rejects malformed, missing, and invalid priority", async () => {
    const { id } = harness.core.enqueue("default:work", {});
    harness.lifecycle.stop("default:work");

    for (const body of [
      {},
      [],
      null,
      { priority: "5" },
      { priority: 1.5 },
      { priority: -101 },
      { priority: 101 },
    ]) {
      const res = await request(`/api/instances/${id}/priority`, "PUT", body);
      expect(res.status).toBe(400);
      expect(((await res.json()) as { code: string }).code).toBe(
        "INVALID_REQUEST",
      );
    }

    const malformed = await request(
      `/api/instances/${id}/priority`,
      "PUT",
      "{not json",
    );
    expect(malformed.status).toBe(400);
    expect(((await malformed.json()) as { code: string }).code).toBe(
      "INVALID_REQUEST",
    );
  });

  test("reprioritization maps unknown and non-PENDING instances", async () => {
    const missing = await request("/api/instances/999999/priority", "PUT", {
      priority: 0,
    });
    expect(missing.status).toBe(404);
    expect(((await missing.json()) as { code: string }).code).toBe(
      "INSTANCE_NOT_FOUND",
    );

    const expectRejected = async (id: number) => {
      const res = await request(`/api/instances/${id}/priority`, "PUT", {
        priority: 0,
      });
      expect(res.status).toBe(409);
      expect(((await res.json()) as { code: string }).code).toBe(
        "INVALID_TRANSITION",
      );
    };

    const successful = harness.core.enqueue("default:work", {});
    const [successClaim] = harness.lifecycle.claimQueue("default:work");
    expect(successClaim?.instanceId).toBe(successful.id);
    await expectRejected(successful.id);
    harness.lifecycle.finishRun(
      { instanceId: successful.id, attempt: successClaim!.attempt },
      { kind: "success" },
    );
    await expectRejected(successful.id);

    const failed = harness.core.enqueue("default:work", {});
    const [failureClaim] = harness.lifecycle.claimQueue("default:work");
    harness.lifecycle.finishRun(
      { instanceId: failed.id, attempt: failureClaim!.attempt },
      { kind: "failure", exitCode: 1, reason: "failed" },
    );
    await expectRejected(failed.id);
  });

  test("PENDING listing uses priority then instance id order", async () => {
    const first = harness.core.enqueue("default:work", {}, { priority: 20 });
    harness.lifecycle.stop("default:work");
    const second = harness.core.enqueue("default:work", {}, { priority: -5 });
    const third = harness.core.enqueue("default:work", {}, { priority: -5 });
    const fourth = harness.core.enqueue("default:work", {}, { priority: 10 });

    const res = await request(
      "/api/queues/default%3Awork/instances?state=PENDING",
    );
    expect(res.status).toBe(200);
    const instances = (await res.json()) as Array<{ id: number }>;
    expect(instances.map(({ id }) => id)).toEqual([
      second.id,
      third.id,
      fourth.id,
      first.id,
    ]);
  });
});
