/* ========================================
   AURUM MOTORS — Application Logic (API-powered)
   ======================================== */

// ─── STATE ──────────────────────────────
let vehicles = [];
let testimonials = [];
let currentView = 'grid';
let currentTestimonial = 0;
let currentGalleryIndex = 0;
let activeVehicleGallery = null;
let testimonialInterval = null;
let galleryInterval = null;
let favorites = new Set();
let lastFocusedElement = null;

// ─── API HELPERS ────────────────────────
async function fetchAPI(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('API Error:', err);
    return null;
  }
}

async function postAPI(url, data) {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return await res.json();
  } catch (err) {
    console.error('API Error:', err);
    return { error: 'Network error' };
  }
}

// ─── INIT ───────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  // Load data from API
  await Promise.all([loadVehicles(), loadTestimonials()]);
  
  initScrollAnimations();
  initCursorGlow();
  initNavScroll();
  initBackToTop();
  initCounterAnimation();
  initTouchGestures();
  startTestimonialAutoplay();
});

async function loadVehicles() {
  const data = await fetchAPI('/api/vehicles');
  if (data && data.vehicles) {
    vehicles = data.vehicles;
    renderVehicles(vehicles);
    populateCompareSelects();
    populateContactVehicleSelect();
  }
}

async function loadTestimonials() {
  const data = await fetchAPI('/api/testimonials');
  if (data && data.testimonials) {
    testimonials = data.testimonials;
    renderTestimonials();
  }
}

// ─── NAVIGATION ─────────────────────────
function initNavScroll() {
  const nav = document.getElementById('mainNav');
  if (!nav) return;
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (!ticking) {
      requestAnimationFrame(() => {
        nav.classList.toggle('scrolled', window.scrollY > 60);
        ticking = false;
      });
      ticking = true;
    }
  }, { passive: true });
}

function toggleMobileNav() {
  const nav = document.getElementById('mobileNav');
  const hamburger = document.getElementById('navHamburger');
  const isOpen = nav.classList.toggle('open');
  hamburger.classList.toggle('active');
  hamburger.setAttribute('aria-expanded', isOpen);
  nav.setAttribute('aria-hidden', !isOpen);
  document.body.style.overflow = isOpen ? 'hidden' : '';
}

function closeMobileNav() {
  const nav = document.getElementById('mobileNav');
  const hamburger = document.getElementById('navHamburger');
  nav.classList.remove('open');
  hamburger.classList.remove('active');
  hamburger.setAttribute('aria-expanded', 'false');
  nav.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

function navigateTo(section) {
  closeMobileNav();
}

// ─── CURSOR GLOW ────────────────────────
function initCursorGlow() {
  const glow = document.getElementById('cursorGlow');
  if (!glow || window.innerWidth < 1024) return;
  let rafId = null;
  document.addEventListener('mousemove', (e) => {
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      glow.style.left = e.clientX + 'px';
      glow.style.top = e.clientY + 'px';
      rafId = null;
    });
  }, { passive: true });
}

// ─── BACK TO TOP ────────────────────────
function initBackToTop() {
  const btn = document.getElementById('backToTop');
  if (!btn) return;
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (!ticking) {
      requestAnimationFrame(() => {
        btn.classList.toggle('visible', window.scrollY > 600);
        ticking = false;
      });
      ticking = true;
    }
  }, { passive: true });
}

// ─── SCROLL REVEAL ──────────────────────
function initScrollAnimations() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.querySelectorAll('.reveal-up, .reveal-left, .reveal-right').forEach(el => {
      el.classList.add('revealed');
    });
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('revealed');
      }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });

  document.querySelectorAll('.reveal-up, .reveal-left, .reveal-right').forEach(el => {
    observer.observe(el);
  });
}

// ─── COUNTER ANIMATION ──────────────────
function initCounterAnimation() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.querySelectorAll('[data-count]').forEach(el => {
      el.textContent = el.dataset.count;
    });
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const counters = entry.target.querySelectorAll('[data-count]');
        counters.forEach(counter => animateCounter(counter));
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });

  const statsEl = document.querySelector('.hero__stats');
  if (statsEl) observer.observe(statsEl);
}

