# le-chess: Model Data dan Skema Database (Versi 1)

Tanggal: 2026-11-19
Status: Draf untuk ditinjau
Dokumen induk: `2026-11-19-architecture-design.md` (bagian 6 dan 7)

## 1. Prinsip

- **Database hanya menyimpan data milik pengguna.** Data referensi (ECO) dan data turunan yang murah dihitung ulang tidak disimpan.
- **Kepemilikan dijaga oleh database**, bukan hanya oleh kode aplikasi: RLS di semua tabel, dan foreign key gabungan `(id, user_id)` agar baris anak tidak bisa menempel ke baris induk milik orang lain.
- **Idempotent:** mengimpor game yang sama dua kali tidak membuat duplikat.
- **Tabel sesedikit mungkin.** Empat tabel untuk versi 1.
- **Dihapus bersama akun:** semua data pengguna ikut terhapus lewat `on delete cascade` dari `auth.users`.

## 2. Relasi

```
auth.users (dikelola Supabase)
   │ 1:1
   ├── profiles
   │ 1:N
   ├── games ───────────────┐ 1:0..1
   │                        └── game_analysis
   │ 1:N
   └── repertoire_lines  (membawa status latihan Leitner)
```

## 3. Skema

### 3.1 `profiles`

Satu baris per pengguna. Dibuat otomatis saat akun baru terbentuk.

```sql
create table public.profiles (
  id                 uuid primary key references auth.users (id) on delete cascade,
  chesscom_username  text check (chesscom_username ~ '^[A-Za-z0-9_-]{3,25}$'),
  created_at         timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
```

`chesscom_username` boleh kosong. Fungsinya hanya mengisi otomatis kolom username di form impor. Tidak ada verifikasi kepemilikan akun chess.com karena API-nya publik dan hanya membaca game.

### 3.2 `games`

```sql
create table public.games (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  source        text not null check (source in ('chesscom', 'pgn')),
  external_id   text not null check (char_length(external_id) between 1 and 200),
  pgn           text not null check (char_length(pgn) <= 50000),
  white         text not null check (char_length(white) <= 50),
  black         text not null check (char_length(black) <= 50),
  white_rating  smallint,
  black_rating  smallint,
  user_color    text check (user_color in ('white', 'black')),
  result        text not null check (result in ('1-0', '0-1', '1/2-1/2', '*')),
  time_class    text check (time_class in ('bullet', 'blitz', 'rapid', 'daily')),
  played_at     timestamptz,
  opening_eco   text check (opening_eco ~ '^[A-E][0-9]{2}$'),
  opening_name  text check (char_length(opening_name) <= 150),
  ply_count     smallint,
  created_at    timestamptz not null default now(),
  unique (user_id, source, external_id),
  unique (id, user_id)
);

create index games_user_played_idx on public.games (user_id, played_at desc);
create index games_user_eco_idx    on public.games (user_id, opening_eco);
```

Catatan kolom:
- `external_id`: untuk `chesscom`, ID game dari URL chess.com. Untuk `pgn` yang ditempel manual, hash SHA-256 dari PGN yang dinormalisasi, dihitung di klien. Kunci unik `(user_id, source, external_id)` membuat impor ulang aman: `insert ... on conflict do nothing`.
- `user_color` kosong untuk PGN tempelan yang pemainnya tidak diketahui. Dihitung saat impor dengan mencocokkan `profiles.chesscom_username` atau username yang dimasukkan.
- `opening_eco` dan `opening_name` diisi oleh `eco.identify` (fitur `openings`) saat impor, disimpan agar daftar dan statistik tidak perlu mengurai PGN ulang.
- `unique (id, user_id)` ada khusus untuk menjadi target foreign key gabungan dari `game_analysis`.

### 3.3 `game_analysis`

Satu hasil analisis per game. Analisis ulang pada depth lain menimpa baris yang sama (`upsert`).

