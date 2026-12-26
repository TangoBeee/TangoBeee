// the waggle dance: how bees tell each other where to go, used here to point at projects.
//
//   comb      one cell per day, today in the middle, spiralling out through the last year
//   honey     days with contributions; more contributions = richer honey
//   flowers   the day each project was last pushed to
//   dance     the straight run points at the flower, and lasts longer the further away it is
const USER = "TangoBeee";
const PROJECTS = [
  { repo: "OpenFall", name: "Openfall" },
  { repo: "kivel", name: "Kivel" },
  { repo: "servus", name: "Servus" },
  { repo: "termoot", name: "Termoot" },
];
const DAY = 86400000;
const REFRESH = 10 * 60000;
const W = 880, H = 520, CX = 590, CY = 260; // canvas, centre of the comb
const S = 24;                               // distance between neighbouring cells
const FONT = "ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";
const THEMES = {
  light: { ink: "#1F2328", muted: "#656D76", honey: "#E69A00", flower: "#6F42E0", wing: "#57606A" },
  dark: { ink: "#E6EDF3", muted: "#8B949E", honey: "#FFB81C", flower: "#B9A2FF", wing: "#E6EDF3" },
};

// ======================================================================================
// live data: public GitHub activity, remembered so a rate limit never blanks the comb
// ======================================================================================
async function get(url, token) {
  const headers = { "user-agent": "tangobee-art" };
  if (token) headers.authorization = `Bearer ${token}`;
  const r = await fetch(url, { headers });
  if (!r.ok) throw new Error(`${url} ${r.status}`);
  return r;
}

async function contributions() {
  const html = await (await get(`https://github.com/users/${USER}/contributions`)).text();
  const days = {};
  for (const [tag] of html.matchAll(/<td[^>]*data-date=[^>]*>/g)) {
    const date = tag.match(/data-date="([\d-]+)"/), level = tag.match(/data-level="(\d)"/);
    if (date && level) days[date[1]] = +level[1];
  }
  if (Object.keys(days).length < 300) throw new Error("no contribution calendar");
  return days;
}

async function pushes(token) {
  const repos = await (await get(`https://api.github.com/users/${USER}/repos?per_page=100&sort=pushed`, token)).json();
  return Object.fromEntries(repos.map((r) => [r.name, r.pushed_at]));
}

// `store` is anything with async recall() / remember(value)
export async function hive(store, token) {
  const old = (await store.recall()) || {};
  if (old.days && old.pushed && Date.now() - old.at < REFRESH) return old;
  const [days, pushed] = await Promise.all([contributions().catch(() => old.days), pushes(token).catch(() => old.pushed)]);
  const fresh = { days, pushed, at: Date.now() };
  if (days || pushed) await store.remember(fresh);
  return fresh;
}

// ======================================================================================
// the comb
// ======================================================================================
// cell n of a hexagonal spiral, starting at the upper left corner and turning clockwise
function cell(n) {
  if (n === 0) return [0, 0];
  let ring = 1;
  while (3 * ring * (ring + 1) < n) ring++;
  const k = n - 3 * ring * (ring - 1) - 1, side = Math.floor(k / ring), t = (k % ring) / ring;
  const corner = (i) => {
    const a = ((i * 60 - 120) * Math.PI) / 180;
    return [Math.cos(a) * ring * S, Math.sin(a) * ring * S];
  };
  const [ax, ay] = corner(side), [bx, by] = corner(side + 1);
  return [ax + (bx - ax) * t, ay + (by - ay) * t];
}

