// kursi.js — Seat Picker Logic for LayarTix
'use strict';

const user = LT.requireAuth('customer');
const session = LT.getSession();
if (!session.movieId || !session.cinemaId) window.location.href = 'beranda.html';

LT.initMovies();
// Validasi Real-time Time Lock
const cinemaCity = session.city || (LT.getSelectedCity ? LT.getSelectedCity() : 'Makassar');
if (session.date && session.time && LT.isSchedulePassed && LT.isSchedulePassed(session.date, session.time, cinemaCity)) {
  const tz = LT.getCityTimeZone ? LT.getCityTimeZone(cinemaCity) : 'WITA';
  alert('Jadwal tayang ' + session.time + ' ' + tz + ' pada ' + session.date + ' sudah lewat. Dialihkan kembali ke jadwal.');
  window.location.href = 'bioskop_jam.html';
}
let allMovies = LT.getAllMovies();
try {
  const npRaw = localStorage.getItem('layartix_now_playing');
  if (npRaw) {
    const parsed = JSON.parse(npRaw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      allMovies = [...parsed, ...allMovies];
    }
  }
} catch (e) {}
const movie = allMovies.find(m => m.id === session.movieId);
const activePoster = session.poster || movie?.poster || '';
const seatMovieTitleEl = document.getElementById('seatMovieTitle');
if (seatMovieTitleEl) seatMovieTitleEl.textContent = movie?.title || 'Pilih Kursi';
const seatCinemaInfoEl = document.getElementById('seatCinemaInfo');
if (seatCinemaInfoEl) seatCinemaInfoEl.textContent = `${session.cinemaName} · ${session.date} ${session.time}`;

const posterEl = document.getElementById('screenPosterBg');
if (posterEl) {
  posterEl.src = activePoster;
  posterEl.onerror = function() { this.style.display = 'none'; };
}

const screenMovieInfoEl = document.getElementById('screenMovieInfo');
if (screenMovieInfoEl) screenMovieInfoEl.textContent = `${movie?.title || 'Film'} · ${session.cinemaName}`;

const rows = ['A','B','C','D','E','F','G'];
const seatsPerRow = 10;
const seatPrice = Number(session.seatPrice) || Number(session.ticketPrice) || Number(movie?.price_base) || 65000;

const seatPriceDisplayEl = document.getElementById('seatPriceDisplay');
if (seatPriceDisplayEl) seatPriceDisplayEl.textContent = LT.formatRp(seatPrice);
const seatTypeLabelEl = document.getElementById('seatTypeLabel');
if (seatTypeLabelEl) seatTypeLabelEl.textContent = session.seatType || 'Regular';

// Generate sold seats (20% random, deterministic per session)
const soldSeats = new Set();
const seed = session.cinemaId + session.time;
let hash = 0;
for (let c of seed) hash = ((hash << 5) - hash) + c.charCodeAt(0);
hash = Math.abs(hash);

rows.forEach(r => {
  for (let n = 1; n <= seatsPerRow; n++) {
    const seatHash = (hash * (r.charCodeAt(0) + n * 7)) % 100;
    if (seatHash < 22) soldSeats.add(r + n);
  }
});

// ── Tandai kursi dari transaksi nyata (same cinema + date + time) ──
try {
  const bookings = LT.getBookings ? LT.getBookings() : [];
  bookings.forEach(b => {
    if (
      b.status !== 'cancelled' &&
      b.cinemaId === session.cinemaId &&
      b.date    === session.date &&
      b.time    === session.time
    ) {
      (b.seats || []).forEach(s => soldSeats.add(s));
    }
  });
} catch (e) {}

let selectedSeats = [];