function animateCounter(el) {
  const target = parseInt(el.dataset.count);
  const duration = 2000;
  const start = performance.now();

  function update(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.floor(target * eased);
    if (progress < 1) requestAnimationFrame(update);
  }
  requestAnimationFrame(update);
}

// ─── VEHICLE RENDERING ──────────────────
function renderVehicles(list) {
  const grid = document.getElementById('vehicleGrid');
  const empty = document.getElementById('inventoryEmpty');
  const count = document.getElementById('resultsCount');

  if (!grid || !empty || !count) return;

  if (list.length === 0) {
    grid.style.display = 'none';
    empty.style.display = 'block';
    count.textContent = 'No vehicles found';
    return;
  }

  grid.style.display = '';
  empty.style.display = 'none';
  count.textContent = `Showing ${list.length} vehicle${list.length !== 1 ? 's' : ''}`;

  grid.innerHTML = list.map((v, i) => `
    <div class="vehicle-card" role="listitem" onclick="openVehicleDetail('${v.id}')" tabindex="0" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openVehicleDetail('${v.id}')}" style="animation-delay: ${i * 0.06}s">
      <div class="vehicle-card__image img-loading">
        <img src="${v.image}" alt="${v.brand} ${v.name}" loading="lazy" width="800" height="500" onload="this.parentElement.classList.remove('img-loading')">
        ${v.badge ? `<span class="vehicle-card__badge">${v.badge}</span>` : ''}
        ${v.status === 'reserved' ? '<span class="vehicle-card__badge" style="background:rgba(96,165,250,0.9)">Reserved</span>' : ''}
        ${v.status === 'sold' ? '<span class="vehicle-card__badge" style="background:rgba(248,113,113,0.9)">Sold</span>' : ''}
        <button class="vehicle-card__fav ${favorites.has(v.id) ? 'active' : ''}" onclick="event.stopPropagation(); toggleFavorite('${v.id}')" aria-label="${favorites.has(v.id) ? 'Remove ' + v.brand + ' ' + v.name + ' from favorites' : 'Add ' + v.brand + ' ' + v.name + ' to favorites'}">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="${favorites.has(v.id) ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/></svg>
        </button>
      </div>
      <div class="vehicle-card__body">
        <div class="vehicle-card__brand">${v.brand}</div>
        <h3 class="vehicle-card__name">${v.name}</h3>
        <div class="vehicle-card__specs">
          <span class="vehicle-card__spec">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/></svg>
            ${v.specs.hp} HP
          </span>
          <span class="vehicle-card__spec">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            ${v.specs.acceleration}
          </span>
          <span class="vehicle-card__spec">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
            ${v.fuel}
          </span>
        </div>
        <div class="vehicle-card__footer">
          <div class="vehicle-card__price">
            $${v.price.toLocaleString()}<span> MSRP</span>
          </div>
          <span class="vehicle-card__action">
            View Details
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
          </span>
        </div>
      </div>
    </div>
  `).join('');

  setTimeout(() => {
    grid.querySelectorAll('.vehicle-card').forEach(card => {
      card.style.opacity = '1';
      card.style.transform = 'translateY(0)';
    });
  }, 50);
}

// ─── FAVORITES ──────────────────────────
function toggleFavorite(id) {
  if (favorites.has(id)) {
    favorites.delete(id);
  } else {
    favorites.add(id);
  }
  renderVehicles(getFilteredVehicles());
}

// ─── FILTERING ──────────────────────────
function toggleFilters() {
  const panel = document.getElementById('filterPanel');
  const toggle = document.getElementById('filterToggle');
  const isOpen = panel.classList.toggle('open');
  if (toggle) toggle.setAttribute('aria-expanded', isOpen);
}

function filterVehicles() {
  const filtered = getFilteredVehicles();
  renderVehicles(filtered);
}

