// the cat clock: you can tell the time from a cat's eyes.
// Pupils are slits at noon and round at midnight, and the sky behind follows the hour.
// Contributing on GitHub feeds it. Every empty day it gets thinner and scruffier, and a
// streak nurses it back to health. A real cat lasts about two weeks without food, so after
// that it leaves, and comes back with the next contribution.
const W = 880, H = 440, LOOP = 12;
const OFFSET = 330; // minutes ahead of UTC
const FUR = "#15131A", CREAM = "#FFF4DC";
const FONT = "ui-rounded,'SF Pro Rounded','Segoe UI',system-ui,-apple-system,Roboto,sans-serif";

// sky by hour: [from, background, text, eyes]
const SKIES = [
  [0, "#4A46A8", CREAM, "#FFD84D"],
  [5, "#F58A7B", FUR, "#FFE9A8"],
  [8, "#FFC23D", FUR, "#B9E769"],
  [16, "#FF8A4C", FUR, "#FFE48A"],
  [19, "#4A46A8", CREAM, "#FFD84D"],
];

// where the bee is: [seconds, x, y]. At 9.6s it gets too close and the paw comes out.
const FLIGHT = [[0, 480, 62], [1.5, 610, 46], [3, 755, 48], [4.2, 832, 135], [5.4, 705, 112], [6.8, 565, 58], [8, 425, 120], [9, 388, 196], [9.6, 392, 206], [10.1, 425, 70], [12, 480, 62]];

function flight(n = 96) {
  const P = FLIGHT, out = [];
  for (let k = 0; k <= n; k++) {
    const t = (k / n) * LOOP;
    let i = 0;
    while (i < P.length - 2 && P[i + 1][0] < t) i++;
    const u = (t - P[i][0]) / (P[i + 1][0] - P[i][0]), e = u * u * (3 - 2 * u);
    const at = (c) => P[i][c] + (P[i + 1][c] - P[i][c]) * (0.5 * e + 0.5 * u);
    out.push([at(1), at(2) + Math.sin((k / n) * Math.PI * 2 * 9) * 5]);
  }
  return out;
}

const loop = (attr, extra, values, times) =>
  `<animate${attr === "transform" ? "Transform" : ""} attributeName="${attr}" ${extra} values="${values.join(";")}"${times ? ` keyTimes="${times.map((t) => (t / LOOP).toFixed(4)).join(";")}"` : ""} dur="${LOOP}s" repeatCount="indefinite"/>`;
