# Product Requirements Document (PRD): LayarTix

**Versi Dokumen:** 2.2 (Rinci & Terkini)  
**Tanggal Pembaruan:** 29 Desember 2026  
**Status:** Aktif / Implementasi  

---

## 1. Ikhtisar & Visi Produk (Product Overview)

**LayarTix** adalah aplikasi pemesanan tiket bioskop dan layanan kantin F&B berbasis web yang dirancang dengan tema visual **sinematik berdimensi** dengan tiga pilihan tema aktif (**Samudra**, **Moka**, dan **Sakura**). Aplikasi ini mengintegrasikan seluruh perjalanan penonton dari awal hingga akhir: mulai dari *Opening Splash Screen* sinematik, pencarian film & mall terpadu, pemilihan kota berbasis zona waktu Indonesia (WIB/WITA/WIT), verifikasi batas usia, pemilihan kursi ergonomis, pemesanan F&B dengan pengantaran ke kursi **10 menit setelah film dimulai**, *Split Bill*, *E-Ticket offline*, hingga **Chatbot Asisten layar penuh** dan **Jurnal Kenangan Pribadi**, serta dilengkapi **Admin Panel** untuk pemantauan operasional dan pelaporan PDF.

> **Catatan Ruang Lingkup Produk:**  
> Proyek LayarTix **tidak** menyertakan fitur *3D Seat Preview* maupun fitur *Parkir*, serta tidak menampilkan ikon profil kosong di header. Seluruh alur, antarmuka, dan dokumentasi berfokus pada pengalaman pemesanan tiket, F&B, dan asisten percakapan.

---

## 2. Tujuan & Metrik Keberhasilan (Goals & Success Metrics)

| Tujuan | Deskripsi | Metrik Keberhasilan |
| :--- | :--- | :--- |
| **Identitas Visual & Aksesibilitas** | Konsistensi tema **Samudra**, **Moka**, dan **Sakura** dengan kontras teks tinggi (WCAG AA ≥ 4.5:1) di seluruh halaman. | 100% komponen UI mematuhi polaritas kontras warna teks dan latar tanpa teks pudar/tidak terbaca. |
| **Kemudahan Pemesanan & Ergonomi** | Pengguna dapat memilih kursi berdasarkan kenyamanan sudut pandang leher & mata. | Tingkat penyelesaian pemesanan (*conversion rate*) tinggi dan minim *drop-off* di halaman kursi. |
| **Kepastian Pengantaran F&B** | Makanan/minuman diantar ke kursi tepat **10 menit setelah film dimulai** sesuai zona waktu kota. | 100% pesanan F&B menampilkan estimasi waktu tiba (`filmStartTime + 10 menit`) secara akurat. |
| **Fleksibilitas Pembayaran & Refund** | Mendukung *Split Bill* (1 QR Code, batas 10 menit) dan pembatalan mandiri dengan *refund* 40%. | Proses *refund* otomatis masuk ke saldo CinePay dan stok F&B (awal 200) pulih otomatis. |
| **Asisten Chatbot Responsif** | Chatbot layar penuh (`100dvh`/`100vh`) langsung menjawab ketikan manual bebas pengguna. | Waktu respons instan (< 500 ms) dengan akurasi tinggi untuk pertanyaan kota, jadwal, & F&B. |

---

## 3. Arsitektur Aplikasi & Struktur Halaman

Aplikasi berjalan di sisi klien (*client-side*) menggunakan HTML5, CSS3, Tailwind CSS, dan Vanilla JavaScript dengan penyimpanan data lokal (`data.js` & `localStorage`).

