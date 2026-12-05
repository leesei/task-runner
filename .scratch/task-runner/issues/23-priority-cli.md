# 23: Priority CLI command

**What to build:** Add `tq priority <instance-id> <priority>` so an operator can reprioritize PENDING work without using the daemon HTTP API.

**Blocked by:** 22

**Status:** ready-for-agent

- [ ] `tq priority <instance-id> <priority>` delegates the update to shared core behavior.
- [ ] The command works while the daemon is stopped because reprioritization updates persisted instance state locally.
- [ ] Signed integer priorities in -100 through 100 are accepted, including negative values.
- [ ] Missing values, non-integer values, and values outside -100 through 100 use CLI usage/validation errors and exit code 2.
- [ ] Unknown instance ids are reported clearly with exit code 2.
- [ ] RUNNING, SUCCESS, and FAILED instances are reported as invalid transitions.
- [ ] Success output includes the instance id and resulting priority.
- [ ] Repeating the current priority succeeds.
- [ ] CLI tests verify argument parsing, core delegation, output, and exit codes without bypassing core validation.
