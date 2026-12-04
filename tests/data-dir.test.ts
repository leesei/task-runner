import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { resolveCliDataDir } from "../src/cli/data-dir.ts";

/** The user-level default, independent of any project. */
const DEFAULT_DATA_DIR = join(homedir(), ".config", ".task-runner");

function makeTempDir(prefix: string): string {
  return mkdtempSync(join(tmpdir(), prefix));
}

describe("CLI data directory resolution", () => {
  let root: string;
  const originalDataDir = process.env.TQ_DATA_DIR;

  beforeEach(() => {
    root = makeTempDir("tq-data-dir-");
    delete process.env.TQ_DATA_DIR;
  });

  afterEach(() => {
    if (originalDataDir === undefined) {
      delete process.env.TQ_DATA_DIR;
    } else {
      process.env.TQ_DATA_DIR = originalDataDir;
    }
    try {
      rmSync(root, { recursive: true, force: true });
    } catch {}
  });

  test("explicit --data-dir wins and resolves against the cwd", () => {
    const cwd = join(root, "cwd");
    mkdirSync(cwd, { recursive: true });

    const resolved = resolveCliDataDir(
      { "data-dir": "custom" },
      undefined,
      cwd,
    );
    expect(resolved.dataDir).toBe(join(cwd, "custom"));
    expect(resolved.projectRoot).toBe(cwd);
  });

  test("TQ_DATA_DIR wins over project detection", () => {
    const project = join(root, "proj");
    mkdirSync(project, { recursive: true });
    writeFileSync(
      join(project, "package.json"),
      JSON.stringify({ name: "proj" }),
    );
    process.env.TQ_DATA_DIR = join(root, "env-dir");

    const resolved = resolveCliDataDir({}, undefined, project);
    expect(resolved.dataDir).toBe(join(root, "env-dir"));
    expect(resolved.projectRoot).toBe(project);
  });

  test("detects a project from package.json in the cwd", () => {
    const project = join(root, "proj");
    mkdirSync(project, { recursive: true });
    writeFileSync(
      join(project, "package.json"),
      JSON.stringify({ name: "proj" }),
    );

    const resolved = resolveCliDataDir({}, undefined, project);
    expect(resolved.dataDir).toBe(join(project, ".task-runner"));
    expect(resolved.projectRoot).toBe(project);
  });

  test("falls back to the user-level default when cwd has no package.json", () => {
    const plain = join(root, "plain");
    mkdirSync(plain, { recursive: true });

    const resolved = resolveCliDataDir({}, undefined, plain);
    expect(resolved.dataDir).toBe(DEFAULT_DATA_DIR);
    expect(resolved.projectRoot).toBe(plain);
  });

  test("treats a cwd with only tasks/ but no package.json as non-project", () => {
    const notProject = join(root, "not-proj");
    mkdirSync(join(notProject, "tasks", "demo"), { recursive: true });
    writeFileSync(
      join(notProject, "tasks", "demo", "settings.json"),
      JSON.stringify({ id: "demo", name: "Demo" }),
    );

    const resolved = resolveCliDataDir({}, undefined, notProject);
    expect(resolved.dataDir).toBe(DEFAULT_DATA_DIR);
    expect(resolved.projectRoot).toBe(notProject);
  });
});
