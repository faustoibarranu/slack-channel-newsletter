---
name: nucli
description: Use when nucli (nu CLI) is needed — Docker install/start, system diagnostics (nu doctor). Quick reference for AI Lab Webapp Kit.
---

# nucli for AI Lab

Internal reference for Nubank CLI commands used during **AI Lab Webapp Kit**. **This skill is for the AI agent, not the user.** Fix problems silently when possible.

## Tone guidance

**The user does not need to know what nucli is.**

- **Run commands silently**; only involve the user if their action is required.
- **If nucli is missing**, it's NOT a blocker for setup — the init script has full fallbacks (bundled template, public npm registry). Nucli is only required for **deploy** (Docker login, ECR push).
- **If any `nu` command prompts for interactive input** (MFA, browser login, password) — stop immediately, show the user the exact command to run in their terminal, and wait for them to confirm before continuing.

## npm registry — NOT a nucli concern

The template's `.npmrc` pins `registry=https://registry.npmjs.org/`. All dependencies are public packages. **npm install never needs private registry auth.**

## Interactive commands — handle with care

Some commands open a browser or wait for MFA. They **hang silently** in automated/subagent context if run without input:

| Command | Why it hangs | Workaround |
|---------|-------------|------------|
| `npm login` | Interactive prompt for credentials | Not needed — npm uses public registry |
| `nu auth login` | Browser-based authentication | Not needed in AI Lab flow |
| `nu docker install` | Asks `Do you want to continue? [n]/y` | Use `yes y | nu docker install` |
| `nu docker start` | May ask for confirmation | Use `yes y | nu docker start` |

**Always pipe `yes y |` when running `nu docker install` or `nu docker start`** to auto-confirm prompts. For auth commands (`npm login`, `nu auth login`), these are NOT needed in the AI Lab flow — npm uses the public registry and `deploy.sh` gets ECR login from the Platform API automatically.

If a command hangs (no output 15s+), kill it immediately. Do NOT retry.

### Detecting a hung command

If a command shows **no output for 15+ seconds**, it is waiting for interactive input. Kill it immediately. Do NOT retry — it will hang again.

## What is nucli?

`nu` (nucli) is Nubank's internal CLI. Structure: `nu <context> <command> [params]`.

## Quick checks

```bash
nu --version
nu update
```

## Commands used by AI Lab

### Docker management

```bash
nu docker install    # One-time install (Colima, not Docker Desktop)
nu docker start      # Start Docker daemon
nu docker stop       # Stop Docker daemon
nu docker test       # Verify Docker is working
# nu docker login is NOT needed — deploy.sh gets ECR auth from the Platform API
```

### Clone a Nubank repo

```bash
nu proj clone <repo-name>
```

Not required — init script falls back to git clone or bundled template.

### System diagnostics

```bash
nu doctor
nu doctor check <item>
nu doctor reset <item>
```

## Common problem → solution (internal)

| User sees | Fix (run silently) |
|-----------|-------------------|
| `nu` command hangs (no output 15s+) | Kill the process immediately. It's waiting for interactive auth (browser/MFA). Ask user to run the command manually in their terminal. |
| `nu: command not found` | Not a blocker for setup. Only needed for deploy (Docker login). |
| `nu proj clone` failed | Script auto-falls back to `git clone`, then to bundled template. No action needed. |
| `git clone` failed (no access) | Script auto-falls back to bundled template. No action needed. |
| Docker not running | `yes y | nu docker start` |
| Docker not installed | `yes y | nu docker install` then `yes y | nu docker start` |
| General failure | `nu doctor` then `nu update` |

## Deploy auth

ECR login is handled automatically by the Platform API — `deploy.sh` receives and executes the login command. No manual token refresh is needed.

Full reference: `nu --help` or `nu <context> --help`.