function buildSeats() {
  const container = document.getElementById('seatsArea');
  if (!container) return;

  const displayRows = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K'];
  const totalCols = 16;
  const halfCols = 8;

  const renderSeatBtn = (r, n) => {
    const id = r + n;
    const isSold = soldSeats.has(id);
    return `<button type="button" class="seat ${isSold ? 'sold' : 'available'}"
                    id="seat-${id}" data-row="${r}" data-seat="${id}"
                    ${isSold ? 'disabled' : ''}
                    onclick="handleSeatClick(this, '${id}', '${r}')"
                    title="Kursi ${id}">
              <span>${n}</span>
            </button>`;
  };

  container.innerHTML = displayRows.map(r => {
    const leftBlock = Array.from({ length: halfCols }, (_, i) => renderSeatBtn(r, i + 1)).join('');
    const rightBlock = Array.from({ length: totalCols - halfCols }, (_, i) => renderSeatBtn(r, halfCols + i + 1)).join('');

    return `
    <div class="row-wrap" style="display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:6px">
      <div class="row-label" style="width:20px;text-align:center;font-weight:700;color:#A65F70">${r}</div>
      <div class="seats-row" style="display:flex;align-items:center;gap:4px">
        ${leftBlock}
        <div class="seat-aisle" style="width:22px;flex-shrink:0" aria-hidden="true"></div>
        ${rightBlock}
      </div>
      <div class="row-label" style="width:20px;text-align:center;font-weight:700;color:#A65F70">${r}</div>
    </div>`;
  }).join('');
}

function handleSeatClick(btn, seatId, row) {
  if (btn.classList.contains('sold') || btn.disabled) return;
  toggleSeat(seatId, row, btn);
}

function toggleSeat(seatId, row, btn) {
  const idx = selectedSeats.indexOf(seatId);

  if (idx >= 0) {
    // Jika kursi yang sama diklik lagi -> Batalkan pilihan
    selectedSeats.splice(idx, 1);
    btn.classList.remove('selected');
    btn.classList.add('available');
    
    if (selectedSeats.length > 0) {
      const lastSeat = selectedSeats[selectedSeats.length - 1];
      const lastRow = lastSeat.charAt(0);
      const lastCol = parseInt(lastSeat.substring(1)) || 5;
      update3dPOV(lastSeat, lastRow, lastCol);
    } else {
      reset3dPOV();
    }
  } else {
    // Mode pemilihan kursi fleksibel: Jika pengguna mengklik kursi baru,
    // pengguna dapat mengganti kursi atau memilih hingga batas maksimal
    if (selectedSeats.length >= 10) { 
      LT.toast('Maksimal 10 kursi per transaksi', 'warning'); 
      return; 
    }

    selectedSeats.push(seatId);
    btn.classList.remove('available');
    btn.classList.add('selected');

    const col = parseInt(seatId.substring(1)) || 5;
    // Transisi 3D POV langsung mengarah ke kursi yang baru diklik
    update3dPOV(seatId, row, col);
  }

  updateSummary();
}

function update3dPOV(seatId, row, col) {
  const sim = LT.getSeatViewSimulation(row, col);
  const colNum = parseInt(col) || 5;
  const yawDelta = (colNum - 5.5); // negatif: kiri, positif: kanan

  // Transformasi kamera 3D: Layar bioskop memutar & bergeser relatif terhadap posisi mata penonton
  const screenRotateY = Math.round(yawDelta * 3.8);
  const screenTranslateX = Math.round(-yawDelta * 14);

  // Elevasi leher berdasarkan baris kursi A (depan) sampai G (belakang)
  const rowScaleMap = { 'A': 1.18, 'B': 1.12, 'C': 1.06, 'D': 1.0, 'E': 0.95, 'F': 0.90, 'G': 0.85 };
  const rowPitchRotateX = { 'A': -14, 'B': -9, 'C': -4, 'D': 0, 'E': 4, 'F': 7, 'G': 10 };
  const currentScale = rowScaleMap[row] || 1.0;
  const currentRotateX = rowPitchRotateX[row] || 0;

  const screenCurved = document.getElementById('screen3dCurved');
  if (screenCurved) {
    screenCurved.style.transform = `scale(${currentScale}) translateX(${screenTranslateX}px) rotateY(${screenRotateY}deg) rotateX(${currentRotateX}deg)`;
    screenCurved.style.boxShadow = `0 24px 70px rgba(0, 0, 0, 0.95), 0 0 60px ${sim.color}66`;
  }
}

