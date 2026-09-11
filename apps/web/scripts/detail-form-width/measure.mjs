/**
 * How wide does the «Ефекти» detail form actually want to be?
 *
 * `apps/web/vitest.config.ts` runs jsdom, which implements no CSS layout —
 * `scrollWidth`/`clientWidth`/`offsetWidth` are hardcoded `0` regardless of
 * styles — so no test in this repository can answer a width question. This
 * drives headless Chrome over CDP against `harness.html`, which carries the
 * app's REAL faces (served here straight out of `apps/web/public/fonts`) and
 * the REAL resolved metrics of `DataTable.tsx` (`px-3.5 py-2.5`,
 * `text-copy-sm` 15px, `text-copy-2xs` 13px, `text-label-sm` 10px at 0.14em)
 * and `HeroPortrait.tsx` (`h-7 w-12` = 28×48), on the real rows of match
 * 8978267656 with the lens on Doom.
 *
 * **`min-content` is the number that decides a layout.** A table does not
 * compress below it — it overflows its container. That is precisely how
 * three panels came to draw over each other in 07.1-06.4 (`bf0365f`), while
 * the acceptance criteria of the day stayed green.
 *
 * **Calibration, so the readings can be believed:** `calibControlShortNames`
 * measures today's shipped twelve-column table with the long unresolved creep
 * keys dropped, and reads 1070px against the 1054px the app itself measured
 * in a browser on 2026-09-06 — 1.5% apart. The harness measures the same
 * thing the screen does.
 *
 * Run: `node apps/web/scripts/detail-form-width/measure.mjs`
 * Prints one JSON object; writes nothing. Needs Chrome at `CHROME` below.
 *
 * When a class in `DataTable.tsx` or `HeroPortrait.tsx` changes, change it in
 * `harness.html` too — otherwise this measures a screen that no longer
 * exists. The Chrome profile is removed in `finally`: the 2026-09-06 driver
 * leaked 48 profiles / 1.7 GB and filled the disk.
 */
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";

const HERE = resolve(import.meta.dirname);
const PUBLIC = resolve(HERE, "..", "..", "public");
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const HTTP_PORT = 8123;
const CDP_PORT = 9333;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".woff2": "font/woff2",
};

function serve() {
  const server = createServer((req, res) => {
    const path = req.url.split("?")[0];
    const file = path.startsWith("/fonts/")
      ? join(PUBLIC, path)
      : join(HERE, path === "/" ? "harness.html" : path);
    try {
      const body = readFileSync(file);
      res.writeHead(200, {
        "content-type": MIME[extname(file)] ?? "application/octet-stream",
      });
      res.end(body);
    } catch {
      res.writeHead(404).end("no");
    }
  });
  return new Promise((r) =>
    server.listen(HTTP_PORT, "127.0.0.1", () => r(server)),
  );
}

async function getJson(path, method = "GET") {
  const res = await fetch(`http://127.0.0.1:${CDP_PORT}${path}`, { method });
  return res.json();
}

