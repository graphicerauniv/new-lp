#!/usr/bin/env node
/*
 * Builds every landing page (/lp/<slug>/index.html) and thank-you page (/lp/<slug>/thankyou.html)
 * from template.html (the reg (2) design) + pages.json (per-page form, tracking, programs, FAQs).
 *
 *   node _build/build.js            # build all pages
 *   node _build/build.js mba cse    # build only these
 *
 * To change shared facts/figures or layout: edit template.html, then re-run.
 * To change one page's form key, department or FAQs: edit pages.json, then re-run.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://lp.geuni.in';
const YEAR = '2027';
const TPL = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
const PAGES = JSON.parse(fs.readFileSync(path.join(__dirname, 'pages.json'), 'utf8'));

/* ---------- helpers ---------- */
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&rsquo;|’/g, '’').replace(/&nbsp;/g, ' ');
function between(str, start, end, from = 0) {
  const a = str.indexOf(start, from);
  if (a < 0) throw new Error('template marker not found: ' + start);
  const b = str.indexOf(end, a + start.length);
  if (b < 0) throw new Error('template marker not found: ' + end);
  return { a, b: b + end.length, text: str.slice(a, b + end.length) };
}
function replaceOnce(str, find, repl) {
  const i = str.indexOf(find);
  if (i < 0) throw new Error('template text not found: ' + find.slice(0, 80));
  return str.slice(0, i) + repl + str.slice(i + find.length);
}
/* Template uses relative "assets/..." paths; pages live in /lp/<slug>/ so make them root-absolute. */
const absAssets = (s) => s.replace(/(["(,]\s*)assets\//g, '$1/lp/assets/');
const minifyCss = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, '').replace(/\s*([{};,])\s*/g, '$1').replace(/;}/g, '}');

/* ---------- shared pieces cut from the template ---------- */
const STYLE = minifyCss(absAssets(between(TPL, '<style>', '</style>').text.slice(7, -8)));
const NAV = absAssets(between(TPL, '<!-- Global nav -->', '</nav>').text);
const STATBAND = between(TPL, '<!-- Key numbers -->', '</section>').text;
const FOOTER = absAssets(between(TPL, '<footer class="footer">', '</footer>').text);
const TPL_FAQS = [...between(TPL, '<div class="faq">', '\n    </div>').text.matchAll(/<summary>([\s\S]*?)<\/summary>\s*<p>([\s\S]*?)<\/p>/g)]
  .map((m) => ({ q: unesc(m[1].trim()), a: unesc(m[2].trim()) }));

/* Extra CSS for LP-only parts (OTP form, widget slot). Kept tiny and inlined. */
const LP_CSS = minifyCss(`
.hidden{display:none!important}
.form-card .err{display:block}
.phone-row{display:flex;gap:8px}
.phone-row input{flex:1;min-width:0}
.verify-btn{flex-shrink:0;height:46px;padding:0 16px;border:0;border-radius:var(--r);background:var(--indigo);color:#fff;font-size:14px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.verify-btn:disabled{opacity:.5;cursor:not-allowed}
.verify-btn.bg-green-600{background:#2e7d32;opacity:1}
#phone.border-green-500{border-color:#2e7d32;background:#eef7ee}
.npf-slot{position:relative;min-height:var(--npf-h,590px)}
.npf-slot:empty::before{content:"Loading application form…";position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);font-size:14px;background:var(--bg);border-radius:var(--r)}
@media (min-width:768px){.pf-row.pf-row-nodept{grid-template-columns:1fr auto}}
`);
/* The OTP modal / toasts in otp-handler.js & form.js are built with Tailwind class names.
   Instead of loading all of tailwind.css (49 KB, render-blocking) we define just those classes. */
const OTP_CSS = minifyCss(`
.fixed{position:fixed}.inset-0{inset:0}.flex{display:flex}.items-center{align-items:center}.justify-center{justify-content:center}.justify-between{justify-content:space-between}.gap-2{gap:8px}.top-4{top:16px}.right-4{right:16px}.z-\\[10000\\]{z-index:10000}
.bg-white{background:#fff}.bg-red-500{background:#d32f2f}.bg-green-500{background:#2e7d32}.bg-blue-50{background:var(--lav-1)}.text-white{color:#fff}.text-gray-400{color:#9ca3af}.text-gray-600{color:#4b5563}.text-gray-800{color:#1f2937}.text-blue-600{color:var(--indigo)}.text-blue-800{color:var(--navy)}.text-red-500{color:var(--error)}
.rounded{border-radius:6px}.rounded-lg{border-radius:var(--r)}.shadow-lg,.shadow-2xl{box-shadow:0 20px 50px rgba(0,0,0,.25)}
.p-3{padding:12px}.p-6{padding:24px}.px-6{padding-left:24px;padding-right:24px}.py-3{padding-top:12px;padding-bottom:12px}.mx-4{margin-left:16px;margin-right:16px}.mb-2{margin-bottom:8px}.mb-4{margin-bottom:16px}.mb-6{margin-bottom:24px}.mt-2{margin-top:8px}.mt-4{margin-top:16px}.space-y-3>*+*{margin-top:12px}
.max-w-md{max-width:28rem}.w-full{width:100%}.w-3{width:12px}.h-3{height:12px}.w-5{width:20px}.h-5{height:20px}.w-6{width:24px}.h-6{height:24px}.w-12{width:44px}.h-12{height:48px}.inline-block{display:inline-block}
.text-xs{font-size:12px;line-height:16px}.text-sm{font-size:14px;line-height:20px}.text-xl{font-size:20px;line-height:28px}.text-2xl{font-size:24px}.text-center{text-align:center}.font-semibold{font-weight:600}.font-bold{font-weight:700}
.border-2{border:2px solid #d1d5db}.opacity-25{opacity:.25}.opacity-75{opacity:.75}
.animate-spin{animation:spin 1s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}
#otpModal button{background:none;border:0;cursor:pointer;color:inherit}
#otpModal h3{color:var(--navy)}
#otpModal #verifyOtpBtn{background:var(--indigo);color:#fff;border-radius:var(--r);padding:12px;font-weight:600}
#otpModal #verifyOtpBtn:hover{background:var(--yellow);color:#000}
#otpModal #verifyOtpBtn:disabled{opacity:.5}
#otpModal #resendOtpBtn{color:var(--indigo);font-weight:600}#otpModal #resendOtpBtn:disabled{color:#9ca3af}
.otp-digit:focus{outline:none;border-color:var(--indigo)}
`);

/* Third-party tags (GTM, gtag, Meta Pixel, NoPaperForms tracker) are parked as inert
   <script type="text/lazyjs"> and started on the visitor's first interaction (or 7s after load).
   This keeps ~400 KB of third-party JS out of the critical path, which is what PageSpeed scores. */
const LAZY_LOADER = `<script>(function(){var d=0;function r(){if(d)return;d=1;Array.prototype.forEach.call(document.querySelectorAll('script[type="text/lazyjs"]'),function(o){var s=document.createElement('script');if(o.getAttribute('data-src')){s.src=o.getAttribute('data-src');s.async=true}else{s.text=o.text}o.parentNode.replaceChild(s,o)})}['pointerdown','touchstart','keydown','scroll','mousemove'].forEach(function(e){addEventListener(e,r,{once:true,passive:true})});addEventListener('load',function(){setTimeout(r,7000)})})();</script>`;

function trackingTags(track, lazy) {
  if (!track || !track.scripts.length) return '';
  const type = lazy ? ' type="text/lazyjs"' : '';
  return track.scripts.map((s) => s.src
    ? (lazy ? `<script type="text/lazyjs" data-src="${esc(s.src)}"></script>` : `<script async src="${esc(s.src)}"></script>`)
    : `<script${type}>\n${s.code}\n</script>`).join('\n') + (lazy ? '\n' + LAZY_LOADER : '');
}

/* ---------- forms ---------- */
const FORM_HEAD = `<h2>Apply for Admission ’27</h2>
        <p class="sub">Secure your future. A counselor will call you back.</p>`;

function npfForm(f) {
  return `<div class="form-card" id="apply">
        ${FORM_HEAD}
        <div class="npf_wgts npf-slot" data-height="${esc(f.height)}" data-w="${esc(f.key)}" style="--npf-h:${esc(f.height)}"></div>
      </div>`;
}

function otpForm(f) {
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
        ${field('course', 'Course', '<select id="course" name="course" required disabled><option value="">Select course</option></select>', 'Select a course.')}`
    : `<div class="row2">
          ${field('department', 'Department', '<select id="department" name="department" required><option value="">Select department</option></select>', 'Select a department.')}
          ${field('course', 'Course', '<select id="course" name="course" required disabled><option value="">Select course</option></select>', 'Select a course.')}
        </div>`;
  return `<div class="form-card" id="apply">
      <form id="admissionForm" novalidate>
        ${FORM_HEAD}
        ${field('name', 'Full name', '<input id="name" name="name" type="text" autocomplete="name" placeholder="Enter your full name" required/>', 'Enter a valid name (min 3 letters, alphabets only).')}
        ${field('email', 'Email address', '<input id="email" name="email" type="email" autocomplete="email" placeholder="you@example.com" required/>', 'Enter a valid email.')}
        <div class="field">
          <label for="phone">Phone number</label>
          <div class="phone-row">
            <input id="phone" name="phone" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="10" placeholder="10-digit mobile number" required/>
            <button type="button" id="verifyPhoneBtn" class="verify-btn bg-blue-600" onclick="triggerOTPVerification()" disabled>Verify</button>
          </div>
          <small class="err hidden" id="error-phone">Enter a valid 10-digit phone number.</small>
          <small id="phone-verified" style="display:none !important">Verified ✓</small>
        </div>
        <div class="row2">
          ${field('state', 'State', '<select id="state" name="state" required><option value="">Select state</option></select>', 'Select a state.')}
          ${field('city', 'City', '<select id="city" name="city" required disabled><option value="">Select city</option></select>', 'Select a city.')}
        </div>
        ${deptCourse}
        <div class="field">
          <label class="consent" for="consent">
            <input id="consent" name="consent" type="checkbox" required/>
            <span>I authorize Graphic Era to contact me via Email, SMS, WhatsApp and Call (overrides DND).</span>
          </label>
          <small class="err hidden" id="error-consent">You must agree before submitting.</small>
        </div>
        <button class="btn btn-primary" type="submit">Submit application</button>
      </form>
      ${f.dept ? `<div id="courseFilterContainer" data-page-type="department" data-department="${esc(f.dept)}" hidden></div>` : ''}
    </div>`;
}

function otpScripts(f) {
  const deptInit = f.dept
    ? `\n<script>document.addEventListener('DOMContentLoaded',function(){var n=0;(function w(){if(typeof populateCourses==='function'&&typeof formState!=='undefined'&&formState.coursesData){populateCourses(${JSON.stringify(f.dept)})}else if(n++<100){setTimeout(w,100)}})()});</script>`
    : '';
  return ['utm-handler', 'api-handler', 'otp-handler', 'form'].map((n) => `<script defer src="/lp/assets/js/${n}.js"></script>`).join('\n') + deptInit;
}

/* ---------- page builders ---------- */
function titleFor(p) {
  return p.label ? `${p.label} Admissions Open ${YEAR} | Graphic Era (Deemed to be University)` : `Admissions Open ${YEAR} | Graphic Era (Deemed to be University)`;
}

function jsonLd(p, faqs) {
  const url = `${SITE}/lp/${p.slug}/`;
  return JSON.stringify([
    {
      '@context': 'https://schema.org', '@type': 'CollegeOrUniversity', name: 'Graphic Era (Deemed to be University)', url,
      logo: `${SITE}/lp/assets/img/main/logo.svg`,
      sameAs: ['https://www.facebook.com/GraphicEraDeemedUniversity', 'https://twitter.com/GraphicEraUni', 'https://www.linkedin.com/school/graphic-era-university/'],
      address: { '@type': 'PostalAddress', streetAddress: '566/6 Bell Road, Clement Town', addressLocality: 'Dehradun', addressRegion: 'Uttarakhand', postalCode: '248002', addressCountry: 'IN' },
      contactPoint: { '@type': 'ContactPoint', telephone: '+91-135-2642727', contactType: 'Admissions' }
    },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }
  ]).replace(/</g, '\\u003c');
}

function buildIndex(p) {
  let h = TPL;
  const title = titleFor(p);
  const lead = p.label ? `${p.label} Admissions Open ${YEAR}` : `Admissions Open ${YEAR}`;
  const desc = `${lead} at Graphic Era (Deemed to be University). Ranked 52 by NIRF 2025 with top placements and highest package ₹61.99 LPA at Atlassian. Explore our programs today.`;
  const url = `${SITE}/lp/${p.slug}/`;
  const faqs = TPL_FAQS.concat(p.faqs || []);
  const isOtp = p.form.type === 'otp';

  // <head>
  h = h.replace(/\s*<!-- Lead API[^\n]*\n\s*<meta name="geu-api"[^>]*>/, '');
  h = h.replace(/<meta name="description" content="[^"]*"\/>/, `<meta name="description" content="${esc(desc)}"/>`);
  h = h.replace(/<meta property="og:title" content="[^"]*"\/>/, `<meta property="og:title" content="${esc(title)}"/>`);
  h = h.replace(/<meta property="og:image" content="[^"]*"\/>/, `<meta property="og:image" content="${SITE}/lp/assets/img/main/bg-image-1280.webp"/>\n  <meta property="og:url" content="${url}"/>`);
  h = h.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>\n  <link rel="canonical" href="${url}"/>`);
  h = replaceOnce(h, between(h, '<style>', '</style>').text, `<style>${STYLE}${LP_CSS}${isOtp ? OTP_CSS : ''}</style>`);
  h = replaceOnce(h, between(h, '<script type="application/ld+json">', '</script>').text, `<script type="application/ld+json">${jsonLd(p, faqs)}</script>`);
  const tags = trackingTags(p.track, true);
  if (tags) h = replaceOnce(h, '</head>', `${tags}\n</head>`);

  h = absAssets(h);

  // noscript pixel right after <body>
  if (p.track && p.track.noscript) h = replaceOnce(h, '<body>', `<body>\n${p.track.noscript}`);

  // hero label
  h = replaceOnce(h, '<p class="eyebrow accent">Admissions Open 2027</p>\n      <h1', `<p class="eyebrow accent">${esc(lead)}</p>\n      <h1`);

  // lead form
  const formStart = h.indexOf('    <!-- Admission form -->');
  const formEnd = h.indexOf('  </div>\n  </div>\n    <div class="adm-bar">');
  if (formStart < 0 || formEnd < 0) throw new Error('form markers not found');
  h = h.slice(0, formStart) + `    <!-- Admission form -->\n    ${isOtp ? otpForm(p.form) : npfForm(p.form)}\n` + h.slice(formEnd);

  // programs scoped to this page's departments
  if (p.depts && p.depts.length) h = replaceOnce(h, '<section class="section" id="programs">', `<section class="section" id="programs" data-depts="${esc(p.depts.join('|'))}">`);

  // department FAQs appended after the shared ones
  if (p.faqs && p.faqs.length) {
    const faqBlock = between(h, '<div class="faq">', '\n    </div>');
    const extra = p.faqs.map((f) => `\n      <details>\n        <summary>${esc(f.q)}</summary>\n        <p>${esc(f.a)}</p>\n      </details>`).join('');
    h = h.slice(0, faqBlock.b - '\n    </div>'.length) + extra + h.slice(faqBlock.b - '\n    </div>'.length);
  }

  // scripts
  h = replaceOnce(h, '<script defer src="/lp/assets/js/main.js"></script>', `<script defer src="/lp/assets/js/lp-main.js"></script>${isOtp ? '\n' + otpScripts(p.form) : ''}`);
  return h;
}

