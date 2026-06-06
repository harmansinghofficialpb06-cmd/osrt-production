/**
 * Hero slider — letter run-in by word, truck in/out per slide, delayed button text.
 */
(function () {
  const SLIDE_COUNT = 3;
  const FADE_MS = 600;
  const SLIDE_INTERVAL_MS = 5500;
  const CHAR_STAGGER_MS = 28;
  const BTN_DELAY_MS = 2000;
  const TRUCK_SWAP_MS = 520;
  const TEXT_SELECTOR = '.hero-kicker, .hero-title, .hero-subtext';

  document.addEventListener('DOMContentLoaded', () => {
    const banner = document.querySelector('.hero-banner');
    const slidesRoot = document.querySelector('.hero-slides');
    const truck = document.querySelector('.hero-truck');
    const phone = document.querySelector('.hero-phone-demo');
    const TRACKING_SLIDE = 1;
    if (!banner || !slidesRoot || !truck) return;

    const slides = Array.from(slidesRoot.querySelectorAll('.hero-slide'));
    const dots = Array.from(document.querySelectorAll('.hero-dot'));
    if (slides.length !== SLIDE_COUNT) return;

    const splitWordsAndChars = (el, isButton) => {
      if (el.dataset.split === 'done') return [];
      const raw = el.innerHTML
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&')
        .split('\n')
        .map((line) => line.replace(/\s+/g, ' ').trim())
        .join('\n')
        .trim();
      el.setAttribute('aria-label', raw);
      el.textContent = '';
      el.dataset.split = 'done';

      const chars = [];
      const lines = raw.split('\n');
      lines.forEach((line, lineIdx) => {
        if (lineIdx > 0) {
          el.appendChild(document.createElement('br'));
        }
        const parts = line.trim().split(' ').filter(Boolean);
        parts.forEach((word, wi) => {
          if (wi > 0) {
            const gap = document.createElement('span');
            gap.className = 'hero-word-gap';
            gap.textContent = '\u00a0';
            el.appendChild(gap);
          }
          const wordEl = document.createElement('span');
          wordEl.className = 'hero-word';
          for (const ch of word) {
            const span = document.createElement('span');
            span.className = 'hero-char';
            if (isButton) span.classList.add('hero-char--btn');
            span.textContent = ch;
            wordEl.appendChild(span);
            chars.push(span);
          }
          el.appendChild(wordEl);
        });
      });
      return chars;
    };

    const indexSlideChars = (slide) => {
      let order = 0;
      let btnOrder = 0;
      const allChars = [];

      slide.querySelectorAll(TEXT_SELECTOR).forEach((el) => {
        const list = splitWordsAndChars(el, false);
        list.forEach((char) => {
          char.style.setProperty('--char-i', order);
          order += 1;
          allChars.push(char);
        });
      });

      slide.querySelectorAll('.hero-btn__label').forEach((el) => {
        const list = splitWordsAndChars(el, true);
        list.forEach((char) => {
          char.style.setProperty('--char-i', btnOrder);
          btnOrder += 1;
          allChars.push(char);
        });
      });

      const runMs = Math.max(1200, order * CHAR_STAGGER_MS + 600);
      const totalMs = runMs + BTN_DELAY_MS + btnOrder * CHAR_STAGGER_MS + 600;
      slide.style.setProperty('--char-run-ms', `${runMs}ms`);
      slide.style.setProperty('--slide-duration-ms', `${totalMs}ms`);
      return totalMs;
    };

    const durations = slides.map(indexSlideChars);

    let current = slides.findIndex((s) => s.classList.contains('is-active'));
    if (current < 0) current = 0;

    let advanceTimer = null;
    let transitioning = false;

    const clearAdvanceTimer = () => {
      if (advanceTimer) {
        clearTimeout(advanceTimer);
        advanceTimer = null;
      }
    };

    const resetTruckAnim = () => {
      truck.classList.remove('truck-enter', 'truck-exit');
      truck.style.animation = 'none';
      void truck.offsetWidth;
      truck.style.animation = '';
    };

    const animateTruck = (mode) => {
      resetTruckAnim();
      truck.classList.add(mode === 'in' ? 'truck-enter' : 'truck-exit');
    };

    const playLetterRun = (slide) => {
      slide.classList.remove('is-entering');
      slide.querySelectorAll('.hero-char').forEach((char) => {
        char.style.animation = 'none';
      });
      void slide.offsetWidth;
      slide.querySelectorAll('.hero-char').forEach((char) => {
        char.style.animation = '';
      });
      slide.classList.add('is-entering');
    };

    const updateDots = (index) => {
      dots.forEach((dot, i) => {
        const active = i === index;
        dot.classList.toggle('is-active', active);
        dot.setAttribute('aria-selected', active ? 'true' : 'false');
      });
    };

    let phoneTimer = null;

    const updatePhoneDemo = (slideIndex) => {
      if (!phone) return;
      if (phoneTimer) {
        clearTimeout(phoneTimer);
        phoneTimer = null;
      }
      const show = slideIndex === TRACKING_SLIDE;
      if (!show) {
        phone.classList.remove('is-visible', 'phone-enter');
        phone.hidden = true;
        return;
      }
      phone.hidden = false;
      phone.classList.remove('is-visible', 'phone-enter');
      phoneTimer = setTimeout(() => {
        if (current !== TRACKING_SLIDE) return;
        phone.classList.add('is-visible', 'phone-enter');
      }, 800);
    };

    const scheduleAdvance = () => {
      clearAdvanceTimer();
      const wait =
        parseInt(slides[current].style.getPropertyValue('--slide-duration-ms'), 10) ||
        durations[current] ||
        SLIDE_INTERVAL_MS;
      advanceTimer = setTimeout(() => {
        goToSlide((current + 1) % SLIDE_COUNT);
      }, Math.max(SLIDE_INTERVAL_MS, wait));
    };

    const activateSlide = (slide, withTruckIn) => {
      slide.classList.add('is-active');
      playLetterRun(slide);
      if (withTruckIn) {
        animateTruck('in');
      }
    };

    const goToSlide = (nextIndex) => {
      if (transitioning || nextIndex === current) return;
      transitioning = true;
      clearAdvanceTimer();

      const outgoing = slides[current];
      const incoming = slides[nextIndex];

      animateTruck('out');
      outgoing.classList.remove('is-entering');
      updatePhoneDemo(-1);

      setTimeout(() => {
        outgoing.classList.remove('is-active');
        current = nextIndex;
        activateSlide(incoming, true);
        updateDots(nextIndex);
        updatePhoneDemo(nextIndex);

        setTimeout(() => {
          transitioning = false;
          scheduleAdvance();
        }, FADE_MS);
      }, TRUCK_SWAP_MS);
    };

    dots.forEach((dot) => {
      dot.addEventListener('click', () => {
        const idx = Number(dot.dataset.slide);
        if (!Number.isNaN(idx)) goToSlide(idx);
      });
    });

    const first = slides[current];
    first.classList.add('is-active');
    playLetterRun(first);
    animateTruck('in');
    updateDots(current);
    updatePhoneDemo(current);
    scheduleAdvance();
  });
})();
