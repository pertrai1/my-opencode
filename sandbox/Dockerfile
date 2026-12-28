# Docker's OpenCode image plus the tools that the local MCP servers in
# opencode.jsonc need. Build it with `opencode-sbx --build-template`.
#
# Direct downloads are pinned so a rebuild cannot pick up unreviewed releases.
# SonarQube is left out because it needs project settings, host DNS and a token.

FROM docker.io/library/node:24.24.0-trixie-slim@sha256:fc3d17e5f2086c620cceb5410af6a7b1e44e6e3079865fbd991101784c896fe6 AS node

# docker/sandbox-templates:opencode is OpenCode v1, which rejects this v2 config
FROM docker.io/sbx/opencode:2.6.7@sha256:30590eac001e36c25cf3a7823376953132fd659421a87553a43fd989a3c66f0f

USER root

RUN apt-get update && apt-get install -y --no-install-recommends \
      chromium \
      chromium-sandbox \
      fonts-liberation \
      pipx \
    && rm -rf /var/lib/apt/lists/*

COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/npm
RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
    && ln -s ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx

# Root installs would land under /root, where the agent cannot use them
USER agent

RUN pipx install code-review-graph==2.4.0.1

# `npx` uses these installs instead of downloading the packages in every new
# sandbox, so versions must match opencode.jsonc. The first `cs-mcp` run
# downloads the CodeScene binary.
RUN npm install --global --no-audit --no-fund \
      @codescene/codehealth-mcp@1.5.12 \
      chrome-devtools-mcp@1.12.0 \
      eslint-plugin-llm-core-mcp@0.33.0 \
    && npm cache clean --force \
    && cs-mcp --version

# Used by plugins/rtk.ts
RUN set -eu; \
    case "$(dpkg --print-architecture)" in \
      amd64) asset=rtk-x86_64-unknown-linux-musl; \
             sha256=9454ad1b9489daa57ab0a9f4ebe2faaf4dc82b8a0f26c9e5135151abd7c9378d ;; \
      arm64) asset=rtk-aarch64-unknown-linux-gnu; \
             sha256=a5c00c3ab0129884bcb757d348afc1a650efa0f4f0769da97c341f28f89719ed ;; \
      *) echo "Unsupported architecture" >&2; exit 1 ;; \
    esac; \
    curl -fsSL -o /tmp/rtk.tar.gz \
      "https://github.com/rtk-ai/rtk/releases/download/v1.1.0/${asset}.tar.gz"; \
    echo "${sha256}  /tmp/rtk.tar.gz" | sha256sum --check -; \
    tar -xzf /tmp/rtk.tar.gz -C /home/agent/.local/bin rtk; \
    rm /tmp/rtk.tar.gz

RUN opencode --version && node --version && npx --version \
    && chromium --version && code-review-graph --version && rtk --version \
    && rtk hook opencode --help
