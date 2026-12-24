/* =========================================================
   app.js - logika situs publik
   Routing, beranda, portofolio, booking, login/sign up, profil
   ========================================================= */
(function () {
  'use strict';

  const KR = window.KR;
  const {
    $, $$, escapeHTML, toISO, parseISO, todayDate, mondayIndex,
    formatLong, formatShort, serviceIcon, showToast,
    getServices, getUsers, getSession, setSession, clearSession,
    getAppointments,
    SLOTS, MONTHS, WEEK_SHORT, PROJECTS, CATEGORIES, CATEGORY_COLORS,
    PARTNERS, STATS, WA_NUMBER, STATUS
  } = KR;

  const PAGES = ['home', 'portfolio', 'appointment', 'login', 'signup', 'admin'];

  const state = {
    platform: 'All',
    category: 'All',
    pendingCategory: 'All',
    service: '',
    mode: 'Online',
    date: '',
    time: null,
    month: null,
    apptTab: 'upcoming',
    showAll: false,
    pendingService: null,
    selectedService: null,
    draft: null,
    redirectAfterLogin: null
  };

  /* ---------- ROUTING ---------- */
  function currentRoute() {
    const hash = location.hash.replace('#', '');
    return PAGES.includes(hash) ? hash : 'home';
  }

  function goTo(route) {
    if (location.hash === `#${route}`) {
      withTransition(render);
    } else {
      location.hash = route;
    }
  }

  // Transisi halus antar halaman (didukung Chrome/Edge modern; browser lain tetap berjalan normal)
  function withTransition(fn) {
    if (document.startViewTransition) {
      const t = document.startViewTransition(() => fn());
      t.ready.catch(() => {});
      t.finished.catch(() => {});
    } else {
      fn();
    }
  }

  function render() {
    const route = currentRoute();
    const session = getSession();
    const navbar = $('#navbar');
    const main = $('main');
    const footer = $('.site-footer');
    const adminRoot = $('#admin-root');

    // ----- Halaman admin: layout khusus -----
    if (route === 'admin') {
      if (!session || session.role !== 'admin') {
        showToast('Halaman ini khusus admin.', 'error');
        location.hash = session ? 'home' : 'login';
        return;
      }
      navbar.hidden = true;
      main.hidden = true;
      footer.hidden = true;
      adminRoot.hidden = false;
      document.title = 'Dashboard Admin | Krealogi';
      window.scrollTo(0, 0);
      KR.Admin.render();
      return;
    }

    // ----- Halaman publik -----
    navbar.hidden = false;
    main.hidden = false;
    footer.hidden = false;
    adminRoot.hidden = true;

    if (session && (route === 'login' || route === 'signup')) {
      location.hash = session.role === 'admin' ? 'admin' : 'home';
      return;
    }

    $$('.page').forEach((page) => {
      page.hidden = page.id !== `page-${route}`;
    });

    $$('[data-link]').forEach((a) => a.classList.toggle('active', a.dataset.link === route));

    closeMobileMenu();
    closeProfileMenu();
    closeCategoryPanel();

    if (route === 'appointment') {
      if (state.pendingService) {
        state.service = state.pendingService;
        state.pendingService = null;
      }
      renderBooking();
    }

    window.scrollTo(0, 0);

    const titles = {
      home: 'Krealogi Inovasi Digital',
      portfolio: 'Portofolio | Krealogi Inovasi Digital',
      appointment: 'Appointment | Krealogi Inovasi Digital',
      login: 'Login | Krealogi Inovasi Digital',
      signup: 'Sign Up | Krealogi Inovasi Digital'
    };
    document.title = titles[route];
  }

  /* ---------- BERANDA ---------- */
  // Kartu layanan: klik untuk membuka deskripsi di dalam kartu itu sendiri
  function renderServices() {
    const section = KR.getBuildSection();
    $('#buildTitle').textContent = section.title;
    $('#buildSub').textContent = section.subtitle;
    $('#serviceGrid').innerHTML = getServices().map((s) => {
      const selected = state.selectedService === s.id;
      return `
      <div class="service-card${selected ? ' selected' : ''}" data-service="${s.id}" role="button" tabindex="0" aria-expanded="${selected}">
        <div class="service-visual">
          ${KR.serviceImage(s) ? `<img class="service-photo" src="${KR.serviceImage(s)}" alt="${escapeHTML(s.title)}" />` : `<div class="service-icon" style="color:${s.accent}">${serviceIcon(s, 30)}</div>`}
        </div>
        <div class="service-body">
          <h3>${escapeHTML(s.title)}</h3>
          ${selected ? `
          <div class="service-desc">
            <p>${escapeHTML(s.longDesc)}</p>
            <span class="service-link" data-book="${s.id}">Booking layanan ini &rarr;</span>
          </div>` : ''}
        </div>
      </div>`;
    }).join('');
  }

  function renderStats() {
    $('#statsGrid').innerHTML = STATS.map((s, i) => `
      <div class="stat-card${i === STATS.length - 1 ? ' wide' : ''}">
        <span class="stat-value" data-target="${s.value}" data-decimals="${s.decimals || 0}" data-suffix="${s.suffix}">0${s.suffix}</span>
        <strong class="stat-label">${escapeHTML(s.label)}</strong>
        <small>${escapeHTML(s.note)}</small>
      </div>
    `).join('');
  }

  function animateCount(el) {
    const target = parseFloat(el.dataset.target);
    const decimals = parseInt(el.dataset.decimals || '0', 10);
    const suffix = el.dataset.suffix || '';
    const duration = 1400;
    const start = performance.now();

    function frame(now) {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = (target * eased).toFixed(decimals) + suffix;
      if (t < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function setupStatsObserver() {
    const values = $$('.stat-value');
    if (!('IntersectionObserver' in window)) {
      values.forEach(animateCount);
      return;
    }
    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          animateCount(entry.target);
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.5 });
    values.forEach((v) => observer.observe(v));
  }

  function renderPartners() {
    const rows = [];
    let i = 0;
    KR.PARTNER_ROWS.forEach((count) => {
      rows.push(PARTNERS.slice(i, i + count));
      i += count;
    });
    $('#partnerGrid').innerHTML = rows.map((row) => `
      <div class="partner-row">
        ${row.map((p) => `
          <div class="partner-logo" title="${escapeHTML(p.name)}">
            <img src="assets/logo/${escapeHTML(p.file)}" alt="${escapeHTML(p.name)}" loading="lazy"
                 onerror="this.parentElement.classList.add('no-logo'); this.remove();" />
          </div>`).join('')}
      </div>`).join('') + '<p class="partner-more">and any more...</p>';
  }

  /* ---------- PORTOFOLIO ---------- */
  // Gambar project: screenshot -> logo klien -> dihapus (placeholder huruf tampil)
  function projectImgTag(p, lazy) {
    const logo = p.logo ? `assets/logo/${p.logo}` : '';
    return `<img src="${escapeHTML(p.image)}" alt="${escapeHTML(p.name)}"${lazy ? ' loading="lazy"' : ''}
      data-logo="${escapeHTML(logo)}"
      onerror="if(this.dataset.logo&&!this.classList.contains('is-logo')){this.classList.add('is-logo');this.src=this.dataset.logo;}else{this.remove();}" />`;
  }

  function syncPlatformChips() {
    $$('#platformChips .chip').forEach((btn) => {
      const active = btn.dataset.platform === state.platform;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function updateCategoryLabel() {
    const label = state.category === 'All'
      ? 'Category'
      : CATEGORIES.find((c) => c.value === state.category).label;
    $('#categoryBtn').textContent = label;
  }

  function renderCategoryOptions() {
    $('#categoryOptions').innerHTML = CATEGORIES.map((c) => `
      <button type="button" class="popover-option${c.value === state.pendingCategory ? ' active' : ''}" data-cat="${c.value}">
        ${escapeHTML(c.label)}
      </button>
    `).join('');
  }

  function renderPortfolio() {
    if (state.platform === 'Event') {
      $('#projectCount').textContent = `Menampilkan ${KR.EVENTS.length} event`;
      $('#projectGrid').innerHTML = `
        <div class="event-grid">
          ${KR.EVENTS.map((ev, i) => `
            <figure class="event-card" style="animation-delay:${(i * 0.06).toFixed(2)}s">
              <img src="${escapeHTML(ev.image)}" alt="${escapeHTML(ev.alt)}" loading="lazy" onerror="this.remove()" />
            </figure>`).join('')}
        </div>`;
      return;
    }

    const list = PROJECTS.filter((p) => {
      const platformOk = state.platform === 'All'
        || (state.platform === 'Event' ? !!p.event : p.platforms.includes(state.platform));
      const categoryOk = state.category === 'All' || p.category === state.category;
      return platformOk && categoryOk;
    });

    $('#projectCount').textContent = `Menampilkan ${list.length} project`;

    if (!list.length) {
      $('#projectGrid').innerHTML = `
        <div class="empty">
          <p>Tidak ada project yang cocok dengan filter ini.</p>
          <button type="button" class="btn btn-outline" data-reset>Reset filter</button>
        </div>`;
      return;
    }

    $('#projectGrid').innerHTML = list.map((p, i) => `
      <article class="project-card" style="animation-delay:${(i * 0.06).toFixed(2)}s">
        <div class="project-media">
          <img src="${escapeHTML(p.image)}" alt="${escapeHTML(p.name)}" loading="lazy" onerror="this.remove()" />
        </div>
        <div class="project-body">
          <div class="client">
            ${p.logo
              ? `<img class="client-logo-img" src="assets/logo/${escapeHTML(p.logo)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'" />`
              : `<span class="client-logo">${escapeHTML(p.name.charAt(0))}</span>`}
            <div>
              <small>${escapeHTML(p.label)}</small>
              <h3>${escapeHTML(p.name)}</h3>
            </div>
          </div>
          <div class="platforms">
            ${p.platforms.map((pl) => `<span class="pill-sm">${pl}</span>`).join('')}
          </div>
        </div>
      </article>
    `).join('');
  }

  function openCategoryPanel() {
    state.pendingCategory = state.category;
    renderCategoryOptions();
    $('#categoryPanel').hidden = false;
    $('#categoryBtn').setAttribute('aria-expanded', 'true');
  }

  function closeCategoryPanel() {
    const panel = $('#categoryPanel');
    if (!panel) return;
    panel.hidden = true;
    $('#categoryBtn').setAttribute('aria-expanded', 'false');
  }

  /* ---------- MODAL (umum) ---------- */
  function openModal(modal) {
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeModal(modal) {
    modal.hidden = true;
    const anyOpen = $$('.modal').some((m) => !m.hidden);
    if (!anyOpen) document.body.style.overflow = '';
  }

  function closeAllModals() {
    $$('.modal').forEach((m) => {
      if (!m.hidden && m.id !== 'admModal') closeModal(m);
    });
  }

  /* ---------- APPOINTMENT / BOOKING ---------- */
  const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const EN_MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const EN_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const EN_WEEK = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

  // Wed, 28 October 2026
  const enLong = (iso) => {
    const d = parseISO(iso);
    return `${EN_DAYS[d.getDay()]}, ${d.getDate()} ${EN_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  };
  // Wed, 28 Oct
  const enShort = (iso) => {
    const d = parseISO(iso);
    return `${EN_DAYS[d.getDay()]}, ${d.getDate()} ${EN_MONTHS_SHORT[d.getMonth()]}`;
  };
  // Wed, Oct 28, 2026 • 10:00 WIB
  const enCard = (iso, time) => {
    const d = parseISO(iso);
    return `${EN_DAYS[d.getDay()]}, ${EN_MONTHS_SHORT[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()} • ${time} WIB`;
  };

  function isSlotPast(iso, time) {
    const [h, m] = time.split(':').map(Number);
    const d = parseISO(iso);
    d.setHours(h, m, 0, 0);
    return d < new Date();
  }

  // Booking yang sudah ada + ketersediaan contoh yang konsisten per tanggal
  function isSlotTaken(iso, time) {
    return getAppointments().some((a) => a.date === iso && a.time === time && a.status !== 'cancelled');
  }

  function renderServiceSelect() {
    const select = $('#serviceSelect');
    const services = getServices();
    const html = services.map((s) => `<option value="${s.id}">${escapeHTML(s.title)}</option>`).join('');
    if (select.dataset.count !== String(services.length)) {
      select.innerHTML = html;
      select.dataset.count = String(services.length);
    }
    select.value = state.service;
  }

  // Muat jam yang ditutup admin untuk bulan yang sedang dilihat
  function refreshSlots() {
    const y = state.month.getFullYear();
    const m = state.month.getMonth();
    const from = toISO(new Date(y, m, 1));
    const to = toISO(new Date(y, m + 1, 0));
    KR.loadAvailability(from, to).then(() => renderSlots()).catch(() => {});
  }

  function renderCalendar() {
    const month = state.month;
    const year = month.getFullYear();
    const m = month.getMonth();
    const today = todayDate();

    $('#calTitle').textContent = `${EN_MONTHS[m]} ${year}`;
    $('#calPrev').disabled = year === today.getFullYear() && m <= today.getMonth();

    const offset = mondayIndex(new Date(year, m, 1));
    const daysInMonth = new Date(year, m + 1, 0).getDate();

    let html = EN_WEEK.map((d) => `<span class="cal-head">${d}</span>`).join('');
    for (let i = 0; i < offset; i++) html += '<span></span>';

    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(year, m, d);
      const iso = toISO(date);
      const isPast = date < today;
      const classes = ['cal-day'];
      if (iso === toISO(today)) classes.push('today');
      if (iso === state.date) classes.push('selected');

      html += `<button type="button" class="${classes.join(' ')}" data-date="${iso}" ${isPast ? 'disabled' : ''} aria-pressed="${iso === state.date}" aria-label="${d} ${EN_MONTHS[m]} ${year}">${d}</button>`;
    }

    $('#calGrid').innerHTML = html;
  }

  function renderSlots() {
    $('#slotDate').textContent = `${enLong(state.date)} / WIB (GMT+7)`;

    $('#slotGrid').innerHTML = SLOTS.map((t) => {
      const disabled = isSlotPast(state.date, t) || isSlotTaken(state.date, t) || KR.isBlocked(state.date, t);
      const selected = state.time === t;
      return `<button type="button" class="slot${selected ? ' selected' : ''}" data-time="${t}" ${disabled ? 'disabled' : ''} aria-pressed="${selected}">${t}</button>`;
    }).join('');
  }

  function renderModeToggle() {
    $$('#modeToggle button').forEach((btn) => {
      const active = btn.dataset.mode === state.mode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function renderSummary() {
    const modeText = state.mode === 'Online' ? 'Online (Google Meet)' : 'On-site (Kantor klien)';
    $('#summaryDetail').textContent =
      `${enShort(state.date)} / ${state.time ? `${state.time} WIB` : 'Choose time'} / ${modeText}`;
  }

  function isUpcomingForUser(a) {
    return a.status !== 'cancelled' && a.status !== 'done' && parseISO(a.date) >= todayDate();
  }

  function renderAppointments() {
    const session = getSession();
    const list = $('#apptList');

    $$('#apptTabs button').forEach((btn) => {
      const active = btn.dataset.tab === state.apptTab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    $('#viewAllBtn').textContent = state.showAll ? 'Tampilkan per tab' : 'View all appointments';

    if (!session) {
      $('#viewAllBtn').hidden = true;
      list.innerHTML = `
        <div class="empty-state">
          <p>Login terlebih dahulu untuk melihat dan mengelola janji temu Anda.</p>
          <a href="#login" class="btn btn-primary btn-sm">Login</a>
        </div>`;
      return;
    }

    $('#viewAllBtn').hidden = false;

    const mine = getAppointments().filter((a) => a.userId === session.username);

    let items;
    if (state.showAll) {
      items = mine.slice();
    } else {
      items = mine.filter((a) => (state.apptTab === 'upcoming' ? isUpcomingForUser(a) : !isUpcomingForUser(a)));
    }

    items.sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
    if (state.apptTab === 'past' && !state.showAll) items.reverse();

    if (!items.length) {
      const label = state.apptTab === 'upcoming' ? 'upcoming' : 'past';
      list.innerHTML = `<div class="empty-state"><p>No ${state.showAll ? '' : label + ' '}appointments yet.</p></div>`;
      return;
    }

    const services = getServices();
    list.innerHTML = items.map((a) => {
      const service = services.find((s) => s.id === a.service) || services[0];
      const status = STATUS[a.status] || STATUS.pending;
      const canCancel = (a.status === 'pending' || a.status === 'waiting_payment' || a.status === 'paid' || a.status === 'consult' || a.status === 'process') && isUpcomingForUser(a);
      const note = a.notes || service.longDesc || '';
      const mail = a.email || session.email;
      const subject = encodeURIComponent(`Konsultasi ${service.title} - ${enShort(a.date)}`);

      return `
        <div class="appt-card">
          <div class="appt-top">
            <div class="appt-title-row">
              <span class="appt-icon" style="background:${service.color};color:${service.accent}">${serviceIcon(service, 16)}</span>
              <h4>${escapeHTML(service.title)}</h4>
            </div>
            <span class="badge ${status.cls}">${status.label}</span>
          </div>
          <p class="appt-desc-box">${escapeHTML(note)}</p>
          ${deadlineHtml(a)}
          <div class="appt-foot">
            <span>${enCard(a.date, a.time)}</span>
            <span class="appt-links">
              ${canCancel ? `<button type="button" class="link-btn" data-cancel="${escapeHTML(a.id)}">Cancel</button>` : ''}
            </span>
          </div>
        </div>`;
    }).join('');
  }

  /* ---------- DEADLINE & DETAIL SEMUA BOOKING ---------- */
  // Deadline milik tahap yang sedang berjalan (entri terakhir yang punya dueAt dan tahapnya sama)
  function dueOf(a) {
    return a.due || null;
  }

  function dueText(iso) {
    const days = Math.round((parseISO(iso) - todayDate()) / 86400000);
    const when = formatLong(iso);
    if (days < 0) return { text: `Batas: ${when} (sudah lewat)`, late: true };
    if (days === 0) return { text: `Batas: ${when} (hari ini)`, late: false };
    return { text: `Batas: ${when} (sisa ${days} hari)`, late: false };
  }

  function deadlineHtml(a) {
    const iso = dueOf(a);
    if (!iso) return '';
    const t = dueText(iso);
    if (t.late) {
      const detail = t.text.replace('Batas: ', '');
      return `<div class="due-warning"><strong>⚠ Deadline sudah lewat</strong><span>${escapeHTML(detail)}. Segera hubungi admin.</span></div>`;
    }
    return `<p class="appt-due">${escapeHTML(t.text)}</p>`;
  }

  function renderAllAppointments() {
    const session = getSession();
    const services = getServices();
    const list = $('#allApptList');
    const mine = getAppointments()
      .filter((a) => session && a.userId === session.username)
      .sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));

    if (!mine.length) {
      list.innerHTML = '<div class="empty-state"><p>Belum ada janji temu.</p></div>';
    } else {
      list.innerHTML = mine.map((a) => {
        const svc = services.find((x) => x.id === a.service) || services[0];
        const status = STATUS[a.status] || STATUS.pending;
        const due = dueOf(a);
        const dt = due ? dueText(due) : null;
        const steps = (a.history || []).map((h) => {
          const st = STATUS[h.stage];
          const day = h.at ? h.at.slice(0, 10) : '';
          const time = h.at ? h.at.slice(11, 16) : '';
          return `
            <li class="detail-step">
              <div class="detail-step-top">
                <strong>${escapeHTML(st ? st.label : h.stage)}</strong>
                ${h.kind ? `<span class="adm-kind">${escapeHTML(h.kind)}</span>` : ''}
                <small>${day ? formatLong(day) : ''} ${time} WIB</small>
              </div>
              ${h.note ? `<p>${escapeHTML(h.note)}</p>` : ''}
              ${h.dueAt ? `<p class="detail-due">Batas: ${formatLong(h.dueAt)}</p>` : ''}
            </li>`;
        }).join('');

        return `
          <article class="all-appt-item">
            <div class="all-appt-head">
              <div class="all-appt-title-row">
                <span class="appt-icon" style="background:${svc.color};color:${svc.accent}">${serviceIcon(svc, 22)}</span>
                <h3>${escapeHTML(svc.title)}</h3>
              </div>
              <span class="badge ${status.cls}">${status.label}</span>
            </div>
            <div class="all-appt-grid">
              <div><small>Jadwal</small><strong>${formatLong(a.date)}</strong><span>${a.time} WIB</span></div>
              <div><small>Metode</small><strong>${escapeHTML(a.mode || 'Online')}</strong><span>Google Meet</span></div>
              <div><small>Batas tahap ini</small><strong class="${dt && dt.late ? 'late' : ''}">${dt ? escapeHTML(dt.text.replace('Batas: ', '')) : 'Belum ditentukan'}</strong><span>&nbsp;</span></div>
            </div>
            <div class="all-appt-block">
              <h4>Kebutuhan & pertanyaan Anda</h4>
              <p class="all-appt-note">${a.notes ? escapeHTML(a.notes).replace(/\n/g, '<br>') : 'Tidak ada catatan.'}</p>
            </div>
            <div class="all-appt-block">
              <h4>Riwayat progres</h4>
              ${steps ? `<ol class="detail-steps">${steps}</ol>` : '<p class="all-appt-note">Belum ada progres.</p>'}
            </div>
          </article>`;
      }).join('');
    }
    openModal($('#allApptModal'));
  }

  function renderBooking() {
    renderServiceSelect();
    renderCalendar();
    renderModeToggle();
    renderSlots();
    renderSummary();
    renderAppointments();
    refreshSlots();
  }

  function setBookingError(message) {
    $('#bookingError').textContent = message || '';
  }

  /* ---------- AUTH ---------- */
  function setFormError(id, message) {
    const el = $('#' + id);
    el.textContent = message || '';
    el.hidden = !message;
  }

  function updateAuthUI() {
    const session = getSession();
    $('#loginBtn').hidden = !!session;
    $('#profileWrap').hidden = !session;
    $('#adminLink').hidden = !(session && session.role === 'admin');

    if (session) {
      $('#avatarBtn').textContent = (session.username || 'U').charAt(0).toUpperCase();
      $('#profileName').textContent = session.username;
      $('#profileRole').textContent = session.role === 'admin' ? 'Admin' : 'Client';
    }
  }

  /* ---------- PENGINGAT JADWAL (sekali per sesi login) ---------- */
  function maybeShowReminder() {
    const session = getSession();
    if (!session || session.role === 'admin') return;
    if (sessionStorage.getItem('kr_reminder_shown')) return;

    // Semua booking yang masih aktif (apa pun tahapnya), diurutkan dari yang paling dekat
    const today = todayDate();
    const services = getServices();
    const items = getAppointments()
      .filter((a) => a.userId === session.username && a.status !== 'cancelled' && a.status !== 'done')
      .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
    if (!items.length) return;

    sessionStorage.setItem('kr_reminder_shown', '1');
    $('#reminderList').innerHTML = items.map((a) => {
      const svc = services.find((x) => x.id === a.service);
      const status = STATUS[a.status] || STATUS.pending;
      const d = parseISO(a.date);
      const due = dueOf(a);

      // Status warna mengikuti deadline:
      // active = deadline masih berjalan (biru), late = deadline lewat (merah), none = belum ada deadline (kuning)
      let state = 'none';
      if (due) state = parseISO(due) < today ? 'late' : 'active';

      let note = '';
      if (state === 'none') {
        note = d < today
          ? '<small class="reminder-none">Belum ada deadline dan jadwal sudah lewat. Silakan hubungi admin.</small>'
          : '<small class="reminder-none">Belum ada deadline dari admin.</small>';
      }

      return `
        <li class="reminder-item ${state}">
          <div class="reminder-date">
            <strong>${d.getDate()}</strong>
            <small>${MONTHS[d.getMonth()].slice(0, 3)}</small>
          </div>
          <div class="reminder-info">
            <h4>${escapeHTML(svc ? svc.title : 'Konsultasi')}</h4>
            <p>${formatLong(a.date)} • ${a.time} WIB</p>
            <span class="badge ${status.cls}">${status.label}</span>
            ${deadlineHtml(a)}
            ${note}
          </div>
        </li>`;
    }).join('');
    openModal($('#reminderModal'));
  }

  function loginAs(user, message) {
    setSession(user);
    updateAuthUI();
    sessionStorage.removeItem('kr_reminder_shown');
    setTimeout(maybeShowReminder, 600);
    showToast(message || `Selamat datang, ${user.username}!`, 'success');

    const isAdmin = user.role === 'admin';
    const target = isAdmin ? 'admin' : (state.redirectAfterLogin || 'home');
    state.redirectAfterLogin = null;
    goTo(target);
  }

  /* ---------- PROFIL & MENU ---------- */
  function toggleProfileMenu(force) {
    const menu = $('#profileMenu');
    const open = typeof force === 'boolean' ? force : menu.hidden;
    menu.hidden = !open;
    $('#avatarBtn').setAttribute('aria-expanded', String(open));
  }

  function closeProfileMenu() {
    const menu = $('#profileMenu');
    if (!menu) return;
    menu.hidden = true;
    $('#avatarBtn').setAttribute('aria-expanded', 'false');
  }

  function closeMobileMenu() {
    $('#navLinks').classList.remove('open');
    $('#hamburger').classList.remove('open');
    $('#hamburger').setAttribute('aria-expanded', 'false');
  }

  /* ---------- EVENTS ---------- */
  function bindEvents() {
    // Semua dialog: tutup lewat tombol X, klik di luar dialog, atau tombol tutup
    $$('.modal').forEach((modal) => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal || e.target.closest('.modal-close')) closeModal(modal);
      });
    });

    // Navbar mobile
    $('#hamburger').addEventListener('click', (e) => {
      e.stopPropagation();
      const open = !$('#navLinks').classList.contains('open');
      $('#navLinks').classList.toggle('open', open);
      $('#hamburger').classList.toggle('open', open);
      $('#hamburger').setAttribute('aria-expanded', String(open));
    });

    // Profil
    $('#avatarBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      toggleProfileMenu();
    });

    $('#profileMenu').addEventListener('click', (e) => {
      if (e.target.closest('a')) closeProfileMenu();
    });

    $('#logoutBtn').addEventListener('click', () => {
      clearSession();
      sessionStorage.removeItem('kr_reminder_shown');
      closeProfileMenu();
      updateAuthUI();
      showToast('Anda telah logout.', 'info');
      goTo('home');
    });

    // Klik di luar menu menutup popup; Esc menutup semua
    document.addEventListener('click', (e) => {
      // Abaikan klik pada elemen yang sudah dihapus dari halaman (misal hasil render ulang)
      if (!e.target.isConnected) return;
      if (!e.target.closest('#profileWrap')) closeProfileMenu();
      if (!e.target.closest('.category-wrap')) closeCategoryPanel();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeAllModals();
        closeProfileMenu();
        closeCategoryPanel();
        closeMobileMenu();
      }
    });

    window.addEventListener('scroll', () => {
      $('#navbar').classList.toggle('scrolled', window.scrollY > 8);
    }, { passive: true });

    window.addEventListener('hashchange', () => withTransition(render));

    // Beranda: klik kartu membuka/menutup deskripsi di tempat
    $('#serviceGrid').addEventListener('click', (e) => {
      const book = e.target.closest('[data-book]');
      if (book) {
        state.pendingService = book.dataset.book;
        goTo('appointment');
        return;
      }
      const card = e.target.closest('[data-service]');
      if (!card) return;
      const id = card.dataset.service;
      state.selectedService = state.selectedService === id ? null : id;
      renderServices();
    });

    $('#serviceGrid').addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset && e.target.dataset.service) {
        e.preventDefault();
        e.target.click();
      }
    });

    // Modal layanan
    $('#serviceModal').addEventListener('click', (e) => {
      const book = e.target.closest('#svcBook');
      if (book) {
        closeModal($('#serviceModal'));
        state.pendingService = book.dataset.id;
        goTo('appointment');
        return;
      }
      if (e.target.id === 'serviceModal' || e.target.closest('.modal-close')) {
        closeModal($('#serviceModal'));
      }
    });

    // Modal project

    // Pengingat jadwal: tutup dialog
    $('#reminderModal').addEventListener('click', (e) => {
      if (e.target.id === 'reminderModal' || e.target.closest('#reminderOk') || e.target.closest('.modal-close')) {
        closeModal($('#reminderModal'));
      }
    });

    // Portofolio: filter platform
    $$('#platformChips .chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.platform = btn.dataset.platform;
        syncPlatformChips();
        renderPortfolio();
      });
    });

    // Portofolio: popover kategori
    $('#categoryBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      if ($('#categoryPanel').hidden) openCategoryPanel();
      else closeCategoryPanel();
    });

    $('#categoryOptions').addEventListener('click', (e) => {
      const opt = e.target.closest('[data-cat]');
      if (!opt) return;
      state.pendingCategory = opt.dataset.cat;
      // Cukup ubah tampilan pilihan, jangan membuat ulang tombolnya
      $$('#categoryOptions .popover-option').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.cat === state.pendingCategory);
      });
    });

    $('#applyFilter').addEventListener('click', () => {
      state.category = state.pendingCategory;
      updateCategoryLabel();
      closeCategoryPanel();
      renderPortfolio();
    });

    // Portofolio: kartu project
    $('#projectGrid').addEventListener('click', (e) => {
      if (!e.target.closest('[data-reset]')) return;
      state.platform = 'All';
      state.category = 'All';
      state.pendingCategory = 'All';
      syncPlatformChips();
      updateCategoryLabel();
      renderPortfolio();
    });


    // Appointment: pilih layanan
    $('#serviceSelect').addEventListener('change', (e) => {
      state.service = e.target.value;
      setBookingError('');
      renderSummary();
    });

    // Appointment: kalender
    $('#calPrev').addEventListener('click', () => {
      const m = state.month;
      state.month = new Date(m.getFullYear(), m.getMonth() - 1, 1);
      renderCalendar();
      refreshSlots();
    });

    $('#calNext').addEventListener('click', () => {
      const m = state.month;
      state.month = new Date(m.getFullYear(), m.getMonth() + 1, 1);
      renderCalendar();
      refreshSlots();
    });

    $('#calGrid').addEventListener('click', (e) => {
      const day = e.target.closest('.cal-day');
      if (!day || day.disabled) return;
      state.date = day.dataset.date;
      state.time = null;
      setBookingError('');
      renderCalendar();
      renderSlots();
      renderSummary();
    });

    // Appointment: mode
    $('#modeToggle').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mode]');
      if (!btn) return;
      state.mode = btn.dataset.mode;
      renderModeToggle();
      renderSummary();
    });

    // Appointment: jam
    $('#slotGrid').addEventListener('click', (e) => {
      const slot = e.target.closest('.slot');
      if (!slot || slot.disabled) return;
      state.time = slot.dataset.time;
      setBookingError('');
      renderSlots();
      renderSummary();
    });

    // Appointment: tab & daftar
    $('#apptTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tab]');
      if (!btn) return;
      state.apptTab = btn.dataset.tab;
      state.showAll = false;
      renderAppointments();
    });

    $('#viewAllBtn').addEventListener('click', () => {
      renderAllAppointments();
    });

    $('#apptList').addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-cancel]');
      if (!btn) return;
      if (!window.confirm('Batalkan janji temu ini?')) return;

      try {
        await KR.addHistory(btn.dataset.cancel, { stage: 'cancelled', note: 'Dibatalkan oleh klien' });
        showToast('Janji temu dibatalkan.', 'info');
        renderBooking();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // Appointment: tombol Confirm Booking -> buka form detail konsultasi
    $('#bookingForm').addEventListener('submit', (e) => {
      e.preventDefault();

      const session = getSession();
      if (!session) {
        state.redirectAfterLogin = 'appointment';
        showToast('Silakan login terlebih dahulu untuk booking.', 'info');
        goTo('login');
        return;
      }

      const service = getServices().find((s) => s.id === state.service);
      const name = (session.username || '').trim();
      const email = (session.email || '').trim();

      let error = '';
      if (!service) error = 'Pilih layanan terlebih dahulu.';
      else if (!state.time) error = 'Pilih jam konsultasi.';
      else if (name.length < 3) error = 'Nama lengkap minimal 3 karakter.';
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) error = 'Format email tidak valid.';

      if (error) {
        setBookingError(error);
        showToast(error, 'error');
        return;
      }
      setBookingError('');

      state.draft = {
        service: service.id,
        date: state.date,
        time: state.time,
        mode: state.mode,
        name,
        email
      };
      openBookModal();
    });

    function countWords(text) {
      const t = text.trim();
      return t ? t.split(/\s+/).length : 0;
    }

    function updateBookCounter() {
      const n = countWords($('#bmNotes').value);
      const el = $('#bmCount');
      el.textContent = `${n.toLocaleString('id-ID')} / 5.000 kata`;
      el.classList.toggle('over', n > 5000);
    }

    function openBookModal() {
      const d = state.draft;
      const service = getServices().find((s) => s.id === d.service);
      $('#bmService').textContent = service ? service.title : '';
      $('#bmSchedule').textContent = `${formatLong(d.date)} • ${d.time} WIB`;
      $('#bmMode').textContent = 'Online (Google Meet)';
      $('#bmNotes').value = '';
      $('#bmError').textContent = '';
      updateBookCounter();
      openModal($('#bookModal'));
    }

    // Mengirim email lewat EmailJS (berjalan langsung dari browser)
    async function sendScheduleEmail(params, toEmail) {
      const cfg = KR.EMAIL;
      if (!cfg || cfg.serviceId.startsWith('YOUR_')) {
        throw new Error('Pengaturan EmailJS belum diisi di js/data.js.');
      }

      const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: cfg.serviceId,
          template_id: cfg.templateId,
          user_id: cfg.publicKey,
          template_params: { ...params, to_email: toEmail }
        })
      });

      if (!res.ok) throw new Error(`Pengiriman email gagal (kode ${res.status}).`);
    }

    async function confirmBooking() {
      const d = state.draft;
      if (!d) return;

      const notes = $('#bmNotes').value.trim();
      if (countWords(notes) > 5000) {
        $('#bmError').textContent = 'Deskripsi melebihi 5.000 kata.';
        return;
      }

      const session = getSession();
      if (!session) {
        closeModal($('#bookModal'));
        goTo('login');
        return;
      }

      const service = getServices().find((s) => s.id === d.service);
      try {
        await KR.createAppointment({
          service: d.service,
          date: d.date,
          time: d.time,
          mode: d.mode,
          name: d.name,
          email: d.email,
          notes
        });
      } catch (err) {
        showToast(err.message, 'error');
        return;
      }

      const params = {
        name: d.name,
        service: service.title,
        date: formatLong(d.date),
        time: `${d.time} WIB`,
        mode: 'Online (Google Meet)',
        notes: notes || '-'
      };

      const btn = $('#bmConfirm');
      btn.disabled = true;
      btn.textContent = 'Mengirim email...';

      try {
        await sendScheduleEmail(params, d.email);          // email ke klien
        await sendScheduleEmail(params, KR.EMAIL.adminEmail); // salinan ke admin
        showToast('Jadwal konsultasi sudah dikirim ke email Anda.', 'success');
      } catch (err) {
        showToast(`Booking tersimpan, tetapi email belum terkirim. ${err.message}`, 'error');
      } finally {
        btn.disabled = false;
        btn.innerHTML = 'Confirm Consultation Booking &amp; Send Schedule &rarr;';
        closeModal($('#bookModal'));
        $('#bmNotes').value = '';
        state.draft = null;
        state.time = null;
        renderBooking();
      }
    }

    $('#bookModal').addEventListener('click', (e) => {
      if (e.target.id === 'bookModal' || e.target.closest('#bmBack') || e.target.closest('.modal-close')) {
        closeModal($('#bookModal'));
        return;
      }
      if (e.target.closest('#bmConfirm')) confirmBooking();
    });

    $('#bookModal').addEventListener('input', (e) => {
      if (e.target.id === 'bmNotes') updateBookCounter();
    });

    // Auth: login (server + database)
    $('#loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const identifier = $('#loginUser').value.trim();
      const password = $('#loginPass').value;

      if (!identifier || !password) {
        setFormError('loginError', 'Username dan password wajib diisi.');
        return;
      }

      try {
        const user = await KR.login(identifier, password);
        setFormError('loginError', '');
        $('#loginPass').value = '';
        loginAs(user);
      } catch (err) {
        setFormError('loginError', err.message);
      }
    });

    // Lupa password: langkah 1 (email) lalu langkah 2 (kode & password baru)
    let resetEmail = '';

    function showResetStep(step) {
      $('#resetEmailForm').hidden = step !== 1;
      $('#resetCodeForm').hidden = step !== 2;
      $('#resetTitle').textContent = step === 1 ? 'Reset Password' : 'Masukkan Kode Reset';
    }

    $('#forgotLink').addEventListener('click', () => {
      showResetStep(1);
      setFormError('resetEmailError', '');
      setFormError('resetCodeError', '');
      $('#resetEmail').value = $('#loginUser').value.includes('@') ? $('#loginUser').value.trim() : '';
      openModal($('#resetModal'));
    });

    $('#resetEmailForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = $('#resetEmail').value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setFormError('resetEmailError', 'Format email tidak valid.');
        return;
      }
      const btn = e.target.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.textContent = 'Mengirim...';
      try {
        await KR.requestReset(email);
        resetEmail = email;
        setFormError('resetEmailError', '');
        $('#resetSentTo').textContent = email;
        showResetStep(2);
        showToast('Kode reset sudah dikirim ke email Anda.', 'success');
      } catch (err) {
        setFormError('resetEmailError', err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = 'Kirim Kode';
      }
    });

    $('#resetCodeForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = $('#resetCode').value.trim();
      const password = $('#resetNewPass').value;
      const confirm = $('#resetNewPassConfirm').value;

      let error = '';
      if (!/^\d{6}$/.test(code)) error = 'Kode harus 6 digit angka.';
      else if (password.length < 6) error = 'Password baru minimal 6 karakter.';
      else if (password !== confirm) error = 'Konfirmasi password tidak sama.';

      if (error) {
        setFormError('resetCodeError', error);
        return;
      }

      const btn = e.target.querySelector('button[type="submit"]');
      btn.disabled = true;
      try {
        await KR.confirmReset(resetEmail, code, password);
        setFormError('resetCodeError', '');
        $('#resetCode').value = '';
        $('#resetNewPass').value = '';
        $('#resetNewPassConfirm').value = '';
        closeModal($('#resetModal'));
        showToast('Password berhasil diubah. Silakan login dengan password baru.', 'success');
      } catch (err) {
        setFormError('resetCodeError', err.message);
      } finally {
        btn.disabled = false;
      }
    });

    $('#resetResend').addEventListener('click', async () => {
      try {
        await KR.requestReset(resetEmail);
        setFormError('resetCodeError', '');
        showToast('Kode baru sudah dikirim.', 'success');
      } catch (err) {
        setFormError('resetCodeError', err.message);
      }
    });

    // Ganti password (sudah login)
    $('#changePwBtn').addEventListener('click', () => {
      closeProfileMenu();
      ['pwCurrent', 'pwNew', 'pwNewConfirm'].forEach((id) => { $('#' + id).value = ''; });
      setFormError('pwError', '');
      openModal($('#pwModal'));
    });

    $('#pwForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const current = $('#pwCurrent').value;
      const password = $('#pwNew').value;
      const confirm = $('#pwNewConfirm').value;

      let error = '';
      if (!current) error = 'Masukkan password lama Anda.';
      else if (password.length < 6) error = 'Password baru minimal 6 karakter.';
      else if (password !== confirm) error = 'Konfirmasi password tidak sama.';
      else if (password === current) error = 'Password baru harus berbeda dari password lama.';

      if (error) {
        setFormError('pwError', error);
        return;
      }

      try {
        await KR.changePassword(current, password);
        setFormError('pwError', '');
        closeModal($('#pwModal'));
        showToast('Password berhasil diganti.', 'success');
      } catch (err) {
        setFormError('pwError', err.message);
      }
    });

    $('#googleBtn').addEventListener('click', () => {
      KR.googleLogin()
        .then((user) => loginAs(user, 'Login Google (demo) berhasil!'))
        .catch((err) => showToast(err.message, 'error'));
    });

    // Auth: sign up (server + database)
    $('#signupForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = $('#signupEmail').value.trim();
      const username = $('#signupUser').value.trim();
      const password = $('#signupPass').value;
      const confirm = $('#signupConfirm').value;

      let error = '';
      if (!email || !username || !password || !confirm) error = 'Semua field wajib diisi.';
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) error = 'Format email tidak valid.';
      else if (username.length < 3) error = 'Username minimal 3 karakter.';
      else if (password.length < 6) error = 'Password minimal 6 karakter.';
      else if (password !== confirm) error = 'Konfirmasi password tidak sama.';

      if (error) {
        setFormError('signupError', error);
        return;
      }

      try {
        const user = await KR.register({ email, username, password });
        setFormError('signupError', '');
        e.target.reset();
        loginAs(user, 'Akun berhasil dibuat. Selamat datang!');
      } catch (err) {
        setFormError('signupError', err.message);
      }
    });

  }

  /* ---------- INIT ---------- */
  function init() {
    const today = todayDate();
    state.date = toISO(today);
    state.month = new Date(today.getFullYear(), today.getMonth(), 1);

    renderServices();
    renderStats();
    renderPartners();
    renderCategoryOptions();
    updateCategoryLabel();
    syncPlatformChips();
    renderPortfolio();
    setupStatsObserver();

    bindEvents();
    updateAuthUI();
    render();
    maybeShowReminder();
  }

  // Ekspor untuk dipakai admin.js
  KR.goTo = goTo;
  KR.refreshAuth = updateAuthUI;

  KR.load()
    .then(() => {
      const ids = getServices().map((x) => x.id);
      state.service = ids.includes('modernize') ? 'modernize' : (ids[0] || '');
      init();
    })
    .catch((err) => {
      showToast(err.message, 'error');
      init();
    });
})();