function reset3dPOV() {
  const screenCurved = document.getElementById('screen3dCurved');
  if (screenCurved) {
    screenCurved.style.transform = 'scale(1) translateX(0px) rotateY(0deg) rotateX(-8deg)';
    screenCurved.style.boxShadow = '0 16px 50px rgba(0, 0, 0, 0.9), 0 0 45px rgba(255, 215, 0, 0.2)';
  }
}

let inlineFnbCart = {};

function renderInlineFnbMenu() {
  const grid = document.getElementById('inlineFnbGrid');
  if (!grid || typeof LT === 'undefined' || typeof LT.getFnbMenu !== 'function') return;
  const menu = LT.getFnbMenu();
  grid.innerHTML = menu.map(item => {
    const qty = inlineFnbCart[item.id] || 0;
    const stock = typeof item.stock === 'number' ? item.stock : 200;
    return `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;background:rgba(36,8,17,0.85);border:1px solid rgba(255,211,92,0.22);border-radius:14px;padding:12px 14px;">
        <div style="min-width:0;flex:1">
          <div style="font-size:13px;font-weight:700;color:#FFF9EE;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${item.name}</div>
          <div style="font-size:12px;font-weight:700;color:#A65F70;margin-top:2px">${LT.formatRp(item.price)}</div>
          <div style="font-size:10px;color:#E2C7A8;opacity:0.8">Stok: ${stock}</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-shrink:0">
          <button type="button" class="fnb-qty-btn" onclick="changeInlineFnbQty('${item.id}', -1)" style="width:32px;height:32px;border-radius:8px;border:2px solid #FFF9EE;background:#19050A;color:#FFFFFF;font-size:16px;font-weight:800;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center">-</button>
          <span style="min-width:22px;text-align:center;font-size:14px;font-weight:800;color:#FFF9EE">${qty}</span>
          <button type="button" class="fnb-qty-btn" onclick="changeInlineFnbQty('${item.id}', 1)" style="width:32px;height:32px;border-radius:8px;border:2px solid #A65F70;background:#A65F70;color:#19050A;font-size:16px;font-weight:800;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center">+</button>
        </div>
      </div>
    `;
  }).join('');
}

function changeInlineFnbQty(id, delta) {
  const menu = LT.getFnbMenu();
  const item = menu.find(x => x.id === id);
  if (!item) return;
  const stock = typeof item.stock === 'number' ? item.stock : 200;
  const next = (inlineFnbCart[id] || 0) + delta;
  if (next <= 0) {
    delete inlineFnbCart[id];
  } else if (next <= stock) {
    inlineFnbCart[id] = next;
  }
  renderInlineFnbMenu();
  updateSummary();
}

function getInlineFnbSummary() {
  if (typeof LT === 'undefined' || typeof LT.getFnbMenu !== 'function') return { subtotal: 0, itemsText: 'Belum ada pesanan makanan' };
  const menu = LT.getFnbMenu();
  let subtotal = 0;
  const parts = [];
  Object.entries(inlineFnbCart).forEach(([id, qty]) => {
    const item = menu.find(x => x.id === id);
    if (item && qty > 0) {
      subtotal += item.price * qty;
      parts.push(`${item.name} x${qty}`);
    }
  });
  return {
    subtotal,
    itemsText: parts.length > 0 ? parts.join(', ') : 'Belum ada pesanan makanan'
  };
}

let perSeatNiks = {};

