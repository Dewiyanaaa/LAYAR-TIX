// ══════════════════════════════════════════════════════════════
//  LayarTix – Shared Data & Utility Layer
//  Digunakan oleh semua halaman via <script src="../../data.js">
// ══════════════════════════════════════════════════════════════

const LT = {

  // ── CITIES ──────────────────────────────────────────────────
  cities: [
    'Ambon', 'Balikpapan', 'Banda Aceh', 'Bandar Lampung', 'Bandung', 'Banjarmasin', 'Batam',
    'Bekasi', 'Binjai', 'Bitung', 'Bogor', 'Cirebon', 'Denpasar', 'Depok', 'Gorontalo',
    'Jakarta Barat', 'Jakarta Pusat', 'Jakarta Selatan', 'Jakarta Timur', 'Jakarta Utara',
    'Jayapura', 'Kediri', 'Kendari', 'Kupang', 'Langsa', 'Lhokseumawe', 'Makassar', 'Malang',
    'Manado', 'Mataram', 'Medan', 'Merauke', 'Padang', 'Palembang', 'Palu', 'Pekanbaru',
    'Pematangsiantar', 'Pontianak', 'Samarinda', 'Semarang', 'Solo', 'Sorong', 'Surabaya',
    'Tangerang', 'Tasikmalaya', 'Tebing Tinggi', 'Ternate', 'Timika', 'Yogyakarta'
  ],

  // ── INDONESIAN TIMEZONE HELPER ─────────────────────────────
  getCityTimeZone: function (city) {
    if (!city) return 'WIB';
    const c = city.trim().toLowerCase();
    const witaCities = [
      'makassar', 'denpasar', 'balikpapan', 'samarinda', 'manado',
      'banjarmasin', 'palu', 'kendari', 'mataram', 'kupang', 'gorontalo', 'bitung',
      'singkawang', 'palangkaraya', 'tarakan', 'banjarbaru', 'bontang'
    ];
    const witCities = [
      'ambon', 'jayapura', 'sorong', 'merauke', 'timika', 'ternate', 'manokwari', 'biak'
    ];
    if (witaCities.some(function (x) { return c.includes(x); })) return 'WITA';
    if (witCities.some(function (x) { return c.includes(x); })) return 'WIT';
    return 'WIB';
  },

  getCityOffsetHours: function (city) {
    const tz = this.getCityTimeZone(city);
    if (tz === 'WIT') return 9;
    if (tz === 'WITA') return 8;
    return 7;
  },

  getCityTimeZoneId: function (city) {
    const tz = this.getCityTimeZone(city);
    if (tz === 'WIT') return 'Asia/Jayapura';
    if (tz === 'WITA') return 'Asia/Makassar';
    return 'Asia/Jakarta';
  },

  /**
   * Mengembalikan objek tanggal/waktu saat ini yang diselaraskan dengan waktu lokal kota bioskop
   */
  getCityNow: function (city) {
    const tzId = this.getCityTimeZoneId(city);
    try {
      const now = new Date();
      // Dapatkan string ISO di timezone target menggunakan Intl
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: tzId,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      });
      const parts = formatter.formatToParts(now);
      const map = {};
      parts.forEach(p => { map[p.type] = p.value; });
      const year = map.year;
      const month = map.month;
      const day = map.day;
      let hour = map.hour === '24' ? '00' : map.hour;
      const minute = map.minute;
      const second = map.second;

      const dateStr = `${year}-${month}-${day}`;
      const timeStr = `${hour}:${minute}`;
      return {
        dateStr,
        timeStr,
        fullFormatted: `${timeStr} ${this.getCityTimeZone(city)}`,
        dateObj: new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}`)
  };
    } catch (e) {
      // Fallback manual offset UTC
      const nowUtc = Date.now() + (new Date().getTimezoneOffset() * 60000);
      const offset = this.getCityOffsetHours(city);
      const localDate = new Date(nowUtc + (offset * 3600000));
      const y = localDate.getFullYear();
      const m = String(localDate.getMonth() + 1).padStart(2, '0');
      const d = String(localDate.getDate()).padStart(2, '0');
      const h = String(localDate.getHours()).padStart(2, '0');
      const mi = String(localDate.getMinutes()).padStart(2, '0');
      return {
        dateStr: `${y}-${m}-${d}`,
        timeStr: `${h}:${mi}`,
        fullFormatted: `${h}:${mi} ${this.getCityTimeZone(city)}`,
        dateObj: localDate
  };
    }
  },

  /**
   * Memeriksa apakah jadwal tayang bioskop tertentu sudah lewat
   * @param {string} scheduleDate - YYYY-MM-DD
   * @param {string} scheduleTime - HH:MM
   * @param {string} city - Nama kota bioskop
   * @param {number} graceMinutes - toleransi menit sebelum dianggap lewat (default 0)
   */
  isSchedulePassed: function (scheduleDate, scheduleTime, city, graceMinutes = 0) {
    if (!scheduleDate || !scheduleTime) return false;
    const cityNow = this.getCityNow(city);

    // Normalisasi format jam tayang (dukung format '01.00' maupun '01:00')
    const normSchedTime = String(scheduleTime).replace('.', ':');
    const normNowTime = String(cityNow.timeStr).replace('.', ':');
    const [schedH, schedM] = normSchedTime.split(':').map(Number);
    const [nowH, nowM] = normNowTime.split(':').map(Number);

    // Penanganan jam tayang dini hari / midnight show (pukul 00:00 - 05:00):
    // Dalam operasional bioskop, sesi 01:00 pada tanggal tayang X terlaksana pada dini hari berikutnya (X+1).
    let targetDateStr = scheduleDate;
    if (schedH >= 0 && schedH < 6) {
      const d = new Date(scheduleDate + 'T12:00:00');
      d.setDate(d.getDate() + 1);
      targetDateStr = d.toISOString().split('T')[0];
    }

    // Jika tanggal pelaksanaan sebelum tanggal hari ini di kota bioskop
    if (targetDateStr < cityNow.dateStr) return true;
    // Jika tanggal pelaksanaan setelah tanggal hari ini di kota bioskop
    if (targetDateStr > cityNow.dateStr) return false;

    // Jika tanggal sama, bandingkan jam dan menit dari waktu lokal
    const nowTotalMinutes = (nowH * 60) + nowM;
    const schedTotalMinutes = (schedH * 60) + schedM + graceMinutes;

    return nowTotalMinutes >= schedTotalMinutes;
  },

  // Dynamic Mall list per City helper
  getCinemasForCity: function (city) {
    if (!city) city = this.getSelectedCity() || 'Makassar';
    const filtered = this.cinemas.filter(function (c) {
      return c.city.toLowerCase().includes(city.toLowerCase()) || city.toLowerCase().includes(c.city.toLowerCase());
    });
    if (filtered.length > 0) return filtered;

    // Realistic auto-generated cinema malls for any selected city in Indonesia
    return [
      {
        id: 'c_' + city.toLowerCase().replace(/\s+/g, '_') + '_1',
        name: 'XXI ' + city + ' Town Square',
        mall: city + ' Town Square Mall',
        city: city,
        facilities: ['IMAX', 'Premiere', 'Regular'],
        priceMultiplier: { Regular: 0.9, Premium: 1.3, IMAX: 1.7 },
        unavailableMovies: []
      },
      {
        id: 'c_' + city.toLowerCase().replace(/\s+/g, '_') + '_2',
        name: 'CGV ' + city + ' City Center',
        mall: city + ' Central Plaza',
        city: city,
        facilities: ['Dolby Atmos', 'Regular', '4DX'],
        priceMultiplier: { Regular: 0.85, Premium: 1.25, IMAX: 1.55 },
        unavailableMovies: []
      },
      {
        id: 'c_' + city.toLowerCase().replace(/\s+/g, '_') + '_3',
        name: 'Cinépolis ' + city + ' Icon Mall',
        mall: city + ' Grand Icon Walk',
        city: city,
        facilities: ['Regular', 'Dolby Atmos'],
        priceMultiplier: { Regular: 0.8, Premium: 1.2, IMAX: 1.5 },
        unavailableMovies: ['m_agaklaen2']
      }
    ];
  },

  // ── DEFAULT MOVIES DATA (PERSISTED IN LOCALSTORAGE) ──────────
  defaultNowPlaying: [
    { id: 'm_clayface', title: 'Clayface', genre: 'Thriller, Horror, Drama, Sci-fi', rating: 'D17+', duration: 105, status: 'now_playing', price_base: 65000, poster: '../assets/images/clayface.jpg', synopsis: 'Transformasi mengerikan seorang aktor yang terobsesi dengan kesempurnaan hingga berubah menjadi entitas mematikan.', cast: '', director: '', language: 'Inggris / Subtitle Indonesia', releaseDate: '2026-11-01' },
    { id: 'm_kuasagelap', title: 'Kuasa Gelap: Perjanjian Darah', genre: 'Horror', rating: 'D17+', duration: 120, status: 'now_playing', price_base: 65000, poster: '../assets/images/kuasa-gelap.jpg', synopsis: 'Teror supranatural mencekam dari masa lalu yang menagih janji darah kelam dan mengancam keselamatan seluruh anggota keluarga.', cast: '', director: '', language: 'Indonesia', releaseDate: '2026-09-15' },
    { id: 'm_pirunduk', title: 'Pirunduk', genre: 'Horror', rating: 'D17+', duration: 96, status: 'now_playing', price_base: 60000, poster: '../assets/images/pirunduk.png', synopsis: 'Kisah horor menegangkan tentang sekumpulan remaja yang terjebak di gedung terlarang.', cast: '', director: '', language: 'Indonesia', releaseDate: '2026-10-10' },
    { id: 'm_bapakjujur', title: 'Bapak Paling Jujur', genre: 'Comedy', rating: 'SU / 13+', duration: 103, status: 'now_playing', price_base: 60000, poster: '../assets/images/bapak-paling-jujur.jpg', synopsis: 'Kisah komedi keluarga yang hangat dan mengocok perut tentang kejujuran seorang ayah yang justru memicu kekacauan lucu dalam kesehariannya.', cast: '', director: '', language: 'Indonesia', releaseDate: '2026-10-01' },
    { id: 'm_streetfighter', title: 'Street Fighter', genre: 'Action, Drama', rating: 'D17+', duration: 125, status: 'now_playing', price_base: 65000, poster: '../assets/images/street-fighter.jpg', synopsis: 'Pertarungan jalanan yang epik antara legenda beladiri.', cast: '', director: '', language: 'Inggris / Subtitle Indonesia', releaseDate: '2026-10-15' },
    { id: 'm_ibu', title: 'Ibu, Bagaimana Aku Tanpamu?', genre: 'Drama, Family', rating: 'SU / 13+', duration: 111, status: 'now_playing', price_base: 55000, poster: '../assets/images/ibu-bagaimana-aku-tanpamu.jpg', synopsis: 'Drama emosional tentang ikatan ibu\u2011anak yang diuji oleh waktu.', cast: '', director: '', language: 'Indonesia', releaseDate: '2026-10-20' },
    { id: 'm_sitivampir', title: 'Siti Si Vampir', genre: 'Horror, Comedy', rating: '13+', duration: 98, status: 'now_playing', price_base: 55000, poster: 'https://picsum.photos/seed/sitivampir2026/400/600', synopsis: 'Kisah humor gelap tentang vampir muda yang mencari identitas.', cast: '', director: '', language: 'Indonesia', releaseDate: '2026-10-25' },
    { id: 'm_othermommy', title: 'Other Mommy', genre: 'Horror, Thriller', rating: 'D17+', duration: 104, status: 'now_playing', price_base: 60000, poster: 'https://picsum.photos/seed/othermommy2026/400/600', synopsis: 'Misteri mengerikan di balik peran seorang ibu.', cast: '', director: '', language: 'Inggris / Subtitle Indonesia', releaseDate: '2026-10-28' },
    { id: 'm_residentevil', title: 'Resident Evil (2026)', genre: 'Action, Sci-fi, Horror', rating: 'D17+', duration: 118, status: 'now_playing', price_base: 70000, poster: 'https://picsum.photos/seed/residentevil2026/400/600', synopsis: 'Kelanjutan epik melawan wabah bioteror.', cast: '', director: '', language: 'Inggris / Subtitle Indonesia', releaseDate: '2026-11-01' },
    { id: 'm_beautifulpain', title: 'Beautiful Pain', genre: 'Romance, Drama', rating: '13+', duration: 110, status: 'now_playing', price_base: 55000, poster: 'https://picsum.photos/seed/beautifulpain2026/400/600', synopsis: 'Cinta yang tumbuh di tengah penderitaan.', cast: '', director: '', language: 'Indonesia', releaseDate: '2026-11-05' },
    { id: 'm_wargarusan', title: 'Warga Rusun 609', genre: 'Comedy, Horror', rating: 'D17+', duration: 95, status: 'now_playing', price_base: 55000, poster: 'https://picsum.photos/seed/wargarusan2026/400/600', synopsis: 'Komedi horor tentang penghuni apartemen seram.', cast: '', director: '', language: 'Indonesia', releaseDate: '2026-11-08' },
    { id: 'm_verity', title: 'Verity', genre: 'Thriller, Mystery', rating: 'D17+', duration: 115, status: 'now_playing', price_base: 65000, poster: 'https://picsum.photos/seed/verity2026/400/600', synopsis: 'Intrik misteri yang mengungkap kebenaran tersembunyi.', cast: '', director: '', language: 'Inggris / Subtitle Indonesia', releaseDate: '2026-11-10' },
    { id: 'm_henryfirstdate', title: "Henry's First Date", genre: 'Romance, Comedy', rating: '13+', duration: 97, status: 'now_playing', price_base: 55000, poster: 'https://picsum.photos/seed/henryfirstdate2026/400/600', synopsis: 'Kencan pertama Henry yang lucu dan canggung.', cast: '', director: '', language: 'Inggris / Subtitle Indonesia', releaseDate: '2026-11-12' },
    { id: 'm_empatmusim', title: 'Empat Musim Pertiwi', genre: 'Family Drama', rating: 'SU / 13+', duration: 115, status: 'now_playing', price_base: 62000, poster: 'https://picsum.photos/seed/empatmusim2026/400/600', synopsis: 'Drama keluarga puitis tentang kepulangan Pertiwi ke kampung halaman, merajut kembali luka lama dan kehangatan rumah melewati pergantian empat musim.', cast: '', director: '', language: 'Indonesia', releaseDate: '2026-11-14' }
  ],

  defaultComingSoon: [
    { id: 'm_whalefall', title: 'Whalefall', genre: 'Adventure, Drama, Horror, Thriller', rating: 'D17+', duration: 106, status: 'coming_soon', price_base: 65000, poster: '../assets/images/whalefall.jpg', synopsis: 'Petualangan mistik di kedalaman laut yang menyingkap rahasia kuno.', cast: '', director: '', language: 'Inggris / Subtitle Indonesia', releaseDate: '2026-11-28' },
    { id: 'm_lingsirwengi', title: 'Lingsir Wengi: Motel Malioboro', genre: 'Horror, Adventure', rating: 'D17+', duration: 102, status: 'coming_soon', price_base: 60000, poster: '../assets/images/lingsir-wengi-motel-malioboro.jpg', synopsis: 'Malam menakutkan di motel yang menyimpan kutukan gelap.', cast: '', director: '', language: 'Indonesia', releaseDate: '2026-12-05' },
    { id: 'm_dune_messiah', title: 'Dune: Messiah', genre: 'Sci-fi, Adventure', rating: 'D17+', duration: 130, status: 'coming_soon', price_base: 85000, poster: '../assets/images/dune-messiah.jpg', synopsis: 'Kelanjutan epik saga Dune, mengikuti pemberontakan dan takdir Paul Atreides.', cast: 'Timothée Chalamet, Zendaya, Florence Pugh', director: 'Denis Villeneuve', language: 'Inggris / Subtitle Indonesia', releaseDate: '2026-12-18' },
    { id: 'm_toystory5', title: 'Toy Story 5', genre: 'Animasi, Petualangan, Keluarga', rating: 'SU', duration: 104, status: 'coming_soon', price_base: 60000, poster: '../assets/images/toy-story-5.jpg', synopsis: 'Woody, Buzz Lightyear, dan kawan-kawan menghadapi tantangan era modern bersaing dengan layar gawai.', cast: 'Tom Hanks, Tim Allen, Joan Cusack', director: 'Andrew Stanton', language: 'Inggris / Subtitle Indonesia', releaseDate: '2026-12-25' },
    { id: 'm_aplikasiblis', title: 'Aplikasi Iblis', genre: 'Horror, Techno-Thriller', rating: 'D17+', duration: 102, status: 'coming_soon', price_base: 60000, poster: 'https://picsum.photos/seed/aplikasiblis2026/400/600', synopsis: 'Aplikasi misterius yang mengendalikan pikiran penggunanya.', cast: '', director: '', language: 'Indonesia', releaseDate: '2027-01-08' },
    { id: 'm_avengersendgame', title: 'Avengers Endgame: Encore', genre: 'Action, Superhero', rating: 'SU / 13+', duration: 185, status: 'coming_soon', price_base: 70000, poster: 'https://picsum.photos/seed/avengers2026/400/600', synopsis: 'Kemunculan kembali para pahlawan dalam pertempuran akhir.', cast: '', director: '', language: 'Inggris / Subtitle Indonesia', releaseDate: '2027-01-15' }
  ],

  // ── LOCALSTORAGE MOVIE MANAGEMENT ───────────────────────────
  initMovies(force = false) {
    try {
      const np = localStorage.getItem('layartix_now_playing');
      const npArr = np ? JSON.parse(np) : [];
      if (force || !np || npArr.length === 0) {
        localStorage.setItem('layartix_now_playing', JSON.stringify(this.defaultNowPlaying));
      }
    } catch (e) {
      localStorage.setItem('layartix_now_playing', JSON.stringify(this.defaultNowPlaying));
    }

    try {
      const cs = localStorage.getItem('layartix_coming_soon');
      const csArr = cs ? JSON.parse(cs) : [];
      if (force || !cs || csArr.length === 0) {
        localStorage.setItem('layartix_coming_soon', JSON.stringify(this.defaultComingSoon));
      }
    } catch (e) {
      localStorage.setItem('layartix_coming_soon', JSON.stringify(this.defaultComingSoon));
    }
  },

  getNowPlaying() {
    try {
      const d = localStorage.getItem('layartix_now_playing');
      return d ? JSON.parse(d) : [...this.defaultNowPlaying];
    } catch (e) {
      return [...this.defaultNowPlaying];
    }
  },

  getComingSoon() {
    try {
      const d = localStorage.getItem('layartix_coming_soon');
      return d ? JSON.parse(d) : [...this.defaultComingSoon];
    } catch (e) {
      return [...this.defaultComingSoon];
    }
  },

  removeNowPlayingMovie(movieId) {
    try {
      let np = this.getNowPlaying();
      np = np.filter(m => m.id !== movieId);
      this.saveNowPlaying(np);
    } catch (e) {
      console.error('Failed to remove purchased movie:', e);
    }
  },

  restoreNowPlayingMovie(movie) {
    try {
      let np = this.getNowPlaying();
      if (!np.some(m => m.id === movie.id)) {
        np.unshift(movie);
        this.saveNowPlaying(np);
      }
    } catch (e) {
      console.error('Failed to restore movie:', e);
    }
  },

  getAllMovies() {
    return [...this.getNowPlaying(), ...this.getComingSoon()];
  },

  get movies() {
    return this.getAllMovies();
  },

  saveNowPlaying(list) {
    try { localStorage.setItem('layartix_now_playing', JSON.stringify(list)); } catch (e) { }
  },

  saveComingSoon(list) {
    try { localStorage.setItem('layartix_coming_soon', JSON.stringify(list)); } catch (e) { }
  },

  saveMovie(movie) {
    let np = this.getNowPlaying();
    let cs = this.getComingSoon();

    // Remove any existing entry with same ID
    np = np.filter(m => m.id !== movie.id);
    cs = cs.filter(m => m.id !== movie.id);

    if (movie.status === 'coming_soon') {
      cs.unshift(movie);
    } else {
      movie.status = 'now_playing';
      np.unshift(movie);
    }

    this.saveNowPlaying(np);
    this.saveComingSoon(cs);
    return movie;
  },

  toggleMovieStatus(movieId) {
    let np = this.getNowPlaying();
    let cs = this.getComingSoon();

    const npIdx = np.findIndex(m => m.id === movieId);
    if (npIdx >= 0) {
      const [m] = np.splice(npIdx, 1);
      m.status = 'coming_soon';
      cs.unshift(m);
      this.saveNowPlaying(np);
      this.saveComingSoon(cs);
      return m;
    }

    const csIdx = cs.findIndex(m => m.id === movieId);
    if (csIdx >= 0) {
      const [m] = cs.splice(csIdx, 1);
      m.status = 'now_playing';
      np.unshift(m);
      this.saveNowPlaying(np);
      this.saveComingSoon(cs);
      return m;
    }
    return null;
  },

  deleteMovie(movieId) {
    let np = this.getNowPlaying().filter(m => m.id !== movieId);
    let cs = this.getComingSoon().filter(m => m.id !== movieId);
    this.saveNowPlaying(np);
    this.saveComingSoon(cs);
  },

  // ── CINEMAS (LENGKAP DI SETIAP KOTA BESAR) ───────────────────
  cinemas: [
    // ── MAKASSAR (Mall Nyata) ──
    { id: 'c_mks_1', name: 'XXI Trans Studio Mall Makassar', mall: 'Trans Studio Mall', city: 'Makassar', facilities: ['IMAX', 'Premiere', 'Regular'], priceMultiplier: { Regular: 0.9, Premium: 1.3, IMAX: 1.8 }, unavailableMovies: [] },
    { id: 'c_mks_2', name: 'XXI Mal Panakkukang', mall: 'Mal Panakkukang', city: 'Makassar', facilities: ['Premiere', 'Regular', 'Dolby Atmos'], priceMultiplier: { Regular: 0.85, Premium: 1.25, IMAX: 1.5 }, unavailableMovies: [] },
    { id: 'c_mks_3', name: 'XXI Mall Ratu Indah (MaRI)', mall: 'Mall Ratu Indah', city: 'Makassar', facilities: ['Premiere', 'Regular'], priceMultiplier: { Regular: 0.85, Premium: 1.25, IMAX: 1.5 }, unavailableMovies: [] },
    { id: 'c_mks_4', name: 'XXI Nipah Park', mall: 'Nipah Park Mall', city: 'Makassar', facilities: ['Premiere', 'Regular', 'Dolby Atmos'], priceMultiplier: { Regular: 0.9, Premium: 1.3, IMAX: 1.6 }, unavailableMovies: [] },
    { id: 'c_mks_5', name: 'XXI Phinisi Point (PIPO)', mall: 'Phinisi Point', city: 'Makassar', facilities: ['Premiere', 'Regular'], priceMultiplier: { Regular: 0.85, Premium: 1.25, IMAX: 1.5 }, unavailableMovies: [] },
    { id: 'c_mks_6', name: 'CGV Daya Grand Square', mall: 'Daya Grand Square', city: 'Makassar', facilities: ['4DX', 'Regular'], priceMultiplier: { Regular: 0.8, Premium: 1.2, IMAX: 1.5 }, unavailableMovies: [] },

    // ── JAKARTA ──
    { id: 'c1', name: 'CGV Grand Indonesia', mall: 'Grand Indonesia', city: 'Jakarta Pusat', facilities: ['IMAX', 'Dolby Atmos', '4DX'], priceMultiplier: { Regular: 1, Premium: 1.4, IMAX: 1.9 }, unavailableMovies: [] },
    { id: 'c2', name: 'XXI Plaza Senayan', mall: 'Plaza Senayan', city: 'Jakarta Selatan', facilities: ['Premiere', 'Dolby Atmos'], priceMultiplier: { Regular: 1, Premium: 1.4, IMAX: 1.5 }, unavailableMovies: [] },
    { id: 'c3', name: 'Cinépolis Lippo Mall Puri', mall: 'Lippo Mall Puri', city: 'Jakarta Barat', facilities: ['4DX', 'ScreenX', 'Regular'], priceMultiplier: { Regular: 1, Premium: 1.3, IMAX: 1.6 }, unavailableMovies: ['m_cintahujan'] },
    { id: 'c_jkt_4', name: 'XXI Kota Kasablanka', mall: 'Kota Kasablanka Mall', city: 'Jakarta Selatan', facilities: ['IMAX', 'Premiere'], priceMultiplier: { Regular: 1, Premium: 1.35, IMAX: 1.85 }, unavailableMovies: [] },
    { id: 'c_jkt_5', name: 'XXI Mall Kelapa Gading', mall: 'Mall Kelapa Gading', city: 'Jakarta Utara', facilities: ['IMAX', 'Premiere', 'Dolby Atmos'], priceMultiplier: { Regular: 1, Premium: 1.35, IMAX: 1.85 }, unavailableMovies: ['m_agaklaen2'] },
    { id: 'c_jkt_6', name: 'CGV Central Park', mall: 'Central Park Mall', city: 'Jakarta Barat', facilities: ['4DX', 'Regular'], priceMultiplier: { Regular: 1, Premium: 1.3, IMAX: 1.7 }, unavailableMovies: [] },

    // ── SURABAYA ──
    { id: 'c5', name: 'XXI Tunjungan Plaza', mall: 'Tunjungan Plaza', city: 'Surabaya', facilities: ['IMAX', 'Premiere', 'Dolby Atmos'], priceMultiplier: { Regular: 1, Premium: 1.3, IMAX: 1.8 }, unavailableMovies: [] },
    { id: 'c_sby_2', name: 'XXI Pakuwon Mall', mall: 'Pakuwon Mall', city: 'Surabaya', facilities: ['IMAX', 'Premiere'], priceMultiplier: { Regular: 1, Premium: 1.35, IMAX: 1.85 }, unavailableMovies: [] },
    { id: 'c_sby_3', name: 'CGV Marvell City', mall: 'Marvell City Mall', city: 'Surabaya', facilities: ['4DX', 'Regular'], priceMultiplier: { Regular: 0.9, Premium: 1.25, IMAX: 1.6 }, unavailableMovies: ['m_pengabdisetan3'] },
    { id: 'c_sby_4', name: 'XXI Galaxy Mall', mall: 'Galaxy Mall', city: 'Surabaya', facilities: ['Premiere', 'Regular'], priceMultiplier: { Regular: 0.95, Premium: 1.3, IMAX: 1.65 }, unavailableMovies: ['m_cintahujan'] },

    // ── BANDUNG ──
    { id: 'c6', name: 'CGV Paris Van Java', mall: 'Paris Van Java Mall', city: 'Bandung', facilities: ['4DX', 'Dolby Atmos'], priceMultiplier: { Regular: 0.9, Premium: 1.3, IMAX: 1.6 }, unavailableMovies: [] },
    { id: 'c_bdg_2', name: 'XXI 23 Paskal', mall: '23 Paskal Shopping Center', city: 'Bandung', facilities: ['IMAX', 'Regular'], priceMultiplier: { Regular: 0.95, Premium: 1.3, IMAX: 1.75 }, unavailableMovies: [] },
    { id: 'c_bdg_3', name: 'XXI Trans Studio Mall Bandung', mall: 'Trans Studio Mall', city: 'Bandung', facilities: ['Premiere', 'Regular'], priceMultiplier: { Regular: 0.9, Premium: 1.25, IMAX: 1.6 }, unavailableMovies: ['m_venom'] },
    { id: 'c_bdg_4', name: 'XXI Cihampelas Walk', mall: 'Cihampelas Walk (Ciwalk)', city: 'Bandung', facilities: ['Regular', 'Dolby Atmos'], priceMultiplier: { Regular: 0.85, Premium: 1.2, IMAX: 1.5 }, unavailableMovies: ['m_agaklaen2'] },

    // ── MEDAN ──
    { id: 'c8', name: 'CGV Focal Point Medan', mall: 'Focal Point Mall', city: 'Medan', facilities: ['Dolby Atmos', 'Regular'], priceMultiplier: { Regular: 0.85, Premium: 1.2, IMAX: 1.5 }, unavailableMovies: [] },
    { id: 'c_mdn_2', name: 'XXI Centre Point Medan', mall: 'Centre Point Mall', city: 'Medan', facilities: ['Premiere', 'Regular'], priceMultiplier: { Regular: 0.9, Premium: 1.25, IMAX: 1.6 }, unavailableMovies: [] },
    { id: 'c_mdn_3', name: 'XXI Sun Plaza Medan', mall: 'Sun Plaza', city: 'Medan', facilities: ['Premiere', 'Regular'], priceMultiplier: { Regular: 0.9, Premium: 1.25, IMAX: 1.6 }, unavailableMovies: ['m_cintahujan'] },

    // ── YOGYAKARTA ──
    { id: 'c9', name: 'XXI Pakuwon Mall Jogja', mall: 'Pakuwon Mall Jogja', city: 'Yogyakarta', facilities: ['IMAX', 'Premiere'], priceMultiplier: { Regular: 0.85, Premium: 1.25, IMAX: 1.6 }, unavailableMovies: [] },
    { id: 'c_jog_2', name: 'CGV JWalk Jogja', mall: 'Sahid J-Walk', city: 'Yogyakarta', facilities: ['4DX', 'Regular'], priceMultiplier: { Regular: 0.8, Premium: 1.2, IMAX: 1.5 }, unavailableMovies: ['m_venom'] },
    { id: 'c_jog_3', name: 'XXI Empire XXI', mall: 'Empire Mall Jogja', city: 'Yogyakarta', facilities: ['Premiere', 'Regular'], priceMultiplier: { Regular: 0.85, Premium: 1.2, IMAX: 1.5 }, unavailableMovies: ['m_agaklaen2'] },

    // ── SEMARANG ──
    { id: 'c10', name: 'CGV Paragon Mall Semarang', mall: 'Paragon Mall', city: 'Semarang', facilities: ['4DX', 'Regular'], priceMultiplier: { Regular: 0.85, Premium: 1.2, IMAX: 1.5 }, unavailableMovies: [] },
    { id: 'c_smg_2', name: 'XXI DP Mall Semarang', mall: 'DP Mall Semarang', city: 'Semarang', facilities: ['Premiere', 'Regular'], priceMultiplier: { Regular: 0.85, Premium: 1.25, IMAX: 1.55 }, unavailableMovies: ['m_pengabdisetan3'] },
    { id: 'c_smg_3', name: 'XXI The Park Mall Semarang', mall: 'The Park Mall', city: 'Semarang', facilities: ['Regular', 'Dolby Atmos'], priceMultiplier: { Regular: 0.85, Premium: 1.2, IMAX: 1.5 }, unavailableMovies: ['m_cintahujan'] },

    // ── DENPASAR / BALI ──
    { id: 'c_dps_1', name: 'XXI Beachwalk Kuta', mall: 'Beachwalk Shopping Center', city: 'Denpasar', facilities: ['Premiere', 'Regular'], priceMultiplier: { Regular: 1, Premium: 1.4, IMAX: 1.7 }, unavailableMovies: [] },
    { id: 'c_dps_2', name: 'XXI Level 21 Mall Denpasar', mall: 'Level 21 Mall', city: 'Denpasar', facilities: ['Premiere', 'Regular'], priceMultiplier: { Regular: 0.95, Premium: 1.35, IMAX: 1.65 }, unavailableMovies: [] },
    { id: 'c_dps_3', name: 'Cinépolis Plaza Renon', mall: 'Plaza Renon', city: 'Denpasar', facilities: ['Regular'], priceMultiplier: { Regular: 0.85, Premium: 1.2, IMAX: 1.5 }, unavailableMovies: ['m_venom'] }
  ],

  // Cek apakah film tersedia di bioskop tertentu
  isMovieShowingAtCinema(movieId, cinema) {
    if (!cinema.unavailableMovies || !Array.isArray(cinema.unavailableMovies)) return true;
    return !cinema.unavailableMovies.includes(movieId);
  },

  // ── SHOWTIMES ───────────────────────────────────────────────
  times: ['09:00', '11:30', '14:00', '16:30', '19:00', '21:30', '01:00'],

  // ── F&B MENU ────────────────────────────────────────────────
  fnbMenu: [
    { id: 'f1', name: 'Popcorn Reguler', emoji: '', price: 25000, category: 'Popcorn', desc: 'Popcorn renyah ukuran reguler', stock: 200, status: 'tersedia' },
    { id: 'f2', name: 'Popcorn Large', emoji: '', price: 35000, category: 'Popcorn', desc: 'Popcorn renyah ukuran jumbo', stock: 200, status: 'tersedia' },
    { id: 'f3', name: 'Cola Reguler', emoji: '', price: 20000, category: 'Minuman', desc: 'Minuman cola segar ukuran medium', stock: 200, status: 'tersedia' },
    { id: 'f4', name: 'Cola Large', emoji: '', price: 25000, category: 'Minuman', desc: 'Minuman cola segar ukuran besar', stock: 200, status: 'tersedia' },
    { id: 'f5', name: 'Hot Dog', emoji: '', price: 30000, category: 'Makanan', desc: 'Hot dog panggang dengan saus spesial', stock: 200, status: 'tersedia' },
    { id: 'f6', name: 'Nachos & Cheese', emoji: '', price: 28000, category: 'Makanan', desc: 'Nachos garing dengan saus keju cair', stock: 200, status: 'tersedia' },
    { id: 'f7', name: 'Air Mineral', emoji: '', price: 15000, category: 'Minuman', desc: 'Air mineral dingin 600ml', stock: 200, status: 'tersedia' },
    { id: 'f8', name: 'Es Teh Manis', emoji: '', price: 10000, category: 'Minuman', desc: 'Es teh manis segar', stock: 200, status: 'tersedia' },
    { id: 'f9', name: 'Mie Goreng', emoji: '', price: 35000, category: 'Makanan', desc: 'Mie goreng panas dengan telur', stock: 200, status: 'tersedia' },
    { id: 'f10', name: 'Combo A – Hemat', emoji: '', price: 40000, category: 'Combo', desc: '1 Popcorn Reguler + 1 Cola Reguler (hemat 5rb)', stock: 200, status: 'tersedia' },
    { id: 'f11', name: 'Combo B – Couple', emoji: '', price: 70000, category: 'Combo', desc: '2 Popcorn Reguler + 2 Cola Reguler (hemat 10rb)', stock: 200, status: 'tersedia' },
    { id: 'f12', name: 'Combo C – Premium', emoji: '', price: 95000, category: 'Combo', desc: '2 Popcorn Large + 2 Cola Large (hemat 20rb)', stock: 200, status: 'tersedia' }
  ],


  // ── F&B MENU — localStorage-backed methods ──────────────────
  getFnbMenu() {
    try {
      const d = localStorage.getItem('layartix_fnb_menu');
      if (d) {
        const parsed = JSON.parse(d);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Pastikan setiap item memiliki properti stock (default 200)
          return parsed.map(item => ({
            ...item,
            stock: item.stock !== undefined ? Number(item.stock) : 200,
            status: (item.stock !== undefined ? Number(item.stock) : 200) > 0 ? (item.status || 'tersedia') : 'habis'
          }));
        }
      }
    } catch (e) { }
    return JSON.parse(JSON.stringify(this.fnbMenu)); // fallback ke default
  },

  saveFnbMenu(menu) {
    try {
      localStorage.setItem('layartix_fnb_menu', JSON.stringify(menu));
    } catch (e) { }
  },

  initFnbMenu() {
    try {
      const existing = localStorage.getItem('layartix_fnb_menu');
      const arr = existing ? JSON.parse(existing) : null;
      if (!Array.isArray(arr) || arr.length === 0) {
        // Beri default stok 200 pada setiap item
        const defaultWithStock = this.fnbMenu.map(item => ({
          ...item,
          stock: item.stock !== undefined ? item.stock : 200,
          status: item.status || 'tersedia'
        }));
        this.saveFnbMenu(defaultWithStock);
      } else {
        // Normalisasi item lama yang belum memiliki properti stock
        let changed = false;
        const normalized = arr.map(item => {
          if (item.stock === undefined) {
            changed = true;
            return { ...item, stock: 200, status: item.status || 'tersedia' };
          }
          return item;
        });
        if (changed) this.saveFnbMenu(normalized);
      }
    } catch (e) {
      this.saveFnbMenu(this.fnbMenu);
    }
  },

  // Kurangi stok F&B saat pembelian/checkout
  decreaseFnbStock(items) {
    if (!Array.isArray(items) || items.length === 0) return;
    let menu = this.getFnbMenu();
    let updated = false;

    items.forEach(it => {
      const itemId = it.id;
      const qty = Number(it.qty || 1);
      const target = menu.find(x => x.id === itemId);
      if (target) {
        const currentStock = target.stock !== undefined ? Number(target.stock) : 200;
        target.stock = Math.max(0, currentStock - qty);
        target.status = target.stock > 0 ? 'tersedia' : 'habis';
        updated = true;
      }
    });

    if (updated) {
      this.saveFnbMenu(menu);
      try { localStorage.setItem('layartix_admin_update', Date.now().toString()); } catch (e) { }
    }
  },

  // Pulihkan/kembalikan stok F&B saat pembatalan atau transaksi kedaluwarsa (maksimal 200)
  restoreFnbStock(items) {
    if (!Array.isArray(items) || items.length === 0) return;
    let menu = this.getFnbMenu();
    let updated = false;

    items.forEach(it => {
      const itemId = it.id;
      const qty = Number(it.qty || 1);
      const target = menu.find(x => x.id === itemId);
      if (target) {
        const currentStock = target.stock !== undefined ? Number(target.stock) : 200;
        target.stock = Math.min(200, currentStock + qty);
        target.status = target.stock > 0 ? 'tersedia' : 'habis';
        updated = true;
      }
    });

    if (updated) {
      this.saveFnbMenu(menu);
      try { localStorage.setItem('layartix_admin_update', Date.now().toString()); } catch (e) { }
    }
  },

  saveFnbItem(item) {
    let menu = this.getFnbMenu();
    const idx = menu.findIndex(x => x.id === item.id);
    if (idx >= 0) menu[idx] = item;
    else menu.push(item);
    this.saveFnbMenu(menu);
    try { localStorage.setItem('layartix_admin_update', Date.now().toString()); } catch (e) { }
    return item;
  },

  deleteFnbItem(id) {
    let menu = this.getFnbMenu().filter(x => x.id !== id);
    this.saveFnbMenu(menu);
    try { localStorage.setItem('layartix_admin_update', Date.now().toString()); } catch (e) { }
  },

  updateFnbStock(id, newStock, status) {
    let menu = this.getFnbMenu();
    const item = menu.find(x => x.id === id);
    if (item) {
      item.stock = Math.max(0, Number(newStock) || 0);
      item.status = status || (item.stock > 0 ? 'tersedia' : 'habis');
      this.saveFnbMenu(menu);
      try { localStorage.setItem('layartix_admin_update', Date.now().toString()); } catch (e) { }
    }
    return item;
  },

  // ── CINEMAS / CABANG MULTI-BIOSKOP (LOCALSTORAGE-BACKED) ────
  getCinemas() {
    try {
      const d = localStorage.getItem('layartix_cinemas');
      if (d) {
        const parsed = JSON.parse(d);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) { }
    return JSON.parse(JSON.stringify(this.cinemas));
  },

  saveCinemas(list) {
    try {
      localStorage.setItem('layartix_cinemas', JSON.stringify(list));
      localStorage.setItem('layartix_admin_update', Date.now().toString());
    } catch (e) { }
  },

  addCinema(c) {
    const list = this.getCinemas();
    list.push(c);
    this.saveCinemas(list);
    return c;
  },

  updateCinema(c) {
    let list = this.getCinemas();
    const idx = list.findIndex(x => x.id === c.id);
    if (idx >= 0) list[idx] = c;
    else list.push(c);
    this.saveCinemas(list);
    return c;
  },

  initCinemas() {
    try {
      const existing = localStorage.getItem('layartix_cinemas');
      if (!existing || JSON.parse(existing).length === 0) {
        this.saveCinemas(this.cinemas);
      }
    } catch (e) {
      this.saveCinemas(this.cinemas);
    }
  },

  // ── KODE PROMO & VOUCHER DISKON ─────────────────────────────
  defaultPromos: [
    { id: 'p_1', code: 'LAYARHEMAT10', type: 'fixed', value: 10000, minSpend: 50000, quota: 100, used: 14, status: 'active', desc: 'Potongan Rp 10.000 (Min. transaksi Rp 50.000)' },
    { id: 'p_2', code: 'NONTONSERU20', type: 'percent', value: 20, maxDiscount: 25000, minSpend: 60000, quota: 50, used: 9, status: 'active', desc: 'Diskon 20% maks. Rp 25.000 (Min. Rp 60.000)' },
    { id: 'p_3', code: 'LAYARTIXVIP', type: 'fixed', value: 25000, minSpend: 100000, quota: 30, used: 5, status: 'active', desc: 'Diskon Spesial VIP Rp 25.000 (Min. Rp 100.000)' }
  ],

  getPromos() {
    try {
      const d = localStorage.getItem('layartix_promos');
      if (d) {
        const parsed = JSON.parse(d);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) { }
    return JSON.parse(JSON.stringify(this.defaultPromos));
  },

  savePromos(list) {
    try {
      localStorage.setItem('layartix_promos', JSON.stringify(list));
      localStorage.setItem('layartix_admin_update', Date.now().toString());
    } catch (e) { }
  },

  savePromo(promo) {
    let list = this.getPromos();
    const idx = list.findIndex(p => p.id === promo.id);
    if (idx >= 0) list[idx] = promo;
    else list.unshift(promo);
    this.savePromos(list);
    return promo;
  },

  deletePromo(id) {
    let list = this.getPromos().filter(p => p.id !== id);
    this.savePromos(list);
  },

  initPromos() {
    try {
      const existing = localStorage.getItem('layartix_promos');
      if (!existing || JSON.parse(existing).length === 0) {
        this.savePromos(this.defaultPromos);
      }
    } catch (e) {
      this.savePromos(this.defaultPromos);
    }
  },

  applyPromo(code, subtotal) {
    const promos = this.getPromos();
    const p = promos.find(x => x.code.toUpperCase() === (code || '').trim().toUpperCase() && x.status === 'active');
    if (!p) return { success: false, message: 'Kode promo tidak valid atau sudah tidak aktif.' };
    if (p.quota !== undefined && p.used !== undefined && p.used >= p.quota) {
      return { success: false, message: 'Kuota penggunaan kode promo ini sudah habis.' };
    }
    if (p.minSpend && subtotal < p.minSpend) {
      return { success: false, message: `Minimal belanja Rp ${p.minSpend.toLocaleString('id-ID')} untuk menggunakan promo ini.` };
    }
    let discount = 0;
    if (p.type === 'fixed') {
      discount = p.value;
    } else if (p.type === 'percent') {
      discount = Math.round((subtotal * p.value) / 100);
      if (p.maxDiscount) discount = Math.min(discount, p.maxDiscount);
    }
    return { success: true, discount, promo: p };
  },

  usePromo(code) {
    let promos = this.getPromos();
    const p = promos.find(x => x.code.toUpperCase() === (code || '').trim().toUpperCase());
    if (p) {
      p.used = (p.used || 0) + 1;
      this.savePromos(promos);
    }
  },

  // ── MULTI-CABANG ADMIN SCOPE HELPER ────────────────────────
  getCurrentAdminScope() {
    const user = this.getCurrentUser();
    if (!user || user.role !== 'admin') {
      return {
        isSuperAdmin: true,
        isBranchAdmin: false,
        branchId: null,
        branchName: 'Semua Cabang (Super Admin)',
        city: null,
        user: null
  };
    }
    const isBranch = !!(user.branchId && user.branchId !== 'all');
    return {
      isSuperAdmin: !isBranch,
      isBranchAdmin: isBranch,
      branchId: isBranch ? user.branchId : null,
      branchName: isBranch ? (user.branchName || 'Cabang Bioskop') : 'Semua Cabang',
      city: isBranch ? (user.city || 'Semua Kota') : 'Semua Kota',
      user
  };
  },

  setAdminBranchScope(branchId, branchName, city) {
    let user = this.getCurrentUser();
    if (!user || user.role !== 'admin') {
      user = { id: 'u_admin', name: 'Administrator', email: 'admin@layartix.com', role: 'admin' };
    }
    if (!branchId || branchId === 'all') {
      user.adminRole = 'super_admin';
      user.branchId = null;
      user.branchName = 'Semua Cabang';
      user.city = null;
    } else {
      user.adminRole = 'branch_admin';
      user.branchId = branchId;
      user.branchName = branchName;
      user.city = city;
    }
    this.setCurrentUser(user);
    try { localStorage.setItem('layartix_admin_update', Date.now().toString()); } catch (e) { }
    return user;
  },

  // ── SEAT RESET & MONITORING ────────────────────────────────
  getResetSeats() {
    try {
      const d = localStorage.getItem('layartix_reset_seats');
      return d ? JSON.parse(d) : [];
    } catch (e) { return []; }
  },

  resetSeatBooking(cinemaId, date, time, seatId) {
    let resets = this.getResetSeats();
    const key = `${cinemaId}_${date}_${time}_${seatId}`;
    if (!resets.includes(key)) {
      resets.push(key);
      localStorage.setItem('layartix_reset_seats', JSON.stringify(resets));
    }
    // Hapus juga kursi dari transaksi aktif jika ada
    let bookings = this.getBookings();
    let changed = false;
    bookings.forEach(b => {
      if (b.cinemaId === cinemaId && b.date === date && b.time === time && Array.isArray(b.seats)) {
        if (b.seats.includes(seatId)) {
          b.seats = b.seats.filter(s => s !== seatId);
          changed = true;
        }
      }
    });
    if (changed) this.saveBookings(bookings);
    localStorage.setItem('layartix_admin_update', Date.now().toString());
    return true;
  },
  // ── UTILITY FUNCTIONS ───────────────────────────────────────
  formatRp(amount) {
    if (amount === null || amount === undefined || isNaN(Number(amount))) return 'Rp 0';
    // Bulatkan bilangan bulat agar tidak menghasilkan angka desimal pecahan seperti .50 atau desimal cents
    const rounded = Math.round(Number(amount));
    return 'Rp ' + rounded.toLocaleString('id-ID');
  },

  generateId(prefix) {
    const ts = Date.now().toString(36).toUpperCase();
    const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `${prefix}-${ts}-${rand}`;
  },

  getRatingBadge(rating) {
    const map = {
      'SU': { label: 'SU', color: '#22c55e', bg: 'rgba(34,197,94,0.15)' },
      'D13': { label: 'D13', color: '#f59e0b', bg: 'rgba(245,158,11,0.15)' },
      'D17': { label: '17+', color: '#ef4444', bg: 'rgba(239,68,68,0.15)' },
      'D21': { label: '21+', color: '#dc2626', bg: 'rgba(220,38,38,0.2)' },
      'R13': { label: 'R13', color: '#f97316', bg: 'rgba(249,115,22,0.15)' },
  };
    return map[rating] || map['SU'];
  },

  needsAgeWarning(rating) {
    return rating === 'D17' || rating === 'D21';
  },

  getContentAdvisory(rating, genre = '') {
    const isHorror = genre.toLowerCase().includes('horor') || genre.toLowerCase().includes('misteri');
    const isAction = genre.toLowerCase().includes('aksi') || genre.toLowerCase().includes('petualangan');

    if (rating === 'D21' || rating === '21+') {
      return {
        badge: '21+',
        label: 'Dewasa 21+ (Khusus 21 Tahun Ke Atas)',
        color: '#dc2626',
        bg: 'rgba(220,38,38,0.18)',
        items: [
          { tag: ' Kekerasan Grafis Ekstrem', level: 'Tinggi', desc: 'Adegan perkelahian brutal, luka terbuka, dan adegan berdarah intens.' },
          { tag: ' Bahasa Kasar & Vulgar', level: 'Tinggi', desc: 'Penggunaan umpatan dan kata-kata kasar yang sering dan eksplisit.' },
          { tag: ' Ketakutan & Teror Psikologis', level: 'Maksimal', desc: 'Ketegangan audio-visual mengerikan yang dapat memicu ketidaknyamanan bagi anak.' }
        ]
  };
    }
    if (rating === 'D17' || rating === '17+') {
      return {
        badge: '17+',
        label: 'Dewasa 17+ (Bimbingan Keras)',
        color: '#ef4444',
        bg: 'rgba(239,68,68,0.18)',
        items: [
          { tag: ' Kekerasan & Laga', level: 'Sedang-Tinggi', desc: 'Pertarungan fisik sengit, senjata tajam, atau efek tembakan realistis.' },
          { tag: ' Unsur Horor & Jump Scare', level: isHorror ? 'Tinggi' : 'Sedang', desc: 'Nuansa supranatural, jumpscare berulang, dan ketegangan mencekam.' },
          { tag: ' Bahasa Kasar & Konflik', level: 'Sedang', desc: 'Dialog bertema dewasa dan kata-kata kasar yang tidak pantas untuk anak di bawah umur.' }
        ]
  };
    }
    if (rating === 'D13' || rating === 'R13' || rating === '13+') {
      return {
        badge: '13+',
        label: 'Remaja 13+ (Bimbingan Orang Tua)',
        color: '#f59e0b',
        bg: 'rgba(245,158,11,0.18)',
        items: [
          { tag: ' Laga Fantasi & Ledakan', level: 'Sedang', desc: isAction ? 'Koreografi aksi laga superhero dan adegan kehancuran berskala besar.' : 'Ketegangan drama ringan.' },
          { tag: ' Bahasa Gaul & Ringan', level: 'Ringan', desc: 'Bahasa sehari-hari remaja tanpa umpatan ekstrem.' },
          { tag: ' Unsur Ketegangan Sci-Fi', level: 'Ringan', desc: 'Efek visual futuristik dengan kejutan ringan.' }
        ]
  };
    }
    return {
      badge: 'SU',
      label: 'Semua Umur (General Audience)',
      color: '#22c55e',
      bg: 'rgba(34,197,94,0.18)',
      items: [
        { tag: ' Konten Ramah Keluarga', level: 'Aman', desc: 'Tidak ada kekerasan grafis, bahasa kasar, atau konten dewasa berbahaya.' },
        { tag: ' Edukatif & Menghibur', level: 'Positif', desc: 'Cocok ditonton oleh anak-anak, remaja, dan seluruh anggota keluarga.' }
      ]
  };
  },

  getAgeWarningText(rating) {
    if (rating === 'D21') return {
      age: '21+',
      title: 'KHUSUS DEWASA 21+',
      text: 'Film ini mengandung konten dewasa yang hanya sesuai untuk penonton berusia 21 TAHUN KE ATAS. Pastikan Anda memiliki identitas resmi untuk diverifikasi petugas bioskop.',
      color: '#dc2626'
  };
    return {
      age: '17+',
      title: 'BATAS USIA 17+',
      text: 'Film ini hanya diperuntukkan bagi penonton berusia 17 TAHUN KE ATAS. Mohon tunjukkan Kartu Tanda Penduduk (KTP) atau identitas resmi lainnya kepada petugas di pintu masuk studio.',
      color: '#ef4444'
  };
  },

  getSeatErgonomics(row) {
    const map = {
      'A': { icon: '', level: 'Kurang Nyaman', color: '#ef4444', text: 'Terlalu dekat layar. Sudut pandang >65°. Leher harus mendongak tajam. Tidak disarankan untuk film panjang.' },
      'B': { icon: '', level: 'Kurang Nyaman', color: '#f97316', text: 'Dekat layar. Sudut pandang ~60°. Mungkin kurang nyaman untuk leher dalam waktu lama.' },
      'C': { icon: '', level: 'Sangat Baik', color: '#22c55e', text: 'Sudut pandang ideal ~50°. Posisi leher optimal dan nyaman. Sangat direkomendasikan!' },
      'D': { icon: '', level: 'Terbaik', color: '#22c55e', text: 'Sudut pandang sempurna ~45°. Posisi leher paling rileks. Pilihan terbaik untuk kenyamanan maksimal!' },
      'E': { icon: '', level: 'Baik', color: '#84cc16', text: 'Sudut pandang ~38°. Nyaman untuk nonton film panjang. Sedikit jauh tapi masih jelas.' },
      'F': { icon: '', level: 'Cukup Baik', color: '#a3e635', text: 'Sudut pandang ~32°. Jarak sedikit jauh namun nyaman untuk leher. Baik untuk pengguna kacamata.' },
      'G': { icon: '', level: 'Paling Santai', color: '#ffd700', text: 'Sudut pandang paling lebar ~28°. Dapat melihat seluruh layar sekaligus. Ideal untuk yang suka pemandangan penuh.' }
  };
    return map[row] || map['D'];
  },

  // ── ROTASI SUDUT PANDANG & SIMULASI LEHER MATA ──────────────
  getSeatViewSimulation(row, col) {
    const colNum = parseInt(col) || 5;
    const center = 5.5;
    const delta = colNum - center;
    const yawAngle = Math.round(Math.abs(delta) * 5.6);
    let yawText = '';
    let yawDir = 'center';
    if (delta < -0.6) {
      yawText = `${yawAngle}° ke Kanan`;
      yawDir = 'right';
    } else if (delta > 0.6) {
      yawText = `${yawAngle}° ke Kiri`;
      yawDir = 'left';
    } else {
      yawText = '0° Tegak Lurus (Presisi Tengah)';
      yawDir = 'center';
    }

    const rowPitchMap = {
      'A': { pitch: 34, elev: 'Mendongak (+34°)', neckStatus: 'Beban Leher Berat', color: '#ef4444' },
      'B': { pitch: 25, elev: 'Mendongak (+25°)', neckStatus: 'Sedikit Pegal', color: '#f97316' },
      'C': { pitch: 17, elev: 'Mendongak Nyaman (+17°)', neckStatus: 'Nyaman Ergonomis', color: '#84cc16' },
      'D': { pitch: 11, elev: 'Sudut Emas (+11°)', neckStatus: 'Sangat Rileks / Sweet Spot', color: '#22c55e' },
      'E': { pitch: 8, elev: 'Sudut Emas (+8°)', neckStatus: 'Sangat Rileks / Sweet Spot', color: '#22c55e' },
      'F': { pitch: 4, elev: 'Sejajar Rileks (+4°)', neckStatus: 'Pandangan Santai', color: '#10b981' },
      'G': { pitch: 1, elev: 'Pandangan Datar (+1°)', neckStatus: 'Tanpa Beban Leher', color: '#ffd700' }
  };
    const rowInfo = rowPitchMap[row] || rowPitchMap['D'];

    let score = 'SANGAT IDEAL (SWEET SPOT)';
    let summary = '';
    if (['D', 'E'].includes(row) && Math.abs(delta) <= 2) {
      score = 'SANGAT IDEAL (SWEET SPOT)';
      summary = 'Posisi terbaik di studio bioskop! Pandangan tegak lurus layar dengan sudut pandang mata dan kenyamanan leher paling sempurna.';
    } else if (['C', 'F'].includes(row) && Math.abs(delta) <= 3) {
      score = 'IDEAL & NYAMAN';
      summary = 'Kenyamanan mata sangat baik, jarak layar proporsional dengan rotasi leher minimal.';
    } else if (['A', 'B'].includes(row)) {
      score = 'PERHATIAN SUDUT TINGGI';
      summary = 'Posisi dekat dengan layar. Otot leher perlu mendongak ke atas selama menonton film.';
    } else {
      score = 'SUDUT PANDANG SAMPING';
      summary = `Posisi di sisi samping. Penonton perlu sedikit menoleh (${yawText}) menghadap layar bioskop.`;
    }

    return {
      row,
      col: colNum,
      seatId: `${row}${colNum}`,
      yawAngle,
      yawText,
      yawDir,
      pitchAngle: rowInfo.pitch,
      pitchText: rowInfo.elev,
      neckStatus: rowInfo.neckStatus,
      color: rowInfo.color,
      score,
      summary
  };
  },

  // ── LocalStorage Helpers ────────────────────────────────────
  save(key, data) {
    try { localStorage.setItem('lt_' + key, JSON.stringify(data)); } catch (e) { }
  },

  load(key, fallback = null) {
    try {
      const d = localStorage.getItem('lt_' + key);
      return d ? JSON.parse(d) : fallback;
    } catch (e) { return fallback; }
  },

  getSelectedCity() {
    return this.load('selected_city') || 'Makassar';
  },

  setSelectedCity(city) {
    this.save('selected_city', city);
  },

  // ── Auth Helpers ────────────────────────────────────────────
  getCurrentUser() {
    let u = this.load('current_user');
    if (!u) {
      try {
        const raw = localStorage.getItem('layartix_session') || localStorage.getItem('layartix_user');
        if (raw) u = JSON.parse(raw);
      } catch (e) { }
    }
    return u;
  },

  setCurrentUser(user) {
    this.save('current_user', user);
    try {
      localStorage.setItem('layartix_user', JSON.stringify(user));
      const roleStr = user ? (user.adminRole || user.role || 'customer') : 'customer';
      const sessionObj = {
        id: user?.id,
        name: user?.name,
        username: user?.username || user?.email,
        email: user?.email,
        phone: user?.phone,
        role: roleStr,
        isAdmin: user?.role === 'admin',
        branchId: user?.branchId || null,
        branchName: user?.branchName || (user?.role === 'admin' ? 'Semua Cabang' : null),
        city: user?.city || null,
        loggedInAt: new Date().toISOString()
  };
      localStorage.setItem('layartix_session', JSON.stringify(sessionObj));
    } catch (e) { }
  },

  getSession() {
    try {
      const s = localStorage.getItem('layartix_session');
      return s ? JSON.parse(s) : null;
    } catch (e) { return null; }
  },

  logout() {
    localStorage.removeItem('lt_current_user');
    localStorage.removeItem('layartix_user');
    localStorage.removeItem('layartix_session');
  },

  requireAuth(role = 'customer') {
    const user = this.getCurrentUser();
    if (!user) {
      // Direct always to unified login page
      window.location.href = role === 'admin' ? '../../customer/html/login.html' : 'login.html';
      return null;
    }
    if (role && user.role !== role) {
      window.location.href = role === 'admin' ? '../../customer/html/login.html' : 'login.html';
      return null;
    }
    return user;
  },

  getUsers() {
    return this.load('users', []);
  },

  saveUsers(users) {
    this.save('users', users);
  },

  updateUserWallet(userId, newBalance) {
    const users = this.getUsers();
    const idx = users.findIndex(u => u.id === userId);
    if (idx >= 0) {
      users[idx].wallet = newBalance;
      this.saveUsers(users);
      const cu = this.getCurrentUser();
      if (cu && cu.id === userId) {
        cu.wallet = newBalance;
        this.setCurrentUser(cu);
      }
    }
  },

  // ── Bookings & Global Ticket Storage ───────────────────────
  saveTicketToStorage(ticketData) {
    if (!ticketData) return;
    try {
      let activeTickets = [];
      const raw = localStorage.getItem('layartix_active_tickets');
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) activeTickets = parsed;
        } catch (e) { }
      }
      // Pastikan status active
      if (!ticketData.status) ticketData.status = 'active';
      // Cek apakah ID sudah ada: update jika ada, push ke array jika baru (tidak menimpa data lain)
      const idx = activeTickets.findIndex(t => t.id === ticketData.id);
      if (idx >= 0) {
        activeTickets[idx] = ticketData;
      } else {
        activeTickets.push(ticketData);
      }
      localStorage.setItem('layartix_active_tickets', JSON.stringify(activeTickets));
      this.save('bookings', activeTickets);
    } catch (err) {
      console.error('saveTicketToStorage error:', err);
    }
  },

  getBookings() {
    // Membaca langsung dari layartix_active_tickets dan fallback lt_bookings
    try {
      const activeTicketsRaw = localStorage.getItem('layartix_active_tickets');
      if (activeTicketsRaw) {
        const parsed = JSON.parse(activeTicketsRaw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) { }
    return this.load('bookings', []);
  },

  saveBookings(bookings) {
    this.save('bookings', bookings);
    try {
      localStorage.setItem('layartix_active_tickets', JSON.stringify(bookings));
    } catch (e) { }
  },

  addBooking(booking) {
    const bookings = this.getBookings();
    this.saveTicketToStorage(booking);
  },

  getUserBookings(userId) {
    const all = this.getBookings();
    if (!userId) return all;
    return all.filter(b => b.userId === userId || !b.userId || b.userId === 'GUEST' || b.userId === 'u_test');
  },

  // ── F&B Orders ──────────────────────────────────────────────
  getFnbOrders() {
    return this.load('fnb_orders', []);
  },

  saveFnbOrders(orders) {
    this.save('fnb_orders', orders);
  },

  addFnbOrder(order) {
    const orders = this.getFnbOrders();
    orders.unshift(order);
    this.save('fnb_orders', orders);
  },

  // ── Movie Reviews with Spoiler Protection & Media Attachment ─────────
  getReviews(movieId) {
    if (!movieId) return [];
    // Cek localStorage spesifik key 'layartix_reviews_' + movieId
    const directKey = 'layartix_reviews_' + movieId;
    const directData = localStorage.getItem(directKey);
    if (directData) {
      try {
        const parsed = JSON.parse(directData);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) { }
    }

    const all = this.load('movie_reviews', {}) || {};
    if (all[movieId] && Array.isArray(all[movieId]) && all[movieId].length > 0) {
      return all[movieId];
    }

    // Default seed review khusus per film agar tidak tercampur
    const movieSeedReviews = {
      'm_clayface': [
        {
          id: 'rev_clayface_1',
          userName: 'Dion Saputra',
          userAvatar: '',
          rating: 5,
          date: '2 hari yang lalu',
          text: 'Efek riasan dan CGI Clayface beneran juara! Ketegangan psikologisnya dapet banget dari menit awal.',
          isSpoiler: false,
          likes: 31
        },
        {
          id: 'rev_clayface_2',
          userName: 'Siti Rahma',
          userAvatar: '',
          rating: 4,
          date: 'Kemarin',
          text: 'Adegan akhir saat sang aktor bertarung melawan bayangan dirinya sendiri memberikan twist mengejutkan yang gak disangka!',
          isSpoiler: true,
          likes: 19
        }
      ],
      'm_kuasagelap': [
        {
          id: 'rev_kuasa_1',
          userName: 'Rian Pratama',
          userAvatar: '',
          rating: 5,
          date: '1 hari yang lalu',
          text: 'Nuansa horor eksorsisme yang sangat mencekam dan berkelas. Sound design di studio Dolby Atmos bikin merinding!',
          isSpoiler: false,
          likes: 27
        },
        {
          id: 'rev_kuasa_2',
          userName: 'Budi Santoso',
          userAvatar: '',
          rating: 4,
          date: '2 hari yang lalu',
          text: 'Ternyata sosok yang kerasukan di awal cerita adalah kunci dari perjanjian kutukan keluarga sejak 30 tahun lalu.',
          isSpoiler: true,
          likes: 14
        }
      ],
      'm_pirunduk': [
        {
          id: 'rev_pirunduk_1',
          userName: 'Maya Anggraini',
          userAvatar: '',
          rating: 4,
          date: '3 hari yang lalu',
          text: 'Jumpscare-nya pas dan cerita folklor lokalnya dikemas sangat rapi dan menegangkan!',
          isSpoiler: false,
          likes: 15
        }
      ],
      'm_bapakjujur': [
        {
          id: 'rev_bapak_1',
          userName: 'Andi Wijaya',
          userAvatar: '',
          rating: 5,
          date: 'Kemarin',
          text: 'Komedi keluarga paling segar tahun ini! Satu studio ketawa terbahak-bahak melihat kelakuan si bapak.',
          isSpoiler: false,
          likes: 42
        }
      ],
      'm_streetfighter': [
        {
          id: 'rev_sf_1',
          userName: 'Fajar Nugraha',
          userAvatar: '',
          rating: 5,
          date: '2 hari yang lalu',
          text: 'Koreografi aksi bertarung dan visual hadoken luar biasa epik! Nostalgia masa kecil terbayar lunas.',
          isSpoiler: false,
          likes: 35
        }
      ]
  };

    const initial = movieSeedReviews[movieId] || [
      {
        id: 'rev_' + movieId + '_1',
        userName: 'Rian Pratama',
        userAvatar: '',
        rating: 5,
        date: '2 hari yang lalu',
        text: 'Pengalaman menonton yang sangat memuaskan di layar lebar. Sinematografi dan musik latarnya luar biasa!',
        isSpoiler: false,
        likes: 24
      },
      {
        id: 'rev_' + movieId + '_2',
        userName: 'Anisa Melati',
        userAvatar: '',
        rating: 4,
        date: 'Kemarin',
        text: 'Klimaks di babak ketiga menyimpan pengungkapan cerita rahasia yang sangat emosional dan tak terduga.',
        isSpoiler: true,
        likes: 18
      }
    ];

    all[movieId] = initial;
    this.save('movie_reviews', all);
    try {
      localStorage.setItem(directKey, JSON.stringify(initial));
    } catch (e) { }
    return initial;
  },

  addReview(movieId, review) {
    if (!movieId || !review) return [];
    const directKey = 'layartix_reviews_' + movieId;
    const current = this.getReviews(movieId);
    const updated = [review, ...current];

    // Simpan ke dictionary dan key individual
    const all = this.load('movie_reviews', {}) || {};
    all[movieId] = updated;
    this.save('movie_reviews', all);
    try {
      localStorage.setItem(directKey, JSON.stringify(updated));
    } catch (e) { }

    return updated;
  },

  getMovieRatingSummary(movieId) {
    const revs = this.getReviews(movieId);
    if (!revs || !revs.length) {
      return { average: 5.0, count: 0, formattedAvg: '5.0', starsText: '★★★★★' };
    }
    const sum = revs.reduce((acc, r) => acc + (Number(r.rating) || 5), 0);
    const avg = sum / revs.length;
    const rounded = Math.round(avg);
    const starsText = '★'.repeat(rounded) + '☆'.repeat(Math.max(0, 5 - rounded));
    return {
      average: avg,
      count: revs.length,
      formattedAvg: avg.toFixed(1),
      starsText: starsText
  };
  },

  // ── Traffic & Cinema Logistics Route ────────────────────────
  getCinemaTrafficInfo(cinema) {
    // Simulasi live traffic berdasarkan mall dan waktu
    const hour = new Date().getHours();
    const isRushHour = (hour >= 11 && hour <= 13) || (hour >= 16 && hour <= 20);
    const trafficLevels = ['Lancar', 'Padat Merayap', 'Macet'];

    // Deterministic traffic per cinema name
    const hash = (cinema.name || '').length % 3;
    const currentCondition = isRushHour ? (hash === 0 ? 'Macet Parah' : 'Padat Merayap') : (hash === 2 ? 'Ramai Lancar' : 'Lancar');
    const delayMinutes = isRushHour ? (hash === 0 ? 35 : 20) : 5;
    const statusColor = currentCondition.includes('Macet') ? '#ef4444' : (currentCondition.includes('Padat') ? '#f59e0b' : '#22c55e');


    return {
      status: currentCondition,
      color: statusColor,
      delayMinutes,
      isCongested: currentCondition.includes('Macet') || currentCondition.includes('Padat'),
      routeSummary: `Via Jalur Utama Mall ${cinema.mall}`,
      mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((cinema.name || '') + ' ' + (cinema.mall || '') + ' ' + (cinema.city || ''))}`
  };
  },

  // ── Seed Data ───────────────────────────────────────────────
  seedIfEmpty() {
    let users = this.getUsers();
    // Default system users jika belum ada
    const defaultSuperAdmin = {
      id: 'u_admin', name: 'Super Administrator', email: 'admin@layartix.com', username: 'admin',
      phone: '081200000000', password: 'admin123', role: 'admin', adminRole: 'super_admin',
      branchId: null, branchName: 'Semua Cabang (Super Admin)', city: null,
      wallet: 0, avatar: '', createdAt: new Date().toISOString()
  };
    const defaultBranchAdminNipah = {
      id: 'u_admin_nipah', name: 'Admin Nipah Mall XXI', email: 'nipah@layartix.com', username: 'admin_nipah',
      phone: '081211111111', password: 'nipah123', role: 'admin', adminRole: 'branch_admin',
      branchId: 'c_mks_4', branchName: 'XXI Nipah Park', city: 'Makassar',
      wallet: 0, avatar: '', createdAt: new Date().toISOString()
  };
    const defaultBranchAdminGorontalo = {
      id: 'u_admin_gorontalo', name: 'Admin Gorontalo Mall', email: 'gorontalo@layartix.com', username: 'admin_gorontalo',
      phone: '081222222222', password: 'gorontalo123', role: 'admin', adminRole: 'branch_admin',
      branchId: 'c_gorontalo_1', branchName: 'XXI Gorontalo Mall', city: 'Gorontalo',
      wallet: 0, avatar: '', createdAt: new Date().toISOString()
  };
    const defaultCustomer = {
      id: 'u_test', name: 'Budi Santoso', email: 'user@test.com', username: 'budi',
      phone: '081234567890', password: 'user123', role: 'customer',
      wallet: 500000, avatar: '', createdAt: new Date().toISOString()
  };

    if (users.length === 0) {
      users = [defaultSuperAdmin, defaultBranchAdminNipah, defaultBranchAdminGorontalo, defaultCustomer];
      this.saveUsers(users);

      // Seed sample bookings for test user
      const now = new Date();
      const sampleBookings = [
        {
          id: 'LTX-SAMPLE-001',
          userId: 'u_test',
          movieId: 'm1',
          movieTitle: 'Nusantara: Rise of the Dragon',
          movieRating: 'D13',
          cinemaId: 'c1',
          cinemaName: 'CGV Grand Indonesia',
          mall: 'Grand Indonesia',
          city: 'Jakarta Pusat',
          date: new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          time: '19:00',
          seats: ['D5', 'D6'],
          seatType: 'Regular',
          ticketPrice: 65000,
          totalTicket: 130000,
          fnbItems: [
            { id: 'f10', name: 'Combo A – Hemat', price: 40000, qty: 2 }
          ],
          totalFnb: 80000,
          tax: 21000,
          grandTotal: 231000,
          status: 'active',
          splitBill: false,
          paymentMethod: 'QRIS Standar (BCA/GoPay)',
          paidAt: new Date().toISOString(),
          qrData: 'LTX-SAMPLE-001|Nusantara|CGV Grand Indonesia|D5,D6|19:00',
          poster: 'https://picsum.photos/seed/dragon2024/300/450'
        },
        {
          id: 'LTX-SAMPLE-002',
          userId: 'u_test',
          movieId: 'm2',
          movieTitle: 'Cinta di Bawah Hujan',
          movieRating: 'SU',
          cinemaId: 'c2',
          cinemaName: 'XXI Plaza Senayan',
          mall: 'Plaza Senayan',
          city: 'Jakarta Selatan',
          date: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          time: '16:30',
          seats: ['E3'],
          seatType: 'Regular',
          ticketPrice: 55000,
          totalTicket: 55000,
          fnbItems: [],
          totalFnb: 0,
          tax: 5500,
          grandTotal: 60500,
          status: 'used',
          splitBill: false,
          paymentMethod: 'Transfer Bank VA (BCA)',
          paidAt: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString(),
          qrData: 'LTX-SAMPLE-002|Cinta di Bawah Hujan|XXI Plaza Senayan|E3|16:30',
          poster: 'https://picsum.photos/seed/romance2024/300/450'
        }
      ];
      this.saveBookings(sampleBookings);
    }
  },

  // ── Booking Session (for checkout flow) ──────────────────────
  setSession(data) { this.save('session', data); },
  getSession() { return this.load('session', {}); },
  clearSession() { localStorage.removeItem('lt_session'); },

  // ── Toast Notification ───────────────────────────────────────
  toast(message, type = 'success', duration = 3000) {
    const existing = document.getElementById('lt-toast');
    if (existing) existing.remove();

    const colors = {
      success: { bg: '#22c55e', icon: '' },
      error: { bg: '#ef4444', icon: '' },
      info: { bg: '#3b82f6', icon: '' },
      warning: { bg: '#f59e0b', icon: '' }
  };
    const c = colors[type] || colors.info;

    const toast = document.createElement('div');
    toast.id = 'lt-toast';
    toast.style.cssText = `
      position:fixed; bottom:90px; left:50%; transform:translateX(-50%) translateY(20px);
      background:${c.bg}; color:#fff; padding:12px 20px; border-radius:12px;
      font-size:14px; font-weight:500; z-index:99999; opacity:0;
      transition:all 0.3s; max-width:90vw; text-align:center;
      box-shadow:0 4px 20px rgba(0,0,0,0.4); display:flex; align-items:center; gap:8px;
      font-family:'Inter',sans-serif;
    `;
    toast.innerHTML = `<span>${c.icon}</span><span>${message}</span>`;
    document.body.appendChild(toast);

    setTimeout(() => { toast.style.opacity = '1'; toast.style.transform = 'translateX(-50%) translateY(0)'; }, 10);
    setTimeout(() => {
      toast.style.opacity = '0'; toast.style.transform = 'translateX(-50%) translateY(20px)';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  },

  // ── QR Code Generator ────────────────────────────────────────
  generateQR(containerId, data, size = 160) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';
    if (window.QRCode) {
      new QRCode(container, {
        text: data || 'LTX-TICKET',
        width: size, height: size,
        colorDark: '#000000', colorLight: '#ffffff',
        correctLevel: QRCode.CorrectLevel.M
      });
    } else {
      // Fallback: show text QR placeholder
      container.style.cssText = `width:${size}px;height:${size}px;background:#fff;display:flex;align-items:center;justify-content:center;border-radius:8px;padding:8px;`;
      container.innerHTML = `<div style="font-size:9px;color:#000;word-break:break-all;text-align:center">${data}</div>`;
    }
  }
};

