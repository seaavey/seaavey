// Generates README.md and its SVG cards from live GitHub data.
// Usage: npm run build (needs an authenticated `gh`).
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import opentype from 'opentype.js';

// --- Data ---

const query = `{ user(login: "seaavey") {
  contributionsCollection { contributionCalendar { weeks { contributionDays { date contributionCount } } } }
  repository(name: "SRouter") { stargazerCount }
} }`;
const { user } = JSON.parse(execFileSync('gh', ['api', 'graphql', '-f', `query=${query}`])).data;

const days = user.contributionsCollection.contributionCalendar.weeks.flatMap((w) => w.contributionDays);
const today = new Date(days.at(-1).date);
const year = today.getUTCFullYear();
const monthName = (month) => new Date(Date.UTC(year, month)).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });

const byMonth = Array.from({ length: today.getUTCMonth() + 1 }, (_, month) => {
	const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;
	const n = days.filter((d) => d.date.startsWith(prefix)).reduce((sum, d) => sum + d.contributionCount, 0);
	return { label: monthName(month), n };
});
const months = byMonth.slice(Math.max(0, byMonth.findIndex((m) => m.n > 0)));
const total = months.reduce((sum, m) => sum + m.n, 0).toLocaleString('en-US');
const asOf = `${today.getUTCDate()} ${monthName(today.getUTCMonth())}`;
const stars = user.repository.stargazerCount;

// --- Colours ---
// sRGB values of the oklch tokens in WABot-SaaS/DESIGN.md.

const themes = {
	light: {
		fg: '#0c121b', card: '#ffffff', muted: '#ece9e2', mutedFg: '#5f636a', border: '#dddad3',
		primary: '#0067f1', focal: '#0c121b', focalFg: '#f9f8f5'
	},
	dark: {
		fg: '#f2f3f6', card: '#13171f', muted: '#20252f', mutedFg: '#9399a1', border: '#ffffff13',
		primary: '#0068ee', focal: '#fbfaf7', focalFg: '#090d14'
	}
};
// Card fills use the brighter dark-theme signals in both themes, so dark ink stays readable on them.
const sig = { sky: '#54a8ff', coral: '#fa7957', amber: '#faca4b', mint: '#54d795', rose: '#f15a6d' };
const hues = Object.values(sig);
const ink = themes.light.fg;
const white = '#ffffff';

// --- Drawing ---
// Text is drawn as paths: an SVG used as an image cannot load web fonts.

const require = createRequire(import.meta.url);
const loadFont = (id) => {
	const { buffer, byteOffset, byteLength } = readFileSync(require.resolve(id));
	return opentype.parse(buffer.slice(byteOffset, byteOffset + byteLength));
};
const poppins = (weight) => loadFont(`@fontsource/poppins/files/poppins-latin-${weight}-normal.woff`);
const fonts = {
	400: poppins(400), 500: poppins(500), 600: poppins(600), 700: poppins(700),
	mono: loadFont('@fontsource/geist-mono/files/geist-mono-latin-400-normal.woff')
};

// State of the SVG being drawn, set by the render loop.
let c; // theme colours
let mobile;
let glyphs; // each glyph is defined once and reused with <use>

function layout(str, size, weight, tracking = 0) {
	const font = fonts[weight];
	const list = font.stringToGlyphs(str);
	let x = 0;
	const placed = list.map((glyph, i) => {
		const at = x;
		x += glyph.advanceWidth + tracking * font.unitsPerEm;
		if (list[i + 1]) x += font.getKerningValue(glyph, list[i + 1]);
		return { glyph, at };
	});
	const scale = size / font.unitsPerEm;
	return { placed, scale, width: x * scale };
}
const measure = (str, size, weight = 400) => layout(str, size, weight).width;

function text(str, x, y, { size = 14, weight = 400, fill = c.fg, tracking, anchor } = {}) {
	const { placed, scale, width } = layout(str, size, weight, tracking);
	if (anchor === 'middle') x -= width / 2;
	if (anchor === 'end') x -= width;
	const uses = placed.map(({ glyph, at }) => {
		const id = `g${weight}-${glyph.index}`;
		if (!glyphs.has(id)) glyphs.set(id, glyph.getPath(0, 0, fonts[weight].unitsPerEm).toPathData(0));
		return glyphs.get(id) ? `<use href="#${id}" x="${Math.round(at)}"/>` : '';
	});
	return `<g fill="${fill}" transform="translate(${x.toFixed(1)} ${y}) scale(${scale.toFixed(5)})">${uses.join('')}</g>`;
}

function wrap(str, maxWidth, size) {
	const lines = [''];
	for (const word of str.split(' ')) {
		const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
		if (measure(next, size) <= maxWidth) lines[lines.length - 1] = next;
		else lines.push(word);
	}
	return lines;
}