function getFilteredVehicles() {
  let result = [...vehicles];

  const search = document.getElementById('searchInput').value.toLowerCase();
  const brand = document.getElementById('filterBrand').value;
  const price = document.getElementById('filterPrice').value;
  const type = document.getElementById('filterType').value;
  const year = document.getElementById('filterYear').value;
  const fuel = document.getElementById('filterFuel').value;
  const sort = document.getElementById('sortSelect').value;

  if (search) {
    result = result.filter(v =>
      v.name.toLowerCase().includes(search) ||
      v.brand.toLowerCase().includes(search) ||
      v.type.toLowerCase().includes(search)
    );
  }

  if (brand) result = result.filter(v => v.brand === brand);
  if (type) result = result.filter(v => v.type === type);
  if (year) result = result.filter(v => v.year === parseInt(year));
  if (fuel) result = result.filter(v => v.fuel === fuel);

  if (price) {
    const [min, max] = price.split('-').map(Number);
    result = result.filter(v => v.price >= min && v.price <= max);
  }

  switch (sort) {
    case 'price-asc': result.sort((a, b) => a.price - b.price); break;
    case 'price-desc': result.sort((a, b) => b.price - a.price); break;
    case 'year-desc': result.sort((a, b) => b.year - a.year); break;
    case 'name': result.sort((a, b) => a.name.localeCompare(b.name)); break;
  }

  let activeFilters = 0;
  if (brand) activeFilters++;
  if (price) activeFilters++;
  if (type) activeFilters++;
  if (year) activeFilters++;
  if (fuel) activeFilters++;

  const countEl = document.getElementById('filterCount');
  if (countEl) {
    countEl.textContent = activeFilters;
    countEl.classList.toggle('visible', activeFilters > 0);
  }

  return result;
}

function resetFilters() {
  document.getElementById('searchInput').value = '';
  document.getElementById('filterBrand').value = '';
  document.getElementById('filterPrice').value = '';
  document.getElementById('filterType').value = '';
  document.getElementById('filterYear').value = '';
  document.getElementById('filterFuel').value = '';
  document.getElementById('sortSelect').value = 'featured';
  const countEl = document.getElementById('filterCount');
  if (countEl) {
    countEl.textContent = '0';
    countEl.classList.remove('visible');
  }
  renderVehicles(vehicles);
}

// ─── VIEW TOGGLE ────────────────────────
function setView(view) {
  currentView = view;
  const grid = document.getElementById('vehicleGrid');
  grid.classList.toggle('list-view', view === 'list');

  document.querySelectorAll('.filters__view-btn').forEach(btn => {
    const isActive = btn.dataset.view === view;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-checked', isActive);
  });
}

