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
.wb-sidebar-group-toggle {
  display: flex;
  align-items: center;
  gap: 5px;
  width: 100%;
  padding: 0 3px;
  min-height: 24px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.wb-sidebar-group-toggle:hover { background: color-mix(in srgb, currentColor 9%, transparent); }
.wb-sidebar-group-toggle:focus-visible { outline-offset: -2px; }
.wb-sidebar-group-toggle .wb-group-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wb-sidebar-group-toggle[aria-expanded=false] svg { transform: rotate(-90deg); }
.wb-sidebar-group-toggle svg { flex: none; }
.wb-sidebar-group-toggle .wb-group-count { margin-inline-start: auto; font-variant-numeric: tabular-nums; }
.wb-sidebar-group:hover .wb-group-clear,
.wb-sidebar-group:focus-within .wb-group-clear { opacity: 1; }
@media (hover: none) { .wb-sidebar-group .wb-group-clear { opacity: 1; } }
`
