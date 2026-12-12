export const sidebarGroupStyles = `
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