// Auto-initialize movies and seed data on load
LT.initMovies();
LT.seedIfEmpty();
LT.initFnbMenu();

// Global function to save ticket and redirect immediately without loading delay
window.saveAndRedirectToTickets = function (ticketData) {
  try {
    if (!ticketData) return;

    // Ensure all critical fields exist
    const bookingId = ticketData.id || ('LTX-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).substr(2, 4).toUpperCase());
    const movieTitle = ticketData.movieTitle || 'Avatar: Fire & Ash';
    const cinemaName = ticketData.cinemaName || 'XXI Trans Studio Mall Makassar';
    const city = ticketData.city || 'Makassar';
    const date = ticketData.date || new Date().toISOString().split('T')[0];
    const time = ticketData.time || '19:00';
    const deliveryStudio = ticketData.deliveryStudio || ticketData.studio || 'Studio 1';
    let seats = ticketData.seats || ['C5', 'C6'];
    if (typeof seats === 'string') {
      seats = seats.split(',').map(s => s.trim()).filter(Boolean);
    }
    const poster = ticketData.poster || 'https://picsum.photos/seed/' + (ticketData.movieId || 'avatar3') + '/400/600';
    const status = ticketData.status || 'active';
    const paidAt = ticketData.paidAt || new Date().toISOString();
    const qrData = ticketData.qrData || `LAYARTIX|${bookingId}|${movieTitle}|${cinemaName}|${seats.join(',')}`;

    const completeBooking = {
      ...ticketData,
      id: bookingId,
      movieTitle,
      cinemaName,
      city,
      date,
      time,
      deliveryStudio,
      seats,
      poster,
      status,
      paidAt,
      qrData
  };

    // 1. Ambil array tiket yang sudah ada
    let activeTickets = [];
    const raw = localStorage.getItem('layartix_active_tickets');
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) activeTickets = parsed;
      } catch (e) {
        console.error('Error parse layartix_active_tickets:', e);
      }
    }

    // 2. Append to array (push) jika baru, atau perbarui jika ID sama (tidak menimpa data lama)
    const existingIdx = activeTickets.findIndex(t => t.id === completeBooking.id);
    if (existingIdx >= 0) {
      activeTickets[existingIdx] = completeBooking;
    } else {
      activeTickets.push(completeBooking);
    }

    // 3. Simpan langsung ke localStorage layartix_active_tickets
    localStorage.setItem('layartix_active_tickets', JSON.stringify(activeTickets));

    // Sinkronkan ke LT Data Store jika tersedia & simpan notifikasi session
    if (typeof LT !== 'undefined') {
      if (typeof LT.save === 'function') LT.save('bookings', activeTickets);
      if (typeof LT.setSession === 'function') {
        LT.setSession({ bookingId: completeBooking.id, booking: completeBooking });
      }
    }

    // 4. Jika fungsi render tiket tersedia di window, panggil instan
    if (typeof window.renderActiveTickets === 'function') {
      window.renderActiveTickets();
    } else if (typeof window.loadActiveTickets === 'function') {
      window.loadActiveTickets();
    }

    // 5. Langsung redirect ke halaman tiket tanpa loading macet
    window.location.href = 'tiket.html';
  } catch (err) {
    console.error('saveAndRedirectToTickets error:', err);
    window.location.href = 'tiket.html';
  }
};

