/* ================================================================
   WINGS ENHANCE — JS Animation Engine
   Pure vanilla JS — no dependencies
   Runs after React hydration via defer
   ================================================================ */

(function () {
  'use strict';

  /* ── Helpers ──────────────────────────────────────────────────── */
  const qs  = (s, el = document) => el.querySelector(s);
  const qsa = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
  const lerp  = (a, b, t) => a + (b - a) * t;

  /* ── State ────────────────────────────────────────────────────── */
  let scrollY = window.scrollY;
  let targetScrollY = window.scrollY;
  let mouseX = 0, mouseY = 0;
  let rafId = null;
  let isReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ================================================================
     1. PAGE LOAD OVERLAY
  ================================================================ */
  function initLoader() {
    // Build the loader element
    const loader = document.createElement('div');
    loader.id = 'wings-loader';
    loader.innerHTML = `
      <div id="wings-loader-logo">WINGS</div>
      <div id="wings-loader-bar"></div>
    `;
    document.body.appendChild(loader);

    // Hide it after a short delay (React hydration + CSS animation = ~1s)
    const dismiss = () => {
      loader.classList.add('wings-loaded');
      setTimeout(() => loader.remove(), 1000);
    };

    if (document.readyState === 'complete') {
      setTimeout(dismiss, 900);
    } else {
      window.addEventListener('load', () => setTimeout(dismiss, 600), { once: true });
    }
  }

  /* ================================================================
     2. SCROLL PROGRESS BAR
  ================================================================ */
  function initProgressBar() {
    const bar = document.createElement('div');
    bar.id = 'wings-progress';
    document.body.appendChild(bar);

    function updateProgress() {
      const doc  = document.documentElement;
      const total = doc.scrollHeight - doc.clientHeight;
      const pct  = total > 0 ? (window.scrollY / total) * 100 : 0;
      bar.style.width = pct + '%';
    }

    window.addEventListener('scroll', updateProgress, { passive: true });
    updateProgress();
  }

  /* ================================================================
     3. SCROLL INDICATOR
  ================================================================ */
  function initScrollHint() {
    const hint = document.createElement('div');
    hint.id = 'wings-scroll-hint';
    hint.innerHTML = `<span>Scroll</span><div class="wings-scroll-line"></div>`;
    document.body.appendChild(hint);

    let hidden = false;
    window.addEventListener('scroll', () => {
      if (window.scrollY > 120 && !hidden) {
        hint.classList.add('wings-hidden');
        hidden = true;
      } else if (window.scrollY <= 20 && hidden) {
        hint.classList.remove('wings-hidden');
        hidden = false;
      }
    }, { passive: true });
  }

  /* ================================================================
     4. CURSOR SPOTLIGHT
  ================================================================ */
  function initSpotlight() {
    const spot = document.createElement('div');
    spot.id = 'wings-spotlight';
    document.body.appendChild(spot);

    let visible = false;
    document.addEventListener('mouseenter', () => {
      spot.style.opacity = '1';
      visible = true;
    });
    document.addEventListener('mouseleave', () => {
      spot.style.opacity = '0';
      visible = false;
    });

    document.addEventListener('mousemove', (e) => {
      spot.style.left = e.clientX + 'px';
      spot.style.top  = e.clientY + 'px';
      if (!visible) { spot.style.opacity = '1'; visible = true; }
    }, { passive: true });
  }

  /* ================================================================
     5. NAV SCROLL STATE
  ================================================================ */
  function initNavScroll() {
    const navEls = qsa('nav, header');
    function updateNav() {
      navEls.forEach(el => {
        el.classList.toggle('wings-scrolled', window.scrollY > 30);
      });
    }
    window.addEventListener('scroll', updateNav, { passive: true });
    updateNav();
  }

  /* ================================================================
     6. SCROLL REVEAL — INTERSECTION OBSERVER
  ================================================================ */
  function initScrollReveal() {
    // Selectors to watch for reveal
    const revealSelectors = [
      'h1', 'h2', 'h3', 'h4',
      'p', 'blockquote',
      'section > div',
      'article',
      'figure', 'img',
      '[class*="rounded-3xl"]',
      '[class*="rounded-xl"]',
      '[class*="grid"] > *',
      '[class*="flex"] > *[class*="rounded"]',
    ];

    // Gather unique candidate elements
    const candidates = new Set();
    revealSelectors.forEach(sel => {
      qsa(sel).forEach(el => candidates.add(el));
    });

    // Skip already-processed or tiny/hidden elements
    const toReveal = [...candidates].filter(el => {
      const rect = el.getBoundingClientRect();
      return rect.height > 10 && !el.closest('#wings-loader');
    });

    // Assign reveal classes with some direction heuristics
    toReveal.forEach((el, i) => {
      if (el.matches('h1, h2, h3, h4')) {
        // Headlines get word-split treatment (handled separately)
        return;
      }
      if (!el.classList.contains('wings-reveal') &&
          !el.classList.contains('wings-reveal-left') &&
          !el.classList.contains('wings-reveal-right') &&
          !el.classList.contains('wings-reveal-scale')) {

        // Decide direction based on column position
        const rect = el.getBoundingClientRect();
        const center = window.innerWidth / 2;

        if (el.matches('img, video, [class*="rounded-3xl"]')) {
          el.classList.add('wings-reveal-scale');
        } else if (rect.left < center - 100) {
          el.classList.add('wings-reveal', 'wings-reveal-left');
        } else if (rect.left > center + 100) {
          el.classList.add('wings-reveal', 'wings-reveal-right');
        } else {
          el.classList.add('wings-reveal');
        }
      }
    });

    // Apply stagger to grid/flex parents
    qsa('[class*="grid"], [class*="space-y"]').forEach(parent => {
      const children = [...parent.children];
      if (children.length >= 2 && children.length <= 8) {
        parent.classList.add('wings-stagger');
      }
    });

    // Observe
    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('wings-visible');
          io.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.1,
      rootMargin: '0px 0px -60px 0px',
    });

    toReveal.forEach(el => {
      if (el.classList.contains('wings-reveal') ||
          el.classList.contains('wings-reveal-left') ||
          el.classList.contains('wings-reveal-right') ||
          el.classList.contains('wings-reveal-scale')) {
        io.observe(el);
      }
    });

    // Immediately reveal above-the-fold items
    setTimeout(() => {
      toReveal.forEach(el => {
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight) {
          el.classList.add('wings-visible');
        }
      });
    }, 1100); // after loader fades
  }

  /* ================================================================
     7. HEADLINE WORD SPLIT REVEAL
  ================================================================ */
  function initWordSplit() {
    const headlines = qsa('h1, h2');

    headlines.forEach(el => {
      // Skip if empty or already split, or inside loader
      if (!el.textContent.trim() || el.dataset.wingsWordSplit || el.closest('#wings-loader')) return;
      el.dataset.wingsWordSplit = '1';

      const text = el.innerHTML;
      // Only split plain text headlines (no complex HTML inside)
      if (/<[^>]+>/.test(text.replace(/<br\s*\/?>/gi, ''))) return;

      const words = el.textContent.split(/\s+/).filter(Boolean);
      el.innerHTML = words.map((word, i) =>
        `<span class="wings-word" style="transition-delay:${0.08 + i * 0.06}s">${word}&nbsp;</span>`
      ).join('');

      const wordEls = qsa('.wings-word', el);
      const io = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            wordEls.forEach(w => w.classList.add('wings-visible'));
            io.disconnect();
          }
        });
      }, { threshold: 0.2 });
      io.observe(el);

      // ATF check
      setTimeout(() => {
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight) {
          wordEls.forEach(w => w.classList.add('wings-visible'));
        }
      }, 1200);
    });
  }

  /* ================================================================
     8. PARALLAX — rAF LOOP
  ================================================================ */
  function initParallax() {
    if (isReduced) return;

    // Find hero/bg sections
    function getParallaxTargets() {
      return {
        slow: qsa('[class*="h-screen"] > *, [class*="min-h-screen"] > *').filter(el =>
          el.matches('img, video, [class*="absolute"]')
        ).slice(0, 6),
        medium: qsa('section > [class*="absolute"]').slice(0, 8),
        decorative: qsa('[class*="blur-2xl"], [class*="blur-3xl"]'),
      };
    }

    let targets = null;

    function applyParallax() {
      if (!targets) targets = getParallaxTargets();

      const sy = window.scrollY;

      targets.slow.forEach(el => {
        const top = el.closest('section')?.offsetTop ?? 0;
        const offset = (sy - top) * 0.25;
        el.style.transform = `translate3d(0, ${offset}px, 0)`;
      });

      targets.medium.forEach(el => {
        const top = el.closest('section')?.offsetTop ?? 0;
        const offset = (sy - top) * 0.15;
        el.style.transform = `translate3d(0, ${offset}px, 0)`;
      });

      targets.decorative.forEach((el, i) => {
        const dir = i % 2 === 0 ? 1 : -1;
        const offset = sy * 0.08 * dir;
        el.style.transform = `translate3d(0, ${offset}px, 0)`;
      });
    }

    window.addEventListener('scroll', () => {
      requestAnimationFrame(applyParallax);
    }, { passive: true });
  }

  /* ================================================================
     9. 3D CARD TILT ON HOVER
  ================================================================ */
  function initCardTilt() {
    if (isReduced) return;

    const cardSelectors = [
      '[class*="rounded-3xl"][class*="border"]',
      '[class*="rounded-xl"][class*="border"]',
      '[class*="rounded-3xl"][class*="bg-white"]',
      '[class*="rounded-3xl"][class*="bg-[#111"]',
      '[class*="rounded-3xl"][class*="bg-black"]',
    ];

    const cards = new Set();
    cardSelectors.forEach(sel => qsa(sel).forEach(el => cards.add(el)));

    [...cards].forEach(card => {
      card.classList.add('wings-card-3d');
      card.style.transformStyle = 'preserve-3d';
      card.style.perspective = '1000px';

      card.addEventListener('mousemove', (e) => {
        const rect  = card.getBoundingClientRect();
        const cx    = rect.left + rect.width / 2;
        const cy    = rect.top  + rect.height / 2;
        const dx    = (e.clientX - cx) / (rect.width / 2);
        const dy    = (e.clientY - cy) / (rect.height / 2);
        const tiltX = clamp(dy * -8, -8, 8);
        const tiltY = clamp(dx * 8,  -8, 8);

        card.style.transform =
          `perspective(1000px) rotateX(${tiltX}deg) rotateY(${tiltY}deg) scale3d(1.02,1.02,1.02)`;
      }, { passive: true });

      card.addEventListener('mouseleave', () => {
        card.style.transform =
          'perspective(1000px) rotateX(0) rotateY(0) scale3d(1,1,1)';
      });
    });
  }

  /* ================================================================
     10. MAGNETIC BUTTONS
  ================================================================ */
  function initMagneticButtons() {
    if (isReduced) return;

    const btns = qsa(
      'button[class*="rounded-full"], a[class*="rounded-full"], [class*="bg-[#0071e3]"]'
    ).slice(0, 12);

    btns.forEach(btn => {
      btn.classList.add('wings-magnetic');

      btn.addEventListener('mousemove', (e) => {
        const rect = btn.getBoundingClientRect();
        const cx   = rect.left + rect.width / 2;
        const cy   = rect.top  + rect.height / 2;
        const dx   = (e.clientX - cx) * 0.25;
        const dy   = (e.clientY - cy) * 0.25;
        btn.style.transform = `translate(${dx}px, ${dy}px)`;
      }, { passive: true });

      btn.addEventListener('mouseleave', () => {
        btn.style.transform = 'translate(0, 0)';
      });
    });
  }

  /* ================================================================
     11. COUNTER ANIMATION
  ================================================================ */
  function initCounters() {
    // Match elements that look like numbers (e.g. "500+", "98%", "3x")
    const textEls = qsa('h2, h3, p, span, div');
    const counterPattern = /^(\d[\d,]*\.?\d*)([%+x×kK]?)$/;

    const counters = [];
    textEls.forEach(el => {
      if (el.children.length > 0) return;
      const text = el.textContent.trim();
      const match = counterPattern.exec(text);
      if (!match) return;

      const num = parseFloat(match[1].replace(/,/g, ''));
      if (num < 2 || num > 10000) return; // skip implausible numbers

      el.classList.add('wings-counter');
      counters.push({ el, target: num, suffix: match[2], original: text });
    });

    if (counters.length === 0) return;

    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const item = counters.find(c => c.el === entry.target);
        if (!item || item.animated) return;
        item.animated = true;
        io.unobserve(entry.target);
        animateCounter(item);
      });
    }, { threshold: 0.5 });

    counters.forEach(c => io.observe(c.el));

    function animateCounter({ el, target, suffix, original }) {
      const duration = 1400;
      const start = performance.now();
      const isDecimal = original.includes('.');
      const decPlaces = isDecimal ? (original.split('.')[1]?.length ?? 0) : 0;

      function tick(now) {
        const elapsed = now - start;
        const progress = clamp(elapsed / duration, 0, 1);
        // Ease out expo
        const eased = 1 - Math.pow(2, -10 * progress);
        const current = target * eased;
        el.textContent = (isDecimal ? current.toFixed(decPlaces) : Math.round(current)) + suffix;
        if (progress < 1) requestAnimationFrame(tick);
        else el.textContent = original;
      }
      requestAnimationFrame(tick);
    }
  }

  /* ================================================================
     12. BACKGROUND ANIMATED BLOBS (decorative)
  ================================================================ */
  function initDecorativeBlobs() {
    if (isReduced) return;

    // Only add blobs to dark sections for visual richness
    const darkSections = qsa(
      'section[class*="bg-[#000"],'  +
      'section[class*="bg-black"],'  +
      'div[class*="bg-[#111"]'
    ).slice(0, 3);

    darkSections.forEach(section => {
      section.style.position = 'relative';
      section.style.overflow = 'hidden';

      const colors = ['rgba(41,151,255,0.12)', 'rgba(0,113,227,0.1)', 'rgba(100,60,255,0.08)'];
      const sizes  = ['300px', '250px', '200px'];

      colors.forEach((color, i) => {
        const blob = document.createElement('div');
        blob.className = 'wings-blob';
        Object.assign(blob.style, {
          width:  sizes[i],
          height: sizes[i],
          background: color,
          top:  `${20 + i * 25}%`,
          left: i % 2 === 0 ? `${5 + i * 15}%` : 'auto',
          right: i % 2 !== 0 ? `${5 + i * 10}%` : 'auto',
        });
        section.appendChild(blob);
      });
    });
  }

  /* ================================================================
     13. IMAGE LOAD FADE-IN
  ================================================================ */
  function initImageFadeIn() {
    qsa('img').forEach(img => {
      if (img.complete && img.naturalWidth > 0) {
        img.classList.add('wings-img-loaded');
      } else {
        img.addEventListener('load', () => img.classList.add('wings-img-loaded'), { once: true });
      }
    });

    // Wrap images in reveal container
    qsa('img[class*="rounded"], img[class*="object-cover"]').forEach(img => {
      if (!img.parentElement.classList.contains('wings-img-wrap')) {
        const wrap = document.createElement('div');
        wrap.className = 'wings-img-wrap';
        img.parentElement.insertBefore(wrap, img);
        wrap.appendChild(img);
      }
    });
  }

  /* ================================================================
     14. HERO GRADIENT OVERLAY
  ================================================================ */
  function initHeroGradient() {
    const hero = qs('[class*="h-screen"], [class*="min-h-screen"]');
    if (!hero) return;
    hero.style.position = 'relative';
    hero.style.overflow = 'hidden';

    const grad = document.createElement('div');
    grad.className = 'wings-hero-gradient';
    hero.appendChild(grad);
  }

  /* ================================================================
     15. SMOOTH MOUSE PARALLAX (decorative layers)
  ================================================================ */
  function initMouseParallax() {
    if (isReduced) return;

    const layers = qsa('[class*="blur-2xl"], [class*="blur-3xl"]').slice(0, 6);
    if (layers.length === 0) return;

    let targetX = 0, targetY = 0;
    let currentX = 0, currentY = 0;

    document.addEventListener('mousemove', (e) => {
      targetX = (e.clientX / window.innerWidth  - 0.5) * 30;
      targetY = (e.clientY / window.innerHeight - 0.5) * 30;
    }, { passive: true });

    function mouseRaf() {
      currentX = lerp(currentX, targetX, 0.06);
      currentY = lerp(currentY, targetY, 0.06);

      layers.forEach((el, i) => {
        const factor = (i % 2 === 0 ? 1 : -1) * (0.4 + i * 0.15);
        el.style.transform =
          `translate3d(${currentX * factor}px, ${currentY * factor}px, 0)`;
      });

      requestAnimationFrame(mouseRaf);
    }
    mouseRaf();
  }

  /* ================================================================
     16. VIDEO REVEAL
  ================================================================ */
  function initVideoReveal() {
    const videos = qsa('video');
    videos.forEach(video => {
      video.classList.add('wings-video-reveal', 'wings-reveal');
      const io = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            video.classList.add('wings-visible');
            io.disconnect();
          }
        });
      }, { threshold: 0.15 });
      io.observe(video);
    });
  }

  /* ================================================================
     17. SECTION ENTRY LINES
  ================================================================ */
  function initSectionLines() {
    // Add a short accent line before certain eyebrow labels
    const labels = qsa('[class*="text-apple-blue"], [class*="text-[#0071e3]"]').slice(0, 8);
    labels.forEach(el => {
      if (el.previousElementSibling?.classList.contains('wings-section-line')) return;
      const line = document.createElement('span');
      line.className = 'wings-section-line wings-reveal';
      el.parentElement.insertBefore(line, el);

      const io = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) {
          line.style.width = '3rem';
          io.disconnect();
        }
      }, { threshold: 0.5 });
      io.observe(el);
    });
  }

  /* ================================================================
     18. FLOATING PILL/BADGE ELEMENTS
  ================================================================ */
  function initFloatingBadges() {
    if (isReduced) return;
    const badges = qsa('[class*="rounded-full"][class*="border"], [class*="rounded-full"][class*="bg-apple"]');
    badges.forEach((el, i) => {
      el.classList.add('wings-float', `wings-float-delay-${(i % 3) + 1}`);
    });
  }

  /* ================================================================
     BOOT — Wait for React to render the DOM
  ================================================================ */
  function boot() {
    // Slight delay to let React fully hydrate
    const delay = document.readyState === 'loading' ? 200 : 50;

    setTimeout(() => {
      try { initLoader();          } catch(e) { console.warn('[wings] loader', e); }
      try { initProgressBar();     } catch(e) { console.warn('[wings] progress', e); }
      try { initScrollHint();      } catch(e) { console.warn('[wings] scroll-hint', e); }
      try { initSpotlight();       } catch(e) { console.warn('[wings] spotlight', e); }
      try { initNavScroll();       } catch(e) { console.warn('[wings] nav', e); }
      try { initHeroGradient();    } catch(e) { console.warn('[wings] hero-grad', e); }
      try { initDecorativeBlobs(); } catch(e) { console.warn('[wings] blobs', e); }
      try { initVideoReveal();     } catch(e) { console.warn('[wings] video', e); }
      try { initImageFadeIn();     } catch(e) { console.warn('[wings] img', e); }
    }, delay);

    // Slightly later — DOM analysis is heavier
    setTimeout(() => {
      try { initScrollReveal();    } catch(e) { console.warn('[wings] reveal', e); }
      try { initWordSplit();       } catch(e) { console.warn('[wings] word-split', e); }
      try { initParallax();        } catch(e) { console.warn('[wings] parallax', e); }
      try { initCardTilt();        } catch(e) { console.warn('[wings] tilt', e); }
      try { initMagneticButtons(); } catch(e) { console.warn('[wings] magnetic', e); }
      try { initCounters();        } catch(e) { console.warn('[wings] counters', e); }
      try { initMouseParallax();   } catch(e) { console.warn('[wings] mouse-parallax', e); }
      try { initSectionLines();    } catch(e) { console.warn('[wings] section-lines', e); }
      try { initFloatingBadges();  } catch(e) { console.warn('[wings] badges', e); }
    }, 400);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }

  console.log('%cWINGS ✦ Animations Active', 'color:#2997ff;font-weight:700;font-size:12px;');

})();
