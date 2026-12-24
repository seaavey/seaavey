// Builds the profile cards from live GitHub data. Run: node build.mjs (needs `gh auth login`).
// Tokens come from WABot-SaaS/DESIGN.md. Text is drawn as paths so Poppins renders everywhere.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const opentype = require('opentype.js');

// --- data ---
const query = `{ user(login:"seaavey") {
  contributionsCollection { contributionCalendar { weeks { contributionDays { date contributionCount } } } }
  repository(name:"SRouter") { stargazerCount }
} }`;
const { user } = JSON.parse(execFileSync('gh', ['api', 'graphql', '-f', `query=${query}`])).data;
const days = user.contributionsCollection.contributionCalendar.weeks.flatMap((w) => w.contributionDays);
const today = new Date(days.at(-1).date + 'T00:00:00Z');
const year = today.getUTCFullYear();
const monthName = (m, month = 'short') =>
	new Date(Date.UTC(year, m, 1)).toLocaleString('en-US', { month, timeZone: 'UTC' });
const byMonth = Array.from({ length: today.getUTCMonth() + 1 }, (_, m) => {
	const key = `${year}-${String(m + 1).padStart(2, '0')}`;
	return days.filter((d) => d.date.startsWith(key)).reduce((n, d) => n + d.contributionCount, 0);
});
const total = byMonth.reduce((a, b) => a + b, 0);
const first = Math.max(0, byMonth.findIndex((n) => n > 0));
const months = byMonth.slice(first).map((n, i) => ({ label: monthName(first + i), n }));
const asOf = `${today.getUTCDate()} ${monthName(today.getUTCMonth())}`;
const stars = user.repository.stargazerCount;

// --- tokens (DESIGN.md) ---
const themes = {
	light: {
		background: [0.96, 0.008, 88], foreground: [0.18, 0.022, 260], card: [1, 0, 0],
		muted: [0.935, 0.01, 88], mutedFg: [0.5, 0.012, 260], border: [0.89, 0.01, 88],
		primary: [0.55, 0.225, 258], primaryTint: [0.94, 0.03, 258], bar: [0.85, 0.028, 258],
		focal: [0.18, 0.022, 260], focalFg: [0.98, 0.004, 90], focalMuted: [0.75, 0.012, 260],
		sky: [0.62, 0.17, 252], coral: [0.68, 0.17, 36], amber: [0.78, 0.15, 80], mint: [0.66, 0.15, 158], rose: [0.6, 0.19, 16]
	},
	dark: {
		background: [0.155, 0.014, 260], foreground: [0.965, 0.004, 260], card: [0.205, 0.016, 260],
		muted: [0.265, 0.019, 260], mutedFg: [0.68, 0.014, 260], border: [1, 0, 0, 0.075],
		primary: [0.55, 0.22, 258], primaryTint: [0.29, 0.07, 258], bar: [0.38, 0.045, 258],
		focal: [0.985, 0.004, 95], focalFg: [0.16, 0.015, 260], focalMuted: [0.46, 0.014, 260],
		sky: [0.72, 0.155, 252], coral: [0.72, 0.165, 36], amber: [0.86, 0.15, 88], mint: [0.79, 0.15, 158], rose: [0.67, 0.185, 16]
	}
};

function hex([L, C, H, alpha = 1]) {
	const a = C * Math.cos((H * Math.PI) / 180);
	const b = C * Math.sin((H * Math.PI) / 180);
	const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
	const channel = (v) => {
		const g = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
		return Math.round(Math.min(1, Math.max(0, g)) * 255).toString(16).padStart(2, '0');
	};
	const rgb = [
		4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
		-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
		-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
	].map(channel).join('');
	return `#${rgb}${alpha < 1 ? Math.round(alpha * 255).toString(16).padStart(2, '0') : ''}`;
}

// --- text ---
const load = (path) => {
	const file = readFileSync(require.resolve(path));
	return opentype.parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
};
const poppins = (w) => load(`@fontsource/poppins/files/poppins-latin-${w}-normal.woff`);
const fonts = {
	400: poppins(400), 500: poppins(500), 600: poppins(600), 700: poppins(700),
	mono: load('@fontsource/geist-mono/files/geist-mono-latin-400-normal.woff')
};