function renderPerSeatNikInputs(minAge) {
  const sec = document.getElementById('perSeatNikSection');
  const list = document.getElementById('perSeatNikList');
  if (!sec || !list) return;

  if (minAge <= 0 || selectedSeats.length === 0) {
    sec.style.display = 'none';
    return;
  }

  sec.style.display = 'flex';
  const accountNik = localStorage.getItem('layartix_user_nik') || '';
  if (accountNik && !perSeatNiks[selectedSeats[0]]) {
    perSeatNiks[selectedSeats[0]] = accountNik;
  }

  list.innerHTML = selectedSeats.map((seatId, idx) => {
    const val = perSeatNiks[seatId] || '';
    const parsed = val.length === 16 ? LT.parseNIK(val) : { valid: false };
    let statusText = 'Belum diisi';
    let statusColor = '#E2C7A8';
    if (val.length > 0 && val.length < 16) {
      statusText = 'Harus 16 digit';
      statusColor = '#A65F70';
    } else if (val.length === 16) {
      if (!parsed.valid) {
        statusText = 'NIK tidak valid';
        statusColor = '#FB7185';
      } else if (parsed.age < minAge) {
        statusText = `Ditolak (${parsed.age} thn < ${minAge}+)`;
        statusColor = '#FB7185';
      } else {
        statusText = `Lolos (${parsed.age} thn)`;
        statusColor = '#34D399';
      }
    }

    return `
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:rgba(13,3,6,0.55);padding:8px 10px;border-radius:10px;border:1px solid rgba(255,211,92,0.2)">
        <span style="font-size:12px;font-weight:700;color:#A65F70;min-width:64px">Kursi ${seatId}</span>
        <input type="text" maxlength="16" inputmode="numeric" value="${val}"
               placeholder="${idx === 0 ? '16 digit NIK Anda' : '16 digit NIK teman'}"
               oninput="onPerSeatNikInput('${seatId}', this.value)"
               style="flex:1;min-width:150px;padding:7px 10px;border-radius:8px;border:1px solid rgba(255,211,92,0.3);background:rgba(24,6,12,0.8);color:#FFF9EE;font-size:12px" />
        <span style="font-size:11px;font-weight:700;color:${statusColor};min-width:110px;text-align:right">${statusText}</span>
      </div>
    `;
  }).join('');
}

function onPerSeatNikInput(seatId, value) {
  perSeatNiks[seatId] = value.replace(/\D/g, '').slice(0, 16);
  validateAgeRequirement();
}

function shareSeatNikLink() {
  if (!selectedSeats.length) {
    if (LT.toast) LT.toast('Pilih kursi terlebih dahulu sebelum membagikan link NIK.', 'warning', 2500);
    return;
  }
  const token = 'NIK-' + Date.now().toString(36).toUpperCase();
  const url = `${window.location.origin}${window.location.pathname}?nikToken=${token}&seats=${encodeURIComponent(selectedSeats.join(','))}`;
  if (navigator.share) {
    navigator.share({ title: 'Input NIK Kursi LayarTix', text: `Masukkan 16 digit NIK Anda untuk kursi ${selectedSeats.join(', ')}:`, url }).catch(() => {});
  } else if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(() => {
      if (LT.toast) LT.toast('Link Input NIK disalin! Bagikan ke teman Anda.', 'success', 3000);
    });
  } else if (LT.toast) {
    LT.toast('Link: ' + url, 'info', 4000);
  }
}

function isAgeRequirementMet() {
  if (typeof LT === 'undefined' || typeof LT.getMinAgeFromRating !== 'function') return true;
  const allMovies = LT.getAllMovies ? LT.getAllMovies() : [];
  const movie = allMovies.find(m => m.id === session.movieId);
  const minAge = LT.getMinAgeFromRating(movie ? movie.rating : session.rating);
  if (minAge <= 0) return true;

  const userNik = localStorage.getItem('layartix_user_nik');
  const userParsed = userNik ? LT.parseNIK(userNik) : { valid: false };
  let mainValid = userParsed.valid && userParsed.age >= minAge;

  if (!mainValid) {
    const friendName = (document.getElementById('friendNameInput')?.value || '').trim();
    const friendNik = (document.getElementById('friendNikInput')?.value || '').trim();
    const friendParsed = LT.parseNIK(friendNik);
    mainValid = friendName.length >= 2 && friendParsed.valid && friendParsed.age >= minAge;
  }
  if (!mainValid) return false;

  if (selectedSeats.length > 0) {
    for (const seatId of selectedSeats) {
      const nikVal = (perSeatNiks[seatId] || '').trim();
      const parsed = LT.parseNIK(nikVal);
      if (!parsed.valid || parsed.age < minAge) return false;
    }
  }

  if (selectedSeats.length > 1) {
    const linkedNik = (document.getElementById('linkedFriendNikInput')?.value || '').trim();
    if (linkedNik.length > 0) {
      const lp = LT.parseNIK(linkedNik);
      if (!lp.valid || lp.age < minAge) return false;
    }
    const ktpCheck = document.getElementById('ktpPhysicalCheck');
    if (ktpCheck && !ktpCheck.checked) return false;
  }

  return true;
}

