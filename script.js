'use strict';

/* ══════════════════════════════════════════
   ATELIER POUR LUI — script.js
   Advanced animations · Three.js · Dual cursor
══════════════════════════════════════════ */

const IS_TOUCH = ('ontouchstart' in window) || window.matchMedia('(pointer: coarse)').matches;
const IS_LOW   = navigator.hardwareConcurrency !== undefined && navigator.hardwareConcurrency < 4;

/* shared scroll state — written in rAF, read by Three.js loop */
const SCROLL = { y: 0, dy: 0, ticking: false };

/* ──────────────────────────────────────────
   IMAGE FALLBACKS
────────────────────────────────────────── */
(function initImageFallbacks() {
    document.querySelectorAll('img[src="assets/atelier-logo.png"]').forEach(img => {
        img.onerror = function () {
            img.style.display = 'none';
            const wrap = img.parentElement;
            if (!wrap.querySelector('.logo-text-fallback')) {
                const s = document.createElement('span');
                s.className   = 'logo-text-fallback';
                s.textContent = 'ATELIER';
                wrap.appendChild(s);
            }
        };
    });

    ['assets/3Z0A5962-1160x750.jpg', 'assets/IMG_4599-1160x750.jpg', 'assets/IMG_4601-1160x750.jpg'].forEach(src => {
        const img = document.querySelector(`img[src="${src}"]`);
        if (!img) return;
        img.onerror = function () {
            img.style.display = 'none';
            const wrap = img.closest('.photo-wrap');
            if (wrap && !wrap.querySelector('.photo-placeholder')) {
                const ph = document.createElement('div');
                ph.className = 'photo-placeholder';
                wrap.appendChild(ph);
            }
        };
    });
})();

/* ──────────────────────────────────────────
   PAGE LOADER
────────────────────────────────────────── */
(function initLoader() {
    const loader = document.getElementById('loader');
    if (!loader) return;
    document.body.style.overflow = 'hidden';

    function dismiss() {
        setTimeout(() => {
            loader.classList.add('fade-out');
            setTimeout(() => { loader.style.display = 'none'; document.body.style.overflow = ''; }, 520);
        }, 950);
    }

    if (document.readyState === 'complete') { dismiss(); }
    else { window.addEventListener('load', dismiss, { once: true }); }
})();

/* ──────────────────────────────────────────
   DUAL CURSOR — dot follows mouse, ring lerps
────────────────────────────────────────── */
(function initCursor() {
    if (IS_TOUCH) return;

    const dot  = document.getElementById('cursor-dot');
    const ring = document.getElementById('cursor-ring');
    if (!dot || !ring) return;

    let mouseX = -200, mouseY = -200;
    let ringX  = -200, ringY  = -200;
    let ringScale = 1, targetScale = 1;
    let ringRotate = 0, targetRotate = 0;
    let cursorState = 'default'; // 'default' | 'button' | 'image'
    let visible = false;

    document.addEventListener('mousemove', e => {
        mouseX = e.clientX;
        mouseY = e.clientY;
        if (!visible) {
            visible = true;
            dot.style.opacity  = '1';
            ring.style.opacity = '1';
        }
    }, { passive: true });

    document.addEventListener('mouseleave', () => {
        dot.style.opacity  = '0';
        ring.style.opacity = '0';
        visible = false;
    });

    function setState(s) {
        if (cursorState === s) return;
        cursorState = s;
        if (s === 'button') {
            targetScale  = 50 / 30;
            targetRotate = 0;
            dot.style.opacity    = '0';
            ring.style.background   = 'rgba(201,168,76,0.2)';
            ring.style.borderRadius = '50%';
            ring.style.borderColor  = 'rgba(201,168,76,0.9)';
        } else if (s === 'image') {
            targetScale  = 22 / 30;
            targetRotate = 45;
            dot.style.opacity    = '0';
            ring.style.background   = 'transparent';
            ring.style.borderRadius = '0';
            ring.style.borderColor  = 'var(--gold)';
        } else {
            targetScale  = 1;
            targetRotate = 0;
            dot.style.opacity    = visible ? '1' : '0';
            ring.style.background   = 'transparent';
            ring.style.borderRadius = '50%';
            ring.style.borderColor  = 'var(--gold)';
        }
    }

    /* hover listeners */
    document.querySelectorAll('a, button, [role="button"]').forEach(el => {
        el.addEventListener('mouseenter', () => setState('button'));
        el.addEventListener('mouseleave', () => setState('default'));
    });

    document.querySelectorAll('.photo-frame, .photo-wrap').forEach(el => {
        el.addEventListener('mouseenter', () => { if (cursorState !== 'button') setState('image'); });
        el.addEventListener('mouseleave', () => { if (cursorState === 'image') setState('default'); });
    });

    /* rAF loop — only transforms updated here */
    (function loop() {
        requestAnimationFrame(loop);
        ringX      += (mouseX - ringX)           * 0.12;
        ringY      += (mouseY - ringY)           * 0.12;
        ringScale  += (targetScale  - ringScale)  * 0.12;
        ringRotate += (targetRotate - ringRotate) * 0.12;

        dot.style.transform  = `translate(${mouseX - 2}px, ${mouseY - 2}px)`;
        ring.style.transform = `translate(${ringX - 15}px, ${ringY - 15}px) scale(${ringScale}) rotate(${ringRotate}deg)`;
    })();
})();