const hex = (r) => "M" + Array.from({ length: 6 }, (_, i) => {
  const a = ((i * 60 - 90) * Math.PI) / 180;
  return `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
}).join("L") + "Z";

const ago = (n) => (n === 0 ? "today" : n === 1 ? "yesterday" : n < 60 ? `${n} days ago` : `${Math.round(n / 30.44)} months ago`);

// ======================================================================================
// the choreography: one looping track of [time, x, y, heading] through every project
// ======================================================================================
function choreograph(targets) {
  const track = [];
  let t = 0, turn = 0;
  const key = (x, y, deg) => {
    while (deg - turn > 180) deg -= 360;
    while (deg - turn < -180) deg += 360;
    track.push([t, x, y, (turn = deg)]);
  };
  const bez = (a, b, c, d, u) => {
    const v = 1 - u;
    return a * v * v * v + 3 * b * v * v * u + 3 * c * v * u * u + d * u * u * u;
  };

  for (const g of targets) {
    const dist = Math.hypot(g.x, g.y) || 1, far = dist / (11 * S);
    const dx = g.dist ? g.x / dist : 0, dy = g.dist ? g.y / dist : -1;
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    const len = 34 + far * 62, wide = 24 + far * 16, run = 1.1 + far * 1.7;
    g.start = t;
    key(0, 0, turn);
    t += 0.55;
    key(0, 0, deg);
    for (const side of [1, -1]) {
      // the run: straight at the flower, shaking about seven times a second
      const wags = Math.round(run * 7) * 2;
      for (let i = 1; i <= wags; i++) {
        t += run / wags;
        key(dx * len * (i / wags), dy * len * (i / wags), deg + (i === wags ? 0 : i % 2 ? 13 : -13));
      }
      // the return: loop back to the start, alternating sides, for a figure of eight
      const at = (f, s) => [dx * f - dy * s * side, dy * f + dx * s * side];
      const mid = len / 2, bow = len * 0.32;
      const legs = [
        [at(len, 0), at(len + bow, 0), at(mid + bow, wide), at(mid, wide)],
        [at(mid, wide), at(mid - bow, wide), at(-bow, 0), at(0, 0)],
      ];
      for (const [a, b, c, d] of legs) for (let i = 1; i <= 8; i++) {
        const u = i / 8, e = u - 0.01, p = (k, q) => bez(a[k], b[k], c[k], d[k], q);
        t += 0.085;
        key(p(0, u), p(1, u), (Math.atan2(p(1, u) - p(1, e), p(0, u) - p(0, e)) * 180) / Math.PI);
      }
    }
    g.end = t;
  }
  return { track, total: t };
}

// ======================================================================================
// the drawing
// ======================================================================================
const petals = Array.from({ length: 6 }, (_, i) => `<ellipse cx="5.4" rx="4" ry="2.7" transform="rotate(${i * 60 - 90})"/>`).join("");

const bee = (wing) => `<g transform="scale(1.6)">
  <g fill="${wing}" fill-opacity=".5" stroke="${wing}" stroke-width=".6"><ellipse cx="-3" cy="-7" rx="8" ry="3.4" transform="rotate(28 -3 -7)"/><ellipse cx="-3" cy="7" rx="8" ry="3.4" transform="rotate(-28 -3 7)"/></g>
  <path d="M12 -1.5q3 -1 4.5 -4M12 1.5q3 1 4.5 4" fill="none" stroke="${wing}" stroke-width="1"/>
  <ellipse cx="-4" rx="9.5" ry="5.4" fill="#FFC93C" stroke="#2A1A00" stroke-width="1.2"/>
  <path d="M-8.5 -4.4v8.8M-4.8 -5.1v10.2M-1.1 -4.9v9.8" stroke="#2A1A00" stroke-width="2"/>
  <circle cx="4.6" r="4.6" fill="#8A5A00" stroke="#2A1A00" stroke-width="1.2"/><circle cx="10" r="3.3" fill="#2A1A00" stroke="${wing}" stroke-width=".7"/></g>`;

export function dance({ days, pushed }, theme) {
  const { ink, muted, honey, flower, wing } = THEMES[theme];
  const today = Math.floor(Date.now() / DAY);
  const daysAgo = (date) => Math.max(0, today - Math.floor(Date.parse(date) / DAY));

  const cells = Object.entries(days).filter(([d]) => Date.parse(d) / DAY <= today).map(([d, level]) => ({ n: daysAgo(d), level }));
  const edge = Math.max(...cells.map((c) => c.n));
  const comb = cells.map(({ n, level }) => {
    const [x, y] = cell(n);
    const look = level ? `fill="${honey}" fill-opacity="${[0, 0.4, 0.6, 0.8, 1][level]}"` : `fill="none" stroke="${ink}" stroke-opacity=".16"`;
    // honey pours outwards from today when the image loads
    const pour = level ? `<animate attributeName="opacity" values="0;0;1" keyTimes="0;${(n / edge * 0.7).toFixed(3)};1" dur="${(0.6 + n / edge * 1.4).toFixed(2)}s"/>` : "";
    return `<use href="#c" x="${x.toFixed(1)}" y="${y.toFixed(1)}" ${look}>${pour}</use>`;
  }).join("");

  // projects still inside the comb, most recent first
  const targets = PROJECTS.filter((p) => pushed?.[p.repo] && daysAgo(pushed[p.repo]) <= edge)
    .map((p) => { const n = daysAgo(pushed[p.repo]), [x, y] = cell(n); return { ...p, n, x, y, dist: Math.hypot(x, y) }; })
    .sort((a, b) => a.n - b.n);

  const { track, total } = choreograph(targets);
  const T = `${total.toFixed(2)}s`;
  const times = track.map(([t]) => (t / total).toFixed(5)).join(";");
  const during = (g, on) => {
    const k = [0, g.start + 0.01, g.start + 0.4, g.end - 0.3, g.end - 0.01, total].map((t) => (t / total).toFixed(5)).join(";");
    return `<animate attributeName="opacity" values="0;0;${on};${on};0;0" keyTimes="${k}" dur="${T}" repeatCount="indefinite"/>`;
  };

  const ray = (g) => `<path d="M0 0L${g.x.toFixed(1)} ${g.y.toFixed(1)}" stroke="${flower}" stroke-width="1.6" stroke-dasharray="1 6"/><circle cx="${g.x.toFixed(1)}" cy="${g.y.toFixed(1)}" r="16" stroke="${flower}" stroke-width="1.6"/>`;
  const flowers = targets.map((g) => `<g transform="translate(${g.x.toFixed(1)} ${g.y.toFixed(1)})"><g fill="${flower}">${petals}</g><circle r="2.5" fill="${honey}"/></g>`).join("");
  const rays = targets.map((g) => `<g opacity="0">${ray(g)}${during(g, 1)}</g>`).join("");

  const top = 176, gap = 56;
  const list = targets.map((g, i) => {
    const y = top + i * gap;
    return `<text x="40" y="${y}" font-size="20" fill="${ink}">${g.name}</text>
<text x="40" y="${y + 20}" font-size="13" fill="${muted}">${ago(g.n)}</text>
<g class="live" opacity="0"><path d="M26 ${y - 15}v36" stroke="${flower}" stroke-width="3"/><text x="40" y="${y}" font-size="20" fill="${flower}">${g.name}</text>${during(g, 1)}</g>`;
  }).join("");

  const first = targets[0];
  const dancer = first ? `<g class="live">${rays}<g><animateTransform attributeName="transform" type="translate" dur="${T}" repeatCount="indefinite" keyTimes="${times}" values="${track.map(([, x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(";")}"/>
<g><animateTransform attributeName="transform" type="rotate" dur="${T}" repeatCount="indefinite" keyTimes="${times}" values="${track.map(([, , , a]) => a.toFixed(1)).join(";")}"/>${bee(wing)}</g></g></g>
<g class="still">${bee(wing)}</g>` : bee(wing);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}" fill="none" stroke-linecap="round" stroke-linejoin="round">
<style>.still{display:none}@media (prefers-reduced-motion:reduce){.live{display:none}.still{display:inline}}</style>
<defs><path id="c" d="${hex(S / Math.sqrt(3) - 1.6)}"/></defs>
<text x="40" y="78" font-size="34" font-weight="600" fill="${ink}">TangoBee</text>
<text x="40" y="104" font-size="14" fill="${muted}">dancing directions to</text>
${list}
<g font-size="13" fill="${muted}">
<use href="#c" x="50" y="436" fill="none" stroke="${ink}" stroke-opacity=".4"/><text x="72" y="441">a day, today in the middle</text>
<use href="#c" x="50" y="464" fill="${honey}"/><text x="72" y="469">a day I contributed</text>
<g transform="translate(50 492)"><g fill="${flower}">${petals}</g><circle r="2.5" fill="${honey}"/></g><text x="72" y="497">a project's last push</text>
</g>
<g transform="translate(${CX} ${CY})">${comb}${flowers}${dancer}</g>
</svg>`;
}
