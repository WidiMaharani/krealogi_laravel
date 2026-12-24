/* =========================================================
   data.js - data bersama, helper, dan penyimpanan (localStorage)
   Dimuat paling pertama, sebelum admin.js dan app.js
   ========================================================= */
(function (global) {
  'use strict';

  const KR = (global.KR = global.KR || {});

  /* ---------- KONFIGURASI ---------- */
  KR.KEYS = {
    users: 'kr_users',
    session: 'kr_session',
    appts: 'kr_appointments',
    services: 'kr_services',
    build: 'kr_build_section'
  };

  // Pengaturan EmailJS (lihat panduan). Isi dengan data dari akun emailjs.com kamu
  KR.EMAIL = {
    serviceId: 'YOUR_SERVICE_ID',
    templateId: 'YOUR_TEMPLATE_ID',
    publicKey: 'YOUR_PUBLIC_KEY',
    adminEmail: '2412501070@student.budiluhur.ac.id'
  };

  KR.WA_NUMBER = '6281290326850';

  // Akun admin demo. Login: username "admin", password "admin123"
  KR.ADMIN_ACCOUNT = { username: 'admin', email: 'admin@krealogi.id', password: 'admin123', role: 'admin' };

  KR.SLOTS = ['09:00', '10:00', '11:00', '13:00', '14:00', '15:00', '16:00'];
  KR.MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  KR.WEEK_SHORT = ['Sn', 'Sl', 'Rb', 'Km', 'Jm', 'Sb', 'Mg'];
  KR.WEEK_FULL = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

  // Tahapan proses booking, dari awal sampai selesai
  KR.STAGES = ['pending', 'waiting_payment', 'paid', 'consult', 'process', 'done'];

  KR.STATUS = {
    pending: { label: 'Menunggu Konfirmasi', cls: 'badge-pending' },
    waiting_payment: { label: 'Menunggu Pembayaran', cls: 'badge-waiting' },
    paid: { label: 'Pembayaran Diterima', cls: 'badge-confirmed' },
    consult: { label: 'Sesi Konsultasi', cls: 'badge-confirmed' },
    process: { label: 'Proses Pembuatan', cls: 'badge-process' },
    done: { label: 'Selesai', cls: 'badge-done' },
    cancelled: { label: 'Dibatalkan', cls: 'badge-cancelled' }
  };

  /* ---------- LAYANAN (bisa diedit admin) ---------- */
  KR.DEFAULT_SERVICES = [
    {
      id: 'design',
      title: 'Product Designs & UI/UX',
      desc: 'Plan the look and flow of your product.',
      longDesc: 'Our product designs combine sleek and innovative aesthetics with tailored functionality, driven by a passionate vision to create a seamless user experience that makes a difference.',
      features: ['Riset kebutuhan pengguna', 'Wireframe dan user flow', 'Desain UI yang konsisten', 'Prototype interaktif siap uji'],
      duration: '60 - 90 menit',
      price: 'Mulai Rp 2.500.000',
      color: '#eff6ff',
      accent: '#2563eb',
      icon: 'M4 20l1-4L16 5l3 3L8 19l-4 1zM14 7l3 3'
    },
    {
      id: 'build',
      title: 'Build Applications',
      desc: 'Scope a mobile, web, or POS app.',
      longDesc: 'Expand your business or reach more audiences through modern, innovative, reliable applications, from mobile, web, and smartwatch, to every smart TV in your customer’s living room.',
      features: ['Analisis kebutuhan dan scope', 'Estimasi waktu dan biaya', 'Pengembangan Android, iOS, dan Web', 'Integrasi POS dan pembayaran'],
      duration: '60 - 90 menit',
      price: 'Mulai Rp 5.000.000',
      color: '#ecfdf5',
      accent: '#10b981',
      icon: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16'
    },
    {
      id: 'modernize',
      title: 'Modernize Applications',
      desc: 'Review and upgrade a legacy system.',
      longDesc: 'Keep your applications updated with the latest trends and technologies to stay relevant in supporting your business with well-architected refactoring, boosted reliability, improved scalability, and enhanced security.',
      features: ['Audit sistem lama (legacy)', 'Rencana migrasi bertahap', 'Peningkatan performa dan keamanan', 'Dokumentasi teknis'],
      duration: '60 - 90 menit',
      price: 'Mulai Rp 3.000.000',
      color: '#fdf2f8',
      accent: '#ec4899',
      icon: 'M20 11a8 8 0 0 0-14.9-3M4 13a8 8 0 0 0 14.9 3M20 4v4h-4M4 20v-4h4'
    },
    {
      id: 'training',
      title: 'Tech Training & Consulting',
      desc: 'Get IT guidance and team training.',
      longDesc: 'Keep your applications updated with the latest trends and technologies to stay relevant in supporting your business with well-architected refactoring, boosted reliability, improved scalability, and enhanced security.',
      features: ['Workshop teknologi', 'Pelatihan tim internal', 'Konsultasi strategi digital', 'Materi dan sertifikat'],
      duration: '60 menit',
      price: 'Mulai Rp 1.500.000',
      color: '#fffbeb',
      accent: '#f59e0b',
      icon: 'M16 11a3 3 0 1 0-6 0 3 3 0 0 0 6 0zM4 21a6 6 0 0 1 12 0M17 4a3 3 0 0 1 0 6M20 21a6 6 0 0 0-3-5'
    }
  ];

  /* ---------- PORTOFOLIO ----------
     image    : screenshot project (assets/portofolio/)
     logo     : logo klien (assets/logo/)
     label    : teks abu-abu di atas judul kartu
     category : kategori untuk filter dropdown
     event    : true jika muncul di filter Event */
  KR.PROJECTS = [
    { id: 1, name: 'Megawe Bapenda', label: 'Attendance', category: 'Finance', platforms: ['Android'], image: 'assets/portofolio/Megawe Bapenda.png', logo: 'BAPENDA LOGO.png' },
    { id: 2, name: 'AOG/MOG Registration', label: 'Gold', category: 'Finance', platforms: ['Web'], image: 'assets/portofolio/AOG Regist.png', logo: 'AOG Registration logo.png' },
    { id: 3, name: 'POS EOA Gold', label: 'Gold', category: 'E-Commerce', platforms: ['Web'], image: 'assets/portofolio/EOA Gold.png', logo: 'EOA GOLD LOGO.png' },
    { id: 4, name: 'Berkah Natura Internasional', label: 'POS', category: 'E-Commerce', platforms: ['Web'], image: 'assets/portofolio/Berkah Natura.png', logo: 'Berkah Natura Logo.png' },
    { id: 5, name: 'POS Dimitry Astra', label: 'POS', category: 'E-Commerce', platforms: ['Android', 'iOS', 'Web'], image: 'assets/portofolio/POS Dimitry.png', logo: 'ASTRA LOGO.png' },
    { id: 6, name: 'Salam Kurban', label: 'Farm', category: 'Lifestyle', platforms: ['Android', 'Web'], image: 'assets/portofolio/Salam Kurban.png', logo: 'salam_kurban logo.png' },
    { id: 7, name: 'Amazing Riyadhoh', label: 'Muslim App', category: 'Lifestyle', platforms: ['Android', 'iOS', 'Web'], image: 'assets/portofolio/Amazing Riyadhoh.png', logo: 'AmazingRiyadhoh-logo.png' },
    { id: 8, name: 'TVRI - PPID & JDIH', label: 'Government', category: 'Streaming', platforms: ['Web'], image: 'assets/portofolio/TVRI.png', logo: 'tvri logo.png' },
    { id: 9, name: 'EOA Water', label: 'Water', category: 'Lifestyle', platforms: ['Web'], image: 'assets/portofolio/EOA Water.png', logo: '' },
    { id: 10, name: 'EOA Events', label: 'Event', category: 'Streaming', platforms: ['Web'], image: 'assets/portofolio/EOA Event.png', logo: 'Logo_EOA-Events_Blue.png', event: true },
    { id: 11, name: 'Ngampoz', label: 'E-Catalog', category: 'Streaming', platforms: ['Android', 'iOS', 'Web'], image: 'assets/portofolio/Ngampooz.png', logo: 'NGAMPOOZ LOGO.png' },
    { id: 12, name: 'EOA Gold Scanner', label: 'Gold', category: 'E-Commerce', platforms: ['Android', 'Web'], image: 'assets/portofolio/EOA Gold Scanner.png', logo: 'gold_scanner logo.png' },
  ];

  KR.CATEGORIES = [
    { value: 'All', label: 'All Category' },
    { value: 'E-Commerce', label: 'E-Commerce' },
    { value: 'Finance', label: 'Finance' },
    { value: 'Lifestyle', label: 'Lifestyle' },
    { value: 'Streaming', label: 'Streaming' },
  ];

  KR.CATEGORY_COLORS = {};

  /* ---------- LOGO KLIEN (Trusted by happy clients) ----------
     PARTNER_ROWS: jumlah logo per baris, sesuai desain (7 lalu 6) */
  KR.PARTNERS = [
    { name: 'Astra', file: 'ASTRA LOGO.png' },
    { name: 'Adi', file: 'adi logo.png' },
    { name: 'Bapenda', file: 'BAPENDA LOGO.png' },
    { name: 'Beelife Indonesia', file: 'Berkah Natura Logo.png' },
    { name: 'EOA Gold', file: 'EOA GOLD LOGO.png' },
    { name: 'EOA Tech', file: 'EOA-TECH LOGO.png' },
    { name: 'Ngampoz', file: 'NGAMPOOZ LOGO.png' },
    { name: 'Peduli', file: 'PEDULI LOGO.png' },
    { name: 'PPA', file: 'PPA LOGO.png' },
    { name: 'PUPR', file: 'pupr logo.png' },
    { name: 'Salam Kurban', file: 'salam_kurban logo.png' },
    { name: 'Tempo', file: 'TEMPO LOGO.png' },
    { name: 'TVRI', file: 'tvri logo.png' },
  ];
  KR.PARTNER_ROWS = [7, 6];

  /* ---------- FOTO EVENT (filter Event) ---------- */
  KR.EVENTS = [
    { image: 'assets/event/event-1.png', alt: 'DSF' },
    { image: 'assets/event/event-2.png', alt: 'Pembacaan Surat-surat Kartini' },
    { image: 'assets/event/event-3.png', alt: 'The 16th International Night 2017' },
    { image: 'assets/event/event-4.png', alt: 'Produksi studio' },
    { image: 'assets/event/event-5.png', alt: 'Sosialisasi BI' },
    { image: 'assets/event/event-6.png', alt: 'Digital Business Conference' },
  ];

  /* ---------- GAMBAR LAYANAN (dipakai jika kolom image di database kosong) ---------- */
  KR.SERVICE_IMAGE = {
    design: 'assets/Product Designs.png',
    build: 'assets/Build App.png',
    modernize: 'assets/Modernize App.png',
    training: 'assets/Tech Training.png',
  };
  KR.serviceImage = (s) => s.image || KR.SERVICE_IMAGE[s.id] || '';

  KR.STATS = [
    { value: 25, suffix: '+', label: 'Projects', note: 'Projects we have delivered with outstanding results.' },
    { value: 70, suffix: '%', label: 'Retention', note: 'Our clients keep coming back for our brilliant work.' },
    { value: 4.5, suffix: '+', decimals: 1, label: 'Stars', note: 'Average ratings on App Store and Google Play Store.' },
    { value: 100, suffix: 'K+', label: 'Downloads', note: 'Total downloads of all our developed mobile applications.' },
    { value: 20, suffix: '+', label: 'Clients', note: 'Awesome clients who have collaborated with us.' }
  ];

  /* ---------- HELPER UMUM ---------- */
  KR.$ = (sel, root = document) => root.querySelector(sel);
  KR.$$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  KR.escapeHTML = (value) => String(value).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);

  KR.pad = (n) => String(n).padStart(2, '0');
  KR.toISO = (d) => `${d.getFullYear()}-${KR.pad(d.getMonth() + 1)}-${KR.pad(d.getDate())}`;
  KR.parseISO = (iso) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
  };
  KR.todayDate = () => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  };
  KR.mondayIndex = (d) => (d.getDay() + 6) % 7;

  KR.formatLong = (iso) => {
    const d = KR.parseISO(iso);
    return `${KR.WEEK_FULL[KR.mondayIndex(d)]}, ${d.getDate()} ${KR.MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  };

  KR.formatShort = (iso) => {
    const d = KR.parseISO(iso);
    return `${d.getDate()} ${KR.MONTHS[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
  };

  KR.serviceIcon = (service, size = 24) =>
    `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${service.icon}"/></svg>`;

  KR.showToast = (message, type = 'info') => {
    const el = KR.$('#toast');
    if (!el) return;
    el.textContent = message;
    el.className = `toast show ${type}`;
    clearTimeout(KR._toastTimer);
    KR._toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  };

  /* ---------- DATA: API PHP + MySQL ----------
     Semua data (akun, layanan, booking, riwayat, bukti, judul Home)
     disimpan di database lewat api/index.php.
     Data dimuat sekali saat halaman dibuka (cache), sehingga fungsi
     getter tetap sinkron. Fungsi tulis mengirim ke server lalu memuat ulang cache. */

  KR.DEFAULT_BUILD = {
    title: 'What would you like to build today?',
    subtitle: 'A highly-experienced product engineering team and a modern and battle-tested approach will empower you to create innovative applications that customers love.'
  };

  KR.cache = { session: null, services: null, build: null, appointments: [], users: [], blocked: {} };

  /* ----- Jadwal: jam yang ditutup admin ----- */
  KR.loadAvailability = async (from, to) => {
    const r = await KR.api('GET', 'availability', { from, to });
    Object.keys(KR.cache.blocked)
      .filter((d) => d >= from && d <= to)
      .forEach((d) => { delete KR.cache.blocked[d]; });
    r.items.forEach((it) => {
      (KR.cache.blocked[it.date] = KR.cache.blocked[it.date] || []).push(it.time);
    });
  };
  KR.isBlocked = (date, time) => (KR.cache.blocked[date] || []).includes(time);
  KR.setAvailability = async (date, times, blocked) => {
    await KR.api('POST', 'availability', {}, { date, times, blocked });
  };

  KR.api = async (method, route, params = {}, body) => {
    const qs = new URLSearchParams({ r: route, ...params }).toString();
    const res = await fetch(`api/index.php?${qs}`, {
      method,
      credentials: 'same-origin',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    let json = {};
    try {
      json = await res.json();
    } catch (e) {
      throw new Error('Server tidak merespons. Pastikan XAMPP (Apache & MySQL) berjalan dan website dibuka lewat http://localhost/...');
    }
    if (!res.ok) throw new Error(json.error || `Permintaan gagal (${res.status}).`);
    return json;
  };

  /* ----- Memuat data ----- */
  KR.refreshSession = async () => {
    KR.cache.session = (await KR.api('GET', 'auth', { a: 'me' })).user || null;
  };
  KR.refreshServices = async () => {
    KR.cache.services = (await KR.api('GET', 'services')).items;
  };
  KR.refreshBuild = async () => {
    KR.cache.build = await KR.api('GET', 'build');
  };
  KR.refreshAppointments = async () => {
    KR.cache.appointments = (await KR.api('GET', 'appointments')).items;
  };
  KR.refreshUsers = async () => {
    KR.cache.users = KR.cache.session && KR.cache.session.role === 'admin'
      ? (await KR.api('GET', 'users')).items
      : [];
  };
  KR.refresh = async () => {
    await Promise.all([KR.refreshServices(), KR.refreshBuild(), KR.refreshAppointments(), KR.refreshUsers()]);
  };
  KR.load = async () => {
    await KR.refreshSession();
    await KR.refresh();
  };

  /* ----- Pembaca (sinkron, dari cache) ----- */
  KR.getSession = () => KR.cache.session;
  KR.setSession = (user) => {
    KR.cache.session = { username: user.username, email: user.email, role: user.role || 'user' };
  };
  KR.clearSession = () => {
    KR.cache.session = null;
    KR.cache.users = [];
    KR.cache.appointments = [];
    return KR.api('POST', 'auth', { a: 'logout' }).catch(() => {});
  };
  KR.getUsers = () => KR.cache.users;
  KR.getServices = () => KR.cache.services || KR.DEFAULT_SERVICES;
  KR.getBuildSection = () => KR.cache.build || KR.DEFAULT_BUILD;
  KR.getAppointments = () => KR.cache.appointments;

  /* ----- Akun ----- */
  KR.register = async (data) => {
    const r = await KR.api('POST', 'auth', { a: 'register' }, data);
    KR.cache.session = r.user;
    await KR.refresh();
    return r.user;
  };
  KR.login = async (identifier, password) => {
    const r = await KR.api('POST', 'auth', { a: 'login' }, { identifier, password });
    KR.cache.session = r.user;
    await KR.refresh();
    return r.user;
  };
  KR.googleLogin = async () => {
    const r = await KR.api('POST', 'auth', { a: 'google' }, {});
    KR.cache.session = r.user;
    await KR.refresh();
    return r.user;
  };

  /* ----- Lupa & ganti password ----- */
  KR.requestReset = async (email) => {
    await KR.api('POST', 'auth', { a: 'reset_request' }, { email });
  };
  KR.confirmReset = async (email, code, password) => {
    await KR.api('POST', 'auth', { a: 'reset_confirm' }, { email, code, password });
  };
  KR.changePassword = async (current, password) => {
    await KR.api('POST', 'auth', { a: 'change_password' }, { current, password });
  };

  /* ----- Booking, riwayat, dan bukti ----- */
  KR.createAppointment = async (data) => {
    await KR.api('POST', 'appointments', {}, data);
    await KR.refreshAppointments();
  };
  KR.addHistory = async (id, entry) => {
    await KR.api('POST', 'appointments', { id, sub: 'history' }, entry);
    await KR.refreshAppointments();
  };
  KR.setDeadline = async (id, payload) => {
    await KR.api('POST', 'appointments', { id, sub: 'deadline' }, payload);
    await KR.refreshAppointments();
  };
  KR.deleteAppointment = async (id) => {
    await KR.api('DELETE', 'appointments', { id });
    await KR.refreshAppointments();
  };

  /* ----- Layanan & judul bagian Home ----- */
  KR.createService = async (data) => {
    await KR.api('POST', 'services', {}, data);
    await KR.refreshServices();
  };
  KR.updateService = async (id, data) => {
    await KR.api('PUT', 'services', { id }, data);
    await KR.refreshServices();
  };
  KR.deleteService = async (id) => {
    await KR.api('DELETE', 'services', { id });
    await KR.refreshServices();
  };
  KR.resetServices = async (items) => {
    await KR.api('POST', 'services', { sub: 'reset' }, { items });
    await KR.refreshServices();
  };
  KR.saveBuildSection = async (value) => {
    await KR.api('PUT', 'build', {}, value);
    await KR.refreshBuild();
  };

  // Error dari server tampil sebagai notifikasi
  window.addEventListener('unhandledrejection', (e) => {
    KR.showToast((e.reason && e.reason.message) || 'Terjadi kesalahan.', 'error');
  });

  global.KR = KR;
})(window);