/* ──────────────────────────────────────────
   SCROLL rAF — progress bar · hero exit · reservation parallax · navbar
────────────────────────────────────────── */
(function initScrollEffects() {
    const progressBar    = document.getElementById('scroll-progress');
    const navbar         = document.getElementById('navbar');
    const heroContent    = document.querySelector('.hero-content');
    const reservationBg  = document.querySelector('.reservation-bg');

    let lastScrollY = 0;
    let navHidden   = false;

    function onFrame() {
        SCROLL.ticking = false;
        const sy      = SCROLL.y;
        const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

        /* scroll progress bar */
        if (progressBar) progressBar.style.width = ((sy / maxScroll) * 100) + '%';

        /* hero exit: scale + fade */
        if (heroContent) {
            const heroH = document.getElementById('hero')?.offsetHeight || window.innerHeight;
            const ratio = Math.min(sy / heroH, 1);
            heroContent.style.transform = `scale(${1 - ratio * 0.05})`;
            heroContent.style.opacity   = `${Math.max(0, 1 - ratio * 2)}`;
        }

        /* reservation bg parallax */
        if (reservationBg) {
            const section = document.getElementById('reservation');
            if (section) {
                const rect = section.getBoundingClientRect();
                const progress = -rect.top / (rect.height + window.innerHeight);
                reservationBg.style.transform = `translateY(${progress * -35}px)`;
            }
        }

        /* navbar hide / show on scroll direction */
        if (navbar) {
            const mobileMenuOpen = document.getElementById('mobileMenu')?.classList.contains('active');
            if (!mobileMenuOpen) {
                const scrollingDown = sy > lastScrollY;
                if (scrollingDown && sy > 120 && !navHidden) {
                    navbar.style.transform = 'translateY(-100%)';
                    navHidden = true;
                } else if (!scrollingDown && navHidden) {
                    navbar.style.transform = 'translateY(0)';
                    navHidden = false;
                }
            }
            navbar.classList.toggle('scrolled', sy > 60);
        }

        lastScrollY = sy;
    }

    window.addEventListener('scroll', () => {
        SCROLL.y = window.scrollY;
        if (!SCROLL.ticking) {
            requestAnimationFrame(onFrame);
            SCROLL.ticking = true;
        }
    }, { passive: true });
})();

/* ──────────────────────────────────────────
   MOBILE MENU
────────────────────────────────────────── */
const hamburger  = document.getElementById('hamburger');
const mobileMenu = document.getElementById('mobileMenu');

function openMobileMenu() {
    hamburger.classList.add('active');
    mobileMenu.classList.add('active');
    hamburger.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    /* always show navbar when menu opens */
    document.getElementById('navbar').style.transform = 'translateY(0)';
}

function closeMobileMenu() {
    hamburger.classList.remove('active');
    mobileMenu.classList.remove('active');
    hamburger.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
}

if (hamburger && mobileMenu) {
    hamburger.addEventListener('click', () => {
        mobileMenu.classList.contains('active') ? closeMobileMenu() : openMobileMenu();
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMobileMenu(); });
}

/* smooth scroll for anchors */
document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
        const id = a.getAttribute('href');
        if (id === '#') return;
        const target = document.querySelector(id);
        if (!target) return;
        e.preventDefault();
        const navbar = document.getElementById('navbar');
        const offset = target.getBoundingClientRect().top + window.scrollY - (navbar?.offsetHeight || 0);
        window.scrollTo({ top: offset, behavior: 'smooth' });
        closeMobileMenu();
    });
});

