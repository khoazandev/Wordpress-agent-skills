# WordPress Agent Skills

[Tiếng Việt](README.vi.md)

[![CI](https://github.com/khoazandev/Wordpress-agent-skills/actions/workflows/ci.yml/badge.svg)](https://github.com/khoazandev/Wordpress-agent-skills/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js >= 20](https://img.shields.io/badge/Node.js-%3E%3D20-339933?logo=node.js&logoColor=white)](package.json)
[![Zero Runtime Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)](package.json)

**A zero-dependency multi-agent WordPress skill pack and atomic installer for Antigravity, Claude Code, and Codex** — standardizing agency Flatsome development, zero-hardcode PHP, and hardened one-click client handovers.

Built and maintained by **Lê Văn Khoa** ([@khoazandev](https://github.com/khoazandev)), Frontend / Full-Stack Developer.

<!-- TODO: demo link (e.g., terminal recording / asciinema / short walkthrough video) -->
<!-- TODO: screenshots (e.g., --dry-run installer plan table, handover acceptance summary, CI matrix) -->

---

## Quick Install

Preview the installation plan first (`--dry-run` makes zero writes), then install across Antigravity, Claude Code, and Codex with one command:

```bash
npx github:khoazandev/Wordpress-agent-skills --dry-run
npx github:khoazandev/Wordpress-agent-skills
```

---

## Key Features

- **5 Specialized Agency Skills**: Covers task routing (`wp-agency-router`), Flatsome CSS governance, UX Builder layout standards, zero-hardcode `functions.php`, and automated client packaging/handover — while deferring generic WordPress core tasks (blocks, REST, WP-CLI, performance) to the upstream `WordPress/agent-skills` `wordpress-router` without vendoring it.
- **Multi-Agent Distribution**: Ships native plugin descriptors (`plugin.json`, `.claude-plugin/`, `.codex-plugin/`) plus a cross-platform CLI installer targeting global or per-project directories for **Antigravity**, **Claude Code**, and **Codex**.
- **Atomic Installer with Backups & Rollback**: Stages skills into a sibling temp directory with an ownership marker (`.wordpress-agent-skills.json`), swaps atomically via `renameSync`, rolls back on failure, and backs up unmanaged conflicting directories before overwriting with `--force`.
- **Automated Handover Pipeline (`wordpress-packaging-handover`)**: Cleans dev/design artifacts against a live `active_plugins` whitelist, patches dynamic URL detection into `wp-config.php`, exports MySQL via `mysqldump` or PHP PDO fallback, performs UTF-8 byte-safe PHP serialized URL replacement, and builds a 5-layer hardened `setup.php` installer.
- **6-Rule Validator & Git Hooks (`V1`–`V6`)**: Validates strict frontmatter, internal path references, cross-manifest version parity, router coverage, UTF-8 encoding (no BOM / UTF-16), and PII/denylist leaks across both the working tree (`pre-commit`) and full Git history (`pre-push`, CI `--history`).
- **Native Test Suite & Multi-OS CI**: 14 automated test suites powered by `node --test` (zero external dependencies) verified across Ubuntu & Windows on Node.js 20, 22, and 24 plus PHP 8.2 syntax linting.

---

## Skill Inventory

| Skill | When to Use | Core Guardrails / Capabilities | Target Stack |
|---|---|---|---|
| **`wp-agency-router`** | Entry point for any agency/client WordPress task | Inspects `style.css` / `wp-config.php`, routes to the 4 local skills, orchestrates pre-handover sequence, and defers non-agency WP tasks to upstream `wordpress-router` | WordPress 6.0+, PHP 7.4+ |
| **`flatsome-css-architecture`** | Writing, refactoring, or debugging Flatsome child-theme CSS | In-place edits only (no duplicate selectors), colocated media queries, BEM naming, container auto-centering (`max-width: 1260px`), natural parent-child cascade, zero inline `style="..."` | WordPress 6.0+, Flatsome 3.x |
| **`flatsome-uxbuilder-design`** | Building or editing Flatsome pages and landing sections | Enforces native `[section]`/`[row]`/`[col]`/`[ux_text]` shortcodes, forbids fabricated shortcodes, keeps page layouts in `post_content` (UX Blocks only for shared components) so clients can visually edit | WordPress 6.0+, Flatsome 3.x UX Builder |
| **`wordpress-functions-zero-hardcode`** | Authoring or reviewing `functions.php`, shortcodes, CPTs, ACF, or business queries | Bans hardcoded prices/counts/branches, fake random booking states (`rand`/`crc32`), external image hotlinks, and `time()` cache-busting (enforces `filemtime`) | WordPress 6.0+, PHP 7.4+, ACF / WooCommerce |
| **`wordpress-packaging-handover`** | Packaging, migrating, backing up, or handing over a WordPress site | 5-stage Node.js CLI (`handover.mjs`): smart cleaner, dynamic `wp-config.php` patcher, DB dump + serialized URL replacer, hardened `setup.php` builder, parent/child theme bundler with dual MiB/MB reporting | WordPress 5.8+, PHP 7.4+, Node.js >= 20 |

---

## Architecture

```mermaid
flowchart TD
    Repo["Repository Root (ESM, 0 runtime deps)"]

    subgraph Distribution["Multi-Agent Distribution"]
        CLI["scripts/install.mjs<br/>(npx github:khoazandev/Wordpress-agent-skills)"]
        Targets["scripts/lib/targets.mjs<br/>(Global / --project target resolver)"]
        FS["scripts/lib/fs-utils.mjs<br/>(Staging, atomic rename, rollback, backup)"]
        Manifests["Plugin Manifests<br/>(plugin.json, .claude-plugin/, .codex-plugin/)"]
    end

    subgraph Agents["Installed Agent Targets"]
        AG["Antigravity<br/>(~/.gemini/config/skills or .agents/skills)"]
        CC["Claude Code<br/>(~/.claude/skills or .claude/skills)"]
        CX["Codex<br/>(~/.codex/skills or .agents/skills)"]
    end

    subgraph Skills["5 WordPress Agency Skills (skills/)"]
        Router["wp-agency-router"]
        CSS["flatsome-css-architecture"]
        UX["flatsome-uxbuilder-design"]
        FN["wordpress-functions-zero-hardcode"]
        HO["wordpress-packaging-handover<br/>(handover.mjs: clean → patch → dump → setup.php → zip)"]
        Upstream["Upstream wordpress-router<br/>(Core, Blocks, REST, WP-CLI)"]
    end

    subgraph Quality["Validation & Quality Gates"]
        Val["scripts/validate-skills.mjs<br/>(V1–V6 + --history leak scan)"]
        Hooks[".githooks/ (pre-commit, pre-push)"]
        Tests["scripts/run-tests.mjs<br/>(14 suites via node --test)"]
    end

    Repo --> CLI
    Repo --> Manifests
    CLI --> Targets --> FS
    FS --> AG
    FS --> CC
    FS --> CX
    Manifests -.-> AG
    Manifests -.-> CC
    Manifests -.-> CX

    AG & CC & CX --> Router
    Router --> CSS
    Router --> UX
    Router --> FN
    Router --> HO
    Router -.->|non-agency tasks| Upstream

    Hooks --> Val
    Repo --> Val
    Repo --> Tests
```

---

## Tech Stack

- **Runtime & CLI**: Node.js `>=20` (native ES Modules, `"type": "module"`, zero third-party npm packages — uses only `node:fs`, `node:path`, `node:os`, `node:crypto`, `node:child_process`, `node:test`, `node:assert`).
- **WordPress / Handover Templates**: PHP `7.4+` (linted with PHP `8.2` in CI), MySQL (`mysqldump` CLI with pure PHP PDO chunked fallback).
- **Automation & CI**: GitHub Actions (Ubuntu & Windows × Node 20, 22, 24), Git hooks (`.githooks/pre-commit`, `.githooks/pre-push`).

---

## Engineering Highlights & Trade-offs

1. **Zero-Dependency Atomic Installer with Ownership Tracking (`scripts/lib/fs-utils.mjs`, `scripts/install.mjs`)**
   Skills are copied into a sibling `.wordpress-agent-skills-staging` directory with a `.wordpress-agent-skills.json` marker and swapped in via `renameSync`, automatically rolling back if rename fails and moving unmanaged directories to `~/.wordpress-agent-skills/backups/<timestamp>/<agent>/<name>/` (with `EXDEV` cross-device fallback) only when `--force` is passed. Skipping external CLI/filesystem packages keeps `npx github:...` startup fast and removes supply-chain dependencies.

2. **UTF-8 Byte-Safe PHP Serialized Replacer & 5-Layer Hardened `setup.php` (`skills/wordpress-packaging-handover/`)**
   Naive SQL string replacement corrupts PHP `s:<bytes>:"...";` lengths inside Flatsome UX Builder and ACF metadata; `safe_replacer.mjs` parses serialized tokens and recalculates UTF-8 byte lengths (including SQL-escaped quotes and multibyte Vietnamese characters). For `setup.php`, URL `?token=` convenience was intentionally rejected in favor of POST-only 16-hex-char auth + PHP session (`HttpOnly`, `SameSite=Strict`) + CSRF + 24h TTL + DB self-locking + 3-tier Windows/Apache self-destruct.

3. **Unicode-Normalized Privacy & Git-History Leak Scanner (`scripts/validate-skills.mjs`, `scripts/lib/leak-scan.mjs`)**
   To prevent accidental leakage of local OS paths or client names into a public repo, `validate-skills.mjs` scans both the working tree and deduplicated blobs across `git rev-list --all` (`--history`). Denylist matching normalizes diacritics (`NFD` + `đ -> d`) and strips punctuation so obfuscated/slugged variants are still caught, while reporting only entry indices so secrets never appear in CI logs.

4. **Strict Single-Line Frontmatter Parser (`scripts/lib/frontmatter.mjs`)**
   Instead of adding a full YAML dependency whose quirks differ across agents, a ~160-line subset parser enforces single-line double-quoted descriptions, rejects block scalars and duplicate keys, and emits document-accurate line numbers — guaranteeing consistent skill discovery across Antigravity, Claude Code, and Codex.

5. **Supply-Chain-Hardened Multi-OS CI Enforced by Tests (`.github/workflows/ci.yml`, `tests/validate.test.mjs`)**
   Every GitHub Action is pinned to a full 40-character commit SHA under top-level `permissions: contents: read`, and unit tests assert those CI invariants, `"private": true` in `package.json`, and the `github:` prefix on all documented `npx` commands so regressions fail fast.

---

## Installation & Usage

### Install by Agent

| Agent | Install Command | Update Command |
|---|---|---|
| **All 3 Agents (CLI)** | `npx github:khoazandev/Wordpress-agent-skills` | Rerun command |
| **Antigravity (Plugin)** | `git clone https://github.com/khoazandev/Wordpress-agent-skills ~/.gemini/config/plugins/wordpress-agent-skills` | `git -C ~/.gemini/config/plugins/wordpress-agent-skills pull` |
| **Claude Code (Plugin)** | `/plugin marketplace add khoazandev/Wordpress-agent-skills` then `/plugin install wordpress-agent-skills@wordpress-agent-skills` | `/plugin marketplace update wordpress-agent-skills` |
| **Codex (CLI)** | `npx github:khoazandev/Wordpress-agent-skills --agents=codex` *(unverified alternative: `codex plugin marketplace add khoazandev/Wordpress-agent-skills` + `codex plugin add wordpress-agent-skills`)* | Rerun command |
| **Project Repo** | `npx github:khoazandev/Wordpress-agent-skills --project .` *(commit generated `.agents/skills` / `.claude/skills`)* | Rerun command |

### Installer CLI Options

```text
Usage:
  node scripts/install.mjs [options]
  npx github:khoazandev/Wordpress-agent-skills [options]

Options:
  --agents=<list>     antigravity,claude,codex (default: all three)
  --project=<path>    install into a project repo instead of global directories
  --skills=<list>     install only specified skills (default: all)
  --dry-run           print action plan without writing to disk
  --uninstall         remove skills managed by this tool (matching marker file)
  --force             back up and replace unmanaged dirs / override plugin skip
  --help              show usage

Exit codes:
  0  success
  1  invalid arguments or runtime error
  2  unresolved conflicts remain (unmanaged skill directories left untouched)
```

### Target Directories

| Agent | Global Target | Project Target (`--project`) |
|---|---|---|
| **Antigravity** | `~/.gemini/config/skills` *(or `~/.gemini/antigravity/skills`)* | `<project>/.agents/skills` |
| **Claude Code** | `~/.claude/skills` | `<project>/.claude/skills` |
| **Codex** | `~/.codex/skills` | `<project>/.agents/skills` |

### Uninstall

```bash
npx github:khoazandev/Wordpress-agent-skills --uninstall
```

Removes only skill directories containing the `.wordpress-agent-skills.json` marker. To also remove native plugin registrations:
- **Antigravity**: Delete `~/.gemini/config/plugins/wordpress-agent-skills`.
- **Claude Code**: Run `/plugin uninstall wordpress-agent-skills@wordpress-agent-skills`.

---

## Local Development & Environment Variables

### Requirements

- **Node.js >= 20** (no `npm install` needed — zero external dependencies).
- **PHP CLI & `mysqldump`** are only required when running the `wordpress-packaging-handover` scripts against a live WordPress project.

### Contributor Setup

```bash
git clone https://github.com/khoazandev/Wordpress-agent-skills.git
cd Wordpress-agent-skills
npm run setup-hooks        # Configures .githooks (run BEFORE your first commit)
npm run validate           # Runs V1-V6 checks on working tree
npm test                   # Runs all 14 test suites
```

### Optional Runtime Environment Variables

No `.env` file is required. Optional overrides read directly by the scripts:

| Variable | Scope | Purpose |
|---|---|---|
| `WAS_HOME` | Installer | Override home directory resolution (useful for isolated tests / dry runs) |
| `WAS_DEBUG` | Installer | Set to `1` to print full error stack traces |
| `ANTIGRAVITY_SKILLS_DIR` | Installer | Override global Antigravity skills target directory |
| `CLAUDE_CONFIG_DIR` | Installer | Override `~/.claude` base directory |
| `CODEX_HOME` | Installer | Override `~/.codex` base directory |
| `PHP_BIN`, `MYSQLDUMP_BIN`, `MYSQL_BIN` | Handover skill | Explicit paths to PHP / MySQL binaries if not in `PATH` or XAMPP/Laragon defaults |

---

## Testing & Quality

```bash
# Validate frontmatter (V1), skill paths (V2), leaks (V3), manifests (V4), router (V5), UTF-8/BOM (V6)
npm run validate

# Validate entire Git commit/blob history (required locally when merging fork PRs)
npm run validate -- --history

# Run all 14 unit & integration test suites (6 root + 8 handover skill suites)
npm test

# Smoke-test dry-run project installation
node scripts/install.mjs --dry-run --project ./tmp-check
```

GitHub Actions (`.github/workflows/ci.yml`) runs PHP 8.2 template syntax linting (`php -l`), full-history validation, the complete `npm test` suite, and a dry-run install verification on `ubuntu-latest` and `windows-latest` across Node.js `20`, `22`, and `24`.

See [Authoring Guide](docs/authoring-guide.md) and [AGENTS.md](AGENTS.md) for skill authoring conventions.

---

## License

Released under the [MIT License](LICENSE).