// ─── VEHICLE DETAIL MODAL ───────────────
function openVehicleDetail(id) {
  const v = vehicles.find(x => x.id === id);
  if (!v) return;

  lastFocusedElement = document.activeElement;
  activeVehicleGallery = v.gallery || [v.image];
  currentGalleryIndex = 0;

  const detail = document.getElementById('vehicleDetail');
  detail.innerHTML = `
    <div class="vehicle-detail__gallery" id="detailGallery">
      <img src="${v.gallery?.[0] || v.image}" alt="${v.brand} ${v.name}" id="detailGalleryImg" width="1200" height="675">
      <div class="vehicle-detail__gallery-arrows">
        <button class="vehicle-detail__gallery-arrow" onclick="event.stopPropagation(); prevGalleryImage()" aria-label="Previous image">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>
        </button>
        <button class="vehicle-detail__gallery-arrow" onclick="event.stopPropagation(); nextGalleryImage()" aria-label="Next image">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>
        </button>
      </div>
      <div class="vehicle-detail__gallery-nav" id="galleryDots" role="tablist" aria-label="Gallery images">
        ${(v.gallery || [v.image]).map((_, i) => `<div class="vehicle-detail__gallery-dot ${i === 0 ? 'active' : ''}" onclick="event.stopPropagation(); goToGalleryImage(${i})" role="tab" aria-selected="${i === 0}" tabindex="0" onkeydown="if(event.key==='Enter'){goToGalleryImage(${i})}" aria-label="Image ${i + 1} of ${v.gallery?.length || 1}"></div>`).join('')}
      </div>
    </div>

    <div class="vehicle-detail__header">
      <div>
        <div class="vehicle-detail__brand">${v.brand}</div>
        <h2 class="vehicle-detail__name">${v.name}</h2>
      </div>
      <div class="vehicle-detail__price-tag">
        <div class="vehicle-detail__price">$${v.price.toLocaleString()}</div>
        <div class="vehicle-detail__price-label">Starting MSRP</div>
      </div>
    </div>

    <div class="vehicle-detail__specs-grid">
      <div class="vehicle-detail__spec">
        <div class="vehicle-detail__spec-value">${v.specs.hp}</div>
        <div class="vehicle-detail__spec-label">Horsepower</div>
      </div>
      <div class="vehicle-detail__spec">
        <div class="vehicle-detail__spec-value">${v.specs.topSpeed}</div>
        <div class="vehicle-detail__spec-label">Top Speed</div>
      </div>
      <div class="vehicle-detail__spec">
        <div class="vehicle-detail__spec-value">${v.specs.acceleration}</div>
        <div class="vehicle-detail__spec-label">0-100 km/h</div>
      </div>
      <div class="vehicle-detail__spec">
        <div class="vehicle-detail__spec-value">${v.specs.engine}</div>
        <div class="vehicle-detail__spec-label">Engine</div>
      </div>
    </div>

    <div class="vehicle-detail__section">
      <h3>Key Features</h3>
      <div class="vehicle-detail__features">
        ${(v.features || []).map(f => `
          <div class="vehicle-detail__feature">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
            ${f}
          </div>
        `).join('')}
      </div>
    </div>

    <div class="vehicle-detail__section">
      <h3>Vehicle Details</h3>
      <div class="vehicle-detail__features">
        <div class="vehicle-detail__feature">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          Year: ${v.year}
        </div>
        <div class="vehicle-detail__feature">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
          Type: ${v.type}
        </div>
        <div class="vehicle-detail__feature">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
          Fuel: ${v.fuel}
        </div>
        <div class="vehicle-detail__feature">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M16 8l-8 8M8 8l8 8"/></svg>
          Status: ${v.status || 'Available'}
        </div>
      </div>
    </div>

    <div class="vehicle-detail__actions">
      <button class="btn btn--primary btn--lg" onclick="closeVehicleModal(); openModal('inquiryModal')">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
        Request a Test Drive
      </button>
      <a href="tel:+18005551234" class="btn btn--glass btn--lg">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z"/></svg>
        Call to Inquire
      </a>
    </div>
  `;

  openModal('vehicleModal');
  startGalleryAutoplay();
}

function closeVehicleModal() {
  closeModal('vehicleModal');
  if (galleryInterval) clearInterval(galleryInterval);
}

function nextGalleryImage() {
  if (!activeVehicleGallery) return;
  currentGalleryIndex = (currentGalleryIndex + 1) % activeVehicleGallery.length;
  updateGalleryImage();
}

function prevGalleryImage() {
  if (!activeVehicleGallery) return;
  currentGalleryIndex = (currentGalleryIndex - 1 + activeVehicleGallery.length) % activeVehicleGallery.length;
  updateGalleryImage();
}

function goToGalleryImage(idx) {
  currentGalleryIndex = idx;
  updateGalleryImage();
}

function updateGalleryImage() {
  const img = document.getElementById('detailGalleryImg');
  if (img) {
    img.style.opacity = '0';
    setTimeout(() => {
      img.src = activeVehicleGallery[currentGalleryIndex];
      img.style.opacity = '1';
    }, 200);
  }

  const dots = document.querySelectorAll('#galleryDots .vehicle-detail__gallery-dot');
  dots.forEach((d, i) => {
    d.classList.toggle('active', i === currentGalleryIndex);
    d.setAttribute('aria-selected', i === currentGalleryIndex);
  });
}

function startGalleryAutoplay() {
  if (galleryInterval) clearInterval(galleryInterval);
  galleryInterval = setInterval(nextGalleryImage, 4000);
}

// ─── COMPARISON ─────────────────────────
function populateCompareSelects() {
  const options = vehicles.map(v => `<option value="${v.id}">${v.brand} ${v.name}</option>`).join('');
  const selA = document.getElementById('compareA');
  const selB = document.getElementById('compareB');
  if (selA) selA.innerHTML = '<option value="">Select vehicle...</option>' + options;
  if (selB) selB.innerHTML = '<option value="">Select vehicle...</option>' + options;
}