const rect = (x, y, w, h, r, fill, stroke) =>
	`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"${stroke ? ` stroke="${stroke}"` : ''}/>`;

/** Positions pills left to right from (20, top), wrapping at the card's padding. */
function flow(labels, cardWidth, { top, rowHeight, size, padding }) {
	let x = 0;
	let y = top;
	return labels.map((label) => {
		const w = Math.round(measure(label, size, 500) + padding);
		if (x + w > cardWidth - 40) [x, y] = [0, y + rowHeight];
		const pill = { label, x: 20 + x, y, w };
		x += w + 8;
		return pill;
	});
}

// --- Cards ---
// Each takes the card width and returns { h, body, fill?, r? }, drawn from (0, 0).

const drop = (ms, part) => `<g class="drop" style="animation-delay:${ms}ms">${part}</g>`;

// A two-storey house that builds itself bottom-up.
const house = (x, y, scale) =>
	`<g transform="translate(${x} ${y}) scale(${scale})">` +
	rect(-6, 130, 112, 5, 2.5, white) +
	drop(150, rect(20, 76, 80, 54, 4, sig.mint) + rect(32, 96, 18, 34, 3, sig.rose) + rect(60, 90, 30, 22, 3, sig.sky)) +
	drop(350, rect(0, 40, 78, 36, 4, sig.coral) + [8, 31, 54].map((wx) => rect(wx, 48, 17, 20, 3, sig.sky)).join('')) +
	drop(550, rect(-6, 34, 90, 6, 3, white)) +
	drop(750, `<circle cx="86" cy="18" r="18" fill="${sig.amber}"/>`) +
	'</g>';

function intro(w) {
	const h = mobile ? 260 : 250;
	const size = mobile ? 38 : 44;
	const scale = mobile ? 0.8 : 1.1;
	const heading = { size, weight: 600, tracking: -0.03, fill: white };
	const description = wrap('Full stack developer and building designer in Bandung, Indonesia.', mobile ? 220 : 270, 15);
	const body =
		text('Muhammad', 24, 20 + size, heading) +
		text('Adriansyah', 24, 20 + size * 2.08, heading) +
		description.map((line, i) => text(line, 24, 58 + size * 2.08 + i * 23, { size: 15, fill: white })).join('') +
		text('@seaavey · seaavey.com', 24, h - 24, { size: 13, weight: 600, fill: white }) +
		house(w - 24 - 106 * scale, h - 24 - 135 * scale, scale);
	return { h, body, fill: c.primary };
}

function chart(w) {
	const h = mobile ? 226 : 250;
	const base = h - 34;
	const max = Math.max(...months.map((m) => m.n), 1);
	const step = (w - 40) / months.length;
	const barWidth = Math.min(26, step - 8);
	const bars = months.map(({ label, n }, i) => {
		const x = 20 + step * (i + 0.5);
		const barHeight = n ? Math.max(8, ((base - 108) * n) / max) : 2;
		const bar = rect(x - barWidth / 2, base - barHeight, barWidth, barHeight, Math.min(7, barHeight / 2), hues[i % hues.length]);
		return `<g class="bar" style="animation-delay:${200 + i * 60}ms">${bar}</g>` +
			text(String(n), x, base - barHeight - 7, { size: 12, weight: 600, anchor: 'middle' }) +
			text(label, x, base + 20, { size: 12, anchor: 'middle', fill: c.mutedFg });
	});
	const body =
		text(total, 20, 48, { size: 28, weight: 700, tracking: -0.02 }) +
		text(`contributions in ${year}, to ${asOf}`, 20, 70, { size: 13, fill: c.mutedFg }) +
		bars.join('');
	return { h, body };
}

const providers = ['Codex', 'Kiro', 'Qoder', 'CodeBuddy', 'Antigravity', 'Verboo', 'Groq', 'NVIDIA NIM', 'Workers AI'];
const STEP = 0.45; // seconds each provider stays highlighted
const START = 0.6;

function router(w) {
	const description = wrap('One Go binary that puts nine AI providers behind the OpenAI, Anthropic and Responses APIs.', w - 40, 14);
	const codeY = 66 + description.length * 21;
	const code = 'POST /v1/chat/completions';
	const pills = flow(providers, w, { top: codeY + 48, rowHeight: 36, size: 13, padding: 24 });

	// The highlight passes over every provider once, then rests on the first. It stays
	// under five seconds because a README image cannot offer a pause button.
	const pillBody = pills.map(({ label, x, y, w: width }, i) => {
		const draw = (fill, color) =>
			rect(x, y, width, 28, 14, fill) + text(label, x + width / 2, y + 19, { size: 13, weight: 500, anchor: 'middle', fill: color });
		const highlight = draw(c.focal, c.focalFg);
		return draw(hues[i % hues.length], ink) + (i === 0
			? `<g class="first">${highlight}</g>`
			: `<g class="next" opacity="0" style="animation-delay:${(START + i * STEP).toFixed(2)}s">${highlight}</g>`);
	});

	const body =
		text('SeavxRouter', 20, 42, { size: 22, weight: 600, tracking: -0.015 }) +
		description.map((line, i) => text(line, 20, 70 + i * 21, { size: 14, fill: c.mutedFg })).join('') +
		rect(20, codeY, measure(code, 13, 'mono') + 24, 32, 12, c.muted) +
		text(code, 32, codeY + 21, { size: 13, weight: 'mono' }) +
		pillBody.join('');
	return { h: pills.at(-1).y + 48, body };
}

