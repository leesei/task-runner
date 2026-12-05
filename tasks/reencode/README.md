# reencode

Reencodes a video to HEVC with VAAPI hardware encoding. The encoder is always
`hevc_vaapi` with `-profile:v main`; there is no software fallback.

The ffmpeg invocation is:

```sh
ffmpeg \
  -vaapi_device <device> \
  -i <input> \
  -vf "fps=<fps>[,scale=<width>:<height>,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv],format=nv12,hwupload" \
  -c:v hevc_vaapi -profile:v main -b:v <vbitrate>k \
  -c:a <acodec> -b:a <abitrate>k \
  -max_muxing_queue_size 1024 <output>
```

## Usage

`vbitrate` is an integer (kbps), so the CLI assignment form needs `:=`:

```sh
tq add default:reencode input=in.mp4 output=out.mp4 vbitrate:=850
tq add default:reencode input=in.mp4 output=out.mp4 vbitrate:=850 fps:=24
tq add default:reencode input=in.mp4 output=out.mp4 vbitrate:=850 height:=720
tq add default:reencode input=in.mp4 output=out.mp4 vbitrate:=850 width:=1920 height:=816
tq add default:reencode input=in.mp4 output=out.mp4 vbitrate:=850 acodec=copy
tq add default:reencode input=in.mp4 output=out.mp4 vbitrate:=850 overwrite:=true
tq add default:reencode '{"input":"in.mp4","output":"out.mp4","vbitrate":850,"height":720,"acodec":"aac","abitrate":96}'
```

`height:=720` scales to 720p. The width is computed from the height assuming
16:9 (`round(height * 16 / 9)` rounded to an even number), so 720 gives
1280x720 and 1080 gives 1920x1080. The width is explicit rather than `-2`
because ffmpeg's auto-width shorthand errors on mixed-resolution inputs. It
can upscale a smaller source, so only pass it when the output should be 720p.
Omit it to keep the source size.

Pass `width:=<pixels>` together with `height:=<pixels>` to request exact
output dimensions. Width and height must be positive even integers. Width
without height is invalid.

The output name is treated as disposable: a typical workflow encodes to a
temporary name and renames it after inspecting the result.

## Input

| Field     | Type    | Required | Default               | Description                                                                                       |
| --------- | ------- | -------- | --------------------- | ------------------------------------------------------------------------------------------------- |
| input     | string  | yes      | —                     | Source video file                                                                                 |
| output    | string  | yes      | —                     | Destination video file; must have an extension                                                    |
| vbitrate  | integer | yes      | —                     | Video bitrate in kbps                                                                             |
| fps       | number  | no       | 24                    | Output frame rate                                                                                 |
| width     | integer | no       | —                     | Target output width in pixels; requires `height`; must be even                                    |
| height    | integer | no       | —                     | Target output height in pixels (e.g. 720 for 720p); width is computed assuming 16:9; must be even |
| acodec    | string  | no       | `aac`                 | `aac` or `copy` (copy keeps the source audio stream)                                              |
| abitrate  | integer | no       | 96                    | Audio bitrate in kbps; ignored when `acodec` is `copy`                                            |
| device    | string  | no       | `/dev/dri/renderD128` | VAAPI render device                                                                               |
| overwrite | boolean | no       | `false`               | Replace an existing output file                                                                   |

Relative paths resolve against the instance working directory (`ctx.cwd`) and,
for the CLI, are stored as absolute paths by `tq add`.

## Output behavior

- Before encoding, the input is probed with ffprobe. The probe must succeed
  and report the first video stream's codec and coded dimensions. Probe
  failures are task failures, not fallbacks to encoding.
- ffprobe identifies an exact copy opportunity: if the first stream is HEVC,
  and no dimensions are requested or the coded dimensions exactly match the
  target, the task copies the input to the output and returns success. FPS
  differences do not prevent copying. Mismatched dimensions or a non-HEVC
  source are encoded.
- ffmpeg writes to a sibling part file (`<stem>.part<ext>`), which is renamed
  to `output` only after a successful exit. A failed, aborted, or timed-out
  attempt deletes the part file, so a retry is never blocked by partial data.
- A stale part file from a previous crash is removed before encoding starts.
- An existing `output` is an error unless `overwrite` is `true`; ffmpeg itself
  is told to overwrite the part file with `-y`.
- The output parent directory must already exist. Missing directories are an
  error, not created implicitly.
- `output` must differ from `input` and must have a file extension.
- Aborting sends `SIGTERM` to ffmpeg, then `SIGKILL` after five seconds.

## Settings

- Concurrency: 1 (a single render device, one encode at a time)
- Category: media
- Timeout: 30 minutes (`timeoutMs: 1800000`)

## Requirements

- `ffmpeg` on `PATH`, built with the `hevc_vaapi` encoder.
- Read/write access to the VAAPI render device (usually membership in the
  `render` group). A missing binary or inaccessible device fails with a clear
  message instead of falling back to software encoding.

## Logging

The task logs the exact argv, forwards ffmpeg's stderr, and emits a compact
progress line every 10 seconds plus the final block (`frame`, `fps`, `speed`,
`out_time`, `bitrate`, `total_size`). ffmpeg's default `\r` stats are disabled
with `-nostats` because they are unusable as log lines.

## Entrypoint

`index.ts` exports `runWith(ctx)` and `default` (the runner's
`ExecutionContext` contract). The encoding helpers live in
`tasks/lib/ffmpeg.ts`; the pure `buildFfmpegArgs` function is covered by unit
tests.
