/**
 * Stylesheet injected by the panel.
 *
 * Kept as one readable string instead of a second bundled CSS asset: the plugin
 * ships through the DSH client loader, and a `<style>` element avoids depending
 * on the host's asset pipeline.
 *
 * Layout rule worth preserving: every top-level block sits on the shared
 * `.wb-container` rail (`.wb-container`). The original layout let the plain
 * workspace grid span the full panel while the header, tree groups and session
 * lists were capped at 1200px, which is what made the three grouping modes look
 * misaligned.
 *
 * The visual system uses one compact set of tokens; density is not user-selectable.
 */
export const styles: string = `
/* ---- Tokens ------------------------------------------------------------ */
.wb-root {
  --wb-border: color-mix(in srgb, currentColor 13%, transparent);
  --wb-muted: color-mix(in srgb, currentColor 60%, transparent);
  --wb-surface: color-mix(in srgb, currentColor 4%, transparent);
  --wb-accent: #4d6bfe;
  --wb-danger: #b42318;

  --wb-card-padding: 12px;
  --wb-card-gap: 8px;
  --wb-grid-min: 258px;
  --wb-card-title: 14px;
  --wb-row-padding: 9px;
  --wb-control-gap: 5px;
  --wb-control-padding: 4px 8px;

  box-sizing: border-box;
  min-height: 100%;
  padding: clamp(20px, 4vw, 52px);
  color: var(--dsh-foreground, currentColor);
  font: inherit;
  overflow: auto;
}
.wb-root * { box-sizing: border-box; }

/* ---- Shared width rail ------------------------------------------------ */
.wb-container {
  width: 100%;
  max-width: 1200px;
  margin-inline: auto;
}
.wb-section { margin-block: 0 26px; }

/* ---- Header ----------------------------------------------------------- */
.wb-header { margin-bottom: 26px; container-type: inline-size; container-name: wb-header; }
.wb-title-row {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  min-height: 64px;
}
.wb-title { min-width: 0; }
.wb-title-row h1 {
  margin: 2px 0 0;
  font-size: clamp(24px, 3vw, 34px);
  letter-spacing: -0.03em;
  overflow-wrap: anywhere;
}
.wb-eyebrow {
  margin: 0;
  color: var(--wb-muted);
  font-size: 12px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.wb-path, .wb-boundary { color: var(--wb-muted); font-size: 13px; }
.wb-path { margin: 4px 0 0; overflow-wrap: anywhere; }
.wb-boundary { margin: 12px 0 0; }

.wb-back, .wb-primary, .wb-secondary, .wb-more {
  border: 1px solid var(--wb-border);
  border-radius: 10px;
  background: var(--wb-surface);
  color: inherit;
  padding: 9px 12px;
  font: inherit;
  cursor: pointer;
}
.wb-primary {
  margin-left: auto;
  background: var(--wb-accent);
  color: white;
  border-color: transparent;
  font-weight: 600;
}
.wb-secondary, .wb-more { display: block; margin: 14px auto; }
.wb-danger { background: var(--wb-danger); color: white; border-color: transparent; }

/* ---- Toolbar, filters, and plugin settings ---------------------------- */
.wb-toolbar {
  display: grid;
  grid-template-columns: minmax(180px, 1fr) auto auto;
  align-items: center;
  gap: 8px;
  margin-top: 18px;
}
.wb-toolbar label, .wb-filter-grid > label:not(.wb-toggle) {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  color: var(--wb-muted);
  font-size: 12px;
}
.wb-toolbar select, .wb-filter-grid select, .wb-search input, .wb-field input {
  min-height: 38px;
  border: 1px solid var(--wb-border);
  border-radius: 9px;
  background: var(--wb-surface);
  color: inherit;
  padding: 0 10px;
  font: inherit;
}
.wb-sort select { min-width: 120px; }
.wb-search { position: relative; min-width: 0; }
.wb-search span { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); font-size: 20px; pointer-events: none; }
.wb-search input { width: 100%; padding-left: 38px; }
.wb-reset-filters {
  min-height: 38px;
  padding: 0 11px;
  border: 1px solid var(--wb-border);
  border-radius: 9px;
  background: var(--wb-surface);
  color: inherit;
  font: inherit;
  font-size: 12.5px;
  white-space: nowrap;
  cursor: pointer;
}
.wb-filter-toggle {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 38px;
  padding: 0 11px;
  border: 1px solid var(--wb-border);
  border-radius: 9px;
  background: var(--wb-surface);
  color: inherit;
  font: inherit;
  font-size: 12.5px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
}
.wb-filter-toggle:hover {
  border-color: color-mix(in srgb, currentColor 18%, var(--wb-border));
  background: color-mix(in srgb, currentColor 7%, transparent);
}
.wb-filter-toggle[aria-expanded="true"] {
  border-color: color-mix(in srgb, var(--wb-accent) 45%, var(--wb-border));
  background: color-mix(in srgb, var(--wb-accent) 10%, var(--wb-surface));
}
.wb-filter-state {
  color: var(--wb-muted);
  font-size: 11.5px;
  font-weight: 400;
}
.wb-filter-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--wb-accent) 18%, transparent);
  color: var(--wb-accent);
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
}
.wb-filter-chevron {
  display: inline-flex;
  margin-left: 2px;
  color: var(--wb-muted);
}
.wb-filter-toggle[aria-expanded="true"] .wb-filter-chevron { transform: rotate(180deg); }
.wb-filter-panel {
  margin-top: 8px;
  padding: 10px;
  border: 1px solid var(--wb-border);
  border-radius: 10px;
  background: var(--wb-surface);
}
.wb-filter-panel[hidden] { display: none; }
.wb-active-filters {
  margin: 6px 0 0;
  color: var(--wb-muted);
  font-size: 11.5px;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.wb-filter-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr));
  align-items: center;
  gap: 10px 14px;
}
.wb-filter-grid > label:not(.wb-toggle) { justify-content: space-between; }
.wb-filter-grid select { flex: 1; min-width: 0; }
.wb-toggle { display: flex; align-items: center; gap: 8px; min-height: 32px; user-select: none; }
.wb-toggle input { flex: 0 0 auto; accent-color: var(--wb-accent); width: 15px; height: 15px; }
.wb-reset-filters { justify-self: start; min-height: 32px; }
.wb-settings-section {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--wb-border);
}
.wb-settings-section h3 {
  margin: 0 0 4px;
  color: var(--wb-muted);
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: .02em;
}
.wb-settings-section .wb-boundary { margin: 8px 0 0; }
.wb-boundary { color: var(--wb-muted); font-size: 12px; line-height: 1.5; }

/* ---- Section headings ------------------------------------------------- */
.wb-section-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin: 20px 0 12px;
}
.wb-section-heading h2 { margin: 0; font-size: 18px; }
.wb-section-heading span, .wb-workspace-count { color: var(--wb-muted); font-size: 12px; }

/* ---- Workspace grid --------------------------------------------------- */
.wb-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--wb-grid-min)), 1fr));
  gap: var(--wb-card-gap);
}
.wb-workspace {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  border: 1px solid var(--wb-border);
  border-radius: 14px;
  background: var(--wb-surface);
}
.wb-workspace-open {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  width: 100%;
  min-width: 0;
  padding: var(--wb-card-padding);
  border: 0;
  border-radius: 14px 14px 0 0;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.wb-workspace-title {
  font-weight: 650;
  font-size: var(--wb-card-title);
  line-height: 1.3;
  overflow-wrap: anywhere;
}
.wb-directories { overflow-wrap: anywhere; font-size: 13px; margin-bottom: 12px; }
.wb-directories summary { cursor: pointer; }
.wb-directories strong { color: var(--wb-danger); }
.wb-workspace-path { direction: rtl; text-align: left; }
.wb-workspace-path, .wb-session-meta {
  max-width: 100%;
  color: var(--wb-muted);
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.wb-workspace-controls, .wb-session-actions {
  display: flex;
  gap: var(--wb-control-gap);
  padding: 0 var(--wb-card-padding) var(--wb-card-padding);
}
.wb-session-actions { flex-wrap: wrap; }
.wb-workspace-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.wb-root [data-status=pending] { --wb-tone: #df951b; }
.wb-root [data-status=running] { --wb-tone: #16ae79; }
.wb-root [data-status=completed] { --wb-tone: #588afa; }
.wb-workspace-summary [data-status] { color: color-mix(in srgb, var(--wb-tone) 60%, currentColor); }
.wb-summary { display:flex; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:16px; font-size:13px; font-variant-numeric:tabular-nums; }
.wb-summary span { margin-right:6px; color:var(--wb-muted); }
.wb-summary .wb-secondary, .wb-root .wb-badge-live {
  display:inline-flex; gap:6px; align-items:center; margin:0; color:inherit;
  border-color:color-mix(in srgb,var(--wb-tone) 44%,transparent);
  background:color-mix(in srgb,var(--wb-tone) 10%,transparent);
}
.wb-summary .wb-secondary { padding:5px 10px; font-size:13px; border-radius:16px; }
.wb-summary button::before, .wb-badge-live::before { content:''; width:7px; height:7px; border-radius:50%; background:var(--wb-tone); }
.wb-summary button:is(:hover,[aria-pressed=true]) { background:color-mix(in srgb,var(--wb-tone) 22%,transparent); }
.wb-summary button[aria-pressed=true] { border-color:var(--wb-tone); box-shadow:inset 0 0 0 1px var(--wb-tone); font-weight:650; }
.wb-idle > summary { padding: 14px 0; cursor: pointer; font-size: 13px; }
.wb-root[data-compact=true] .wb-grid {
  container: wb-list / inline-size;
  grid-template-columns: minmax(0, 1fr);
  gap: 4px;
}
.wb-root[data-compact=true] .wb-workspace { --wb-card-padding: 8px; border-radius: 9px; }
.wb-root[data-compact=true] .wb-workspace-controls { flex-wrap: wrap; }
.wb-root[data-compact=true] .wb-controls-spacer { display: none; }
.wb-workspace-controls .wb-danger-link { margin-inline-start: 6px; }
@container wb-list (min-width: 610px) {
  .wb-root .wb-workspace { flex-direction: row; align-items: center; }
  .wb-root .wb-workspace-controls { margin: 0; padding: 6px; flex: none; }
  .wb-root .wb-workspace-open {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(64px, 45%);
    gap: 2px 12px;
    align-items: center;
    padding: 8px 12px;
  }
  .wb-workspace-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .wb-workspace-path { grid-column: 1; }
  .wb-workspace-summary { grid-column: 2; grid-row: 1 / 3; justify-content: flex-end; }
}
/* One row: pin, new session, more. The divider below the title keeps the
   card readable in a narrow grid cell. */
.wb-workspace-controls {
  position: relative;
  align-items: center;
  flex-wrap: nowrap;
  margin-top: auto;
  padding-top: 6px;
}
.wb-controls-spacer { flex: 1 1 auto; }
/* Direct children only: the overflow menu is a descendant and has its own
   borderless row styling. A bare button selector here gave every menu item a
   control border and overrode the danger colour. */
.wb-workspace-controls > button, .wb-session-actions > button, .wb-menu-anchor > button {
  border: 1px solid var(--wb-border);
  border-radius: 8px;
  background: transparent;
  color: inherit;
  padding: var(--wb-control-padding);
  font-size: 12px;
  line-height: 1.2;
  cursor: pointer;
}
.wb-workspace-controls .wb-icon-button, .wb-session-actions .wb-icon-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 30px;
  height: 30px;
  padding: 0;
}
.wb-workspace-controls .wb-icon-button[aria-pressed='true'], .wb-session-actions button[aria-pressed='true'] {
  color: var(--wb-accent);
  border-color: color-mix(in srgb, var(--wb-accent) 45%, transparent);
  background: color-mix(in srgb, var(--wb-accent) 10%, transparent);
}
.wb-workspace-controls .wb-card-session {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: 0 0 auto;
  height: 30px;
  padding: 0 10px;
  white-space: nowrap;
}
/* Destructive workspace action: outlined like its neighbours, red on hover. */
.wb-workspace-controls .wb-danger-link { color: var(--wb-danger); border-color: color-mix(in srgb, var(--wb-danger) 35%, transparent); }
.wb-workspace-controls .wb-danger-link:hover:not([disabled]) { background: color-mix(in srgb, var(--wb-danger) 12%, transparent); }

/* ---- Card overflow menu ----------------------------------------------- */
.wb-menu-anchor { position: relative; display: flex; flex: none; }
.wb-menu[data-side='below'] { top: calc(100% + 4px); bottom: auto; }
.wb-menu {
  position: absolute;
  right: 0;
  bottom: calc(100% + 4px);
  overflow-y: auto;
  z-index: 5;
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: max-content;
  min-width: min(152px, 80vw);
  max-width: min(232px, calc(100vw - 32px));
  padding: 4px;
  border: 1px solid var(--wb-border);
  border-radius: 10px;
  background: Canvas;
  color: CanvasText;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.22);
}
.wb-menu-item {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 9px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12.5px;
  line-height: 1.3;
  text-align: left;
  cursor: pointer;
}
.wb-menu-item svg { flex: 0 0 auto; }
.wb-menu-item:is(:hover, :focus-visible):not([disabled]) { background: color-mix(in srgb, currentColor 8%, transparent); }
.wb-menu-item[disabled] { opacity: 0.45; cursor: not-allowed; }
.wb-menu-danger { color: var(--wb-danger); }
.wb-menu-danger:hover:not([disabled]) { background: color-mix(in srgb, var(--wb-danger) 12%, transparent); }
.wb-menu-separator { height: 1px; margin: 4px 2px; background: var(--wb-border); }
.wb-menu-note {
  margin: 4px 8px;
  color: var(--wb-muted);
  font-size: 11px;
  line-height: 1.45;
}

/* ---- Workspace tree --------------------------------------------------- */
.wb-tree-group { margin: 0 0 22px; }
.wb-tree-heading {
  margin: 0 0 10px;
  color: var(--wb-muted);
  font-size: 13px;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.wb-ungrouped { margin-top: 26px; }

/* ---- Sessions --------------------------------------------------------- */
.wb-session-list { display: grid; gap: 8px; container: wb-sessions / inline-size; }
.wb-session {
  display: flex;
  align-items: center;
  min-width: 0;
  border: 1px solid var(--wb-border);
  border-radius: 12px;
  background: var(--wb-surface);
  overflow: visible;
}
.wb-session-open {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
  padding: var(--wb-row-padding) 14px;
  border: 0;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.wb-session-heading {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  min-width: 0;
  max-width: 100%;
}
.wb-session-title {
  font-weight: 620;
  font-size: 15px;
  overflow-wrap: anywhere;
}
.wb-session-title { font-size: 13.5px; }
.wb-session-actions { flex: 0 0 auto; padding: 0 10px 0 0; align-items: center; }
.wb-session-actions > button {
  display: inline-flex; align-items: center; justify-content: center; gap: 5px;
  min-height: 32px; white-space: nowrap;
}
@container wb-sessions (max-width: 740px) {
  .wb-session-actions > button { min-width: 34px; padding: 5px; }
  .wb-session-actions > button > span { display: none; }
}
@container wb-sessions (max-width: 450px) {
  .wb-session { flex-direction: column; align-items: stretch; }
  .wb-session .wb-session-actions { padding: 0 8px 8px; }
}
.wb-session[data-archived=true] {
  background: color-mix(in srgb, currentColor 2%, transparent);
  box-shadow: inset 3px 0 color-mix(in srgb, currentColor 38%, transparent);
}
.wb-session[data-archived=true] .wb-session-title { font-weight: 500; opacity: .8; }
.wb-session .wb-badge-archived {
  color: inherit; background: color-mix(in srgb, currentColor 14%, transparent);
  font-size: 12px; padding: 2px 8px; border-radius: 5px;
}
/* A provisional session is not history yet: dashed edge instead of a solid
   card, and the title reads lighter than a real conversation title. */
.wb-session-blank {
  border-style: dashed;
  background: transparent;
}
.wb-session-blank .wb-session-title { font-weight: 560; color: var(--wb-muted); }
.wb-badge {
  border-radius: 999px;
  border: 1px solid var(--wb-border);
  background: color-mix(in srgb, currentColor 8%, transparent);
  padding: 1px 6px;
  font-size: 10.5px;
  font-weight: 600;
  color: var(--wb-muted);
  white-space: nowrap;
}
.wb-session-actions button[data-action=archive] svg { color:color-mix(in srgb,#df951b 75%,currentColor); }
.wb-session-actions button[data-action=restore] svg { color:color-mix(in srgb,#16ae79 75%,currentColor); }
.wb-session-actions button[data-action=fork]:enabled svg { color:color-mix(in srgb,#996bea 72%,currentColor); }
.wb-session-actions button[data-action=copy] svg, .wb-workspace-controls .wb-card-session svg { color:color-mix(in srgb,var(--wb-accent) 72%,currentColor); }

/* ---- Feedback --------------------------------------------------------- */
.wb-empty {
  margin: 20px 0;
  padding: 20px;
  border: 1px dashed var(--wb-border);
  border-radius: 12px;
  color: var(--wb-muted);
}
.wb-hint { margin: 10px 0 0; color: var(--wb-muted); font-size: 12px; line-height: 1.6; }
.wb-notice {
  position: fixed;
  top: auto;
  bottom: 20px;
  left: 50%;
  z-index: 12;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: max-content;
  max-width: calc(100% - 24px);
  margin: 0;
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px solid color-mix(in srgb, var(--wb-accent) 35%, transparent);
  background: Canvas;
  color: CanvasText;
  box-shadow: 0 5px 20px #0003;
  transform: translateX(-50%);
}
.wb-notice > span:first-child { min-width: 0; overflow-wrap: anywhere; }
.wb-notice button { border: 0; background: none; color: inherit; font-size: 13px; cursor: pointer; }
.wb-notice .wb-notice-close { font-size: 18px; line-height: 1; }
.wb-notice .wb-undo { font-weight: 600; text-decoration: underline; white-space: nowrap; }
.wb-footer {
  margin-top: 40px;
  padding-top: 14px;
  border-top: 1px solid var(--wb-border);
  color: var(--wb-muted);
  font-size: 12px;
}

/* ---- Focus and disabled ---------------------------------------------- */
.wb-root button:focus-visible,
.wb-root input:focus-visible,
.wb-root select:focus-visible {
  outline: 2px solid var(--wb-accent);
  outline-offset: 2px;
}
.wb-root button:disabled { opacity: 0.5; cursor: not-allowed; }

/* ---- Modals ----------------------------------------------------------- */
.wb-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 20;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(0, 0, 0, 0.45);
}
.wb-modal {
  display: flex;
  flex-direction: column;
  width: min(460px, 100%);
  max-height: min(80vh, 720px);
  padding: 22px;
  border: 1px solid var(--wb-border);
  border-radius: 16px;
  background: Canvas;
  color: CanvasText;
  box-shadow: 0 18px 60px rgba(0, 0, 0, 0.3);
  overflow: auto;
}
.wb-modal-wide { width: min(640px, 100%); }
.wb-modal h2 { margin: 0 0 8px; font-size: 18px; }
.wb-modal p { margin: 0 0 4px; color: var(--wb-muted); line-height: 1.55; }
/* A refusal stays inside the dialog so the typed draft is not lost. */
.wb-modal .wb-error { margin: 10px 0 0; color: var(--wb-danger); font-size: 13px; }
.wb-modal-footer {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 20px;
}
.wb-modal-footer button {
  padding: 8px 12px;
  border: 1px solid var(--wb-border);
  border-radius: 8px;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.wb-modal-footer .wb-primary { margin-left: 0; }
.wb-field {
  display: grid;
  gap: 8px;
  margin-top: 14px;
  color: var(--wb-muted);
  font-size: 13px;
}
.wb-field input { width: 100%; }

/* ---- Add-workspace browse -------------------------------------------- */
.wb-modal:has(> .wb-add-body) {
  box-sizing: border-box;
  min-width: 0;
  max-height: calc(100dvh - 40px);
  padding: clamp(12px, 2.4vh, 22px);
  overflow-wrap: anywhere;
}
.wb-add-body, .wb-browse { display: flex; flex-direction: column; min-width: 0; }
.wb-add-body {
  /* Keep the 2px outline + 2px offset inside the scrollport without moving the fields. */
  margin-inline: -5px;
  padding-inline: 5px;
  scroll-padding-block: 5px;
  overflow: auto;
  overscroll-behavior: contain;
}
.wb-add-body > .wb-field input { box-sizing: border-box; min-width: 0; }
.wb-add-body > .wb-hint { margin-top: 8px; }
.wb-browse { min-height: 0; }
@media (max-height: 680px), (max-width: 480px) {
  .wb-browse { min-height: min-content; }
  .wb-browse .wb-browse-list { max-height: 100px; }
}
.wb-add-body > :not(.wb-browse), .wb-browse > :not(.wb-browse-list) { flex: none; }
.wb-add-body > .wb-field { margin-top: 6px; }
.wb-add-body ~ .wb-modal-footer { margin-top: 12px; }
.wb-add-body ~ .wb-error { max-height: 18dvh; overflow: auto; flex: none; }
.wb-folder-create { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: end; gap: 10px; }
.wb-folder-create .wb-field { margin: 0; min-width: 0; gap: 4px; }
.wb-folder-create input, .wb-folder-create button { box-sizing: border-box; min-width: 0; height: 38px; }
.wb-folder-create + .wb-hint { margin: 4px 0 8px; }
.wb-browse-list { min-height: 36px; overscroll-behavior: contain; }
.wb-browse-head {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 12px;
}
.wb-secondary-inline {
  border: 1px solid var(--wb-border);
  border-radius: 8px;
  background: var(--wb-surface);
  color: inherit;
  padding: 7px 10px;
  font: inherit;
  font-size: 12.5px;
  cursor: pointer;
}
.wb-browse-path {
  min-width: 0;
  color: var(--wb-muted);
  font-size: 12px;
  overflow-wrap: anywhere;
}
.wb-browse {
  margin-top: 12px;
  padding: 10px;
  border: 1px solid var(--wb-border);
  border-radius: 10px;
}
.wb-browse-crumbs { display: flex; gap: 4px; flex-wrap: wrap; margin-bottom: 8px; }
.wb-browse-crumb {
  border: 0;
  background: none;
  color: var(--wb-accent);
  font: inherit;
  font-size: 12px;
  padding: 2px 4px;
  cursor: pointer;
}
.wb-browse-crumb + .wb-browse-crumb::before { content: '/'; margin-right: 4px; color: var(--wb-muted); }
.wb-browse-list {
  display: grid;
  gap: 2px;
  margin: 0;
  padding: 0;
  max-height: 220px;
  list-style: none;
  overflow: auto;
}
.wb-browse-entry {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 6px 8px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12.5px;
  text-align: left;
  cursor: pointer;
}
.wb-browse-entry:hover { background: color-mix(in srgb, currentColor 7%, transparent); }
.wb-browse-hidden { margin-left: auto; color: var(--wb-muted); font-size: 11px; }
.wb-browse-pick {
  display: flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  margin-top: 8px;
  padding: 6px 9px;
  border: 1px solid var(--wb-border);
  border-radius: 8px;
  background: var(--wb-surface);
  color: inherit;
  font: inherit;
  font-size: 12px;
  overflow-wrap: anywhere;
  cursor: pointer;
}
.wb-hidden-list {
  display: grid;
  gap: 8px;
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
  overflow: auto;
}
.wb-hidden-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border: 1px solid var(--wb-border);
  border-radius: 10px;
}
.wb-hidden-label {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
  cursor: pointer;
}
.wb-hidden-label input { accent-color: var(--wb-accent); }
.wb-hidden-title { font-weight: 600; white-space: nowrap; }
.wb-hidden-path {
  min-width: 0;
  color: var(--wb-muted);
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.wb-hidden-row > button {
  flex: 0 0 auto;
  border: 1px solid var(--wb-border);
  border-radius: 8px;
  background: transparent;
  color: inherit;
  padding: 5px 9px;
  font-size: 12px;
  cursor: pointer;
}

/* ---- Narrow screens --------------------------------------------------- */
@container wb-header (max-width: 700px) {
  .wb-toolbar { grid-template-columns: minmax(0, 1fr) auto; }
  .wb-search { grid-column: 1 / -1; }
  .wb-sort { grid-column: 1; }
  .wb-filter-toggle { grid-column: 2; justify-self: end; }
}
@container wb-header (max-width: 440px) {
  .wb-toolbar { grid-template-columns: minmax(0, 1fr); }
  .wb-search, .wb-sort, .wb-filter-toggle { grid-column: 1; }
  .wb-sort { justify-content: space-between; }
  .wb-filter-toggle { justify-self: stretch; }
  .wb-filter-grid { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 720px) {
  .wb-root { padding: 18px 14px; }
  .wb-title-row { align-items: flex-start; }
  .wb-primary { margin-left: 0; }
  .wb-session-open { padding-inline: 8px; }
  .wb-session-actions { padding-right: 6px; gap: 3px; }
  .wb-session-actions button { min-height: 36px; }
  .wb-hidden-path { display: none; }
}
`