```sql
create table public.game_analysis (
  game_id         uuid primary key,
  user_id         uuid not null default auth.uid(),
  engine          text not null check (char_length(engine) <= 50),
  depth           smallint not null check (depth between 1 and 40),
  moves           jsonb not null check (
                    jsonb_typeof(moves) = 'array'
                    and jsonb_array_length(moves) <= 600
                    and pg_column_size(moves) <= 200000),
  accuracy_white  numeric(4,1) check (accuracy_white between 0 and 100),
  accuracy_black  numeric(4,1) check (accuracy_black between 0 and 100),
  analyzed_at     timestamptz not null default now(),
  foreign key (game_id, user_id)
    references public.games (id, user_id) on delete cascade
);
```

Foreign key gabungan memastikan `game_analysis.user_id` selalu sama dengan pemilik game. Pengguna tidak bisa menempelkan analisis ke game orang lain walaupun ia menebak `game_id`.

`engine` berisi versi engine (misalnya `stockfish-lite-17`). Dengan itu hasil lama yang dianalisis dengan engine atau depth berbeda dapat dikenali.

### 3.4 `repertoire_lines`

Satu jalur bukaan yang dihafal, sekaligus membawa status latihan (sistem kotak Leitner). Jalur dan statusnya relasi satu-satu, jadi digabung dalam satu tabel agar tidak perlu join atau trigger.

```sql
create table public.repertoire_lines (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references auth.users (id) on delete cascade,
  color             text not null check (color in ('white', 'black')),
  name              text not null check (char_length(name) between 1 and 100),
  moves             text[] not null check (
                      cardinality(moves) between 1 and 60
                      and array_to_string(moves, ',') ~
                          '^[a-h][1-8][a-h][1-8][qrbn]?(,[a-h][1-8][a-h][1-8][qrbn]?)*$'),
  box               smallint not null default 1 check (box between 1 and 5),
  due_at            timestamptz not null default now(),
  last_result       boolean,
  last_reviewed_at  timestamptz,
  created_at        timestamptz not null default now()
);

create index repertoire_user_due_idx on public.repertoire_lines (user_id, due_at);
```

- `moves` disimpan sebagai **UCI** (`e2e4`), bukan SAN: UCI tidak ambigu dan tidak bergantung pada konteks. Tampilannya diubah ke SAN oleh `chess.js` di UI. Jalur selalu mulai dari posisi awal standar.
- `box` dan `due_at` diubah oleh `features/repertoire/lib/leitner.ts`. Benar: naik satu kotak, `due_at` maju sesuai interval kotak. Salah: kembali ke kotak 1. Interval tetap per kotak (1, 3, 7, 16, 35 hari) berada di kode, bukan di database, supaya bisa disetel tanpa migrasi.
- Progres dilacak per jalur utuh. Latihan per posisi (setiap langkah punya jadwal sendiri) ditunda. Bila nanti diperlukan, status dipisah ke tabel baru tanpa mengubah `games`.

## 4. Bentuk `game_analysis.moves`

Array berurutan per ply (setengah langkah). Evaluasi selalu dari sudut pandang **putih** dan dicatat **setelah** langkah dimainkan.

```jsonc
[
  { "ply": 1, "san": "e4",  "uci": "e2e4", "eval": { "cp": 32 },   "best": "e2e4", "label": "book" },
  { "ply": 2, "san": "e5",  "uci": "e7e5", "eval": { "cp": 28 },   "best": "e7e5", "label": "book" },
  { "ply": 9, "san": "Qxf7+", "uci": "d1f7", "eval": { "mate": 3 }, "best": "d1f7", "label": "great" }
]
```

- `eval` berisi tepat satu dari `cp` (centipawn) atau `mate` (jumlah langkah menuju mat, negatif bila hitam yang mat).
- `best` adalah langkah terbaik engine dari posisi sebelum langkah itu, dalam UCI. Dipakai UI untuk "langkah terbaik adalah ...".
- `label` adalah salah satu: `brilliant`, `great`, `best`, `excellent`, `good`, `book`, `inaccuracy`, `mistake`, `miss`, `blunder`.

Tipe dan validasi (Zod) didefinisikan satu kali di `shared/types/` dan dipakai saat menulis dan saat membaca:

```ts
export type MoveLabel =
  | 'brilliant' | 'great' | 'best' | 'excellent' | 'good'
  | 'book' | 'inaccuracy' | 'mistake' | 'miss' | 'blunder'

export type MoveEval = { cp: number } | { mate: number }

export type AnalyzedMove = {
  ply: number
  san: string
  uci: string
  eval: MoveEval
  best: string
  label: MoveLabel
}
```