// ── Global Smart Navigation Helper ────────────────────────────
function handleSmartBack(fallbackUrl = 'beranda.html') {
  // Jika sedang di tampilan checkout pada fnb.html, kembali ke tampilan menu katalog F&B
  if (typeof switchView === 'function' && document.getElementById('viewCheckout') && document.getElementById('viewCheckout').style.display !== 'none') {
    switchView('menu');
    return;
  }

  // Jika ada riwayat sebelumnya dalam domain aplikasi yang sama
  if (window.history.length > 1 && document.referrer && document.referrer.includes(window.location.host)) {
    window.history.back();
  } else {
    window.location.href = fallbackUrl;
  }
}
window.handleSmartBack = handleSmartBack;
function syncAllUserAvatars() {
  const saved = localStorage.getItem('layartix_user_avatar');
  document.querySelectorAll('.user-avatar-img').forEach(img => {
    if (saved) {
      img.src = saved;
      img.style.display = 'block';
    } else {
      img.src = '';
      img.style.display = 'none';
    }
  });

  document.querySelectorAll('.user-avatar-fallback').forEach(el => {
    el.style.display = saved ? 'none' : 'inline-block';
  });

  document.querySelectorAll('.user-avatar-svg').forEach(svg => {
    svg.style.display = saved ? 'none' : 'block';
  });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncAllUserAvatars);
  } else {
    syncAllUserAvatars();
  }
}