### 3.1 Halaman Pelanggan (`customer/html/`)
1. `index.html` / `splash`: Layar pembuka sinematik LayarTix (durasi 6 detik).
2. `login.html`: Halaman autentikasi (Masuk/Daftar via Nomor Telepon atau Email & Password).
3. `beranda.html`: Beranda utama, pencarian terpadu (film & mall), *hero carousel*, filter genre, katalog *Sedang Tayang* & *Akan Tayang*, modal detail film, modal pilih kota, dan modal peringatan usia.
4. `bioskop_jam.html`: Pemilihan bioskop, tanggal, dan jam tayang (mendukung jadwal hingga pukul `01:00` dini hari).
5. `kursi.html`: Denah kursi interaktif (baris A–G) dengan panduan ergonomis leher.
6. `fnb.html`: Kantin Bioskop F&B (pemesanan mandiri maupun *bundling*), pelacakan stok, dan *checkout*.
7. `tiket.html`: Halaman "Tiket Saya" (Tab *Aktif & Mendatang* dan *Riwayat*), *E-Ticket offline* (QR Code), pelacak status pengantaran F&B, pembatalan mandiri, dan Jurnal Kenangan Pribadi.
8. `akun.html`: Profil pengguna, pengelolaan saldo **CinePay E-Wallet**, dan akses ke Chatbot Asisten.
9. `chatbot.html`: Halaman Chatbot Asisten LayarTix layar penuh (`100vw` x `100dvh`).

### 3.2 Halaman Admin (`admin/html/`)
1. `login.html`: Autentikasi khusus administrator.
2. `dashboard.html`: Dasbor kendali *real-time* (statistik tiket, pendapatan kotor, total *refund* 40%, porsi F&B).
3. `laporan.html`: Modul laporan transaksi komprehensif dengan filter dan ekspor ke format PDF.

---

## 4. Sistem Desain & Tema Visual (Design System)

Seluruh halaman dan komponen wajib mengacu pada variabel global `:root` di CSS dan pengelola tema di `data.js`:

### 4.1 Daftar Tema Aktif
| Nama Tampilan (UI & PRD) | Key Internal Kode | Nuansa Utama |
| :--- | :--- | :--- |
| **Samudra** | `crimson_noir` | Biru / Navy (`#0F2347`) |
| **Moka** | `amber_terracotta` | Coklat / Emas hangat |
| **Sakura** | `vintage` | Pink / Krem (`#2B1E1F`) |

> **Arsip Tema:** Preset **`emerald_noir`** telah dihapus/diarsipkan. Nilai `emerald_noir` yang masih tersimpan di `localStorage` (`layartix_theme_preset`) otomatis di-fallback ke **Samudra** (`crimson_noir`).

### 4.2 Polaritas Kontras & Aturan Aksesibilitas
- **Samudra (`crimson_noir`):**
  - Permukaan **putih / terang / krem** wajib memakai teks dan ikon **`#0F2347`** (`opacity: 1`, `-webkit-text-fill-color: #0F2347`).
  - Permukaan **biru / navy / gelap** wajib memakai teks dan ikon **`#FFFFFF`** (`opacity: 1`, `-webkit-text-fill-color: #FFFFFF`).
- **Sakura (`vintage`):**
  - Permukaan **krem / pink muda** memakai teks **`#2B1E1F`**.
  - Kontrol berlatar **pink tua / burgundy / plum gelap** memakai teks **`#FFFFFF`**.
- **Moka (`amber_terracotta`):**
  - Diatur secara eksplisit melalui `customer/css/moka-theme.css` (dimuat paling akhir di `<head>` seluruh halaman pelanggan), sementara pewarna otomatis JS (`ltEnsureReadableText`) langsung `return` untuk tema ini.
  - Permukaan **putih / krem / terang** memakai teks `#000000` (`opacity: 1`); permukaan **coklat tua / gelap / poster** memakai teks `#FFFFFF` (`opacity: 1`).
  - Tombol aktif/utama memakai latar `#5A2E17`, teks `#FFFFFF`, dan border `2px solid #F2B56B`; kontrol klik lainnya memakai border `2px solid #8A4B20`.
- **Tipografi & Glassmorphism:** `Cinzel` untuk logo/aksen judul sinematik dan `Poppins` untuk seluruh antarmuka teks. Efek *glassmorphism* diterapkan pada *header*, *bottom navigation*, dan *composer* chatbot.