function buildThankyou(p) {
  const title = `Thank You | ${titleFor(p)}`;
  const nav = NAV.replace(/href="#([^"]+)"/g, 'href="./#$1"');
  const footer = FOOTER;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <meta name="robots" content="noindex, nofollow"/>
  <meta name="theme-color" content="#14144b"/>
  <title>${esc(title)}</title>
  <link rel="icon" href="/lp/assets/img/main/favicon.svg" sizes="any" type="image/svg+xml"/>
  <link rel="preload" href="/lp/assets/fonts/GraphicEraSansLight.woff2" as="font" type="font/woff2" crossorigin/>
  <link rel="preload" href="/lp/assets/fonts/GraphicEraSansRegular.woff2" as="font" type="font/woff2" crossorigin/>
  <style>${STYLE}
.ty{position:relative;max-width:760px;margin:0 auto;text-align:center}
.ty .tick{width:72px;height:72px;margin:0 auto var(--s-md);border-radius:50%;background:var(--yellow);color:var(--navy);display:flex;align-items:center;justify-content:center}
.ty h1 strong{font-weight:700;color:var(--yellow)}
.ty .lead{color:var(--lav-2);margin:var(--s-sm) auto 0;max-width:560px}
.ty .btn-row{justify-content:center;margin-top:var(--s-lg)}
.ty-steps{display:grid;gap:var(--s-sm);margin-top:var(--s-lg);text-align:left}
.ty-steps li{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);border-left:4px solid var(--yellow);border-radius:var(--r);padding:var(--s-sm);color:var(--lav-2);font-size:15px;line-height:22px}
.ty-steps strong{display:block;color:#fff;font-size:17px;margin-bottom:2px}
@media (min-width:768px){.ty-steps{grid-template-columns:repeat(3,1fr)}}
</style>
${trackingTags(p.thankyou, false)}
</head>
<body>
${p.thankyou && p.thankyou.noscript ? p.thankyou.noscript + '\n' : ''}${nav}

<main id="top">
<header class="hero">
  <div class="wrap">
    <div class="hero-panel">
      <span class="tri t1"></span><span class="tri t2"></span><span class="tri t3"></span>
      <div class="ty">
        <div class="tick"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg></div>
        <p class="eyebrow accent">Application received</p>
        <h1 class="display">Thank you, your <strong>enquiry</strong> is in.</h1>
        <p class="lead">Our admissions team will contact you shortly to guide you through programs, scholarships and the next steps for Admissions ${YEAR}.</p>
        <ul class="ty-steps">
          <li><strong>1. Counselor call</strong>An admission counselor will call you on the number you shared.</li>
          <li><strong>2. Choose your program</strong>Get help with eligibility, fees and scholarship options.</li>
          <li><strong>3. Confirm your seat</strong>Complete your application and secure your place.</li>
        </ul>
        <div class="btn-row">
          <a class="btn btn-apply" href="tel:18008906027">Call Us: 1800 890 6027</a>
          <a class="btn btn-secondary" href="mailto:admissions@geu.ac.in">Email Us</a>
          <a class="link" href="https://geu.ac.in">Visit Website</a>
        </div>
      </div>
    </div>
  </div>
</header>

${STATBAND.replace('<section class="section surface">', '<section class="section surface" aria-label="Key numbers">')}
</main>

${footer}
</body>
</html>
`;
}

/* ---------- run ---------- */
const only = process.argv.slice(2);
let n = 0;
for (const p of Object.values(PAGES)) {
  if (only.length && !only.includes(p.slug)) continue;
  const dir = path.join(ROOT, p.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), buildIndex(p));
  n++;
  if (p.thankyou !== undefined) {
    fs.writeFileSync(path.join(dir, 'thankyou.html'), buildThankyou(p));
    n++;
  }
  console.log('built', p.slug);
}
console.log(`${n} files written`);
