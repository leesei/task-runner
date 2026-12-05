# 25: Priority dashboard controls

**What to build:** Make priority visible and manageable in the web dashboard, while keeping RUNNING, SUCCESS, and FAILED instances read-only.

**Blocked by:** 22, 24

**Status:** ready-for-agent

- [ ] Instance rows display the numeric priority for PENDING, RUNNING, SUCCESS, and FAILED instances.
- [ ] PENDING rows are sorted by priority ascending, then instance id ascending.
- [ ] PENDING rows provide a custom numeric priority editor constrained to -100 through 100.
- [ ] Editing a PENDING row calls the dedicated HTTP priority endpoint and displays the server-confirmed value.
- [ ] RUNNING, SUCCESS, and FAILED rows show priority without edit controls.
- [ ] Dashboard state remains consistent after priority updates and live instance events.
- [ ] Invalid, out-of-range, or failed priority updates show a clear dashboard error and do not create a fake local ordering state.
- [ ] Dashboard tests verify PENDING-only controls, sorting, priority display, update requests, and failure handling.