### 4.3 Perilaku `#ageWarningModal`
- Saat `#ageWarningModal` dibuka pada tema **Samudra** (`crimson_noir`), lapisan pembungkus (`.modal`, `.modal-header`, `.modal-body`) dibersihkan dari efek `backdrop-filter`, `filter`, dan transparansi `opacity` agar tidak menurunkan kontras teks/ikon `#0F2347` (termasuk `.modal-title`, `#ageModalMessage`, dan `.modal-close` beserta `::before`/`::after`).
- Pembersihan dilakukan **tanpa** menambah selector baru di `#layartix-dynamic-theme` dan **tanpa** mengubah alur klik pilih jadwal langsung.

### 4.4 Pengecualian Wajib
Komponen dan aturan berikut **tidak** diubah oleh logika polaritas tema:
- `.fullscreen-ticket-modal:not(.open)` (tetap tertutup sebelum diklik)
- Poster film (`filter: none !important`)
- `footer`
- Elemen berstatus `disabled`, `aria-disabled="true"`, dan `data-age-locked="true"`
- Blokir dua lapis 18+/21+
- Validasi NIK 16 digit
- *Share link* per kursi
- Fitur *Split Bill*
- Kode promo: `COMBO10`, `RAMAI15`, dan `NEWUSER10K`

---

## 5. Spesifikasi Fitur Rinci (Customer)

### 5.1 Opening Splash Screen
- Menampilkan logo dan identitas **LayarTix** dengan animasi sinematik berdurasi **6 detik**.
- Otomatis mengarahkan pengguna ke halaman Login/Beranda setelah animasi selesai.

### 5.2 Autentikasi & CinePay E-Wallet
- Mendukung masuk/daftar menggunakan **Nomor Telepon** atau **Email & Password**.
- Setiap akun terhubung dengan dompet digital internal **CinePay** untuk pembayaran tiket/F&B dan penerimaan dana *refund*.

### 5.3 Beranda, Pencarian Terpadu, & Pemilihan Kota
- **Pemilihan Kota:** Mencakup kota-kota besar di Indonesia dengan pemetaan zona waktu otomatis: **WIB (+07:00)**, **WITA (+08:00)**, dan **WIT (+09:00)**.
- **Pencarian Terpadu:** Kolom pencarian *real-time* yang mencari judul film sekaligus nama mall/bioskop.
- **Filter Genre:** *Chip* filter cepat (Semua, Aksi, Horor, Drama, Romantis, Sci-Fi, Komedi).
- **Modal Detail/Sinopsis Film:**
  - Menampilkan informasi esensial saja: **Judul Film, Sinopsis/Premis Cerita, Genre, Durasi Putar, Estimasi Rilis / Harga Tiket, serta Klasifikasi Usia & Sensor**.
  - **Tidak** menampilkan field Sutradara maupun Pemeran/Aktor Utama.
  - Tombol aksi utama (*"Pilih Jadwal & Beli Tiket"* atau *"Tutup Pengenalan Film"*) menggunakan kontras tinggi agar tajam dan mudah dibaca.

### 5.4 Peringatan Batas Usia (Content Warning)
- Untuk film berating **17+** atau **21+**, modal peringatan batas usia muncul secara wajib sebelum pengguna diarahkan ke pemilihan kursi, lengkap dengan informasi verifikasi KTP/Kartu Pelajar di pintu studio.

### 5.5 Pemilihan Kursi Interaktif & Panduan Ergonomis
- Denah kursi studio **Baris A hingga G** dengan status: *Tersedia*, *Dipilih*, dan *Terjual*.
- **Panduan Ergonomis Leher:** Memberikan indikator kenyamanan posisi leher dan sudut pandang layar secara *real-time* berdasarkan baris yang dipilih (zona depan/mendongak, zona tengah/ideal, zona belakang/menyeluruh).