/* ──────────────────────────────────────────
   THREE.JS — HERO PARTICLE FIELD
────────────────────────────────────────── */
(function initHeroParticles() {
    const canvas = document.getElementById('hero-canvas');
    const hero   = document.getElementById('hero');
    if (!canvas || !hero || typeof THREE === 'undefined') return;

    if (IS_LOW) {
        canvas.style.display = 'none';
        hero.classList.add('low-perf-bg');
        return;
    }

    const isMobile = window.innerWidth < 768;
    const CNT      = isMobile ? 400 : 800;

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(hero.offsetWidth, hero.offsetHeight);
    renderer.setClearColor(0x000000, 0);

    const scene  = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(72, hero.offsetWidth / hero.offsetHeight, 0.1, 2000);
    camera.position.z = 600;

    const positions  = new Float32Array(CNT * 3);
    const velocities = new Float32Array(CNT * 3);

    for (let i = 0; i < CNT; i++) {
        positions[i * 3]     = (Math.random() - 0.5) * 1400;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 900;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 1000;
        velocities[i * 3]     = (Math.random() - 0.5) * 0.18;
        velocities[i * 3 + 1] = (Math.random() - 0.5) * 0.12;
        velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.28;
    }

    const geometry = new THREE.BufferGeometry();
    const posAttr  = new THREE.BufferAttribute(positions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', posAttr);

    const material = new THREE.PointsMaterial({
        color: 0xC9A84C, size: 1.2, transparent: true,
        opacity: 0.6, sizeAttenuation: true, depthWrite: false,
    });

    scene.add(new THREE.Points(geometry, material));

    let mouseNX = 0, mouseNY = 0;
    if (!isMobile) {
        hero.addEventListener('mousemove', e => {
            const r = hero.getBoundingClientRect();
            mouseNX =  ((e.clientX - r.left) / r.width)  * 2 - 1;
            mouseNY = -((e.clientY - r.top)  / r.height) * 2 + 1;
        }, { passive: true });
        hero.addEventListener('mouseleave', () => { mouseNX = 0; mouseNY = 0; });
    }

    const BX = 700, BY = 460, BZ = 510;
    const RR = 160, RS = 0.9;

    function worldHalf() {
        const hH = camera.position.z * Math.tan((camera.fov * Math.PI / 180) / 2);
        return { w: hH * camera.aspect, h: hH };
    }

    (function loop() {
        requestAnimationFrame(loop);

        /* scroll: accelerate particles downward */
        const maxScroll  = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const scrollRatio = Math.min(SCROLL.y / maxScroll, 1);
        const downBias   = scrollRatio * 0.5; /* extra downward per frame */

        const { w: hW, h: hH } = worldHalf();
        const mwx = mouseNX * hW, mwy = mouseNY * hH;

        for (let i = 0; i < CNT; i++) {
            const ix = i * 3, iy = ix + 1, iz = ix + 2;

            positions[ix] += velocities[ix];
            positions[iy] += velocities[iy] - downBias;
            positions[iz] += velocities[iz];

            if (positions[ix] >  BX) positions[ix] = -BX;
            if (positions[ix] < -BX) positions[ix] =  BX;
            if (positions[iy] >  BY) positions[iy] = -BY;
            if (positions[iy] < -BY) positions[iy] =  BY;
            if (positions[iz] >  BZ) positions[iz] = -BZ;
            if (positions[iz] < -BZ) positions[iz] =  BZ;

            /* mouse repulsion */
            if (!isMobile && (mouseNX !== 0 || mouseNY !== 0)) {
                const dx = positions[ix] - mwx, dy = positions[iy] - mwy;
                const d  = Math.sqrt(dx * dx + dy * dy);
                if (d < RR && d > 0.01) {
                    const f = ((RR - d) / RR) * RS;
                    positions[ix] += (dx / d) * f;
                    positions[iy] += (dy / d) * f;
                }
            }
        }

        posAttr.needsUpdate = true;
        renderer.render(scene, camera);
    })();

    function onResize() {
        const w = hero.offsetWidth, h = hero.offsetHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
    }
    window.addEventListener('resize', debounce(onResize, 150), { passive: true });
})();

/* ──────────────────────────────────────────
   THREE.JS — GOLD RIBBON SEPARATOR
────────────────────────────────────────── */
(function initRibbon() {
    const wrapper  = document.getElementById('ribbon-separator');
    const canvas   = document.getElementById('ribbon-canvas');
    const fallback = document.getElementById('ribbon-fallback');
    if (!canvas || !wrapper || typeof THREE === 'undefined') return;

    if (IS_LOW) {
        canvas.style.display   = 'none';
        fallback.style.display = 'block';
        return;
    }

    const W = wrapper.offsetWidth || window.innerWidth;
    const H = wrapper.offsetHeight || 80;

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(W, H);
    renderer.setClearColor(0x000000, 0);

    const scene  = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 0.1, 100);
    camera.position.z = 10;

    const VERTS = 200;
    const pos   = new Float32Array(VERTS * 3);
    const attr  = new THREE.BufferAttribute(pos, 3);
    attr.setUsage(THREE.DynamicDrawUsage);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', attr);

    const mat = new THREE.LineBasicMaterial({ color: 0xD4AF37, transparent: true, opacity: 0 });
    scene.add(new THREE.Line(geo, mat));

    let visible = false, amplitude = 0;
    const AMP_TARGET = 9;

    new IntersectionObserver(([e]) => { if (e.isIntersecting) { visible = true; } }, { threshold: 0.4 }).observe(wrapper);

    function updateRibbon(t, amp) {
        const cW = wrapper.offsetWidth || W;
        for (let i = 0; i < VERTS; i++) {
            pos[i * 3]     = (i / (VERTS - 1) - 0.5) * cW;
            pos[i * 3 + 1] = Math.sin(i / (VERTS - 1) * Math.PI * 5 + t * 0.9) * amp
                            + Math.sin(i / (VERTS - 1) * Math.PI * 2 + t * 0.4) * amp * 0.35;
            pos[i * 3 + 2] = 0;
        }
        attr.needsUpdate = true;
    }

    const clock = new THREE.Clock();
    (function loop() {
        requestAnimationFrame(loop);
        const t = clock.getElapsedTime();
        if (visible) {
            mat.opacity = Math.min(0.85, mat.opacity + 0.018);
            amplitude   = Math.min(AMP_TARGET, amplitude + 0.15);
        }
        updateRibbon(t, amplitude);
        renderer.render(scene, camera);
    })();

    window.addEventListener('resize', debounce(() => {
        const nW = wrapper.offsetWidth || window.innerWidth;
        const nH = wrapper.offsetHeight || 80;
        camera.left = -nW / 2; camera.right = nW / 2;
        camera.top  =  nH / 2; camera.bottom = -nH / 2;
        camera.updateProjectionMatrix();
        renderer.setSize(nW, nH);
    }, 150), { passive: true });
})();