const move = (pts, times) => loop("transform", `type="translate"`, pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`), times);

// Replays the contribution calendar one day at a time: { health 0..1, streak, gap }.
// About ten empty days take a healthy cat to starving; four or five busy ones bring it back.
export function raise(days, now = Date.now()) {
  const today = new Date(now).toISOString().slice(0, 10);
  let health = 0.5, streak = 0, gap = 0;
  for (const [date, level] of Object.entries(days).sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (date > today) break;
    if (level) { health += 0.12 + level * 0.04; streak++; gap = 0; }
    else if (date === today) gap++; // today isn't over yet, so it costs nothing
    else { health -= 0.1; streak = 0; gap++; }
    health = Math.min(1, Math.max(0, health));
  }
  return { health, streak, gap };
}

export async function contributions() {
  const r = await fetch("https://github.com/users/TangoBeee/contributions", { headers: { "user-agent": "tangobee-art" } });
  if (!r.ok) throw new Error(`github ${r.status}`);
  const days = {};
  for (const [tag] of (await r.text()).matchAll(/<td[^>]*data-date=[^>]*>/g)) {
    const date = tag.match(/data-date="([\d-]+)"/), level = tag.match(/data-level="(\d)"/);
    if (date && level) days[date[1]] = +level[1];
  }
  if (Object.keys(days).length < 300) throw new Error("no contribution calendar");
  return days;
}

// what the cat has to say, three short lines each; a new one every ten minutes
const SAYS = {
  happy: [["There’s no", "better time", "than meow."], ["Purring in", "production", "right meow."], ["Ship it.", "Nap. Then", "ship again."]],
  peckish: [["Is it snack", "time right", "meow?"], ["My bowl is", "half empty.", "Just saying."], ["One commit", "wouldn’t", "hurt."]],
  hungry: [["Feed me a", "commit.", "Right meow."], ["I can see", "the bottom", "of my bowl."], ["Is git push", "broken, or", "is it you?"]],
  starving: [["This is life", "number", "nine."], ["Tell the", "bee I was", "brave."], ["Even a typo", "fix would", "do."]],
  gone: [["Gone to find", "someone who", "commits."], ["The cat left.", "The bee is", "in charge."], ["Will return", "for fresh", "commits."]],
  recovering: [["Feeling", "better right", "meow."], ["Food! Do", "that again", "tomorrow."], ["Not dead.", "Just a bit", "fluffy."]],
};

const feeling = ({ health, streak, gap }) =>
  gap > 14 ? "gone" : health > 0.75 ? "happy" : streak && health < 0.5 ? "recovering" : health > 0.5 ? "peckish" : health > 0.2 ? "hungry" : "starving";

function mood({ streak, gap }) {
  return streak > 1 ? `${streak}-day streak` : gap === 0 ? "fed today" : gap === 1 ? "fed yesterday" : `last fed ${gap} days ago`;
}

const STARS = [[352, 58], [398, 24], [560, 104], [655, 82], [700, 26], [520, 30], [842, 190], [858, 262], [366, 168], [372, 300], [822, 20], [232, 300], [300, 330], [120, 262], [24, 230]];

// what's left when the cat has gone: bowl, fish bone, half an apple, and paw prints leading away
function leftovers(sky) {
  const prints = Array.from({ length: 7 }, (_, i) => `<g transform="translate(${668 + i * 33} ${(i % 2 ? 276 : 292) - i * 2}) rotate(82) scale(${(1 - i * 0.05).toFixed(2)})" opacity="${(0.6 - i * 0.05).toFixed(2)}"><animate attributeName="opacity" values="0;0;${(0.6 - i * 0.05).toFixed(2)}" keyTimes="0;.8;1" dur="${(0.6 + i * 0.35).toFixed(2)}s"/><ellipse cy="3" rx="7" ry="5.5"/><circle cx="-7.5" cy="-5" r="2.7"/><circle cx="-2.7" cy="-8.5" r="2.7"/><circle cx="2.7" cy="-8.5" r="2.7"/><circle cx="7.5" cy="-5" r="2.7"/></g>`).join("");
  const ribs = [[-34, 25], [-14, 23], [6, 19], [25, 14]].map(([x, l]) => `M${x + 5} ${-l}Q${x - 5} 0 ${x + 5} ${l}`).join("");
  return `<rect y="250" width="${W}" height="190" fill="${FUR}" fill-opacity=".16"/>
<g fill="${FUR}">${prints}</g>
<ellipse cx="530" cy="357" rx="122" ry="13" fill="${FUR}" fill-opacity=".25"/>
<path d="M436 268L412 338Q409 356 428 356H632Q651 356 648 338L624 268Z" fill="${FUR}"/>
<ellipse cx="530" cy="268" rx="94" ry="20" fill="${FUR}" stroke="${CREAM}" stroke-width="4"/><ellipse cx="530" cy="272" rx="74" ry="11" fill="${sky}" fill-opacity=".3"/>
<text x="530" y="329" text-anchor="middle" fill="${CREAM}" font-size="32" font-weight="800" letter-spacing="3">MEOW</text>
<g transform="translate(610 398) rotate(-7)"><g stroke="${CREAM}" stroke-width="6"><path d="M-62 0H48"/><path d="${ribs}" stroke-width="5"/></g>
<path d="M-54 -23Q-90 -22 -108 2Q-88 24 -54 23Q-46 0 -54 -23Z" fill="${CREAM}"/><path d="M46 0L74 -22Q67 0 74 22Z" fill="${CREAM}" stroke="${CREAM}" stroke-width="4"/>
<path d="M-85 -9l10 10M-75 -9l-10 10M-101 7l12 2" stroke="${FUR}" stroke-width="3"/></g>
<ellipse cx="778" cy="397" rx="42" ry="7" fill="${FUR}" fill-opacity=".25"/>
<g transform="translate(778 352) rotate(9)"><path d="M-36 -22Q-34 -42 -14 -40Q0 -35 14 -40Q34 -42 36 -22Q26 -20 20 -12Q10 0 20 14Q26 20 31 23Q22 44 8 42Q0 39 -8 42Q-22 44 -31 23Q-20 18 -17 8Q-12 0 -20 -12Q-28 -20 -36 -22Z" fill="#D93A3A"/>
<path d="M-31 -20Q0 -27 31 -20Q22 -17 16 -10Q7 0 16 13Q21 19 27 22Q0 30 -27 22Q-16 17 -13 8Q-9 0 -16 -10Q-22 -17 -31 -20Z" fill="${CREAM}"/>
<path d="M-3 -3q-4 8 1 11q3 -5 -1 -11ZM5 1q-2 7 1 10q4 -5 -1 -10Z" fill="${FUR}"/><path d="M0 -37Q0 -50 8 -57" stroke="${FUR}" stroke-width="4"/><path d="M4 -48Q18 -62 30 -52Q18 -40 4 -48Z" fill="#4E9A51"/></g>`;
}

function heavens(night, moon, floor) {
  if (!night) return `<circle cx="836" cy="54" r="92" fill="#fff" fill-opacity=".16"/><circle cx="836" cy="54" r="54" fill="#fff" fill-opacity=".4"/>`;
  const stars = STARS.filter(([, y]) => y < floor).map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1.6 : 2.6}"><animate attributeName="opacity" values="1;.25;1" dur="${3 + (i % 4)}s" begin="-${i}s" repeatCount="indefinite"/></circle>`).join("");
  const { phase, lit } = moon, R = 30, tx = Math.abs(1 - 2 * lit) * R, waxing = phase < 0.5;
  const outer = waxing ? 1 : 0, inner = lit > 0.5 ? outer : 1 - outer;
  return `<g fill="${CREAM}">${stars}<circle cx="826" cy="64" r="${R}" fill-opacity=".16"/><path d="M826 ${64 - R}A${R} ${R} 0 0 ${outer} 826 ${64 + R}A${tx.toFixed(2)} ${R} 0 0 ${inner} 826 ${64 - R}Z"/></g>`;
}