// ── Pengaturan Ukuran Tulisan Global (Aksesibilitas) ──
(function () {
  const FONT_SCALES = {
    'normal': '1',
    'besar': '1.1',
    'sangat-besar': '1.2'
  };

  window.applyAppFontSize = function (size) {
    const key = FONT_SCALES[size] ? size : 'normal';
    document.documentElement.style.zoom = FONT_SCALES[key];
    const isDarkSurfaceTheme = document.documentElement.getAttribute('data-lt-theme') === 'crimson_noir';
    document.querySelectorAll('.font-size-opt').forEach(btn => {
      const isActive = btn.dataset.size === key;
      btn.style.setProperty('background', isActive ? 'var(--lt-accent)' : 'var(--lt-surface)', 'important');
      btn.style.setProperty('background-image', 'none', 'important');
      btn.style.setProperty('color', isActive ? 'var(--lt-accent-text)' : (isDarkSurfaceTheme ? '#F8F0E5' : 'var(--lt-text)'), 'important');
      btn.style.setProperty('border-color', isDarkSurfaceTheme ? '#F8F0E5' : 'var(--lt-border)', 'important');
      btn.style.setProperty('font-weight', isActive ? '700' : '500', 'important');
    });
  };

  window.setAppFontSize = function (size) {
    const key = FONT_SCALES[size] ? size : 'normal';
    localStorage.setItem('layartix_font_size', key);
    window.applyAppFontSize(key);
    if (typeof LT !== 'undefined' && typeof LT.toast === 'function') {
      const label = key === 'sangat-besar' ? 'Sangat Besar' : (key === 'besar' ? 'Besar' : 'Normal');
      LT.toast('Ukuran tulisan diubah ke ' + label, 'success', 2000);
    }
  };

  const savedSize = localStorage.getItem('layartix_font_size') || 'normal';
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => window.applyAppFontSize(savedSize));
  } else {
    window.applyAppFontSize(savedSize);
  }
})();


// ── Parser & Validator NIK 16 Digit Indonesia ──
(function () {
  window.LT = window.LT || {};

  window.LT.parseNIK = function (nik) {
    const clean = String(nik || '').trim();
    if (!/^\d{16}$/.test(clean)) {
      return { valid: false, error: 'NIK harus terdiri dari tepat 16 digit angka.' };
    }
    let day = parseInt(clean.substring(6, 8), 10);
    const month = parseInt(clean.substring(8, 10), 10);
    const yy = parseInt(clean.substring(10, 12), 10);

    let gender = 'Laki-laki';
    if (day > 40) {
      day -= 40;
      gender = 'Perempuan';
    }

    if (day < 1 || day > 31 || month < 1 || month > 12) {
      return { valid: false, error: 'Tanggal atau bulan lahir pada NIK tidak valid.' };
    }

    const now = new Date();
    const currentYY = now.getFullYear() % 100;
    const fullYear = yy <= currentYY ? 2000 + yy : 1900 + yy;
    const birthDate = new Date(fullYear, month - 1, day);

    if (birthDate.getMonth() !== month - 1 || birthDate.getDate() !== day) {
      return { valid: false, error: 'Kombinasi tanggal lahir pada NIK tidak valid.' };
    }

    let age = now.getFullYear() - fullYear;
    const mDiff = now.getMonth() - (month - 1);
    if (mDiff < 0 || (mDiff === 0 && now.getDate() < day)) {
      age--;
    }

    return { valid: true, age, gender, birthDate };
  };

  window.LT.maskNIK = function (nik) {
    const clean = String(nik || '').trim();
    if (clean.length !== 16) return '-';
    return clean.substring(0, 6) + '******' + clean.substring(12, 16);
  };

  window.LT.getMinAgeFromRating = function (rating) {
    const r = String(rating || '').toUpperCase();
    if (r.includes('21')) return 21;
    if (r.includes('18')) return 18;
    return 0;
  };
})();


