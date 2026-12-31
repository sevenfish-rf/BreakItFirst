# 02 — Rencana perbaikan engine dari kritik user (DapurBekal)

**Untuk apa file ini:** menerjemahkan 14 kritik dari satu sesi pemakaian nyata
menjadi **perbaikan berskala akar**, bukan 14 tambalan. Aturan yang dipakai:
satu perbaikan harus mematikan banyak gejala sekaligus. Dokumen ini **rencana** —
belum ada satu baris kode pun yang diubah.

| | |
|--|--|
| **Ditulis** | 2026-08-03 |
| **Status** | **F0–F4 dikerjakan 2026-12-31** ($0, lihat §11). F5/R6 belum: berbayar dan menunggu owner |
| **Sumber kritik** | sesi pemakaian atas ide "DapurBekal" (katering makan siang, kategori Business, laporan `id`, mode Standard, Kimi-K3) |
| **Sumber fakta kode** | `src/components/analysis-report.tsx`, `src/lib/report-markdown.ts`, `src/lib/archetypes.ts`, `src/lib/prompts.ts`, `src/lib/i18n/dictionaries.ts`, `src/lib/user-warnings.ts`, `src/app/globals.css`, `src/lib/categories.ts` |
| **Protokol** | `docs/04-refine-backlog.md` §1.1 (staged gate) |
| **Yang dibaca kritik ini** | laporan render (frontend), bukan ekspor markdown |

> **Dua catatan yang harus dibaca sebelum isinya.**
> (1) Penulis kritik menyatakan dirinya **simulasi user awam, bukan user awam
> asli**, sudah tahu konteks produk, jadi daftarnya adalah **batas bawah** —
> orang asli bisa nyerah lebih awal. (2) Penulis memisahkan sendiri mana yang
> `[objektif]` (kelihatan siapa pun yang buka) dan mana yang **selera** (nada,
> panjang, urutan bagian, perlu-tidaknya solusi), dan minta yang selera **diuji
> ke 3–5 pemilik usaha asli sebelum dirombak**. Pemisahan itu dipertahankan di
> sini: R1–R6 mengerjakan yang objektif, R7 adalah keputusan posisi yang
> **tidak boleh** diputuskan dari n=1.

---

## 1. Ringkasan — 14 kritik, 7 akar

Kalau 14 item dikerjakan satu-satu, hasilnya 14 tambalan dan gejala ke-15 muncul
di tempat berikutnya. Yang dilakukan di sini: setiap gejala ditanya **siapa
pemilik string/keputusan yang menghasilkannya**. Jawabannya mengelompok jadi 7.

| Akar | Nama | Menutup kritik | Lapisan | Biaya gate |
|---|---|---|---|---|
| **R1** | Tidak ada **lapisan kosakata tampilan** — tiga penulis, nol pemilik | #1, #4, #13(a), sebagian #9 | render (`src` + lib baru) | Gate 0, $0 |
| **R2** | Konsep inti **tidak punya satu nama kanonik** | #2, #3 | render + copy | Gate 0, $0 |
| **R3** | Tidak ada **primitif blok laporan** bersama | #5, #7, #9, #10 | render | Gate 0, $0 |
| **R4** | **Mekanisme internal bocor** sebagai kalimat untuk pembaca | #6, #14(a,b), cluster "Nonaktif · 3 pass · model id" | render + copy | Gate 0, $0 |
| **R5** | Teks **penopang beban dipotong** secara lossy | #1 (baris kepotong), #14(d) | render | Gate 0, $0 |
| **R6** | Tidak ada **kontrak kesetiaan input** dan tidak ada **kontrak bahasa manusia** di prompt | #11, #12, #13(b) | `prompts.ts` | Gate 0→2, ~$5.40 |
| **R7** | **Sikap produk** soal langkah selanjutnya belum diambil | #8, sebagian #5 | posisi/doc | keputusan owner |

**Pembagian yang paling berguna dari seluruh analisis ini ada di #13.** Kritik
menghitung ~45 kemunculan istilah asing dan menyajikannya sebagai satu masalah.
Di kode itu **dua masalah dengan dua pemilik dan dua harga**:

- **#13(a) — string yang kita tulis sendiri** (`dictionaries.ts`, `STR` di
  `analysis-report.tsx`, `archetypes.ts`, `categories.ts`): `unit economics`,
  `risiko build & skala`, `runner-up`, `verdict`, `pipeline`, `pass`, `Sumbu`,
  `hinge`, `SPOF`, 8 judul arketipe, `Business`, `High`. → **render, $0.**
- **#13(b) — prosa yang model tulis** (`churn`, `bottleneck`, `kohort`,
  `counterfactual check`, `leverage`, `kejadian ekor`, `paparan material`,
  `sensitif-waktu`, `Dashboard`, `ETA`, `API publik`, `free tier`). → **prompt,
  Gate 0→2.**

Dicampur, ini kelihatan seperti satu pekerjaan besar dan berisiko. Dipisah,
~70% gejalanya jatuh ke sisi $0 yang tidak menyentuh engine sama sekali.

---

## 2. Inventaris gejala → akar

Kolom **Verifikasi** menyatakan apakah klaim kritik sudah dicek ke source. Tiga
di antaranya **berubah artinya** setelah dicek — lihat §7.