function validateAgeRequirement() {
  const sec = document.getElementById('ageValidationSection');
  const desc = document.getElementById('ageValidationDesc');
  const form = document.getElementById('friendHelpForm');
  const feedback = document.getElementById('friendNikFeedback');
  if (!sec || typeof LT === 'undefined' || typeof LT.getMinAgeFromRating !== 'function') return;

  const allMovies = LT.getAllMovies ? LT.getAllMovies() : [];
  const movie = allMovies.find(m => m.id === session.movieId);
  const ratingLabel = movie ? movie.rating : (session.rating || '');
  const minAge = LT.getMinAgeFromRating(ratingLabel);

  if (minAge <= 0) {
    sec.style.display = 'none';
    return;
  }

  sec.style.display = 'block';
  const userNik = localStorage.getItem('layartix_user_nik');
  const userParsed = userNik ? LT.parseNIK(userNik) : { valid: false };

  if (userParsed.valid && userParsed.age >= minAge) {
    desc.textContent = `NIK akun terverifikasi (${userParsed.age} tahun) memenuhi batas usia film ${ratingLabel}.`;
    form.style.display = 'none';
  } else {
    desc.textContent = userParsed.valid
      ? `Umur dari NIK akun Anda (${userParsed.age} tahun) belum memenuhi batas usia film ${ratingLabel}. Gunakan Bantuan Teman Cukup Umur.`
      : `Film ini memiliki batas usia ${ratingLabel}. Isi Bantuan Teman Cukup Umur atau simpan NIK di menu Akun.`;
    form.style.display = 'flex';
    const friendName = (document.getElementById('friendNameInput')?.value || '').trim();
    const friendNik = (document.getElementById('friendNikInput')?.value || '').trim();
    if (friendNik.length === 16) {
      const fp = LT.parseNIK(friendNik);
      if (!fp.valid) {
        feedback.textContent = fp.error;
      } else if (fp.age < minAge) {
        feedback.textContent = `Umur teman (${fp.age} tahun) belum memenuhi batas usia ${minAge}+.`;
      } else if (friendName.length < 2) {
        feedback.textContent = `NIK teman valid (${fp.age} tahun). Lengkapi nama teman.`;
      } else {
        feedback.textContent = `Terverifikasi: ${friendName} (${friendParsed.age} tahun) memenuhi batas usia ${minAge}+.`;
      }
    }
  }

  renderPerSeatNikInputs(minAge);

  const multiBox = document.getElementById('multiSeatAgeBox');
  const linkedFb = document.getElementById('linkedFriendFeedback');
  if (multiBox) {
    multiBox.style.display = selectedSeats.length > 1 ? 'flex' : 'none';
    const linkedNik = (document.getElementById('linkedFriendNikInput')?.value || '').trim();
    if (linkedFb) {
      if (linkedNik.length === 16) {
        const lp = LT.parseNIK(linkedNik);
        linkedFb.textContent = (!lp.valid)
          ? lp.error
          : (lp.age < minAge
              ? `Diblokir: NIK teman (${lp.age} tahun) di bawah batas usia ${minAge}+.`
              : `Akun teman terverifikasi (${lp.age} tahun).`);
      } else {
        linkedFb.textContent = '';
      }
    }
  }
  updateSummary();
}