### 5.6 Kantin F&B, Stok, & Aturan Pengantaran (+10 Menit)
- **Stok Awal F&B:** Setiap item menu memiliki stok awal **200**. Stok berkurang saat pembelian berhasil dan kembali otomatis saat pesanan dibatalkan atau kedaluwarsa.
- **Aturan Waktu Pengantaran:** Makanan/minuman yang dipesan untuk diantar ke kursi dijadwalkan tiba **10 menit setelah jadwal tayang film dimulai** (`filmStartTime + 10 menit`), dihitung sesuai zona waktu kota bioskop (termasuk jadwal tayang hingga pukul `01:00`).
- **Tampilan Informasi ETA & Nama Pengantar:** Jadwal tiba makanan ditampilkan secara jelas pada:
  1. Ringkasan pesanan F&B (*checkout*).
  2. Halaman *Tiket Saya* (tab *Aktif & Mendatang*).
  3. Pelacak status pengantaran F&B:
     - **Antar ke Kursi (`in_seat`):** **1. Disiapkan → 2. Diantar Petugas (nama) → 3. Sampai di Kursi** (`Sampai di Kursi, diantar oleh [nama]`), dengan label `Pengantar: [nama]` di bawah judul pelacak. Nama pengantar dipilih konsisten dari daftar `Dewi`, `Rei`, `Aulia`, `Stefani`, `Ana` (`getCourierName`) dan tetap sama saat halaman di-refresh (termasuk pesanan lama).
     - **Ambil Mandiri di Counter:** **1. Disiapkan → 2. Siap Diambil → 3. Sudah Diambil**, tanpa nama pengantar dan tanpa teks antar ke kursi.

### 5.7 Split Bill (Patungan)
- Pengguna dapat membagi total tagihan tiket dan F&B untuk beberapa orang.
- Menghasilkan **1 QR Code pembayaran gabungan** dengan batas waktu pembayaran **10 menit** (status *"Pembayaran Belum Selesai"* tampil jelas pada tab *Aktif & Mendatang* hingga lunas atau kedaluwarsa).

### 5.8 Tiket Saya, E-Ticket Offline, Pembatalan, & Jurnal Kenangan
- **Tab Aktif & Mendatang vs Riwayat:** Transisi tab mulus dengan badge status kontras (*Aktif*, *Pembayaran Belum Selesai*, *Selesai*, *Dibatalkan*).
- **E-Ticket Offline:** Tersimpan lokal di perangkat sehingga QR Code tetap dapat diakses dan dipindai petugas tanpa koneksi internet.
- **Pembatalan Mandiri & Refund 40%:**
  - Batas waktu pembatalan maksimal **2 jam sebelum jadwal tayang film dimulai**.
  - Tersedia **3 opsi pembatalan**: **Makanan Saja**, **Tiket Saja**, atau **Keduanya**.
  - Dana dikembalikan sebesar **40% dari total harga** item yang dibatalkan langsung ke saldo **CinePay**.
- **Jurnal Kenangan Pribadi:** Pengguna dapat menulis catatan personal dan memberi rating film setelah menonton; bersifat privat hanya untuk pemilik akun.

### 5.9 Chatbot Asisten Layar Penuh (`100dvh` / `100vh`)
- Antarmuka layar penuh dengan header *glassmorphism*, tombol kembali, dan opsi bersihkan riwayat.
- **Pemrosesan Ketikan Manual:** Menormalisasi huruf kecil, tanda baca, typo ringan, serta singkatan umum (seperti `"sy"`, `"lg"`, `"mn"`, `"dmn"`, `"byr"`, `"blm"`, `"sdh"`, `"tkt"`).
- Mampu menjawab pertanyaan lokasi kota saat ini (mis. `"sekarang saya lagi di kota apa"`, `"sy di mn"`), jadwal film, status tiket, aturan pengantaran F&B **+10 menit setelah film dimulai**, saldo CinePay, serta panduan fitur LayarTix secara instan.

---

## 6. Spesifikasi Fitur Admin (`admin/`)

