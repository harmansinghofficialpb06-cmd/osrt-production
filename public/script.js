document.addEventListener('DOMContentLoaded', () => {
  const header = document.getElementById('header');
  const menuToggle = document.getElementById('menuToggle');
  const siteMenu = document.getElementById('siteMenu');
  const navLinks = document.querySelectorAll('.nav-link');
  
  // Sticky Navbar on Scroll
  window.addEventListener('scroll', () => {
    if (window.scrollY > 50) {
      header.classList.add('scrolled');
    } else {
      header.classList.remove('scrolled');
    }
  });

  // Mobile Menu Toggle
  if (menuToggle && siteMenu) {
    menuToggle.addEventListener('click', () => {
      siteMenu.classList.toggle('active');
      const isExpanded = siteMenu.classList.contains('active');
      menuToggle.setAttribute('aria-expanded', isExpanded);
      menuToggle.innerHTML = isExpanded 
        ? '<i class="fa fa-times"></i>' 
        : '<i class="fa fa-bars"></i>';
    });
  }

  // Active Link Highlight based on current URL
  const currentPath = window.location.pathname.split('/').pop() || 'index.html';
  navLinks.forEach(link => {
    link.classList.remove('active');
    const linkPath = link.getAttribute('href');
    if (linkPath === currentPath) {
      link.classList.add('active');
    }
  });

  // Services drawer (nav dropdown)
  const servicePages = new Set(['services.html', 'transport.html', 'crane.html', 'shipping.html']);
  const serviceDropdown = document.querySelector('.nav-dropdown');
  const serviceToggle = document.querySelector('.nav-dropdown-toggle');
  if (serviceDropdown && serviceToggle) {
    const setOpen = (open) => {
      serviceDropdown.classList.toggle('open', !!open);
      serviceToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    };

    serviceToggle.addEventListener('click', (e) => {
      e.preventDefault();
      setOpen(!serviceDropdown.classList.contains('open'));
    });

    // Close on outside click
    document.addEventListener('click', (e) => {
      if (!serviceDropdown.classList.contains('open')) return;
      if (serviceDropdown.contains(e.target)) return;
      setOpen(false);
    });

    // Close on Escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') setOpen(false);
    });

    // Mark Services as active for any service page
    if (servicePages.has(currentPath)) {
      serviceToggle.classList.add('active');
    }
  }

  // Logo Flipper Logic
  const logos = document.querySelectorAll('.logo-flipper img');
  if (logos.length > 0) {
    let currLogo = 0;
    setInterval(() => {
      logos[currLogo].classList.remove('active');
      logos[currLogo].classList.add('exit');
      let nextLogo = (currLogo + 1) % logos.length;
      logos[nextLogo].classList.remove('exit');
      logos[nextLogo].classList.add('active');
      
      setTimeout(() => {
        logos[currLogo].classList.remove('exit');
        currLogo = nextLogo;
      }, 600); // Wait for transition
    }, 3000); // 3 seconds
  }

  // Scroll Reveal Observer for Home Page
  const reveals = document.querySelectorAll('.scroll-reveal');
  if (reveals.length > 0) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.01, rootMargin: '0px' }
    );
    reveals.forEach((el) => observer.observe(el));
  }

  // Easter Egg: Type "admin123" to go to admin
  let keySequence = '';
  const adminCode = 'admin123';
  window.addEventListener('keydown', (e) => {
    keySequence += e.key;
    if (keySequence.length > adminCode.length) {
      keySequence = keySequence.substring(1);
    }
    if (keySequence === adminCode) {
      window.location.href = 'admin.html';
    }
  });

});