function calculateDiscounts(ticketTotal, fnbSubtotal, seatCount) {
  const subtotal = ticketTotal + fnbSubtotal;
  if (seatCount <= 0 || subtotal <= 0) {
    return { totalDiscount: 0, finalTotal: 0, labels: [] };
  }

  let totalDiscount = 0;
  const labels = [];

  // 1. Diskon Bundling Kursi + Makanan (10%)
  if (seatCount >= 1 && fnbSubtotal > 0) {
    const discBundling = Math.round(subtotal * 0.10);
    totalDiscount += discBundling;
    labels.push(`Bundling 10% (-${LT.formatRp(discBundling)})`);
  }

  // 2. Diskon Rombongan (15% minimal 3 kursi)
  if (seatCount >= 3) {
    const discGroup = Math.round(subtotal * 0.15);
    totalDiscount += discGroup;
    labels.push(`Rombongan 15% (-${LT.formatRp(discGroup)})`);
  }

  // 3. Diskon Pengguna Baru (NEWUSER10K: Rp10.000 jika belum ada riwayat transaksi)
  let isNewUser = false;
  try {
    const cu = LT.getCurrentUser ? LT.getCurrentUser() : null;
    const bookings = LT.getBookings ? LT.getBookings() : [];
    const userBookings = cu
      ? bookings.filter(b => b.userId === cu.id || b.userEmail === cu.email)
      : bookings;
    isNewUser = userBookings.length === 0;
  } catch (e) {}

  if (isNewUser) {
    totalDiscount += 10000;
    labels.push('Pengguna Baru NEWUSER10K (-Rp 10.000)');
  }

  totalDiscount = Math.min(subtotal, totalDiscount);
  const finalTotal = Math.max(0, subtotal - totalDiscount);
  return { totalDiscount, finalTotal, labels };
}

function updateSummary() {
  const ticketTotal = selectedSeats.length * seatPrice;
  const fnbSummary = getInlineFnbSummary();
  const { totalDiscount, finalTotal, labels } = calculateDiscounts(ticketTotal, fnbSummary.subtotal, selectedSeats.length);

  const seatsTxt = selectedSeats.length > 0 ? selectedSeats.join(', ') : 'Belum ada';
  const grandTxt = LT.formatRp(finalTotal);

  // Mobile bar
  document.getElementById('selectedSeatsInfo').textContent = seatsTxt;
  document.getElementById('totalPriceDisplay').textContent = grandTxt;

  // Desktop side panel
  document.getElementById('desktopSeatsList').textContent = seatsTxt;
  document.getElementById('desktopTotalPrice').textContent = grandTxt;

  // Spill Bill breakdown
  const billSeatsDetail = document.getElementById('billSeatsDetail');
  const billTicketSubtotal = document.getElementById('billTicketSubtotal');
  const billFnbDetail = document.getElementById('billFnbDetail');
  const billFnbSubtotal = document.getElementById('billFnbSubtotal');
  const billDiscountRow = document.getElementById('billDiscountRow');
  const billDiscountDetail = document.getElementById('billDiscountDetail');
  const billDiscountAmount = document.getElementById('billDiscountAmount');
  const billGrandTotal = document.getElementById('billGrandTotal');

  if (billSeatsDetail) billSeatsDetail.textContent = selectedSeats.length > 0 ? `${selectedSeats.length} kursi (${seatsTxt})` : 'Belum ada kursi dipilih';
  if (billTicketSubtotal) billTicketSubtotal.textContent = LT.formatRp(ticketTotal);
  if (billFnbDetail) billFnbDetail.textContent = fnbSummary.itemsText;
  if (billFnbSubtotal) billFnbSubtotal.textContent = LT.formatRp(fnbSummary.subtotal);
  if (billDiscountRow) {
    billDiscountRow.style.display = totalDiscount > 0 ? 'flex' : 'none';
    if (billDiscountDetail) billDiscountDetail.textContent = labels.join(' • ');
    if (billDiscountAmount) billDiscountAmount.textContent = `-${LT.formatRp(totalDiscount)}`;
  }
  if (billGrandTotal) billGrandTotal.textContent = grandTxt;

  const btnMobile = document.getElementById('continueBtn');
  const btnDesktop = document.getElementById('desktopContinueBtn');

  const canProceed = selectedSeats.length > 0 && isAgeRequirementMet();
  [btnMobile, btnDesktop].forEach(b => {
    if (!b) return;
    b.disabled = !canProceed;
    b.setAttribute('aria-disabled', canProceed ? 'false' : 'true');
    b.setAttribute('data-age-locked', canProceed ? 'false' : 'true');
    b.style.opacity = canProceed ? '1' : '0.4';
    b.style.pointerEvents = canProceed ? 'auto' : 'none';
  });
}