// ── Sistem Tema Dinamis (localStorage "layartix_theme_preset" + CSS Variables) ──
(function () {
  const THEME_MAP = {
    vintage: {
      '--lt-bg': '#FFF9F4',
      '--lt-surface': '#F9DCE5',
      '--lt-sub': '#FFF9F4',
      '--lt-text': '#2B1E1F',
      '--lt-muted': '#5A2D3C',
      '--lt-border': '#C99AA9',
      '--lt-accent': '#7A3E52',
      '--lt-accent-text': '#FFF9F4',
      '--lt-nav-active-bg': '#FFF9F4',
      '--lt-nav-active-text': '#7A3E52'
    },
    crimson_noir: {
      '--lt-bg': '#F8F0E5',
      '--lt-surface': '#082052',
      '--lt-sub': '#15326E',
      '--lt-text': '#082052',
      '--lt-muted': '#3D4E73',
      '--lt-border': '#082052',
      '--lt-accent': '#082052',
      '--lt-accent-text': '#F8F0E5',
      '--lt-nav-active-bg': '#F8F0E5',
      '--lt-nav-active-text': '#082052'
    },
    amber_terracotta: {
      '--lt-bg': '#FBF2E6',
      '--lt-surface': '#FBF2E6',
      '--lt-sub': '#EDA84F',
      '--lt-text': '#231308',
      '--lt-muted': '#231308',
      '--lt-border': '#C45B17',
      '--lt-accent': '#C45B17',
      '--lt-accent-text': '#FFFFFF',
      '--lt-nav-active-bg': '#231308',
      '--lt-nav-active-text': '#FBF2E6'
    }
  };

  window.ltPurgeGoldEverywhere = function () {
    document.querySelectorAll('[style]').forEach(el => {
      if (el.closest('footer') || el.closest('[class*="footer"]')) return;
      if (el.matches('img, .seat, .legend-box, .inset-0, .inset-0 *')) return;
      const st = (el.getAttribute('style') || '').toLowerCase();
      if (/ffd35c|f5b92e|ffd700|ffe07d|c98712|f59e0b|fbbf24|eab308|854d0e|713f12|255,\s*211,\s*92|255,\s*215,\s*0|245,\s*185,\s*46|245,\s*158,\s*11|linear-gradient/.test(st)) {
        el.style.backgroundImage = 'none';
        if (el.matches('.btn-primary, .btn-age-confirm, .date-tab.active, .time-pill.selected, [type="submit"]')) {
          el.style.backgroundColor = 'var(--lt-accent)';
          el.style.color = 'var(--lt-accent-text)';
        } else {
          if (el.style.backgroundColor) el.style.backgroundColor = 'var(--lt-surface)';
          if (el.style.color) el.style.color = 'var(--lt-text)';
        }
        if (el.style.borderColor) el.style.borderColor = 'var(--lt-border)';
      }
    });
  };

  window.ltSweepAllMenus = function () {
    if (localStorage.getItem('layartix_theme_preset') === 'amber_terracotta') {
      window.ltNormalizeTicketBoxes();
      window.ltEnsureReadableText();
      return;
    }
    window.ltNormalizeTicketBoxes();
    window.ltEnsureReadableText();
    window.ltCleanMovieModalYellow();
    window.ltPurgeGoldEverywhere();
  };

  function burstSweep() {
    window.ltSweepAllMenus();
    [80, 250, 600].forEach(ms => setTimeout(window.ltSweepAllMenus, ms));
  }

  ['click', 'change', 'hashchange', 'popstate'].forEach(evt => {
    window.addEventListener(evt, () => {
      if (localStorage.getItem('layartix_theme_preset')) {
        requestAnimationFrame(() => window.ltSweepAllMenus());
      }
    });
  });

  window.ltAuditMenus = function () {
    const remaining = [];
    document.querySelectorAll('[style]').forEach(el => {
      if (el.closest('footer') || el.closest('[class*="footer"]') || el.matches('img, .seat, .legend-box')) return;
      const st = (el.getAttribute('style') || '').toLowerCase();
      if (/ffd35c|f5b92e|ffd700|ffe07d|c98712|f59e0b|fbbf24|eab308/.test(st)) {
        remaining.push(el.tagName + (el.id ? '#' + el.id : '') + (el.className ? '.' + String(el.className).split(' ')[0] : ''));
      }
    });
    return { count: remaining.length, items: remaining };
  };

  window.ltCleanMovieModalYellow = function () {
    const modal = document.getElementById('movieModalContent');
    if (!modal) return;
    modal.querySelectorAll('[style]').forEach(el => {
      if (el.matches('img, .inset-0, .inset-0 *')) return;
      const st = (el.getAttribute('style') || '').toLowerCase();
      if (/ffd35c|f5b92e|ffd700|ffe07d|255,\s*211,\s*92|255,\s*215,\s*0|245,\s*185,\s*46/.test(st)) {
        el.style.backgroundImage = 'none';
        if (el.style.backgroundColor) el.style.backgroundColor = 'var(--lt-surface)';
        if (el.style.color) el.style.color = 'var(--lt-text)';
        if (el.style.borderColor) el.style.borderColor = 'var(--lt-border)';
      }
    });
  };

  window.ltEnsureReadableText = function () {
    const curTheme = document.documentElement.getAttribute('data-lt-theme') || localStorage.getItem('layartix_theme_preset');
    if (curTheme === 'amber_terracotta') return;
    const isRoyalNavy = curTheme === 'crimson_noir';
    if (curTheme === 'vintage') {
      document.querySelectorAll('#payBox_split, .split-tracker-card, #splitContributorsList > div').forEach(el => {
        el.style.setProperty('background', '#FFF9F4', 'important');
        el.style.setProperty('background-image', 'none', 'important');
        el.style.setProperty('backdrop-filter', 'none', 'important');
        el.style.setProperty('border-color', '#713B4B', 'important');
        el.style.setProperty('opacity', '1', 'important');
      });
      document.querySelectorAll('#splitQrContainer, #splitQrContainer *').forEach(el => {
        el.style.setProperty('background', '#FFFFFF', 'important');
        el.style.setProperty('filter', 'none', 'important');
      });
      document.querySelectorAll('body *:not(img):not(canvas):not(script):not(style)').forEach(el => {
        if (el.closest('footer') || el.closest('[class*="footer"]')) return;
        if (el.closest('.modal-overlay:not(.open), .fullscreen-ticket-modal:not(.open)')) return;
        if (el.closest('.desktop-nav-link.active, .nav-tab.active, .date-tab.active')) return;
        if (el.matches('button, .btn, [type="button"], [type="submit"], .badge') || el.closest('button, .btn')) return;
        if (el.matches('.inset-0, .inset-0 *')) return;
        el.style.setProperty('color', '#2B1E1F', 'important');
        el.style.setProperty('-webkit-text-fill-color', '#2B1E1F', 'important');
        el.style.setProperty('opacity', '1', 'important');
        if (el.tagName === 'SVG' || el.closest('svg')) {
          el.style.setProperty('stroke', '#2B1E1F', 'important');
        }
      });
    }
    try {
      if (window.__ltSweepRunning) return;
      window.__ltSweepRunning = true;
      const parseRgb = (str) => {
        const m = String(str || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
        if (!m) return null;
        const a = m[4] !== undefined ? parseFloat(m[4]) : 1;
        return a < 0.25 ? null : { r: +m[1], g: +m[2], b: +m[3] };
      };
      const getEffectiveBg = (el) => {
        if (el.closest('.modal') && !el.closest('#ageModalRatingBadge, .btn-outline, .btn-age-confirm, .btn-primary')) {
          const modalEl = el.closest('.modal');
          const mBg = parseRgb(getComputedStyle(modalEl).backgroundColor);
          if (mBg) return mBg;
          return { r: 255, g: 249, b: 235 };
        }
        let p = el;
        while (p && p !== document.documentElement) {
          const cs = getComputedStyle(p);
          const rgb = parseRgb(cs.backgroundColor);
          if (rgb) return rgb;
          if (cs.backgroundImage && cs.backgroundImage.includes('gradient')) {
            const m = cs.backgroundImage.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
            if (m) return { r: +m[1], g: +m[2], b: +m[3] };
          }
          p = p.parentElement;
        }
        const isVintage = document.documentElement.getAttribute('data-lt-theme') === 'vintage'
          || document.documentElement.getAttribute('data-theme') === 'vintage'
          || document.body?.classList.contains('vintage')
          || localStorage.getItem('layartix_theme_preset') === 'vintage';
        const isCrimsonNoir = document.documentElement.getAttribute('data-lt-theme') === 'crimson_noir'
          || document.documentElement.getAttribute('data-theme') === 'crimson_noir'
          || document.body?.classList.contains('crimson_noir')
          || localStorage.getItem('layartix_theme_preset') === 'crimson_noir';
        return isVintage ? { r: 255, g: 249, b: 235 } : (isCrimsonNoir ? { r: 248, g: 240, b: 229 } : null);
      };
      const isCrimsonNoirTheme = document.documentElement.getAttribute('data-lt-theme') === 'crimson_noir'
        || document.documentElement.getAttribute('data-theme') === 'crimson_noir'
        || document.body?.classList.contains('crimson_noir')
        || localStorage.getItem('layartix_theme_preset') === 'crimson_noir';
      const lightTextColor = isCrimsonNoirTheme ? '#0F2347' : '#2B1E1F';
      document.querySelectorAll('button, [role="button"], a, label, .badge, .pill, .tab, .date-tab, .time-pill, .seat-type-tab, .pay-method-pill, .cat-btn, .filter-chip, .btn-share-qr, h1, h2, h3, h4, .section-title, .card-title, .modal-title, .modal-body p').forEach(el => {
        if (el.closest('footer, [class*="footer"], #heroWrap, #heroSlides, .movie-card, .modal-overlay:not(.open), .fullscreen-ticket-modal:not(.open)')) return;
        if (el.matches('img, .seat, .seat *') || el.disabled || el.getAttribute('aria-disabled') === 'true' || el.getAttribute('data-age-locked') === 'true') return;
        const rect = el.getBoundingClientRect();
        if (rect.height > 160) return;
        const rgb = getEffectiveBg(el);
        if (!rgb) return;
        const lum = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
        if (lum < 0.45 || (rgb.r >= 60 && rgb.r <= 175 && rgb.g <= 110 && rgb.b <= 145 && lum < 0.55)) {
          [el, ...el.querySelectorAll('span, a, label, strong, i, svg, path, use')].forEach(node => {
            node.style.setProperty('color', '#FFFFFF', 'important');
            node.style.setProperty('-webkit-text-fill-color', '#FFFFFF', 'important');
            node.style.setProperty('opacity', '1', 'important');
            if (node.tagName === 'SVG' || node.closest('svg')) {
              node.style.setProperty('stroke', '#FFFFFF', 'important');
            }
          });
        } else {
          [el, ...el.querySelectorAll('span, a, label, strong, i, svg, path, use')].forEach(node => {
            node.style.setProperty('color', lightTextColor, 'important');
            node.style.setProperty('-webkit-text-fill-color', lightTextColor, 'important');
            node.style.setProperty('opacity', '1', 'important');
            if (node.tagName === 'SVG' || node.closest('svg')) {
              node.style.setProperty('stroke', lightTextColor, 'important');
            }
          });
        }
      });
      const isVintageTheme = document.documentElement.getAttribute('data-lt-theme') === 'vintage'
        || document.documentElement.getAttribute('data-theme') === 'vintage'
        || document.body?.classList.contains('vintage')
        || localStorage.getItem('layartix_theme_preset') === 'vintage';
      if (isVintageTheme) {
        document.querySelectorAll('nav *, footer *, header *, main *, .modal-overlay.open *, .toast *, [class*="chat"] *, button, [role="button"], a, label, input, select, textarea, .badge, .pill, .tab, h1, h2, h3, h4, p, span').forEach(el => {
          if (el.matches('img, canvas, video, script, style') || el.closest('.modal-overlay:not(.open), .fullscreen-ticket-modal:not(.open)')) return;
          const rgb = getEffectiveBg(el);
          if (!rgb) return;
          const lum = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
          const isDark = lum < 0.45 || (rgb.r >= 60 && rgb.r <= 175 && rgb.g <= 110 && rgb.b <= 145 && lum < 0.55);
          const fg = isDark ? '#FFFFFF' : '#2B1E1F';
          if (el.matches('.warning-icon, .menu-icon, #ageModalIcon') || (el.closest('svg') && !el.closest('.modal-close'))) return;
          el.style.setProperty('color', fg, 'important');
          el.style.setProperty('-webkit-text-fill-color', fg, 'important');
          el.style.setProperty('opacity', '1', 'important');
          if (el.tagName === 'SVG' && el.closest('.modal-close')) {
            el.style.setProperty('stroke', fg, 'important');
          }
        });
        if (!window.__ltSakuraHoverInit) {
          window.__ltSakuraHoverInit = true;
          ['mouseenter', 'mouseleave', 'focusin', 'focusout'].forEach(evt => {
            document.addEventListener(evt, () => {
              const p = localStorage.getItem('layartix_theme_preset');
              if (p === 'vintage' || p === 'crimson_noir') {
                requestAnimationFrame(() => window.ltEnsureReadableText && window.ltEnsureReadableText());
              }
            }, true);
          });
        }
      }
      const isCrimsonFull = document.documentElement.getAttribute('data-lt-theme') === 'crimson_noir'
        || document.documentElement.getAttribute('data-theme') === 'crimson_noir'
        || document.body?.classList.contains('crimson_noir')
        || localStorage.getItem('layartix_theme_preset') === 'crimson_noir';
      if (isCrimsonFull) {
        document.querySelectorAll('nav *, footer *, header *, main *, .modal-overlay.open *, .toast *, [class*="chat"] *, button, [role="button"], a, label, input, select, textarea, .badge, .pill, .tab, h1, h2, h3, h4, p, span, small, strong').forEach(el => {
          if (el.matches('img, canvas, video, script, style') || el.closest('.modal-overlay:not(.open), .fullscreen-ticket-modal:not(.open)')) return;
          const rgb = getEffectiveBg(el);
          if (!rgb) return;
          const lum = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
          const isDark = lum < 0.45 || (rgb.r >= 60 && rgb.r <= 175 && rgb.g <= 110 && rgb.b <= 145 && lum < 0.55);
          const fg = isDark ? '#FFFFFF' : '#0F2347';
          if (el.matches('.warning-icon, .menu-icon, #ageModalIcon') || (el.closest('svg') && !el.closest('.modal-close'))) return;
          el.style.setProperty('color', fg, 'important');
          el.style.setProperty('-webkit-text-fill-color', fg, 'important');
          el.style.setProperty('opacity', '1', 'important');
          if (el.tagName === 'SVG' && el.closest('.modal-close')) {
            el.style.setProperty('stroke', fg, 'important');
          }
          if (el.matches('button:not(.modal-close), [role="button"], .date-tab, .time-pill, .tab, .filter-chip, select, .desktop-nav-link, .nav-tab')) {
            const isLocked = el.disabled || el.getAttribute('aria-disabled') === 'true' || el.getAttribute('data-age-locked') === 'true';
            el.style.setProperty('border', `1.5px solid ${isDark ? '#A9C1EA' : '#0F2347'}`, 'important');
            el.style.setProperty('border-radius', '10px', 'important');
            if (!isLocked) el.style.setProperty('cursor', 'pointer', 'important');
          }
        });
      }
    } catch (e) {} finally {
      window.__ltSweepRunning = false;
    }
    document.querySelectorAll('.date-tab.active, .date-tab.active *, .date-tab[aria-pressed="true"], .date-tab[aria-pressed="true"] *').forEach(el => {
      el.style.setProperty('color', '#FFFFFF', 'important');
      el.style.setProperty('-webkit-text-fill-color', '#FFFFFF', 'important');
      el.style.setProperty('opacity', '1', 'important');
    });
    if (document.documentElement.getAttribute('data-lt-theme') === 'vintage' || localStorage.getItem('layartix_theme_preset') === 'vintage') {
      document.querySelectorAll('.date-tab:not(.active):not([aria-pressed="true"]), .date-tab:not(.active):not([aria-pressed="true"]) *').forEach(el => {
        el.style.setProperty('color', '#2B1E1F', 'important');
        el.style.setProperty('-webkit-text-fill-color', '#2B1E1F', 'important');
        el.style.setProperty('opacity', '1', 'important');
      });
    }
    if (document.documentElement.getAttribute('data-lt-theme') === 'crimson_noir' || localStorage.getItem('layartix_theme_preset') === 'crimson_noir') {
      document.querySelectorAll('.date-tab:not(.active):not([aria-pressed="true"]), .date-tab:not(.active):not([aria-pressed="true"]) *').forEach(el => {
        el.style.setProperty('color', '#0F2347', 'important');
        el.style.setProperty('-webkit-text-fill-color', '#0F2347', 'important');
        el.style.setProperty('opacity', '1', 'important');
      });
    }
    const isVintagePreset = document.documentElement.getAttribute('data-lt-theme') === 'vintage'
      || localStorage.getItem('layartix_theme_preset') === 'vintage';
    const isCrimsonPreset = document.documentElement.getAttribute('data-lt-theme') === 'crimson_noir'
      || localStorage.getItem('layartix_theme_preset') === 'crimson_noir';
    document.querySelectorAll('.fnb-order-card *, .delivery-tracker *, .ticket-card *, .classic-ticket-wrapper *').forEach(el => {
      if (el.closest('footer') || el.closest('[class*="footer"]')) return;
      if (el.matches('button, .btn, [type="button"], [type="submit"], .badge, .pill, .tab, .date-tab, .time-pill') || el.closest('button, .btn, [role="button"], .badge, .pill, .tab, .date-tab, .time-pill')) return;
      el.style.opacity = '1';
      if (isCrimsonPreset) {
        el.style.color = el.closest('.delivery-tracker') ? '#0F2347' : '#FFFFFF';
      } else {
        el.style.color = isRoyalNavy ? '#F8F0E5' : (isVintagePreset ? '#2B1E1F' : 'var(--lt-text)');
      }
    });
    if (isCrimsonPreset) {
      document.querySelectorAll('.delivery-tracker').forEach(box => {
        box.style.setProperty('background', '#FFF9EB', 'important');
        box.style.setProperty('border', '1px solid rgba(15, 35, 71, 0.25)', 'important');
      });
      document.querySelectorAll('.ticket-card .badge, .ticket-card .pill').forEach(b => {
        b.style.setProperty('color', '#FFFFFF', 'important');
        b.style.setProperty('border-color', '#FFFFFF', 'important');
      });
    }
    const isLightModal = true;
    const isCrimsonModal = document.documentElement.getAttribute('data-lt-theme') === 'crimson_noir'
      || localStorage.getItem('layartix_theme_preset') === 'crimson_noir';
    const modalTextColor = !isLightModal ? '#B0E4CC' : (isCrimsonModal ? '#0F2347' : '#000000');
    document.querySelectorAll('#ageWarningModal .modal-title, #ageWarningModal .modal-close, #ageWarningModal #ageModalMovieTitle, #ageWarningModal #ageModalRatingDesc, #ageWarningModal #ageModalMessage, #ageWarningModal .modal-body p, #ageWarningModal .modal-body div, #ageWarningModal .modal-body span, #ageWarningModal svg, #ageWarningModal path').forEach(el => {
      if (el.closest('#ageModalRatingBadge, .btn-outline, .btn-age-confirm')) return;
      el.style.setProperty('color', modalTextColor, 'important');
      el.style.setProperty('-webkit-text-fill-color', modalTextColor, 'important');
      el.style.setProperty('opacity', '1', 'important');
      if (el.tagName === 'SVG' || el.tagName === 'PATH' || el.closest('svg')) {
        el.style.setProperty('stroke', modalTextColor, 'important');
      }
    });
    document.querySelectorAll('#ageWarningModal #ageModalRatingBadge, #ageWarningModal .btn-outline, #ageWarningModal .btn-age-confirm').forEach(el => {
      el.style.setProperty('background', 'var(--lt-accent)', 'important');
      el.style.setProperty('color', '#FFFFFF', 'important');
      el.style.setProperty('opacity', '1', 'important');
    });
    document.querySelectorAll('.movie-title').forEach(el => {
      el.style.setProperty('color', isRoyalNavy ? '#F8F0E5' : 'var(--lt-text)', 'important');
      el.style.setProperty('opacity', '1', 'important');
    });
    document.querySelectorAll('.section-sub').forEach(el => {
      el.style.setProperty('color', 'var(--lt-muted)', 'important');
      el.style.setProperty('opacity', '1', 'important');
    });
    document.querySelectorAll('.movie-meta, .movie-genre, .movie-meta span').forEach(el => {
      el.style.setProperty('color', isRoyalNavy ? '#C8D0E0' : 'var(--lt-muted)', 'important');
      el.style.setProperty('opacity', '1', 'important');
    });
    document.querySelectorAll('.movie-info').forEach(el => {
      el.style.setProperty('background', 'var(--lt-surface)', 'important');
      el.style.setProperty('background-image', 'none', 'important');
    });
    document.querySelectorAll('.cinema-card *:not(button):not(.btn):not(.time-pill)').forEach(el => {
      if (el.closest('footer') || el.closest('[class*="footer"]')) return;
      el.style.setProperty('color', isRoyalNavy ? '#F8F0E5' : 'var(--lt-text)', 'important');
      el.style.setProperty('opacity', '1', 'important');
    });
    document.querySelectorAll('.cinema-card .badge, .cinema-card .format-badge, .cinema-card .cinema-tag').forEach(el => {
      el.style.setProperty('background', 'var(--lt-sub)', 'important');
      el.style.setProperty('color', isRoyalNavy ? '#F8F0E5' : 'var(--lt-text)', 'important');
      el.style.setProperty('border-color', isRoyalNavy ? '#F8F0E5' : 'var(--lt-border)', 'important');
      el.style.setProperty('opacity', '1', 'important');
    });
    document.querySelectorAll('.time-pill.passed, .time-pill:disabled').forEach(el => {
      el.style.setProperty('opacity', '0.78', 'important');
      el.style.setProperty('color', isRoyalNavy ? '#F8F0E5' : 'var(--lt-text)', 'important');
      el.style.setProperty('border', '1px dashed ' + (isRoyalNavy ? '#C8D0E0' : 'var(--lt-border)'), 'important');
      el.style.setProperty('background', 'transparent', 'important');
    });
    document.querySelectorAll('#movieModalContent .border-b span.rounded-full').forEach(el => {
      el.style.setProperty('background', 'var(--lt-sub)', 'important');
      el.style.setProperty('color', isRoyalNavy ? '#FFFFFF' : '#000000', 'important');
      el.style.setProperty('border', '1px solid var(--lt-border)', 'important');
      el.style.setProperty('opacity', '1', 'important');
    });
    const isDarkModal = false;
    document.querySelectorAll('#movieModalContent .border-b span > span').forEach(dot => {
      dot.style.setProperty('box-shadow', 'none', 'important');
      dot.style.setProperty('background', isDarkModal ? '#B0E4CC' : '#000000', 'important');
      dot.style.setProperty('opacity', '1', 'important');
    });
    document.querySelectorAll('#movieModalContent .border-b > span:first-child').forEach(el => {
      el.style.setProperty('color', isDarkModal ? '#B0E4CC' : '#000000', 'important');
      el.style.setProperty('-webkit-text-fill-color', isDarkModal ? '#B0E4CC' : '#000000', 'important');
      el.style.setProperty('opacity', '1', 'important');
    });
    document.querySelectorAll('.auth-ambient').forEach(el => {
      el.style.setProperty('display', 'none', 'important');
    });
    document.querySelectorAll('.auth-centered-wrapper').forEach(el => {
      el.style.setProperty('background', 'var(--lt-bg)', 'important');
      el.style.setProperty('background-image', 'none', 'important');
    });
    document.querySelectorAll('.login-card, .auth-card').forEach(el => {
      el.style.setProperty('background', isRoyalNavy ? '#0D1B3E' : 'var(--lt-surface)', 'important');
      el.style.setProperty('background-image', 'none', 'important');
      el.style.setProperty('border-color', isRoyalNavy ? '#334155' : 'var(--lt-border)', 'important');
      el.style.setProperty('box-shadow', 'none', 'important');
    });
    document.querySelectorAll('.login-card button, .auth-card button').forEach(el => {
      el.style.setProperty('box-shadow', 'none', 'important');
    });
    document.querySelectorAll('.auth-card .input-container button, .auth-card .input-container svg, .login-card .input-container button, .login-card .input-container svg').forEach(el => {
      el.style.setProperty('color', '#000000', 'important');
      el.style.setProperty('stroke', '#000000', 'important');
      el.style.setProperty('opacity', '1', 'important');
      el.style.setProperty('background', 'transparent', 'important');
    });
    document.querySelectorAll('.auth-nav-tabs').forEach(nav => {
      nav.style.setProperty('gap', '8px', 'important');
      nav.style.setProperty('background', 'transparent', 'important');
    });
    document.querySelectorAll('.auth-tab-btn').forEach(btn => {
      const isActive = btn.classList.contains('active');
      if (isRoyalNavy) {
        btn.style.setProperty('background', isActive ? '#FFF9EB' : '#1E293B', 'important');
        btn.style.setProperty('color', isActive ? '#000000' : '#FFFFFF', 'important');
        btn.style.setProperty('border', isActive ? '1.5px solid #93C5FD' : '1px solid #334155', 'important');
      } else {
        btn.style.setProperty('background', isActive ? 'var(--lt-accent)' : 'var(--lt-surface)', 'important');
        btn.style.setProperty('color', isActive ? 'var(--lt-accent-text)' : 'var(--lt-text)', 'important');
        btn.style.setProperty('border', '1px solid var(--lt-border)', 'important');
      }
      btn.style.setProperty('opacity', '1', 'important');
    });
    document.querySelectorAll('.auth-card button[type="submit"], .login-card button[type="submit"]').forEach(btn => {
      if (isRoyalNavy) {
        btn.style.setProperty('background', '#1D4ED8', 'important');
        btn.style.setProperty('color', '#FFFFFF', 'important');
        btn.style.setProperty('border', '1px solid #93C5FD', 'important');
      } else {
        btn.style.setProperty('background', 'var(--lt-accent)', 'important');
        btn.style.setProperty('color', 'var(--lt-accent-text)', 'important');
        btn.style.setProperty('border', '1px solid var(--lt-border)', 'important');
      }
      btn.style.setProperty('opacity', '1', 'important');
    });
    document.querySelectorAll('.brand-title').forEach(el => {
      el.style.setProperty('background', 'none', 'important');
      el.style.setProperty('-webkit-text-fill-color', isRoyalNavy ? '#F8F0E5' : 'var(--lt-text)', 'important');
      el.style.setProperty('color', isRoyalNavy ? '#F8F0E5' : 'var(--lt-text)', 'important');
    });
    document.querySelectorAll('.login-card *, .auth-card *').forEach(el => {
      if (el.matches('input, select, textarea, button, .btn, [type="submit"]')) return;
      el.style.setProperty('color', isRoyalNavy ? '#F8F0E5' : 'var(--lt-text)', 'important');
      el.style.setProperty('opacity', '1', 'important');
    });
    document.querySelectorAll('.login-card input, .auth-card input').forEach(el => {
      el.style.setProperty('background', '#FFFFFF', 'important');
      el.style.setProperty('color', '#000000', 'important');
      el.style.setProperty('border-color', 'var(--lt-border)', 'important');
    });
    document.querySelectorAll('#genreSelect, .genre-select, .genre-select option, .genre-select-arrow').forEach(el => {
      el.style.setProperty('color', isRoyalNavy ? '#FFFFFF' : 'var(--lt-text)', 'important');
      el.style.setProperty('opacity', '1', 'important');
    });
    document.querySelectorAll('#checkoutTimerBanner, #checkoutTimerBanner *, #checkoutCountdownDisplay').forEach(el => {
      el.style.setProperty('color', '#000000', 'important');
      el.style.setProperty('-webkit-text-fill-color', '#000000', 'important');
      el.style.setProperty('stroke', '#000000', 'important');
      el.style.setProperty('opacity', '1', 'important');
    });
    document.querySelectorAll('#checkoutTimerBanner .badge, #checkoutCountdownVal, #checkoutTimerDisplay, #checkoutCountdownDisplay').forEach(el => {
      el.style.setProperty('background', '#FFF9EB', 'important');
      el.style.setProperty('border', '1px solid #000000', 'important');
      el.style.setProperty('color', '#000000', 'important');
      el.style.setProperty('opacity', '1', 'important');
    });
    document.querySelectorAll('#spillBillSection h3, #spillBillSection div, #spillBillSection span').forEach(el => {
      el.style.setProperty('color', isRoyalNavy ? '#F8F0E5' : 'var(--lt-text)', 'important');
      el.style.setProperty('opacity', '1', 'important');
    });
    document.querySelectorAll('#desktopContinueBtn, #continueBtn').forEach(btn => {
      const isLocked = btn.disabled || btn.getAttribute('aria-disabled') === 'true' || btn.getAttribute('data-age-locked') === 'true';
      btn.style.setProperty('background', 'var(--lt-accent)', 'important');
      btn.style.setProperty('background-image', 'none', 'important');
      btn.style.setProperty('color', 'var(--lt-accent-text)', 'important');
      btn.style.setProperty('border', '1.5px solid var(--lt-border)', 'important');
      btn.style.setProperty('opacity', isLocked ? '0.72' : '1', 'important');
    });
    document.querySelectorAll('#inlineFnbSection h2, #inlineFnbSection p, #inlineFnbGrid div, #inlineFnbGrid span').forEach(el => {
      if (el.matches('button, .btn, .fnb-qty-btn')) return;
      el.style.setProperty('color', isRoyalNavy ? '#F8F0E5' : 'var(--lt-text)', 'important');
      el.style.setProperty('opacity', '1', 'important');
    });
    document.querySelectorAll('.row-label, .legend-item, .legend-item span, .theater-3d-space div, #desktopSeatsList, #desktopTotalPrice').forEach(el => {
      if (el.closest('footer') || el.closest('[class*="footer"]')) return;
      if (el.matches('.seat, .seat *, .legend-box, button, .btn')) return;
      el.style.setProperty('color', isRoyalNavy ? '#F8F0E5' : 'var(--lt-text)', 'important');
      el.style.setProperty('opacity', '1', 'important');
    });
    const isCrimsonFinal = document.documentElement.getAttribute('data-lt-theme') === 'crimson_noir'
      || document.documentElement.getAttribute('data-theme') === 'crimson_noir'
      || document.body?.classList.contains('crimson_noir')
      || localStorage.getItem('layartix_theme_preset') === 'crimson_noir';
    if (isCrimsonFinal) {
      document.querySelectorAll('#ageWarningModal .modal-body > div').forEach(box => {
        if (!box.querySelector('button')) box.style.setProperty('border', '1px solid rgba(15, 35, 71, 0.25)', 'important');
      });
      document.querySelectorAll('.review-card *, .spoiler-shield *').forEach(el => {
        if (el.matches('.star, .star-filled, .star-empty, .rating-stars, [class*="star"], svg, path')) return;
        const isSecondary = el.matches('.review-date, .review-time, time');
        el.style.setProperty('color', isSecondary ? 'rgba(255, 255, 255, 0.85)' : '#FFFFFF', 'important');
        el.style.setProperty('-webkit-text-fill-color', isSecondary ? 'rgba(255, 255, 255, 0.85)' : '#FFFFFF', 'important');
        el.style.setProperty('opacity', '1', 'important');
      });
      document.querySelectorAll('.movie-detail-info *, .movie-synopsis, .movie-meta, .movie-genre, .price-label').forEach(el => {
        if (el.matches('button, .btn, .badge')) return;
        el.style.setProperty('color', '#0F2347', 'important');
        el.style.setProperty('-webkit-text-fill-color', '#0F2347', 'important');
        el.style.setProperty('opacity', '1', 'important');
      });
      document.querySelectorAll('#ageWarningModal .modal-title, #ageWarningModal .modal-close, #ageWarningModal #ageModalMovieTitle, #ageWarningModal #ageModalRatingDesc, #ageWarningModal #ageModalMessage, #ageWarningModal .modal-body p, #ageWarningModal .modal-body div, #ageWarningModal .modal-body span, #ageWarningModal svg, #ageWarningModal path, #ageWarningModal line').forEach(el => {
        if (el.closest('#ageModalRatingBadge, .btn-outline, .btn-age-confirm')) return;
        el.style.setProperty('color', '#0F2347', 'important');
        el.style.setProperty('-webkit-text-fill-color', '#0F2347', 'important');
        el.style.setProperty('opacity', '1', 'important');
        if (el.tagName === 'SVG' || el.tagName === 'PATH' || el.tagName === 'LINE' || el.closest('svg')) {
          el.style.setProperty('stroke', '#0F2347', 'important');
          el.style.setProperty('fill', '#0F2347', 'important');
        }
      });
    }
    document.querySelectorAll('.seat.sold, .seat.sold span').forEach(el => {
      el.style.setProperty('opacity', '0.85', 'important');
    });
    document.querySelectorAll('.seat-type-tab').forEach(btn => {
      const isActive = btn.classList.contains('active');
      btn.style.setProperty('background', isActive ? 'var(--lt-accent)' : 'var(--lt-surface)', 'important');
      btn.style.setProperty('background-image', 'none', 'important');
      btn.style.setProperty('color', isActive ? 'var(--lt-accent-text)' : 'var(--lt-text)', 'important');
      btn.style.setProperty('border-color', 'var(--lt-border)', 'important');
      btn.style.setProperty('opacity', '1', 'important');
    });
    document.querySelectorAll('.desktop-nav-link:not(.active), .nav-tab:not(.active)').forEach(el => {
      el.style.setProperty('opacity', '1', 'important');
      el.style.setProperty('color', isRoyalNavy ? '#F8F0E5' : 'var(--lt-text)', 'important');
      el.style.setProperty('-webkit-text-fill-color', isRoyalNavy ? '#F8F0E5' : 'var(--lt-text)', 'important');
    });
    if (isRoyalNavy) {
      document.querySelectorAll('.app-header *, .bottom-nav *, .card *, .movie-card *, .modal *, .menu-item-row *, .wallet-card *, .wallet-card-gold *, .profile-card *, .cinema-card *, .fnb-card *, .fnb-item *, .fnb-item-card *, .summary-card *, .payment-box *, #checkoutView *, #spillBillSection *, #splitBillSection *, #inlineFnbSection *, #ageValidationSection *, .chatbot-entry-card *').forEach(el => {
        if (el.closest('footer') || el.closest('[class*="footer"]') || el.closest('.desktop-nav-link.active, .nav-tab.active')) return;
        if (el.matches('button, .btn, [type="button"], [type="submit"], img, canvas, svg')) return;
        el.style.setProperty('opacity', '1', 'important');
        if (el.matches('.movie-meta, .movie-genre, .movie-meta span, .fnb-desc, .summary-label')) {
          el.style.setProperty('color', '#C8D0E0', 'important');
        } else {
          el.style.setProperty('color', '#F8F0E5', 'important');
          el.style.setProperty('-webkit-text-fill-color', '#F8F0E5', 'important');
        }
      });
      document.querySelectorAll('.btn-nav-back, .date-tab, .time-pill, .cinema-chip, .studio-chip, .cat-btn, .filter-chip, .pay-method-pill, .badge').forEach(el => {
        if (el.closest('footer') || el.closest('[class*="footer"]')) return;
        el.style.setProperty('color', '#F8F0E5', 'important');
        el.style.setProperty('border-color', '#C8D0E0', 'important');
        el.style.setProperty('opacity', '1', 'important');
      });
    }
  };

  window.ltNormalizeTicketBoxes = function () {
    document.querySelectorAll('.classic-ticket-wrapper, .ticket-card').forEach(box => {
      box.setAttribute('data-lt-ticket-box', '1');
      const body = box.querySelector('.classic-ticket-card');
      if (body) body.setAttribute('data-lt-ticket-body', '1');
      const stub = box.querySelector('.ticket-stub-cream, .ticket-stub');
      if (stub) stub.setAttribute('data-lt-ticket-stub', '1');
      const foot = box.querySelector('.ticket-status-row, .ticket-actions') || box.lastElementChild;
      if (foot && foot !== body) foot.setAttribute('data-lt-ticket-foot', '1');
    });
  };

  function applyThemeChoice(key) {
    const activeKey = key in THEME_MAP ? key : 'crimson_noir';
    const vars = THEME_MAP[activeKey];
    localStorage.setItem('layartix_theme_preset', activeKey);
    localStorage.removeItem('layartix_accent_color');
    const oldCustomStyle = document.getElementById('layartix-custom-theme-style');
    if (oldCustomStyle) oldCustomStyle.remove();
    document.documentElement.setAttribute('data-lt-theme', activeKey);
    window.__ltSweepRunning = false;
    if (typeof window.ltEnsureReadableText === 'function') {
      requestAnimationFrame(() => window.ltEnsureReadableText());
      setTimeout(() => window.ltEnsureReadableText(), 0);
    }
    const root = document.documentElement.style;
    Object.entries(vars).forEach(([k, v]) => root.setProperty(k, v));

    let st = document.getElementById('layartix-dynamic-theme');
    if (!st) {
      st = document.createElement('style');
      st.id = 'layartix-dynamic-theme';
    }
    document.head.appendChild(st);
    st.textContent = `
      :root {
        --gold: var(--lt-accent) !important;
        --gold-glow: var(--lt-accent) !important;
        --gold-warm: var(--lt-accent) !important;
        --gold2: var(--lt-accent) !important;
        --btn-gold-gradient: var(--lt-accent) !important;
      }
      html, body, .app-frame { background: var(--lt-bg) !important; background-image: none !important; color: var(--lt-text) !important; line-height: 1.6; }
      .section-title { font-size: 1.25rem; font-weight: 800; letter-spacing: -0.01em; color: var(--lt-text) !important; }
      .fnb-price, .stub-booking-id, .time-pill, [id*="Price"], [id*="Total"] { font-variant-numeric: tabular-nums; }
      .app-header, .bottom-nav { background: var(--lt-surface) !important; border-top: none !important; border-bottom: 1px solid var(--lt-border) !important; box-shadow: none !important; color: var(--lt-text) !important; }
      .app-header *, .bottom-nav * { color: var(--lt-text) !important; }
      .desktop-nav-link.active, .nav-tab.active,
      .desktop-nav-link:active, .nav-tab:active {
        background: var(--lt-nav-active-bg) !important;
        color: var(--lt-nav-active-text) !important;
        -webkit-text-fill-color: var(--lt-nav-active-text) !important;
        border: 1px solid var(--lt-border) !important;
      }
      .movie-reviews-wrapper, .review-card, .spoiler-shield, .btn-reveal-spoiler, .btn-toggle-write-review,
      #checkoutTimerBanner, #checkoutView, #checkoutSummary, .split-tracker-card, .split-qr-box, .checkout-summary-card,
      .theater-3d-space, .seat-summary, #spillBillSection, #splitBillSection, #inlineFnbSection, #ageValidationSection {
        background: var(--lt-surface) !important;
        background-image: none !important;
        color: var(--lt-text) !important;
        border-color: var(--lt-border) !important;
        box-shadow: none !important;
      }
      .split-tracker-card *, #checkoutTimerBanner *, #checkoutView *:not(button):not(.btn):not(canvas):not(img) {
        color: var(--lt-text) !important;
        opacity: 1 !important;
      }
      #ageWarningModal .btn-outline, .btn-reveal-spoiler {
        background: var(--lt-accent) !important;
        color: var(--lt-accent-text) !important;
        border: 1px solid var(--lt-border) !important;
      }
      #ageWarningModal .modal, #ageWarningModal .modal-header, #ageWarningModal .modal-body {
        background: var(--lt-bg) !important;
        background-image: none !important;
        color: var(--lt-text) !important;
        border-color: var(--lt-border) !important;
      }
      #ageWarningModal .btn-age-confirm {
        background: var(--lt-accent) !important;
        background-image: none !important;
        color: var(--lt-accent-text) !important;
        border-color: var(--lt-border) !important;
        box-shadow: none !important;
      }
      #movieModal .modal, #movieModalContent {
        background: var(--lt-bg) !important;
        background-image: none !important;
        border: 1px solid var(--lt-border) !important;
        color: var(--lt-text) !important;
      }
      #movieModalContent div:not(.relative):not([class*="inset-0"]),
      #movieModalContent p,
      #movieModalContent span:not(.badge) {
        background-image: none !important;
        color: var(--lt-text) !important;
        border-color: var(--lt-border) !important;
      }
      #movieModalContent .advisory-item-row {
        background: var(--lt-surface) !important;
        border: 1px solid var(--lt-border) !important;
      }
      #movieModalContent .btn-movie-action-primary,
      #movieModalContent .btn-movie-action-secondary {
        background: var(--lt-border) !important;
        background-image: none !important;
        color: #FFFFFF !important;
        border: 1px solid var(--lt-border) !important;
      }
      #movieModalContent .inset-0, #movieModalContent .inset-0 * {
        color: #FFFFFF !important;
        background: linear-gradient(0deg, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.3) 60%, transparent 100%) !important;
      }
      #movieModal .modal, #movieModalContent, #movieModalContent * {
        color: var(--lt-text) !important;
      }
      [class*="text-amber"], [class*="border-amber"], .badge-gold, .badge-yellow,
      [style*="FFD35C"], [style*="F5B92E"], [style*="ffd700"], [style*="FFE07D"],
      [style*="255, 211, 92"], [style*="255,211,92"], [style*="255, 215, 0"], [style*="255,215,0"] {
        color: var(--lt-text) !important;
        border-color: var(--lt-border) !important;
      }
      svg:not(footer svg):not([class*="footer"] svg) {
        color: var(--lt-text) !important;
        stroke: currentColor !important;
      }
      .card, .movie-card, .modal, .menu-item-row, .wallet-card, .profile-card,
      .cinema-card, .fnb-card, .fnb-item, .fnb-item-card, .ticket-card, .ticket-stub, .history-card,
      .classic-ticket-wrapper, .classic-ticket-card, .ticket-stub-cream, .ticket-status-row,
      .fnb-order-card, .fnb-order-header, .fnb-order-body, .fnb-item-row, .delivery-tracker, .tabs,
      #spillBillSection, #inlineFnbSection, #ageValidationSection {
        background: var(--lt-surface) !important;
        background-image: none !important;
        color: var(--lt-text) !important;
        border-color: var(--lt-border) !important;
      }
      .fnb-card *, .fnb-item *, .fnb-item-card *, .fnb-name, .fnb-desc, .fnb-price, .counter-qty,
      .ticket-card *:not(button):not(.btn), .ticket-stub *:not(button):not(.btn),
      .classic-ticket-wrapper *:not(button):not(.btn), .classic-ticket-card *:not(button):not(.btn),
      .ticket-stub-cream *:not(button):not(.btn), .ticket-status-row *:not(button):not(.btn),
      .stub-booking-id, .stub-admit-one, .ticket-status,
      .fnb-order-card *:not(button):not(.btn), .fnb-order-header *:not(button):not(.btn),
      .fnb-order-body *:not(button):not(.btn), .fnb-item-row *:not(button):not(.btn),
      .history-card *:not(button):not(.btn),
      .delivery-tracker *, .delivery-step {
        color: var(--lt-text) !important;
        opacity: 1 !important;
        box-shadow: none !important;
      }
      .fnb-order-card *, .delivery-tracker * {
        border-color: var(--lt-border) !important;
      }
      .ticket-stub-cream, .ticket-status-row, .ticket-actions, .classic-ticket-wrapper > div:last-child, .fnb-item-row, .delivery-tracker {
        background-color: var(--lt-sub) !important;
        background-image: none !important;
        border-top: 1px solid var(--lt-border) !important;
        border-color: var(--lt-border) !important;
        color: var(--lt-text) !important;
        box-shadow: none !important;
        opacity: 1 !important;
      }
      [data-lt-ticket-box="1"] {
        display: flex !important;
        flex-direction: column !important;
        overflow: hidden !important;
        border-radius: 18px !important;
        border: 1px solid var(--lt-border) !important;
        box-shadow: none !important;
      }
      [data-lt-ticket-body="1"] {
        display: flex !important;
        flex-direction: row !important;
        flex-wrap: nowrap !important;
        border: none !important;
        background: var(--lt-surface) !important;
      }
      [data-lt-ticket-body="1"] > :first-child {
        flex: 1 1 auto !important;
        min-width: 0 !important;
      }
      [data-lt-ticket-stub="1"] {
        flex: 0 0 230px !important;
        width: 230px !important;
        background: var(--lt-sub) !important;
        border-left: 1px dashed var(--lt-border) !important;
      }
      @media (max-width: 768px) {
        [data-lt-ticket-body="1"] {
          flex-direction: column !important;
        }
        [data-lt-ticket-stub="1"] {
          flex: 1 1 auto !important;
          width: 100% !important;
          border-left: none !important;
          border-top: 1px dashed var(--lt-border) !important;
        }
      }
      [data-lt-ticket-foot="1"] {
        background: var(--lt-bg) !important;
        border-top: 1.5px solid var(--lt-border) !important;
        padding: 14px 20px !important;
        color: var(--lt-text) !important;
        opacity: 1 !important;
      }
      .classic-ticket-wrapper {
        overflow: hidden !important;
        border-radius: 18px !important;
        border: 1px solid var(--lt-border) !important;
      }
      .classic-ticket-card {
        border: none !important;
      }
      .classic-ticket-wrapper::before, .classic-ticket-wrapper::after,
      .classic-ticket-card::before, .classic-ticket-card::after {
        display: none !important;
      }
      .ticket-perforation-divider {
        border-left: 1px dashed var(--lt-border) !important;
        background: transparent !important;
      }
      .ticket-status-row, .classic-ticket-wrapper > div:last-child {
        background-color: var(--lt-bg) !important;
        border-top: 1px solid var(--lt-border) !important;
        border-left: none !important;
        border-right: none !important;
        border-bottom: none !important;
      }
      .classic-ticket-wrapper, .classic-ticket-card, .ticket-card, .fnb-order-card, .history-card {
        box-shadow: none !important;
      }
      .classic-ticket-card div:not(.delivery-progress-fill),
      .fnb-order-card div:not(.delivery-progress-fill),
      .history-card div:not(.delivery-progress-fill) {
        background-color: var(--lt-surface) !important;
        background-image: none !important;
        border-color: var(--lt-border) !important;
      }
      .ticket-card button, .ticket-card .btn, .fnb-order-card button, .fnb-order-card .btn {
        background-color: var(--lt-accent) !important;
        background-image: none !important;
        color: var(--lt-accent-text) !important;
        border-color: var(--lt-border) !important;
      }
      .delivery-progress { background: var(--lt-bg) !important; }
      .delivery-progress-fill { background: var(--lt-accent) !important; }
      .filter-chip, .fnb-cat-btn, .cat-btn, .badge, .fnb-stock-badge {
        background: var(--lt-surface) !important;
        background-image: none !important;
        color: var(--lt-text) !important;
        border-color: var(--lt-border) !important;
      }
      .btn-nav-back, .date-tab, .time-pill, .cinema-chip, .studio-chip {
        background: var(--lt-surface) !important;
        background-image: none !important;
        color: var(--lt-text) !important;
        border: 1px solid var(--lt-border) !important;
        box-shadow: none !important;
      }
      .date-tab.active, .time-pill.selected, .cinema-chip.active, .studio-chip.active {
        background: var(--lt-accent) !important;
        background-image: none !important;
        color: var(--lt-accent-text) !important;
        border: 1px solid var(--lt-border) !important;
        box-shadow: none !important;
      }
      .ticket-actions-grid .btn, .ticket-actions-grid .btn-outline, .btn-share-qr,
      .btn-primary, [type="submit"], .tab.active,
      .filter-chip.active, .fnb-cat-btn.active, .cat-btn.active, .qty-btn, .fnb-qty-btn, .counter-btn, .counter-btn.plus {
        background: var(--lt-accent) !important;
        background-image: none !important;
        color: var(--lt-accent-text) !important;
        border-color: var(--lt-border) !important;
      }
      select, .genre-select, #genreSelect, .genre-select option {
        background: var(--lt-sub) !important;
        background-color: var(--lt-sub) !important;
        background-image: none !important;
        color: var(--lt-text) !important;
        border: 1px solid var(--lt-border) !important;
      }
      .genre-select-arrow {
        color: var(--lt-text) !important;
      }
      [data-lt-theme="crimson_noir"] select,
      [data-lt-theme="crimson_noir"] .genre-select,
      [data-lt-theme="crimson_noir"] #genreSelect,
      [data-lt-theme="crimson_noir"] .genre-select option {
        background: #FFFFFF !important;
        background-color: #FFFFFF !important;
        background-image: none !important;
        color: #0F2347 !important;
        -webkit-text-fill-color: #0F2347 !important;
        border: 1.5px solid #0F2347 !important;
        opacity: 1 !important;
      }
      [data-lt-theme="crimson_noir"] .genre-select-arrow,
      [data-lt-theme="crimson_noir"] .genre-select-wrap:hover .genre-select-arrow,
      [data-lt-theme="crimson_noir"] .genre-select-wrap:focus-within .genre-select-arrow {
        color: #0F2347 !important;
        -webkit-text-fill-color: #0F2347 !important;
        opacity: 1 !important;
      }
      [data-lt-theme="vintage"] #heroWrap .hero-slide::after {
        content: '';
        position: absolute;
        inset: 0;
        background: linear-gradient(180deg, rgba(25, 5, 10, 0.15) 0%, rgba(25, 5, 10, 0.82) 100%) !important;
        pointer-events: none;
      }
      [data-lt-theme="vintage"] #heroWrap .hero-content,
      [data-lt-theme="vintage"] #heroWrap .hero-content *,
      [data-lt-theme="vintage"] #heroSlides .hero-slide *:not(img) {
        color: #FFFFFF !important;
        -webkit-text-fill-color: #FFFFFF !important;
        opacity: 1 !important;
        position: relative;
        z-index: 2;
      }
      [data-lt-theme="vintage"] input,
      [data-lt-theme="vintage"] textarea,
      [data-lt-theme="vintage"] input::placeholder,
      [data-lt-theme="vintage"] textarea::placeholder {
        color: #2B1E1F !important;
        -webkit-text-fill-color: #2B1E1F !important;
        opacity: 1 !important;
      }
      [data-lt-theme="crimson_noir"] #heroWrap .hero-slide::after {
        content: '';
        position: absolute;
        inset: 0;
        background: linear-gradient(180deg, rgba(15, 35, 71, 0.15) 0%, rgba(15, 35, 71, 0.85) 100%) !important;
        pointer-events: none;
      }
      [data-lt-theme="crimson_noir"] #heroWrap .hero-content,
      [data-lt-theme="crimson_noir"] #heroWrap .hero-content *,
      [data-lt-theme="crimson_noir"] #heroSlides .hero-slide *:not(img) {
        color: #FFFFFF !important;
        -webkit-text-fill-color: #FFFFFF !important;
        opacity: 1 !important;
        position: relative;
        z-index: 2;
      }
      [data-lt-theme="crimson_noir"] button:not(.modal-close),
      [data-lt-theme="crimson_noir"] .date-tab,
      [data-lt-theme="crimson_noir"] .time-pill,
      [data-lt-theme="crimson_noir"] .tab,
      [data-lt-theme="crimson_noir"] .filter-chip,
      [data-lt-theme="crimson_noir"] select,
      [data-lt-theme="crimson_noir"] input,
      [data-lt-theme="crimson_noir"] textarea,
      [data-lt-theme="crimson_noir"] .desktop-nav-link,
      [data-lt-theme="crimson_noir"] .nav-tab {
        border: 1.5px solid #0F2347 !important;
        border-radius: 10px !important;
      }
      [data-lt-theme="crimson_noir"] .btn-primary,
      [data-lt-theme="crimson_noir"] .date-tab.active,
      [data-lt-theme="crimson_noir"] .time-pill.active,
      [data-lt-theme="crimson_noir"] .tab.active,
      [data-lt-theme="crimson_noir"] .filter-chip.active,
      [data-lt-theme="crimson_noir"] [aria-pressed="true"] {
        border-width: 2px !important;
        border-color: #A9C1EA !important;
      }
      [data-lt-theme="vintage"] button:not(.modal-close),
      [data-lt-theme="vintage"] .date-tab,
      [data-lt-theme="vintage"] .time-pill,
      [data-lt-theme="vintage"] .tab,
      [data-lt-theme="vintage"] .filter-chip,
      [data-lt-theme="vintage"] select,
      [data-lt-theme="vintage"] input,
      [data-lt-theme="vintage"] textarea,
      [data-lt-theme="vintage"] .desktop-nav-link,
      [data-lt-theme="vintage"] .nav-tab {
        border: 1.5px solid #7A3E55 !important;
        border-radius: 10px !important;
      }
      [data-lt-theme="vintage"] .btn-primary,
      [data-lt-theme="vintage"] .date-tab.active,
      [data-lt-theme="vintage"] .time-pill.active,
      [data-lt-theme="vintage"] .tab.active,
      [data-lt-theme="vintage"] .filter-chip.active,
      [data-lt-theme="vintage"] [aria-pressed="true"] {
        border-width: 2px !important;
        border-color: #F5C6D6 !important;
      }
      [data-lt-theme="crimson_noir"] .date-tabs,
      [data-lt-theme="crimson_noir"] .time-pills,
      [data-lt-theme="crimson_noir"] .filter-chips,
      [data-lt-theme="vintage"] .date-tabs,
      [data-lt-theme="vintage"] .time-pills,
      [data-lt-theme="vintage"] .filter-chips {
        gap: 8px !important;
      }
      #heroWrap img, #heroSlides img, #nowPlayingList img, #comingSoonList img, #movieModal img,
      .movie-poster, .hero-slide img { filter: none !important; }
      footer, footer *, [class*="footer"], [class*="footer"] * { filter: none !important; }
    `;
    burstSweep();
    document.querySelectorAll('.chatbot-entry-card > div').forEach(el => {
      el.style.setProperty('background', 'var(--lt-surface)', 'important');
      el.style.setProperty('background-image', 'none', 'important');
      el.style.setProperty('border-color', 'var(--lt-border)', 'important');
      el.style.setProperty('color', 'var(--lt-text)', 'important');
      el.style.setProperty('box-shadow', 'none', 'important');
      el.querySelectorAll('div, span').forEach(inner => {
        if (inner.closest('button')) return;
        inner.style.setProperty('background', 'transparent', 'important');
        inner.style.setProperty('background-image', 'none', 'important');
        inner.style.setProperty('border', 'none', 'important');
        inner.style.setProperty('box-shadow', 'none', 'important');
      });
    });
    document.querySelectorAll('button[onclick="doLogout()"]').forEach(btn => {
      btn.style.setProperty('background', 'var(--lt-surface)', 'important');
      btn.style.setProperty('background-image', 'none', 'important');
      btn.style.setProperty('color', activeKey === 'crimson_noir' ? '#F8F0E5' : 'var(--lt-text)', 'important');
      btn.style.setProperty('border-color', activeKey === 'crimson_noir' ? '#F8F0E5' : 'var(--lt-border)', 'important');
    });
    document.querySelectorAll('[data-theme-choice]').forEach(btn => {
      const isActive = btn.getAttribute('data-theme-choice') === activeKey;
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      btn.style.setProperty('background', isActive ? 'var(--lt-accent)' : 'var(--lt-surface)', 'important');
      btn.style.setProperty('background-image', 'none', 'important');
      btn.style.setProperty('color', isActive ? 'var(--lt-accent-text)' : (activeKey === 'crimson_noir' ? '#F8F0E5' : 'var(--lt-text)'), 'important');
      btn.style.setProperty('border-color', activeKey === 'crimson_noir' ? '#F8F0E5' : 'var(--lt-border)', 'important');
      btn.style.setProperty('font-weight', isActive ? '700' : '500', 'important');
    });
    if (!window.__ltThemeObserver && document.body) {
      window.__ltThemeObserver = true;
    }
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest && e.target.closest('[data-theme-choice]');
    if (btn) {
      applyThemeChoice(btn.getAttribute('data-theme-choice'));
    }
  });

  const saved = localStorage.getItem('layartix_theme_preset');
  if (saved) {
    const migrated = (saved === 'rose' || saved === 'monochrome' || saved === 'ocean_teal') ? 'vintage' : saved;
    const normalized = migrated in THEME_MAP ? migrated : 'vintage';
    document.documentElement.setAttribute('data-lt-theme', normalized);
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => applyThemeChoice(normalized));
    } else {
      applyThemeChoice(normalized);
    }
  }

  window.addEventListener('pageshow', () => {
    const current = localStorage.getItem('layartix_theme_preset');
    if (current && THEME_MAP[current]) applyThemeChoice(current);
  });

  window.addEventListener('storage', (e) => {
    if (e.key === 'layartix_theme_preset' && e.newValue && THEME_MAP[e.newValue]) {
      applyThemeChoice(e.newValue);
    }
  });
})();

