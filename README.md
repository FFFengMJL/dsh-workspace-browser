# DSH Workspace Browser

**[简体中文说明](README.zh-CN.md)** · [Install](#install) · [Latest release](https://github.com/FFFengMJL/dsh-workspace-browser/releases/latest)

Browse all your DeepSeek Harness (DSH) projects in a full-width panel. Keep just the sessions you use in the sidebar, or leave the native tree untouched. The plugin runs on the client and has a Chinese interface.

**中文简介**：把所有项目放进独立面板，左侧只留常用会话。输入项目名、路径或拼音即可快速切换，不必逐个展开会话树。[查看完整中文文档与安装步骤 →](README.zh-CN.md#安装)

## Choose a starting point

| Goal | How to get there |
| --- | --- |
| See all projects | Open **工作区浏览器** in the sidebar. Pick a card to see its sessions. Going back restores the overview search and position. |
| Find a conversation | Open **最近打开** (Recently opened) in the panel or compact sidebar. With no query, it lists visited sessions and their workspaces, most recent first. Type to search beyond history. Use ↑/↓, Enter and Esc. No global shortcut is registered. |
| Keep the sidebar short | Under **筛选与设置**, enable **简化原生会话树**. The compact sidebar groups visited sessions by workspace. Turn it off to restore the native tree. |
| Find a project when starting a session | Enable **增强原生工作区选择器** for a searchable picker on the new or blank session page. This is independent of the sidebar. |

For example, **星空笔记** matches `星空`, `xingkong` or `xkbj` in Recently opened and the enhanced picker. In Recently opened, `xkbj 导出` can find a session titled **导出图片** in that project. Hidden projects and archived sessions are excluded. The panel's regular search matches catalog names, paths, session titles and IDs, not conversation text.

## Recommended settings for many projects

Both native UI replacements are **off by default**. For a busy sidebar, try these settings:

- Switch between grid and list on the toolbar. The list shows all workspace actions; the grid uses an overflow menu. Optionally fold idle projects. Pinned projects stay visible.
- **最近访问**: order projects by session visits. Choose **最近活动** instead to follow background updates, or use name or manual order.
- **侧栏快捷入口**: start with the most recent 10 shortcuts. Current, pinned, running and pending sessions can exceed this limit. Choose 15, 20 or manual (default, unlimited) at any time without losing history.

Removing shortcuts never closes or deletes sessions. Archived shortcuts disappear and return on restore unless explicitly cleared. Pin, archive or restore, copy ID, fork and rename are available directly on each session row. Archived rows carry an **已归档** badge; opening one restores it first. To organize the overview, group by parent folder, pin or hide projects, or switch to a flat session list.

## Navigation in 0.8

Click a workspace name in the compact sidebar to see its sessions. The arrow folds the group; the plus button starts a session. Recently opened also has a dedicated plus button; pressing Enter in the search field never creates a session.

Select a status in the overview to see unarchived sessions awaiting input, running or recently completed. The pending badge includes eligible sessions outside the shortcut limit. Choose an archive segment to leave the status filter. Hover over a relative time for the exact timestamp. Undoing an archive restores the session, not any task stopped during archival.

## Install

The plugin is not published to npm. Releases ship as prebuilt tarballs attached to GitHub Releases; installing one compiles nothing and runs no install scripts.

### From a release tarball (recommended)

1. Open a **published** release and copy its `.tgz` asset URL, for example
   `https://github.com/FFFengMJL/dsh-workspace-browser/releases/download/v0.9.0/dsh-workspace-browser-0.9.0.tgz`.
   Draft releases expose no downloadable assets, so their URLs only resolve after publication.
2. Install it into the profile that runs the Web UI:

   ```sh
   dsh plugin --profile web add <tarball-url>
   ```

   DSH registers the new bundle in that profile as part of the install, so there is no manual `dsh.profile.bundles` edit to make.
3. Restart that profile, then refresh the Web UI. The entry appears in the sidebar panel list.

DSH installs plugins from an npm name, a git address, or a tarball URL. This project uses the tarball form on purpose: a release is already built, so users never need this repository's development dependencies or build-script approvals.

If the bundle is present but switched off, re-enable it in the plugin manager; reinstalling an existing package does not toggle it back on.

Optional integrity check before installing:

```sh
curl -fLO <tarball-url>
curl -fLO <tarball-url>.sha256
sha256sum -c dsh-workspace-browser-0.9.0.tgz.sha256
dsh plugin --profile web add "$PWD/dsh-workspace-browser-0.9.0.tgz"
```

### From a local checkout (development)

1. Run `pnpm install` and `pnpm build` in the repository.
2. Run `dsh plugin --profile <profile> add link:/absolute/path/to/dsh-workspace-browser`.
3. Restart the profile. A `link:` install references your working tree and is not a distributable release.

### Compatibility

For DSH 0.3.0-rc.1 use [v0.8.1](https://github.com/FFFengMJL/dsh-workspace-browser/releases/tag/v0.8.1). Build from source until the new release is published.

Right-click a workspace card title or choose **工作区操作** in its detail view for the native DSH menu. Host permissions determine which actions appear, including editing the title and directories, archiving all sessions, and removing a workspace. **Archive all ignores the current filters**; the Host refuses the operation if work is running instead of stopping it.

Workspaces may share titles or main paths. Details show the main and additional directories of the default environment and flag directories reported unavailable by the Host. The overview, quick switcher and enhanced picker search additional paths. Parent grouping and copy-path still use the main directory.

Version 0.9.0 targets DSH `0.4.0-rc.1` and admits `>=0.4.0-rc.1 <0.4.1-0`. It uses React 19 from the Host and the separate `uiSession.sessionStatus` service. For DSH `>=0.2.1-rc.5 <0.2.3-0`, use [v0.4.3](https://github.com/FFFengMJL/dsh-workspace-browser/releases/tag/v0.4.3). Admission does not imply testing of future releases. Automated tests are separate from live GUI verification. The `./client` export requires the DSH module loader.

The client bundle includes `pinyin-pro` 3.29.5 (MIT) for full-pinyin and initials indexing; its copyright and license text are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Scope and known limitations

- Search matches catalog metadata only; it never searches conversation bodies.
- Grouping, ordering, archive filter, subagent visibility, workspace pin/hide, the simplified-sidebar preference, and the enhanced-picker preference persist under the plugin-owned versioned browser key `dsh-workspace-browser.preferences.v1`; opened-session IDs have a separate key, `dsh-workspace-browser.opened-sessions.v1`. Neither stores session titles, paths, or bodies. Same-origin tabs synchronize through local and storage events, with an unavoidable narrow last-writer race because localStorage does not offer transactional read-modify-write; writes refused by the browser fall back to in-memory state. The preference schema remains unchanged; an old saved density field is ignored while every other preference is preserved. Search, detail view, filter expansion, and scroll position remain temporary.
- Rename uses the public `ctx.remote.session.rename` endpoint without rewriting session logs. Archiving a running session requires an in-page confirmation and then requests stop-and-archive through the native workspace service.
- Forking does not navigate automatically; the result notice offers an explicit open action.
- Adding a workspace uses the same chooser chain as DSH's native flow: an installed desktop bridge (`__DSH_DIRECTORY_PICKER__.pick()`) wins, otherwise the public `uiWorkspace.pickDirectory()` is called; the selected path is then registered through `workspaces.create({ path })`. The chooser opens on the DSH host display (not necessarily the remote browser's computer) and depends on the host's configured picker backend and desktop environment; a bridge answer that is neither a non-blank path nor `null` is reported as an error instead of being treated as cancellation. Cancellation has no effect. If the chooser refuses, the add dialog opens, keeps the raw refusal in its message, and immediately starts one `uiWorkspace.listDirectory` request so a browse-only composition is usable without another click; retry, manual entry, and browsing stay available, a failed listing is shown separately from the chooser error, and registration failures are never reported as chooser failures. The path must be an existing host directory; canonicalization, existence, permissions, and repeat-path reuse remain Host decisions. In the browser, explicitly create a child folder with `uiWorkspace.createDirectory`, then confirm registration separately. Cancelling registration does not remove a created folder. The plugin does not scan disk. Session deletion/migration and repair of old session ownership remain out of scope.
- "Simplify native session tree" shadows the whole native workspace/session area (header, search, list, and its dialogs) through a lower-priority `sidebar.workspaces` registration. While shadowed, the native search and add-workspace shortcuts still belong to the native registration and may target an unmounted view; turn the option off in the plugin panel's settings when you need them or native conversation-content search. It is an optional compact navigation mode, not a complete replacement for the native tree.
- "Enhance native workspace picker" replaces the picker popover through a lower-priority `conversation.hero.workspace` registration while preserving the native trigger, page, and `onPick` session-transfer semantics. The replacement deliberately does not declare the `conversation.hero.workspace.directoryFlow` child slot: the native picker already declares it, and a second declaration is rejected by the slot registry. Its "Add workspace…" action therefore uses the plugin's existing public directory services (`uiWorkspace.pickDirectory()` / `listDirectory()` and `workspaces.create`), offering the desktop-bridge/Host chooser, manual path entry, and in-app browsing; a refused chooser opens the dialog already loading Host directories. Pinyin uses `pinyin-pro` default readings; there is no polyphonic-combination expansion, typo correction, or path transliteration. Paths match by literal substring. Search reads workspace catalog metadata only and never scans disk or conversation bodies.
- The compact sidebar records visits without backfilling history. Groups remember collapse state and reveal the selected session on navigation. Clearing a group removes only visible local shortcuts, never sessions. Delegated subagents and archived sessions are omitted; retained shortcuts reappear after unarchiving in the panel.
- Use the toolbar for layout and archive filters. Settings can fold projects without visible active sessions. Pinned projects, searches and archive-inclusive views stay unfolded. Project counts prioritize pending, running, then recently completed active sessions (`completionUnread` is a process-local reminder). Detail searches are independent; going back restores the overview query and scroll position.

Workspace pin/hide markers are plugin-owned browser preferences. They do not change native order, registration, or session ownership. Uninstalling the plugin does not clear its browser preference key. Session pin/archive and workspace reorder/rename/delete actions use DSH public services.

Hidden workspace ids whose workspace is no longer registered are counted separately and never rendered as phantom cards; they stay in storage so a user preference is not silently dropped.

## Development

[Maintenance checklist (Chinese)](https://github.com/FFFengMJL/dsh-workspace-browser/blob/main/docs/roadmap.zh-CN.md)

The build tools set the floor: Node.js 22.18+ (or 24.11+/26+ after the locked `tsdown` retired earlier minors) and pnpm 12.15.0, pinned through `packageManager`. The published plugin itself has no Node runtime requirement beyond what DSH needs.

```sh
pnpm install
pnpm verify     # typecheck, tests, build, loader smoke test, then pack and inspect
```

Individual steps: `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm test:bundle`, `pnpm check`, `pnpm check:package`.

`pnpm check:package` writes the release tarball to `.release/` (git-ignored), unpacks it, and asserts the manifest DSH reads, the exact file set, the loader contract inside the unpacked package, no development paths or secrets, and a SHA-256 checksum. `pnpm pack` runs `pnpm check` through `prepack`, so a tarball is never produced from an unverified build.

Tests cover metadata search, membership derivation, archive and subagent filtering, ordering, pin priority, hidden-workspace splitting, parent-path grouping, workspace-title and path pre-checks, manual move boundaries, Host failure text, directory-listing normalization, compact-sidebar lifecycle and complete selection, opened-session ordering/removal/grouping/pruning and storage fallback, unified status priority, cross-tab preference merging, legacy density compatibility, workspace search indexing (Chinese, English, full pinyin, initials, paths, multiple terms, NFKC), picker shadow lifecycle and component keyboard/IME interaction, the sidebar group new-session button, compact-sidebar session menu gestures (pointer, keyboard, archived, blank, and older-host fallback), the section-scroller binding (mount, unmount, rail, older-host fallback), the section-height measurement (shared offsets, offset-less fallback, unmount cleanup), and the header add-workspace action, and synthetic 10,000-session catalogs. They do not inspect local DSH session bodies or production data.

### Source layout

| Path | Responsibility |
| --- | --- |
| `src/client.tsx` | Cordis boundary: `inject` list, sidebar entry, keyed `main` view, optional compact-sidebar and picker-enhancement installation, and the single runtime-context narrowing. |
| `src/panel.ts` | Stable panel id/title shared by the sidebar entry and the main view. |
| `src/ui/runtime.ts` | Narrow service ports and the snapshot subscription hook; the desktop-bridge/Host chooser adapter, workspace creation, directory-listing normalization, and error text. |
| `src/ui/WorkspaceBrowser.tsx` | Panel state, derived lists, DSH action wiring. |
| `src/ui/cards.tsx` | Presentational workspace card (with its overflow menu) and session row. |
| `src/ui/dialogs.tsx` | Accessible modal shell, archive/rename/delete confirmations, add-workspace path/browse flow, hidden-workspace manager. |
| `src/ui/sidebar.tsx` | Optional compact sidebar entry, shortcuts for entered sessions, native session-menu gesture binding, the header add-workspace and per-group new-session buttons, and the preference-driven shadow controller. |
| `src/ui/workspacePicker.tsx` | Searchable replacement for the native new-session workspace popover, its add-workspace flow, and the preference-driven shadow controller. |
| `src/ui/icons.tsx` | Shared inline SVG icons; no icon dependency. |
| `src/ui/intents.ts` | One-shot add-workspace intent from the sidebar entry to the panel. |
| `src/ui/preferences.ts` | Display preference loading, persistence, and same-tab/cross-tab sync. |
| `src/ui/openedSessions.ts` | Entered-session ID records, safe catalog pruning, and browser-local synchronization. |
| `src/ui/styles.ts` | Single injected stylesheet; the main panel uses one compact layout, with separate sidebar-entry and picker styles. |
| `src/workspaceSearch.ts` | React-free workspace search index: name/path normalization, full pinyin and initials, AND-term filtering. |
| `src/logic.ts` | React-free data rules (filter, sort, group, preference parsing) covered by tests. |
| `scripts/check-bundle.mjs` | Replays the DSH client loader contract and the injected service port. |
| `scripts/check-package.mjs` | Packs, unpacks, and verifies the installable tarball. |

Comments in these files explain constraints rather than restating code: why `origin` and a fork's `parentId` differ, why preferences are plugin-local, why storage failures degrade to memory, and why every list shares one filter.

## Publishing a release

`.github/workflows/release.yml` builds the tarball when you push a `v*` tag and attaches it to a **draft** GitHub Release. The maintainer publishes the draft by hand, so nothing is distributed automatically.

**A release is built from the commit the tag points at.** The workflow checks out `refs/tags/<tag>` explicitly and, before building, asserts that the run came from a tag and that the checked-out `HEAD` equals the commit that triggered the run. It never pulls the tip of `main`, so commits pushed to `main` after tagging cannot slip into the package. A tag names a commit, not a branch: there is no reason to create a branch per release.

1. Set the new version in `package.json` and run `pnpm verify`.
2. Commit, then `git tag v<version>` and push the tag.
3. The workflow fails unless the tag equals `v<version>`; it then rebuilds, re-checks the tarball and its checksum, and opens the draft with generated install notes.
4. Review the draft and press Publish. Until then the asset URL returns nothing; re-running a release for an existing tag fails instead of overwriting published bytes.

CI (`.github/workflows/ci.yml`) runs the same `pnpm verify` on every push and pull request and keeps the tarball as a downloadable artifact. That copy only proves `main` still builds; it is **not** the release source, and the Release workflow does not consume it.

The manifest carries the canonical `repository`, `homepage`, and `bugs` fields, so a package tarball links back to this project.

## Safety and data

The plugin subscribes to workspace/session catalog snapshots and the public session UI-status snapshot. Persisted state contains opaque workspace/session IDs and display/filter preferences only; it does not store conversation bodies, titles, or paths. The plugin does not scan project directories, read credentials or conversation history, add model tools, modify host source, or edit DSH-generated state. Uninstalling it does not delete or move DSH data.

## AI implementation disclosure

The bulk of this plugin's implementation, its refactors, and the related documentation were produced by an AI coding agent; the requirements and product direction came from a human. AI authorship is not a guarantee of quality, security, or compatibility — review the source, the tests, and the verified DSH version before relying on it.

## Contributing and support

Run `pnpm verify` before opening a pull request; describe the DSH version you tested against. Report security-sensitive findings privately through the repository's advisory form rather than a public issue. These checks are a guard against packaging mistakes, not a security audit.

## License

MIT; see [LICENSE](LICENSE).

[![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)
