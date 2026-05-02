<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Review Checklist

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp test` to format, lint, type check and test changes.
- [ ] Check if there are `vite.config.ts` tasks or `package.json` scripts necessary for validation, run via `vp run <script>`.

<!--VITE PLUS END-->

## Roadmap maintenance

`ROADMAP.md` at the project root tracks feature status with `[x]` (shipped), `[~]` (partial), and `[ ]` (not started) checkboxes.

Whenever you implement, partially implement, remove, or otherwise change the status of a roadmap item — or ship a feature that should be listed but is not — update `ROADMAP.md` in the same change:

- Flip `[ ]` → `[x]` when a feature lands fully (data model + behavior + UI + at least one example or test).
- Flip `[ ]` → `[~]` when only part of a feature lands (e.g. type added but no UI, or behavior added but no example). Note what is still missing in the **Scope** line.
- Flip `[~]` → `[x]` when the remaining gaps close.
- Add a new entry under the appropriate horizon (Near-term / Mid-term / Long-term / Quality bar) if you ship something the roadmap did not anticipate. Include **Why** and **Scope** lines and a priority tag (P0–P3).
- Move an item to a different horizon if priority shifts; never silently delete a roadmap entry — strike it through and add a one-line reason if it is dropped.

Keep the roadmap honest: a feature is `[x]` only when a user of the published library could rely on it, not when a draft branch exists.