window.ltCloseModal = function(modal) {
  try {
    if (!modal || !modal.classList) return;
    modal.classList.remove('open', 'show', 'active', 'is-open');
    modal.setAttribute('aria-hidden', 'true');
    if (modal.style) {
      modal.style.removeProperty('display');
      modal.style.removeProperty('visibility');
      modal.style.removeProperty('opacity');
      if (window.getComputedStyle(modal).display !== 'none') {
        modal.style.display = 'none';
      }
    }
    if (modal.id === 'shareQrModal' && typeof window.activeShareTicket !== 'undefined') {
      window.activeShareTicket = null;
    }
  } catch (e) {}
};

(function initLtGlobalModalClose() {
  if (window.__ltModalCloseInit) return;
  window.__ltModalCloseInit = true;

  function isCloseButton(btn) {
    if (!btn) return false;
    if (btn.matches('.modal-close, .close-modal, [data-dismiss="modal"], [data-close-modal]')) return true;
    const aria = (btn.getAttribute('aria-label') || '').toLowerCase();
    if (aria.includes('close') || aria.includes('tutup') || aria.includes('batal')) return true;
    const txt = (btn.textContent || '').trim().toLowerCase();
    return txt === '×' || txt === '✕' || txt === 'tutup' || txt === 'batal';
  }

  document.addEventListener('click', (e) => {
    try {
      const btn = e.target.closest('button, [role="button"], .modal-close, .close-modal, [data-dismiss="modal"], [data-close-modal]');
      if (btn && isCloseButton(btn)) {
        const modal = btn.closest('.modal-overlay, .fullscreen-ticket-modal, .modal[role="dialog"], [role="dialog"]');
        if (modal) window.ltCloseModal(modal);
        return;
      }
      if (e.target && e.target.classList && (e.target.classList.contains('modal-overlay') || e.target.classList.contains('fullscreen-ticket-modal'))) {
        window.ltCloseModal(e.target);
      }
    } catch (err) {}
  }, true);

  document.addEventListener('keydown', (e) => {
    try {
      if (e.key !== 'Escape') return;
      const openModals = Array.from(document.querySelectorAll('.modal-overlay.open, .modal-overlay.show, .modal-overlay.active, .modal-overlay.is-open, .fullscreen-ticket-modal.open, .fullscreen-ticket-modal.show'));
      if (openModals.length > 0) {
        window.ltCloseModal(openModals[openModals.length - 1]);
      }
    } catch (err) {}
  }, true);
})();


