/**
 * mock-backend.js — contact + gallery wired to the API when the site is served by server.js.
 * Open pages via http://localhost:3000 (npm start), not file://.
 */

document.addEventListener('DOMContentLoaded', () => {
  // --- CONTACT FORM → POST /api/leads ---
  const contactForm = document.querySelector('.contact-form');
  if (contactForm) {
    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const formData = new FormData(contactForm);
      const payload = {
        name: formData.get('name'),
        company: formData.get('company') || '',
        email: formData.get('email'),
        phone: formData.get('phone'),
        message: formData.get('message'),
      };

      if (!payload.name || !payload.email || !payload.phone || !payload.message) {
        alert('Please fill out all required fields.');
        return;
      }

      try {
        const res = await fetch('/api/leads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          alert(data.error || 'Could not send message. Is the server running (npm start)?');
          return;
        }

        contactForm.innerHTML = `
        <div style="background: #d4edda; color: #155724; padding: 20px; border-radius: 6px; text-align: center;">
          <h3><i class="fa fa-check-circle"></i> Success!</h3>
          <p>Your message has been received. We will contact you shortly.</p>
          <button onclick="location.reload()" class="btn-submit" style="margin-top: 15px;">Send Another</button>
        </div>
      `;
      } catch (_err) {
        alert('Network error. Start the site with npm start and use http://localhost:3000/contact.html');
      }
    });
  }

  // --- GALLERY PAGE → GET /api/gallery ---
  const galleryGrid = document.querySelector('section.gallery-section .gallery-grid');
  if (galleryGrid) {
    fetch('/api/gallery')
      .then((res) => {
        if (!res.ok) throw new Error('bad status');
        return res.json();
      })
      .then((items) => {
        galleryGrid.innerHTML = '';
        if (!Array.isArray(items) || items.length === 0) {
          const p = document.createElement('p');
          p.style.cssText = 'grid-column:1/-1;text-align:center;color:#666;padding:2rem';
          p.textContent = 'No gallery images yet.';
          galleryGrid.appendChild(p);
          return;
        }
        items.forEach((item) => {
          if (!item || !item.src) return;
          const div = document.createElement('div');
          div.className = 'gallery-item';
          const img = document.createElement('img');
          img.src = item.src;
          img.alt = item.alt || 'Gallery image';
          img.loading = 'lazy';
          div.appendChild(img);
          galleryGrid.appendChild(div);
        });
      })
      .catch(() => {
        galleryGrid.innerHTML =
          '<p style="grid-column:1/-1;text-align:center;color:#666;padding:2rem">Gallery could not load. Run <strong>npm start</strong> and open this site at <strong>http://localhost:3000/gallery.html</strong> (not as a local file).</p>';
      });
  }

  // --- HOME PAGE AWARDS → GET /api/awards ---
  const awardsGrid = document.getElementById('awardsGrid');
  if (awardsGrid) {
    const fallbackAwards = [
      {
        title: 'Safety Excellence',
        year: '2025',
        description: 'Recognized for strict safety standards and incident-free transport operations.',
        imageSrc: '/truck-hero.png',
      },
      {
        title: 'On-Time Delivery',
        year: '2024',
        description: 'Awarded for consistent on-time shipments across nationwide logistics routes.',
        imageSrc: '/ship.jpg',
      },
      {
        title: 'ODC Logistics Leader',
        year: '2023',
        description: 'Honored for excellence in managing over-dimensional cargo with precision.',
        imageSrc: '/s-truck-1.png',
      },
    ];

    function renderAwardsSlider(list) {
      awardsGrid.innerHTML = '';
      if (!Array.isArray(list) || !list.length) return;

      const track = document.createElement('div');
      track.className = 'awards-track';
      let current = 0;
      let dots = [];
      let autoTimer = null;

      const goTo = (index) => {
        current = (index + list.length) % list.length;
        track.style.transform = `translateX(-${current * 100}%)`;
        dots.forEach((dot, i) => {
          dot.classList.toggle('active', i === current);
          dot.setAttribute('aria-current', i === current ? 'true' : 'false');
        });
      };

      const goNext = () => goTo(current + 1);

      list.forEach((item) => {
        if (!item) return;
        const card = document.createElement('div');
        card.className = 'award-card';

        const media = document.createElement('div');
        media.className = 'award-img';
        const img = document.createElement('img');
        img.src = item.imageSrc || '';
        img.alt = item.title || 'Award';
        img.loading = 'lazy';
        media.appendChild(img);
        media.title = 'Click to view next award';
        media.addEventListener('click', goNext);

        const meta = document.createElement('div');
        meta.className = 'award-meta';
        const title = document.createElement('h3');
        title.className = 'award-title';
        title.textContent = item.title || 'Award';
        const year = document.createElement('p');
        year.className = 'award-year';
        year.textContent = item.year || '';
        const desc = document.createElement('p');
        desc.className = 'award-description';
        desc.textContent = item.description || 'Trusted logistics and transport performance award.';

        meta.appendChild(title);
        meta.appendChild(year);
        meta.appendChild(desc);
        card.appendChild(media);
        card.appendChild(meta);
        track.appendChild(card);
      });

      awardsGrid.appendChild(track);

      const dotsWrap = document.createElement('div');
      dotsWrap.className = 'awards-dots';
      dots = list.map((_, i) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'awards-dot';
        dot.setAttribute('aria-label', `Go to award ${i + 1}`);
        dot.addEventListener('click', () => {
          goTo(i);
          if (autoTimer) {
            clearInterval(autoTimer);
            autoTimer = setInterval(goNext, 3500);
          }
        });
        dotsWrap.appendChild(dot);
        return dot;
      });
      awardsGrid.appendChild(dotsWrap);
      goTo(0);

      if (list.length <= 1) return;
      autoTimer = setInterval(() => {
        goNext();
      }, 3500);
    }

    fetch('/api/awards')
      .then((res) => {
        if (!res.ok) throw new Error('bad status');
        return res.json();
      })
      .then((items) => {
        const list = Array.isArray(items) && items.length ? items : fallbackAwards;
        renderAwardsSlider(list);
      })
      .catch(() => {
        renderAwardsSlider(fallbackAwards);
      });
  }

  // --- CLIENT LOGOS (index.html + clients.html) → GET /api/clients ---
  const clientsGrids = Array.from(document.querySelectorAll('.clients-section .clients-grid'));
  if (clientsGrids.length) {
    fetch('/api/clients')
      .then((res) => {
        if (!res.ok) throw new Error('bad status');
        return res.json();
      })
      .then((items) => {
        clientsGrids.forEach((grid) => {
          grid.innerHTML = '';
          if (!Array.isArray(items) || !items.length) {
            const p = document.createElement('p');
            p.style.cssText = 'grid-column:1/-1;text-align:center;color:#666;padding:2rem';
            p.textContent = 'No clients added yet.';
            grid.appendChild(p);
            return;
          }
          items.forEach((c) => {
            if (!c || !c.logoPath) return;

            const card = document.createElement('article');
            card.className = 'client-card';

            const media = document.createElement('div');
            media.className = 'client-logo-media';

            const img = document.createElement('img');
            img.src = c.logoPath;
            img.alt = c.name || 'Client logo';
            img.loading = 'lazy';
            media.appendChild(img);

            const nameEl = document.createElement('p');
            nameEl.className = 'client-card-name';
            nameEl.textContent = c.name || 'Client';

            card.appendChild(media);
            card.appendChild(nameEl);

            if (c.website) {
              const a = document.createElement('a');
              a.href = c.website;
              a.target = '_blank';
              a.rel = 'noopener noreferrer';
              a.className = 'client-card-link';
              a.appendChild(card);
              grid.appendChild(a);
            } else {
              grid.appendChild(card);
            }
          });
        });
      })
      .catch(() => {
        clientsGrids.forEach((grid) => {
          grid.innerHTML =
            '<p style="grid-column:1/-1;text-align:center;color:#666;padding:2rem">Clients could not load. Run <strong>npm start</strong> and open this site at <strong>http://localhost:3000</strong>.</p>';
        });
      });
  }
});