- **Dashboard Real-Time:** Memantau total tiket terjual, pendapatan kotor, total *refund* 40%, dan jumlah porsi F&B.
- **Manajemen Operasional:** Pengelolaan daftar film, jadwal bioskop, harga, serta pemantauan transaksi dan *refund*.
- **Modul Laporan & Ekspor PDF:** Penyaringan laporan berdasarkan periode/kategori dan tombol unduh laporan resmi berformat PDF.

---

## 7. Alur Pengguna Utama (End-to-End User Flow)

1. **Buka Aplikasi** → Splash Screen sinematik LayarTix (6 detik).
2. **Autentikasi** → Masuk/Daftar akun & aktivasi CinePay.
3. **Beranda** → Pilih kota bioskop (WIB/WITA/WIT), cari atau pilih film.
4. **Detail Film** → Baca sinopsis, genre, durasi, harga/rilis → Klik *"Pilih Jadwal & Beli Tiket"*.
5. **Bioskop & Jam** → Pilih mall, tanggal, dan jam tayang (hingga `01:00`).
6. **Peringatan Usia** → Konfirmasi batas usia (jika film 17+ / 21+).
7. **Pilih Kursi** → Pilih kursi A–G dengan panduan ergonomis leher.
8. **F&B & Split Bill** → Tambah menu F&B (stok 200, estimasi tiba +10 menit setelah film mulai) dan atur *Split Bill* (1 QR Code, batas 10 menit).
9. **Pembayaran** → Bayar via CinePay / QR Code.
10. **Tiket Saya** → Akses E-Ticket *offline*, pantau progres pengantaran F&B, atau lakukan pembatalan mandiri (maks. H-2 jam, refund 40%).
11. **Pasca-Menonton** → Tulis ulasan di Jurnal Kenangan Pribadi.

---

## 8. Persyaratan Non-Fungsional & Kriteria Penerimaan

- **Responsivitas:** Tampilan optimal di perangkat mobile (`320px–480px`), tablet, hingga desktop (`≥ 1024px`).
- **Aksesibilitas:** Kontras teks dan tombol memenuhi standar WCAG AA; seluruh tombol interaktif mendukung `focus-visible`.
- **Keandalan Offline:** E-Ticket yang sudah terbit tetap dapat dibuka dari `localStorage` tanpa jaringan.
- **Integritas Aturan:** Tidak ada regresi pada aturan pembatalan H-2 jam, refund 40%, stok F&B 200, dan batas waktu *Split Bill* 10 menit.

---

## 9. Change Log / Ringkasan Perubahan (v2.2)

- **Ditambahkan:**
  - `customer/css/moka-theme.css` yang dimuat paling akhir di `<head>` seluruh halaman pelanggan untuk mengatur polaritas warna tema **Moka** (`amber_terracotta`).
  - Nama pengantar F&B konsisten (`Dewi`, `Rei`, `Aulia`, `Stefani`, `Ana`) melalui `getCourierName()` di `tiket.js` dengan format `2. Diantar Petugas (nama)`, `Pengantar: [nama]`, dan `Sampai di Kursi, diantar oleh [nama]`.
- **Diubah:**
  - `ltEnsureReadableText()` di `data.js` langsung `return` saat tema `amber_terracotta` aktif.
  - Status pesanan F&B **"Ambil Mandiri di Counter"** dipisahkan dari **"Antar ke Kursi"** (`DISIAPKAN` → `SIAP DIAMBIL` → `SUDAH DIAMBIL`, tanpa nama pengantar).
  - Pemicu `#ageWarningModal` di `beranda.js` hanya untuk film **17+** dan **21+** (`SU` dan `13+` langsung lanjut).
- **Dipertahankan:**
  - Seluruh pengecualian wajib (`.fullscreen-ticket-modal:not(.open)`, poster `filter: none !important`, `footer`, elemen `disabled`, blokir dua lapis 18+/21+, NIK 16 digit, *share link* per kursi, *Split Bill*, serta promo `COMBO10`, `RAMAI15`, `NEWUSER10K`).
