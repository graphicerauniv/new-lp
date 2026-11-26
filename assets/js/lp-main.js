/* Graphic Era landing pages (/lp/*) — shared page behaviour in one deferred file.
   Lead forms: NoPaperForms widget (initWidget) or the OTP form in form.js. */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ---------- NoPaperForms application widget: loaded on first interaction so it never blocks rendering ---------- */
  function initWidget() {
    if (!document.querySelector(".npf_wgts")) return;
    var loaded = false;
    function load() {
      if (loaded) return;
      loaded = true;
      var s = document.createElement("script");
      s.async = true;
      s.src = "https://widgets.in4.nopaperforms.com/emwgts.js";
      document.body.appendChild(s);
    }
    // The widget iframe pulls in its own trackers (~3s of CPU), so start it on the first sign of a
    // real visitor (mouse, touch, scroll, key) instead of during page load; fallback after 6s.
    ["pointermove", "pointerdown", "touchstart", "keydown", "scroll", "focusin"].forEach(function (ev) {
      window.addEventListener(ev, load, { once: true, passive: true });
    });
    window.addEventListener("load", function () { setTimeout(load, 6000); });
  }

  /* ---------- Load something once when it nears the viewport ---------- */
  function whenNear(el, cb) {
    if (!el) return;
    if (!('IntersectionObserver' in window)) return cb();
    var io = new IntersectionObserver(function (entries) {
      if (entries.some(function (e) { return e.isIntersecting; })) { io.disconnect(); cb(); }
    }, { rootMargin: '600px 0px' });
    io.observe(el);
  }

  function assetPath(p) { return '/lp/' + p.replace(/^(\.\.\/|\/)+/, '').replace(/^lp\//, ''); }

  function initStories() {
    var slider = $('#placementSlider');
    whenNear(slider, function () {
      fetch('/lp/assets/etc/success-stories.json')
        .then(function (r) { return r.json(); })
        .then(function (data) {
          slider.innerHTML = (data.successStories || []).map(function (s) {
            return '<img src="' + assetPath(s.image) + '" alt="' + s.alt + '" width="720" height="720" loading="lazy" decoding="async">';
          }).join('');
        })
        .catch(function () { slider.innerHTML = '<p class="muted">Success stories are unavailable right now.</p>'; });
    });
  }

  function initRecruiters() {
    var grid = $('#recruitersGrid');
    whenNear(grid, function () {
      fetch('/lp/assets/etc/recruiters.json')
        .then(function (r) { return r.json(); })
        .then(function (list) {
          grid.innerHTML = list.map(function (r) {
            return '<div><img src="' + assetPath(r.logo) + '" alt="' + r.name + '" width="200" height="97" loading="lazy" decoding="async"></div>';
          }).join('');
        })
        .catch(function () { grid.innerHTML = '<p class="muted">Recruiters are unavailable right now.</p>'; });
    });
  }

  /* ---------- Programs offered: paged, auto-scrolling cards + filters from courses.json ---------- */
  var OTHER_LEVELS = ['Certificate Course', 'Diploma', 'Executive Program'];
  var AUTO_MS = 5000;

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // The source file spells this department two ways; show it as one.
  function deptName(d) { return d === 'Managements' ? 'Management' : d; }

  function levelGroup(level) { return OTHER_LEVELS.indexOf(level) > -1 ? 'Other' : level; }

  // 2 rows per page: 3 columns on desktop, 2 on tablet, 1 on phones (matches the CSS breakpoints).
  function pageSize() {
    return window.matchMedia('(min-width:1024px)').matches ? 6 : window.matchMedia('(min-width:768px)').matches ? 4 : 2;
  }

  function programCard(c) {
    return '<article class="prog-card">' +
      '<div class="prog-meta"><span class="tag">' + esc(c.level) + '</span><span class="prog-dur">' + esc(c.duration) + '</span></div>' +
      '<h3>' + esc(c.title) + '</h3>' +
      '<p class="prog-dept">' + esc(c.dept) + '</p>' +
      '<ul class="prog-bullets">' + (c.bullets || []).map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>' +
      '<p class="prog-desc" hidden>' + esc(c.description) + '</p>' +
      '<div class="prog-actions">' +
        '<button type="button" class="prog-more" aria-expanded="false">View details</button>' +
        '<a class="btn btn-primary" href="#apply">Apply</a>' +
      '</div>' +
    '</article>';
  }

  function initPrograms() {
    var track = $('#programGrid');
    if (!track) return;
    var carousel = $('#programCarousel'), deptSel = $('#pfDept'), search = $('#pfSearch'), clearBtn = $('#pfClear');
    var count = $('#pfCount'), status = $('#pfStatus'), bar = $('#pfBar');
    var chips = $$('.pf-chip'), arrows = $$('.prog-arrow', carousel);
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var all = [], list = [], state = { level: '', dept: '', q: '' };
    var section = track.closest('[data-depts]');
    var scope = section ? section.getAttribute('data-depts').split('|').filter(Boolean) : [];
    var size = pageSize(), pages = 0, current = 0;
    var timer = null, hovering = false, focused = false, inView = false, holdUntil = 0;

    function matches(c) {
      if (state.level && levelGroup(c.level) !== state.level) return false;
      if (state.dept && c.dept !== state.dept) return false;
      if (state.q) {
        var hay = (c.title + ' ' + c.dept + ' ' + (c.bullets || []).join(' ')).toLowerCase();
        return state.q.split(/\s+/).every(function (w) { return hay.indexOf(w) > -1; });
      }
      return true;
    }

    function updateStatus() {
      var from = list.length ? current * size + 1 : 0, to = Math.min((current + 1) * size, list.length);
      count.innerHTML = 'Showing <strong>' + from + '–' + to + '</strong> of <strong>' + list.length + '</strong> programs';
      status.innerHTML = pages ? 'Page <strong>' + (current + 1) + '</strong> of <strong>' + pages + '</strong>' : '';
      arrows.forEach(function (a) { a.disabled = pages < 2; });
    }

    function render() {
      list = all.filter(matches);
      pages = Math.ceil(list.length / size);
      var html = '';
      for (var i = 0; i < pages; i++) {
        html += '<div class="prog-page" role="group" aria-roledescription="slide" aria-label="Page ' + (i + 1) + ' of ' + pages + '">' +
          list.slice(i * size, (i + 1) * size).map(programCard).join('') + '</div>';
      }
      track.innerHTML = '<div class="prog-rail">' + (html || '<div class="prog-page"><p class="pf-empty">No programs match these filters. Try another department or search term.</p></div>') + '</div>';
      current = 0;
      show();
      restart();
    }

    // Slide the rail to the current page; off-screen pages are inert so keyboard focus can't land in them.
    function show() {
      var rail = track.firstElementChild;
      rail.style.transform = 'translateX(' + (-100 * current) + '%)';
      $$('.prog-page', rail).forEach(function (pg, i) { pg.inert = i !== current; });
      updateStatus();
    }

    function goTo(i) {
      if (!pages) return;
      current = (i + pages) % pages;
      show();
    }

    /* Auto-advance, paused whenever the visitor is reading or interacting */
    function paused() {
      return reduceMotion || pages < 2 || hovering || focused || !inView || document.hidden ||
        Date.now() < holdUntil || !!track.querySelector('.prog-desc:not([hidden])');
    }
    function restart() {
      clearTimeout(timer);
      bar.classList.remove('run');
      if (paused()) return;
      void bar.offsetWidth; // restart the progress-bar animation
      bar.firstElementChild.style.animationDuration = AUTO_MS + 'ms';
      bar.classList.add('run');
      timer = setTimeout(function () { goTo(current + 1); restart(); }, AUTO_MS);
    }
    function hold(ms) { holdUntil = Date.now() + ms; restart(); setTimeout(restart, ms + 50); }

    carousel.addEventListener('mouseenter', function () { hovering = true; restart(); });
    carousel.addEventListener('mouseleave', function () { hovering = false; restart(); });
    carousel.addEventListener('focusin', function () { focused = true; restart(); });
    carousel.addEventListener('focusout', function (e) { if (!carousel.contains(e.relatedTarget)) { focused = false; restart(); } });
    // Swipe left/right on touch screens.
    var startX = null;
    track.addEventListener('pointerdown', function (e) { startX = e.clientX; hold(10000); }, { passive: true });
    track.addEventListener('pointerup', function (e) {
      if (startX === null) return;
      var dx = e.clientX - startX;
      startX = null;
      if (Math.abs(dx) > 50) goTo(current + (dx < 0 ? 1 : -1));
    });
    track.addEventListener('pointercancel', function () { startX = null; });
    document.addEventListener('visibilitychange', restart);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) { inView = entries[0].isIntersecting; restart(); }, { threshold: 0.3 }).observe(carousel);
    } else { inView = true; }

    arrows.forEach(function (a) {
      a.addEventListener('click', function () { goTo(current + Number(a.dataset.dir)); hold(10000); });
    });
    track.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); goTo(current + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(current - 1); }
    });

    track.addEventListener('click', function (e) {
      var btn = e.target.closest('.prog-more');
      if (!btn) return;
      var desc = btn.closest('.prog-card').querySelector('.prog-desc');
      var open = desc.hidden;
      desc.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
      btn.textContent = open ? 'Hide details' : 'View details';
      restart();
    });

    /* Filters */
    function syncClear() { clearBtn.disabled = !(state.level || state.dept || state.q); }
    function update() { syncClear(); render(); }
    function setLevel(level) {
      state.level = level;
      chips.forEach(function (c) {
        var on = c.dataset.level === level;
        c.classList.toggle('is-active', on);
        c.setAttribute('aria-pressed', String(on));
      });
    }

    chips.forEach(function (chip) {
      chip.addEventListener('click', function () { setLevel(chip.dataset.level); update(); });
    });
    deptSel.addEventListener('change', function () { state.dept = deptSel.value; update(); });
    var t;
    search.addEventListener('input', function () {
      clearTimeout(t);
      t = setTimeout(function () { state.q = search.value.trim().toLowerCase(); update(); }, 150);
    });
    clearBtn.addEventListener('click', function () {
      setLevel('');
      deptSel.value = '';
      search.value = '';
      state.dept = state.q = '';
      update();
    });

    var rt;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () { var n = pageSize(); if (n !== size) { size = n; render(); } }, 150);
    });

    whenNear(track, function () {
      fetch('/lp/assets/etc/courses.json')
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (scope.length) data = data.filter(function (c) { return scope.indexOf(c.department) > -1; });
          all = data.map(function (c) { c.dept = deptName(c.department); return c; });
          if (scope.length === 1) { deptSel.hidden = true; deptSel.parentNode.classList.add('pf-row-nodept'); }

          var depts = {};
          all.forEach(function (c) { depts[c.dept] = (depts[c.dept] || 0) + 1; });
          deptSel.innerHTML = '<option value="">All departments (' + all.length + ')</option>' +
            Object.keys(depts).sort().map(function (d) {
              return '<option value="' + esc(d) + '">' + esc(d) + ' (' + depts[d] + ')</option>';
            }).join('');

          chips.forEach(function (chip) {
            var lv = chip.dataset.level;
            var n = lv ? all.filter(function (c) { return levelGroup(c.level) === lv; }).length : all.length;
            chip.insertAdjacentHTML('beforeend', '<span>' + n + '</span>');
          });

          render();
        })
        .catch(function () { track.innerHTML = '<p class="pf-empty">Programs are unavailable right now.</p>'; });
    });
  }

  /* ---------- YouTube: thumbnail until clicked ---------- */
  function initVideos() {
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('.yt');
      if (!btn || btn.querySelector('iframe')) return;
      var iframe = document.createElement('iframe');
      iframe.src = 'https://www.youtube-nocookie.com/embed/' + btn.dataset.id + '?autoplay=1&rel=0&playsinline=1';
      iframe.title = btn.getAttribute('aria-label') || 'YouTube video';
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      btn.innerHTML = '';
      btn.appendChild(iframe);
    });
  }

  /* ---------- Scroller prev/next buttons ---------- */
  function initScrollers() {
    $$('[data-scroll]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var track = $(btn.dataset.scroll);
        if (track) track.scrollBy({ left: track.clientWidth * 0.8 * Number(btn.dataset.dir), behavior: 'smooth' });
      });
    });
  }

  /* ---------- Mobile sticky Apply button (hidden while the form is visible) ---------- */
  function initMobileApply() {
    var bar = $('#floatingApply'), form = $('#apply');
    if (!bar || !form || !('IntersectionObserver' in window)) return;
    var formVisible = true;
    new IntersectionObserver(function (entries) {
      formVisible = entries[0].isIntersecting;
      bar.classList.toggle('show', !formVisible && window.scrollY > 200);
    }).observe(form);
    window.addEventListener('scroll', function () {
      bar.classList.toggle('show', !formVisible && window.scrollY > 200);
    }, { passive: true });
  }

  initWidget();
  initStories();
  initRecruiters();
  initVideos();
  initScrollers();
  initMobileApply();
  initPrograms();
})();
