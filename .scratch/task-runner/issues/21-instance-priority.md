# 21: PENDING instance priority

**What to build:** Add a durable numeric priority to task instances so operators can reprioritize pending work while preserving the existing FIFO behavior. Each queue claims PENDING instances by ascending priority, then ascending instance id. The default priority is 10, negatives run first, and equal priority remains FIFO. Enqueue, CLI, REST, retry/requeue, abort/recovery, status, and dashboard behavior must expose or preserve the priority consistently.

**Blocked by:** 18

**Status:** ready-for-agent

## Problem Statement

The task runner currently drains every task queue in one FIFO lane. A caller may need one already-enqueued task instance to run sooner than work with the same task id, but has no supported way to influence pending execution order. Rearranging by deleting and recreating work loses instance identity, logs, and attempt history, and can no longer express different urgency within the queue.

## Solution

Give each task instance a signed integer priority from -100 through 100. A lower number has higher priority; 10 is the normal/default priority. The runner continues to claim at most the queue's configured concurrency, but selection becomes:

1. PENDING only
2. lowest priority number
3. lowest instance id when priorities are equal

The dashboard, CLI, HTTP API, and enqueue operation expose the setting where appropriate. A priority change affects later claims on the next poll and can be made while the queue is stopped or processing. Running and terminal instances cannot be reprioritized.

## User Stories

1. As an operator, I want to assign a priority when enqueueing a task instance, so that urgent work can be submitted ahead of normal work.
2. As an operator, I want a newly enqueued instance to use priority 10 unless I specify another priority, so that normal behavior remains predictable.
3. As an operator, I want negative priorities, so that I can mark work as more urgent than normal.
4. As an operator, I want priorities in the range -100 through 100, so that I cannot accidentally create an unbounded or meaningless ordering.
5. As an operator, I want lower priority numbers to run before higher priority numbers, so that the ordering rule is easy to remember.
6. As an operator, I want priorities equal to 10 to remain FIFO, so that existing enqueue behavior is preserved by default.
7. As an operator, I want equal priorities to be broken by instance id, so that the winner is deterministic and independent of database implementation details.
8. As an operator, I want pending instances to be sorted by priority and then id in the dashboard, so that I can see the actual claim order.
9. As an operator, I want to set the exact priority of a PENDING instance, so that I can move it to an arbitrary position in the queue.
10. As an operator, I want no separate move-up/move-down operation, so that priority is the single ordering abstraction.
11. As an operator, I want to change priority from the CLI, so that I can reprioritize work without opening the dashboard.
12. As an operator, I want `tq priority <instance-id> <priority>` to set priority, so that the command name matches the concept.
13. As an API user, I want to enqueue a priority with the task and input, so that priority can be selected atomically at creation.
14. As an API user, I want enqueue without a priority to use 10, so that existing API callers remain compatible.
15. As an API user, I want `PUT /api/instances/:id/priority` with an integer priority in the body, so that priority updates have a dedicated transport contract.
16. As an API user, I want the priority update endpoint to reject unknown instance ids with a stable structured error, so that automation can distinguish missing work.
17. As an API user, I want the priority update endpoint to reject out-of-range values, so that invalid ordering cannot enter the database.
18. As an API user, I want the priority update endpoint to reject non-integer values, so that ordering remains deterministic.
19. As an API user, I want priority updates for RUNNING instances to return a validation error, so that the scheduler does not imply it can change already claimed work.
20. As an API user, I want priority updates for SUCCESS and FAILED instances to return a validation error, because terminal work has left the pending queue.
21. As an operator, I want priority updates to apply to the next available slot, so that I do not need to restart or stop the queue.
22. As an operator, I want the new priority to take effect on the runner's next poll/claim cycle, so that claim timing remains bounded and predictable.
23. As an operator, I want to reprioritize work while the queue is STOPPED, so that I can prepare the queue before starting it.
24. As an operator, I want reprioritizing to leave queue state unchanged, so that priority is independent of queue start/stop intent.
25. As an operator, I want reprioritizing to leave instance attempt and log state unchanged, so that an ordering action cannot alter execution history.
26. As an operator, I want priority changes to publish an instance state/event update, so that connected dashboard clients refresh automatically.
27. As an operator, I want to see priority for every instance in status and dashboard listings, so that ordering is observable rather than hidden.
28. As an operator, I want the dashboard to provide a custom numeric priority editor for PENDING instances, so that I can enter any value in the supported range.
29. As an operator, I want dashboard priority editing disabled for RUNNING, SUCCESS, and FAILED instances, so that invalid actions are not offered.
30. As an operator, I want the dashboard to sort PENDING instances by priority and id, so that the view matches future claims.
31. As an operator, I want an aborted RUNNING instance to return to PENDING with its previous priority, so that cancellation and retry do not silently demote urgent work.
32. As an operator, I want boot recovery of an interrupted RUNNING instance to preserve its priority, so that restart behavior is consistent with abort.
33. As an operator, I want retry/requeue to preserve the original instance priority, so that retrying urgent work stays urgent.
34. As an operator, I want each retry to remain the same instance row and its original instance id, so that tie-breaking and history remain stable.
35. As an operator, I want clearing or deleting an instance to remove its priority with the instance, so that stale priority rows cannot affect later scheduling.
36. As an operator, I want existing PENDING, RUNNING, SUCCESS, and FAILED rows to migrate to priority 10, so that upgrades preserve existing FIFO behavior.
37. As an operator, I want priority to survive daemon restarts and database reopen, so that ordering is durable rather than process-local.
38. As an operator, I want priority to survive task discovery reload, because reload must not rewrite instance scheduling data.
39. As an operator, I want changing priority for a PENDING instance to have no effect on queue concurrency, so that reprioritization cannot bypass the concurrency limit.
40. As an operator, I want changing priority for a PENDING instance to have no effect on queue state or start/stop intent, so that scheduling priority does not become a queue control mechanism.
41. As an API/CLI caller, I want a priority update that is a no-op for the current value to succeed consistently, so that automation may be retried safely.
42. As an API/CLI caller, I want malformed or missing priority values to return usage/validation errors, so that only typed integer updates reach the scheduler.
43. As a test author, I want priority selection and PENDING-only validation at the lifecycle/core seam, so that every adapter gets identical behavior.
44. As a test author, I want HTTP tests to verify transport validation and response shape, not scheduler internals, so that the HTTP and lifecycle seams remain focused.
45. As a test author, I want CLI tests to verify parsing and core delegation, not database writes, so that CLI behavior is consistent with offline operation.
46. As a test author, I want dashboard tests to verify PENDING-only controls and displayed ordering, not lifecycle implementation details.

