# Priority-aware FIFO for PENDING instances

Task instances use a durable integer priority from -100 through 100, defaulting to 10. PENDING work is claimed in ascending priority order and then ascending instance id, while RUNNING, SUCCESS, and FAILED instances cannot be reprioritized. This keeps existing instances FIFO by default, avoids separate rank renumbering, preserves priority across abort/recovery/retry, and gives the lifecycle one small exact-update interface.
