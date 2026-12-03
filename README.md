# Network Atlas

The Network Atlas is a network register with the analysis worked out from it: sites, subnets, hosts and devices in trust columns, segmentation and a reach matrix, attack paths and chokepoints, credentials, sensor coverage and deception, the network and data flow diagrams an assessor asks for under PCI DSS 1.2.3 and 1.2.4, imports from scanners, firewalls and cloud exports, and seeded attacker runs.

## Open it

Download `index.html` and open it in a browser. That is the whole atlas: one file of 902 KB with its code, styles and fonts inside, so it needs no install, no server and no internet connection. It opens on a sample register; start your own from the Data sheet or the forms.

## Where your data lives

Nowhere, unless you choose. With **Keep in this browser** off (the switch at the foot of the page, off to start with) the register lives in memory only: a refresh or closing the page starts again from the sample, and the browser asks first if you have work that would be lost. Switched on, the register and its revisions are kept in this browser on this computer, so a refresh or a later visit picks them up; switching it off again removes them.

**Save revision** records a numbered revision with its change list, sealed with SHA-256 over the register and the seal before it. The Revisions sheet re-checks the chain, and any revision can be restored. The register itself is JSON. **Import JSON**, on the bar at the top of every sheet, opens a saved register (it is checked first, and stays unsaved until you save); **Export JSON file** on the Data sheet saves one. You can also edit or paste the JSON on the Data sheet and press **Apply**; until you do, the bar at the top says the JSON is not applied yet.

The page makes no network requests at all. Its Content Security Policy bars them, so a register you load cannot send anything anywhere either. Kept or not, the data never leaves the browser, so export the register as JSON before you clear your browser's data or move to another machine. With keeping on, **Start again from the sample**, at the foot of the page, forgets what this browser holds for this atlas.

Reports export as print-ready HTML (open it and print to PDF), and the registers and analyses as CSV and JSON.

## Build it from source

`index.html` is built from `src/` (65 files, React and TypeScript). With Node 20 or later:

```sh
git clone https://github.com/timb-holdings/network-atlas.git && cd network-atlas
npm install
npm run build      # type check, Vite build, then scripts/inline.mjs folds it into index.html
npm run dev        # the same atlas with live reload, at http://localhost:5173
```

`src/api.ts` is the browser backend: where the atlas would ask a server to load, save, seal or export, it does so in the browser. `src/store.ts` keeps the register in IndexedDB, or localStorage where IndexedDB is not available.

## Licence

MIT, see `LICENSE`. Third-party notices are in `THIRD-PARTY.md`.
