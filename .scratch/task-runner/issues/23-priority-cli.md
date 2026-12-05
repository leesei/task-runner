# 23: Priority CLI command

**What to build:** Add `tq priority <instance-id> <priority>` so an operator can reprioritize PENDING work without using the daemon HTTP API.

**Blocked by:** 22

**Status:** done

- [x] `tq priority <instance-id> <priority>` delegates the update to shared core behavior.
- [x] The command works while the daemon is stopped because reprioritization updates persisted instance state locally.
- [x] Signed integer priorities in -100 through 100 are accepted, including negative values.
- [x] Missing values, non-integer values, and values outside -100 through 100 use CLI usage/validation errors and exit code 2.
- [x] Unknown instance ids are reported clearly with exit code 2.
- [x] RUNNING, SUCCESS, and FAILED instances are reported as invalid transitions.
- [x] Success output includes the instance id and resulting priority.
- [x] Repeating the current priority succeeds.
- [x] CLI tests verify argument parsing, core delegation, output, and exit codes without bypassing core validation.
