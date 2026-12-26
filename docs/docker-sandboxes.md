# Run OpenCode in Docker Sandboxes

`scripts/opencode-sbx.mjs` runs OpenCode in a [Docker Sandboxes](https://docs.docker.com/sandboxes/) (`sbx`) microVM and copies the non-secret parts of this repository into it.

## Install

You need `sbx` [0.43.0 or later](https://github.com/docker/sbx-releases/releases/tag/v0.43.0) (the release that introduced the `--skills` modes used by the launcher), `git`, `tar`, and Node.js. To build the custom template, you also need Docker or Podman. The launcher uses Docker if you can reach its daemon, and Podman otherwise. Rootless Podman works without joining the `docker` group, which effectively grants root access.

1. Install `sbx`:

   - **macOS** (Apple silicon, Sonoma 14 or later): run `brew trust docker/tap && brew install docker/tap/sbx`.
   - **Omarchy (Arch Linux)**: run `yay -S docker-sbx-bin`. This community AUR package installs Docker's release files; Docker itself supports only Ubuntu 24.04 or later on Linux. Your user must be able to read and write `/dev/kvm`. If `test -r /dev/kvm -a -w /dev/kvm` fails, turn on virtualization in the BIOS or run `sudo usermod -aG kvm "$USER"`, then sign out and back in.
   - **Windows 11**: run `winget install -h Docker.sbx`. WSL 2 is not required. Keep the project on the same side of the WSL boundary as `sbx`: avoid `/mnt/c/...` with Linux `sbx`, and `\\wsl.localhost\...` with `sbx.exe`.

2. Run `sbx login`. On Linux without a desktop keyring, `sbx` stores credentials in a permission-protected file under `$XDG_CONFIG_HOME/com.docker.sandboxes`.

3. Link the launcher into a folder on your `PATH`. It finds this repository through the link.

   ```bash
   mkdir -p ~/.local/bin
   ln -sf /path/to/my-opencode/scripts/opencode-sbx.mjs ~/.local/bin/opencode-sbx
   ```

## Set up network access and secrets

Do this once, before the first launch. Do not put API keys in `opencode.jsonc` or copy `~/.secrets` into a sandbox. `sbx` keeps secrets on the host and adds them to outgoing requests.

```bash
# Block outbound traffic except common development services. With `allow-all`,
# nothing limits where a misbehaving agent can send your code.
sbx policy init balanced

# Default OpenAI models
sbx secret set openai

# Remote MCP servers in opencode.jsonc
sbx policy allow network mcp.mdn.mozilla.net:443,mcp.context7.com:443

# Optional: CodeScene. Replace the host if you self-host it.
sbx policy allow network api.codescene.io:443
printf '%s' "$CS_ACCESS_TOKEN" | sbx secret set-custom \
  --host api.codescene.io \
  --env CS_ACCESS_TOKEN \
  --value-stdin
```

## Launch from a project

```bash
cd ~/my-project

# Stock image. It has no Node.js, Python, or browser, so local MCP servers cannot run.
opencode-sbx --disable-local-mcps

# Build the custom template and use it for a new sandbox
opencode-sbx --build-template

# Use the template you already built
opencode-sbx --template opencode-sbx-local:latest

# Limit resources. The default is every CPU and half of host memory.
opencode-sbx --cpus 4 --memory 8g

# Preview the copied files without creating a sandbox
opencode-sbx --dry-run
```

Later launches reuse the project's sandbox for the same label, mount mode, and skills mode, and copy the configuration again. `--build-template`, `--template`, `--cpus`, and `--memory` affect only new sandboxes. To apply them to an existing one, add `--recreate`, which removes the selected sandbox after `sbx` asks you to confirm.

By default the launcher copies this repository's skills into the sandbox. With `--share-skills`, it instead selects a separate sandbox with the read-only [shared skills store](https://docs.docker.com/sandboxes-cli/workflows/agent-skills/). It does not clear or copy repository skills or install their required links in that mode. Add the skills you need to the shared store before launching. Use the same flag when resuming that sandbox; changing the flag selects a different sandbox without deleting either one.

If you tried an earlier launcher that did not include skills mode in its sandbox name, the new launcher refuses to reuse that sandbox because its mode is unknown. [Recover its work](#get-the-agents-work-back) before explicitly removing it, or choose a new `--name LABEL` to preserve the old sandbox and start another.

## Get the agent's work back

By default, the agent works in a private clone inside the sandbox. The clone is made once, when the sandbox is created, from your checked-out branch. It does not include uncommitted changes or later commits from your host.

Fetch the agent's commits from another terminal while the sandbox is running. The launcher prints the exact name.

```bash
git fetch sandbox-<sandbox-name>
git log sandbox-<sandbox-name>/<branch>
git branch <new-branch> sandbox-<sandbox-name>/<branch>
```

The last command keeps the commits on a branch of your own. Do this before you remove the sandbox, including with `--recreate`: removal deletes the clone and its Git remote, and fetched branches can disappear with the remote.

To let the agent edit your real folder instead, pass `--direct`. You need it for linked worktrees and for projects that do not use Git. The agent can then change files that later run on your host, such as `.git/hooks`, `package.json` scripts, CI workflows, and editor tasks. Review them before you commit, build, or open the project. Hooks do not appear in `git diff`.

## Stop or remove a sandbox

A sandbox belongs to a project, not to an OpenCode session. Deleting a session in OpenCode does not remove the sandbox, its clone, or the project's other sessions. Removing the sandbox deletes all of them.

A sandbox stops by itself after you exit OpenCode, and keeps its files. When you have deleted a session and no longer need the project's sandbox:

1. [Get the agent's work back](#get-the-agents-work-back) while the sandbox is running. Ask the agent to commit first, because you cannot fetch uncommitted changes. With `--direct`, the changes are already in your folder.

2. Find the sandbox by its project folder, then remove it. `sbx` asks you to confirm. You cannot undo this.

   ```bash
   sbx ls
   sbx rm <sandbox-name>
   ```

To stop a sandbox without deleting anything, run `sbx stop <sandbox-name>`. The next `opencode-sbx` launch from the project starts it again.

To remove every stopped sandbox, preview the list first. It includes every project that you are not working in at the moment.

```bash
sbx prune --dry-run
sbx prune
```

The custom template stays available for new sandboxes. To delete it as well, remove it from `sbx` and from the tool that built it:

```bash
sbx template rm opencode-sbx-local:latest
podman image rm docker.io/library/opencode-sbx-local:latest   # or `docker image rm`
```

## Update the template

`sandbox/Dockerfile` pins its base images by digest, so rebuilding does not update OpenCode or its security fixes. To update OpenCode:

1. Change the tag and digest of `docker.io/sbx/opencode`.
2. Run `opencode-sbx --build-template --recreate`.

When you change an MCP package version in `opencode.jsonc`, change it in the Dockerfile too.

## Security model

- **Boundary:** the microVM isolates the agent. The permission rules in `opencode.jsonc` also apply, because the launcher clears the allow-everything override in Docker's OpenCode image. Treat them as guard rails: the agent has `sudo` in the sandbox and could change them.
- **Visible to the agent:** the whole project repository, including ignored files such as `.env` and any credentials in `.git/config`. This is true for clones too, because the original is mounted read-only. Keep secrets outside the project.
- **Copied into the sandbox:** Git-tracked files among the paths in `ALLOW_ITEMS` in `scripts/opencode-sbx.mjs`, including the canonical `/verify` guidance. The launcher skips untracked files, rejects symlinked parent directories and a symlinked `opencode.jsonc`, and preserves only relative symlinks to separately staged regular files. Keep credentials out of tracked files.
- **Not shared:** the rest of your host, including `~/.ssh`, `~/.secrets`, and `~/.config/opencode`. Shared skills are also off unless you pass `--share-skills`, which makes them read-only.
- **Refused projects:** your home directory, any folder that contains it, and anything under a hidden folder in it, such as `~/.config`. `--direct` also refuses this repository, because its plugins and scripts run on your host. To work on it in a sandbox, use a checkout in a regular folder.
- **Separate sandboxes:** each project path, label, mount mode, and skills mode gets its own sandbox.
- **Changed in the copy only:** the CodeScene token comes from `CS_ACCESS_TOKEN` instead of `~/.secrets/codescene-token`, and `chrome-devtools` uses the template's headless Chromium.
