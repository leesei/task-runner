# 24: Priority HTTP API

**What to build:** Expose instance priority through HTTP enqueue and a dedicated PENDING reprioritization endpoint, with existing structured error and adapter conventions.

**Blocked by:** 22

**Status:** ready-for-agent

- [ ] `POST /api/instances` accepts an optional integer `priority` in -100 through 100.
- [ ] HTTP enqueue with omitted priority creates an instance at priority 10.
- [ ] Out-of-range, missing, non-integer, or malformed priority input returns structured 400 `INVALID_REQUEST`.
- [ ] `PUT /api/instances/:id/priority` accepts `{ "priority": integer }`.
- [ ] Successful priority updates return the instance id, state, and priority.
- [ ] Unknown instance ids return 404 `INSTANCE_NOT_FOUND`.
- [ ] RUNNING, SUCCESS, and FAILED instances return 409 `INVALID_TRANSITION`.
- [ ] Repeating the current priority succeeds.
- [ ] Instance detail and queue instance listings include priority.
- [ ] PENDING queue instance listings are ordered by priority ascending, then instance id ascending.
- [ ] The HTTP adapter performs transport parsing only and delegates priority and PENDING rules to core.
- [ ] HTTP tests verify status codes, structured JSON errors, enqueue defaults, reprioritization, and returned instance priority.
