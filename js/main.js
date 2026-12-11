(() => {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;

  /* ---------- Loader (une fois par visite) ---------- */
  const loader = $('.loader');
  if (root.classList.contains('loading')) {
    const started = performance.now();
    let done = false;
    const finish = () => {
      if (done) return; done = true;
      setTimeout(() => {
        loader.classList.add('is-done');
        setTimeout(() => root.classList.remove('loading'), 600);
        try { sessionStorage.setItem('zenith-seen', '1'); } catch { /* stockage bloqué */ }
      }, Math.max(0, 900 - (performance.now() - started)));
    };
    addEventListener('load', finish);
    setTimeout(finish, 2500);
  }

  /* ---------- Réseaux sociaux (js/config.js) ---------- */
  $$('[data-social]').forEach(a => { const url = (window.SOCIAL || {})[a.dataset.social]; if (url) a.href = url; });

  /* ---------- Langue (FR / EN) ---------- */
  const store = {
    get() { try { return localStorage.getItem('zenith-lang'); } catch { return null; } },
    set(v) { try { localStorage.setItem('zenith-lang', v); } catch { /* stockage bloqué */ } }
  };
  let lang = 'fr';
  function setLang(next, save) {
    lang = I18N[next] ? next : 'fr';
    const d = I18N[lang];
    document.documentElement.lang = lang;
    $$('[data-i18n]').forEach(el => { const v = d[el.dataset.i18n]; if (v !== undefined) el.textContent = v; });
    $$('[data-i18n-attr]').forEach(el => el.dataset.i18nAttr.split(',').forEach(pair => {
      const [attr, key] = pair.split(':'); if (d[key] !== undefined) el.setAttribute(attr, d[key]);
    }));
    $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang));
    if (save) store.set(lang);
  }
  const asked = new URLSearchParams(location.search).get('lang');
  setLang(asked || store.get() || 'fr', Boolean(asked));
  $$('[data-lang]').forEach(b => b.addEventListener('click', () => {
    setLang(b.dataset.lang, true);
    const url = new URL(location.href);
    if (url.searchParams.has('lang')) { url.searchParams.set('lang', lang); history.replaceState(null, '', url); }
    const status = $('.form__status'); if (status && status.textContent) status.textContent = I18N[lang]['c.sent'];
  }));
  $$('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });

  /* ---------- En-tête, menu, retour en haut ---------- */
  const header = $('.header'), burger = $('.burger'), nav = $('.nav'), totop = $('.totop');
  function onScroll() {
    const max = root.scrollHeight - innerHeight;
    const p = max > 0 ? Math.min(scrollY / max, 1) : 0;
    header.classList.toggle('is-stuck', scrollY > 60);
    header.style.setProperty('--p', p);
    totop.style.setProperty('--p', p);
    totop.classList.toggle('is-on', scrollY > 500);
  }
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  totop.addEventListener('click', () => { scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }); $('.brand').focus({ preventScroll: true }); });

  const sub = $('.has-sub'), subBtn = $('.sub-toggle');
  const setSub = open => { sub.classList.toggle('is-open', open); subBtn.setAttribute('aria-expanded', open); };
  subBtn.addEventListener('click', () => { sub.classList.remove('is-closed'); setSub(!sub.classList.contains('is-open')); });
  sub.addEventListener('mouseleave', () => { sub.classList.remove('is-closed'); setSub(false); });
  sub.addEventListener('focusout', e => { if (!sub.contains(e.relatedTarget)) { sub.classList.remove('is-closed'); if (innerWidth > 960) setSub(false); } });
  const closeMenu = () => { nav.classList.remove('is-open'); burger.setAttribute('aria-expanded', 'false'); setSub(false); };
  burger.addEventListener('click', () => { const open = nav.classList.toggle('is-open'); burger.setAttribute('aria-expanded', open); });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (sub.matches(':hover, :focus-within') && innerWidth > 960) sub.classList.add('is-closed');
    setSub(false);
    if (nav.classList.contains('is-open')) { closeMenu(); burger.focus(); }
  });
  nav.addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); });

  /* ---------- Diaporama d'accueil ---------- */
  const slider = $('.slider');
  if (slider) {
    const slides = $$('.slide', slider), dots = $$('.dotbar', slider), pause = $('.pause', slider);
    let i = 0, timer, paused = reduced, left = 7000, since = 0;
    const run = () => { clearTimeout(timer); if (paused) return; since = performance.now(); timer = setTimeout(() => go(i + 1), left); };
    const go = n => {
      slides[i].classList.remove('is-on'); dots[i].classList.remove('is-on');
      i = (n + slides.length) % slides.length;
      void slider.offsetWidth; // relance les animations
      slides[i].classList.add('is-on'); dots[i].classList.add('is-on');
      left = 7000; run();
    };
    const setPaused = v => {
      if (v && !paused) left = Math.max(500, left - (performance.now() - since));
      paused = v; pause.setAttribute('aria-pressed', v); slider.classList.toggle('is-paused', v); run();
    };
    dots.forEach((d, n) => d.addEventListener('click', () => go(n)));
    pause.addEventListener('click', () => setPaused(!paused));
    if (reduced) setPaused(true); else run();
  }

  /* ---------- Apparitions et compteurs ---------- */
  function count(el) {
    const end = Number(el.dataset.count);
    if (reduced) return;
    const start = performance.now();
    const tick = now => {
      const p = Math.min((now - start) / 1400, 1);
      el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  const targets = $$('[data-reveal], [data-count]');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      if (e.target.dataset.count) count(e.target);
      io.unobserve(e.target);
    }), { threshold: 0.25 });
    targets.forEach(el => io.observe(el));
  } else targets.forEach(el => el.classList.add('is-in'));

  /* ---------- Galerie : filtres et visionneuse ---------- */
  const gallery = $('.gallery'), box = $('.lightbox');
  if (gallery) {
    const shots = $$('.shot', gallery);
    $$('[data-filter]').forEach(btn => btn.addEventListener('click', () => {
      const f = btn.dataset.filter;
      $$('[data-filter]').forEach(b => b.setAttribute('aria-pressed', b === btn));
      shots.forEach(s => { s.hidden = f !== 'all' && !s.dataset.cat.split(' ').includes(f); });
      gallery.classList.toggle('is-filtered', f !== 'all');
    }));
    let current = 0;
    const visible = () => shots.filter(s => !s.hidden);
    const show = i => {
      const list = visible(); current = (i + list.length) % list.length;
      const src = $('img', list[current]);
      $('img', box).src = src.src; $('img', box).alt = src.alt;
      $('p', box).textContent = $('span', list[current]).textContent;
    };
    shots.forEach(s => $('button', s).addEventListener('click', () => { show(visible().indexOf(s)); box.showModal(); }));
    $$('.lb-nav', box).forEach(b => b.addEventListener('click', () => show(current + Number(b.dataset.dir))));
    box.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') show(current + 1);
      if (e.key === 'ArrowLeft') show(current - 1);
    });
    box.addEventListener('click', e => { if (e.target === box) box.close(); });
  }

  /* ---------- Service présélectionné dans le formulaire ---------- */
  const wanted = new URLSearchParams(location.search).get('service');
  const select = $('select[name=domain]');
  if (select && wanted && [...select.options].some(o => o.value === wanted)) select.value = wanted;

  /* ---------- Formulaire : ouvre la messagerie du visiteur ---------- */
  const form = $('#contact-form');
  if (form) form.addEventListener('submit', e => {
    e.preventDefault();
    const d = new FormData(form), t = I18N[lang];
    const line = (key, name) => `${t[key]} : ${d.get(name) || '-'}`;
    const domain = form.elements.domain.selectedOptions[0].textContent;
    const body = [line('c.name', 'name'), line('c.company', 'company'), line('c.email', 'email'), line('c.tel', 'tel'),
      `${t['c.domain']} : ${domain}`, '', d.get('message')].join('\n');
    location.href = `mailto:${form.dataset.to}?subject=${encodeURIComponent(`${domain} - ${d.get('name')}`)}&body=${encodeURIComponent(body)}`;
    $('.form__status', form).textContent = t['c.sent'];
  });
})();