## Implementation Decisions

### Scheduling model

- Task instances gain a durable numeric priority.
- Valid priority values are signed integers in the public range -100 through 100 inclusive.
- The default priority is 10.
- PENDING selection is ordered by priority ascending, then instance id ascending.
- Lower values win; negative values are legal.
- Equal priorities retain enqueue/FIFO semantics.
- Priority is queue-local in effect because instances claim within their task queue, but it is stored on the instance and not on the queue.
- There are no priority gaps or rank-renumbering operations. Setting a priority is a direct numeric update.

### Lifecycle ownership

- The lifecycle remains the sole owner of instance state and is the highest-priority test seam for this feature.
- The lifecycle exposes an operation to set the priority of one PENDING instance.
- The operation is atomic and publishes an instance update after commit.
- Unknown IDs and non-PENDING states are core validation failures, not transport-specific failures.
- Claim selection shares the existing atomic claim primitive and applies the priority ordering before the existing concurrency limit.
- A priority change does not increment the attempt, alter timestamps or logs, start a stopped queue, or change queue state.
- Abort and boot recovery preserve priority when moving RUNNING instances to PENDING.
- Retry/requeue preserves the priority of the original instance.
- Existing and migrated instance rows receive priority 10.
- The new priority column is additive and non-nullable. Existing database readers receive the default through migration.

### Enqueue contract

- Enqueue accepts an optional priority.
- An omitted priority becomes 10.
- Priority is validated before a PENDING instance is created.
- Enqueue never starts priority work ahead of the queue concurrency limit.
- Enqueue while a queue is STOPPED leaves the instance PENDING and does not start it.

### Core adapter contract

- The core is the transport-independent owner of priority validation and lifecycle delegation.
- CLI and HTTP adapters parse input, call the same core operation, and map only transport-specific output.
- HTTP and CLI behavior must not diverge about valid ranges, PENDING-only eligibility, stable errors, or retry/abort priority preservation.

### HTTP contract

- `PUT /api/instances/:id/priority` updates one instance.
- The request body is `{ "priority": number }`.
- The priority must be an integer in [-100, 100].
- Unknown instance ids return the existing structured not-found error style.
- Non-PENDING instances return a stable validation error.
- Malformed JSON, missing priority, non-integer priority, and out-of-range priority return stable 400-class structured errors.
- The response exposes the instance id, state, and new priority.
- The existing HTTP enqueue contract accepts an optional priority and returns it with instance details.
- HTTP tests remain thin transport tests over the shared core.

### CLI contract

