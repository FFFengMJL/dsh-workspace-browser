export const sidebarGroupStyles = `
.wb-root.wb-recent-layer { position: fixed; inset: 0; margin: 0; padding: 0; width: 100%; height: 100%; border: none; background: transparent; z-index: 1200; }
.wb-sidebar-sessions-head { container: wb-head / inline-size; gap: 5px; flex-wrap: wrap; }
.wb-sidebar-sessions-head .wb-history { margin-inline-start: auto; gap: 4px; white-space: nowrap; }
@container wb-head (max-width: 216px) { .wb-history span { display: none; } }
.wb-shortcut-anchor { display: flex; flex: none; }
.wb-sidebar-sessions-head .wb-shortcut-button {
  display: inline-flex; align-items: center; justify-content: center;
  font: inherit; font-size: 12px; background: transparent; color: inherit;
  cursor: pointer; border: none; padding: 4px; border-radius: 5px; min-height: 24px;
}
.wb-sidebar-sessions-head .wb-shortcut-button:is(:hover, [aria-expanded=true]) { background: color-mix(in srgb, currentColor 12%, transparent); }
.wb-shortcut-menu {
  position: fixed; inset: auto; margin: 0; z-index: 1000;
  width: min(196px, calc(100vw - 12px)); box-sizing: border-box; padding: 5px;
  overflow-y: auto; overscroll-behavior: contain; color: CanvasText; background: Canvas;
  border: 1px solid color-mix(in srgb, currentColor 14%, transparent);
  border-radius: 11px; box-shadow: 0 8px 28px rgb(0 0 0 / 22%);
}
.wb-shortcut-menu [role=separator] { margin: 4px 6px; height: 1px; background: color-mix(in srgb, currentColor 12%, transparent); }
.wb-shortcut-menu button {
  display: flex; align-items: center; gap: 10px; width: 100%; min-height: 34px;
  padding: 6px 10px; border: none; border-radius: 7px; font: inherit; font-size: 13px;
  color: inherit; background: transparent; cursor: pointer; text-align: left;
}
.wb-shortcut-menu button:is(:hover,:focus-visible):enabled { background: color-mix(in srgb, currentColor 10%, transparent); outline-offset: -2px; }
.wb-shortcut-menu button:disabled { opacity: .45; cursor: not-allowed; }
.wb-shortcut-menu svg { flex: none; opacity: .8; }
.wb-sidebar-launch, .wb-sidebar-group-title { display: flex; align-items: center; gap: 4px; }
.wb-sidebar-launch .wb-sidebar-entry-primary { flex: 1; min-width: 0; }
.wb-sidebar-launch .wb-sidebar-entry-primary span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wb-sidebar-launch .wb-sidebar-entry-primary svg { flex: none; }
.wb-pending-count {
  border: 1px solid color-mix(in srgb, #dc9821 55%, transparent); border-radius: 99px;
  background: color-mix(in srgb, #dc9821 18%, transparent); color: inherit; font: inherit;
  font-size: 12px; font-weight: 600; min-width: 24px; min-height: 24px; margin-right: 6px; cursor: pointer;
}
.wb-pending-count:hover { background: color-mix(in srgb, #dc9821 32%, transparent); }
.wb-sidebar-group-toggle, button.wb-group-label {
  display: flex;
  align-items: center;
  gap: 5px;
  justify-content: center;
  padding: 0 3px;
  min-height: 24px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.wb-sidebar-group-toggle { flex: 0 0 24px; }
.wb-sidebar-group-toggle:hover, button.wb-group-label:hover { background: color-mix(in srgb, currentColor 9%, transparent); }
.wb-sidebar-group-toggle:focus-visible, button.wb-group-label:focus-visible { outline-offset: -2px; }
.wb-sidebar-group-title .wb-group-label { flex: 1 1 0; display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: left; }
button.wb-group-label:hover { text-decoration: underline; }
.wb-sidebar-group-toggle[aria-expanded=false] svg { transform: rotate(-90deg); }
.wb-sidebar-group-toggle svg { flex: none; }
.wb-sidebar-group-title .wb-group-count { flex: 0 0 3ch; text-align: right; font-variant-numeric: tabular-nums; }
.wb-sidebar-group:hover .wb-group-clear,
.wb-sidebar-group:focus-within .wb-group-clear { opacity: 1; }
@media (hover: none) { .wb-sidebar-group .wb-group-clear { opacity: 1; } }
`