| # | Gejala (ringkas) | `[objektif]`? | Akar | Verifikasi |
|---|---|---|---|---|
| 1 | Nilai enum tidak ikut diterjemahkan: `High` di atas skala `Rendah · Sedang · Tinggi`; `Kategori: Business` | ya | R1 | **terkonfirmasi** — `likelihood.band` mentah (`analysis-report.tsx:581`, `:801`), `spof.confidence` mentah (`:638`), `analysis.meta.category` mentah (`:524`); hanya `velocityLabel()` (`:206`) yang menerjemahkan |
| 2 | "Single Point of Failure" 3× tanpa penjelasan, sementara subjudulnya ("kelemahan penopang beban") justru sudah jelas | ya | R2 | **terkonfirmasi** — `spof: "Single Point of Failure"` identik di `en` **dan** `id` (`dictionaries.ts:232`, `:473`); subjudul bagus ada di `STR.id.asideSpof` (`:80`) |
| 3 | Satu temuan, 4 nama: *jalur dominan* / *SPOF* / *engsel* / *hinge* | ya | R2 | **terkonfirmasi** — `S.dominantPathway` (`:94`), `spof` (dict), prosa model pakai "engsel", `marginTitle: "Kenapa hinge ini menang"` (`:106`), `feedback.tag/question/hint` pakai "hinge" (dict) |
| 4 | Bagian 08: delapan judul kartu Inggris berturut-turut — **titik nyerah** | ya | R1 | **terkonfirmasi** — `arch?.name` (`:858`) dari `archetypes.ts`, yang `name`-nya sengaja Inggris-only; tidak ada field lokal untuk di-fallback |
| 5 | Kartu 08 urutan baca kebalik (alasan dulu, vonis di bawah); `"Ya — rusak"` lawannya cuma `"Tidak"`; 3 kartu isinya "data kurang" tanpa bilang apa yang harus ditambah; 1 kartu tidak relevan (*Model / quality ceiling* untuk penjual nasi kotak) | sebagian | R3 + R7 | **terkonfirmasi** — `yesBreaks: "Ya — rusak"` vs `"No"` polos (`STR`), urutan label→kutipan→vonis di `:855–871` sedangkan 03/06/09 vonis dulu |
| 6 | Catatan privasi bikin curiga: *"teks idemu tidak pernah dikirim"* padahal ide baru saja dikirim dan tampil di atas; "sidik jari satu arah" tak dimengerti; kata `verdict` | ya | R4 | **terkonfirmasi** — `dictionaries.ts:581` |
| 7 | Diminta menilai hinge **sebelum** melihat rantai 10 langkah (bukti); opsi "Ya" menjejalkan dua klaim; "Bukan yang ini" terasa tak bisa dilanjut | sebagian | R3 | **berubah artinya** — widget memang di `:697`, sebelum blok 04. Tapi kolom koreksi **sudah ada** (`altLabel`, muncul setelah `wrong_hinge`) → ini **discoverability**, bukan fitur hilang. Lihat §7 |
| 8 | Dikasih vonis rontok, tidak dikasih tahu harus apa; satu-satunya interaksi = "apakah temuan kami bagus?" | tidak (selera, diakui sendiri) | R7 | **terkonfirmasi sebagai keadaan**, bukan sebagai defect — produk memang menyatakan diri bukan coaching (`docs/01-product.md` non-goals) |
| 9 | `Panjang rantai · 10 langkah` dan `Asumsi tersembunyi terangkat · 10` tanpa pembanding → diabaikan; `Sumbu` kebaca sumbu lilin; `terangkat` pasif aneh | sebagian | R3 + R1 | **terkonfirmasi** — `cascadeLength`, `assumptionsSurfaced`, `weakestAxis` di `STR.id`; hanya metrik yang mengandung kata *"terlemah"* yang terbaca |
| 10 | Badge `kritis` di 02 muncul sebelum SPOF (03) diperkenalkan → kritis relatif ke apa | ya | R3 | **terkonfirmasi** — `crit-tag` di `:619`, blok 02 mendahului 03 |
| 11 | Analisis **berlawanan dengan input**: laporan menulis *"tidak ada … pendapatan terkunci"* padahal model bisnisnya prabayar Rp 175.000/minggu; dan **bantalan 30 menit** (target 11.30 vs jaminan 12.00) tidak disinggung sama sekali di 9 bagian yang membahas jaminan | ya | R6 | **terkonfirmasi sebagai celah prompt** — tidak ada directive kesetiaan input di `prompts.ts` (lihat §4 R6) |
| 12 | Angka mengaku tak punya data lalu tetap keluar angka pasti: *"tanpa angka kapasitas per kurir, kapasitas maksimum hanya ~225–375 porsi/hari"* → 15–25 porsi/kurir adalah asumsi engine yang disajikan sebagai angka user | ya | R6 | **terkonfirmasi sebagai celah prompt** — `SHARPNESS_DIRECTIVE` melarang angka baru **hanya di kalimat velocity/likelihood** (`prompts.ts:64–68`), tidak di asumsi |
| 13 | ~45 kemunculan istilah asing di halaman ber-setelan "Bahasa: Indonesia" | ya | R1 (a) + R6 (b) | **terkonfirmasi, dua pemilik** — lihat §1 |
| 14 | Caption di **bawah** kotak ide, dan berisi `Input`/`validasi`/`pipeline`; grafik menjelaskan cara dirinya digambar ("warna sinyal") tapi tidak menjelaskan kenapa Operasional 10; label nempel ke teks (`…armada sekaligus.kritis`); ringkasan dobel (header terpotong + kalimat pertama 01 identik) | sebagian | R4 + R5 + R3 | **satu di antaranya jatuh** — "label nempel" **bukan defect render**: `.crit-tag` `margin-left:6px` (`globals.css:1336`) dan `.cstep-tag` `margin-left:8px` (`:1600`), keduanya `inline-block`. Di browser terpisah; yang nempel adalah hasil blok-copy. Kritik sendiri menduga ini dan minta dicek — dugaannya benar |

---

## 3. Yang **jangan** disentuh (dari kritik yang sama)

Ini bukan formalitas — daftar ini membatasi ruang perbaikan, jadi ia bagian dari
rencana. Semua sudah terpasang dan **tidak ada** item R1–R7 yang boleh
memundurkannya:

- Ringkasan di 01 + 6 angka kunci (*"gw bisa berhenti di sini dan udah dapet inti"*).
- Duplikasi asumsi hilang; nomor tidak bolong lagi.
- Nama domain sudah diterjemahkan (Teknis / Bisnis / Keamanan / Hukum / Operasional).
- Vonis arketipe sudah diterjemahkan (Tidak / Ya — rusak / Mungkin).
- `Cepat`, bukan `Fast` (satu-satunya enum yang sudah benar — R1 menyamakan yang lain ke pola ini).
- Garis netral 50 pada grafik skor, dan subjudul per sumbu.
- Info server/host sudah hilang dari badan laporan.
- Label `Kolaps` di langkah terakhir.
- **Angka yang bisa dihitung ulang sendiri** (23% titik impas refund, 3–4 hari profit) — ini yang membuat pembaca akhirnya percaya laporannya menghitung. R6 harus menaikkan disiplin angka **tanpa** membuat engine berhenti mengeluarkan angka yang memang berasal dari input.
- Insight *"jaminan justru menyeleksi pelanggan yang paling cepat kabur"* — disebut sebagai nilai jual produk. R6(b) menyentuh **cara mengatakannya** (sekarang tertimbun "seleksi terbalik", "mengkurasi basis pelanggan"), bukan temuannya.
- Blok **SINYAL** per langkah cascade (*">20% porsi masih 'dalam perjalanan' jam 11.30"* → bisa langsung jadi alarm di grup WA kurir) — disebut satu-satunya bagian yang bisa dipakai besok pagi.
- Kepadatan lokal (demo Bundaran HI, ganjil-genap, antre lift pra-istirahat) — bukti ini bukan template.