const project = (name, about, fill, starCount) => (w) => {
	const h = mobile ? 68 : 72;
	let body =
		text(name, 20, h / 2 - 4, { size: 16, weight: 600, fill: ink }) +
		text(about, 20, h / 2 + 17, { size: 12, weight: 500, fill: ink });
	if (starCount !== undefined) {
		const x = w - 37 - measure(String(starCount), 13, 600);
		body +=
			`<path transform="translate(${x} ${h / 2 - 15})" fill="${ink}" d="M6 0l1.8 3.9 4.2.5-3.1 2.9.8 4.2L6 9.4l-3.7 2.1.8-4.2L0 4.4l4.2-.5z"/>` +
			text(String(starCount), w - 20, h / 2 - 4, { size: 13, weight: 600, anchor: 'end', fill: ink });
	}
	return { h, body, fill, r: 18 };
};

const tools = ['Go', 'Rust', 'TypeScript', 'React', 'Next.js', 'Vue', 'Nuxt', 'Lua', 'Arch Linux', 'Hyprland'];

function stack(w) {
	const pills = flow(tools, w, { top: 52, rowHeight: 32, size: 12, padding: 22 });
	const body =
		text('Tools I work with', 20, 34, { size: 17, weight: 600, tracking: -0.01 }) +
		pills.map((p, i) =>
			rect(p.x, p.y, p.w, 24, 12, hues[i % hues.length]) +
			text(p.label, p.x + p.w / 2, p.y + 16, { size: 12, weight: 500, anchor: 'middle', fill: ink })).join('');
	return { h: pills.at(-1).y + 44, body };
}

function hello(w) {
	const h = mobile ? 68 : 72;
	const button = Math.round(measure('Say hi', 14, 600) + 40);
	const body =
		text('Leave me a note', 20, h / 2 - 4, { size: 16, weight: 600, fill: white }) +
		text('Opens a public GitHub issue', 20, h / 2 + 17, { size: 12, weight: 500, fill: white }) +
		rect(w - 20 - button, h / 2 - 18, button, 36, 18, white) +
		text('Say hi', w - 20 - button / 2, h / 2 + 5, { size: 14, weight: 600, anchor: 'middle', fill: ink });
	return { h, body, fill: c.primary };
}

// --- SVG ---

const animation = `@media (prefers-reduced-motion:no-preference){
.card,.drop{animation:rise .36s cubic-bezier(.16,1,.3,1) backwards}
.bar{transform-box:fill-box;transform-origin:bottom;animation:grow .6s cubic-bezier(.16,1,.3,1) backwards}
.next{animation:show ${STEP}s linear}
.first{animation:hide ${(providers.length - 1) * STEP}s linear ${(START + STEP).toFixed(2)}s}
}
@keyframes rise{from{opacity:0;transform:translateY(10px)}}
@keyframes grow{from{transform:scaleY(0)}}
@keyframes show{from,to{opacity:1}}
@keyframes hide{from,to{opacity:0}}`;