- `tq priority <instance-id> <priority>` sets a PENDING instance priority.
- Priority parsing accepts signed decimal integer text, including negative values.
- Out-of-range, non-integer, unknown, and non-PENDING cases use existing CLI error conventions.
- CLI output includes the instance id and resulting priority.
- `tq add` does not gain a priority flag in this ticket. Enqueue without a priority uses 10; callers use `tq priority` after enqueue to reprioritize.

### Dashboard contract

- Instance listings include numeric priority for all states.
- PENDING rows are sorted by priority ascending, then instance id ascending.
- A custom numeric priority editor is available for PENDING rows.
- RUNNING, SUCCESS, and FAILED rows do not offer edit controls.
- The dashboard calls the dedicated priority endpoint and updates through its normal live state flow.
- If the live update or request fails, the UI leaves the row in a consistent server-derived state rather than maintaining a separate local queue order.

### Concurrency and update timing

- Priority never changes the configured concurrency cap.
- If a queue has an available claim slot, the next runner poll snapshot includes reprioritized PENDING work.
- Priority changes do not preempt RUNNING work.
- If multiple slots become available in the same poll, the claim operation fills them in sorted priority/id order.
- A changed priority is durable immediately, but no special wake-up or preemption is required; it takes effect on the next claim cycle.

### Retry and abort semantics

- Retrying a FAILED instance keeps the instance id and priority.
- Abort keeps the priority of each returned RUNNING instance.
- Boot recovery keeps the priority of interrupted RUNNING instances.
- Late completions from old attempts remain subject to the existing completion fence and cannot change priority or state.

## Testing Decisions

### Good tests

- Tests assert external behavior: claim order, PENDING-only eligibility, range validation, persistence, adapter output, and live dashboard state.
- Tests do not assert SQL text or internal helper structure.
- Existing FIFO tests remain green and demonstrate that priority 10 is backward-compatible.
- Equal-priority tests use instance id to prove stable FIFO tie-breaking.
- Concurrency tests prove reprioritization never starts more work than the queue cap.
- Recovery tests prove priority survives abort, retry, and daemon boot recovery.

### Module seams

- Lifecycle tests are the highest-value seam for claim ordering, PENDING-only updates, migration defaults, abort preservation, retry preservation, and atomic claim behavior.
- Core tests verify enqueue defaults, range validation, stable errors, and delegation.
- HTTP seam tests verify status codes, JSON parsing, structured errors, enqueue priority, and the dedicated priority endpoint.
- CLI seam tests verify `tq priority` parsing, priority range handling, and delegation to core.
- Dashboard tests verify PENDING-only controls, numeric display, and priority/id ordering.

### Prior art

- Reuse the existing lifecycle FIFO/concurrency tests.
- Reuse existing lifecycle abort/recovery/retry tests and completion-fence tests.
- Reuse existing HTTP validation and structured-error tests.
- Reuse existing CLI argument and exit-code tests.
- Reuse existing dashboard and SSE tests.
- Add focused migration tests for new/legacy databases if the migration path is testable through the existing database bootstrap seam.

## Out of Scope

- Drag-and-drop reordering that stores arbitrary gapless positions.
- Per-queue priority presets or named priority classes as persisted policy.
- Multiple priority levels beyond a numeric integer field.
- Decimal priorities.
- Priorities outside -100 through 100.
- Reprioritizing RUNNING, SUCCESS, or FAILED instances.
- Preemption or cancellation of a currently RUNNING instance.
- Scheduler-wide priorities across different task queues.
- Priority as a dependency, DAG ordering, or prerequisite system.
- Priority inheritance or parent/child tasks.
- Per-user priorities.
- Priority queues for control, reload, or abort requests.
- Immediate wake-up of the daemon before the normal poll interval.
- Arbitrary rank renumbering or compacting operations.

## Further Notes

- The settled module design is in `docs/DESIGN.md`; the hard-to-reverse decision is recorded in
  `docs/adr/0004-priority-aware-fifo.md`.
- The existing spec's FIFO rule means FIFO within equal priority, not a replacement of priority-aware FIFO.
- The dashboard can remain a view plus priority control; it does not own ordering rules.
- The implementation should prefer the existing lifecycle/core/adapter seams. There is no need for a new scheduling module unless the claim/priority logic is too dense behind a shallow lifecycle interface.
- The delete test for a separate scheduling module is: deleting it should not merely move priority-aware claim logic back into CLI, HTTP, or runner code.
- A dedicated priority endpoint is deliberately chosen over embedding reprioritization in generic instance update behavior, keeping the operation explicit and PENDING-only.
- This ticket changes the instance schema and the canonical queue-drain order; docs should later describe priority-aware FIFO rather than plain FIFO.