/* ──────────────────────────────────────────
   SCROLL REVEAL — IntersectionObserver
────────────────────────────────────────── */
(function initScrollReveal() {
    /* Standard [data-reveal] */
    const stdObs = new IntersectionObserver((entries) => {
        entries.forEach(e => {
            if (e.isIntersecting) { e.target.classList.add('revealed'); stdObs.unobserve(e.target); }
        });
    }, { threshold: 0.15, rootMargin: '0px 0px -30px 0px' });

    document.querySelectorAll('[data-reveal]').forEach(el => stdObs.observe(el));

    /* Service cards [data-card-dir] */
    const cardObs = new IntersectionObserver((entries) => {
        entries.forEach(e => {
            if (e.isIntersecting) { e.target.classList.add('revealed'); cardObs.unobserve(e.target); }
        });
    }, { threshold: 0.15 });

    document.querySelectorAll('[data-card-dir]').forEach(el => cardObs.observe(el));

    /* Photos [data-clip] */
    const clipObs = new IntersectionObserver((entries) => {
        entries.forEach(e => {
            if (e.isIntersecting) { e.target.classList.add('revealed'); clipObs.unobserve(e.target); }
        });
    }, { threshold: 0.15 });

    document.querySelectorAll('[data-clip]').forEach(el => clipObs.observe(el));

    /* Ambiance quote — letter-by-letter */
    const quoteEl = document.querySelector('.ambiance-quote');
    if (quoteEl) {
        const em = quoteEl.querySelector('em');
        if (em) {
            const text = em.textContent;
            em.innerHTML = text.split('').map((ch, i) =>
                `<span class="letter" style="transition-delay:${i * 22}ms">${ch === ' ' ? '&nbsp;' : ch}</span>`
            ).join('');
        }

        new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) {
                quoteEl.classList.add('letter-revealed');
            }
        }, { threshold: 0.4 }).observe(quoteEl);
    }

    /* Location cascade [data-cascade] */
    document.querySelectorAll('[data-cascade]').forEach(container => {
        const items = Array.from(container.children);
        new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) {
                items.forEach((item, i) => {
                    item.style.transitionDelay = `${i * 100}ms`;
                    setTimeout(() => item.classList.add('cascade-in'), i * 100);
                });
            }
        }, { threshold: 0.15 }).observe(container);
    });
})();

/* ──────────────────────────────────────────
   UTILITY — debounce
────────────────────────────────────────── */
function debounce(fn, delay) {
    let t;
    return function (...args) {
        clearTimeout(t);
        t = setTimeout(() => fn.apply(this, args), delay);
    };
}
