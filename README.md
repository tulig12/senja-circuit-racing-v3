[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/tulig12/senja-circuit-racing-v3/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/tulig12/senja-circuit-racing-v3/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

# Senja Circuit v3 — Balapan Senja di Tepi Danau

Malam terakhir musim kemarau di Telaga Senja: jalan keliling danau ditutup
untuk grand prix senja, dan grid penuh untuk pertama kalinya — delapan
mobil, tetangga dan orang asing, anak mekanik dan juara lama, di bawah
lampu-lampu tali. Kamu Rani, anak mekanik yang mengendarai Kancil Kuning,
mobil kecil yang ia bangun bersama ayahnya di bengkel belakang pasar.

## Rem adalah boost

Inilah trik khas Senja Circuit v3: **rem lambat sebelum tikungan, dan
pengereman itu berubah menjadi boost**. Rem keras dan terlambat menuju
tikungan mengisi gauge di samping spidometer — makin keras dan makin
terlambat, makin penuh — dan begitu keluar tikungan, mobil menembakkan
energi itu ke lurusan berikutnya dengan seberkas cahaya dan raungan mesin.
Rem terlalu awal dan tidak ada yang bisa dibelanjakan; rem terlalu telat
dan kamu meluncur lebar kehilangan segalanya. Tikungan menjadi keputusan,
bukan sekadar perlambatan.

## Balapannya

- 8 mobil di grid, masing-masing dengan nama dan kebiasaan: Bimo yang
  mantap, Sari yang mengerem mustahil telat, Pak Darto si juara lama yang
  halus di S-curve, Dewi yang tak kenal takut di lurusan danau, Agus yang
  bertahan keras, Joko yang cepat satu lap lalu memudar, dan Lastri yang
  makin cepat setiap lap.
- 3 lap mengelilingi danau, 6 tikungan bernama: tikungan masjid, S-curve
  sawah, kink tepi danau, tikungan warung, sapuan palem, dan Tikungan
  Senja terakhir.
- Cahaya ikut balapan bersamamu: lap 1 oranye, lap 2 ungu, lap 3 gelap
  dengan lampu depan menyala dan lampu tali pasar bercahaya.
- Lajur bercahaya di jalan memberi dorongan gratis; keluar aspal dan mobil
  melambat di rumput dan kerikil; tabrak rival atau pagar dan kamu
  terpental dengan bunyi gedebuk.

## Cara main

- **↑ / W** gas, **↓ / S** rem & mundur, **← → / A D** belok
- **Space / klik** nitro (butuh beberapa detik untuk isi ulang)
- **P** jeda, **M** bisu, **R** balapan lagi setelah finis

## Memainkan

```sh
node serve.ts
# buka http://localhost:8080
```

Game berjalan sepenuhnya offline dari file statis di `game/` — tanpa
permintaan jaringan, tanpa library. Semua suara disintesis di browser.
