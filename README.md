# task-runner

A task runner with a daemon, allow user to add tasks, tasks are extensible, with a web dashboard, use CLI and dashboard to manage tasks.

Before configuring or extending task-runner, read [GLOSSARY.md](GLOSSARY.md) for the project vocabulary and [docs/DESIGN.md](docs/DESIGN.md) for the architecture and implementation model.

## Requirements

- Bun v1.4.2+

```sh
bun install
```

## Usage

One entry point, start the daemon first, then use the command to manage the queues and daemon.

Before adding task instances, check the daemon startup log for `Data directory` and `Task folder`. The bundled task directories under `./tasks/` are samples; users are expected to implement their own tasks in a separate task folder or as task packages. The data directory may come from `TQ_DATA_DIR` or `--data-dir`; copy or symlink your task directories into the logged `Task folder` (the folder named `tasks` inside the data directory). For example:

```sh
# Copy a task directory
cp -r tasks/my-task /path/to/data-directory/tasks/

# Or symlink it
ln -s "$PWD/tasks/my-task" /path/to/data-directory/tasks/my-task

# Or symlink the whole task folder
ln -s "$PWD/tasks" /path/to/data-directory/

tq reload
```

| Command                               | Behavior                                                            |
| ------------------------------------- | ------------------------------------------------------------------- |
| `tq daemon`                           | Start the HTTP server, dashboard, and runner loop; queues autostart |
| `tq add [--id <id>] <task> [context]` | Validate context, enqueue, print id/time/task/context               |
| `tq start <queue>`                    | Begin draining pending instances                                    |
| `tq stop <queue>`                     | Finish running instances, start nothing new                         |
| `tq abort <queue>`                    | Cancel running instances back to PENDING, leave the queue stopped   |
| `tq retry <instance-id>`              | Requeue a FAILED instance as its next attempt (alias: `requeue`)    |
| `tq clear [--all] <queue>`            | Delete SUCCESS instances (or all finished instances) and their logs |
| `tq status`                           | Print queue state, concurrency, running, and pending counts         |
| `tq logs <instance-id>`               | Print the merged stdout/stderr log                                  |
| `tq install <package>`                | Install a task package and record it in the lockfile                |
| `tq reload`                           | Re-read task definitions and apply changes                          |

## Examples

```sh
tq add task ...

```

## Configurations

table of exports

## Docs

- `docs/SPECS.md`: what task runner is specified to do
- `docs/DESIGN.md`: how the daemon, database and each sub command works — protocol mechanics, design choices, internals, limitations, references
- `docs/adr/`: Architecture Decision Record (ADR)
- `GLOSSARY.md`: the project's vocabulary
- `.scratch/<feature>/issues/`: implementation task to be completed