Batasan di database hanya menjaga bentuk kasar (array, ukuran). Isi JSON tidak divalidasi di SQL. Konsumennya selalu memvalidasi dengan Zod saat membaca, sehingga data rusak ditolak dengan pesan jelas dan tidak membuat UI error. Karena analisis hanya terlihat oleh pemiliknya, JSON yang dimanipulasi hanya merugikan pengguna itu sendiri.

## 5. Keamanan: RLS dan hak akses

Tidak ada akses untuk peran `anon` pada tabel pengguna. Semua akses lewat peran `authenticated` dan dibatasi RLS.

```sql
alter table public.profiles          enable row level security;
alter table public.games             enable row level security;
alter table public.game_analysis     enable row level security;
alter table public.repertoire_lines  enable row level security;

revoke all on public.profiles, public.games, public.game_analysis, public.repertoire_lines from anon;
grant select, update                 on public.profiles          to authenticated;
grant select, insert, update, delete on public.games             to authenticated;
grant select, insert, update, delete on public.game_analysis     to authenticated;
grant select, insert, update, delete on public.repertoire_lines  to authenticated;

-- profiles: baca dan ubah milik sendiri. Insert hanya lewat trigger, delete lewat cascade.
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- games
create policy games_select on public.games for select to authenticated
  using (user_id = (select auth.uid()));
create policy games_update on public.games for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy games_delete on public.games for delete to authenticated
  using (user_id = (select auth.uid()));
create policy games_insert on public.games for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select count(*) from public.games g where g.user_id = (select auth.uid())) < 5000);

-- game_analysis (kepemilikan game dijamin foreign key gabungan)
create policy analysis_all on public.game_analysis for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- repertoire_lines
create policy lines_select on public.repertoire_lines for select to authenticated
  using (user_id = (select auth.uid()));
create policy lines_update on public.repertoire_lines for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy lines_delete on public.repertoire_lines for delete to authenticated
  using (user_id = (select auth.uid()));
create policy lines_insert on public.repertoire_lines for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select count(*) from public.repertoire_lines l where l.user_id = (select auth.uid())) < 500);
```

Catatan:
- `(select auth.uid())` dibungkus subquery supaya dievaluasi sekali per query, bukan per baris.
- `user_id` punya `default auth.uid()` sehingga klien tidak perlu mengirimnya, dan `with check` menolak nilai yang bukan miliknya.
- Kunci service-role melewati RLS, jadi hanya dipakai di server functions dan tidak pernah di browser.
- Pemeriksaan batas jumlah dilakukan di kebijakan insert. Balapan dua insert bersamaan bisa melewati batas sedikit. Itu diterima karena batasnya ditujukan untuk mencegah penyalahgunaan, bukan penagihan.

## 6. Batas penggunaan per pengguna

| Sumber daya | Batas | Ditegakkan oleh |
|---|---|---|
| Jumlah game | 5000 | kebijakan RLS insert |
| Jalur repertoar | 500 | kebijakan RLS insert |
| Ukuran satu PGN | 50.000 karakter | `check` kolom |
| Ukuran satu analisis | 200 KB, 600 ply | `check` kolom |
| Langkah per jalur | 60 | `check` kolom |
| Game per sekali impor | 200 | validasi Zod di server function |

Perkiraan ruang: satu game berikut analisisnya sekitar 10-20 KB. 5000 game sekitar 50-100 MB per pengguna pada batas maksimum, jadi paket gratis 500 MB cukup untuk beberapa pengguna aktif dan masih ada ruang sebelum perlu mengetatkan batas.

## 7. Yang sengaja tidak disimpan di database

- **Data ECO:** JSON statis di `public/`, di-cache oleh service worker.
- **Statistik opening explorer:** diambil lewat server function dan di-cache dengan header HTTP (`Cache-Control`) di edge. Tidak ada tabel cache.
- **Hasil engine mentah** (multi-PV, jalur varian): hanya ringkasan per langkah yang disimpan. Analisis posisi interaktif dihitung ulang di perangkat saat dibutuhkan.
- **Statistik bukaan pengguna** (menang/kalah per bukaan): dihitung dengan query dari `games`, tanpa tabel agregat atau view.