// ── Pewarna akhir: warna tulisan mengikuti latar di belakangnya (Samudra, Moka, Sakura) ──
(function () {
  const TINTA = { crimson_noir: '#0F2347', amber_terracotta: '#000000', vintage: '#2B1E1F' };
  const LEWATI = 'script, style, option, footer, footer *, :disabled, [aria-disabled="true"], ' +
    '[data-age-locked="true"], [data-age-locked="true"] *, .fullscreen-ticket-modal:not(.open) *, ' +
    '.star, .star-filled, .star-empty, .rating-stars, .rating-stars *, .lt-bayang';

  function bacaWarna(teks) {
    const n = (teks.match(/[\d.]+/g) || []).map(Number);
    return [n[0] || 0, n[1] || 0, n[2] || 0, n.length > 3 ? n[3] : 1];
  }

  // Apakah ada gambar di belakang elemen (saudara dari elemen atau pembungkusnya)?
  function diAtasGambar(anak, kotak) {
    const x = kotak.left + kotak.width / 2, y = kotak.top + kotak.height / 2;
    for (let s = anak.previousElementSibling; s; s = s.previousElementSibling) {
      const daftar = s.matches('img, video') ? [s] : s.querySelectorAll('img, video');
      for (const g of daftar) {
        const r = g.getBoundingClientRect();
        if (r.width > 80 && r.height > 80 && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return true;
      }
    }
    return false;
  }

  function latar(el) {
    const kotak = el.getBoundingClientRect(), lapis = [];
    let gambar = false;
    for (let e = el; e; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.webkitBackgroundClip === 'text') continue; // gradasi pada huruf, bukan latar
      if (s.backgroundImage.includes('url(')) { gambar = true; break; }
      const stop = s.backgroundImage.match(/rgba?\([^)]+\)/g);
      if (stop) {
        const w = stop.map(bacaWarna);
        lapis.push([0, 1, 2, 3].map(i => w.reduce((a, c) => a + c[i], 0) / w.length));
      }
      const dasar = bacaWarna(s.backgroundColor);
      if (dasar[3] > 0) lapis.push(dasar);
      if (dasar[3] >= 0.95) break;
      if (diAtasGambar(e, kotak)) { gambar = true; break; }
    }
    if (gambar) return { gelap: true, gambar: true };
    let c = [255, 255, 255];
    lapis.reverse().forEach(([r, g, b, a]) => { c = [r, g, b].map((v, i) => v * a + c[i] * (1 - a)); });
    const [r, g, b] = c.map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return { gelap: 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.2, gambar: false };
  }

  function pasang(el, nama, nilai) {
    if (el.dataset.ltw && el.style.getPropertyValue(nama) === nilai) return;
    el.style.setProperty(nama, nilai, 'important');
  }

  // Tombol tutup (X): latar pekat, tanda putih, cincin putih + bayangan
  const LATAR_X = { crimson_noir: '#0F2347', amber_terracotta: '#5A2E17', vintage: '#7A3E52' };

  function tombolTutup(el) {
    if (el.closest('footer') || el.matches(':disabled')) return false;
    const teks = el.textContent.trim();
    if (/^[×✕✖✗xX]$/.test(teks)) return true;
    if (teks.length > 2) return false;
    const ciri = [el.getAttribute('class'), el.id, el.getAttribute('aria-label'), el.title, el.getAttribute('onclick')].join(' ');
    return /close|tutup/i.test(ciri);
  }

  function tandaiTutup() {
    document.querySelectorAll('button, [role="button"], [class*="close"]').forEach(el => {
      if (!tombolTutup(el)) return;
      const tema = document.documentElement.getAttribute('data-lt-theme');
      pasang(el, 'background-color', LATAR_X[tema]);
      pasang(el, 'background-image', 'none');
      pasang(el, 'border', '2px solid #FFFFFF');
      pasang(el, 'box-shadow', '0 0 0 2px rgba(0, 0, 0, 0.55)');
      pasang(el, 'color', '#FFFFFF');
      pasang(el, '-webkit-text-fill-color', '#FFFFFF');
      pasang(el, 'opacity', '1');
      el.classList.add('lt-x');
      if (!el.textContent.trim() && !el.querySelector('svg, img')) el.classList.add('lt-x-kosong');
    });
  }

  // Ikon SVG kecil yang samar terhadap latarnya (QR dan ilustrasi besar dilewati)
  function warnaiIkon(tinta) {
    document.querySelectorAll('svg').forEach(svg => {
      const k = svg.getBoundingClientRect();
      if (!k.width || k.width > 48 || k.height > 48 || svg.matches(LEWATI)) return;
      const bg = latar(svg.parentElement);
      const warna = bg.gelap ? '#FFFFFF' : tinta;
      pasang(svg, 'color', warna);
      svg.querySelectorAll('path, circle, rect, line, polyline, polygon').forEach(bentuk => {
        const g = getComputedStyle(bentuk);
        ['fill', 'stroke'].forEach(sifat => {
          const c = g[sifat];
          if (!c.startsWith('rgb')) return;
          const [r, gr, b, a] = bacaWarna(c);
          const terang = 0.299 * r + 0.587 * gr + 0.114 * b;
          if (a < 0.5 || (bg.gelap ? terang < 110 : terang > 170)) pasang(bentuk, sifat, warna);
        });
      });
    });
  }

  // Kartu pesanan F&B mengikuti tema aktif: [isi, kepala, garis]
  const KARTU = {
    crimson_noir: ['#F8F0E5', '#082052', '#082052'],
    amber_terracotta: ['#FBF2E6', '#F3DCC0', '#C45B17'],
    vintage: ['#FFF9F4', '#F9DCE5', '#C99AA9']
  };

  // Cari kartu lewat class, atau lewat tulisannya bila nama class berbeda
  function kartuPesanan() {
    const hasil = new Set(document.querySelectorAll('.fnb-order-card'));
    document.querySelectorAll('button, a').forEach(tombol => {
      if (!/QR Validasi Petugas/i.test(tombol.textContent)) return;
      for (let e = tombol.parentElement; e && e !== document.body; e = e.parentElement) {
        if (/Pesanan Kantin/i.test(e.textContent)) {
          if (!e.closest('.fnb-order-card')) hasil.add(e);
          break;
        }
      }
    });
    return hasil;
  }

  function temakanPesanan(tema) {
    const [isi, kepala, garis] = KARTU[tema];
    const latari = (el, warna) => { pasang(el, 'background-color', warna); pasang(el, 'background-image', 'none'); };
    kartuPesanan().forEach(kartu => {
      latari(kartu, isi);
      pasang(kartu, 'border', '1.5px solid ' + garis);
      pasang(kartu, 'height', 'auto');
      pasang(kartu, 'min-height', '0');
      pasang(kartu, 'align-self', 'flex-start');
      const lebar = kartu.getBoundingClientRect().width;
      const judul = [...kartu.querySelectorAll('*')].find(e =>
        [...e.childNodes].some(n => n.nodeType === 3 && /Pesanan Kantin/i.test(n.textContent)));
      let kepalaKartu = kartu.querySelector('.fnb-order-header');
      for (let e = judul; !kepalaKartu && e && e !== kartu; e = e.parentElement) {
        if (e.getBoundingClientRect().width > lebar * 0.75) kepalaKartu = e;
      }
      // Hanya bagian selebar kartu; badge, tombol, dan garis progres dibiarkan
      kartu.querySelectorAll('div').forEach(bagian => {
        const k = bagian.getBoundingClientRect();
        if (bagian === kepalaKartu) latari(bagian, kepala);
        else if (kepalaKartu && kepalaKartu.contains(bagian)) return;
        else if (k.width > lebar * 0.75 && k.height > 30) latari(bagian, isi);
      });
    });
  }

  // Popup umur: tanpa garis kotak, ikon rapi, teks sesuai badge rating
  function rapikanPopupUmur(tinta) {
    const modal = document.getElementById('ageWarningModal');
    if (!modal) return;
    modal.querySelectorAll('.modal-header, .modal-body, .modal-body div, .modal-body p, .modal-body h3, .modal-body h4').forEach(el => {
      if (el.closest('button') || el.id === 'ageModalRatingBadge') return;
      pasang(el, 'border', 'none');
      pasang(el, 'outline', 'none');
      pasang(el, 'box-shadow', 'none');
    });
    const badan = modal.querySelector('.modal-body');
    let ikon = modal.querySelector('#ageModalIcon, .warning-icon');
    if (!ikon && badan && badan.firstElementChild && badan.firstElementChild.textContent.trim().length <= 3) ikon = badan.firstElementChild;
    if (ikon && !ikon.querySelector('.lt-ikon-umur')) {
      ikon.innerHTML = '<svg class="lt-ikon-umur" width="68" height="68" viewBox="0 0 24 24" aria-hidden="true" style="display:block;margin:0 auto">' +
        '<path fill="#F2B233" d="M12 2.5 1.5 21h21z"/><path fill="#1A1A1A" d="M11 9h2v6h-2zm0 7.5h2v2h-2z"/></svg>';
      pasang(ikon, 'background', 'none');
      pasang(ikon, 'text-align', 'center');
      pasang(ikon, 'width', '100%');
    }
    // Warna ikon dikunci inline agar tidak ditimpa CSS tema
    const gambar = modal.querySelector('.lt-ikon-umur');
    if (gambar) {
      const [segitiga, seru] = gambar.querySelectorAll('path');
      pasang(segitiga, 'fill', '#FFC107');
      pasang(segitiga, 'stroke', tinta);
      pasang(segitiga, 'stroke-width', '1.8px');
      pasang(segitiga, 'stroke-linejoin', 'round');
      pasang(seru, 'fill', '#000000');
      pasang(seru, 'stroke', 'none');
      pasang(gambar, 'overflow', 'visible');
    }
    const badge = modal.querySelector('#ageModalRatingBadge');
    const angka = badge && (badge.textContent.match(/17|21/) || [])[0];
    if (!angka) return;
    // Hanya mengganti angka 13 yang keliru pada film 17+/21+
    modal.querySelectorAll('#ageModalRatingDesc, #ageModalMessage, .modal-body p, .modal-body div').forEach(el => {
      el.childNodes.forEach(n => {
        if (n.nodeType === 3 && /\b13(?=\+| tahun)/i.test(n.textContent)) {
          n.textContent = n.textContent.replace(/\b13(?=\+| tahun)/gi, angka);
        }
      });
    });
  }

  // Samudra, halaman jadwal: tandai tanggal, format, jam, dan kartu bioskop agar bisa diberi biru muda
  function tandaiJadwal(tema) {
    if (tema !== 'crimson_noir') return;
    const tandai = (el, nama, nilai) => { if (el.getAttribute(nama) !== nilai) el.setAttribute(nama, nilai); };
    const lepasLatar = el => ['background-color', 'background-image', 'background', 'border', 'box-shadow'].forEach(n => {
      if (el.style.getPropertyPriority(n) === 'important') el.style.removeProperty(n);
    });
    const tanggalJudul = (document.body.textContent.match(/Jam Tayang\s*[—-]\s*[A-Za-z']+,\s*(\d{1,2})/) || [])[1];
    const tombol = [...document.querySelectorAll('button, .date-tab, .time-pill')];
    const tanggal = [], jam = [];
    tombol.forEach(el => {
      const teks = el.textContent.trim();
      let jenis = '';
      if (el.matches('.date-tab') || /^(SEN|SEL|RAB|KAM|JUM|SAB|MIN)\s*\d{1,2}/i.test(teks)) { jenis = 'tanggal'; tanggal.push(el); }
      else if (el.matches('.time-pill') || /^\d{2}:\d{2}/.test(teks)) { jenis = 'jam'; jam.push(el); }
      else if (/^(Regular|Premium|Premiere|IMAX)$/i.test(teks)) jenis = 'format';
      if (!jenis) return;
      tandai(el, 'data-lt-ui', jenis);
      lepasLatar(el);
    });
    const punyaKelas = el => el.matches('.active, .selected, [aria-pressed="true"], [aria-selected="true"]');
    const adaKelas = tanggal.some(punyaKelas);
    tombol.filter(el => el.hasAttribute('data-lt-ui')).forEach(el => {
      const dariJudul = !adaKelas && el.getAttribute('data-lt-ui') === 'tanggal' &&
        (el.textContent.match(/\d{1,2}/) || [])[0] === tanggalJudul;
      tandai(el, 'data-lt-pilih', punyaKelas(el) || dariJudul ? '1' : '0');
    });
    jam.forEach(el => {
      for (let k = el.parentElement; k && k !== document.body; k = k.parentElement) {
        if (!/per tiket/i.test(k.textContent)) continue;
        tandai(k, 'data-lt-ui', 'kartu');
        lepasLatar(k);
        [...k.children].forEach(bagian => {
          tandai(bagian, 'data-lt-ui', /per tiket/i.test(bagian.textContent) ? 'kepala' : 'isi');
          lepasLatar(bagian);
        });
        break;
      }
    });
  }

  // Samudra, semua halaman: tombol biru muda, aksi utama navy, kartu navy bergaris biru muda
  function tandaiSemua(tema) {
    if (tema !== 'crimson_noir') return;
    const lepas = el => ['background-color', 'background-image', 'background', 'border', 'box-shadow'].forEach(n => {
      if (el.style.getPropertyPriority(n) === 'important') el.style.removeProperty(n);
    });
    const tandai = (el, jenis) => {
      if (el.getAttribute('data-lt-ui') !== jenis) el.setAttribute('data-lt-ui', jenis);
      lepas(el);
    };
    const aktif = el => el.matches('.active, .selected, [aria-pressed="true"], [aria-selected="true"]') ? '1' : '0';
    document.querySelectorAll('button, select, [role="button"], .tab, .filter-chip, .desktop-nav-link, .nav-tab, a[class*="btn"]').forEach(el => {
      const jenisLama = el.getAttribute('data-lt-ui');
      if (['tanggal', 'jam', 'format'].includes(jenisLama)) return;
      if (el.matches('.seat, [class*="seat-"], .lt-x, [data-theme-choice], footer *, .movie-card, [class*="card"]')) return;
      const k = el.getBoundingClientRect();
      if (!jenisLama && (k.width < 40 || k.height < 24 || k.height > 90 || k.width > 640)) return;
      const utama = el.matches('.btn-primary, .btn-age-confirm, .btn-movie-action-primary, [type="submit"]') ||
        /^(Pesan|Bayar|Ya,|Pilih Jadwal|Lanjut|Masuk|Daftar|Checkout|Konfirmasi)/i.test(el.textContent.trim().replace(/^[^A-Za-z]+/, ''));
      tandai(el, utama && !el.matches('.desktop-nav-link, .nav-tab') ? 'utama' : 'tombol');
      if (el.getAttribute('data-lt-pilih') !== aktif(el)) el.setAttribute('data-lt-pilih', aktif(el));
    });
    // Kartu berlatar navy diberi garis biru muda
    document.querySelectorAll('main div, .page-content div, .movies-scroll > *').forEach(el => {
      if (el.hasAttribute('data-lt-ui') || el.closest('[data-lt-ui], .modal-overlay, footer')) return;
      const g = getComputedStyle(el), [r, gr, b, a] = bacaWarna(g.backgroundColor);
      const k = el.getBoundingClientRect();
      if (a > 0.9 && b > r + 30 && b < 130 && k.width > 150 && k.height > 70 && parseFloat(g.borderTopLeftRadius) >= 8) el.setAttribute('data-lt-ui', 'panel');
    });
  }

  // Samudra: warna kursi dan keterangannya (tersedia, dipilih, terjual)
  function tandaiKursi(tema) {
    if (tema !== 'crimson_noir') return;
    const atur = (el, status) => {
      if (el.getAttribute('data-lt-kursi') !== status) el.setAttribute('data-lt-kursi', status);
      ['background-color', 'background-image', 'background', 'border'].forEach(n => {
        if (el.style.getPropertyPriority(n) === 'important') el.style.removeProperty(n);
      });
    };
    document.querySelectorAll('.seat').forEach(el => {
      atur(el, el.matches('.sold, .taken, .booked, .occupied, :disabled, [aria-disabled="true"]') ? 'terjual'
        : el.matches('.selected, .active, [aria-pressed="true"]') ? 'dipilih' : 'tersedia');
    });
    document.querySelectorAll('.legend-item').forEach(item => {
      const kotak = item.querySelector('.legend-box') || item.firstElementChild;
      const t = item.textContent;
      const status = /terjual|terisi|sold/i.test(t) ? 'terjual' : /dipilih|pilihan/i.test(t) ? 'dipilih' : /tersedia|kosong/i.test(t) ? 'tersedia' : '';
      if (kotak && status) atur(kotak, status);
    });
  }

  // Tulisan LayarTix di halaman Akun dibuat samar seperti bayangan
  function samarkanMerek() {
    if (!/akun/i.test(location.pathname)) return;
    document.querySelectorAll('body *').forEach(el => {
      if (el.closest('header, nav, .app-header, .bottom-nav, footer') || el.children.length > 1) return;
      if (/^layar\s?tix(\s+(cinema|pay))?$/i.test(el.textContent.trim())) {
        el.classList.add('lt-bayang');
        pasang(el, 'opacity', '0.25');
        pasang(el, 'filter', 'blur(1.2px)');
      }
    });
  }

  function warnai() {
    const tema = document.documentElement.getAttribute('data-lt-theme');
    const tinta = TINTA[tema];
    if (!tinta || !document.body) return;
    tandaiJadwal(tema);
    tandaiSemua(tema);
    tandaiKursi(tema);
    samarkanMerek();
    temakanPesanan(tema);
    rapikanPopupUmur(tinta);
    tandaiTutup();
    warnaiIkon(tinta);
    document.querySelectorAll('body, body *').forEach(el => {
      const punyaTeks = el.matches('input, select, textarea') ||
        [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
      if (!punyaTeks || el.matches(LEWATI) || !el.getClientRects().length) return;
      const bg = latar(el);
      const warna = bg.gelap ? '#FFFFFF' : tinta;
      const rgb = 'rgb(' + [1, 3, 5].map(i => parseInt(warna.slice(i, i + 2), 16)).join(', ') + ')';
      const s = getComputedStyle(el);
      if (s.color !== rgb || s.webkitTextFillColor !== rgb) {
        el.style.setProperty('color', warna, 'important');
        el.style.setProperty('-webkit-text-fill-color', warna, 'important');
      }
      if (+s.opacity > 0.05 && +s.opacity < 1) pasang(el, 'opacity', '1');
      if (bg.gambar) pasang(el, 'text-shadow', '0 1px 4px rgba(0, 0, 0, 0.95)');
      else if (el.style.textShadow) el.style.removeProperty('text-shadow');
    });
  }

  let t1, t2;
  function jadwal() {
    clearTimeout(t1); clearTimeout(t2);
    t1 = setTimeout(warnai, 60);
    t2 = setTimeout(warnai, 700); // setelah transisi dan fungsi tema lama selesai
  }

  const lama = window.ltEnsureReadableText;
  window.ltEnsureReadableText = function () {
    if (lama) lama();
    jadwal();
  };

  function mulai() {
    // Garis tombol untuk Moka (box-shadow, supaya layout tidak bergeser)
    const st = document.createElement('style');
    st.textContent = '[data-lt-theme="amber_terracotta"] :is(button, select, .date-tab, .time-pill, .filter-chip, .desktop-nav-link, .nav-tab):not(:disabled) { box-shadow: inset 0 0 0 2px #C45B17 !important; }';
    st.textContent += ' .lt-x::before, .lt-x::after { color: #FFFFFF !important; -webkit-text-fill-color: #FFFFFF !important; opacity: 1 !important; }' +
      ' .lt-x-kosong::before { content: "\\2715" !important; } .lt-x-kosong::after { content: none !important; }';
    const S = 'html[data-lt-theme="crimson_noir"][data-lt-theme] body '; // lebih kuat dari CSS tema lama
    st.textContent +=
      S + '[data-lt-ui="kartu"] { background: #DCE8FA !important; border: 2px solid #4A73C0 !important; overflow: hidden; }' +
      S + '[data-lt-ui="kepala"] { background: #082052 !important; }' +
      S + '[data-lt-ui="isi"] { background: #DCE8FA !important; border-top: 3px solid #7FA8F0 !important; }' +
      S + ':is([data-lt-ui="tanggal"], [data-lt-ui="format"], [data-lt-ui="jam"]):not(:disabled) { background: #DCE8FA !important; border: 2px solid #4A73C0 !important; cursor: pointer; transition: transform .15s, background-color .15s; }' +
      S + '[data-lt-ui="jam"]:not(:disabled) { background: #FFFFFF !important; }' +
      S + ':is([data-lt-ui="tanggal"], [data-lt-ui="format"], [data-lt-ui="jam"]):not(:disabled):hover { background: #B4CCF5 !important; transform: translateY(-2px); box-shadow: 0 4px 10px rgba(8, 32, 82, .3) !important; }' +
      S + '[data-lt-ui][data-lt-pilih="1"]:not(:disabled), ' + S + '[data-lt-ui][data-lt-pilih="1"]:not(:disabled):hover { background: #082052 !important; border: 3px solid #7FA8F0 !important; }';
    st.textContent +=
      S + '[data-lt-ui="tombol"]:not(:disabled) { background: #DCE8FA !important; border: 2px solid #4A73C0 !important; cursor: pointer; transition: transform .15s, background-color .15s; }' +
      S + '[data-lt-ui="utama"]:not(:disabled) { background: #082052 !important; border: 2px solid #7FA8F0 !important; cursor: pointer; }' +
      S + '[data-lt-ui="tombol"]:not(:disabled):hover { background: #B4CCF5 !important; transform: translateY(-2px); }' +
      S + '[data-lt-ui="utama"]:not(:disabled):hover { background: #1B4391 !important; transform: translateY(-2px); }' +
      S + '[data-lt-ui="panel"] { border: 2px solid #7FA8F0 !important; transition: box-shadow .15s; }' +
      S + '[data-lt-ui="panel"]:hover { box-shadow: 0 6px 18px rgba(74, 115, 192, .45) !important; }' +
      S + '[data-lt-ui="tombol"][data-lt-pilih="1"]:not(:disabled), ' + S + '[data-lt-ui="tombol"][data-lt-pilih="1"]:not(:disabled):hover { background: #082052 !important; border: 3px solid #7FA8F0 !important; }' +
      S + '.genre-select-wrap .genre-select-arrow { color: #0F2347 !important; -webkit-text-fill-color: #0F2347 !important; }';
    // Campuran biru: gradasi navy ke biru cerah, biru muda untuk kursi
    const G = '{ background: linear-gradient(135deg, #082052, #2456B3) !important; }';
    st.textContent +=
      S + ':is(.app-header, .bottom-nav, [data-lt-ui="panel"], [data-lt-ui="kepala"]) ' + G +
      S + '[data-lt-ui="utama"]:not(:disabled), ' + S + '[data-lt-ui][data-lt-pilih="1"]:not(:disabled) { background: linear-gradient(135deg, #1B4BA8, #2A66C9) !important; }' +
      S + '[data-lt-kursi="tersedia"] { background: #BFD6FA !important; border: 2px solid #3E6FC4 !important; }' +
      S + '[data-lt-kursi="tersedia"]:hover { background: #8FB6F5 !important; }' +
      S + '[data-lt-kursi="dipilih"] { background: #1D63D1 !important; border: 3px solid #082052 !important; }' +
      S + '[data-lt-kursi="terjual"] { background: #8A93A6 !important; border: 2px solid #6B7386 !important; cursor: not-allowed; }';
    st.textContent += ' [data-lt-nik] { display: none !important; }' +
      ' .lt-bayang { opacity: .25 !important; filter: blur(1.2px) !important; text-shadow: 0 2px 6px rgba(0,0,0,.5) !important; user-select: none; }';
    document.head.appendChild(st);
    new MutationObserver(jadwal).observe(document.documentElement, {
      subtree: true, childList: true, characterData: true,
      attributes: true, attributeFilter: ['class', 'style', 'data-lt-theme']
    });
    ['click', 'mouseover', 'mouseout', 'focusin', 'focusout', 'transitionend', 'scroll', 'load']
      .forEach(n => document.addEventListener(n, jadwal, true));
    jadwal();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai);
  else mulai();
})();
