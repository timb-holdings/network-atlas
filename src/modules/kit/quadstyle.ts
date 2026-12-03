// The quadrant chart's styles, carried with the chart so the printed report has them too.
export const QUAD_CSS = `.quad .qz { fill: transparent; }
.quad .qz-act { fill: var(--warn); opacity: .06; }
.quad .qz-good { fill: var(--g); opacity: .07; }
.quad .gl { stroke: var(--rule); stroke-width: .5; opacity: .6; }
.quad .qsplit { stroke: var(--ink2); stroke-width: 1; stroke-dasharray: 4 3; }
.quad .qname { font-size: 10px; letter-spacing: .12em; font-weight: 600; fill: var(--ink) !important; }
.quad .qnote { font-size: 10px; fill: var(--muted) !important; }
.quad .qpt { cursor: pointer; outline: none; }
.quad .qpt circle { fill: currentColor; fill-opacity: .78; stroke: var(--bg); stroke-width: 1.2; }
.quad .qpt .qid { font-size: 10px; fill: var(--ink2) !important; paint-order: stroke; stroke: var(--bg); stroke-width: 3px; stroke-linejoin: round; }
.quad .qpt:hover circle, .quad .qpt:focus-visible circle { fill-opacity: 1; stroke: var(--ink); stroke-width: 1.5; }
.quad .qpt:focus-visible .qid { fill: var(--ink) !important; font-weight: 600; }`;