Contoh query statistik per bukaan:

```sql
select opening_eco, opening_name,
       count(*) as games,
       count(*) filter (where (user_color = 'white' and result = '1-0')
                           or (user_color = 'black' and result = '0-1')) as wins,
       count(*) filter (where result = '1/2-1/2') as draws
from public.games
where user_color is not null
group by opening_eco, opening_name
order by games desc;
```

RLS otomatis membatasi query ini ke game milik pengguna yang sedang login.

## 8. Siklus data

**Impor.** Server function mengembalikan daftar game yang sudah divalidasi. Klien menghitung `opening_eco`, `opening_name`, `ply_count`, dan `user_color`, lalu menyimpan lewat `insert ... on conflict (user_id, source, external_id) do nothing`. Impor ulang hanya menambah game baru.

**Analisis.** Klien menjalankan engine di perangkat, lalu `upsert` ke `game_analysis` hanya setelah analisis selesai penuh. Analisis yang terhenti di tengah tidak menulis apa pun.

**Latihan repertoar.** Jalur yang jatuh tempo diambil dengan `where due_at <= now() order by due_at`. Setelah menjawab, `box`, `due_at`, `last_result`, dan `last_reviewed_at` diperbarui lewat satu `update`.

**Hapus game.** Menghapus `games` ikut menghapus `game_analysis` (cascade).

**Hapus akun.** Server function memverifikasi sesi, lalu memanggil `auth.admin.deleteUser(user.id)` dengan kunci service-role. Seluruh data pengguna terhapus lewat cascade. Operasi ini membutuhkan konfirmasi eksplisit dari pengguna di UI.

## 9. Migrasi, tipe, dan pengujian

- **Migrasi SQL** di `supabase/migrations/`, berurutan dan tidak diedit setelah diterapkan:
  1. `..._init_tables.sql` (empat tabel dan indeks)
  2. `..._profile_trigger.sql` (fungsi dan trigger profil)
  3. `..._rls.sql` (RLS, hak akses, kebijakan)
- **Tipe TypeScript** dihasilkan dari skema (`supabase gen types typescript`) dan dikomit. Tipe domain `AnalyzedMove` tetap ditulis tangan di `shared/types/`.
- **Pengujian skema dan RLS** (`supabase test db`, pgTAP), dengan dua pengguna A dan B:
  - A tidak bisa `select`, `update`, atau `delete` baris milik B di semua tabel.
  - A tidak bisa `insert` dengan `user_id` milik B.
  - A tidak bisa menyisipkan `game_analysis` untuk `game_id` milik B (ditolak foreign key gabungan).
  - Peran `anon` tidak bisa membaca tabel apa pun.
  - Insert ke-5001 pada `games` dan ke-501 pada `repertoire_lines` ditolak.
  - Impor game yang sama dua kali tidak membuat duplikat.
  - Menghapus pengguna menghapus seluruh baris miliknya.
  - Nilai di luar `check` (hasil tidak valid, UCI rusak, ECO salah format) ditolak.

## 10. Risiko dan hal yang harus diverifikasi

1. **Perilaku `on delete cascade` dari `auth.users` dan trigger profil** pada versi Supabase yang dipakai, termasuk bahwa trigger pada skema `auth` diizinkan di proyek yang dibuat.
2. **Foreign key gabungan dengan `default auth.uid()`:** memastikan urutan insert game lalu analisis tidak menimbulkan masalah, dan pesan error yang muncul ramah dibaca di UI.
3. **Biaya kebijakan `count(*)`** pada insert massal (impor 200 game). Bila terasa lambat, pindahkan pemeriksaan batas ke satu server function atau trigger `before insert` yang dihitung sekali per batch.
4. **Ukuran nyata `moves`** dengan game panjang. Bila melebihi perkiraan, kunci JSON dipendekkan atau `moves` dikompres.
5. **Akurasi `user_color`** untuk PGN tempelan dan username yang pernah berganti nama di chess.com.
6. **Kuota paket gratis Supabase** (ukuran database, jumlah pengguna aktif bulanan) pada saat implementasi, karena syarat paket bisa berubah.