function updateComparison() {
  const idA = document.getElementById('compareA').value;
  const idB = document.getElementById('compareB').value;
  const table = document.getElementById('compareTable');
  const placeholder = document.getElementById('comparePlaceholder');

  if (!idA || !idB) {
    table.style.display = 'none';
    placeholder.style.display = 'block';
    return;
  }

  if (idA === idB) {
    showToast('Please select two different vehicles');
    return;
  }

  const vA = vehicles.find(v => v.id === idA);
  const vB = vehicles.find(v => v.id === idB);

  if (!vA || !vB) return;

  document.getElementById('compareNameA').textContent = `${vA.brand} ${vA.name}`;
  document.getElementById('compareNameB').textContent = `${vB.brand} ${vB.name}`;

  const specs = [
    ['Price', `$${vA.price.toLocaleString()}`, `$${vB.price.toLocaleString()}`],
    ['Horsepower', `${vA.specs.hp} HP`, `${vB.specs.hp} HP`],
    ['Top Speed', vA.specs.topSpeed, vB.specs.topSpeed],
    ['0-100 km/h', vA.specs.acceleration, vB.specs.acceleration],
    ['Engine', vA.specs.engine, vB.specs.engine],
    ['Type', vA.type, vB.type],
    ['Year', vA.year, vB.year],
    ['Fuel', vA.fuel, vB.fuel],
  ];

  document.getElementById('compareBody').innerHTML = specs.map(([label, a, b]) =>
    `<tr><td>${label}</td><td>${a}</td><td>${b}</td></tr>`
  ).join('');

  table.style.display = 'block';
  placeholder.style.display = 'none';
}

// ─── TESTIMONIALS ───────────────────────
function renderTestimonials() {
  const track = document.getElementById('testimonialTrack');
  const dots = document.getElementById('testimonialDots');
  if (!track || !dots) return;

  track.innerHTML = testimonials.map(t => `
    <div class="testimonials__item" role="tabpanel" aria-roledescription="slide">
      <div class="testimonials__card">
        <div class="testimonials__stars" aria-label="${t.rating} out of 5 stars">
          ${Array(t.rating).fill('<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>').join('')}
        </div>
        <p class="testimonials__quote">"${t.quote}"</p>
        <div class="testimonials__author">
          <div class="testimonials__avatar" aria-hidden="true">${t.initials}</div>
          <div class="testimonials__author-info">
            <h4>${t.name}</h4>
            <p>${t.title}</p>
          </div>
        </div>
      </div>
    </div>
  `).join('');

  dots.innerHTML = testimonials.map((_, i) => `
    <div class="testimonials__dot ${i === 0 ? 'active' : ''}" onclick="goToTestimonial(${i})" role="tab" aria-selected="${i === 0}" tabindex="0" onkeydown="if(event.key==='Enter'){goToTestimonial(${i})}" aria-label="Go to testimonial ${i + 1}"></div>
  `).join('');

  updateTestimonialPosition();
}

function goToTestimonial(idx) {
  currentTestimonial = idx;
  updateTestimonialPosition();
  resetTestimonialAutoplay();
}

function nextTestimonial() {
  currentTestimonial = (currentTestimonial + 1) % testimonials.length;
  updateTestimonialPosition();
  resetTestimonialAutoplay();
}

function prevTestimonial() {
  currentTestimonial = (currentTestimonial - 1 + testimonials.length) % testimonials.length;
  updateTestimonialPosition();
  resetTestimonialAutoplay();
}

function updateTestimonialPosition() {
  const track = document.getElementById('testimonialTrack');
  if (track) track.style.transform = `translateX(-${currentTestimonial * 100}%)`;

  document.querySelectorAll('.testimonials__dot').forEach((d, i) => {
    d.classList.toggle('active', i === currentTestimonial);
    d.setAttribute('aria-selected', i === currentTestimonial);
  });
}

function startTestimonialAutoplay() {
  testimonialInterval = setInterval(nextTestimonial, 6000);
}

function resetTestimonialAutoplay() {
  if (testimonialInterval) clearInterval(testimonialInterval);
  startTestimonialAutoplay();
}

