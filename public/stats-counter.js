/**
 * Stats section: viewport fade-up + counter animation (runs once).
 * Uses IntersectionObserver and requestAnimationFrame.
 */
(function () {
  const section = document.querySelector('.stats');
  if (!section) return;

  const cards = section.querySelectorAll('.stat-card[data-stat-value]');
  const DURATION_MS = 1750;
  let hasAnimated = false;

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function formatStat(value, suffix, format) {
    if (format === 'percent') {
      return String(value) + '%';
    }
    return String(value) + (suffix || '');
  }

  function animateCounter(element, target, suffix, format) {
    const startTime = performance.now();

    function tick(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / DURATION_MS, 1);
      const current = Math.round(easeOutCubic(progress) * target);
      element.textContent = formatStat(current, suffix, format);

      if (progress < 1) {
        requestAnimationFrame(tick);
      } else {
        element.textContent = formatStat(target, suffix, format);
      }
    }

    requestAnimationFrame(tick);
  }

  function runAnimations() {
    if (hasAnimated) return;
    hasAnimated = true;
    section.classList.add('stats--visible');

    cards.forEach((card) => {
      const target = parseInt(card.getAttribute('data-stat-value'), 10);
      const suffix = card.getAttribute('data-stat-suffix') || '';
      const format = card.getAttribute('data-stat-format') || '';
      const numberEl = card.querySelector('[data-stat-number]');
      if (!numberEl || Number.isNaN(target)) return;
      animateCounter(numberEl, target, suffix, format);
    });
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          runAnimations();
          observer.disconnect();
        }
      });
    },
    { threshold: 0.2, rootMargin: '0px 0px -40px 0px' }
  );

  observer.observe(section);
})();
