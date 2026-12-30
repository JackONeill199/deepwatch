/* ===== Neue Version der Mod: nur diese Zeile ändern ===== */
const VERSION = '1.30.3';
/* ======================================================== */
{
/* Gilt für beide Sprachen, die Seite legt sie mit <html lang> fest. */
const EN = document.documentElement.lang === 'en', MEDIA = new URL('media/', document.currentScript.src).href, POSTER = { 4: 'trailer-4.jpg', 5: 'trailer-5.jpg' };
const GRADES = EN ? { A: 'Very good', B: 'Good', C: 'Fair', D: 'Poor' } : { A: 'Sehr gut', B: 'Gut', C: 'Mittel', D: 'Schlecht' };
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
for (const a of $$('[data-jar]')) a.href = `https://github.com/JackONeill199/deepwatch/releases/download/v${VERSION}/deepwatch-${VERSION}%2B1.21.11.jar`;
for (const e of $$('[data-version]')) e.textContent = 'Version ' + VERSION;

/* Motion: follows the system setting, can be switched in the header. */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let moving = !calm.matches;
const button = $('#motion'), clips = $$('video.clip'), seen = new Set();
const play = v => { if (moving && !document.hidden && seen.has(v)) v.play().catch(() => {}); else v.pause(); };
const clipWatch = new IntersectionObserver(es => { for (const e of es) { e.isIntersecting ? seen.add(e.target) : seen.delete(e.target); play(e.target); } }, { rootMargin: '80px' });
for (const v of clips) clipWatch.observe(v);
let cave = null;
function setMotion(on) { moving = on; button.setAttribute('aria-pressed', String(!on)); clips.forEach(play); cave?.wake(); }
button.hidden = false;
setMotion(moving);
button.onclick = () => setMotion(!moving);
calm.onchange = () => setMotion(!calm.matches);
document.addEventListener('visibilitychange', () => { clips.forEach(play); cave?.wake(); });

/* A laser line uncovers each picture once. */
const scanWatch = new IntersectionObserver(es => {
	for (const e of es) if (e.isIntersecting) {
		scanWatch.unobserve(e.target);
		if (!moving) continue;
		const pic = e.target.firstElementChild;
		e.target.style.setProperty('--sh', pic.offsetHeight + 'px');
		e.target.classList.add('scan');
		setTimeout(() => e.target.classList.remove('scan'), 1300);
	}
}, { threshold: .15 });
for (const f of $$('.shot')) scanWatch.observe(f);

/* Depth gauge */
const depth = $('#depth'), label = $('b', depth), top = $('.top'), parts = $$('main>section');
let queued = false;
function gauge() {
	queued = false;
	top.classList.toggle('on', scrollY > innerHeight * .5);
	const at = scrollY + innerHeight * .4, stops = parts.map(p => [p.offsetTop, +p.dataset.y]);
	const end = document.documentElement.scrollHeight - innerHeight;
	let y = 120;
	if (scrollY >= end - 4) y = -64;
	else if (scrollY > 4) for (let i = 0; i < stops.length; i++) {
		const [a, ya] = i ? stops[i] : [innerHeight * .4, 120], [b, yb] = stops[i + 1] ?? [end + innerHeight * .4, -64];
		if (at >= a && at <= b) { y = ya + (yb - ya) * (at - a) / (b - a || 1); break; }
	}
	label.textContent = 'Y\u00a0' + String(Math.round(y)).replace('-', '\u2212');
	depth.style.setProperty('--p', (120 - y) / 184 * 100 + '%');
}
const ask = () => { if (!queued) { queued = true; requestAnimationFrame(gauge); } };
addEventListener('scroll', ask, { passive: true });
addEventListener('resize', ask);
gauge();

/* Grade of a cave, simplified */
const sliders = ['#g-ore', '#g-way', '#g-size'].map(s => $(s)), note = $('#note');
function grade() {
	const [ore, way, size] = sliders.map(s => +s.value), p = ore * .5 + way * .3 + size * .2;
	const g = p >= 70 ? 'A' : p >= 50 ? 'B' : p >= 30 ? 'C' : 'D';
	note.dataset.g = g; $('b', note).textContent = g; $('span', note).textContent = GRADES[g];
}
for (const s of sliders) s.addEventListener('input', grade);
grade();

/* Goggles */
const cmp = $('#cmp'), range = $('#cmp-r');
cmp.classList.add('js');
const slide = () => cmp.style.setProperty('--x', range.value + '%');
range.addEventListener('input', slide);
slide();

/* Der Sprachwechsel bleibt beim gleichen Abschnitt. */
$('.lang').addEventListener('click', e => { const s = parts.findLast(p => p.id && p.offsetTop <= scrollY + 100); if (s && s !== parts[0]) e.currentTarget.hash = s.id; });

/* Trailer */
const dialog = $('#player'), film = $('video', dialog);
function show(n) {
	film.poster = POSTER[n] ? MEDIA + POSTER[n] : '';
	film.src = MEDIA + (EN && n === '3' ? 'trailer-3-en' : 'trailer-' + n) + '.mp4';
	for (const b of $$('[data-t]', dialog)) b.setAttribute('aria-pressed', String(b.dataset.t === n));
	film.play().catch(() => {});
}
if (dialog.showModal) {
	for (const a of $$('[data-trailer]')) a.addEventListener('click', e => { e.preventDefault(); dialog.showModal(); show(a.dataset.trailer); });
	for (const b of $$('[data-t]', dialog)) b.onclick = () => show(b.dataset.t);
	$('#close').onclick = () => dialog.close();
	dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
	dialog.addEventListener('close', () => { film.pause(); film.removeAttribute('src'); film.load(); });
}

/* ===== The flight: a cave of blocks. In front the laser plane, behind it the map. ===== */
function flight(canvas) {
	const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' });
	if (!gl) return null;
	const VS = `#version 300 es
	in vec3 p; in vec2 uv; in vec4 edge; in vec2 info;
	uniform mat4 m; uniform vec3 eye;
	out vec3 w; out vec2 u; flat out vec4 e; flat out vec2 k; out float far;
	void main(){ w=p; u=uv; e=edge; k=info; far=length(p-eye); gl_Position=m*vec4(p,1.); }`;
	const FS = `#version 300 es
	precision highp float;
	in vec3 w; in vec2 u; flat in vec4 e; flat in vec2 k; in float far;
	uniform float laser; uniform vec3 drone; out vec4 c;
	float h(vec3 q){ return fract(sin(dot(q,vec3(12.9898,78.233,37.719)))*43758.5453); }
	vec3 ore(float t){ return t<1.5?vec3(1.,.72,.25):t<2.5?vec3(1.,.16,.12):t<3.5?vec3(.35,.92,1.):vec3(.93,.70,.55); }
	void main(){
		// rock: 16 pixels to the block, shaded by side
		vec3 cell=floor(w*8.+.001*vec3(1.,1.,1.));
		float grain=.72+.28*h(cell+k.x*7.);
		float side=k.x<1.5?.62:k.x<2.5?1.:k.x<3.5?.42:.8;
		float d=w.z-laser, fog=exp(-far*.034);
		vec3 rock=vec3(.17,.215,.255)*grain*side;
		bool isOre=k.y>.5;
		vec2 g=fract(u*4.); vec2 gi=floor(u*4.);
		float spot=step(.42,h(vec3(gi,k.y*3.)+floor(w-.001)));
		if(isOre) rock=mix(rock,ore(k.y)*.5*side,spot);
		// lit by the laser and, faintly, by the drone
		float glow=exp(-abs(d)*.42);
		vec3 col=rock*(vec3(.16)*fog+vec3(1.9,.17,.13)*glow+vec3(.5,.47,.44)/(1.+dot(w-drone,w-drone)*.08));
		// already measured: fine lines on the edges, dots on the surfaces
		float done=smoothstep(.0,.25,-d);
		vec2 f=fwidth(u)*1.15; vec4 near=vec4(u.x,1.-u.x,u.y,1.-u.y); vec4 wd=vec4(f.x,f.x,f.y,f.y);
		vec4 on=(1.-smoothstep(wd*.6,wd*1.5,near))*e;
		float dash=step(.28,fract(u.x*3.)), dash2=step(.28,fract(u.y*3.));
		float line=max(max(on.x,on.y)*dash2,max(on.z,on.w)*dash);
		vec2 q=abs(fract(u*3.)-.5); vec2 qf=fwidth(u*3.);
		float dot_=(1.-smoothstep(.0,1.,max(q.x/qf.x,q.y/qf.y)-.55))*smoothstep(.5,.12,max(qf.x,qf.y));
		float keep=exp(-far*.03);
		vec3 map=vec3(.62,.90,.70);
		col=mix(col,col*.55,done);
		col+=map*(line*.85+dot_*.16)*done*keep;
		if(isOre){ float sq=step(.18,g.x)*step(g.x,.82)*step(.18,g.y)*step(g.y,.82); col=mix(col,ore(k.y)*(.55+.45*keep),sq*spot*done); }
		// the cut itself
		float t=fwidth(w.z)*1.1+.018;
		float cut=(1.-smoothstep(t*.6,t*1.7,abs(d)))*step(k.x,3.5); // not on walls that lie in the plane
		col=mix(col,vec3(1.,.34,.27),cut);
		c=vec4(pow(col,vec3(.86)),1.);
	}`;
	// laser plane and drone: flat shapes in the space of the cave
	const VS2 = `#version 300 es
	in vec2 q; uniform mat4 m; uniform vec3 at; uniform float size; uniform vec3 rx; uniform vec3 ry; out vec2 v;
	void main(){ v=q; gl_Position=m*vec4(at+(rx*q.x+ry*q.y)*size,1.); }`;
	const FS2 = `#version 300 es
	precision highp float; in vec2 v; uniform int kind; uniform float time; out vec4 c;
	float n(float a){ float i=floor(a),f=fract(a); f=f*f*(3.-2.*f); return mix(fract(sin(i*91.7)*4375.5),fract(sin((i+1.)*91.7)*4375.5),f); }
	void main(){
		float r=length(v);
		if(kind==0){
			float a=atan(v.y,v.x)+3.1416;
			float rays=.35+.65*n(a*13.+time*.5)*n(a*31.-time*.3);
			float al=.34*rays*exp(-r*1.4);
			c=vec4(vec3(1.,.10,.07)*al,al*.4);
		} else {
			if(r>1.) discard;
			vec3 nn=vec3(v,sqrt(1.-r*r));
			float l=.22+.75*max(0.,dot(nn,normalize(vec3(-.4,.75,.5))));
			vec3 col=vec3(.62,.68,.72)*l;
			col=mix(col,vec3(.05),step(abs(v.y+.12),.13));
			col=mix(col,vec3(1.,.27,.2),step(abs(v.y+.12),.05));
			c=vec4(col,1.);
		}
	}`;
	const make = (vs, fs) => {
		const p = gl.createProgram();
		for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
			const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
			if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(o)); return null; }
			gl.attachShader(p, o);
		}
		gl.linkProgram(p);
		return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
	};
	const rock = make(VS, FS), flat = make(VS2, FS2);
	if (!rock || !flat) return null;
	const U = {}, at = (p, n) => U[n + (p === rock)] ??= gl.getUniformLocation(p, n);

	// --- the cave
	const hash = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1274126177); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
	const s = t => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
	const noise = (x, y, z) => {
		const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = s(x - X), v = s(y - Y), w = s(z - Z);
		const q = (a, b) => mix(hash(X, Y + a, Z + b), hash(X + 1, Y + a, Z + b), u);
		return mix(mix(q(0, 0), q(1, 0), v), mix(q(0, 1), q(1, 1), v), w);
	};
	const px = z => Math.sin(z * .042) * 6 + Math.sin(z * .017 + 1) * 5, py = z => Math.sin(z * .031 + 2) * 3;
	const R = 15, L = 16;                                    // half width, length of a piece
	const open = (x, y, z) => {
		const dx = x + .5 - px(z), dy = y + .5 - py(z);
		if (dx * dx + dy * dy < 5) return true;               // the way of the drone stays free
		const r = 6.6 + 2.6 * Math.sin(z * .06) + (noise(x * .17, y * .17, z * .17) - .5) * 8 + (noise(x * .45 + 40, y * .2, z * .45) - .5) * 3.4;
		return dx * dx * .72 + dy * dy * 1.35 < r * r;
	};
	const pieces = new Map(), stride = 11 * 4;
	const index = gl.createBuffer(), MAXF = 9000, ids = new Uint16Array(MAXF * 6);
	for (let i = 0; i < MAXF; i++) ids.set([0, 1, 2, 0, 2, 3].map(k => k + i * 4), i * 6);
	const SIDES = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]];
	function piece(n) {
		const z0 = n * L, cx = Math.round(px(z0 + L / 2)), cy = Math.round(py(z0 + L / 2)), W = R * 2 + 3, D = L + 2;
		const grid = new Uint8Array(W * W * D), G = (x, y, z) => grid[(x + 1) + W * ((y + 1) + W * (z + 1))];
		for (let z = -1; z <= L; z++) for (let y = -1; y < W - 1; y++) for (let x = -1; x < W - 1; x++)
			grid[(x + 1) + W * ((y + 1) + W * (z + 1))] = x < 0 || y < 0 || x >= W - 2 || y >= W - 2 ? 0 : +open(cx - R + x, cy - R + y, z0 + z);
		const out = [];
		for (let z = 0; z < L; z++) for (let y = 0; y < W - 2; y++) for (let x = 0; x < W - 2; x++) {
			if (G(x, y, z)) continue;
			const wx = cx - R + x, wy = cy - R + y, wz = z0 + z;
			let kind = -1;
			for (const [ax, dir] of SIDES) {
				const nb = [x, y, z]; nb[ax] += dir;
				if (nb[0] < -1 || nb[1] < -1 || nb[0] > W - 2 || nb[1] > W - 2 || !G(...nb)) continue;
				if (kind < 0) {                                   // ores in small veins
					const v = noise(wx * .33 + 9, wy * .33, wz * .33 + 70);
					kind = v > .79 && hash(wx, wy, wz) > .35 ? 1 + Math.floor(hash(wx >> 3, wy >> 3, wz >> 3) * 4) : 0;
				}
				const a = (ax + 1) % 3, b = (ax + 2) % 3;
				// An edge counts where the surface does not simply go on.
				const crease = (axis, d) => { const o = [x, y, z], f = [...nb]; o[axis] += d; f[axis] += d; return +(G(...o) || !G(...f)); };
				const e = [crease(a, -1), crease(a, 1), crease(b, -1), crease(b, 1)];
				const side = ax === 1 ? (dir > 0 ? 2 : 3) : ax === 0 ? 1 : 4;
				for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
					const p = [wx, wy, wz]; p[ax] += dir > 0 ? 1 : 0; p[a] += i; p[b] += j;
					out.push(p[0], p[1], p[2], i, j, ...e, side, kind);
				}
			}
		}
		const vao = gl.createVertexArray(), buf = gl.createBuffer(), count = Math.min(out.length / 44, MAXF);
		gl.bindVertexArray(vao);
		gl.bindBuffer(gl.ARRAY_BUFFER, buf);
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
		let o = 0;
		for (const [name, size] of [['p', 3], ['uv', 2], ['edge', 4], ['info', 2]]) {
			const l = gl.getAttribLocation(rock, name);
			gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride, o); o += size * 4;
		}
		return { vao, buf, count: count * 6 };
	}
	gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
	gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ids, gl.STATIC_DRAW);
	const quad = gl.createVertexArray();
	gl.bindVertexArray(quad);
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
	const ql = gl.getAttribLocation(flat, 'q');
	gl.enableVertexAttribArray(ql); gl.vertexAttribPointer(ql, 2, gl.FLOAT, false, 0, 0);

	// --- camera
	const sub = (a, b) => a.map((v, i) => v - b[i]), dotp = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
	const unit = a => { const l = Math.hypot(...a); return a.map(v => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
	const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[i * 4 + j] += b[i * 4 + k] * a[k * 4 + j]; return o; };
	let z = 24, time = 0, aimX = 0, aimY = 0, lookX = 0, lookY = 0, last = 0, raf = 0, visible = true, sharp = Math.min(devicePixelRatio || 1, 1.5), slow = 0;
	function draw() {
		const w = Math.round(canvas.clientWidth * sharp), h = Math.round(canvas.clientHeight * sharp);
		if (!w || !h) return;
		if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
		const n0 = Math.floor(z / L), wide = w / h;
		for (const [n, p] of pieces) if (n < n0 - 1 || n > n0 + 5) { gl.deleteBuffer(p.buf); gl.deleteVertexArray(p.vao); pieces.delete(n); }
		// at most one new piece in a frame, except at the start
		for (let n = n0, made = pieces.size < 4 ? -9 : 0; n <= n0 + 4 && made < 1; n++) if (!pieces.has(n)) { pieces.set(n, piece(n)); made++; }
		const lead = 15 + 2.5 * Math.sin(time * .35), laser = z + lead;
		const eye = [px(z), py(z) + .3, z], to = [mix(px(z + 12), px(laser), .5) + lookX * 5, py(z + 13) + lookY * 3, z + 13];
		// The cave sits to the right of the words on wide screens, above them on narrow ones.
		const f = unit(sub(to, eye)), rx = unit(cross(f, [0, 1, 0])), ry = cross(rx, f);
		const zoom = 1 / Math.tan(.62) * (wide < 1 ? .78 : 1), A = .1, B = 90;
		const view = new Float32Array([rx[0], ry[0], -f[0], 0, rx[1], ry[1], -f[1], 0, rx[2], ry[2], -f[2], 0, -dotp(rx, eye), -dotp(ry, eye), dotp(f, eye), 1]);
		const sx = wide > 1.3 ? -.24 : 0, sy = wide > 1.3 ? 0 : -.62;
		const m = mul(new Float32Array([zoom / Math.max(wide, .62), 0, 0, 0, 0, zoom * Math.min(1, wide / .62), 0, 0, sx, sy, -(B + A) / (B - A), -1, 0, 0, -2 * A * B / (B - A), 0]), view);
		const drone = [px(laser), py(laser) + Math.sin(time * 1.3) * .12, laser];
		gl.viewport(0, 0, w, h);
		gl.clearColor(.02, .028, .036, 1);
		gl.depthMask(true);
		gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
		gl.enable(gl.DEPTH_TEST);
		gl.disable(gl.BLEND);
		gl.useProgram(rock);
		gl.uniformMatrix4fv(at(rock, 'm'), false, m);
		gl.uniform3fv(at(rock, 'eye'), eye); gl.uniform3fv(at(rock, 'drone'), drone); gl.uniform1f(at(rock, 'laser'), laser);
		for (const p of pieces.values()) { gl.bindVertexArray(p.vao); gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_SHORT, 0); }
		gl.useProgram(flat);
		gl.bindVertexArray(quad);
		gl.uniformMatrix4fv(at(flat, 'm'), false, m);
		gl.uniform1f(at(flat, 'time'), time);
		gl.uniform3fv(at(flat, 'at'), drone);
		gl.uniform1i(at(flat, 'kind'), 1); gl.uniform1f(at(flat, 'size'), .42);
		gl.uniform3fv(at(flat, 'rx'), rx); gl.uniform3fv(at(flat, 'ry'), ry);
		gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
		gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
		gl.uniform1i(at(flat, 'kind'), 0); gl.uniform1f(at(flat, 'size'), 16);
		gl.uniform3f(at(flat, 'rx'), 1, 0, 0); gl.uniform3f(at(flat, 'ry'), 0, 1, 0);
		gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
	}
	function frame(now) {
		raf = 0;
		const gap = now - last, dt = Math.min(gap, 50) / 1000;
		last = now;
		z += dt * 4.6; time += dt;
		if (z > 4000) z = 24;
		lookX += (aimX - lookX) * Math.min(1, dt * 3); lookY += (aimY - lookY) * Math.min(1, dt * 3);
		// a weak graphics chip gets fewer pixels
		if (gap > 26 && gap < 120) slow++; else if (slow > 0) slow--;
		if (slow > 90 && sharp > .75) { sharp *= .75; slow = 0; }
		draw();
		wake();
	}
	function wake() {
		const run = moving && visible && !document.hidden;
		if (run && !raf) { raf = requestAnimationFrame(t => { if (t - last > 200) last = t - 16; frame(t); }); }
		if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
	}
	const point = e => { const b = canvas.getBoundingClientRect(); aimX = -Math.max(-1, Math.min(1, (e.clientX - b.left) / b.width * 2 - 1)); aimY = Math.max(-1, Math.min(1, 1 - (e.clientY - b.top) / b.height * 2)); };
	canvas.closest('section').addEventListener('pointermove', point, { passive: true });
	const seenWatch = new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }), sizeWatch = new ResizeObserver(() => draw());
	seenWatch.observe(canvas); sizeWatch.observe(canvas);
	canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); visible = false; wake(); canvas.hidden = true; canvas.parentNode.classList.remove('gl'); });
	draw();
	canvas.parentNode.classList.add('gl');
	return { wake };
}
const canvas = $('#cave');
try { cave = flight(canvas); } catch (e) { console.warn(e); }
if (cave) cave.wake(); else canvas.hidden = true;
}