// ─── TOUCH GESTURES ─────────────────────
function initTouchGestures() {
  const slider = document.getElementById('testimonialSlider');
  if (!slider) return;

  let startX = 0;
  let isDragging = false;

  slider.addEventListener('touchstart', (e) => {
    startX = e.touches[0].clientX;
    isDragging = true;
    if (testimonialInterval) clearInterval(testimonialInterval);
  }, { passive: true });

  slider.addEventListener('touchend', (e) => {
    if (!isDragging) return;
    isDragging = false;
    const diff = startX - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 50) {
      if (diff > 0) nextTestimonial();
      else prevTestimonial();
    } else {
      resetTestimonialAutoplay();
    }
  }, { passive: true });
}

// ─── MODALS ─────────────────────────────
function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  lastFocusedElement = document.activeElement;
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';

  const focusable = modal.querySelector('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
  if (focusable) setTimeout(() => focusable.focus(), 100);
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';

  if (lastFocusedElement) {
    lastFocusedElement.focus();
    lastFocusedElement = null;
  }
}

// Close modal on Escape
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal.open').forEach(m => {
      m.classList.remove('open');
      m.setAttribute('aria-hidden', 'true');
    });
    document.body.style.overflow = '';
    if (lastFocusedElement) {
      lastFocusedElement.focus();
      lastFocusedElement = null;
    }
  }
});

// ─── CONTACT FORM ───────────────────────
function populateContactVehicleSelect() {
  const select = document.getElementById('contactVehicle');
  if (select) {
    select.innerHTML = '<option value="">Select a vehicle...</option>' +
      vehicles.map(v => `<option value="${v.id}">${v.brand} ${v.name}</option>`).join('');
  }
}

async function handleContactSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const firstName = form.querySelector('#contactFirstName');
  const lastName = form.querySelector('#contactLastName');
  const email = form.querySelector('#contactEmail');

  // Basic validation
  let valid = true;
  [firstName, lastName, email].forEach(field => {
    if (field && !field.value.trim()) {
      field.style.borderColor = '#e74c3c';
      valid = false;
    } else if (field) {
      field.style.borderColor = '';
    }
  });

  if (!valid) {
    showToast('Please fill in all required fields');
    return;
  }

  const data = {
    firstName: firstName.value.trim(),
    lastName: lastName.value.trim(),
    email: email.value.trim(),
    phone: form.querySelector('#contactPhone')?.value?.trim() || null,
    vehicle: form.querySelector('#contactVehicle')?.value || null,
    message: form.querySelector('#contactMessage')?.value?.trim() || null
  };

  const result = await postAPI('/api/contact', data);
  
  if (result.error) {
    showToast(result.error);
  } else {
    showToast(result.message || 'Inquiry sent successfully!');
    form.reset();
  }
}

async function handleInquirySubmit(e) {
  e.preventDefault();
  const form = e.target;
  const name = form.querySelector('#inquiryName');
  const email = form.querySelector('#inquiryEmail');
  const date = form.querySelector('#inquiryDate');

  let valid = true;
  [name, email, date].forEach(field => {
    if (field && !field.value.trim()) {
      field.style.borderColor = '#e74c3c';
      valid = false;
    } else if (field) {
      field.style.borderColor = '';
    }
  });

  if (!valid) {
    showToast('Please fill in all required fields');
    return;
  }

  const data = {
    name: name.value.trim(),
    email: email.value.trim(),
    date: date.value,
    notes: form.querySelector('#inquiryNotes')?.value?.trim() || null
  };

  const result = await postAPI('/api/inquiry', data);
  
  if (result.error) {
    showToast(result.error);
  } else {
    closeModal('inquiryModal');
    showToast(result.message || 'Appointment request received!');
    form.reset();
  }
}

// ─── TOAST ──────────────────────────────
function showToast(message) {
  const toast = document.getElementById('successToast');
  const msg = document.getElementById('toastMessage');
  if (!toast || !msg) return;
  msg.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 4000);
}

// ─── SMOOTH SCROLL FOR ANCHOR LINKS ─────
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
  anchor.addEventListener('click', function(e) {
    const target = document.querySelector(this.getAttribute('href'));
    if (target) {
      e.preventDefault();
      const offset = 80;
      const y = target.getBoundingClientRect().top + window.pageYOffset - offset;
      window.scrollTo({ top: y, behavior: 'smooth' });
    }
  });
});