# Glossary

Terms used across the task runner. See `docs/SPECS.md` for the full specification.

## Task

A self-describing definition discovered from a search path: a folder with an entrypoint, `README.md`, `settings.json`, and an optional input schema. Identified as `namespace:id`.

## Task instance

One enqueued execution of a task. Carries normalized input, an optional caller-supplied `user_id`, numeric priority, attempt number, state (`PENDING`, `RUNNING`, `SUCCESS`, `FAILED`), timings, exit code, failure reason, and log path. Referred to by its numeric id, which is database-assigned, or by a unique `user_id` when one was supplied at enqueue, either explicitly or as a string `input.id` in the context. The attempt number is also the completion fence: a finish applies only to the running attempt it was claimed from.

## Context

The JSON value accepted by `tq add` and the HTTP enqueue, validated against the task's input schema, and stored on the task instance as its input. Defaults and, for the CLI, absolute paths are part of the stored context.

_Avoid_: payload, parameters, arguments

## Working directory

The absolute directory a task instance was enqueued from, stored on the instance and passed to the task as `ctx.cwd`. Distinct from the project root, which is where task discovery happens, and from the daemon's process directory, which the runner never changes. Instances created before the field existed fall back to the daemon's project root.

## Queue

The single lane for a task definition. The queue id equals the task id. State is `IDLE`, `PROCESSING`, or `STOPPED`; concurrency caps how many instances may be `RUNNING`. PENDING instances are claimed in priority-aware FIFO order: lower priority values first, then instance id.

## Priority

A signed integer attached to a task instance that controls when PENDING work is claimed. Lower values run first; equal values retain FIFO tie-breaking by instance id. Normal/default priority is 10, and the public range is -100 through 100.

_Avoid_: rank, position, sort index

## Task lifecycle

The rules that move task instances and their queues between states: enqueue, claim, finish, abort, retry, drain, start, stop, and boot recovery. One module owns these transitions and their invariants; adapters do not write state.

## Queue lifecycle

The queue-state half of the task lifecycle: `IDLE` ⇄ `PROCESSING`, `IDLE`/`PROCESSING` → `STOPPED`, `STOPPED` → `PROCESSING` or `IDLE`, and automatic drain when the last running instance finishes.

## Retry

Requeueing a `FAILED` task instance as its next attempt. The same row returns to `PENDING` with `attempt + 1`, keeping its id, input, working directory, and log; the next run appends to that log. A retry is not a new instance.

## Intent operation

A command that names the desired queue state rather than a specific edge: `start` targets `PROCESSING` when there is work and `IDLE` when there is none; `stop` targets `STOPPED`. Repeating an intent in its target state is a no-op, not an error.

## Claim

A runnable task instance handed from the lifecycle to the runner: instance id, attempt, task id, entrypoint, timeout, parsed input, and log path. A claim means the instance has already moved to `RUNNING` inside the lifecycle transaction.

## Claim token

The pair `{ instanceId, attempt }` used to fence a completion. `finishRun` applies only when the token matches a `RUNNING` instance at that attempt; a stale token is a no-op. The runner also keys its `AbortController`s by this pair.

## Event sink

The injected interface the lifecycle uses to publish queue and instance state changes after a transaction commits. The daemon supplies an event bus; tests supply a recorder. The lifecycle never imports an adapter.

## Event bus

The daemon-owned implementation behind an event sink that fans events out to subscribers such as the HTTP SSE adapter.

## Target resolution

The exact coded output dimensions requested for a media task. A height-only request derives a 16:9 width; explicit width and height identify exact dimensions. A width without a height is invalid.