---

## 4. Tujuh akar — rencana per akar

Format tiap akar: **gejala yang ditutup · akar sebenarnya · di mana · bentuk
perbaikan · pengukuran offline dulu · biaya gate · argumen terkuat melawan.**

---

### R1 — Satu lapisan kosakata tampilan (`display vocabulary`)

**Menutup:** #1, #4, #13(a), sebagian #9. **Ini akar dengan rasio gejala:biaya
terbaik di seluruh dokumen.**

**Akar.** Yang tampil di layar ditulis oleh **tiga pihak** dan **tidak ada satu
pun yang bertanggung jawab atas hasil akhirnya**:

1. **schema** (`schema.ts`) — enum band, **sengaja Inggris di kedua locale**;
2. **kamus i18n + `STR`** — copy yang kita tulis;
3. **model** — prosa.

Karena tidak ada satu tempat yang memutuskan "kata apa yang boleh dilihat
pembaca `id`", nilai enum lolos apa adanya. `velocityLabel()`
(`analysis-report.tsx:206`) adalah bukti pola yang benar sudah ditemukan — tapi
ia ditulis untuk **satu** enum saja, sebagai fungsi lokal di dalam komponen,
jadi tidak ada yang menariknya menjadi aturan.

**Kenapa ini tidak boleh diperbaiki di schema.** `languageDirective()`
(`prompts.ts:8–28`) memerintahkan model menjaga enum tetap Inggris di kedua
locale, dan **seluruh harness evaluasi bergantung pada itu** — locale-flip
membandingkan tiga enum Inggris antar-locale (Q16), stability dan specificity
membandingkan lintas run. Menerjemahkan enum di schema akan membuat setiap angka
yang sudah tercatat tidak sebanding, dan itu harga yang jauh lebih besar dari
gejalanya. **Jadi perbaikan wajib hidup di lapisan render, dan hanya di sana.**

**Di mana.** Modul baru `src/lib/display-vocabulary.ts`, dipanggil oleh **dua**
renderer: `analysis-report.tsx` **dan** `report-markdown.ts`.

**Bentuk perbaikan.**
- Satu modul murni memegang seluruh pemetaan `nilai mesin → kata pembaca` per
  locale: `confidence`, `likelihood`, `stress verdict`, `velocity` (pindahkan
  `velocityLabel` ke sini), `category`, `archetype`, `input_adequacy.band`,
  `spof_agreement`.
- Pola yang ditiru: **`user-warnings.ts`** — modul filter murni yang menjamin
  string teknis tidak pernah sampai ke pembaca. Header filenya sudah menyatakan
  prinsipnya (*"End users must not see raw technical strings"*); R1 hanya
  memperluas prinsip yang sama dari *warning* ke *seluruh nilai tampilan*.
- Untuk arketipe: **jangan** ubah `archetypes[].name`. Field itu masuk ke Pass 1
  lewat `formatArchetypeKnowledgeBlock()`, jadi mengubahnya = mengubah prompt =
  Gate 2. Tambah field baru (`label_id`, dan opsional `question_id`) dan render
  membaca field baru. Nama teknis tetap ada, ditaruh kecil **di bawah** judul
  Indonesia — persis usul kritik #4 (*"Kalau nama teknisnya penting buat lo,
  taruh kecil di bawah judul Indonesia. Bukan sebaliknya."*).
- Aturan tunggal yang membuat ini tidak bocor lagi: **tidak ada komponen yang
  boleh mencetak nilai dari `analysis` apa adanya**; semua lewat modul ini.

**Kenapa harus modul lib, bukan tambalan di komponen.** `report-markdown.ts`
punya **kebocoran yang sama persis**: `meta.category` mentah (`:52`),
`spof.confidence` mentah (`:109`), `likelihood.band` (`:203`),
`failure_velocity.band` (`:215`), dan `ARCHETYPE_NAME` yang dibangun dari
`a.name` Inggris (`:5`, `:287–289`). Kalau R1 dikerjakan di dalam komponen,
ekspor markdown akan membocorkan ulang semuanya dan gejalanya kembali di jalur
kedua. **Ini alasan struktural terkuat dalam dokumen ini untuk memilih lapisan,
bukan tambalan.**

**Pengukuran offline dulu (I1, $0).** Lihat §5.

**Biaya.** Gate 0 saja. `build` **wajib** (diff menyentuh `src/**` → pengecualian
Gate-0 2026-08-02 tidak berlaku). Tidak ada provider call.

**Argumen terkuat melawan.** Sentralisasi kosakata memindahkan risiko, tidak
menghapusnya: sekarang satu file salah tulis bisa merusak **seluruh** laporan di
kedua renderer sekaligus, dan tabel pemetaan statis akan **membisu** kalau
schema menambah anggota enum baru (mis. `Very Low` yang belum pernah muncul di
UI). Mitigasi: tipe pemetaan sebagai `Record<Band, string>` penuh agar
penambahan enum menjadi **error compile**, bukan sel kosong di layar.

---

### R2 — Satu nama kanonik untuk konsep inti

**Menutup:** #2, #3.

**Akar.** Konsep terpenting produk tidak punya pemilik nama. Terhitung di satu
layar: *jalur dominan* (header), *SPOF / Single Point of Failure* (kartu 01,
judul 03, badge), *engsel* (prosa model), *hinge* (`Kenapa hinge ini menang`,
`Cek hinge`, `Apakah ini hinge-nya?`, `Hinge sebenarnya ada di tempat lain`).
**Satu temuan, empat nama, dua bahasa** — dan pembaca tidak bisa tahu apakah
itu satu barang atau empat.

**Di mana.** `dictionaries.ts` (`spof`, `spofWhyHinge`, blok `feedback`,
`candidates`, `criticalAssumptions`, `linkedToSpof`), `STR` di
`analysis-report.tsx` (`dominantPathway`, `marginTitle`, `marginAside`),
`report-markdown.ts`, dan — untuk kata "engsel" di prosa — `prompts.ts` (R6b).

**Bentuk perbaikan.**
- Pilih **satu** istilah pembaca `id` dan pakai di semua permukaan. Kandidat
  dari kritik: **"titik paling rapuh"** atau **"penopang beban"**.
- Tukar judul dengan subjudul, sesuai usul #2: yang sekarang subjudul
  (*"kelemahan penopang beban"*) naik jadi judul; istilah teknis turun jadi
  keterangan kecil sekali di awal, dengan satu kali penjelasan.