const mix = (a, b, t) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");

export function cat({ now = Date.now(), days, moon }) {
  const life = days ? raise(days, now) : null;
  const feels = life ? feeling(life) : "happy", lines = SAYS[feels], gone = feels === "gone", says = lines[Math.floor(now / 600000) % lines.length];
  const h = life ? life.health : 1, ill = 1 - h;
  const by = (starving, healthy) => +(starving + (healthy - starving) * h).toFixed(1);
  const fur = mix(FUR, "#45414B", ill * 0.75), pink = mix("#E88A93", "#A98288", ill);
  const local = new Date(now + OFFSET * 60000);
  const hour = local.getUTCHours() + local.getUTCMinutes() / 60;
  const [, sky, text, bright] = SKIES.findLast(([from]) => hour >= from);
  const iris = mix(bright, "#C9C3A5", ill * 0.7);
  const dark = (1 + Math.cos((hour / 24) * 2 * Math.PI)) / 2; // 0 at noon, 1 at midnight
  const pupil = 5 + dark * 27;

  const bee = flight();
  const eye = (x, y) => {
    const look = bee.map(([bx, by]) => { const d = Math.hypot(bx - x, by - y); return [((bx - x) / d) * 15, ((by - y) / d) * 11]; });
    const lid = [48, 48, 3, 48, 48, 3, 48, 48], at = [0, 2.3, 2.4, 2.55, 6.9, 7, 7.15, 12];
    const shape = `<ellipse cx="${x}" cy="${y}" rx="52" ry="48">${loop("ry", "", lid, at)}</ellipse>`;
    return `<clipPath id="e${x}">${shape}</clipPath><g clip-path="url(#e${x})"><circle cx="${x}" cy="${y}" r="54" fill="${iris}"/>
<g transform="translate(${look[0].map((v) => v.toFixed(1)).join(" ")})">${move(look)}<ellipse cx="${x}" cy="${y}" rx="${pupil.toFixed(1)}" ry="34" fill="${FUR}"/><circle cx="${x + 13}" cy="${y - 16}" r="7" fill="#fff"/></g></g>
<path d="M${x - 60} ${y - 60}h120v${x < 610 ? by(44, 0) : by(66, 0)}L${x - 60} ${y - 60 + (x < 610 ? by(66, 0) : by(44, 0))}Z" fill="${fur}"/>
<path d="M${x - 34} ${y + 54}q34 ${by(18, 6)} 68 0" stroke="${pink}" stroke-width="3" opacity="${(ill * 0.8).toFixed(2)}"/>`;
  };

  // the clock keeps ticking for an hour after the image loads
  const wait = 60 - local.getUTCSeconds();
  const clock = Array.from({ length: 60 }, (_, i) => {
    const t = new Date(local.getTime() + i * 60000).toISOString().slice(11, 16);
    const on = i ? `<set attributeName="visibility" to="visible" begin="${wait + (i - 1) * 60}s" dur="60s"/>` : `<set attributeName="visibility" to="hidden" begin="${wait}s"/>`;
    return `<text x="48" y="362" visibility="${i ? "hidden" : "visible"}">${t}${on}</text>`;
  }).join("");

  // half the head, mirrored for the other side. Hollow cheeks and a thin neck when starving.
  const half = `M-1 146H0Q70 146 128 180C${by(146, 172)} 205 ${by(142, 194)} 240 ${by(142, 194)} ${by(285, 300)}C${by(142, 194)} ${by(322, 340)} ${by(88, 197)} ${by(345, 360)} ${by(68, 197)} ${by(388, 385)}C${by(46, 197)} 410 ${by(44, 190)} 430 ${by(100, 186)} 460H-1Z`;
  const side = (flip, t) => `<g transform="translate(610 0) scale(${flip} 1)"><path d="${half}" fill="${fur}"/>
<g transform="rotate(${by(20, 0)} 110 185)"><g>${loop("transform", `type="rotate"`, [0, 0, 7, 0, 7, 0, 0].map((a) => `${a} 110 190`), [0, t, t + 0.1, t + 0.2, t + 0.3, t + 0.42, LOOP])}
<path d="M${by(140, 172)} 240L180 92Q179 70 160 82L54 172Z" fill="${fur}"/><path d="M155 176L159 114L108 158Z" fill="${pink}"/>${h < 0.35 && flip > 0 ? `<path d="M186 118L166 128L184 142Z" fill="${sky}"/>` : ""}</g></g>
${h < 0.65 ? `<g fill="${fur}" transform="translate(${by(136, 188)} 262)"><path d="M-8 -26L${by(20, 4)} -16L-4 -8L${by(24, 4)} 6L-4 12L${by(16, 3)} 28L-12 30Z"/></g>` : ""}
<g stroke="${CREAM}" stroke-width="2.5" stroke-opacity="${by(0.6, 1)}"><path d="M${by(62, 110)} 356Q${by(110, 150)} ${by(352, 348)} ${by(150, 198)} ${by(384, 340)}"/>${h > 0.3 || flip > 0 ? `<path d="M${by(62, 110)} 368Q${by(105, 150)} ${by(368, 373)} ${by(140, 202)} ${by(408, 376)}"/>` : ""}</g></g>`;
  const tuft = h < 0.65 ? `<path d="M570 156L${by(572, 580)} ${by(118, 146)}L592 150L${by(604, 606)} ${by(106, 140)}L616 150L${by(640, 630)} ${by(120, 146)}L648 156Z" fill="${fur}"/>` : "";

  // the arm rises, winds up, swipes at the bee and drops. A weak cat can't lift it all the way.
  const up = by(110, 0), wrist = by(17, 27), elbow = by(22, 34), size = by(0.8, 1);
  const beats = [0, 9.1, 9.5, 9.68, 9.82, 10, 10.9, 11.4, LOOP];
  const toes = [[-30, -14, -32], [-11, -30, -10], [11, -30, 10], [30, -14, 32]];
  const paw = `<g transform="translate(0 260)">${move([260, 260, up + 6, up, up, up, up + 4, 260, 260].map((y) => [0, y]), beats)}
<g>${loop("transform", `type="rotate"`, [0, 0, 1, 1, -12, -3, -1, 0, 0].map((a) => `${a} 420 480`), beats)}
<path d="M${366 - wrist} 270C${366 - wrist} 340 ${384 - elbow} 380 ${392 - elbow} 720H${392 + elbow}C${392 + elbow} 390 ${366 + wrist} 340 ${366 + wrist} 270Z" fill="${fur}"/>
<g transform="translate(366 262) scale(${size})">
<g fill="${CREAM}" opacity="0">${loop("opacity", "", [0, 0, 0, 1, 1, 1, 0, 0, 0], beats)}${toes.map(([x, y, a]) => `<path d="M-5 -10Q-3 -22 3 -27Q6 -18 5 -10Z" transform="translate(${x} ${y}) rotate(${a})"/>`).join("")}</g>
<g fill="${fur}"><ellipse cy="6" rx="40" ry="34"/>${toes.map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="14.5" ry="17" transform="rotate(${a} ${x} ${y})"/>`).join("")}</g>
<g fill="${pink}"><path d="M0 -6C10 -6 13 3 19 9C26 17 19 27 10 25Q0 21 -10 25C-19 27 -26 17 -19 9C-13 3 -10 -6 0 -6Z"/>${toes.map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="6.5" ry="8.5" transform="rotate(${a} ${x} ${y})"/>`).join("")}</g>
</g></g></g>`;
  const facing = [["1 1", 0], ["-1 1", 4.2], ["1 1", 9.6], ["1 1", 12]];

  const animal = `<text x="196" y="276" transform="rotate(-9 196 276)" fill="${text}" font-size="32" font-weight="800" opacity="0">${h > 0.4 ? "meow!" : "mew…"}${loop("opacity", "", [0, 0, 1, 1, 0, 0], [0, 10.1, 10.25, 11.4, 11.7, LOOP])}</text>
${paw}
${side(-1, 3.4)}${side(1, 5.6)}${tuft}
${eye(530, 276)}${eye(690, 276)}
<path d="M596 338Q610 332 624 338Q622 352 610 355Q598 352 596 338Z" fill="${pink}"/>
<path d="M610 356v10M610 366Q${by(596, 594)} ${by(364, 386)} ${by(586, 576)} ${by(382, 372)}M610 366Q${by(624, 626)} ${by(364, 386)} ${by(634, 644)} ${by(382, 372)}" stroke="${CREAM}" stroke-width="3.5"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none" stroke-linecap="round" stroke-linejoin="round" font-family="${FONT}">
<clipPath id="card"><rect width="${W}" height="${H}" rx="20"/></clipPath>
<g clip-path="url(#card)"><rect width="${W}" height="${H}" fill="${sky}"/>${heavens(text === CREAM, moon, gone ? 245 : H)}${gone ? leftovers(sky) : ""}
<g fill="${text}" font-weight="800" font-size="50" letter-spacing="-1">${says.map((t, i) => `<text x="46" y="${92 + i * 54}">${t}</text>`).join("")}</g>
<g fill="${text}" font-weight="700" font-size="30">${clock}</g>
<g fill="${text}" font-size="15" font-weight="500"><text x="48" y="386">${gone ? "my time" : "my time, also in the cat’s eyes"}</text><text x="48" y="409">${life ? `${feels}, ${mood(life)}` : ""}</text></g>
${gone ? "" : animal}
<g transform="translate(480 62)">${move(bee)}<g>${loop("transform", `type="scale" calcMode="discrete"`, facing.map((f) => f[0]), facing.map((f) => f[1]))}
  <g fill="#fff" fill-opacity=".85" stroke="${FUR}" stroke-width="1.5"><ellipse cx="-4" cy="-13" rx="6" ry="10" transform="rotate(-20 -4 -13)"><animate attributeName="ry" values="10;4;10" dur=".12s" repeatCount="indefinite"/></ellipse><ellipse cx="5" cy="-13" rx="6" ry="10" transform="rotate(15 5 -13)"><animate attributeName="ry" values="4;10;4" dur=".12s" repeatCount="indefinite"/></ellipse></g>
  <ellipse rx="16" ry="11" fill="#FFD028" stroke="${FUR}" stroke-width="2.5"/><path d="M-6 -9v18M1 -10v20" stroke="${FUR}" stroke-width="4"/><circle cx="10" cy="-2" r="2" fill="${FUR}"/></g></g>
</g></svg>`;
}