function measure(str, size, weight = 400, tracking = 0) {
	const font = fonts[weight];
	const glyphs = font.stringToGlyphs(str);
	let x = 0;
	const at = glyphs.map((g, i) => {
		const here = x;
		x += g.advanceWidth + tracking * font.unitsPerEm;
		if (glyphs[i + 1]) x += font.getKerningValue(g, glyphs[i + 1]);
		return [g, here];
	});
	return { at, width: (x * size) / font.unitsPerEm, scale: size / font.unitsPerEm };
}

function wrap(str, width, size, weight) {
	const lines = [''];
	for (const word of str.split(' ')) {
		const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
		if (measure(next, size, weight).width <= width) lines[lines.length - 1] = next;
		else lines.push(word);
	}
	return lines;
}

// --- render ---
// One SVG per card, so each card in the README can be its own link.
function draw(theme, mobile, build) {
	const c = Object.fromEntries(Object.entries(themes[theme]).map(([k, v]) => [k, hex(v)]));
	const glyphs = new Map();

	const text = (str, x, y, { size = 14, weight = 400, fill = c.foreground, tracking = 0, anchor } = {}) => {
		const { at, width, scale } = measure(str, size, weight, tracking);
		if (anchor === 'middle') x -= width / 2;
		if (anchor === 'end') x -= width;
		const uses = at.map(([g, gx]) => {
			const id = `g${weight}-${g.index}`;
			if (!glyphs.has(id)) glyphs.set(id, g.getPath(0, 0, fonts[weight].unitsPerEm).toPathData(0));
			return glyphs.get(id) ? `<use href="#${id}" x="${Math.round(gx)}"/>` : '';
		});
		return `<g fill="${fill}" transform="translate(${x.toFixed(1)} ${y}) scale(${scale.toFixed(5)})">${uses.join('')}</g>`;
	};
	const paragraph = (str, x, y, width, leading, opts) =>
		wrap(str, width, opts.size, opts.weight ?? 400)
			.map((line, i) => text(line, x, y + i * leading, opts))
			.join('');
	const rect = (x, y, w, h, r, fill, stroke) =>
		`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"${stroke ? ` stroke="${stroke}"` : ''}/>`;

	// Fills use the brighter dark-theme signals in both themes, so dark ink stays readable on them.
	const sig = Object.fromEntries(['sky', 'coral', 'amber', 'mint', 'rose'].map((k) => [k, hex(themes.dark[k])]));
	const hues = Object.values(sig);
	const ink = hex(themes.light.foreground);
	const white = '#ffffff';

	const radius = mobile ? 20 : 24;
	const card = (x, y, w, h, body, fill = c.card, r = radius) =>
		`<g class="card" style="animation-delay:${order * 50}ms">${rect(x + 0.5, y + 0.5, w - 1, h - 1, r, fill, fill === c.card ? c.border : '')}${body}</g>`;

	const drop = (ms, part) => `<g class="drop" style="animation-delay:${ms}ms">${part}</g>`;
	// A small two-storey house: flat roof, cantilevered upper floor, sun.
	const house = (x, y, k) =>
		`<g transform="translate(${x} ${y}) scale(${k})">` +
		rect(-6, 130, 112, 5, 2.5, white) +
		drop(150, rect(20, 76, 80, 54, 4, sig.mint) + rect(32, 96, 18, 34, 3, sig.rose) + rect(60, 90, 30, 22, 3, sig.sky)) +
		drop(350, rect(0, 40, 78, 36, 4, sig.coral) + [8, 31, 54].map((wx) => rect(wx, 48, 17, 20, 3, sig.sky)).join('')) +
		drop(550, rect(-6, 34, 90, 6, 3, white)) +
		drop(750, `<circle cx="86" cy="18" r="18" fill="${sig.amber}"/>`) +
		'</g>';

	const intro = (x, y, w, h) => {
		const p = 24;
		const name = mobile ? 38 : 44;
		const k = mobile ? 0.8 : 1.1;
		return card(x, y, w, h,
			text('Muhammad', x + p, y + p + name - 4, { size: name, weight: 600, tracking: -0.03, fill: white }) +
			text('Adriansyah', x + p, y + p + name * 2.08 - 4, { size: name, weight: 600, tracking: -0.03, fill: white }) +
			paragraph('Full stack developer and building designer in Bandung, Indonesia.', x + p, y + p + name * 2.08 + 34, mobile ? 220 : 270, 23, { size: 15, fill: white }) +
			text('@seaavey · seaavey.com', x + p, y + h - p, { size: 13, weight: 600, fill: white }) +
			house(x + w - p - 106 * k, y + h - p - 135 * k, k),
			c.primary);
	};

	const chart = (x, y, w, h) => {
		const p = 20;
		const base = y + h - 34;
		const top = y + 108;
		const max = Math.max(...months.map((m) => m.n), 1);
		const step = (w - p * 2) / months.length;
		const bw = Math.min(26, step - 8);
		let body =
			text(total.toLocaleString('en-US'), x + p, y + 48, { size: 28, weight: 700, tracking: -0.02 }) +
			text(`contributions in ${year}, to ${asOf}`, x + p, y + 70, { size: 13, fill: c.mutedFg });
		months.forEach((m, i) => {
			const cx = x + p + step * i + step / 2;
			const bh = m.n ? Math.max(8, ((base - top) * m.n) / max) : 2;
			body += `<g class="bar" style="animation-delay:${200 + i * 60}ms">${rect(cx - bw / 2, base - bh, bw, bh, Math.min(7, bh / 2), hues[i % hues.length])}</g>`;
			body += text(String(m.n), cx, base - bh - 7, { size: 12, weight: 600, anchor: 'middle' });
			body += text(m.label, cx, base + 20, { size: 12, anchor: 'middle', fill: c.mutedFg });
		});
		return card(x, y, w, h, body);
	};

	const providers = ['Codex', 'Kiro', 'Qoder', 'CodeBuddy', 'Antigravity', 'Verboo', 'Groq', 'NVIDIA NIM', 'Workers AI'];
	const STEP = 0.45;
	const routerLayout = (w) => {
		const p = 20;
		const desc = wrap('One Go binary that puts nine AI providers behind the OpenAI, Anthropic and Responses APIs.', w - p * 2, 14, 400);
		const codeY = 66 + desc.length * 21;
		let px = 0;
		let py = codeY + 48;
		const pills = providers.map((label) => {
			const pw = Math.round(measure(label, 13, 500).width + 24);
			if (px + pw > w - p * 2) (px = 0), (py += 36);
			const pill = { label, x: p + px, y: py, w: pw };
			px += pw + 8;
			return pill;
		});
		return { desc, codeY, pills, height: py + 28 + p };
	};
	const router = (x, y, w, h) => {
		const p = 20;
		const { desc, codeY, pills } = routerLayout(w);
		const code = 'POST /v1/chat/completions';
		let body =
			text('SeavxRouter', x + p, y + 42, { size: 22, weight: 600, tracking: -0.015 }) +
			desc.map((line, i) => text(line, x + p, y + 70 + i * 21, { size: 14, fill: c.mutedFg })).join('') +
			rect(x + p, y + codeY, measure(code, 13, 'mono').width + 24, 32, 12, c.muted) +
			text(code, x + p + 12, y + codeY + 21, { size: 13, weight: 'mono' });
		pills.forEach((pill, i) => {
			const label = (fill) => text(pill.label, x + pill.x + pill.w / 2, y + pill.y + 19, { size: 13, weight: 500, anchor: 'middle', fill });
			const box = (fill) => rect(x + pill.x, y + pill.y, pill.w, 28, 14, fill);
			body += box(hues[i % hues.length]) + label(ink);
			// One pass across the providers, then back to the first and stop.
			const picked = box(c.focal) + label(c.focalFg);
			body += i === 0
				? `<g class="first">${picked}</g>`
				: `<g class="sel" opacity="0" style="animation-delay:${(0.6 + i * STEP).toFixed(2)}s">${picked}</g>`;
		});
		return card(x, y, w, h, body);
	};

	const projects = {
		SRouter: ['Self-hosted LLM gateway in Rust', sig.coral, stars],
		SLive: ['TikTok LIVE and RTMP streaming, in C', sig.amber],
		ohmyseavx: ['Skills and workflows for AI agents', sig.mint],
		dotfiles: ['Hyprland setup on Arch Linux', sig.sky]
	};
	const tile = (name) => (x, y, w, h) => {
		const [about, fill, count] = projects[name];
		const p = 20;
		const mid = y + h / 2;
		let body = text(name, x + p, mid - 4, { size: 16, weight: 600, fill: ink }) +
			text(about, x + p, mid + 17, { size: 12, weight: 500, fill: ink });
		if (count !== undefined) {
			const tw = measure(String(count), 13, 600).width;
			body += `<path transform="translate(${x + w - p - tw - 17} ${mid - 15})" fill="${ink}" d="M6 0l1.8 3.9 4.2.5-3.1 2.9.8 4.2L6 9.4l-3.7 2.1.8-4.2L0 4.4l4.2-.5z"/>` +
				text(String(count), x + w - p, mid - 4, { size: 13, weight: 600, anchor: 'end', fill: ink });
		}
		return card(x, y, w, h, body, fill, 18);
	};

	const hello = (x, y, w, h) => {
		const label = 'Say hi';
		const bw = Math.round(measure(label, 14, 600).width + 40);
		return card(x, y, w, h,
			text('Leave me a note', x + 20, y + h / 2 - 4, { size: 16, weight: 600, fill: white }) +
			text('Opens a public GitHub issue', x + 20, y + h / 2 + 17, { size: 12, weight: 500, fill: white }) +
			rect(x + w - 20 - bw, y + h / 2 - 18, bw, 36, 18, white) +
			text(label, x + w - 20 - bw / 2, y + h / 2 + 5, { size: 14, weight: 600, fill: ink, anchor: 'middle' }),
			c.primary);
	};

	const tools = ['Go', 'Rust', 'TypeScript', 'React', 'Next.js', 'Vue', 'Nuxt', 'Lua', 'Arch Linux', 'Hyprland'];
	const stackLayout = (w) => {
		const p = 20;
		let px = 0;
		let py = 52;
		const pills = tools.map((label) => {
			const pw = Math.round(measure(label, 12, 500).width + 22);
			if (px + pw > w - p * 2) (px = 0), (py += 32);
			const pill = { label, x: p + px, y: py, w: pw };
			px += pw + 8;
			return pill;
		});
		return { pills, height: py + 24 + p };
	};
	const stack = (x, y, w, h) =>
		card(x, y, w, h,
			text('Tools I work with', x + 20, y + 34, { size: 17, weight: 600, tracking: -0.01 }) +
			stackLayout(w).pills.map((t, i) =>
				rect(x + t.x, y + t.y, t.w, 24, 12, hues[i % hues.length]) +
				text(t.label, x + t.x + t.w / 2, y + t.y + 16, { size: 12, weight: 500, anchor: 'middle', fill: ink })).join(''));

	const cards = { intro, chart, router, stack, hello, tile };
	const sizes = { router: (w) => routerLayout(w).height, stack: (w) => stackLayout(w).height };
	const { name, repo, w, h: fixed, order: index } = build;
	order = index;
	const h = fixed ?? sizes[name](w);
	const inner = name === 'tile' ? tile(repo) : cards[name];
	const content = inner(6, 6, w, h);
	const width = w + 12;
	const height = h + 12;

	const on = `${(providers.length - 1) * STEP}s`;
	const css = `@media (prefers-reduced-motion:no-preference){
.card,.drop{animation:rise .36s cubic-bezier(.16,1,.3,1) backwards}
.bar{transform-box:fill-box;transform-origin:bottom;animation:grow .6s cubic-bezier(.16,1,.3,1) backwards}
.sel{animation:on ${STEP}s linear}
.first{animation:off ${on} linear ${(0.6 + STEP).toFixed(2)}s}
}
@keyframes rise{from{opacity:0;transform:translateY(10px)}}
@keyframes grow{from{transform:scaleY(0)}}
@keyframes on{from,to{opacity:1}}
@keyframes off{from,to{opacity:0}}`;

	const defs = [...glyphs].filter(([, d]) => d).map(([id, d]) => `<path id="${id}" d="${d}"/>`).join('');
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<style>${css}</style>
<defs>${defs}</defs>
${content}
</svg>
`;
}

// --- cards and README ---
const repoUrl = (name) => `https://github.com/seaavey/${name}`;
const full = { desktop: 816, mobile: 374 };
const half = { desktop: 402, mobile: 374 };
const count = total.toLocaleString('en-US');
const rows = [
	[
		{ file: 'intro', name: 'intro', desktop: [469, 250], mobile: [374, 260], href: 'https://seaavey.com',
			alt: 'Muhammad Adriansyah, full stack developer and building designer in Bandung, Indonesia. Open seaavey.com' },
		{ file: 'chart', name: 'chart', desktop: [335, 250], mobile: [374, 226], href: 'https://github.com/seaavey',
			alt: `${count} contributions in ${year}, to ${asOf}. ${months.map((m) => `${m.label} ${m.n}`).join(', ')}` }
	],
	[{ file: 'seavxrouter', name: 'router', desktop: [full.desktop], mobile: [full.mobile], href: repoUrl('SeavxRouter'),
		alt: 'SeavxRouter: one Go binary that puts nine AI providers behind the OpenAI, Anthropic and Responses APIs' }],
	...[['SRouter', 'SLive'], ['ohmyseavx', 'dotfiles']].map((pair) => pair.map((repo) => ({
		file: repo.toLowerCase(), name: 'tile', repo, desktop: [half.desktop, 72], mobile: [half.mobile, 68], href: repoUrl(repo),
		alt: repo === 'SRouter' ? `SRouter, self-hosted LLM gateway in Rust, ${stars} stars` : `${repo} repository`
	}))),
	[{ file: 'tools', name: 'stack', desktop: [full.desktop], mobile: [full.mobile], href: 'https://github.com/seaavey?tab=repositories',
		alt: 'Tools I work with: Go, Rust, TypeScript, React, Next.js, Vue, Nuxt, Lua, Arch Linux, Hyprland' }],
	[{ file: 'hello', name: 'hello', desktop: [full.desktop, 72], mobile: [full.mobile, 68],
		href: 'https://github.com/seaavey/seaavey/issues/new?title=Hi&amp;body=Write+your+message+here.',
		alt: 'Say hi: leave a note as a public GitHub issue' }]
];

rmSync('assets', { recursive: true, force: true });
mkdirSync('assets');
let order = 0;
const html = rows.map((row) => row.map((card) => {
	for (const theme of ['light', 'dark'])
		for (const mobile of [false, true]) {
			const [w, h] = mobile ? card.mobile : card.desktop;
			writeFileSync(`assets/${card.file}${mobile ? '-mobile' : ''}-${theme}.svg`,
				draw(theme, mobile, { name: card.name, repo: card.repo, w, h, order }));
		}
	order++;
	const src = (suffix) => `assets/${card.file}${suffix}.svg`;
	return `<a href="${card.href}"><picture>` +
		`<source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="${src('-mobile-dark')}">` +
		`<source media="(max-width: 600px)" srcset="${src('-mobile-light')}">` +
		`<source media="(prefers-color-scheme: dark)" srcset="${src('-dark')}">` +
		`<img src="${src('-light')}" width="${card.desktop[0] + 12}" alt="${card.alt}"></picture></a>`;
}).join('')).join('<br>\n');

const panel = (title, commands, after) =>
	`<details name="run">\n<summary><b>${title}</b></summary>\n\n\`\`\`bash\n${commands}\n\`\`\`\n\n${after}\n\n</details>`;

writeFileSync('README.md', `<p align="center">
${html}
</p>

### Try my projects

Open one, then copy the commands.

${panel('Run SeavxRouter', 'curl -fsSL https://raw.githubusercontent.com/seaavey/SeavxRouter/main/install.sh | sh\nseavxrouter',
	'Then open `http://127.0.0.1:20128/admin/` and create the admin password.')}

${panel('Run SRouter with Docker', "git clone https://github.com/seaavey/SRouter.git\ncd SRouter\nSROUTER_ADMIN_PASSWORD='pick-something-long' docker compose up -d",
	'Then open `http://localhost:3000` and sign in with that password.')}

${panel('Build SLive', 'git clone https://github.com/seaavey/SLive.git\ncd SLive\nmeson setup _build --buildtype=release\nninja -C _build\n./_build/seaavey-live',
	'Install the [build dependencies](https://github.com/seaavey/SLive#quick-start) first.')}

${panel('Add the ohmyseavx skills', 'bunx skills add seaavey/ohmyseavx --list\nbunx skills add seaavey/ohmyseavx',
	'The first command only lists the skills. The second installs them into the current project.')}

${panel('Install my dotfiles', 'bash -c "$(curl -fsSL https://raw.githubusercontent.com/seaavey/dotfiles/refs/heads/master/install.sh)"',
	'This installs packages, links configs and applies themes. Read [the script](https://github.com/seaavey/dotfiles/blob/master/install.sh) before you run it.')}
`);
console.log(`${total} contributions, ${stars} stars, as of ${asOf} ${year}`);
