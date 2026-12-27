{
	const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
	const T = document.documentElement.lang === 'en' ? ['Nothing found', 'section', 'sections'] : ['Nichts gefunden', 'Abschnitt', 'Abschnitte'];
	const toc = $('#toc'), q = $('#q'), out = $('#treffer'), narrow = matchMedia('(max-width: 900px)');
	$('#suche').hidden = false;
	const fold = () => { toc.open = !narrow.matches; };
	fold(); narrow.addEventListener('change', fold);
	toc.addEventListener('click', e => { if (narrow.matches && e.target.closest('a')) toc.open = false; });

	/* Suche: jedes Wort muss in Titel, Text oder Rezept vorkommen */
	const plain = s => s.toLowerCase().replace(/\u00ad/g, '').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
	const links = new Map($$('#toc a').map(a => [a.hash.slice(1), a]));
	const sections = $$('main section').map(el => ({ el, title: plain($('h2', el).textContent), parts: $$('article', el).map(a => ({ el: a, text: plain(a.textContent) })) }));
	const mark = words => {
		if (!window.Highlight) return;
		CSS.highlights.delete('fund');
		if (!words.length) return;
		const ranges = [], walk = document.createTreeWalker($('main'), NodeFilter.SHOW_TEXT);
		for (let n; n = walk.nextNode();) {
			if (!n.parentElement.closest('article:not(.weg)')) continue;
			// Zeichenweise vereinfachen, damit die Stellen im Text stimmen
			let t = ''; const at = [];
			[...n.data].reduce((i, c) => { for (const p of plain(c)) { t += p; at.push([i, i + c.length]); } return i + c.length; }, 0);
			for (const w of words) for (let i = t.indexOf(w); i >= 0; i = t.indexOf(w, i + w.length)) {
				const r = new Range(); r.setStart(n, at[i][0]); r.setEnd(n, at[i + w.length - 1][1]); ranges.push(r);
			}
		}
		CSS.highlights.set('fund', new Highlight(...ranges));
	};
	const search = () => {
		const words = plain(q.value).split(/\s+/).filter(Boolean); let hits = 0;
		for (const s of sections) {
			let any = false;
			for (const p of s.parts) {
				const ok = words.every(w => p.text.includes(w) || s.title.includes(w));
				p.el.classList.toggle('weg', !ok); links.get(p.el.id)?.parentNode.classList.toggle('weg', !ok);
				any ||= ok; hits += ok;
			}
			s.el.classList.toggle('weg', !any); links.get(s.el.id)?.parentNode.classList.toggle('weg', !any);
		}
		out.textContent = !words.length ? '' : !hits ? T[0] : hits === 1 ? '1 ' + T[1] : hits + ' ' + T[2];
		mark(words);
	};
	q.addEventListener('input', search);
	q.addEventListener('keydown', e => { if (e.key === 'Escape') { q.value = ''; search(); } });
	addEventListener('keydown', e => { if (e.key === '/' && !e.target.matches('input')) { e.preventDefault(); q.focus(); } });
	// Ein Link im Text kann auf einen ausgeblendeten Abschnitt zeigen
	document.addEventListener('click', e => {
		const a = e.target.closest('main a[href^="#"]');
		if (a && $(a.hash)?.closest('.weg')) { q.value = ''; search(); }
	});

	/* Wo bin ich? */
	const spots = $$('article'); let now;
	const follow = () => {
		const cur = spots.filter(a => !a.classList.contains('weg') && a.getBoundingClientRect().top < 160).pop();
		if (cur === now) return;
		if (now) links.get(now.id)?.removeAttribute('aria-current');
		now = cur;
		const a = now && links.get(now.id);
		if (!a) return;
		a.setAttribute('aria-current', 'true');
		if (!narrow.matches) { const box = $('aside'), r = a.getBoundingClientRect(), b = box.getBoundingClientRect(); if (r.top < b.top + 40 || r.bottom > b.bottom - 20) box.scrollTop += r.top - b.top - b.height / 2; }
	};
	addEventListener('scroll', follow, { passive: true }); follow();
	// Der Sprachwechsel bleibt beim gleichen Abschnitt
	$('.lang').addEventListener('click', e => { if (now && scrollY > 200) e.currentTarget.hash = now.id; });
}