/**
 * Styles for the compact sidebar entry.
 *
 * The entry is registered outside the panel, so it cannot rely on `.wb-root`
 * tokens; it reads only the Host theme's inherited color and Canvas tokens.
 * Geometry mirrors the native sidebar (rows at 2px inset, 36px high, 12px
 * radius, 14px labels) so the shortcut entry does not look like a different
 * product bolted onto the navigation column.
 */
export const sidebarStyles: string = `
.wb-sidebar-entry {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
  min-width: 0;
  /* The entry may only use the height left below the navigation, so the
     session list is the only scroll area and the actions stay above the
     account entry. The measurement effect supplies the exact remainder; the
     fallback covers a host whose DOM exposes no shared viewport. */
  max-height: var(--wb-sidebar-available, 100%);
  min-height: 0;
  /* The list draws its scrollbar in the column's padding strip, so the entry
     must not clip it; the list itself keeps its own overflow. */
  overflow: visible;
  padding: 0;
  box-sizing: border-box;
  color: inherit;
}
/* DSH 0.2.2-rc.2 makes the shell viewport a size container and serves the
   section from it, so one shell viewport is the no-measurement bound there;
   older hosts have no size container and keep the percentage fallback. */
@container (min-height: 1px) {
  .wb-sidebar-entry { max-height: var(--wb-sidebar-available, 100cqh); }
}
.wb-sidebar-entry * { box-sizing: border-box; }
.wb-sidebar-entry-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  height: 36px;
  margin: 2px 0 4px;
  padding: 0 1px 0 4px;
  color: color-mix(in srgb, currentColor 60%, transparent);
  font-size: 14px;
  font-weight: 400;
}
.wb-sidebar-entry-title { letter-spacing: 0; }
.wb-sidebar-entry-head-end { display: flex; align-items: center; gap: 4px; }
.wb-sidebar-entry-count { font-size: 12px; font-variant-numeric: tabular-nums; }
.wb-sidebar-entry-primary {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 36px;
  margin: 0 2px;
  padding: 7px 8px;
  border: 1px solid transparent;
  border-radius: 12px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 14px;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
}
.wb-sidebar-entry-primary:hover { background: color-mix(in srgb, currentColor 7%, transparent); }
.wb-sidebar-entry-primary.is-active {
  border-color: color-mix(in srgb, #4d6bfe 32%, transparent);
  background: color-mix(in srgb, #4d6bfe 12%, transparent);
  font-weight: 600;
}
/* ---- Entered session shortcuts --------------------------------------- */
.wb-sidebar-sessions-wrap {
  --wb-sidebar-scrollbar-width: 5px;
  position: relative;
  display: flex;
  flex: 1 1 auto;
  min-height: 0;
  margin: 10px 0 2px;
}
.wb-sidebar-sessions {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 2px;
  min-height: 0;
  max-height: none;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
  /* Same column geometry as the shell's navigation and the native tree: the
     scrollbar sits in the column's right padding strip and the rows return to
     the column edges. */
  margin: 0 calc(2px - var(--dsh-sidebar-inline-padding, 8px)) 0 0;
  padding: 0 calc(var(--dsh-sidebar-inline-padding, 8px) - var(--dsh-scrollbar-width, 5px) - 2px) 24px 0;
}
/* A cut edge needs a cue beyond the slim scrollbar. The fade only appears
   while the list can scroll and is not already at the bottom. */
.wb-sidebar-sessions-wrap::after {
  content: "";
  position: absolute;
  right: var(--wb-sidebar-scrollbar-width);
  bottom: 0;
  left: 0;
  height: 32px;
  pointer-events: none;
  background: linear-gradient(to top, var(--dsw-specific-sidebar-fill, var(--dsw-alias-bg-base, Canvas)) 30%, transparent);
  opacity: 0;
}
.wb-sidebar-sessions-wrap.is-scrollable:not(.is-at-end)::after { opacity: 1; }
/* The Host uses quiet overlay bars, which stay invisible until the user
   scrolls. Keep a slim persistent thumb here so a long tree is discoverable. */
.wb-sidebar-sessions::-webkit-scrollbar { width: var(--wb-sidebar-scrollbar-width); height: var(--wb-sidebar-scrollbar-width); }
.wb-sidebar-sessions::-webkit-scrollbar-track { background: transparent; }
.wb-sidebar-sessions::-webkit-scrollbar-thumb {
  border: var(--dsh-scrollbar-thumb-border, 0px) solid transparent;
  border-radius: 999px;
  background-color: var(--dsw-alias-scrollbar-bg-l2, color-mix(in srgb, currentColor 24%, transparent));
  background-clip: content-box;
}
.wb-sidebar-sessions::-webkit-scrollbar-thumb:hover,
.wb-sidebar-sessions:hover::-webkit-scrollbar-thumb {
  background-color: var(--dsw-alias-scrollbar-hover-l2, color-mix(in srgb, currentColor 40%, transparent));
}
.wb-sidebar-sessions-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 28px;
  padding: 0 6px;
  color: color-mix(in srgb, currentColor 60%, transparent);
  font-size: 12px;
}
.wb-sidebar-group { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.wb-sidebar-group-head {
  display: flex;
  align-items: center;
  gap: 2px;
  min-width: 0;
  margin: 8px 6px 2px;
}
.wb-sidebar-group-title {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  color: color-mix(in srgb, currentColor 55%, transparent);
  font-size: 11px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* One action control for the group "new session" button and the row
   "remove shortcut" button: same hit area, radius, icon weight and reveal
   rule, so they never read as two different control families. */
.wb-sidebar-action {
  display: inline-flex;
  flex: 0 0 24px;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: color-mix(in srgb, currentColor 55%, transparent);
  font: inherit;
  cursor: pointer;
  opacity: 0;
}
.wb-sidebar-group:hover .wb-sidebar-group-add,
.wb-sidebar-group:focus-within .wb-sidebar-group-add,
.wb-sidebar-session:hover .wb-sidebar-session-remove,
.wb-sidebar-session:focus-within .wb-sidebar-session-remove { opacity: 1; }
.wb-sidebar-action:hover {
  background: color-mix(in srgb, currentColor 9%, transparent);
  color: inherit;
}
/* The add-workspace action lives in the section header so the session list can
   use the whole column below it instead of stopping above a bottom action row.
   It stays visible, unlike the row actions revealed on hover. */
.wb-sidebar-entry .wb-sidebar-entry-add { opacity: 1; color: inherit; }
@media (hover: none) {
  .wb-sidebar-group-add,
  .wb-sidebar-session-remove { opacity: 1; }
}
.wb-sidebar-empty { margin: 4px 6px 8px; color: color-mix(in srgb, currentColor 55%, transparent); font-size: 12px; }
.wb-sidebar-session {
  display: flex;
  align-items: stretch;
  gap: 2px;
  min-width: 0;
  min-height: 36px;
  margin: 0;
  border: 0;
  border-radius: 10px;
  background: transparent;
}
.wb-sidebar-session:hover { background: color-mix(in srgb, currentColor 7%, transparent); }
.wb-sidebar-session.is-current { background: color-mix(in srgb, #4d6bfe 14%, transparent); }
.wb-sidebar-session-open {
  display: flex;
  align-items: center;
  min-width: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.wb-sidebar-session-open {
  flex: 1 1 auto;
  gap: 8px;
  padding: 6px 7px;
  text-align: left;
}
.wb-sidebar-session-open.is-archived { opacity: .55; }
.wb-sidebar-session-status {
  display: inline-flex;
  flex: 0 0 16px;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  color: color-mix(in srgb, currentColor 55%, transparent);
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
}
.wb-sidebar-session-status.is-running { color: #1f9d69; }
.wb-sidebar-session-status.is-approval { color: #b36b00; }
.wb-sidebar-session-status.is-question { color: #a05cc5; }
.wb-sidebar-session-status.is-completed { color: #4d6bfe; }
.wb-sidebar-session-title {
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
}
.wb-sidebar-session-remove {
  align-self: center;
  /* Right edge matches the group action: 4px inside the 2px row inset. */
  margin: 0 4px 0 2px;
}
.wb-sidebar-rail {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  margin: 4px auto;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
.wb-sidebar-rail:hover { background: color-mix(in srgb, currentColor 8%, transparent); }
.wb-sidebar-entry button:focus-visible,
.wb-sidebar-rail:focus-visible {
  outline: 2px solid #4d6bfe;
  outline-offset: 2px;
}
`