/** Wraps a card in its surface. The 6px margin becomes the gap between cards in the README. */
function svg(draw, width, order) {
	glyphs = new Map();
	const { h, body, fill = c.card, r = mobile ? 20 : 24 } = draw(width);
	const surface = rect(0.5, 0.5, width - 1, h - 1, r, fill, fill === c.card ? c.border : undefined);
	const defs = [...glyphs].filter(([, d]) => d).map(([id, d]) => `<path id="${id}" d="${d}"/>`).join('');
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${width + 12}" height="${h + 12}" viewBox="0 0 ${width + 12} ${h + 12}">
<style>${animation}</style>
<defs>${defs}</defs>
<g transform="translate(6 6)"><g class="card" style="animation-delay:${order * 50}ms">${surface}${body}</g></g>
</svg>
`;
}

// --- Page ---

const repo = (name) => `https://github.com/seaavey/${name}`;
const MOBILE_WIDTH = 374;

// One inner array per README row. `width` is the desktop card width.
const rows = [
	[
		{ file: 'intro', draw: intro, width: 469, href: 'https://seaavey.com',
			alt: 'Muhammad Adriansyah, full stack developer and building designer in Bandung, Indonesia. Open seaavey.com' },
		{ file: 'chart', draw: chart, width: 335, href: 'https://github.com/seaavey',
			alt: `${total} contributions in ${year}, to ${asOf}. ${months.map((m) => `${m.label} ${m.n}`).join(', ')}` }
	],
	[
		{ file: 'seavxrouter', draw: router, width: 816, href: repo('SeavxRouter'),
			alt: 'SeavxRouter: one Go binary that puts nine AI providers behind the OpenAI, Anthropic and Responses APIs' }
	],
	[
		{ file: 'srouter', draw: project('SRouter', 'Self-hosted LLM gateway in Rust', sig.coral, stars), width: 402,
			href: repo('SRouter'), alt: `SRouter, self-hosted LLM gateway in Rust, ${stars} stars` },
		{ file: 'slive', draw: project('SLive', 'TikTok LIVE and RTMP streaming, in C', sig.amber), width: 402,
			href: repo('SLive'), alt: 'SLive repository' }
	],
	[
		{ file: 'ohmyseavx', draw: project('ohmyseavx', 'Skills and workflows for AI agents', sig.mint), width: 402,
			href: repo('ohmyseavx'), alt: 'ohmyseavx repository' },
		{ file: 'dotfiles', draw: project('dotfiles', 'Hyprland setup on Arch Linux', sig.sky), width: 402,
			href: repo('dotfiles'), alt: 'dotfiles repository' }
	],
	[
		{ file: 'tools', draw: stack, width: 816, href: 'https://github.com/seaavey?tab=repositories',
			alt: `Tools I work with: ${tools.join(', ')}` }
	],
	[
		{ file: 'hello', draw: hello, width: 816,
			href: `${repo('seaavey')}/issues/new?title=Hi&amp;body=Write+your+message+here.`,
			alt: 'Say hi: leave a note as a public GitHub issue' }
	]
];

rmSync('assets', { recursive: true, force: true });
mkdirSync('assets');

rows.flat().forEach((card, order) => {
	for (const theme of ['light', 'dark']) {
		for (mobile of [false, true]) {
			c = themes[theme];
			const name = `${card.file}${mobile ? '-mobile' : ''}-${theme}`;
			writeFileSync(`assets/${name}.svg`, svg(card.draw, mobile ? MOBILE_WIDTH : card.width, order));
		}
	}
});

// Pixel widths let a row wrap by itself when the page is too narrow for it.
function picture({ file, href, alt, width }) {
	const source = (media, variant) => `<source media="${media}" srcset="assets/${file}-${variant}.svg">`;
	return `<a href="${href}"><picture>` +
		source('(max-width: 600px) and (prefers-color-scheme: dark)', 'mobile-dark') +
		source('(max-width: 600px)', 'mobile-light') +
		source('(prefers-color-scheme: dark)', 'dark') +
		`<img src="assets/${file}-light.svg" width="${width + 12}" alt="${alt}"></picture></a>`;
}

// Panels sharing a `name` close each other.
const panel = ([title, commands, note]) => `<details name="run">
<summary><b>${title}</b></summary>

\`\`\`bash
${commands}
\`\`\`

${note}

</details>`;

const guides = [
	['Run SeavxRouter',
		'curl -fsSL https://raw.githubusercontent.com/seaavey/SeavxRouter/main/install.sh | sh\nseavxrouter',
		'Then open `http://127.0.0.1:20128/admin/` and create the admin password.'],
	['Run SRouter with Docker',
		"git clone https://github.com/seaavey/SRouter.git\ncd SRouter\nSROUTER_ADMIN_PASSWORD='pick-something-long' docker compose up -d",
		'Then open `http://localhost:3000` and sign in with that password.'],
	['Build SLive',
		'git clone https://github.com/seaavey/SLive.git\ncd SLive\nmeson setup _build --buildtype=release\nninja -C _build\n./_build/seaavey-live',
		`Install the [build dependencies](${repo('SLive')}#quick-start) first.`],
	['Add the ohmyseavx skills',
		'bunx skills add seaavey/ohmyseavx --list\nbunx skills add seaavey/ohmyseavx',
		'The first command only lists the skills. The second installs them into the current project.'],
	['Install my dotfiles',
		'bash -c "$(curl -fsSL https://raw.githubusercontent.com/seaavey/dotfiles/refs/heads/master/install.sh)"',
		`This installs packages, links configs and applies themes. Read [the script](${repo('dotfiles')}/blob/master/install.sh) before you run it.`]
];

writeFileSync('README.md', `<p align="center">
${rows.map((row) => row.map(picture).join('')).join('<br>\n')}
</p>

### Try my projects

Open one, then copy the commands.

${guides.map(panel).join('\n\n')}
`);

console.log(`${total} contributions, ${stars} stars, as of ${asOf} ${year}`);