- `Single Point of Failure` tetap boleh muncul **satu kali** sebagai glosarium,
  bukan tiga kali sebagai label.

**Biaya.** Gate 0 ($0) untuk copy. Kata "engsel" di prosa ikut R6b.

**Argumen terkuat melawan.** *SPOF* di kamus `id` **bukan kelalaian** — itu
keputusan yang pernah diambil (identik di `en:232` dan `id:473`), dan istilah itu
mungkin dikenal oleh sebagian target user (founder, PM, indie hacker) yang justru
memakainya sebagai jangkar. Mengganti nama konsep inti juga menyentuh copy
landing dan positioning, jadi ini **keputusan posisi**, bukan perbaikan bug — dan
n=1 pemilik katering bukan sampel yang tepat untuk memutuskannya sendirian.
Jalan tengah yang tetap membunuh gejalanya: **satu nama Indonesia sebagai
primer, istilah Inggris sekali sebagai sekunder** — yang dilarang adalah
*empat* nama, bukan *dua*.

---

### R3 — Primitif blok laporan bersama

**Menutup:** #5 (urutan + vonis asimetris), #7 (penempatan + label opsi), #9
(angka tanpa pembanding), #10 (badge tanpa rujukan).

**Akar.** Tiap blok laporan menentukan sendiri **urutan bacanya**, **cara
membuat angka bermakna**, dan **kapan meminta pendapat**. Tidak ada primitif
bersama, jadi setiap blok baru bisa melanggar pola blok lain tanpa ada yang
menahan. Empat gejala berbeda, satu sebab.

**Di mana.** `analysis-report.tsx` (blok 01, 02, 03b, 08), `globals.css`, `STR`,
`dictionaries.ts`, dan penempatan `<SpofFeedback>` (`:697`).

**Bentuk perbaikan — empat aturan, bukan empat tambalan.**
1. **Vonis selalu di atas alasan.** Blok 08 sekarang label → kutipan → vonis
   (`:855–871`); 03/06/09 sudah vonis dulu. Satu aturan menyeragamkan, dan
   dikali delapan kartu efeknya besar.
2. **Setiap vonis punya pasangan.** `"Ya — rusak"` harus berpasangan dengan
   `"Tidak — aman"`, bukan `"Tidak"` polos (`STR`: `yesBreaks` ada, `"No"`
   tidak). Aturan: label enum biner ditulis berpasangan, tidak sebelah saja.
3. **Angka tanpa pembanding tidak boleh tampil sebagai metrik.** Kritik #9
   menunjukkan tesnya sendiri: `Sumbu ketahanan terlemah · Operasional · 10`
   terbaca **karena ada kata "terlemah"**; `Panjang rantai · 10 langkah` dan
   `Asumsi tersembunyi terangkat · 10` tidak. Primitif metrik wajib punya slot
   pembanding (arah, ambang, atau kata sifat) — kalau slot itu tak bisa diisi,
   angkanya bukan metrik kartu.
4. **Badge relatif wajib menyebut rujukannya.** `kritis` di 02 muncul sebelum
   03 memperkenalkan SPOF. Cukup di subjudul: *"kritis = asumsi yang menopang
   titik rapuh utama (lihat 03)"* — persis usul #10.

**Plus penempatan feedback.** Widget dipindah ke **setelah blok 04** (rantai =
buktinya) atau ke paling bawah. Alasannya bukan estetika: bertanya *"ini benar
titik paling rapuhnya?"* sebelum pembaca melihat argumennya menghasilkan
jawaban asal, dan **S6 secara eksplisit dibangun sebagai satu-satunya jalan ke
bukti K1** (`docs/04-refine-backlog.md` S6, P7). Suara yang dikumpulkan sebelum
bukti dibaca **menurunkan mutu satu-satunya instrumen K1 yang kita punya** —
jadi ini perbaikan pengukuran, bukan perbaikan tata letak.

**Biaya.** Gate 0 ($0), `build` wajib. Tidak ada perubahan payload S6, jadi
tidak ada arti data lama yang bergeser.

**Argumen terkuat melawan.** Ini item dengan **kandungan selera tertinggi**, dan
penulis kritik sendiri menempatkan urutan bagian dan nada di kelompok "campur
selera gw; layak diuji ke 3–5 pemilik usaha asli sebelum lo rombak". Merombak
urutan laporan dari satu pembaca berisiko menukar satu pola kebiasaan dengan pola
kebiasaan lain. **Mitigasi yang disarankan: pecah R3.** Aturan 1–4 di atas
mekanis dan berlaku umum (vonis di atas, label berpasangan, metrik punya
pembanding, badge punya rujukan) → kerjakan. Sedangkan **menyembunyikan kartu
yang tidak relevan secara default** (#5, *Model / quality ceiling* untuk penjual
nasi kotak) dan **urutan bagian** → tahan sampai ada 3–5 pemilik asli. Menutup
kartu default adalah keputusan yang bisa menyembunyikan informasi benar, dan
"tidak relevan" di sini dinilai oleh satu orang.

---

### R4 — Mekanisme internal jangan bocor sebagai kalimat untuk pembaca

**Menutup:** #6 (catatan privasi), #14(a) caption `Input/validasi/pipeline`,
#14(b) grafik menjelaskan cara dirinya digambar, dan cluster
`Analisis mendalam: Nonaktif` · `3 pass` · `moonshotai/Kimi-K3`.

**Akar.** Beberapa kalimat ditulis **dari sudut pandang mekanisme**, bukan dari
sudut pandang pembaca. Semuanya benar secara teknis dan semuanya salah dibaca:

- `dictionaries.ts:581` — *"Anonim: teks idemu tidak pernah dikirim — hanya
  sidik jari satu arah dari teks itu, verdict, bahasa, dan mode."* Pembaca baru
  saja mengirim idenya dan melihatnya di blok atas, jadi kalimat ini **bertabrakan
  dengan yang dia lihat sendiri**. Yang dimaksud adalah cakupan sempit ("khusus
  tombol penilaian ini"), tapi yang terbaca adalah klaim umum yang tidak masuk
  akal. Efeknya kebalikan dari niatnya: menenangkan → menimbulkan curiga.
  Catat juga batas yang sudah tercatat di S6: hash adalah **fingerprint, bukan
  anonimisasi** terhadap pihak yang sudah memegang kandidat string — jadi copy
  penggantinya **tidak boleh** naik klaim, harus turun jadi kalimat cakupan yang
  tepat.
- `analysisBaseHint` (`dictionaries.ts:551`) — *"Input kamu setelah validasi —
  teks yang dipakai pipeline sebagai sumber analisis"*, dan letaknya **di bawah**
  kotak yang sudah dibaca. Tiga istilah mesin dalam satu baris, sebagai keterangan
  untuk hal yang paling tidak perlu diterangkan.
- `axesNote` (`STR.id`) — kalimat pertama bagus (garis 50 = ambang netral),
  kalimat kedua (*"Sumbu di bawahnya digambar dengan warna sinyal"*) menjelaskan
  **cara grafik digambar**, bukan artinya. Yang dibutuhkan justru tidak ada:
  kenapa Operasional 10 sementara Teknis 35.
- Cluster header (`:527`, `:530`, `:537–539`): `Nonaktif` + `3 pass` +
  `pass1_model`. Tiga fakta provenance internal berdampingan **terbaca sebagai
  setelan yang mungkin salah dipilih pembaca** — dan reaksi yang tercatat adalah
  yang paling merusak di seluruh kritik: *"jangan-jangan vonisnya jelek karena gw
  pakai mode murah?"* Itu meracuni kepercayaan pada isi laporan, bukan cuma
  bikin bingung.

**Bentuk perbaikan.** Satu aturan: **fakta provenance dan mekanisme tidak
tampil sebagai kalimat pembaca**. Provenance tetap ada (dibutuhkan agar dua
laporan bisa dibandingkan — itu alasan blok itu dibuat) tapi dipindah ke satu
tempat yang jelas berlabel "tentang run ini", terpisah dari badan laporan, dan
**tidak** berdampingan dengan indikator yang bisa dibaca sebagai kualitas. Mode
Standard/Deep, kalau ditampilkan, harus dinyatakan **tanpa** implikasi
dangkal/mahal.

**Biaya.** Gate 0 ($0), `build` wajib.

**Argumen terkuat melawan.** Menyembunyikan `pass1_model` dan mode menghapus
satu-satunya cara pembaca (dan kita) mengetahui laporan ini dihasilkan oleh apa
— dan seluruh disiplin pengukuran proyek ini bersandar pada *"angka tanpa model
id tidak sebanding dengan run berikutnya"* (§1 Q16). Kritik juga sudah memuji
hilangnya info host dari badan laporan, jadi arah "sembunyikan" gampang
kebablasan. Yang benar: **pindahkan dan beri label, jangan hapus** — masalahnya
kedekatan dan ketiadaan label, bukan keberadaan datanya.

---

### R5 — Teks penopang beban tidak boleh dipotong lossy

**Menutup:** #1 (dua baris terpenting terpotong: *"…keterlambatan berk…"*),
#14(d) ringkasan dobel.

**Akar.** Temuan utama laporan dipotong di tengah kata oleh `truncate()`
(`analysis-report.tsx:180–183`) di **dua** tempat: chip header
`truncate(spof.component, 48)` (`:543`) dan fakta ringkasan 01
`truncate(spof.component, 60)` (`:576`). Batas 48/60 karakter diberlakukan pada
kalimat yang **paling perlu dibaca**, dan `condenseHeadline()` (`:153–167`)
memang sudah lebih pintar (potong di batas klausa) tapi tidak dipakai untuk
`spof.component`. Ditambah: kalimat pertama blok 01 identik dengan header, jadi
hal pertama yang dibaca dibaca dua kali — sekali dalam bentuk rusak.

**Bentuk perbaikan.** Satu aturan: **`spof.component` tidak pernah dipotong di
tengah kata di permukaan mana pun.** Pilihan (owner): (a) chip header memakai
`condenseHeadline`-style pemotongan di batas klausa, (b) chip dihilangkan
sepenuhnya karena 01 sudah memuatnya utuh — sekaligus membunuh #14(d) ringkasan
dobel, (c) beri panjang maksimum pada label di **hulu** lewat kontrak schema.

**Catatan: (c) adalah perubahan engine, bukan render.** Membatasi panjang
`spof.component` di schema/prompt akan memaksa model meringkas hinge, dan itu
menyentuh justru variabel yang seluruh harness stability/specificity ukur.
**Rekomendasi: (b) lalu (a); jangan (c).** Alasan: (b) $0, menutup dua gejala
sekaligus, dan tidak menyentuh apa pun yang diukur.

**Biaya.** Gate 0 ($0), `build` wajib.

**Argumen terkuat melawan.** Chip header ada untuk memberi jawaban dalam 3 detik
sebelum scroll, dan menghapusnya menghapus manfaat itu — sementara kritik justru
memuji "dalam 15 detik udah tau". Menampilkan `spof.component` penuh di chip juga
bisa merusak tata letak untuk hinge yang panjang. Karena itu (a) dipertahankan
sebagai cadangan: potong **di batas klausa**, jangan di tengah kata.

---

### R6 — Kontrak kesetiaan input + kontrak bahasa manusia di prompt

**Menutup:** #11, #12, #13(b). **Ini satu-satunya akar yang menyentuh engine, dan
satu-satunya yang berbayar.**

**Akar.** `prompts.ts` punya `SHARPNESS_DIRECTIVE` (spesifisitas hinge),
`REASONING_REFINE_DIRECTIVE` (seleksi & traceability), `SUITE_REFINE_DIRECTIVE`
(aturan E1–E18), dan `languageDirective()`. **Yang tidak ada dua:**

1. **Kontrak kesetiaan input.** Tidak ada aturan yang melarang analisis
   **berlawanan dengan fakta yang dinyatakan user**, dan tidak ada yang mewajibkan
   **tuas yang user sebut eksplisit** disinggung minimal sekali. Akibatnya
   terekam dua kali dalam satu laporan: (a) *"tidak ada … pendapatan terkunci"*
   melawan model prabayar Rp 175.000/minggu yang ada di input; (b) **bantalan 30
   menit** (target 11.30 vs jaminan 12.00) — oleh penulisnya disebut *"keputusan
   paling sadar yang gw ambil soal jaminan ini"* dan *"satu tombol yang bisa gw
   puter besok pagi"* — **nol kali disinggung** padahal sembilan bagian membahas
   jaminan itu. E9/E10 sudah melarang *invent-then-attack* (mengarang stack yang
   tidak ada lalu menyerangnya); yang belum ada adalah arah sebaliknya:
   **mengabaikan atau menyangkal apa yang memang ada.**
2. **Kontrak bahasa manusia.** `languageDirective()` memerintahkan prosa
   Indonesia tapi tidak mendefinisikan **Indonesia yang bisa dibaca pemilik
   warung**. Tidak ada glosarium, jadi `churn`, `bottleneck`, `kohort`,
   `counterfactual check`, `leverage`, `kejadian ekor` (terjemahan huruf-per-huruf
   *tail event* → nonsense), `paparan material` (`material` dibaca *bahan*),
   `sensitif-waktu`, `Dashboard`, `ETA` lolos. Dan #12: larangan angka baru
   **hanya** dipasang di kalimat velocity/likelihood (`:64–68`), sehingga asumsi
   bebas mengeluarkan `~225–375 porsi/hari` dari angka `15–25 porsi/kurir` yang
   **engine sendiri** asumsikan tapi disajikan sebagai angka user.

**Bentuk perbaikan (tiga aturan, satu directive baru).**
- (a) **Jangan bertentangan dengan input.** Kalau sebuah klaim menyangkal
  keberadaan sesuatu (*"tidak ada X"*), X harus benar-benar tidak ada di teks ide.
- (b) **Angka yang bukan dari input wajib dilabeli asumsi engine.** Format yang
  diminta kritik sendiri: *"kalau satu kurir bisa 15–25 porsi (asumsi kami),
  kapasitas maks ~225–375/hari"*. Ini memperluas larangan `:64–68` dari dua
  kalimat ke seluruh laporan.
- (c) **Tuas yang dinyatakan eksplisit wajib disinggung minimal sekali** — kalau
  hinge-nya adalah jaminan refund dan user menyebut bantalan 30 menit, bantalan
  itu harus muncul (dinilai cukup, kurang, atau tidak menentukan).
- Plus **glosarium bahasa manusia** untuk locale `id`: daftar padat `istilah →
  padanan`, plus aturan "kalau istilah teknis dipakai, jelaskan sekali di
  tempatnya". **Enum tetap Inggris** — glosarium menyentuh prosa saja, tidak
  menyentuh `languageDirective()`'s aturan enum.

**Pengukuran offline dulu (I2, $0).** Wajib, lihat §5. Per §1.1, edit prompt
tanpa lengan kontrol sesama-sesi tidak bisa dibedakan dari noise.

**Biaya.** Gate 0 → Gate 1 (baseline + **lengan kontrol di sesi yang sama**,
~$1.80) → Gate 2 (`eval:stability` ×1, ~$3.60) ≈ **~$5.40 bersih**; kalau
trigger Gate-2 menyala, Gate 3 menambah ~$3.60. **Aturan piggyback §1.1 berlaku:**
20 analisis Gate 2 wajib sekalian diskor untuk K2 (`eval:collision-check` +
`eval:specificity-check`, keduanya $0) sebelum raw dump-nya kedaluwarsa — satu
bayar, dua jawaban.

**Argumen terkuat melawan — ada tiga, dan semuanya serius.**
1. **Pengenceran prompt.** `prompts.ts` sudah memuat 18+ aturan. P7 sudah
   mencatat bahwa aturan prompt **bukan moat** (*"18 rules are reproducible in an
   afternoon"*). Menambah tiga aturan lagi + glosarium bisa **melemahkan aturan
   spesifisitas yang justru menghasilkan nilai produk** — dan bukti terbaik
   produk ini (angka bisa dihitung ulang, insight seleksi terbalik, detail
   Jakarta) datang dari aturan itu. Kalau harus memilih, spesifisitas menang.
2. **Aturan (c) bisa berubah jadi pengisi tempat.** "Sebut setiap tuas yang
   dinyatakan" mudah dipenuhi secara formalitas — satu kalimat basa-basi per
   tuas — yang justru melanggar *"Prefer an empty domain over generic filler"*
   yang sudah ada di `REASONING_REFINE_DIRECTIVE` (:120). Mitigasi: rumuskan (c)
   sebagai kewajiban **menilai**, bukan menyebut.
3. **Glosarium membuat instrumen kita lebih buta.** Stem tema di
   `theme-keywords.json` berbahasa Inggris. Prosa `id` yang **makin** Indonesia
   akan makin sulit diskor — Q20 sudah menghasilkan satu `unmatched` pada pasangan
   lintas-bahasa karena sisi Indonesia tidak terskor. Jadi R6b membaikkan produk
   sambil **menurunkan resolusi pengukuran** untuk locale `id`. Ini harga nyata
   dan harus dicatat sebelum, bukan sesudah.

---

### R7 — Sikap produk soal langkah selanjutnya (keputusan owner, bukan patch)

**Menutup:** #8, dan bagian #5 soal tiga kartu berisi "data kurang".

**Akar.** Pembaca diberi vonis rontok (semua skor di bawah 50, Kemungkinan
Tinggi, Kecepatan Cepat, rantai 10 langkah berujung Kolaps) dan **satu-satunya
interaksi yang tersedia adalah menilai mutu temuan kami**. Reaksi yang tercatat:
*"kerasa kayak alatnya lebih [peduli pada dirinya] daripada sama gw"*. Dan tiga
dari delapan kartu 08 menjawab "kami tidak tahu" tanpa memberi tahu **data apa
yang harus ditambahkan** agar terjawab.

**Ini bukan bug.** Produk memang menyatakan diri bukan business coaching dan
bukan pemberi solusi. Jadi ada dua jalan, dan **keduanya sah**:

- **(A) Ambil sikap eksplisit.** Tambah satu baris permanen: *"Laporan ini
  sengaja tidak memberi solusi. Tugasnya menunjukkan titik rapuh; keputusannya
  milik kamu."* Ini usul kritik sendiri, biayanya satu kalimat, dan menghapus
  rasa digantung tanpa mengubah posisi produk.
- **(B) Buka satu pintu sempit yang masih bukan coaching.** Bukan rekomendasi,
  tapi **apa yang bisa diuji**: untuk kartu "Mungkin", nyatakan data apa yang
  akan menjawabnya; untuk asumsi, beri urutan mana yang diuji lebih dulu.
  Perhatikan: kritik mencatat tag `kritis` ada di 3 asumsi **tetapi ketiganya
  soal hal yang sama (jaminan)** — jadi prioritas yang ada sekarang tidak
  memisahkan apa pun.

**Rekomendasi: (A) sekarang, (B) hanya setelah diuji ke 3–5 pemilik asli.**
(A) $0 dan tidak bisa salah arah; (B) menggeser posisi produk berdasarkan n=1.

**Argumen terkuat melawan rekomendasi ini.** P7 sudah memutuskan bahwa
**satu-satunya moat yang mungkin adalah bukti bahwa laporan mengubah keputusan**.
Laporan yang secara eksplisit menolak memberi apa pun yang bisa dilakukan
membuat *bukti perubahan keputusan* lebih sulit terjadi — jadi (A), yang aman
untuk posisi, bisa jadi mahal untuk moat. Ini ketegangan nyata antara §1/P7 dan
non-goals di `01-product.md`, dan sebaiknya dicatat sebagai ketegangan, bukan
diselesaikan diam-diam oleh salah satu sisi.

---

## 5. Dua instrumen offline yang harus ada **sebelum** perbaikan

Alasannya bukan formalitas: sekarang **"~45 istilah asing"** dan **"angka
karangan"** adalah hitungan manual satu orang atas satu laporan. Tanpa angka yang
bisa diulang, kita tidak bisa membuktikan perbaikan berhasil, dan tidak bisa tahu
kalau ia mundur lagi enam run kemudian. Keduanya **$0, tanpa provider call**,
membaca run yang sudah ada di disk — pola yang sama dengan `specificity-check.ts`
dan `input-integrity.ts`.

### I1 — `eval/jargon-screen.ts` (untuk R1, R2, R4, R6b)

Menghitung kemunculan istilah asing **dan menuduh pemiliknya**:
- **sisi authored** — pindai `dictionaries.ts`, `STR`, `archetypes.ts`,
  `categories.ts` untuk daftar istilah; ini yang bisa diperbaiki $0.
- **sisi model** — pindai prosa analisis `id` yang tersimpan di disk untuk
  daftar yang sama; ini yang butuh Gate 0→2.
- Keluaran: hitungan per istilah + atribusi pemilik + baris/berkas. Menjadikan
  "~45" angka yang bisa diulang, dan menjadi **basis perbandingan sebelum/sesudah**.

**Batas jujur yang harus tertulis di dalam tool:** daftar kata tidak bisa
menemukan istilah yang tidak ada di daftarnya, dan tidak bisa menilai apakah
terjemahannya bagus — ia **menghitung**, tidak **menghakimi**. Nol temuan bukan
bukti laporan terbaca.

### I2 — `eval/input-fidelity.ts` (untuk R6)

Dua diff himpunan yang murni mekanis, per run tersimpan:
- **(a) angka di output yang tidak ada di input** → kandidat presisi karangan
  (#12). `~225–375` akan tertangkap di sini.
- **(b) angka di input yang tidak pernah muncul di output** → kandidat tuas
  terabaikan (#11). **`Rp 175.000`, `11.30`, dan `12.00` akan tertangkap di
  sini** — artinya defect #11 yang paling merusak kepercayaan **bisa dideteksi
  secara mekanis, tanpa model, tanpa biaya.**

**Batas jujur:** I2 tidak bisa mendeteksi **pertentangan makna**. Frasa
*"tidak ada pendapatan terkunci"* tidak memuat angka, jadi (a) dan (b) hanya
menangkapnya lewat jalur tidak langsung (Rp 175.000 tak disebut). Kontradiksi
sebenarnya butuh penilaian semantik (judge/embedding) = perubahan berbayar
terpisah. Jadi I2 kuat untuk #12, **sebagian** untuk #11, dan itu harus
dinyatakan sebelum angkanya dikutip.

---

## 6. Urutan kerja, biaya, dan gate

| Fase | Isi | Biaya | Gate |
|---|---|---|---|
| **F0** | I1 + I2 (dua instrumen), lalu jalankan atas run yang sudah ada → **angka basis** | **$0** | Gate 0 (diff `eval/**` → `build` boleh dicatat "not run") |
| **F1** | **R1** (lapisan kosakata, dua renderer) + **R2** (satu nama kanonik) | **$0** | Gate 0, `build` **wajib** (`src/**`) |
| **F2** | **R5** (potong lossy + ringkasan dobel) + **R4** (mekanisme internal) | **$0** | Gate 0, `build` wajib |
| **F3** | **R3** aturan mekanis 1–4 + pindah widget S6 ke setelah blok 04 | **$0** | Gate 0, `build` wajib |
| **F4** | **R7(A)** satu baris sikap | **$0** | Gate 0 |
| **F5** | **R6** — satu-satunya edit `prompts.ts` | **~$5.40** (Gate 1 ~$1.80 + Gate 2 ~$3.60); +~$3.60 kalau Gate 3 menyala | Gate 0→1→2, piggyback K2 wajib |
| **Tunda** | R3 item selera (sembunyikan kartu tak relevan, urutan bagian), R7(B) | — | butuh 3–5 pemilik asli |

**Kenapa urutannya begini.** F1–F4 tidak menyentuh apa pun yang diukur harness
(bukan prompt, bukan schema, bukan payload S6), jadi bisa dikerjakan tanpa
mengubah arti satu pun angka yang sudah tercatat. F5 dikerjakan **terakhir dan
sendirian** supaya kalau ada pergeseran hinge, penyebabnya hanya punya satu
kandidat. Menggabung F5 dengan yang lain akan membuat lengan kontrol Gate 1
tidak bisa menjawab apa pun.

**Yang menutup paling banyak per rupiah:** F1. Sendirian ia menutup #1, #4,
#13(a) dan separuh #9 — termasuk **satu-satunya titik nyerah yang tersisa**
(blok 08) — dengan $0 dan tanpa menyentuh engine.

---

## 7. Tiga klaim kritik yang berubah setelah dicek ke source

Dicatat karena kalau ketiganya dikerjakan apa adanya, kita akan memperbaiki
sesuatu yang tidak rusak — dan pola "jangan percaya satu perbandingan tanpa baca
sumbernya" sudah dua kali menyelamatkan proyek ini (Q18 false clean, Q20 artefak
matcher).

1. **#14 "label nempel ke teks" — bukan defect render.** `.crit-tag`
   `margin-left:6px` (`globals.css:1336`) dan `.cstep-tag` `margin-left:8px`
   (`:1600`), keduanya `inline-block` dengan border. Di browser terpisah jelas.
   Yang nempel adalah hasil **blok-copy**: badge adalah elemen terpisah tanpa
   text node spasi, jadi seleksi teks menggabungkannya. Kritik menduga ini sendiri
   dan minta dicek di browser — **dugaannya benar**. Tidak perlu perbaikan;
   perlu satu pandangan browser untuk menutupnya.
2. **#7 "kalau gw pilih Bukan yang ini, gw ga bisa kasih tau di mana" — fiturnya
   ada.** `altLabel` (*"Menurut kamu hinge-nya apa? (opsional)"*) muncul **setelah**
   `wrong_hinge` dipilih, sesuai desain S6 (*"that is the only verdict where
   'then what?' is a real question"*). Jadi ini **discoverability**, bukan fitur
   hilang — dan perbaikannya jauh lebih murah dari yang kritik sangka.
3. **Teks kritik sendiri tiba dalam keadaan rusak.** Di dalamnya ada
   `"denganmasok tunggal"`, `"standarn gratis"`, `"belumjelas"`, `"belanjingguan"`,
   `"bikg di tengah kata"`, `"nila"`, dan potongan blok yang terulang separuh.
   Artinya **sebagian string laporan yang dikutip di kritik bisa jadi artefak
   paste, bukan keluaran render.** Ini justru kejadian K8 lagi, dan kebetulan
   menjadi datapoint untuk S8 (`glued_known_words`): `belumjelas` = `belum` +
   `jelas` seharusnya terdeteksi. **Layak dicek sebagai umpan nyata ke detektor
   S8** — gratis, dan menjawab pertanyaan yang S8 tinggalkan terbuka.

---

## 8. Bukan tujuan (eksplisit, supaya tidak diam-diam masuk)

- **Menerjemahkan enum di `schema.ts`.** Enum Inggris di kedua locale adalah
  desain, dan seluruh harness (locale-flip, stability, specificity) bergantung
  padanya. R1 hidup di render.
- **Menambah stem tema Indonesia ke `theme-keywords.json`.** Mengubah matcher
  mengubah arti setiap angka yang sudah tercatat (pelajaran Q20: wajib re-score
  147 sisi dulu). Bukan bagian dari rencana ini.
- **Mengubah `archetypes[].name`.** Field itu masuk ke prompt Pass 1; label
  Indonesia ditambahkan sebagai **field baru**, bukan mengganti.
- **Memberi rekomendasi/solusi** (mesin saran, "ganti jaminan jadi 50%").
  Bertabrakan dengan non-goals; kalau mau, itu keputusan posisi (R7), bukan
  perbaikan.
- **Menyentuh payload atau hash S6.** Memindahkan widget tidak boleh mengubah
  bentuk event — kalau berubah, tiga event yang ada jadi tidak sebanding.
- **BYOK sebagai fitur.** Tetap development-only.

---

## 9. Argumen terkuat melawan seluruh rencana ini

**13 dari 14 kritik adalah lapisan tampilan, dan P7 sudah memutuskan format
bukan moat.** Rencana ini menghabiskan lima fase untuk memoles permukaan yang
proyek ini sendiri sudah nyatakan tidak defensible, sementara **K1 — apakah
hinge-nya benar — masih terbuka dengan 3 event, ketiganya internal.** Dibaca
paling keras: kita mempercantik laporan yang belum terbukti benar.

**Jawaban yang jujur, bukan bantahan penuh.** (a) Keterbacaan adalah
**prasyarat** bukti perubahan keputusan, bukan penggantinya — pembaca yang nyerah
di blok 08 tidak akan pernah menghasilkan datapoint K1, dan R3 secara khusus
memindahkan pertanyaan S6 ke tempat yang membuat jawabannya berarti. (b) Item
yang **bukan** tampilan justru yang paling merusak: kritik menyatakan sendiri
bahwa laporan salah membaca hal yang ia tulis jelas-jelas **menurunkan
kepercayaannya pada 10 temuan lain** — itu R6, dan itu memang engine. (c) Biaya
rencana ini hampir seluruhnya $0; hanya satu fase yang berbayar.

**Dan satu peringatan yang berlaku untuk keseluruhan:** penulis kritik menyatakan
dirinya simulasi, lebih toleran dari orang asli, dan daftarnya batas bawah. Jadi
daftar ini **jangan** dianggap lengkap — tapi juga jangan dianggap mewakili
selera pasar. Yang objektif dikerjakan sekarang; yang selera diuji ke 3–5
pemilik usaha asli lebih dulu, persis seperti yang penulisnya minta.

---

## 10. Keputusan owner yang dibutuhkan sebelum eksekusi

1. **R2** — satu nama kanonik: *"titik paling rapuh"*, *"penopang beban"*, atau
   tetap SPOF dengan satu padanan Indonesia sebagai primer?
2. **R5** — chip header: hapus (menutup #14(d) sekaligus) atau potong di batas
   klausa?
3. **R7** — (A) satu baris sikap "sengaja tidak memberi solusi", (B) buka pintu
   "apa yang bisa diuji", atau keduanya ditunda sampai ada 3–5 pemilik asli?
4. **R3** — pecah seperti disarankan (aturan mekanis jalan, item selera ditahan),
   atau tahan seluruh R3?
5. **F5/R6** — jalan sekarang dengan ~$5.40 + piggyback K2, atau tunda sampai I2
   memberi angka basisnya?
6. **F0** — I1 dan I2 dibangun dulu (rekomendasi saya: ya, keduanya $0 dan I2
   ternyata bisa menangkap #11 dan #12 secara mekanis), atau langsung F1?

---

## 11. Catatan eksekusi — 2026-12-31

Isi §1–§10 dibiarkan seperti saat ditulis; nomor baris di sana merujuk kode lama.

| Keputusan §10 | Yang dipakai |
|---|---|
| R2 nama | "Titik paling rapuh"; `Single Point of Failure` muncul sekali sebagai istilah teknis |
| R5 chip | dihapus. Judul laporan kini `spof.component` utuh, karena menghapus chip saja tidak menghilangkan ringkasan dobel |
| R7 | (A) satu baris sikap di akhir laporan dan ekspor |
| R3 | aturan mekanis 1–4 + pindah widget; item selera tetap ditahan |
| F0 | I1 dan I2 dibangun dulu |
| F5/R6 | sebagian: kesetiaan input (#11, #12) lewat E25 di `04-refine-backlog.md`. Glosarium bahasa (#13b) belum |

**Angka I1 (string milik kita, layar / ekspor):** 47 / 71 sebelum, 12 / 12 sesudah.
Sisanya disengaja: istilah teknis kecil di bawah judul Indonesia.

**Batas yang masih terbuka.**
- Laporan DapurBekal tidak ada di repo, jadi I2 belum punya angka basis untuk
  kasus itu. Tiga ekspor dogfood yang memuat idenya memberi 0 kandidat angka karangan.
- "Kenapa Operasional 10" tidak bisa dijawab di layar: schema tidak punya alasan
  per sumbu. Menambahnya = perubahan engine.
- Landing page masih memakai kata "hinge"; itu keputusan posisi (§4 R2).
- Prompt Pass 1/1.5/2 tidak berubah (hash sebelum dan sesudah sama).
