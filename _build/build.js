#!/usr/bin/env node
/*
 * Graphic Era landing pages (/lp/<slug>/) in the visit-page design (D:\CP\visitpage).
 *
 *   node _build/build.js mba            # build only these pages (index.html + thankyou.html)
 *   node _build/build.js --all          # build every page in pages.json (except SKIP)
 *
 * Inputs
 *   _build/pages.json        per page: label, departments, form (eduleap | npf | otp), tracking tags
 *   _build/v2/content.json   per page copy: hero, overview, highlights, careers
 *   _build/v2/faqs.json      per page FAQs
 *   _build/v2/stories.json   course placement cards (MBA / MCA / B.Tech)
 *   _build/v2/visit.html     source for shared sections and campus photography
 *   _build/v2/visit-style.css + lp-additions.css  ->  assets/v2/css/style.css
 *   assets/etc/courses.json  programme list
 *
 * The old "reg (2)" builder is kept as _build/build-reg2.js (still used for gehu).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const V2 = path.join(__dirname, 'v2');
const SITE = 'https://lp.geuni.in';
const SESSION = '2027–28';
const SKIP = ['gehu']; // Graphic Era Hill University: different institution and branding

const read = (p) => fs.readFileSync(p, 'utf8');
const PAGES = JSON.parse(read(path.join(__dirname, 'pages.json')));
const CONTENT = JSON.parse(read(path.join(V2, 'content.json')));
const FAQS = JSON.parse(read(path.join(V2, 'faqs.json')));
const STORIES = JSON.parse(read(path.join(V2, 'stories.json')));
const COURSES = JSON.parse(read(path.join(ROOT, 'assets', 'etc', 'courses.json')));
const VISIT = read(path.join(V2, 'visit.html'));

/* ---------- helpers ---------- */
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const abs = (s) => s.replace(/(^|[\s"',(])assets\//g, '$1/lp/assets/v2/');
function cut(str, start, end, { include = true } = {}) {
  const a = str.indexOf(start);
  if (a < 0) throw new Error('visit.html marker not found: ' + start);
  const b = str.indexOf(end, a + start.length);
  if (b < 0) throw new Error('visit.html marker not found: ' + end);
  return include ? str.slice(a, b + end.length) : str.slice(a, b);
}
const section = (cls) => cut(VISIT, `<section class="${cls}"`, '</section>');
const hash = (s) => crypto.createHash('md5').update(s).digest('hex').slice(0, 8);
const ICON = (id) => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;

/* ---------- shared assets: CSS bundle + cache-busting versions ---------- */
const CSS = read(path.join(V2, 'visit-style.css')) + '\n' + read(path.join(V2, 'lp-additions.css'));
fs.writeFileSync(path.join(ROOT, 'assets', 'v2', 'css', 'style.css'), CSS);
const CSS_V = hash(CSS);
const THEME_V = hash(read(path.join(ROOT, 'assets', 'v2', 'js', 'enquiry-theme.js')));

/* ---------- pieces cut from the visit page ---------- */
const SPRITE = (() => { const i = VISIT.indexOf('<a class="skip"'); const a = VISIT.indexOf('<svg width="0"'); return VISIT.slice(a, VISIT.lastIndexOf('</svg>', i) + 6); })();
const HERO_PRELOADS = abs([...VISIT.matchAll(/<link rel="preload" as="image"[^>]*>/g)].map((m) => m[0]).join('\n  '));
const HERO_MEDIA = abs(cut(VISIT, '<picture class="hero__media">', '</picture>'));
const TAPES = abs(cut(VISIT, '<div class="tapes">', '\n  <!-- ', { include: false })).trimEnd();
const ABOUT = abs(section('sec about'));
const ABOUT_PHOTOS = cut(ABOUT, '<div class="fan"', '</div>');
const ACCR = abs(VISIT.match(/<ul class="accr"[\s\S]*?<\/ul>/)[0]);
const WHY = abs(section('sec why'));
const ALL_PROGRAMMES = abs(VISIT.slice(VISIT.indexOf('<div class="xp">'), VISIT.indexOf('\n', VISIT.indexOf('<div class="xp">'))));
const ARCHES = abs(VISIT.match(/<ul class="arches"[\s\S]*?<\/ul>/)[0]);
const RECRUIT = abs(cut(VISIT, '<div class="recruit">', '\n    <div class="wrap stories">', { include: false })).trimEnd();
const RAIL_ITEMS = [...VISIT.match(/<ul class="rail"[\s\S]*?<\/ul>/)[0].matchAll(/<li class="story">[\s\S]*?<\/li>/g)].map((m) => abs(m[0]));
const CAMPUS = abs(section('sec campus'));
const ADMISSIONS = abs(section('sec adm'));
const COMMON_FAQS = [...section('sec faq').matchAll(/<summary>([\s\S]*?)<span class="qa__i"[\s\S]*?<\/summary>\s*<p>([\s\S]*?)<\/p>/g)]
  .map((m) => ({ q: m[1].trim(), aHtml: m[2].trim() }));
const FOOTER = abs(cut(VISIT, '<footer class="ftr">', '</footer>')).replace(/href="#about"/g, 'href="#overview"').replace('>About<', '>Overview<');

/* ---------- tracking (GTM, gtag, Meta Pixel, NPF tracker) ---------- */
/* On landing pages the tags start on first interaction (or 7 s after load) to keep them out of
   the critical path; on thank-you pages they load normally so conversions always fire.
   NPF thank-you pages use mode 'top': the page is first opened inside the form iframe, so the tags run
   only in the top-level tab (once per submission, never twice). */
const LAZY_LOADER = `<script>(function(){var d=0;function r(){if(d)return;d=1;Array.prototype.forEach.call(document.querySelectorAll('script[type="text/lazyjs"]'),function(o){var s=document.createElement('script');if(o.getAttribute('data-src')){s.src=o.getAttribute('data-src');s.async=true}else{s.text=o.text}o.parentNode.replaceChild(s,o)})}['pointerdown','touchstart','keydown','scroll','mousemove'].forEach(function(e){addEventListener(e,r,{once:true,passive:true})});addEventListener('load',function(){setTimeout(r,7000)})})();</script>`;
const TOP_LOADER = `<script>if(window.top===window.self){Array.prototype.forEach.call(document.querySelectorAll('script[type="text/topjs"]'),function(o){var s=document.createElement('script');if(o.getAttribute('data-src')){s.src=o.getAttribute('data-src');s.async=true}else{s.text=o.text}o.parentNode.replaceChild(s,o)})}</script>`;
function trackingTags(track, mode) {
  // mode: true = lazy (landing pages) · false = load now · 'top' = load now, top-level tab only
  if (!track || !track.scripts || !track.scripts.length) return '';
  const type = mode === 'top' ? 'text/topjs' : mode ? 'text/lazyjs' : '';
  return track.scripts.map((s) => s.src
    ? (type ? `<script type="${type}" data-src="${esc(s.src)}"></script>` : `<script async src="${esc(s.src)}"></script>`)
    : `<script${type ? ` type="${type}"` : ''}>\n${s.code}\n</script>`).join('\n') + (mode === 'top' ? '\n' + TOP_LOADER : mode ? '\n' + LAZY_LOADER : '');
}

/* NoPaperForms opens its redirect URL (thankyou.html) inside the form iframe. There the page shows only a
   compact "Enquiry received" card and moves the whole tab to the full thank-you page. Needs the redirect URL
   in the NPF admin to be on the same origin as the landing page; if the browser blocks it, the card keeps a
   "Continue" link. */
const FRAME_BREAKOUT = `<script>
  (function () {
    if (window.top === window.self) return;
    document.documentElement.classList.add('ty-framed');
    try { window.top.location.href = window.location.href; } catch (e) { /* blocked: compact card + Continue link stay */ }
  })();
</script>`;

/* ---------- page data ---------- */
const LEVEL_GROUP = (lv) => (lv === 'UG' ? 'ug' : lv === 'PG' ? 'pg' : 'dip');
const LEVEL_ORDER = { ug: 0, pg: 1, dip: 2 };
const TECH = ['cse', 'ece', 'ee', 'me', 'civil', 'aerospace', 'biotech', 'engineering', 'computer-application'];
const INTL = ['international', 'nepal', 'admissions2027'];

function pageData(p) {
  const c = CONTENT[p.slug] || {};
  const courses = (p.depts || []).length
    ? COURSES.filter((x) => p.depts.includes(x.department))
      .map((x, i) => ({ ...x, i }))
      .sort((a, b) => LEVEL_ORDER[LEVEL_GROUP(a.level)] - LEVEL_ORDER[LEVEL_GROUP(b.level)] || a.i - b.i)
    : [];
  const name = c.name !== undefined ? c.name : p.label;
  // the flagship programme (title equal to the page label, e.g. "MBA") leads the list
  const lead = courses.findIndex((x) => x.title === p.label);
  if (lead > 0) courses.unshift(courses.splice(lead, 1)[0]);
  return { p, c, name, courses, slug: p.slug };
}

function durations(list) {
  return [...new Set(list.map((x) => x.duration).filter(Boolean))];
}

/* ---------- header, nav ---------- */
function header(d, prefix = '') {
  const links = [['overview', 'Overview'], ['programmes', 'Programmes'], ['why', 'Why GEU'], ['placements', 'Placements'], ...(d.c.noCampus ? [] : [['campus', 'Campus']]), ['admissions', 'Admissions'], ['faq', 'FAQs']];
  return `<header class="hdr" id="hdr">
  <div class="hdr__bar">
    <a class="hdr__logo" href="${prefix}#top" aria-label="Graphic Era (Deemed to be University), back to top">
      <img src="/lp/assets/v2/brand/logo-dark.svg" width="160" height="49" alt="Graphic Era (Deemed to be University)">
    </a>
    <nav class="hdr__nav" aria-label="Primary">
      ${links.slice(0, 6).map(([id, t]) => `<a href="${prefix}#${id}">${t}</a>`).join('')}
    </nav>
    <a class="btn btn--gold btn--sm hdr__cta" href="${prefix}#apply">Apply now${ICON('i-arrow')}</a>
    <a class="hdr__menu" href="#menu" aria-label="Open menu">${ICON('i-menu')}</a>
    <a class="hdr__menu hdr__x" href="#_" aria-label="Close menu">${ICON('i-close')}</a>
  </div>
  <div class="menu" id="menu">
    <nav aria-label="Sections">
      ${links.map(([id, t], i) => `<a href="${prefix}#${id}"><span class="mono">${String(i + 1).padStart(2, '0')}</span>${t}</a>`).join('\n      ')}
    </nav>
    <a class="btn btn--gold" href="${prefix}#apply">Apply for ${SESSION}${ICON('i-arrow')}</a>
  </div>
  <a class="scrim" href="#_" tabindex="-1" aria-hidden="true"></a>
</header>`;
}

/* ---------- hero + enquiry form ---------- */
const DEFAULT_STATS = [['#48', 'NIRF 2025', 'University category'], ['A+', 'NAAC grade', 'Accredited in 2022'], ['₹61.99 L', 'Top package', 'B.Tech CSE · Batch 2025'], ['240+', 'Patents granted', 'Research &amp; innovation']];
const DEFAULT_FACTS = ['NAAC A+', 'NIRF #48', '140+ programmes'];

function slotHead(d) {
  const facts = d.c.facts || DEFAULT_FACTS;
  return `<div class="slot__head">
          <span class="slot__badge">${esc(d.name ? `${d.name} · ${SESSION}` : `Admissions ${SESSION}`)}</span>
          <p class="slot__title">Start your enquiry</p>
          <p class="slot__sub">An admissions counsellor will call you back.</p>
          <ul class="slot__facts">${facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
        </div>`;
}

function formEduleap(d) {
  const f = d.p.form;
  const attrs = Object.entries(f.attrs).map(([k, v]) => `\n             ${k}="${esc(v)}"`).join('');
  const facts = (d.c.facts || DEFAULT_FACTS).join('|');
  const thankyou = (f.useWidgetSettings && f.attrs['data-redirect-url']) || `/lp/${d.slug}/thankyou.html`;
  return `<!-- LeadSpan Lead Capture Widget: ${esc(f.attrs['data-widget-key'])} (themed by /lp/assets/v2/js/enquiry-theme.js) -->
        <div data-eduleap-widget="true"${attrs}${f.useWidgetSettings ? '\n             data-geu-copy="widget"' : ''}
             data-geu-badge="${esc(d.name ? `${d.name} · ${SESSION}` : `Admissions ${SESSION}`)}"
             data-geu-facts="${esc(facts)}"
             data-thankyou="${esc(thankyou)}">
        </div>`;
}

/* NoPaperForms widget in the visit-page card (header band + iframe). The card grows with the form:
   its height is the header plus f.height (phones) / f.heightWide (desktop), set on the slot in hero(). */
function formNpf(d) {
  const f = d.p.form;
  return `<div class="hero__form-head">
          <h2 class="hero__form-title">Start your enquiry <span class="hero__form-badge">${esc(SESSION)}</span></h2>
          <p class="hero__form-subtitle">An admissions counsellor will call you back.</p>
        </div>
        <!-- NoPaperForms enquiry widget. Form height: "height" / "heightWide" in _build/pages.json -->
        <div class="npf_wgts" data-height="${esc(f.height)}" data-w="${esc(f.key)}"></div>`;
}

function formOtp(d) {
  const f = d.p.form;
  const field = (id, label, input, err) => `<div class="field">
              <label for="${id}">${label}</label>
              ${input}
              <small class="err hidden" id="error-${id}">${err}</small>
            </div>`;
  const deptCourse = f.dept
    ? `<div class="field" hidden>
              <label for="department">Department</label>
              <select id="department" name="department" required><option value="${esc(f.dept)}" selected>${esc(f.dept)}</option></select>
              <small class="err hidden" id="error-department">Select a department.</small>
            </div>
            ${field('course', 'Course', '<select id="course" name="course" required disabled><option value="">Programme of interest *</option></select>', 'Select a course.')}`
    : `<div class="row2">
            ${field('department', 'Department', '<select id="department" name="department" required><option value="">Department *</option></select>', 'Select a department.')}
            ${field('course', 'Course', '<select id="course" name="course" required disabled><option value="">Programme *</option></select>', 'Select a course.')}
            </div>`;
  return `${slotHead(d)}
        <div class="slot__body">
          <form class="lead" id="admissionForm" novalidate>
            ${field('name', 'Full name', '<input id="name" name="name" type="text" autocomplete="name" placeholder="Full name *" required/>', 'Enter a valid name (min 3 letters, alphabets only).')}
            ${field('email', 'Email address', '<input id="email" name="email" type="email" autocomplete="email" placeholder="Email address *" required/>', 'Enter a valid email.')}
            <div class="field">
              <label for="phone">Phone number</label>
              <div class="phone-row">
                <input id="phone" name="phone" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="10" placeholder="Mobile number *" required/>
                <button type="button" id="verifyPhoneBtn" class="verify-btn" onclick="triggerOTPVerification()" disabled>Verify</button>
              </div>
              <small class="err hidden" id="error-phone">Enter a valid 10-digit phone number.</small>
              <small id="phone-verified" style="display:none !important">Verified ✓</small>
            </div>
            <div class="row2">
            ${field('state', 'State', '<select id="state" name="state" required><option value="">State *</option></select>', 'Select a state.')}
            ${field('city', 'City', '<select id="city" name="city" required disabled><option value="">City *</option></select>', 'Select a city.')}
            </div>
            ${deptCourse}
            <div class="field">
              <label class="consent" for="consent">
                <input id="consent" name="consent" type="checkbox" required/>
                <span>I authorise Graphic Era to contact me by email, SMS, WhatsApp and call (overrides DND).</span>
              </label>
              <small class="err hidden" id="error-consent">You must agree before submitting.</small>
            </div>
            <button class="lead__submit" type="submit">Submit</button>
          </form>
          ${f.dept ? `<div id="courseFilterContainer" data-page-type="department" data-department="${esc(f.dept)}" hidden></div>` : ''}
        </div>`;
}

function formScripts(d) {
  const f = d.p.form;
  if (!hasForm(d)) return '';
  if (f.type === 'eduleap') {
    // LeadSpan (formerly staff-crm.vsilabs.co, same script). The widget's own data-redirect-url drops the
    // query string; enquiry-theme.js redirects first (1.5 s vs 2 s) to data-thankyou with UTMs/gclid kept.
    return `<script src="/lp/assets/v2/js/enquiry-theme.js?v=${THEME_V}" defer></script>
<script src="${esc(f.src || 'https://leadspan.io/widget/v1/eduleap-widget.js')}" async defer></script>`;
  }
  if (f.type === 'npf') {
    // NoPaperForms widget, loaded async as on the visit page. NPF serves only whitelisted domains, so on
    // file:// / localhost / LAN IPs the card shows blank at its real size instead of NPF's "403" page.
    return `<script>
  if (/^(localhost|127\\.|192\\.168\\.|10\\.|$)/.test(location.hostname)) {
    document.querySelectorAll('.npf_wgts').forEach(function (w) { w.classList.add('is-preview'); });
  }
  var s = document.createElement('script');
  s.type = 'text/javascript';
  s.async = true;
  s.src = 'https://7j9ve77513.in4.widgets.nopaperforms.com/vemwgts.js';
  document.body.appendChild(s);
</script>`;
  }
  const deptInit = f.dept
    ? `\n<script>document.addEventListener('DOMContentLoaded',function(){var n=0;(function w(){if(typeof populateCourses==='function'&&typeof formState!=='undefined'&&formState.coursesData){populateCourses(${JSON.stringify(f.dept)})}else if(n++<100){setTimeout(w,100)}})()});</script>`
    : '';
  return ['utm-handler', 'api-handler', 'otp-handler', 'form'].map((n) => `<script defer src="/lp/assets/js/${n}.js"></script>`).join('\n') + deptInit;
}

/* Which lead forms are rendered. Pages whose form type is not listed get no form yet (the right side of
   the hero stays empty) until their EduLeap widget code is added to pages.json as type "eduleap".
   To bring back the old forms temporarily: add 'npf' and/or 'otp' here and rebuild.
   A single page can switch its form on with "live": true in its pages.json form entry.
   LeadSpan widget (type "eduleap"): mba, law, engineering, admissions2027. Their previous NoPaperForms
   settings are kept as "npfBefore" in pages.json. */
const RENDER_FORMS = ['eduleap'];
const hasForm = (d) => RENDER_FORMS.includes(d.p.form.type) || d.p.form.live === true;

function hero(d) {
  const c = d.c;
  const stats = c.stats || DEFAULT_STATS;
  const form = !hasForm(d) ? '' : d.p.form.type === 'eduleap' ? formEduleap(d) : d.p.form.type === 'otp' ? formOtp(d) : formNpf(d);
  const f = d.p.form;
  const isNpf = f.type === 'npf';
  const slotClass = isNpf ? 'hero__slot hero__slot--npf' : 'hero__slot';
  const slotStyle = isNpf ? ` style="--npf-h:${esc(f.height)}${f.heightWide ? `;--npf-h-wide:${esc(f.heightWide)}` : ''}"` : '';
  const slot = form
    ? `<div class="${slotClass}"${slotStyle} id="apply" aria-label="${esc(d.name ? `${d.name} admissions` : 'Admissions')} enquiry form">
        ${form}
      </div>`
    : `<div id="apply"><!-- enquiry form goes here once its widget code is provided --></div>`;
  const pill = c.noCampus ? 'Graphic Era (Deemed to be University) · Online' : 'Graphic Era (Deemed to be University) · Dehradun';
  return `<section class="hero" id="top" aria-labelledby="hero-title">
    ${HERO_MEDIA}
    <div class="hero__veil" aria-hidden="true"></div>
    <svg class="topo hero__topo" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><use href="#topo"/></svg>
    <div class="hero__year" aria-hidden="true">27</div>

    <div class="wrap hero__grid">
      <div class="hero__copy">
        <p class="pill"><span class="pill__dot" aria-hidden="true"></span>${pill}</p>
        <h1 class="hero__title" id="hero-title">${c.h1 || `${esc(d.name)} Admissions<br><span class="hl">Open ${SESSION}</span>`}</h1>
        <p class="hero__lede">${esc(c.lede || '')}</p>
        <div class="hero__ctas">
          <a class="btn btn--gold btn--lg" href="#programmes">Explore programmes${ICON('i-down')}</a>
          <a class="btn btn--glass btn--lg" href="#admissions">How to apply${ICON('i-arrow')}</a>
        </div>
        <div class="alt">
          <div class="alt__ruler" aria-hidden="true"></div>
          <ol class="alt__list" aria-label="Key facts">
            ${stats.map((s, i) => `<li class="alt__mark" style="--i:${i}"><span class="alt__value">${s[0]}</span><span class="alt__label">${s[1]}</span><span class="alt__note">${s[2]}</span></li>`).join('\n            ')}
          </ol>
        </div>
      </div>
      ${slot}
    </div>
    <svg class="ridge ridge--hero" aria-hidden="true"><use href="#ridge"/></svg>
  </section>`;
}

/* ---------- 01 overview ---------- */
function overview(d) {
  const o = d.c.ovw;
  if (!o) return ABOUT.replace('id="about"', 'id="overview"');
  const levels = [...new Set(d.courses.map((x) => x.level))];
  const durs = durations(d.courses);
  const kf = o.kf || [[String(d.courses.length), 'Programmes'], [levels.join(' · ') || 'UG · PG', 'Levels'], [durs.length === 1 ? durs[0] : `${durs.length} durations`, 'Duration'], ['A+', 'NAAC grade']];
  return `<section class="sec ovw" id="overview" aria-labelledby="ovw-title">
    <div class="wrap about__grid">
      <div data-reveal>
        <p class="eyebrow">${esc(o.eyebrow)}</p>
        <h2 class="h2" id="ovw-title">${o.h2}</h2>
        <p class="lede">${esc(o.lede)}</p>
        <ul class="kf" aria-label="Programme facts">${kf.map(([v, l]) => `<li><b>${esc(v)}</b><span>${esc(l)}</span></li>`).join('')}</ul>
      </div>
      ${ABOUT_PHOTOS}
    </div>
    <div class="wrap">
      <details class="qa qas ovw__details">
        <summary>Programme highlights${o.careers ? ' and career paths' : ''}<span class="qa__i" aria-hidden="true">+</span></summary>
        <ol class="gains" aria-label="Programme highlights">
          ${o.gains.map(([t, x]) => `<li class="gain"><div><h3>${esc(t)}</h3><p>${esc(x)}</p></div></li>`).join('\n          ')}
        </ol>${o.careers ? `
        <div class="careers"><p>Career paths</p><ul>${o.careers.map((r) => `<li>${esc(r)}</li>`).join('')}</ul></div>` : ''}
      </details>
      ${ACCR}
    </div>
  </section>`;
}

/* ---------- 02 programmes ---------- */
function labPhoto(name, alt, caption) {
  const base = `/lp/assets/v2/img/academics/${name}`;
  return { src: `${base}-900.webp`, srcset: `${base}-480.webp 480w, ${base}-900.webp 900w`, w: 900, h: 600, alt, caption };
}

const CAMPUS_PHOTO = {
  src: '/lp/assets/img/infrastructure.webp', w: 1000, h: 562,
  alt: 'Aerial view of the Graphic Era campus in Dehradun', caption: 'Campus, Dehradun'
};
const LABS = {
  tech: [
    labPhoto('ai-lab-students', 'Students in the AI and High Performance Computing lab', 'AI & High Performance Computing lab'),
    { src: '/lp/assets/img/advanced-lab.webp', w: 800, h: 800, alt: 'Open-plan advanced computing lab with Mac workstations', caption: 'Advanced lab' },
    labPhoto('computing-lab-student', 'A student working at a computer in the lab', 'Computing lab')
  ],
  business: [
    labPhoto('campus-study-group', 'Students in university blazers reading together on campus', 'Learn together'),
    { src: '/lp/assets/img/expert-teachers.webp', w: 497, h: 414, alt: 'Faculty member guiding students through a planning exercise', caption: 'Learn from experts' },
    CAMPUS_PHOTO
  ],
  intl: [
    labPhoto('international-affairs-students', 'Students outside the Office of International Affairs', 'International students'),
    labPhoto('campus-cafe', 'Students spending time together in the campus café', 'Campus life'),
    CAMPUS_PHOTO
  ]
};
function labs(d) {
  const set = TECH.includes(d.slug) ? LABS.tech : INTL.includes(d.slug) ? LABS.intl : LABS.business;
  return `<div class="labs" data-reveal>${set.map(({ src, srcset, w, h, alt, caption }, i) => `
    <figure class="lab lab--${i + 1}">
      <img src="${src}"${srcset ? ` srcset="${srcset}" sizes="(max-width: 860px) 80vw, 360px"` : ''} width="${w}" height="${h}" alt="${esc(alt)}" loading="lazy" decoding="async">
      <figcaption><span class="mono">0${i + 1}</span>${esc(caption)}</figcaption>
    </figure>`).join('')}</div>`;
}

function initials(dept) {
  const w = dept.split(/\s+/).filter((x) => !/^(&|and|of)$/i.test(x));
  return (w.length === 1 ? w[0].slice(0, 2) : w.map((x) => x[0]).join('').slice(0, 3)).toUpperCase();
}

function programmeCards(list) {
  return `<ul class="pcards">
        ${list.map((x, i) => `<li><a class="pcard${i === 0 ? ' pcard--hi' : ''}" href="#apply"><span class="pcard__top"><span class="pcard__lv">${esc(x.level)}</span><span class="pcard__yr">${esc(x.duration || '')}</span></span><h3>${esc(x.title)}</h3>${x.description ? `<p>${esc(x.description)}</p>` : ''}<span class="pcard__go">Enquire now${ICON('i-arrow')}</span></a></li>`).join('\n        ')}
      </ul>`;
}

function deptAccordions(list) {
  const byDept = new Map();
  list.forEach((x) => { if (!byDept.has(x.department)) byDept.set(x.department, []); byDept.get(x.department).push(x); });
  return `<div class="depts">${[...byDept].map(([dept, xs]) => `<details class="dept"><summary><span class="dept__ico" aria-hidden="true">${esc(initials(dept))}</span><span class="dept__txt"><span class="dept__name">${esc(dept)}</span><span class="dept__meta">${xs.length} programme${xs.length > 1 ? 's' : ''} · ${esc(durations(xs).join(', '))}</span></span><span class="dept__chev" aria-hidden="true"><svg><use href="#i-plus"/></svg></span></summary><ul class="dept__list">${xs.map((x) => `<li><a href="#apply"><span class="c__t">${esc(x.title)}</span><span class="c__y">${esc(x.duration || '')}</span><svg class="c__go" aria-hidden="true"><use href="#i-arrow"/></svg></a></li>`).join('')}</ul></details>`).join('')}</div>`;
}

function programmes(d) {
  const n = d.courses.length;
  const multi = (d.p.depts || []).length > 1;
  let list;
  if (!n) list = ALL_PROGRAMMES;
  else if (!multi) list = programmeCards(d.courses);
  else {
    const groups = ['ug', 'pg', 'dip'].filter((g) => d.courses.some((x) => LEVEL_GROUP(x.level) === g));
    const label = { ug: ['Undergraduate', 'UG'], pg: ['Postgraduate', 'PG'], dip: ['Diploma & more', 'Diploma+'] };
    const tabs = groups.length > 1
      ? `<div class="xp__top"><div class="xp__levels" role="radiogroup" aria-label="Programme level">${groups.map((g, i) => `<input class="xp__radio" type="radio" name="xp-level" id="lv-${g}"${i === 0 ? ' checked' : ''}><label class="xp__lv" for="lv-${g}"><span class="xp__lvl">${label[g][0]}</span><span class="xp__lvs">${label[g][1]}</span><b>${d.courses.filter((x) => LEVEL_GROUP(x.level) === g).length}</b></label>`).join('')}</div><p class="xp__hint">Open a department to see its programmes.</p></div>`
      : '';
    list = `<div class="xp">${tabs}${groups.map((g) => `<div class="xp__panel ${groups.length > 1 ? `xp__panel--${g}` : 'xp__panel--all'}" role="region" aria-label="${label[g][0]} programmes">${deptAccordions(d.courses.filter((x) => LEVEL_GROUP(x.level) === g))}</div>`).join('')}</div>`;
  }
  const h2 = d.c.progH2 || (n
    ? `<span class="count">${n}</span> programme${n > 1 ? 's' : ''}${multi ? ` across ${d.p.depts.length} departments` : ''}. <span class="mark mark--blue">Find yours.</span>`
    : `<span class="count">140+</span> programmes across 21 departments. <span class="mark mark--blue">Find yours.</span>`);
  return `<section class="sec acad" id="programmes" aria-labelledby="acad-title">
    <div class="wrap">
      <div class="acad__head">
        <div data-reveal>
          <p class="eyebrow">Programmes</p>
          <h2 class="h2" id="acad-title">${h2}</h2>
          <p class="lede">Pick a programme and send an enquiry. A counsellor will help with eligibility, fees and scholarships.</p>
        </div>
        ${labs(d)}
      </div>
      ${list}
    </div>
  </section>`;
}

/* ---------- 04 placements ---------- */
const MBA_ACHIEVERS = [
  ['dikshant-sharma', 'Dikshant Sharma', 'GMR', 'gmr', '₹15.40 L'],
  ['diksha-sobti', 'Diksha Sobti', 'Dhanguard', 'dhanguard', '₹10.89 L'],
  ['vanshika-kakkar', 'Vanshika Kakkar', 'BNY Mellon', 'bny-mellon', '₹10.20 L'],
  ['vaibhav-negi', 'Vaibhav Negi', 'Jio BP', 'jio-bp', '₹9.00 L']
];
function storyCard([file, name, course, company, pkg]) {
  const s = file.toLowerCase().replace(/\./g, '');
  return `<li class="story"><img src="/lp/assets/v2/img/stories/${s}-720.webp" srcset="/lp/assets/v2/img/stories/${s}-400.webp 400w, /lp/assets/v2/img/stories/${s}-720.webp 720w" sizes="(max-width: 560px) 78vw, (max-width: 860px) 44vw, 300px" width="720" height="720" alt="Placement story: ${esc(name)}, ${esc(course)}, ${esc(company)}, ${esc(pkg)}" loading="lazy" decoding="async"></li>`;
}

function placements(d) {
  const s = d.slug;
  const group = ['mba', 'bba'].includes(s) ? 'mba' : s === 'computer-application' ? 'mca' : TECH.includes(s) ? 'btech' : null;
  const cards = group ? STORIES[group] : [];
  const names = cards.map((x) => x[1].toLowerCase());
  const uni = RAIL_ITEMS.filter((li) => !names.some((n) => li.toLowerCase().includes(n)));
  const rail = cards.map(storyCard).join('') + uni.join('');

  let title = 'Placements at <span class="hl">Graphic Era.</span>';
  let fig = ['₹61.99 L', 'Highest package, Batch 2025', 'Priyanshi Bhandoria · B.Tech CSE · Atlassian'];
  let arches = ARCHES;
  let storiesTitle = 'Placement stories';
  if (group === 'mba') {
    title = `${s === 'mba' ? 'MBA' : 'Management'} placements at <span class="hl">Graphic Era.</span>`;
    fig = ['₹15.40 L', 'MBA offer, 2023–25 batch', 'Dikshant Sharma · MBA AI &amp; DS · GMR'];
    arches = `<ul class="arches arches--4" data-reveal aria-label="MBA achievers">${MBA_ACHIEVERS.map(([img, name, co, logo, pkg]) => `<li class="arch"><div class="arch__frame arch__frame--cut"><img src="/lp/assets/v2/img/mba/${img}-480.webp" srcset="/lp/assets/v2/img/mba/${img}-320.webp 320w, /lp/assets/v2/img/mba/${img}-480.webp 480w" sizes="(max-width: 860px) 46vw, 260px" width="480" height="480" alt="${esc(name)}, MBA, Batch 2025, ${esc(co)}, ${esc(pkg)}" loading="lazy" decoding="async"></div><p class="arch__name">${esc(name)}</p><p class="arch__meta">${esc(co)} · <span class="nw">${esc(pkg)}</span></p></li>`).join('')}</ul>`;
    storiesTitle = 'MBA placement stories';
  } else if (group === 'mca') {
    fig = ['₹12.00 L', 'MCA offer, 2023–25 batch', 'Aviral Chauhan · MCA · Josh Technology Group'];
    arches = ''; // the university achievers are B.Tech CSE; MCA cards lead the stories rail instead
    storiesTitle = 'MCA &amp; university placement stories';
  } else if (group === 'btech') {
    storiesTitle = 'B.Tech placement stories';
  }

  return `<section class="sec place" id="placements" aria-labelledby="place-title">
    <svg class="topo place__topo" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><use href="#topo"/></svg>
    <div class="wrap">
      <div class="place__head">
        <div data-reveal>
          <p class="eyebrow eyebrow--light">Career outcomes</p>
          <h2 class="h2" id="place-title">${title}</h2>
        </div>
        <div class="bigfig" data-reveal>
          <span class="bigfig__value">${fig[0]}</span>
          <span class="bigfig__label">${fig[1]}</span>
          <span class="bigfig__note mono">${fig[2]}</span>
        </div>
      </div>
      ${arches}
    </div>

    ${RECRUIT}

    <div class="wrap stories">
      <div class="stories__head">
        <h3 class="h3">${storiesTitle}</h3>
        <p class="stories__hint mono" aria-hidden="true">Swipe<svg><use href="#i-swipe"/></svg></p>
      </div>
      <ul class="rail" tabindex="0" aria-label="Placement stories, scroll horizontally">${rail}</ul>
      <p class="place__note">Packages as published by Graphic Era on student placement cards and on geu.ac.in/placements. University-wide figures cover all programmes.</p>
    </div>
  </section>`;
}

/* ---------- 07 FAQ ---------- */
function faqList(d) {
  const own = (FAQS[d.slug] || []).map((f) => ({ q: esc(f.q), aHtml: esc(f.a), plain: f.q + ' ' + f.a }));
  const ownText = own.map((f) => f.plain).join(' ').toLowerCase();
  const skip = (q) => (/application fee/i.test(q) && /application fee|₹1,500/.test(ownText))
    || (/GECET/.test(q) && /gecet/.test(ownText))
    || (/hostel/i.test(q) && (/hostel/.test(ownText) || d.c.noCampus))
    || (/Where is the campus/i.test(q) && d.c.noCampus)
    || (/recognised/i.test(q) && /recognis|ugc approved/.test(ownText))
    || /Which programmes can I apply for|How do I apply for 2027/.test(q);
  const common = COMMON_FAQS.filter((f) => !skip(f.q)).map((f) => ({ q: f.q, aHtml: abs(f.aHtml) }));
  return own.concat(common).slice(0, 12);
}

function faq(d, list) {
  return `<section class="sec faq" id="faq" aria-labelledby="faq-title">
    <div class="wrap faq__grid">
      <div class="faq__side" data-reveal>
        <p class="eyebrow">FAQs</p>
        <h2 class="h2" id="faq-title">${d.name ? `${esc(d.name)} admissions: your questions` : 'Frequently Asked Questions'}</h2>
        <div class="help">
          <p class="help__t">Still have a question?</p>
          <p>Send an enquiry and an admission counsellor will get in touch with you.</p>
          <a class="btn btn--gold" href="#apply">Ask a counsellor${ICON('i-arrow')}</a>
        </div>
      </div>
      <div class="qas" data-reveal>
        ${list.map((f, i) => `<details class="qa" name="faq"${i === 0 ? ' open' : ''}>
          <summary>${f.q}<span class="qa__i" aria-hidden="true"><svg><use href="#i-plus"/></svg></span></summary>
          <p>${f.aHtml}</p>
        </details>`).join('\n        ')}
      </div>
    </div>
  </section>`;
}

/* ---------- CTA, dock ---------- */
function cta(d) {
  return `<section class="cta" aria-labelledby="cta-title">
    <svg class="ridge ridge--cta" aria-hidden="true"><use href="#ridge"/></svg>
    <div class="wrap cta__inner" data-reveal>
      <p class="mono cta__kicker">${esc(d.name ? `${d.name} · Session ${SESSION}` : `Session ${SESSION}`)}</p>
      <h2 class="cta__title" id="cta-title">Your pass to <span class="nw">${SESSION}</span> is <span class="hl">one form away.</span></h2>
      <a class="btn btn--gold btn--lg" href="#apply">Apply now${ICON('i-arrow')}</a>
    </div>
  </section>`;
}
const DOCK = `<nav class="dock" aria-label="Quick actions">
  <a class="dock__btn" href="#programmes">${ICON('i-cap')}Programmes</a>
  <a class="dock__btn dock__btn--gold" href="#apply">Apply now${ICON('i-arrow')}</a>
</nav>
<a class="tab-apply" href="#apply" aria-label="Apply now for ${SESSION}"><span>Apply ${SESSION}</span></a>`;

/* ---------- head ---------- */
function titleFor(d) {
  return d.name ? `${d.name} Admissions ${SESSION} | Graphic Era (Deemed to be University), Dehradun` : `Admissions ${SESSION} | Graphic Era (Deemed to be University), Dehradun`;
}
function jsonLd(d, faqs) {
  const strip = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  return JSON.stringify([
    { '@context': 'https://schema.org', '@type': 'CollegeOrUniversity', name: 'Graphic Era (Deemed to be University)', url: 'https://geu.ac.in',
      address: { '@type': 'PostalAddress', streetAddress: '566/6, Bell Road, Society Area, Clement Town', addressLocality: 'Dehradun', addressRegion: 'Uttarakhand', postalCode: '248002', addressCountry: 'IN' } },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map((f) => ({ '@type': 'Question', name: strip(f.q), acceptedAnswer: { '@type': 'Answer', text: strip(f.aHtml) } })) }
  ]).replace(/</g, '\\u003c');
}
function head(d, { title, desc, url, extra = '', noindex = false }) {
  return `<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">
  ${noindex ? '<meta name="robots" content="noindex, nofollow">' : `<link rel="canonical" href="${url}">`}
  <meta name="theme-color" content="#0A1B3F">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${SITE}/lp/assets/v2/img/hero/campus-aerial-dehradun-1024.webp">
  <link rel="icon" href="/lp/assets/v2/brand/favicon.svg" type="image/svg+xml">
  <link rel="preload" href="/lp/assets/v2/fonts/sora.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/lp/assets/v2/fonts/inter.woff2" as="font" type="font/woff2" crossorigin>
  ${HERO_PRELOADS}
  <link rel="stylesheet" href="/lp/assets/v2/css/style.css?v=${CSS_V}">
${extra}
</head>`;
}

/* ---------- pages ---------- */
function buildIndex(d) {
  const url = `${SITE}/lp/${d.slug}/`;
  const faqs = faqList(d);
  const desc = `${d.name ? `${d.name} admissions` : 'Admissions'} ${SESSION} at Graphic Era (Deemed to be University), Dehradun. ${d.c.lede || ''}`.slice(0, 300);
  return `<!doctype html>
<html lang="en">
${head(d, { title: titleFor(d), desc, url, extra: `  <script type="application/ld+json">${jsonLd(d, faqs)}</script>\n${trackingTags(d.p.track, true)}` })}
<body>
${(d.p.track && d.p.track.noscript) || ''}
${SPRITE}

<a class="skip" href="#main">Skip to content</a>

${header(d)}

<main id="main">
  ${hero(d)}

  <!-- tapes -->
  ${TAPES}

  ${overview(d)}

  ${programmes(d)}

  ${WHY}

  ${placements(d)}

  ${d.c.noCampus ? '' : CAMPUS}

  ${ADMISSIONS}

  ${faq(d, faqs)}

  ${cta(d)}
</main>

${FOOTER}

${DOCK}
${formScripts(d)}
</body>
</html>
`;
}

function buildThankyou(d) {
  const title = `Thank you | ${titleFor(d)}`;
  const npf = d.p.form.type === 'npf' && hasForm(d);
  const extra = npf ? `${FRAME_BREAKOUT}\n${trackingTags(d.p.thankyou, 'top')}` : trackingTags(d.p.thankyou, false);
  const mini = npf ? `
<!-- Compact view, shown only while this page is inside the NoPaperForms iframe -->
<div class="ty-mini" role="status">
  <span class="ty__seal ty__seal--sm" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5" pathLength="24"/></svg></span>
  <p class="ty-mini__t">Enquiry received</p>
  <p class="ty-mini__p">An admissions counsellor will call you shortly.</p>
  <a class="btn btn--gold btn--sm" href="/lp/${d.slug}/thankyou.html" target="_top">Continue${ICON('i-arrow')}</a>
</div>` : '';
  return `<!doctype html>
<html lang="en">
${head(d, { title, desc: 'Your enquiry has been received.', url: `${SITE}/lp/${d.slug}/thankyou.html`, noindex: true, extra })}
<body>
${(d.p.thankyou && d.p.thankyou.noscript) || ''}
${SPRITE}${mini}
${header(d, './')}

<main id="main">
  <section class="hero" id="top" aria-labelledby="ty-title">
    ${HERO_MEDIA}
    <div class="hero__veil" aria-hidden="true" style="background:linear-gradient(180deg,rgba(10,27,63,.82),rgba(10,27,63,.96))"></div>
    <svg class="topo hero__topo" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><use href="#topo"/></svg>
    <div class="wrap ty">
      <div class="ty__tick" aria-hidden="true"><svg><use href="#i-check"/></svg></div>
      <p class="pill"><span class="pill__dot" aria-hidden="true"></span>${esc(d.name ? `${d.name} · ` : '')}Enquiry received</p>
      <h1 class="hero__title" id="ty-title">Thank you. <span class="hl">We'll call you soon.</span></h1>
      <p class="hero__lede">An admissions counsellor will contact you about programmes, fees, scholarships and the next steps for ${SESSION}.</p>
      <ol class="ty__steps">
        <li><b>1. Counsellor call</b>We'll call you on the mobile number you shared.</li>
        <li><b>2. Choose your programme</b>Get help with eligibility, fees and scholarship options.</li>
        <li><b>3. Confirm your seat</b>Complete your application and secure your place.</li>
      </ol>
      <div class="hero__ctas" style="margin-top:32px">
        <a class="btn btn--gold btn--lg" href="tel:18008906027">${ICON('i-phone')}Call 1800 890 6027</a>
        <a class="btn btn--glass btn--lg" href="mailto:admissions@geu.ac.in">${ICON('i-mail')}admissions@geu.ac.in</a>
        <a class="btn btn--glass btn--lg" href="./">Back to ${esc(d.name || 'the page')}${ICON('i-arrow')}</a>
      </div>
    </div>
    <svg class="ridge ridge--hero" aria-hidden="true"><use href="#ridge"/></svg>
  </section>
</main>

${FOOTER.replace(/href="#/g, 'href="./#')}
</body>
</html>
`;
}

/* ---------- run ---------- */
const args = process.argv.slice(2);
const all = args.includes('--all');
const only = args.filter((a) => !a.startsWith('--'));
if (!all && !only.length) {
  console.log('Usage: node _build/build.js <slug> [slug...]   |   node _build/build.js --all');
  process.exit(1);
}
let n = 0;
for (const p of Object.values(PAGES)) {
  if (SKIP.includes(p.slug) && !only.includes(p.slug)) continue;
  if (!all && !only.includes(p.slug)) continue;
  if (SKIP.includes(p.slug)) { console.log(`skipped ${p.slug} (use: node _build/build-reg2.js ${p.slug})`); continue; }
  const d = pageData(p);
  const dir = path.join(ROOT, p.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), buildIndex(d));
  n++;
  if (p.thankyou !== undefined) { fs.writeFileSync(path.join(dir, 'thankyou.html'), buildThankyou(d)); n++; }
  console.log('built', p.slug, `(${d.courses.length} programmes, form: ${p.form.type}, faqs: ${faqList(d).length})`);
}
console.log(`${n} files written · css v=${CSS_V}`);
