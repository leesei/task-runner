# 22: Priority-aware core scheduling

**What to build:** Make task-instance priority durable and make PENDING queue claims priority-aware FIFO. Operators can enqueue with optional priority, the lifecycle can set exact priority for PENDING instances, and abort, retry, and boot recovery preserve it.

**Blocked by:** 18

**Status:** done

- [x] New databases and existing databases store a non-nullable instance priority defaulting to 10.
- [x] Legacy PENDING, RUNNING, SUCCESS, and FAILED instances migrate to priority 10.
- [x] Enqueue accepts an optional signed integer priority in -100 through 100 and defaults omitted priority to 10.
- [x] Core rejects malformed, non-integer, and out-of-range priorities with `INVALID_REQUEST` and creates no instance.
- [x] Claiming PENDING work within each queue selects ascending priority, then ascending instance id.
- [x] With equal priority, instance ids preserve existing FIFO behavior.
- [x] The core exposes reprioritization for exactly one instance through the shared lifecycle/core seam.
- [x] Reprioritizing a PENDING instance succeeds and leaves queue state, attempt, timestamps, and log unchanged.
- [x] Repeating the current priority succeeds as an idempotent no-op.
- [x] Reprioritizing an unknown instance returns `INSTANCE_NOT_FOUND`.
- [x] Reprioritizing RUNNING, SUCCESS, or FAILED instances returns `INVALID_TRANSITION`.
- [x] Abort and boot recovery preserve priority when returning RUNNING instances to PENDING.
- [x] Retry/requeue preserves priority on the same instance row.
- [x] Priority changes publish an instance update after the state change commits.
- [x] Priority changes do not preempt RUNNING work or change queue concurrency.
- [x] Priority changes take effect on the next runner claim cycle.
- [x] Lifecycle/core tests prove priority ordering, tie-breaking, migration, PENDING-only updates, preservation across retry/abort/recovery, and concurrency.