async function waitForChrome() {
  for (let i = 0; i < 100; i += 1) {
    try {
      return await getJson("/json/version");
    } catch {
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  throw new Error("chrome did not come up");
}

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    ws.addEventListener("message", (event) => {
      const msg = JSON.parse(event.data);
      const slot = this.pending.get(msg.id);
      if (slot) {
        this.pending.delete(msg.id);
        if (msg.error) {
          slot.reject(new Error(JSON.stringify(msg.error)));
        } else {
          slot.resolve(msg.result);
        }
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) =>
      this.pending.set(id, { resolve, reject }),
    );
  }
}

async function connect(url) {
  const ws = new WebSocket(url);
  await new Promise((r, j) => {
    ws.addEventListener("open", r, { once: true });
    ws.addEventListener("error", j, { once: true });
  });
  return new Cdp(ws);
}

/** Runs INSIDE the page. Returns the numbers the decision rests on. */
const PROBE = `(() => {
  const w = (id) => {
    const el = document.getElementById(id);
    return el ? Math.ceil(el.getBoundingClientRect().width) : null;
  };
  const box = (id) => {
    const el = document.getElementById(id);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { w: Math.round(r.width), sw: el.scrollWidth, cw: el.clientWidth };
  };
  // A header cell that is wider than the column it heads has been squeezed;
  // a cell whose scrollWidth exceeds its clientWidth is clipping its content.
  const clipping = (tableId) => {
    const t = document.getElementById(tableId);
    if (!t) return null;
    let clipped = 0, cells = 0;
    for (const c of t.querySelectorAll('th, td')) {
      cells += 1;
      if (c.scrollWidth > c.clientWidth + 1) clipped += 1;
    }
    return { cells, clipped };
  };
  // Do two side-by-side panels' contents draw over each other?
  const overlap = () => {
    const a = document.getElementById('l-enemy');
    const b = document.getElementById('l-ally');
    if (!a || !b) return null;
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
    return { enemyRight: Math.round(ra.right), allyLeft: Math.round(rb.left), overlaps: ra.right > rb.left + 1 };
  };
  const cols = (id) => {
    const t = document.getElementById(id);
    if (!t) return null;
    return [...t.querySelectorAll('thead th')].map((th) => Math.round(th.getBoundingClientRect().width));
  };
  return {
    viewport: { w: window.innerWidth, h: window.innerHeight },
    document: { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth },
    minContent: {
      controlTwelveColumn: w('t-control'),
      panelEnemy: w('t-enemy'),
      panelAlly: w('t-ally'),
      panelReceived: w('t-received'),
      panelEnemyNoKindChip: w('t-enemy-nokind'),
      panelEnemyNoKindNoCaster: w('t-enemy-nocaster'),
      calibControlShortNames: w('t-control-short'),
      calibPanelEnemyShortNames: w('t-enemy-short'),
      calibPanelAllyShortNames: w('t-ally-short'),
      canvasMetricsPanelEnemy: w('t-cm-enemy'),
      canvasMetricsPanelAlly: w('t-cm-ally'),
      oneCard: w('probe-card'),
      panelEnemyNoLensPortrait: w('t-enemy-nolens'),
      panelAllyNoLensPortrait: w('t-ally-nolens'),
    },
    columnsAtMinContent: {
      panelEnemy: cols('t-enemy'),
      panelEnemyNoLensPortrait: cols('t-enemy-nolens'),
      panelAlly: cols('t-ally'),
      panelReceived: cols('t-received'),
      controlTwelveColumn: cols('t-control'),
    },
    live: {
      container: box('live'),
      enemySlot: box('live-enemy'),
      allySlot: box('live-ally'),
      receivedSlot: box('live-received'),
      enemyTable: box('l-enemy'),
      allyTable: box('l-ally'),
      receivedTable: box('l-received'),
      clippingEnemy: clipping('l-enemy'),
      clippingAlly: clipping('l-ally'),
      clippingReceived: clipping('l-received'),
      overlap: overlap(),
    },
    stacked: {
      container: box('stack'),
      enemy: box('s-enemy'),
      ally: box('s-ally'),
      received: box('s-received'),
      clipEnemy: clipping('s-enemy'),
      clipAlly: clipping('s-ally'),
      clipReceived: clipping('s-received'),
    },
  };
})()`;

async function measure(cdp, width, height, liveWidth) {
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await cdp.send("Runtime.evaluate", {
    expression: `for (const id of ['live', 'stack']) document.getElementById(id).style.setProperty('--live', '${liveWidth}px'); document.fonts.ready.then(()=>1)`,
    awaitPromise: true,
  });
  await new Promise((r) => setTimeout(r, 250));
  const { result } = await cdp.send("Runtime.evaluate", {
    expression: PROBE,
    returnByValue: true,
  });
  return result.value;
}

const profile = mkdtempSync(join(tmpdir(), "dc-measure-"));
let chrome;
let server;
try {
  server = await serve();
  chrome = spawn(
    CHROME,
    [
      "--headless=new",
      `--remote-debugging-port=${CDP_PORT}`,
      `--user-data-dir=${profile}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-gpu",
      "--hide-scrollbars",
      "about:blank",
    ],
    { stdio: "ignore" },
  );

  await waitForChrome();
  const target = await getJson(
    `/json/new?http://127.0.0.1:${HTTP_PORT}/harness.html`,
    "PUT",
  );
  const cdp = await connect(target.webSocketDebuggerUrl);
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await new Promise((r) => setTimeout(r, 1200));

  const out = {
    at: new Date().toISOString(),
    1000: await measure(cdp, 1000, 900, 1000),
    390: await measure(cdp, 390, 844, 358),
    1280: await measure(cdp, 1280, 900, 1216),
  };
  console.log(JSON.stringify(out, null, 2));
} finally {
  chrome?.kill();
  server?.close();
  await new Promise((r) => setTimeout(r, 400));
  try {
    rmSync(profile, {
      recursive: true,
      force: true,
      maxRetries: 10,
      retryDelay: 300,
    });
  } catch {
    /* Windows holds the profile; swept separately */
  }
}
