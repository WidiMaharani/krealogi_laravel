/* =========================================================
   admin.js - dashboard admin
   Booking dengan tahapan proses, riwayat + bukti, detail
   deskripsi klien, laporan, dan export CSV
   ========================================================= */
(function () {
  'use strict';

  const KR = window.KR;
  const { $, $$, escapeHTML: esc, parseISO, todayDate, formatShort, formatLong, MONTHS, STAGES, STATUS, serviceIcon } = KR;

  const ui = { view: 'dashboard', query: '', status: 'all', detailId: null, editingId: null };

  const NAV = [
    { id: 'dashboard', label: 'Dashboard', icon: 'M3 12l9-8 9 8M5 10v10h14V10' },
    { id: 'bookings', label: 'Booking', icon: 'M4 5h16v15H4zM4 10h16M9 3v4M15 3v4' },
    { id: 'availability', label: 'Jadwal', icon: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2z' },
    { id: 'reports', label: 'Laporan', icon: 'M4 19V5M4 19h16M8 15v-4M12 15V8M16 15v-6' },
    { id: 'services', label: 'Services', icon: 'M4 6h16M4 12h16M4 18h10' },
    { id: 'clients', label: 'Clients', icon: 'M16 11a4 4 0 1 0-8 0 4 4 0 0 0 8 0zM4 21a8 8 0 0 1 16 0' }
  ];

  /* ---------- HELPER ---------- */
  const icon = (d, size = 18) =>
    `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

  const svcOf = (id) => KR.getServices().find((s) => s.id === id);
  const clients = () => KR.getUsers().filter((u) => u.role !== 'admin');
  const PROGRESS = ['waiting_payment', 'paid', 'consult', 'process'];
  const isProgress = (a) => PROGRESS.includes(a.status);
  const isActive = (a) => a.status !== 'done' && a.status !== 'cancelled';
  const isUpcoming = (a) => isActive(a) && parseISO(a.date) >= todayDate();
  const lastEntry = (a) => a.history[a.history.length - 1];
  const nextStage = (status) => {
    const i = STAGES.indexOf(status);
    return i >= 0 && i < STAGES.length - 1 ? STAGES[i + 1] : null;
  };
  const badge = (status) => `<span class="badge ${STATUS[status].cls}">${STATUS[status].label}</span>`;
  const fmtDateTime = (iso) => {
    if (!iso) return '-';
    const d = new Date(iso);
    return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)} ${d.getFullYear()}, ${KR.pad(d.getHours())}:${KR.pad(d.getMinutes())}`;
  };
  const matchFilter = (a, f) => (f === 'all' ? true : f === 'progress' ? isProgress(a) : a.status === f);

  /* ---------- SHELL ---------- */
  function render() {
    const root = $('#admin-root');
    const session = KR.getSession();
    if (!session) return;

    root.innerHTML = `
      <div class="adm-shell">
        <aside class="adm-side">
          <a href="#home" class="adm-brand" aria-label="Kembali ke situs">
            <svg class="logo-mark" aria-hidden="true"><use href="#logo-mark"></use></svg>
            <span class="brand-text"><strong>Krealogi</strong><small>Admin Panel</small></span>
          </a>
          <a href="#home" class="adm-back">&larr; Kembali ke Website</a>

          <p class="adm-group">Menu</p>
          <nav class="adm-nav">
            ${NAV.map((n) => `
              <button type="button" class="adm-nav-item${ui.view === n.id ? ' active' : ''}" data-view="${n.id}">
                ${icon(n.icon)}<span>${n.label}</span>
              </button>`).join('')}
          </nav>
          <button type="button" class="adm-logout" data-logout>
            ${icon('M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9')}
            Log Out
          </button>
        </aside>

        <div class="adm-main">
          <header class="adm-top">
            <div class="adm-search">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
              <input type="search" id="admSearch" placeholder="Cari nama, layanan, atau email..." value="${esc(ui.query)}" />
            </div>
            <div class="adm-user">
              <div class="adm-avatar">${esc(session.username.charAt(0).toUpperCase())}</div>
              <div><strong>${esc(session.username)}</strong><small>Admin</small></div>
            </div>
          </header>
          <div id="admView"></div>
        </div>
      </div>

      <div class="modal" id="admModal" hidden>
        <div class="modal-card adm-modal-card" id="admModalCard"></div>
      </div>`;

    renderView();
  }

  function renderView() {
    const view = $('#admView');
    if (!view) return;
    const views = {
      dashboard: dashboardView,
      bookings: bookingsView,
      availability: availabilityView,
      reports: reportsView,
      services: servicesView,
      clients: clientsView
    };
    view.innerHTML = views[ui.view]();
    $$('.adm-bar', view).forEach((bar, i) => { bar.style.animationDelay = `${i * 40}ms`; });
  }

  /* ---------- DASHBOARD ---------- */
  function dashboardView() {
    const appts = KR.getAppointments();
    const services = KR.getServices();
    const users = clients();
    const total = appts.length;
    const pending = appts.filter((a) => a.status === 'pending').length;
    const progress = appts.filter(isProgress).length;
    const done = appts.filter((a) => a.status === 'done').length;
    const cancelled = appts.filter((a) => a.status === 'cancelled').length;

    const activeClients = users.filter((u) => appts.some((a) => a.userId === u.username)).length;
    const usedServices = new Set(appts.map((a) => a.service)).size;
    const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);

    const cards = [
      { label: 'Total Clients', value: users.length, pct: pct(activeClients, users.length), color: '#2563eb', bg: '#dbeafe', icon: 'M16 11a4 4 0 1 0-8 0 4 4 0 0 0 8 0zM4 21a8 8 0 0 1 16 0' },
      { label: 'Total Services', value: services.length, pct: pct(usedServices, services.length), color: '#7c3aed', bg: '#ede9fe', icon: 'M4 6h16M4 12h16M4 18h10' },
      { label: 'Menunggu Konfirmasi', value: pending, pct: pct(pending, total), color: '#f59e0b', bg: '#fef3c7', icon: 'M12 8v4l3 2M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z' },
      { label: 'Total Booking', value: total, pct: pct(progress + done, total), color: '#16a34a', bg: '#dcfce7', icon: 'M4 5h16v15H4zM4 10h16M9 3v4M15 3v4' }
    ];

    const upcoming = appts
      .filter(isUpcoming)
      .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
      .slice(0, 5);

    return `
      <div class="adm-page-head">
        <div><h1>Dashboard</h1><p>Ringkasan booking dan progres klien Krealogi.</p></div>
        <button type="button" class="btn btn-primary" data-view="bookings">Kelola Booking</button>
      </div>

      <div class="adm-stats">
        ${cards.map((c) => `
          <div class="adm-stat">
            <div class="adm-stat-top"><span>${c.label}</span><span class="adm-arrow">&#8599;</span></div>
            <div class="adm-stat-value">
              <span class="adm-stat-icon" style="background:${c.bg};color:${c.color}">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="${c.icon}"/></svg>
              </span>
              <strong>${String(c.value).padStart(2, '0')}</strong>
            </div>
            <div class="adm-stat-bar"><span style="width:${c.pct}%;background:${c.color}"></span></div>
            <div class="adm-stat-pct">${c.pct}%</div>
          </div>`).join('')}
      </div>

      <div class="adm-row">
        <div class="adm-card adm-card-chart">
          <div class="adm-card-head">
            <h3>Booking per Bulan</h3>
            <span class="adm-pill">Tahun ${new Date().getFullYear()}</span>
          </div>
          ${monthlyChart(appts)}
          <div class="adm-legend">
            <span><i style="background:#2563eb"></i>Semua booking</span>
            <span><i style="background:#c4b5fd"></i>Dibatalkan</span>
          </div>
        </div>
        <div class="adm-card">
          <div class="adm-card-head"><h3>Status Booking</h3></div>
          ${donut({ pending, progress, done, cancelled })}
        </div>
      </div>

      <div class="adm-card">
        <div class="adm-card-head">
          <h3>Booking yang Akan Datang</h3>
          <button type="button" class="adm-link" data-view="bookings">View All &rarr;</button>
        </div>
        ${bookingTable(upcoming, { compact: true })}
      </div>`;
  }

  function monthlyChart(appts) {
    const year = new Date().getFullYear();
    const totals = Array(12).fill(0);
    const cancelled = Array(12).fill(0);
    appts.forEach((a) => {
      const d = parseISO(a.date);
      if (d.getFullYear() !== year) return;
      totals[d.getMonth()]++;
      if (a.status === 'cancelled') cancelled[d.getMonth()]++;
    });

    const max = Math.max(5, ...totals);
    const W = 640;
    const H = 260;
    const baseline = H - 34;
    const chartH = H - 70;
    const colW = (W - 60) / 12;

    const grid = [0, Math.round(max / 2), max].map((t) => {
      const y = baseline - (t / max) * chartH;
      return `<line x1="40" x2="${W - 10}" y1="${y}" y2="${y}" class="adm-grid"/>
              <text x="8" y="${y + 4}" class="adm-axis">${t}</text>`;
    }).join('');

    const bars = totals.map((v, i) => {
      const x = 46 + i * colW;
      const h = (v / max) * chartH;
      const hc = (cancelled[i] / max) * chartH;
      return `
        <rect class="adm-bar" x="${x + 6}" y="${baseline - h}" width="12" height="${h}" rx="4" fill="#2563eb"><title>${MONTHS[i]}: ${v} booking</title></rect>
        <rect class="adm-bar" x="${x + 22}" y="${baseline - hc}" width="12" height="${hc}" rx="4" fill="#c4b5fd"><title>${MONTHS[i]}: ${cancelled[i]} dibatalkan</title></rect>
        <text x="${x + 18}" y="${H - 10}" text-anchor="middle" class="adm-axis">${MONTHS[i].slice(0, 3)}</text>`;
    }).join('');

    return `<svg class="adm-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik booking per bulan">${grid}${bars}</svg>`;
  }

  function donut(counts) {
    const segments = [
      { key: 'pending', label: 'Menunggu', color: '#f59e0b' },
      { key: 'progress', label: 'Dalam Proses', color: '#2563eb' },
      { key: 'done', label: 'Selesai', color: '#16a34a' },
      { key: 'cancelled', label: 'Dibatalkan', color: '#ef4444' }
    ];
    const total = Object.values(counts).reduce((s, n) => s + n, 0);
    const C = 2 * Math.PI * 60;
    let offset = 0;

    const rings = total === 0
      ? `<circle cx="80" cy="80" r="60" fill="none" stroke="#e5e7eb" stroke-width="22"/>`
      : segments.map((s) => {
          const len = (counts[s.key] / total) * C;
          const ring = `<circle cx="80" cy="80" r="60" fill="none" stroke="${s.color}" stroke-width="22"
                        stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-offset}" transform="rotate(-90 80 80)">
                        <title>${s.label}: ${counts[s.key]}</title></circle>`;
          offset += len;
          return ring;
        }).join('');

    const legend = segments.map((s) => {
      const p = total ? Math.round((counts[s.key] / total) * 100) : 0;
      return `
        <div class="adm-legend-row">
          <span>${s.label}</span>
          <div class="adm-mini-bar"><span style="width:${p}%;background:${s.color}"></span></div>
          <strong style="color:${s.color}">${p}%</strong>
        </div>`;
    }).join('');

    return `
      <div class="adm-donut-wrap">
        <svg viewBox="0 0 160 160" class="adm-donut" role="img" aria-label="Status booking">
          ${rings}
          <text x="80" y="76" text-anchor="middle" class="adm-donut-label">Total</text>
          <text x="80" y="98" text-anchor="middle" class="adm-donut-value">${total}</text>
        </svg>
      </div>
      <div class="adm-legend-stack">${legend}</div>`;
  }

  /* ---------- TABEL BOOKING ---------- */
  function bookingTable(list, { compact = false } = {}) {
    if (!list.length) return `<div class="adm-empty">Belum ada booking untuk ditampilkan.</div>`;

    const rows = list.map((a) => {
      const svc = svcOf(a.service);
      const id = esc(a.id);
      const next = nextStage(a.status);
      const nextLabel = a.status === 'pending' ? 'Konfirmasi Booking' : (next ? `Lanjut: ${STATUS[next].label}` : '');

      const actions = `
        <div class="adm-actions">
          <button type="button" class="adm-btn" data-detail="${id}">Detail</button>
          ${isActive(a) ? `<button type="button" class="adm-btn warn" data-cancel="${id}">Batalkan</button>` : ''}
          <button type="button" class="adm-btn danger" data-delete="${id}">Hapus</button>
        </div>`;

      return `
        <tr>
          <td>
            <div class="adm-person">
              <span class="adm-avatar sm">${esc(a.name.charAt(0).toUpperCase())}</span>
              <div><strong>${esc(a.name)}</strong><small>@${esc(a.userId)}</small></div>
            </div>
          </td>
          <td>${svc ? esc(svc.title) : '-'}</td>
          <td>${formatShort(a.date)}<small class="adm-sub">${a.time} WIB</small></td>
          <td>${esc(a.email || '-')}</td>
          <td>${badge(a.status)}</td>
          <td>${fmtDateTime(lastEntry(a).at)}</td>
          <td><span class="adm-dl-badge ${dueStatus(a).cls}">${a.due ? KR.formatLong(a.due) : '-'}</span></td>
          ${compact ? '' : `<td>${actions}</td>`}
        </tr>`;
    }).join('');

    return `
      <div class="adm-table-wrap">
        <table class="adm-table">
          <thead>
            <tr>
              <th>Nama</th><th>Layanan</th><th>Jadwal</th><th>Email</th><th>Status</th><th>Update Terakhir</th><th>Deadline</th>
              ${compact ? '' : '<th>Aksi</th>'}
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
  }

  function bookingsView() {
    const q = ui.query.trim().toLowerCase();
    const all = KR.getAppointments();

    const filtered = all
      .filter((a) => matchFilter(a, ui.status))
      .filter((a) => {
        if (!q) return true;
        const svc = svcOf(a.service);
        return [a.name, a.email, a.userId, svc ? svc.title : '']
          .some((v) => String(v || '').toLowerCase().includes(q));
      })
      .sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));

    const tabs = [
      { id: 'all', label: 'Semua', n: all.length },
      { id: 'pending', label: 'Menunggu Konfirmasi', n: all.filter((a) => a.status === 'pending').length },
      { id: 'progress', label: 'Dalam Proses', n: all.filter(isProgress).length },
      { id: 'done', label: 'Selesai', n: all.filter((a) => a.status === 'done').length },
      { id: 'cancelled', label: 'Dibatalkan', n: all.filter((a) => a.status === 'cancelled').length }
    ];

    return `
      <div class="adm-page-head">
        <div><h1>Booking</h1><p>Kelola tahap setiap booking. Klik Detail untuk melihat kebutuhan klien dan menambah riwayat progres.</p></div>
      </div>
      <div class="adm-card">
        <div class="adm-tabs">
          ${tabs.map((t) => `
            <button type="button" class="adm-tab${ui.status === t.id ? ' active' : ''}" data-status-filter="${t.id}">
              ${t.label} <span>${t.n}</span>
            </button>`).join('')}
        </div>
        ${bookingTable(filtered)}
        <p class="adm-foot">Menampilkan ${filtered.length} dari ${all.length} booking.</p>
      </div>`;
  }

  /* ---------- LAPORAN ---------- */
  // Tahap pertama kali dicapai (untuk kolom tanggal per tahap di CSV)
  const firstReached = (a, stage) => {
    const h = a.history.find((x) => x.stage === stage);
    return h ? fmtDateTime(h.at) : '';
  };

  const fullHistory = (a) => a.history
    .map((h) => `${fmtDateTime(h.at)} - ${STATUS[h.stage] ? STATUS[h.stage].label : h.stage}${h.note ? `: ${h.note}` : ''}`)
    .join(' | ');

  function reportsView() {
    const all = KR.getAppointments();
    const stageKeys = [...STAGES, 'cancelled'];

    const chips = stageKeys.map((k) => `
      <div class="adm-stage-chip">
        <span class="badge ${STATUS[k].cls}">${STATUS[k].label}</span>
        <strong>${all.filter((a) => a.status === k).length}</strong>
      </div>`).join('');

    const rows = all
      .slice()
      .sort((a, b) => lastEntry(b).at.localeCompare(lastEntry(a).at))
      .map((a) => {
        const svc = svcOf(a.service);
        const last = lastEntry(a);
        return `
          <tr>
            <td><strong>${esc(a.name)}</strong><small class="adm-sub">Akun: @${esc(a.userId)} · ${esc(a.email || '-')}</small></td>
            <td>${svc ? esc(svc.title) : '-'}</td>
            <td>${formatShort(a.date)}, ${a.time} WIB</td>
            <td>
              ${badge(a.status)}
              <small class="adm-sub">sejak ${fmtDateTime(last.at)}</small>
            </td>
            <td class="adm-note-cell">${last.note ? esc(last.note) : '-'}</td>
            <td>${fmtDateTime(a.createdAt)}</td>
          </tr>`;
      }).join('');

    return `
      <div class="adm-page-head">
        <div><h1>Laporan</h1><p>Posisi setiap booking saat ini: sedang di tahap apa, sejak kapan, dan catatan terakhir dari admin.</p></div>
        <button type="button" class="btn btn-primary" data-export>Export CSV</button>
      </div>

      <div class="adm-card">
        <div class="adm-card-head"><h3>Ringkasan per Tahap</h3></div>
        <div class="adm-stage-chips">${chips}</div>
      </div>

      <div class="adm-card">
        <div class="adm-card-head"><h3>Sedang Apa Setiap Booking</h3></div>
        ${all.length ? `
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead>
              <tr><th>Klien</th><th>Layanan</th><th>Jadwal</th><th>Sedang</th><th>Keterangan Terakhir</th><th>Diajukan</th></tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>` : `<div class="adm-empty">Belum ada data booking.</div>`}
      </div>`;
  }

  function exportCsv() {
    const all = KR.getAppointments();
    const stageKeys = [...STAGES, 'cancelled'];

    const header = [
      'Akun Klien', 'Nama di Booking', 'Email', 'Layanan', 'Tanggal Konsultasi', 'Jam', 'Diajukan',
      'Sedang (Tahap Saat Ini)', 'Sejak', 'Keterangan Terakhir', 'Kebutuhan Klien',
      ...stageKeys.map((k) => `Tanggal: ${STATUS[k].label}`),
      'Riwayat Lengkap'
    ];

    const rows = all.map((a) => {
      const svc = svcOf(a.service);
      const last = lastEntry(a);
      return [
        a.userId,
        a.name,
        a.email || '',
        svc ? svc.title : '',
        formatShort(a.date),
        a.time,
        fmtDateTime(a.createdAt),
        STATUS[a.status].label,
        fmtDateTime(last.at),
        last.note || '',
        (a.notes || '').replace(/\s+/g, ' '),
        ...stageKeys.map((k) => firstReached(a, k)),
        fullHistory(a)
      ];
    });

    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\r\n');

    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `laporan-booking-${KR.toISO(new Date())}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    KR.showToast('Laporan CSV sedang diunduh.', 'success');
  }

  /* ---------- DETAIL BOOKING ---------- */
  function proofHtml(p) {
    if (p.type && p.type.startsWith('image/')) {
      return `<a href="${p.data}" target="_blank" rel="noopener"><img class="adm-proof-img" src="${p.data}" alt="${esc(p.name)}" /></a>`;
    }
    return `<a class="adm-proof-file" href="${p.data}" download="${esc(p.name)}">Unduh ${esc(p.name)}</a>`;
  }

  const DUE_DEFAULT = { waiting_payment: 7, consult: 3, process: 14 };

  function dueStatus(a) {
    if (!a.due) return { text: 'Belum ada deadline', cls: '' };
    const days = Math.round((parseISO(a.due) - todayDate()) / 86400000);
    if (days < 0) return { text: `Sudah lewat ${-days} hari`, cls: 'late' };
    if (days === 0) return { text: 'Jatuh tempo hari ini', cls: 'soon' };
    return { text: `Sisa ${days} hari`, cls: '' };
  }

  function deadlineCard(a) {
    const st = dueStatus(a);
    const id = esc(a.id);
    return `
      <div class="adm-deadline-card ${st.cls}">
        <div class="adm-dl-top">
          <div>
            <small>Deadline tahap: ${STATUS[a.status] ? STATUS[a.status].label : a.status}</small>
            <strong>${a.due ? KR.formatLong(a.due) : 'Belum ditentukan'}</strong>
          </div>
          <span class="adm-dl-badge ${st.cls}">${st.text}</span>
        </div>
        <div class="adm-dl-actions">
          <button type="button" class="adm-btn" data-due-shift="-3" data-id="${id}">-3 hari</button>
          <button type="button" class="adm-btn" data-due-shift="-1" data-id="${id}">-1 hari</button>
          <button type="button" class="adm-btn ok" data-due-shift="1" data-id="${id}">+1 hari</button>
          <button type="button" class="adm-btn ok" data-due-shift="3" data-id="${id}">+3 hari</button>
          <button type="button" class="adm-btn ok" data-due-shift="7" data-id="${id}">+7 hari</button>
          <button type="button" class="adm-btn danger" data-due-clear="1" data-id="${id}">Hapus deadline</button>
        </div>
        <form id="dueDateForm" class="adm-dl-date" data-id="${id}">
          <label>Atau pilih tanggal batas
            <input type="date" name="date" required />
          </label>
          <button type="submit" class="btn btn-primary">Simpan tanggal</button>
        </form>
        <p class="adm-dl-hint">Perubahan ini langsung terlihat oleh klien. Tahap berikutnya otomatis memakai batas: Menunggu Pembayaran 7 hari, Sesi Konsultasi 3 hari, Proses Pembuatan 14 hari.</p>
      </div>`;
  }

  async function saveDueDate(form) {
    const id = form.dataset.id;
    const picked = form.elements.date.value;
    if (!picked) return;
    const days = Math.round((parseISO(picked) - todayDate()) / 86400000);
    await KR.setDeadline(id, { days: Math.max(1, days) });
    KR.showToast('Deadline disimpan.', 'success');
    openDetail(id);
    renderView();
  }

  function openDetail(id) {
    const a = KR.getAppointments().find((x) => x.id === id);
    if (!a) return;
    ui.detailId = id;

    const svc = svcOf(a.service);
    const stageOptions = [...STAGES, 'cancelled']
      .map((k) => `<option value="${k}"${k === a.status ? ' selected' : ''}>${STATUS[k].label}</option>`)
      .join('');

    const timeline = a.history.map((h) => `
      <li class="adm-tl-item">
        <span class="adm-tl-dot ${STATUS[h.stage] ? STATUS[h.stage].cls : ''}"></span>
        <div class="adm-tl-body">
          <div class="adm-tl-top">
            <strong>${STATUS[h.stage] ? STATUS[h.stage].label : esc(h.stage)}</strong>
            ${h.kind ? `<span class="adm-kind">${esc(h.kind)}</span>` : ''}
            <small>${fmtDateTime(h.at)}</small>
          </div>
          ${h.note ? `<p>${esc(h.note)}</p>` : ''}
          ${h.dueAt ? `<p class="adm-due">Batas: ${KR.formatLong(h.dueAt)}</p>` : ''}
          ${h.proof ? proofHtml(h.proof) : ''}
        </div>
      </li>`).join('');

    const card = $('#admModalCard');
    card.className = 'modal-card adm-modal-card wide';
    card.innerHTML = `
      <div class="adm-modal-head">
        <h3>Detail Booking</h3>
        <button type="button" class="modal-close" data-close-adm aria-label="Tutup">&times;</button>
      </div>

      <div class="adm-detail-grid">
        <div class="adm-info"><small>Klien</small><strong>${esc(a.name)}</strong><span>${esc(a.email || '-')}</span></div>
        <div class="adm-info"><small>Layanan</small><strong>${svc ? esc(svc.title) : '-'}</strong><span>Online (Google Meet)</span></div>
        <div class="adm-info"><small>Jadwal</small><strong>${formatLong(a.date)}</strong><span>${a.time} WIB</span></div>
        <div class="adm-info"><small>Status Saat Ini</small>${badge(a.status)}<span>Diajukan ${fmtDateTime(a.createdAt)}</span></div>
      </div>

      ${isActive(a) ? `<div class="adm-block">${deadlineCard(a)}</div>` : ''}

      <div class="adm-block">
        <h4>Deskripsi Detail &amp; Pertanyaan dari Klien</h4>
        <div class="adm-note">${a.notes ? esc(a.notes).replace(/\n/g, '<br>') : '<em>Klien tidak mengisi deskripsi.</em>'}</div>
      </div>

      <div class="adm-block">
        <h4>Riwayat Progres</h4>
        <ol class="adm-timeline">${timeline}</ol>
      </div>

      <form id="progressForm" class="adm-form adm-progress-form" data-id="${esc(a.id)}">
        <h4>Tambah Progres</h4>
        <div class="adm-form-row">
          <label>Tahap
            <select name="stage">${stageOptions}</select>
          </label>
          <label>Jenis laporan
            <select name="kind">
              <option value="Catatan Progres">Catatan Progres</option>
              <option value="Bukti Pembayaran">Bukti Pembayaran</option>
              <option value="Laporan Hasil Kerja">Laporan Hasil Kerja</option>
              <option value="Dokumen Lainnya">Dokumen Lainnya</option>
            </select>
          </label>
        </div>
        <label>Catatan / keterangan
          <textarea name="note" rows="3" placeholder="Contoh: Pembayaran DP 50% sudah diterima via transfer BCA"></textarea>
        </label>
        <label>File hasil kerja / bukti (opsional, maks. 2 MB)
          <input type="file" name="proof" />
        </label>
        <p class="adm-form-error" id="progError" hidden></p>
        <div class="adm-form-actions">
          <button type="button" class="btn btn-light" data-close-adm>Tutup</button>
          <button type="submit" class="btn btn-primary">Simpan Progres</button>
        </div>
      </form>`;

    $('#admModal').hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function readFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Gagal membaca file.'));
      reader.readAsDataURL(file);
    });
  }

  async function saveProgress(form) {
    const id = form.dataset.id;
    const data = new FormData(form);
    const stage = data.get('stage');
    const note = String(data.get('note') || '').trim();
    const file = data.get('proof');
    const kind = String(data.get('kind') || 'Catatan Progres');
    const err = $('#progError');

    const showError = (msg) => { err.textContent = msg; err.hidden = false; };
    if (!note && !(file && file.size)) return showError('Isi catatan atau lampirkan bukti.');
    if (file && file.size > 2 * 1024 * 1024) return showError('Ukuran file maksimal 2 MB.');

    let proof = null;
    if (file && file.size) {
      proof = { name: file.name, type: file.type, data: await readFile(file) };
    }

    await addHistory(id, stage, note, proof, kind);
    KR.showToast(`Progres disimpan: ${STATUS[stage].label}`, 'success');
    openDetail(id);
    renderView();
  }

  function closeAdminModal() {
    const modal = $('#admModal');
    if (modal) modal.hidden = true;
    document.body.style.overflow = '';
    ui.detailId = null;
    ui.editingId = null;
  }

  /* ---------- AKSI BOOKING ---------- */
  async function addHistory(id, stage, note, proof = null, kind = 'Catatan Progres', dueDays = null) {
    await KR.addHistory(id, { stage, note: note || '', kind, proof, dueDays });
    return true;
  }

  async function advance(id) {
    const a = KR.getAppointments().find((x) => x.id === id);
    if (!a) return;
    const next = nextStage(a.status);
    if (!next) return;
    await addHistory(id, next, a.status === 'pending' ? 'Booking dikonfirmasi oleh admin' : `Tahap diperbarui ke ${STATUS[next].label}`);
    KR.showToast(`Status diubah menjadi ${STATUS[next].label}.`, 'success');
    renderView();
  }

  async function cancelBooking(id) {
    if (!window.confirm('Batalkan booking ini?')) return;
    await addHistory(id, 'cancelled', 'Dibatalkan oleh admin');
    KR.showToast('Booking dibatalkan.', 'info');
    renderView();
  }

  async function deleteBooking(id) {
    if (!window.confirm('Hapus booking ini secara permanen?')) return;
    await KR.deleteAppointment(id);
    KR.showToast('Booking dihapus.', 'info');
    renderView();
  }

  /* ---------- SERVICES (CRUD) ---------- */
  // Gaya kartu untuk layanan baru (dipilih bergantian)
  const SERVICE_THEMES = [
    { color: '#eff6ff', accent: '#2563eb', icon: 'M4 6h16M4 12h16M4 18h10' },
    { color: '#ecfdf5', accent: '#10b981', icon: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16' },
    { color: '#fdf2f8', accent: '#ec4899', icon: 'M20 11a8 8 0 0 0-14.9-3M4 13a8 8 0 0 0 14.9 3M20 4v4h-4M4 20v-4h4' },
    { color: '#fffbeb', accent: '#f59e0b', icon: 'M16 11a3 3 0 1 0-6 0 3 3 0 0 0 6 0zM4 21a6 6 0 0 1 12 0M17 4a3 3 0 0 1 0 6M20 21a6 6 0 0 0-3-5' }
  ];

  // Kartu layanan seperti di Home (kondisi awal, belum dibuka)
  function servicePreview(s) {
    return `
      <div class="service-card">
        <div class="service-visual">
          ${KR.serviceImage(s) ? `<img class="service-photo" src="${KR.serviceImage(s)}" alt="${esc(s.title)}" />` : `<div class="service-icon" style="color:${s.accent}">${serviceIcon(s, 30)}</div>`}
        </div>
        <div class="service-body">
          <h3>${esc(s.title)}</h3>
        </div>
      </div>`;
  }

  function servicesView() {
    const services = KR.getServices();
    const appts = KR.getAppointments();
    const section = KR.getBuildSection();
    return `
      <div class="adm-page-head">
        <div><h1>Services</h1><p>Atur isi bagian "What would you like to build today?" di halaman Home: judul, deskripsi, dan kartu layanannya.</p></div>
        <div class="adm-head-actions">
          <button type="button" class="btn btn-light" data-reset-services>Reset ke default</button>
          <button type="button" class="btn btn-primary" data-add-service>+ Tambah Layanan</button>
        </div>
      </div>

      <div class="adm-card">
        <div class="adm-card-head"><h3>Judul &amp; Deskripsi Bagian</h3></div>
        <form id="sectionForm" class="adm-form">
          <label>Judul bagian
            <input name="title" value="${esc(section.title)}" required />
          </label>
          <label>Deskripsi bagian
            <textarea name="subtitle" rows="3" required>${esc(section.subtitle)}</textarea>
          </label>
          <p class="adm-form-error" id="sectionError" hidden></p>
          <div class="adm-form-actions">
            <button type="submit" class="btn btn-primary">Simpan judul &amp; deskripsi</button>
          </div>
        </form>
      </div>

      <div class="adm-card adm-build-preview">
        <div class="adm-build-head">
          <h2 class="section-title">${esc(section.title)}</h2>
          <p class="section-sub">${esc(section.subtitle)}</p>
        </div>
        ${services.length ? `
        <div class="adm-preview-grid">
          ${services.map((s) => `
            <div class="adm-preview-item">
              ${servicePreview(s)}
              <p class="adm-card-desc">${esc(s.longDesc || s.desc)}</p>
              <small class="adm-sub">${appts.filter((a) => a.service === s.id).length} booking</small>
              <div class="adm-actions">
                <button type="button" class="adm-btn ok" data-edit-service="${esc(s.id)}">Edit</button>
                <button type="button" class="adm-btn danger" data-delete-service="${esc(s.id)}">Hapus</button>
              </div>
            </div>`).join('')}
        </div>` : `<div class="adm-empty">Belum ada layanan. Klik "+ Tambah Layanan" untuk membuat yang baru.</div>`}
      </div>`;
  }

  async function saveSection(form) {
    const data = Object.fromEntries(new FormData(form).entries());
    const title = data.title.trim();
    const subtitle = data.subtitle.trim();
    if (!title || !subtitle) {
      const err = $('#sectionError');
      err.textContent = 'Judul dan deskripsi bagian wajib diisi.';
      err.hidden = false;
      return;
    }
    await KR.saveBuildSection({ title, subtitle });
    KR.showToast('Judul & deskripsi bagian diperbarui.', 'success');
    renderView();
  }

  // id = null berarti tambah layanan baru
  function openServiceEditor(id) {
    const existing = id ? KR.getServices().find((x) => x.id === id) : null;
    if (id && !existing) return;
    const s = existing || { title: '', longDesc: '' };
    ui.editingId = id;

    const card = $('#admModalCard');
    card.className = 'modal-card adm-modal-card';
    card.innerHTML = `
      <div class="adm-modal-head">
        <h3>${existing ? `Edit: ${esc(existing.title)}` : 'Tambah Layanan Baru'}</h3>
        <button type="button" class="modal-close" data-close-adm aria-label="Tutup">&times;</button>
      </div>
      <form id="svcForm" class="adm-form">
        <label>Judul layanan
          <input name="title" value="${esc(s.title)}" placeholder="Contoh: Product Designs & UI/UX" required />
        </label>
        <div class="adm-photo-field">
          <span>Foto layanan (opsional, maks. 5 MB)</span>
          ${s.image ? `<img class="adm-photo-thumb" src="${s.image}" alt="" />` : ''}
          <input type="file" name="photo" accept="image/*" />
          ${s.image ? `<label class="adm-check"><input type="checkbox" name="removePhoto" /> Hapus foto</label>` : ''}
        </div>
        <label>Deskripsi (yang tampil saat kartu dibuka)
          <textarea name="longDesc" rows="5" required>${esc(s.longDesc || '')}</textarea>
        </label>
        <p class="adm-form-error" id="svcError" hidden></p>
        <div class="adm-form-actions">
          <button type="button" class="btn btn-light" data-close-adm>Batal</button>
          <button type="submit" class="btn btn-primary">${existing ? 'Simpan perubahan' : 'Tambah layanan'}</button>
        </div>
      </form>`;

    $('#admModal').hidden = false;
    document.body.style.overflow = 'hidden';
  }

  // Memperkecil foto supaya ringan disimpan di browser
  function resizeImage(file, maxSize = 800) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Foto tidak bisa dibaca.'));
      };
      img.src = url;
    });
  }

  async function saveService(form) {
    const data = Object.fromEntries(new FormData(form).entries());
    const title = data.title.trim();
    const longDesc = data.longDesc.trim();
    const err = $('#svcError');

    if (!title || !longDesc) {
      err.textContent = 'Judul dan deskripsi wajib diisi.';
      err.hidden = false;
      return;
    }

    const current = ui.editingId ? KR.getServices().find((s) => s.id === ui.editingId) : null;

    // Foto: pertahankan yang lama, hapus jika dicentang, atau ganti dengan yang baru
    let image = current ? (current.image || '') : '';
    if (form.elements.removePhoto && form.elements.removePhoto.checked) image = '';

    const file = form.elements.photo ? form.elements.photo.files[0] : null;
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        err.textContent = 'Foto maksimal 5 MB.';
        err.hidden = false;
        return;
      }
      try {
        image = await resizeImage(file);
      } catch (e) {
        err.textContent = e.message;
        err.hidden = false;
        return;
      }
    }

    try {
      if (current) {
        await KR.updateService(current.id, {
          ...current,
          title,
          longDesc,
          desc: current.desc || longDesc,
          image
        });
        KR.showToast('Layanan berhasil diperbarui.', 'success');
      } else {
        const theme = SERVICE_THEMES[KR.getServices().length % SERVICE_THEMES.length];
        await KR.createService({
          title,
          desc: longDesc,
          longDesc,
          image,
          features: [],
          duration: '',
          price: '',
          color: theme.color,
          accent: theme.accent,
          icon: theme.icon
        });
        KR.showToast('Layanan baru berhasil ditambahkan.', 'success');
      }
    } catch (error) {
      err.textContent = error.message;
      err.hidden = false;
      return;
    }

    closeAdminModal();
    renderView();
  }

  async function deleteService(id) {
    const svc = KR.getServices().find((x) => x.id === id);
    if (!svc) return;
    const n = KR.getAppointments().filter((a) => a.service === id).length;
    const note = n ? ` Booking lama (${n}) tetap tersimpan tanpa nama layanan.` : '';
    if (!window.confirm(`Hapus layanan "${svc.title}"?${note}`)) return;
    await KR.deleteService(id);
    KR.showToast('Layanan dihapus.', 'info');
    renderView();
  }

  /* ---------- CLIENTS ---------- */
  function clientsView() {
    const appts = KR.getAppointments();
    const users = clients();
    const rows = users.map((u) => {
      const mine = appts.filter((a) => a.userId === u.username);
      const last = mine.map((a) => a.date).sort().pop();
      return `
        <tr>
          <td><div class="adm-person"><span class="adm-avatar sm">${esc(u.username.charAt(0).toUpperCase())}</span><strong>${esc(u.username)}</strong></div></td>
          <td>${esc(u.email)}</td>
          <td>${mine.length}</td>
          <td>${last ? formatShort(last) : '-'}</td>
          <td><button type="button" class="adm-btn ok" data-recap="${esc(u.username)}">Rekap</button></td>
        </tr>`;
    }).join('');

    return `
      <div class="adm-page-head">
        <div><h1>Clients</h1><p>Daftar akun klien. Klik Rekap untuk melihat semua bukti dan laporan milik klien tersebut.</p></div>
      </div>
      <div class="adm-card">
        ${users.length ? `
          <div class="adm-table-wrap">
            <table class="adm-table">
              <thead><tr><th>Username</th><th>Email</th><th>Total Booking</th><th>Booking Terakhir</th><th>Aksi</th></tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>` : `<div class="adm-empty">Belum ada klien yang mendaftar.</div>`}
      </div>`;
  }

  /* ---------- REKAP PER KLIEN ---------- */
  function clientBookings(username) {
    return KR.getAppointments()
      .filter((a) => a.userId === username)
      .sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));
  }

  function openClientRecap(username) {
    const user = KR.getUsers().find((u) => u.username === username);
    if (!user) return;

    const list = clientBookings(username);
    const files = [];
    list.forEach((a) => a.history.forEach((h) => { if (h.proof) files.push({ a, h }); }));
    files.sort((x, y) => y.h.at.localeCompare(x.h.at));

    const count = (fn) => list.filter(fn).length;
    const totalNotes = list.reduce((n, a) => n + a.history.length, 0);

    const bookingRows = list.map((a) => {
      const svc = svcOf(a.service);
      return `
        <tr>
          <td>${svc ? esc(svc.title) : '-'}</td>
          <td>${formatShort(a.date)}, ${a.time} WIB</td>
          <td>${badge(a.status)}</td>
          <td>${fmtDateTime(lastEntry(a).at)}</td>
          <td><button type="button" class="adm-btn" data-detail="${esc(a.id)}">Detail</button></td>
        </tr>`;
    }).join('');

    const fileItems = files.map(({ a, h }) => {
      const svc = svcOf(a.service);
      const stageLabel = STATUS[h.stage] ? STATUS[h.stage].label : h.stage;
      return `
        <li class="adm-file-item">
          <div class="adm-file-meta">
            <strong>${esc(h.proof.name)}</strong>
            <span class="adm-kind">${esc(h.kind || 'Dokumen')}</span>
            <small class="adm-sub">${svc ? esc(svc.title) : '-'} · ${formatShort(a.date)} · tahap ${esc(stageLabel)} · ${fmtDateTime(h.at)}</small>
            ${h.note ? `<p>${esc(h.note)}</p>` : ''}
          </div>
          <div>${proofHtml(h.proof)}</div>
        </li>`;
    }).join('');

    const history = list.map((a) => {
      const svc = svcOf(a.service);
      const items = a.history.map((h) => `
        <li class="adm-tl-item">
          <span class="adm-tl-dot ${STATUS[h.stage] ? STATUS[h.stage].cls : ''}"></span>
          <div class="adm-tl-body">
            <div class="adm-tl-top">
              <strong>${STATUS[h.stage] ? esc(STATUS[h.stage].label) : esc(h.stage)}</strong>
              ${h.kind ? `<span class="adm-kind">${esc(h.kind)}</span>` : ''}
              <small>${fmtDateTime(h.at)}</small>
            </div>
            ${h.note ? `<p>${esc(h.note)}</p>` : ''}
            ${h.proof ? proofHtml(h.proof) : ''}
          </div>
        </li>`).join('');
      return `
        <div class="adm-recap-booking">
          <h5>${svc ? esc(svc.title) : '-'} <span class="adm-sub">${formatShort(a.date)}, ${a.time} WIB</span></h5>
          <ol class="adm-timeline">${items}</ol>
        </div>`;
    }).join('');

    const card = $('#admModalCard');
    card.className = 'modal-card adm-modal-card wide';
    card.innerHTML = `
      <div class="adm-modal-head">
        <h3>Rekap Klien</h3>
        <button type="button" class="modal-close" data-close-adm aria-label="Tutup">&times;</button>
      </div>

      <div class="adm-detail-grid">
        <div class="adm-info"><small>Klien</small><strong>${esc(user.username)}</strong><span>${esc(user.email)}</span></div>
        <div class="adm-info"><small>Ringkasan Booking</small><strong>${list.length} booking</strong><span>${count((a) => a.status === 'done')} selesai · ${count(isProgress)} sedang berjalan · ${count((a) => a.status === 'pending')} menunggu</span></div>
        <div class="adm-info"><small>Bukti & Laporan</small><strong>${files.length} file</strong><span>Semua file yang diunggah admin untuk klien ini</span></div>
        <div class="adm-info"><small>Catatan Progres</small><strong>${totalNotes} catatan</strong><span>Dari seluruh booking klien</span></div>
      </div>

      <div class="adm-block">
        <h4>Daftar Booking</h4>
        ${list.length ? `
          <div class="adm-table-wrap">
            <table class="adm-table">
              <thead><tr><th>Layanan</th><th>Jadwal</th><th>Status</th><th>Update Terakhir</th><th>Aksi</th></tr></thead>
              <tbody>${bookingRows}</tbody>
            </table>
          </div>` : `<div class="adm-empty">Klien ini belum punya booking.</div>`}
      </div>

      <div class="adm-block">
        <h4>Semua Bukti &amp; Laporan (${files.length})</h4>
        ${files.length ? `<ul class="adm-file-list">${fileItems}</ul>` : `<div class="adm-empty">Belum ada file yang diunggah untuk klien ini.</div>`}
      </div>

      <div class="adm-block">
        <h4>Riwayat Lengkap per Booking</h4>
        ${history || `<div class="adm-empty">Belum ada riwayat.</div>`}
      </div>

      <div class="adm-form-actions">
        <button type="button" class="btn btn-outline" data-client-export="${esc(username)}">Export Rekap Klien (CSV)</button>
        <button type="button" class="btn btn-light" data-close-adm>Tutup</button>
      </div>`;

    $('#admModal').hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function downloadCsv(filename, header, rows) {
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    KR.showToast('File CSV sedang diunduh.', 'success');
  }

  function exportClientCsv(username) {
    const list = clientBookings(username);
    const header = ['Akun Klien', 'Nama di Booking', 'Email', 'Layanan', 'Tanggal Konsultasi', 'Jam', 'Tahap', 'Tanggal Update', 'Jenis Laporan', 'Keterangan', 'Nama File'];
    const rows = [];
    list.forEach((a) => {
      const svc = svcOf(a.service);
      a.history.forEach((h) => {
        rows.push([
          a.userId,
          a.name,
          a.email || '',
          svc ? svc.title : '',
          formatShort(a.date),
          a.time,
          STATUS[h.stage] ? STATUS[h.stage].label : h.stage,
          fmtDateTime(h.at),
          h.kind || '',
          h.note || '',
          h.proof ? h.proof.name : ''
        ]);
      });
    });
    downloadCsv(`rekap-klien-${username}-${KR.toISO(new Date())}.csv`, header, rows);
  }

  /* ---------- JADWAL (JAM DITUTUP) ---------- */
  const SLOT_LIST = ['09:00', '10:00', '11:00', '13:00', '14:00', '15:00', '16:00'];

  function ensureAv() {
    if (!ui.avMonth) {
      const t = todayDate();
      ui.avMonth = new Date(t.getFullYear(), t.getMonth(), 1);
      ui.avDate = KR.toISO(t);
    }
    loadAdminAv();
  }

  function loadAdminAv() {
    const y = ui.avMonth.getFullYear();
    const m = ui.avMonth.getMonth();
    const from = KR.toISO(new Date(y, m, 1));
    const to = KR.toISO(new Date(y, m + 1, 0));
    return KR.loadAvailability(from, to)
      .then(() => renderView())
      .catch((e) => KR.showToast(e.message, 'error'));
  }

  function availabilityView() {
    if (!ui.avMonth) return '';
    const y = ui.avMonth.getFullYear();
    const m = ui.avMonth.getMonth();
    const today = todayDate();
    const offset = KR.mondayIndex(new Date(y, m, 1));
    const days = new Date(y, m + 1, 0).getDate();

    let cells = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => `<span class="cal-head">${d}</span>`).join('');
    for (let i = 0; i < offset; i++) cells += '<span></span>';
    for (let d = 1; d <= days; d++) {
      const date = new Date(y, m, d);
      const iso = KR.toISO(date);
      const hasBlock = (KR.cache.blocked[iso] || []).length > 0;
      const classes = ['cal-day'];
      if (iso === ui.avDate) classes.push('selected');
      if (hasBlock) classes.push('has-block');
      cells += `<button type="button" class="${classes.join(' ')}" data-av-day="${iso}" ${date < today ? 'disabled' : ''}>${d}${hasBlock ? '<i></i>' : ''}</button>`;
    }

    const blockedToday = KR.cache.blocked[ui.avDate] || [];
    const slots = SLOT_LIST.map((t) => {
      const booked = KR.getAppointments().some((a) => a.date === ui.avDate && a.time === t && a.status !== 'cancelled');
      const isBlocked = blockedToday.includes(t);
      const cls = booked ? 'booked' : isBlocked ? 'blocked' : 'open';
      const label = booked ? 'Dibooking' : isBlocked ? 'Ditutup' : 'Buka';
      return `<button type="button" class="av-slot ${cls}" data-av-slot="${t}" ${booked ? 'disabled' : ''}>
                <strong>${t}</strong><small>${label}</small>
              </button>`;
    }).join('');

    return `
      <div class="adm-page-head">
        <div><h1>Jadwal Konsultasi</h1><p>Pilih tanggal, lalu klik jam untuk menutup atau membukanya. Jam yang sudah dibooking tidak bisa diubah.</p></div>
      </div>
      <div class="adm-av-grid">
        <div class="adm-card">
          <div class="cal-header">
            <button type="button" class="icon-btn" data-av-month="-1" aria-label="Bulan sebelumnya">&#8249;</button>
            <strong>${KR.MONTHS[m]} ${y}</strong>
            <button type="button" class="icon-btn" data-av-month="1" aria-label="Bulan berikutnya">&#8250;</button>
          </div>
          <div class="calendar-grid">${cells}</div>
        </div>
        <div class="adm-card">
          <div class="adm-card-head"><h3>${KR.formatLong(ui.avDate)}</h3></div>
          <div class="av-slots">${slots}</div>
          <div class="adm-form-actions">
            <button type="button" class="btn btn-light" data-av-all="block">Tutup semua jam</button>
            <button type="button" class="btn btn-primary" data-av-all="open">Buka semua jam</button>
          </div>
        </div>
      </div>`;
  }

  async function toggleSlot(time) {
    const isBlocked = (KR.cache.blocked[ui.avDate] || []).includes(time);
    try {
      await KR.setAvailability(ui.avDate, [time], !isBlocked);
      await KR.loadAvailability(ui.avDate, ui.avDate);
      renderView();
    } catch (e) {
      KR.showToast(e.message, 'error');
    }
  }

  async function setDayBlocked(blocked) {
    try {
      await KR.setAvailability(ui.avDate, SLOT_LIST, blocked);
      await KR.loadAvailability(ui.avDate, ui.avDate);
      KR.showToast(blocked ? 'Semua jam ditutup.' : 'Semua jam dibuka.', 'success');
      renderView();
    } catch (e) {
      KR.showToast(e.message, 'error');
    }
  }

  /* ---------- EVENT ---------- */
  function bindOnce() {
    const root = $('#admin-root');
    if (root.dataset.bound) return;
    root.dataset.bound = 'true';

    root.addEventListener('click', async (e) => {
      const viewBtn = e.target.closest('[data-view]');
      if (viewBtn) {
        ui.view = viewBtn.dataset.view;
        ui.query = '';
        if (ui.view === 'availability') ensureAv();
        render();
        return;
      }

      const tab = e.target.closest('[data-status-filter]');
      if (tab) {
        ui.status = tab.dataset.statusFilter;
        renderView();
        return;
      }

      const detail = e.target.closest('[data-detail]');
      if (detail) { openDetail(detail.dataset.detail); return; }

      const dueShift = e.target.closest('[data-due-shift]');
      if (dueShift) {
        await KR.setDeadline(dueShift.dataset.id, { shift: Number(dueShift.dataset.dueShift) });
        KR.showToast('Deadline diperbarui.', 'success');
        openDetail(dueShift.dataset.id);
        renderView();
        return;
      }

      const dueClear = e.target.closest('[data-due-clear]');
      if (dueClear) {
        if (!window.confirm('Hapus deadline booking ini?')) return;
        await KR.setDeadline(dueClear.dataset.id, { days: 0 });
        KR.showToast('Deadline dihapus.', 'info');
        openDetail(dueClear.dataset.id);
        renderView();
        return;
      }

      const adv = e.target.closest('[data-advance]');
      if (adv) { advance(adv.dataset.advance); return; }

      const cancel = e.target.closest('[data-cancel]');
      if (cancel) { cancelBooking(cancel.dataset.cancel); return; }

      const del = e.target.closest('[data-delete]');
      if (del) { deleteBooking(del.dataset.delete); return; }

      if (e.target.closest('[data-export]')) { exportCsv(); return; }

      const recap = e.target.closest('[data-recap]');
      if (recap) { openClientRecap(recap.dataset.recap); return; }

      const clientExp = e.target.closest('[data-client-export]');
      if (clientExp) { exportClientCsv(clientExp.dataset.clientExport); return; }

      const edit = e.target.closest('[data-edit-service]');
      if (edit) { openServiceEditor(edit.dataset.editService); return; }

      if (e.target.closest('[data-add-service]')) { openServiceEditor(null); return; }

      const delSvc = e.target.closest('[data-delete-service]');
      if (delSvc) { deleteService(delSvc.dataset.deleteService); return; }

      if (e.target.closest('[data-reset-services]')) {
        if (!window.confirm('Kembalikan semua layanan ke pengaturan awal?')) return;
        await KR.resetServices(KR.DEFAULT_SERVICES);
        await KR.saveBuildSection(KR.DEFAULT_BUILD);
        KR.showToast('Layanan dikembalikan ke default.', 'info');
        renderView();
        return;
      }

      if (e.target.id === 'admModal' || e.target.closest('[data-close-adm]')) {
        closeAdminModal();
        return;
      }

      const avMonth = e.target.closest('[data-av-month]');
      if (avMonth) {
        ui.avMonth = new Date(ui.avMonth.getFullYear(), ui.avMonth.getMonth() + Number(avMonth.dataset.avMonth), 1);
        loadAdminAv();
        return;
      }

      const avDay = e.target.closest('[data-av-day]');
      if (avDay) {
        ui.avDate = avDay.dataset.avDay;
        renderView();
        return;
      }

      const avSlot = e.target.closest('[data-av-slot]');
      if (avSlot) {
        toggleSlot(avSlot.dataset.avSlot);
        return;
      }

      const avAll = e.target.closest('[data-av-all]');
      if (avAll) {
        setDayBlocked(avAll.dataset.avAll === 'block');
        return;
      }

      if (e.target.closest('[data-logout]')) {
        KR.clearSession();
        KR.refreshAuth();
        KR.showToast('Anda telah logout.', 'info');
        KR.goTo('home');
      }
    });

    root.addEventListener('submit', (e) => {
      if (e.target.id === 'svcForm') {
        e.preventDefault();
        saveService(e.target);
      }
      if (e.target.id === 'dueDateForm') {
        e.preventDefault();
        saveDueDate(e.target);
      }
      if (e.target.id === 'progressForm') {
        e.preventDefault();
        saveProgress(e.target);
      }
      if (e.target.id === 'sectionForm') {
        e.preventDefault();
        saveSection(e.target);
      }
    });

    root.addEventListener('input', (e) => {
      if (e.target.id !== 'admSearch') return;
      ui.query = e.target.value;
      if (ui.view === 'dashboard') {
        ui.view = 'bookings';
        render();
        const input = $('#admSearch');
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      } else {
        renderView();
      }
    });
  }

  KR.Admin = {
    render() {
      bindOnce();
      render();
    }
  };
})();