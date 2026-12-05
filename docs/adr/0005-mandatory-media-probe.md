# Mandatory media probing for reencode

The reencode task requires a successful `ffprobe` result for codec and coded
dimensions before it chooses a copy or encode. This is preferred over
probe-failure fallback because exact resolution matching must be deterministic
and an unavailable probe must not silently turn a requested resize or copy
optimization into an unintended encode.
