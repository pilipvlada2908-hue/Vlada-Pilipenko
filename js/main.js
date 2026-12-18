(() => {
  const THEME_KEY = 'nails-studio-theme';
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Theme switcher
  const themeToggle = document.querySelector('.theme-toggle');
  const themeIcon = themeToggle?.querySelector('.theme-icon');
  const themeLabel = themeToggle?.querySelector('.theme-label');
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');

  function getSavedTheme() {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  }

  function applyTheme(theme, save = true) {
    const isDark = theme === 'dark';
    document.documentElement.dataset.theme = isDark ? 'dark' : 'light';

    if (themeToggle && themeIcon && themeLabel) {
      themeToggle.setAttribute('aria-pressed', String(isDark));
      themeToggle.setAttribute('aria-label', `Перемкнути на ${isDark ? 'світлу' : 'темну'} тему`);
      themeIcon.textContent = isDark ? '☼' : '☾';
      themeLabel.textContent = isDark ? 'Світла тема' : 'Темна тема';
    }

    if (themeColorMeta) {
      themeColorMeta.content = isDark ? '#141210' : '#746961';
    }

    if (save) {
      try {
        localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
      } catch {
        // Ignore storage errors in restricted contexts.
      }
    }
  }

  applyTheme(getSavedTheme(), false);
  themeToggle?.addEventListener('click', () => {
    applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    updateOnScroll();
  });

  // Adaptive sticky header & scroll progress
  const header = document.querySelector('#site-header');
  const navLinks = [...document.querySelectorAll('.nav a[href^="#"]')];
  const tonedSections = [...document.querySelectorAll('[data-header-tone]')];

  function updateOnScroll() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    document.documentElement.style.setProperty('--scroll-progress', progress.toFixed(4));
    header?.classList.toggle('is-scrolled', window.scrollY > 40);

    const probeY = 36;
    const current = tonedSections.find((sec) => {
      const rect = sec.getBoundingClientRect();
      return rect.top <= probeY && rect.bottom > probeY;
    });
    const isDarkTheme = document.documentElement.dataset.theme === 'dark';
    header?.classList.toggle('is-dark-surface', isDarkTheme || current?.dataset.headerTone === 'dark');
  }

  function initActiveNav() {
    const sections = navLinks
      .map((link) => document.querySelector(link.getAttribute('href')))
      .filter(Boolean);
    if (!sections.length || !('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = `#${entry.target.id}`;
          navLinks.forEach((link) => {
            link.classList.toggle('is-active', link.getAttribute('href') === id);
          });
        });
      },
      { rootMargin: '-40% 0px -45% 0px' }
    );

    sections.forEach((sec) => observer.observe(sec));
  }

  // Mobile navigation
  const menuButton = document.querySelector('.menu-toggle');
  const navigation = document.querySelector('#main-nav');

  function setMenuOpen(isOpen) {
    if (!menuButton || !navigation) return;
    menuButton.setAttribute('aria-expanded', String(isOpen));
    menuButton.setAttribute('aria-label', isOpen ? 'Закрити меню' : 'Відкрити меню');
    navigation.classList.toggle('is-open', isOpen);
  }

  menuButton?.addEventListener('click', () => {
    setMenuOpen(menuButton.getAttribute('aria-expanded') !== 'true');
  });

  navigation?.addEventListener('click', (event) => {
    if (event.target.closest('a')) setMenuOpen(false);
  });

  // Scroll reveals
  function initReveal() {
    const targets = document.querySelectorAll('[data-reveal]');
    if (!targets.length) return;

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      targets.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    document.documentElement.classList.add('js');
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.14, rootMargin: '0px 0px -40px 0px' }
    );

    targets.forEach((el) => observer.observe(el));
  }

  // Magnetic links
  function initMotionFX() {
    if (prefersReducedMotion) return;

    document.querySelectorAll('.magnetic').forEach((btn) => {
      btn.addEventListener('pointermove', (event) => {
        if (event.pointerType !== 'mouse') return;
        const rect = btn.getBoundingClientRect();
        const dx = (event.clientX - rect.left - rect.width / 2) * 0.16;
        const dy = (event.clientY - rect.top - rect.height / 2) * 0.2;
        btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      });
      btn.addEventListener('pointerleave', () => {
        btn.style.transform = '';
      });
    });
  }

  // Smooth Continuous 5-Card Services Slider (persistent DOM nodes, no jumping)
  function initCarousel() {
    const carousel = document.querySelector('.service-carousel');
    const cards = [...document.querySelectorAll('.service-card')];
    const dotsWrap = document.querySelector('.carousel-dots');
    const prevBtn = document.querySelector('.carousel-arrow.prev');
    const nextBtn = document.querySelector('.carousel-arrow.next');
    if (cards.length !== 5 || !dotsWrap) return;

    const total = cards.length;
    let activeIndex = 1;
    let pointerStartX = null;

    const dots = cards.map((_, index) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.setAttribute('aria-label', `Послуга ${index + 1}`);
      dot.addEventListener('click', () => goTo(index));
      return dot;
    });
    dotsWrap.replaceChildren(...dots);

    function getCircularSlot(index, center) {
      let diff = (index - center) % total;
      if (diff > 2) diff -= total;
      if (diff < -2) diff += total;
      return diff;
    }

    function updateSlots(animate = true) {
      cards.forEach((card, index) => {
        const nextSlot = getCircularSlot(index, activeIndex);
        const prevSlot = card.dataset.slot !== undefined ? Number(card.dataset.slot) : nextSlot;
        const wrapsAroundBack = animate && Math.abs(nextSlot - prevSlot) > 2;

        if (wrapsAroundBack) {
          // Teleport only the offscreen hidden card between -2 and +2 so it never flies across the front.
          card.style.transition = 'none';
          card.dataset.slot = String(nextSlot);
          void card.offsetWidth;
          card.style.transition = '';
        } else {
          card.dataset.slot = String(nextSlot);
        }
        card.setAttribute('aria-hidden', String(Math.abs(nextSlot) > 1));
      });

      dots.forEach((dot, index) => {
        dot.setAttribute('aria-current', String(index === activeIndex));
      });
    }

    function goTo(index) {
      activeIndex = (index + total) % total;
      updateSlots(true);
    }

    cards.forEach((card, index) => {
      card.addEventListener('click', () => {
        const slot = Number(card.dataset.slot);
        if (slot !== 0) goTo(index);
      });
    });

    prevBtn?.addEventListener('click', () => goTo(activeIndex - 1));
    nextBtn?.addEventListener('click', () => goTo(activeIndex + 1));

    carousel?.addEventListener('pointerdown', (e) => { pointerStartX = e.clientX; });
    carousel?.addEventListener('pointerup', (e) => {
      if (pointerStartX === null) return;
      const diff = e.clientX - pointerStartX;
      pointerStartX = null;
      if (Math.abs(diff) > 40) goTo(activeIndex + (diff < 0 ? 1 : -1));
    });

    updateSlots(false);
  }

  // 3D Models (Nail Polish & Full-Bleed Footer Room)
  function init3DModels() {
    const polishViewer = document.querySelector('#polish-viewer');
    const polishStage = document.querySelector('.polish-stage');
    const polishBtns = document.querySelectorAll('[data-polish-preset]');

    if (polishViewer) {
      let scrollControlled = true;

      polishViewer.addEventListener('pointerdown', () => {
        scrollControlled = false;
      });

      polishBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          polishBtns.forEach((b) => b.classList.remove('is-active'));
          btn.classList.add('is-active');
          const mode = btn.dataset.polishPreset;
          if (mode === 'spin') {
            scrollControlled = true;
            polishViewer.setAttribute('auto-rotate', '');
            polishViewer.cameraOrbit = '25deg 74deg 0.38m';
          } else if (mode === 'front') {
            scrollControlled = false;
            polishViewer.removeAttribute('auto-rotate');
            polishViewer.cameraOrbit = '0deg 82deg 0.35m';
          } else {
            scrollControlled = false;
            polishViewer.removeAttribute('auto-rotate');
            polishViewer.cameraOrbit = '48deg 52deg 0.36m';
          }
        });
      });

      if (!prefersReducedMotion && polishStage) {
        let ticking = false;
        window.addEventListener('scroll', () => {
          if (!scrollControlled || ticking) return;
          ticking = true;
          requestAnimationFrame(() => {
            const rect = polishStage.getBoundingClientRect();
            const ratio = (window.innerHeight - rect.top) / (window.innerHeight + rect.height);
            if (ratio >= 0 && ratio <= 1) {
              const theta = 15 + ratio * 120;
              polishViewer.cameraOrbit = `${theta.toFixed(1)}deg 74deg 0.38m`;
            }
            ticking = false;
          });
        }, { passive: true });
      }
    }

    const salonViewer = document.querySelector('#salon-viewer');
    const salonBtns = document.querySelectorAll('[data-salon-view]');
    if (salonViewer) {
      salonBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          salonBtns.forEach((b) => b.classList.remove('is-active'));
          btn.classList.add('is-active');
          const [orbit, target] = btn.dataset.salonView.split('|');
          salonViewer.cameraTarget = target;
          salonViewer.cameraOrbit = orbit;
        });
      });
    }
  }

  // 100-Stick Kinetic Color Palette Wave (rAF spring-falloff physics)
  function initColorPalette() {
    const stage = document.querySelector('#palette-stage');
    const chip = document.querySelector('#shade-chip');
    const shadeName = document.querySelector('#shade-name');
    const shadeMeta = document.querySelector('#shade-meta');
    const polishViewer = document.querySelector('#polish-viewer');
    const polishGlow = document.querySelector('.polish-glow');
    const handTryon = document.querySelector('.hand-tryon');
    if (!stage) return;

    function hexToLinearRgba(hex) {
      const v = parseInt(hex.slice(1), 16);
      const toLin = (c) => {
        const s = (c & 255) / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return [toLin(v >> 16), toLin(v >> 8), toLin(v), 1];
    }

    let liquidMat = null;
    let activeHex = '#B81939';

    function applyBottleColor(hex) {
      activeHex = hex;
      if (!polishViewer?.model?.materials) return;
      if (!liquidMat) {
        liquidMat = polishViewer.model.materials.find((m) => m.name === 'LiquidPolish')
          || polishViewer.model.materials[1]
          || null;
      }
      if (liquidMat) {
        liquidMat.pbrMetallicRoughness.setBaseColorFactor(hexToLinearRgba(hex));
      }
    }

    if (polishViewer) {
      polishViewer.addEventListener('load', () => {
        liquidMat = null;
        applyBottleColor(activeHex);
      });
    }

    const families = [
      { label: 'Молочні & Нюд', names: ['Перлинне молоко', 'Шовковий крем', 'Пудровий флер', 'Вершковий мус', 'Порцеляна', 'Айворі софт', 'Кашеміровий нюд', 'Балетний рожевий', 'Мигдальна вуаль', 'Кремовий шовк'], h: [24, 34], s: [24, 42], l: [82, 92] },
      { label: 'Пильно-рожеві', names: ['Дика троянда', 'Рожевий кварц', 'Чайна пелюстка', 'Пильна півонія', 'Фламінго софт', 'Рожева пудра', 'Морозний лічі', 'Суничний крем', 'Пастельний рубін', 'Вечірній рожевий'], h: [340, 358], s: [32, 54], l: [64, 78] },
      { label: 'Червоні & Винні', names: ['Королівський кармін', 'Вишневий вельвет', 'Класичний алий', 'Рубіновий блиск', 'Бордо нуар', 'Марсала', 'Гранат', 'Темна вишня', 'Мерло', 'Глибокий винний'], h: [344, 358], s: [58, 82], l: [26, 48] },
      { label: 'Карамель & Мокко', names: ['Тепле лате', 'Солона карамель', 'Кориця', 'Крем-брюле', 'Какао з молоком', 'Горіховий праліне', 'Трюфель', 'Кавовий мус', 'Еспресо', 'Темний шоколад'], h: [18, 30], s: [28, 48], l: [24, 62] },
      { label: 'Сливові & Графіт', names: ['Сливовий оксамит', 'Ожина', 'Штормовий тауп', 'Димчастий онікс', 'Матовий камінь', 'Графітовий шовк', 'Антрацит', 'Обсидіан', 'Нічний інжир', 'Чорний діамант'], h: [275, 315], s: [12, 34], l: [14, 44] }
    ];

    function hslToHex(h, s, l) {
      const sn = s / 100;
      const ln = l / 100;
      const a = sn * Math.min(ln, 1 - ln);
      const f = (n) => {
        const k = (n + h / 30) % 12;
        const c = ln - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
        return Math.round(255 * c).toString(16).padStart(2, '0');
      };
      return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
    }

    const shades = [];
    for (let i = 0; i < 100; i++) {
      const famIdx = Math.floor(i / 20);
      const pos = (i % 20) / 19;
      const fam = families[famIdx];
      const h = Math.round(fam.h[0] + (fam.h[1] - fam.h[0]) * pos) % 360;
      const s = Math.round(fam.s[0] + (fam.s[1] - fam.s[0]) * Math.sin(pos * Math.PI * 0.85));
      const l = Math.round(fam.l[1] - (fam.l[1] - fam.l[0]) * pos);
      const hex = hslToHex(h, s, l);
      const code = String(i + 1).padStart(3, '0');
      const baseName = fam.names[Math.floor((i % 20) / 2)];
      const suffix = i % 2 === 1 ? ' II' : '';
      shades.push({ code, name: `${baseName}${suffix}`, family: fam.label, hex });
    }

    const sticks = shades.map((shade, idx) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'swatch-stick';
      el.role = 'option';
      el.style.setProperty('--swatch', shade.hex);
      el.setAttribute('aria-label', `Відтінок № ${shade.code}: ${shade.name}`);
      el.addEventListener('click', () => selectShade(idx, true));
      el.addEventListener('focus', () => {
        targetIndex = idx;
        isHovering = true;
        selectShade(idx, false);
        startLoop();
      });
      return el;
    });
    stage.replaceChildren(...sticks);

    let selectedIdx = 46;
    const heights = new Float32Array(100);
    const velocities = new Float32Array(100);
    let isHovering = false;
    let pointerIndex = 46;
    let smoothCursor = 46;
    let targetIndex = 46;
    let prevCursor = 46;
    let rafId = 0;

    function selectShade(idx, markSelected) {
      const shade = shades[idx];
      if (!shade) return;
      if (markSelected) {
        sticks[selectedIdx]?.classList.remove('is-selected');
        selectedIdx = idx;
        sticks[selectedIdx]?.classList.add('is-selected');
      }
      if (chip) chip.style.background = shade.hex;
      if (shadeName) shadeName.textContent = `№ ${shade.code} · ${shade.name}`;
      if (shadeMeta) shadeMeta.textContent = `${shade.family} · ${shade.hex}`;
      if (polishGlow) polishGlow.style.setProperty('--polish-glow-color', `${shade.hex}88`);
      if (handTryon) handTryon.style.setProperty('--active-nail-color', shade.hex);
      applyBottleColor(shade.hex);
    }

    selectShade(selectedIdx, true);

    function step() {
      smoothCursor += (targetIndex - smoothCursor) * 0.28;
      const cursorSpeed = smoothCursor - prevCursor;
      prevCursor = smoothCursor;

      let totalMotion = Math.abs(targetIndex - smoothCursor);

      for (let i = 0; i < 100; i++) {
        let targetLift = 0;
        let tilt = 0;
        let scaleY = 1;
        let scaleX = 1;

        if (isHovering) {
          const d = i - smoothCursor;
          const absD = Math.abs(d);
          if (absD < 11) {
            const bell = Math.exp(-(d * d) / 16);
            const ripple = Math.cos(d * 0.65) * 0.16 * bell;
            targetLift = -58 * (bell + ripple);
            tilt = Math.max(-10, Math.min(10, d * 1.35 + cursorSpeed * 1.2)) * bell;
            scaleY = 1 + 0.26 * bell;
            scaleX = 1 + 0.48 * bell;
          }
        }

        // Spring damper physics for rapid, fluid stick shuffling
        const force = (targetLift - heights[i]) * 0.26;
        velocities[i] = (velocities[i] + force) * 0.68;
        heights[i] += velocities[i];

        const energy = Math.abs(heights[i]) + Math.abs(velocities[i]);
        totalMotion += energy;

        const stick = sticks[i];
        if (energy > 0.08 || isHovering) {
          const d = Math.abs(i - smoothCursor);
          const z = isHovering && d < 10 ? Math.round(30 - d * 2) : 1;
          stick.style.zIndex = String(z);
          stick.style.transform = `translate3d(0, ${heights[i].toFixed(2)}px, 0) rotate(${tilt.toFixed(2)}deg) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
        } else {
          stick.style.zIndex = '';
          stick.style.transform = '';
        }
      }

      if (isHovering || totalMotion > 0.25) {
        rafId = requestAnimationFrame(step);
      } else {
        rafId = 0;
      }
    }

    function startLoop() {
      if (!prefersReducedMotion && !rafId) {
        rafId = requestAnimationFrame(step);
      }
    }

    function updatePointer(clientX) {
      const rect = stage.getBoundingClientRect();
      const ratio = Math.min(0.999, Math.max(0, (clientX - rect.left) / rect.width));
      pointerIndex = Math.floor(ratio * 100);
      if (pointerIndex !== targetIndex) {
        targetIndex = pointerIndex;
        selectShade(pointerIndex, false);
      }
    }

    stage.addEventListener('pointerenter', (e) => {
      isHovering = true;
      updatePointer(e.clientX);
      smoothCursor = targetIndex;
      prevCursor = targetIndex;
      startLoop();
    });

    stage.addEventListener('pointermove', (e) => {
      isHovering = true;
      updatePointer(e.clientX);
      startLoop();
    });

    stage.addEventListener('pointerleave', () => {
      isHovering = false;
      selectShade(selectedIdx, false);
      startLoop();
    });
  }

  // Gallery Lightbox
  const lightbox = document.querySelector('.lightbox');
  const lightboxImage = lightbox?.querySelector('img');
  const lightboxCaption = lightbox?.querySelector('.lightbox-caption');
  const lightboxClose = lightbox?.querySelector('.lightbox-close');
  const portfolioItems = [...document.querySelectorAll('.portfolio-item')];
  let currentItemIndex = -1;
  let lastTrigger = null;

  function showLightboxAt(index) {
    if (!lightbox || !lightboxImage || !portfolioItems.length) return;
    currentItemIndex = (index + portfolioItems.length) % portfolioItems.length;
    const img = portfolioItems[currentItemIndex].querySelector('img');
    if (!img) return;
    lightboxImage.src = img.src;
    lightboxImage.alt = img.alt;
    if (lightboxCaption) {
      lightboxCaption.textContent = `${img.alt} (${currentItemIndex + 1} / ${portfolioItems.length})`;
    }
  }

  function openLightbox(index, trigger) {
    if (!lightbox) return;
    lastTrigger = trigger;
    showLightboxAt(index);
    lightbox.classList.add('is-open');
    lightbox.setAttribute('aria-hidden', 'false');
    lightboxClose?.focus();
  }

  function closeLightbox() {
    if (!lightbox || !lightboxImage || !lightbox.classList.contains('is-open')) return;
    lightbox.classList.remove('is-open');
    lightbox.setAttribute('aria-hidden', 'true');
    lightboxImage.src = '';
    lightboxImage.alt = '';
    lastTrigger?.focus();
    lastTrigger = null;
  }

  portfolioItems.forEach((item, index) => {
    item.addEventListener('click', () => openLightbox(index, item));
  });

  lightboxClose?.addEventListener('click', closeLightbox);
  lightbox?.querySelector('.lightbox-nav--prev')?.addEventListener('click', () => showLightboxAt(currentItemIndex - 1));
  lightbox?.querySelector('.lightbox-nav--next')?.addEventListener('click', () => showLightboxAt(currentItemIndex + 1));
  lightbox?.addEventListener('click', (event) => {
    if (event.target === lightbox) closeLightbox();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeLightbox();
      setMenuOpen(false);
    } else if (lightbox?.classList.contains('is-open')) {
      if (event.key === 'ArrowLeft') showLightboxAt(currentItemIndex - 1);
      if (event.key === 'ArrowRight') showLightboxAt(currentItemIndex + 1);
    }
  });

  window.addEventListener('scroll', updateOnScroll, { passive: true });
  updateOnScroll();
  initActiveNav();
  initReveal();
  initMotionFX();
  initCarousel();
  init3DModels();
  initColorPalette();
})();