/**
 * Searchable workspace picker.
 *
 * Rendered into the conversation hero rather than the panel, so it defines its
 * own small token set and uses DSH's public theme aliases where they exist.
 * `Canvas`/`CanvasText` are the fallback that follows the browser's color
 * scheme when a host alias is absent.
 */
export const workspacePickerStyles: string = `
.wb-picker {
  position: fixed;
  z-index: 1100;
  display: flex;
  flex-direction: column;
  min-width: 0;
  max-width: 360px;
  padding: 4px;
  border: 0;
  border-radius: var(--dsw-radius-lg, 16px);
  background: var(--dsw-menu-surface-fill, var(--dsw-alias-bg-overlay, Canvas));
  backdrop-filter: var(--dsw-menu-backdrop-filter, none);
  color: var(--dsw-alias-label-primary, CanvasText);
  box-shadow: var(--dsw-elevation-prominent, 0 14px 44px rgba(0, 0, 0, .24));
  font: inherit;
  font-size: 13px;
  isolation: isolate;
  overflow: hidden;
}
.wb-picker * { box-sizing: border-box; }
.wb-picker-search { padding: 2px 2px 6px; }
.wb-picker-search input {
  width: 100%;
  min-height: 32px;
  padding: 5px 8px;
  border: 1px solid var(--dsw-alias-border-l2, color-mix(in srgb, currentColor 16%, transparent));
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-2, color-mix(in srgb, currentColor 5%, transparent));
  color: inherit;
  font: inherit;
  font-size: 13px;
  line-height: 20px;
  outline: none;
}
.wb-picker-search input::placeholder { color: var(--dsw-alias-label-tertiary, color-mix(in srgb, currentColor 48%, transparent)); }
.wb-picker-search input:focus-visible {
  border-color: var(--dsw-alias-state-business-primary, #4d6bfe);
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, #4d6bfe);
  outline-offset: 1px;
}
.wb-picker-list {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 0;
  min-height: 0;
  margin: 0;
  padding: 0;
  list-style: none;
  overflow: auto;
  overscroll-behavior: contain;
}
.wb-picker-option {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-width: 0;
  min-height: 34px;
  padding: 6px 8px;
  border-radius: var(--dsw-radius-md, 12px);
  color: var(--dsw-alias-label-primary, inherit);
  font-size: 13px;
  line-height: 20px;
  cursor: pointer;
}
.wb-picker-option[data-active="true"] {
  background: var(--dsw-alias-interactive-bg-hover, color-mix(in srgb, currentColor 8%, transparent));
}
.wb-picker-option-icon {
  display: inline-flex;
  flex: 0 0 14px;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  color: var(--dsw-alias-menu-icon, currentColor);
}
.wb-picker-option-title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.wb-picker-option[data-has-path="true"] .wb-picker-option-title {
  flex: 0 1 auto;
  max-width: 58%;
}
.wb-picker-option-path {
  flex: 1 1 0;
  min-width: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-tertiary, color-mix(in srgb, currentColor 48%, transparent));
  font-size: 11px;
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.wb-picker-option-check {
  flex: 0 0 auto;
  color: var(--dsw-alias-state-business-primary, #4d6bfe);
  font-size: 12px;
  font-weight: 700;
}
.wb-picker-status {
  padding: 8px;
  color: var(--dsw-alias-label-secondary, color-mix(in srgb, currentColor 58%, transparent));
  font-size: 12px;
  line-height: 18px;
  text-align: center;
}
.wb-picker-add {
  flex: 0 0 auto;
  margin-top: 4px;
  padding-top: 4px;
  border-top: 1px solid var(--dsw-alias-border-l1, color-mix(in srgb, currentColor 12%, transparent));
}
.wb-picker-add button {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-height: 34px;
  padding: 6px 8px;
  border: 0;
  border-radius: var(--dsw-radius-md, 12px);
  background: transparent;
  color: var(--dsw-alias-label-primary, inherit);
  font: inherit;
  font-size: 13px;
  line-height: 20px;
  text-align: left;
  cursor: pointer;
}
.wb-picker-add button:hover {
  background: var(--dsw-alias-interactive-bg-hover, color-mix(in srgb, currentColor 8%, transparent));
}
.wb-picker-add button:focus-visible {
  background: var(--dsw-alias-interactive-bg-hover, color-mix(in srgb, currentColor 8%, transparent));
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, #4d6bfe);
  outline-offset: 1px;
}
.wb-picker-add svg { color: var(--dsw-alias-menu-icon, currentColor); }

/* The reused add dialog is written against the panel's token names. */
.wb-picker-dialog-scope {
  --wb-border: color-mix(in srgb, currentColor 13%, transparent);
  --wb-muted: color-mix(in srgb, currentColor 60%, transparent);
  --wb-surface: color-mix(in srgb, currentColor 4%, transparent);
  --wb-accent: #4d6bfe;
  --wb-danger: #b42318;
}
.wb-picker-dialog-scope .wb-modal-backdrop { z-index: 1200; }
.wb-picker-dialog-scope button:focus-visible,
.wb-picker-dialog-scope input:focus-visible,
.wb-picker-dialog-scope select:focus-visible {
  outline: 2px solid var(--wb-accent);
  outline-offset: 2px;
}
.wb-picker-dialog-scope button:disabled { opacity: .5; cursor: not-allowed; }
`