// Capture-phase guard + MutationObserver khusus tombol pembayaran terkunci
document.addEventListener('click', (e) => {
  const btn = e.target.closest && e.target.closest('#continueBtn, #desktopContinueBtn');
  if (btn && (btn.getAttribute('data-age-locked') === 'true' || !isAgeRequirementMet())) {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (typeof LT !== 'undefined' && typeof LT.toast === 'function') {
      LT.toast('Lengkapi NIK 16 digit yang memenuhi batas usia 18+/21+ terlebih dahulu.', 'warning', 3000);
    }
  }
}, true);

(function initPaymentLockObserver() {
  const observer = new MutationObserver(() => {
    ['continueBtn', 'desktopContinueBtn'].forEach(id => {
      const el = document.getElementById(id);
      if (el && el.getAttribute('data-age-locked') === 'true') {
        if (!el.disabled) el.disabled = true;
        if (el.getAttribute('aria-disabled') !== 'true') el.setAttribute('aria-disabled', 'true');
      }
    });
  });
  if (document.body) {
    observer.observe(document.body, { attributes: true, subtree: true, attributeFilter: ['disabled', 'aria-disabled'] });
  }
})();

function goToFnb() {
  if (!selectedSeats.length) return;
  if (!isAgeRequirementMet()) {
    if (typeof LT !== 'undefined' && typeof LT.toast === 'function') {
      LT.toast('Lengkapi NIK 16 digit yang valid dan memenuhi batas usia untuk seluruh kursi.', 'warning', 3500);
    }
    return;
  }
  const ticketTotal = selectedSeats.length * seatPrice;
  const fnbSummary = getInlineFnbSummary();
  const { totalDiscount, finalTotal } = calculateDiscounts(ticketTotal, fnbSummary.subtotal, selectedSeats.length);
  LT.setSession({
    ...LT.getSession(),
    selectedSeats,
    totalTicket: ticketTotal,
    fnbCart: inlineFnbCart,
    totalFnb: fnbSummary.subtotal,
    totalDiscount,
    finalTotal
  });
  window.location.href = 'fnb.html?view=checkout';
}

buildSeats();
renderInlineFnbMenu();
validateAgeRequirement();


// ── Cross-tab sync: kursi baru dipesan di tab lain ──
window.addEventListener('storage', (e) => {
  if (e.key === 'layartix_active_tickets' || e.key === 'lt_bookings') {
    // Reload sold seats dari transaksi terbaru lalu rebuild grid
    soldSeats.clear();
    const seed2 = session.cinemaId + session.time;
    let hash2 = 0;
    for (let c of seed2) hash2 = ((hash2 << 5) - hash2) + c.charCodeAt(0);
    hash2 = Math.abs(hash2);
    const rows2 = ['A','B','C','D','E','F','G'];
    rows2.forEach(r => {
      for (let n = 1; n <= 10; n++) {
        const seatHash = (hash2 * (r.charCodeAt(0) + n * 7)) % 100;
        if (seatHash < 22) soldSeats.add(r + n);
      }
    });
    try {
      const bookings2 = LT.getBookings ? LT.getBookings() : [];
      bookings2.forEach(b => {
        if (
          b.status !== 'cancelled' &&
          b.cinemaId === session.cinemaId &&
          b.date    === session.date &&
          b.time    === session.time
        ) {
          (b.seats || []).forEach(s => soldSeats.add(s));
        }
      });
    } catch (e2) {}
    buildSeats();
  }
});
