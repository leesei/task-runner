# 24: Priority HTTP API

**What to build:** Expose instance priority through HTTP enqueue and a dedicated PENDING reprioritization endpoint, with existing structured error and adapter conventions.

**Blocked by:** 22

**Status:** done

- [x] `POST /api/instances` accepts an optional integer `priority` in -100 through 100.
- [x] HTTP enqueue with omitted priority creates an instance at priority 10.
- [x] Out-of-range, missing, non-integer, or malformed priority input returns structured 400 `INVALID_REQUEST`.
- [x] `PUT /api/instances/:id/priority` accepts `{ "priority": integer }`.
- [x] Successful priority updates return the instance id, state, and priority.
- [x] Unknown instance ids return 404 `INSTANCE_NOT_FOUND`.
- [x] RUNNING, SUCCESS, and FAILED instances return 409 `INVALID_TRANSITION`.
- [x] Repeating the current priority succeeds.
- [x] Instance detail and queue instance listings include priority.
- [x] PENDING queue instance listings are ordered by priority ascending, then instance id ascending.
- [x] The HTTP adapter performs transport parsing only and delegates priority and PENDING rules to core.
- [x] HTTP tests verify status codes, structured JSON errors, enqueue defaults, reprioritization, and returned instance priority.
