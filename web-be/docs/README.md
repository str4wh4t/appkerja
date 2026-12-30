# Dokumentasi

Panduan database (konfigurasi, migrations, seeders), Docker, dan entrypoint — digabung dalam satu berkas.

Keputusan yang mengubah perilaku backend dicatat di dokumen yang sesuai pada saat yang sama, tanpa menunggu diingatkan. Perilaku yang dipakai ulang masuk ke berkas topiknya (tenancy, auth, force delete, pagination, dan bagian di berkas ini). Jangan menulis rahasia, status tugas sementara, atau dugaan.

Validasi input dan aturan bisnis ditegakkan di backend untuk setiap jalur API, termasuk create, update, upload, dan alur alternatif. Frontend mengulangi aturan yang sama untuk umpan balik, bukan sebagai batas kepercayaan. Selaraskan normalisasi, nilai kosong, batas panjang, format, dan pesan yang relevan; uji input tidak valid langsung pada backend. Batas kolom database bukan pengganti validasi aplikasi. Temuan yang masih terbuka dicatat di [VALIDATION-AUDIT.md](./VALIDATION-AUDIT.md).

## Daftar isi

- [Konfigurasi database](#konfigurasi-database)
- [Migrations](#migrations)
- [Seeders](#seeders)
- [Docker — setup](#docker--setup)
- [Docker — entrypoint (migration & seeder)](#docker--entrypoint-migration--seeder)
- [Entity Relation Patterns](#entity-relation-patterns)
- [Soft Delete Read Policy](#soft-delete-read-policy)
- [Validasi tanggal & waktu (date-fns)](#validasi-tanggal--waktu-date-fns)
- [Application file logs](#application-file-logs)
- [Kompleksitas query GraphQL](#kompleksitas-query-graphql)
- [Rate limit auth](#rate-limit-auth)
- [Surat internal dan notifikasi](#surat-internal-dan-notifikasi)
- [Blog domain](#blog-domain)
- [Transactional email](EMAIL.md)
- [Job queue monitor](#job-queue-monitor)
- [Log viewer](#log-viewer)
- [Izin role per tenant](#izin-role-per-tenant)
- [User diri sendiri dan role admin](#user-diri-sendiri-dan-role-admin)
- [Pemindahan tenant user](#pemindahan-tenant-user)
- [Dokumentasi lainnya](#dokumentasi-lainnya)

---

## Konfigurasi database

### Setup

1. **Copy file environment:**
   ```bash
   cp .env.example .env
   ```

2. **Edit file `.env` dan sesuaikan dengan konfigurasi database Anda:**
   ```env
   DB_HOST=localhost
   DB_PORT=5432
   DB_USERNAME=appkerja_user
   DB_PASSWORD=your_password
   DB_NAME=appkerja
   ```

3. **Install dependencies (jika belum):**
   ```bash
   npm install
   ```

### Struktur konfigurasi

- `src/config/database.config.ts` — konfigurasi database (`@nestjs/config`)
- `src/config/configuration.ts` — konfigurasi aplikasi umum
- `.env.example` — template environment variables

### Praktik yang diterapkan

1. **Environment variables** untuk semua pengaturan database
2. **Type safety** dengan TypeScript
3. **Connection pooling** untuk performa
4. **Auto load entities** — entity dimuat otomatis
5. **Migration support** — perubahan schema lewat migration
6. **Development vs production** — `synchronize` dan `logging` disesuaikan lingkungan (jangan `synchronize: true` di production)

### Penggunaan di module

`ConfigModule` global; gunakan `ConfigService` di service:

```typescript
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class YourService {
  constructor(private configService: ConfigService) {
    const dbHost = this.configService.get<string>('database.host');
    const dbName = this.configService.get<string>('database.database');
  }
}
```

### TypeORM repository

```typescript
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { YourEntity } from './entities/your.entity';

@Injectable()
export class YourService {
  constructor(
    @InjectRepository(YourEntity)
    private readonly yourRepository: Repository<YourEntity>,
  ) {}
}
```

Jangan lupa `TypeOrmModule.forFeature([YourEntity])` di module.

### Checklist production

- [ ] `NODE_ENV=production`
- [ ] `synchronize: false` (wajib untuk production)
- [ ] Perubahan schema lewat migrations
- [ ] Connection pool sesuai beban
- [ ] Monitoring koneksi database
- [ ] Backup database rutin

---

## Migrations

Konfigurasi TypeORM ada di `database/data-source.ts`. Migrations berada di `database/migrations/`.

### Perintah

| Command | Deskripsi |
|---------|-----------|
| `npm run migration:generate` | Generate migration dari perubahan entity |
| `npm run migration:create` | Buat file migration kosong |
| `npm run migration:run` | Jalankan pending migrations |
| `npm run migration:revert` | Revert migration terakhir |
| `npm run migration:show` | Status migrations |
| `npm run migration:fresh` | Drop semua tabel lalu jalankan ulang migrations |

### Generate (dari entity)

```bash
npm run migration:generate database/migrations/MigrationName
```

Pastikan `synchronize: false` di production bila memakai migrations.

### Create (manual)

```bash
npm run migration:create database/migrations/MigrationName
```

### Run / revert / show / fresh

```bash
npm run migration:run
npm run migration:revert
npm run migration:show
# HATI-HATI: fresh menghapus semua data
npm run migration:fresh
```

### Struktur file

Format: `[timestamp]-[MigrationName].ts` — contoh: `1738569600000-CreateUsersTable.ts`.

### Best practices

1. Review migration sebelum production
2. Uji di development/staging dulu
3. Backup database sebelum migration production
4. Jangan mengubah migration yang sudah di-deploy
5. Pertimbangkan transaction untuk migration kompleks
6. Satu migration per perubahan schema yang logis

### Kebijakan untuk project ini

- Selama project masih dalam tahap awal dan belum menjadi basis rilis production, perubahan pada schema awal dirapikan di file migration yang sudah ada. Perubahan data development diterapkan langsung; jangan menambah migration koreksi hanya untuk menyelaraskan database development.
- Sebelum migration dipakai di production, migration koreksi yang hanya menambah kolom atau melengkapi tabel baru digabung ke migration pembuat tabel terkait. Saat menghapus migration yang sudah pernah dijalankan di database development, pertahankan schema dan data yang dihasilkannya, sesuaikan riwayat tabel `migrations` dalam transaksi, lalu verifikasi `migration:show` dan bandingkan schema database development dengan hasil migration bersih. Jangan menerapkan prosedur ini pada database production atau migration yang sudah dirilis.
- Migration baru dibuat saat fitur baru menambah atau mengubah schema. Seeder baru dibuat saat fitur baru membutuhkan data referensi/awal tersendiri; untuk penyesuaian katalog awal, rapikan seeder yang sudah ada.
- Setelah migration dipakai pada rilis production, jangan edit migration tersebut. Perubahan schema berikutnya harus memakai migration baru.

### Contoh singkat

**Create table** — gunakan `MigrationInterface`, `QueryRunner`, `Table` dari TypeORM.

**Add column** — `queryRunner.addColumn` / `dropColumn` di `down`.

### Migration di Docker

```bash
docker exec -it nestapi-app sh
npm run migration:run
```

Atau:

```bash
docker exec -it nestapi-app npm run migration:run
```

### Troubleshooting

- **Gagal jalan**: cek `.env`, database sudah dibuat, log error, syntax file migration
- **Sudah jalan tapi schema tidak sesuai**: cek tabel `migrations`, path di `data-source.ts`
- **Revert berulang**: `npm run migration:revert` dijalankan beberapa kali untuk beberapa step

### Entity vs migration

- **Entity** — model TypeScript di kode
- **Migration** — perubahan schema di database (utamanya untuk production)

Di production **wajib** `synchronize: false` dan mengandalkan migrations.

---

## Seeders

Seeders mengisi data referensi/awal; berbeda dari migrations yang mengubah struktur.

### Best practices

1. **Idempotent** — aman dijalankan berulang
2. **Upsert** — insert jika belum ada, update jika perlu
3. **Terpisah dari migration** — jangan seed data di file migration
4. **Type-safe** — pakai repository TypeORM

### Seeder yang lazim dijelaskan

**User statuses** — `database/seeders/user-statuses.seeder.ts` (active, inactive, suspended).

**Users (super admin)** — `database/seeders/users.seeder.ts`, dikonfigurasi lewat env (`SUPERADMIN_*`). **Production**: set password kuat via `SUPERADMIN_PASSWORD`; ganti password setelah login pertama. Lihat juga `.env.example` dan kebijakan env tim Anda.

### Perintah

```bash
npm run seed -- user-statuses
npm run seed -- users
npm run seed:all
npm run seed -- --help
```

Langsung dengan ts-node (contoh):

```bash
ts-node -r tsconfig-paths/register database/seeders/user-statuses.seeder.ts
```

### Workflow database baru

1. `npm run migration:run`
2. Lalu seed: `npm run seed -- user-statuses` → `users` atau `npm run seed:all`

Urutan: user statuses harus ada sebelum users (foreign key / referensi status).

### Menambah seeder baru

1. Buat `database/seeders/<nama-kebab>.seeder.ts` dengan `export async function seedNamaPascal(): Promise<void>` (konvensi sama seperti `run-seeder.ts`).
2. (Opsional) Export dari `database/seeders/index.ts`.
3. **Tambah nama kebab ke array `SEEDER_ORDER` di `database/seeders/seed-all.ts`** pada urutan dependensi yang benar (daftar ini diverifikasi terhadap file di disk saat `seed:all`).
4. Tidak perlu script npm baru — `npm run seed -- <nama-kebab>`.

### Seeder di Docker

```bash
docker exec -it nestapi-app npm run seed -- user-statuses
```

### Troubleshooting

- **Connection error**: DB jalan, `.env` benar, database sudah dibuat
- **Data tidak berubah**: cek logika upsert dan `save`
- **Entity not found**: import entity, path di `database/data-source.ts`, registrasi modul TypeORM

### Contoh impor dari kode

```typescript
import { seedUserStatuses } from './database/seeders';

await seedUserStatuses();
```

---

## Docker — setup

### Prasyarat

- Docker dan Docker Compose terpasang
- PostgreSQL berjalan (container bersama `postgres-container` di network `app-bridge`)
- Dari container aplikasi, `DB_HOST=postgres-container`. Dari mesin host, `DB_HOST=localhost`
- Object storage berjalan (container bersama `minio-container` di network `app-bridge`, port API `9000`, konsol `9001`)
- Dari container aplikasi, `S3_ENDPOINT=http://minio-container:9000`. Dari proses backend di Mac, `S3_ENDPOINT=http://localhost:9000`
- `S3_PUBLIC_ENDPOINT=http://localhost:9000` karena URL itu dibuka browser
- Bucket AppKerja: `appkerja-documents` (privat) dan `appkerja-public-documents` (publik)

### Environment (contoh)

```env
DB_HOST=postgres-container
DB_PORT=5432
DB_USERNAME=appkerja_user
DB_PASSWORD=your_password
DB_NAME=appkerja

S3_ENDPOINT=http://minio-container:9000
S3_PUBLIC_ENDPOINT=http://localhost:9000
S3_ACCESS_KEY=minioadmin
S3_SECRET_KEY=your_minio_password
S3_BUCKET=appkerja-documents
S3_PUBLIC_BUCKET=appkerja-public-documents
# URL permanen/CDN untuk aset publik; wajib untuk website statis agar URL tidak kedaluwarsa.
S3_PUBLIC_ASSET_BASE_URL=http://localhost:9000/appkerja-public-documents
S3_REGION=us-east-1
# Production website: tambahkan origin situs ke CORS (development mengizinkan semua origin).
# CORS_ORIGIN=http://localhost:8090,https://your-site.example
```

`S3_PUBLIC_ASSET_BASE_URL` harus menunjuk ke root URL bucket `S3_PUBLIC_BUCKET` yang dapat dibaca publik, termasuk nama bucket. Untuk konfigurasi lokal di atas nilainya `http://localhost:9000/appkerja-public-documents`; production memakai root CDN/bucket, misalnya `https://cdn.example.com/appkerja-public-documents`. Backend menambahkan object key ke URL tersebut untuk aset publik (termasuk logo, favicon, dan rendisi blog/page); bucket privat tetap memakai presigned URL. Jika variabel ini kosong, semua URL S3 tetap menggunakan presigned URL sesuai TTL `S3_PRESIGNED_EXPIRES_IN_SECONDS`.

Bucket `appkerja-public-documents` juga perlu kebijakan anonymous download agar URL tersebut dapat dibaca browser. Saat `UPLOAD_DISK=s3` dan `NODE_ENV=development`, proses backend mencoba membuat bucket yang belum ada serta menerapkan kebijakan baca publik hanya pada bucket publik (setara `mc anonymous set download`). Jika MinIO belum siap, startup tetap lanjut dan peringatan dicatat di log. Di production, tetap konfigurasi bucket/CDN secara eksplisit; jangan terapkan kebijakan anonymous ke `appkerja-documents`. Perubahan `S3_PUBLIC_ASSET_BASE_URL` perlu dimuat ulang oleh proses BE.

Compose memakai **profiles** untuk memisahkan dev dan production.

### Production

```bash
docker compose --profile prod up -d
docker compose --profile prod up -d --build
docker compose --profile prod logs -f
docker compose --profile prod stop
docker compose --profile prod down
docker compose --profile prod build
```

### Development

```bash
docker compose --profile dev up -d
docker compose --profile dev up -d --build
docker compose --profile dev logs -f
docker compose --profile dev stop
docker compose --profile dev down
docker compose --profile dev build
```

### Dev + prod sekaligus

```bash
docker compose --profile dev --profile prod up -d
```

### Verifikasi koneksi

```bash
docker ps | grep nestapi
docker compose --profile dev ps
docker compose --profile prod ps
docker compose --profile prod logs | grep -i "database\|postgres\|connection"
docker compose --profile dev logs | grep -i "database\|postgres\|connection"
docker exec -it nestapi-app ping postgres-container
docker exec -it nestapi-app-dev ping postgres-container
```

### Troubleshooting

- **Tidak connect ke PostgreSQL**: pastikan `postgres-container` hidup, keduanya di network yang sama (`docker network inspect app-bridge`), `DB_HOST=postgres-container`, port `5432`, database `appkerja`
- **Tidak connect ke object storage**: pastikan `minio-container` hidup di `app-bridge`. `S3_ENDPOINT` memakai `minio-container` dari container aplikasi, atau `localhost` jika backend dijalankan di Mac. `S3_ACCESS_KEY` dan `S3_SECRET_KEY` sama dengan user root container itu
- **Gambar/logo blog tidak tampil di website**: pastikan `UPLOAD_DISK=s3`, `S3_PUBLIC_ASSET_BASE_URL` menunjuk root bucket publik (termasuk nama bucket), dan object di `S3_PUBLIC_BUCKET` dapat dibaca tanpa presigned URL. Development mengonfigurasi kebijakan baca publik otomatis; production perlu CDN/bucket policy yang setara
- **Port bentrok**: set `PORT` di `.env` atau override environment saat `docker compose up`

### Build & cleanup

Build backend untuk verifikasi harus memakai image Docker service terkait, bukan Bun/Node di host. Dari `web-be`, jalankan `docker compose --profile prod build app`. Build frontend dan aturan monorepo ada di root `README.md`. Service lain mengikuti Dockerfile dan Compose masing-masing; jangan memvalidasi build memakai toolchain host.

```bash
docker compose --profile prod build app
```

Perintah berikutnya mengelola image/container dan volume; gunakan hanya bila memang diperlukan:

```bash
docker compose --profile prod build
docker compose --profile dev build
docker compose --profile dev --profile prod down
docker compose --profile dev --profile prod down --rmi all
# Hati-hati: `-v` menghapus volume
docker compose --profile dev --profile prod down -v
```

### Health check

```bash
docker inspect nestapi-app --format='{{.State.Health.Status}}'
docker inspect nestapi-app-dev --format='{{.State.Health.Status}}'
```

---

## Docker — entrypoint (migration & seeder)

Script `docker-entrypoint.sh`:

1. Menunggu database siap
2. Menjalankan migrations (jika diaktifkan)
3. Menjalankan seeders (jika diaktifkan)
4. Menjalankan aplikasi

### Variabel kontrol

| Variable | Default | Deskripsi |
|----------|---------|-----------|
| `RUN_MIGRATIONS` | `false` (prod), `true` (dev) | Auto migration |
| `RUN_SEEDERS` | `true` | Auto seeder |
| `RUN_BLOG_SEEDERS` | `false` | Seed kategori, tag, dan blog post contoh untuk tenant default |
| `DB_MAX_RETRIES` | `30` | Max retry koneksi DB |
| `DB_RETRY_INTERVAL` | `2` | Jeda antar retry (detik) |

Nilai di `docker-compose.yml` (environment service) mengalahkan default skrip jika sudah di-set — cek `RUN_MIGRATIONS` / `RUN_SEEDERS` pada service `app` dan `app-dev`.

**Deteksi lingkungan**

- **Development** (`NODE_ENV=development`): default migration + seeder aktif
- **Production** (`NODE_ENV=production`): default migration **nonaktif** (aktifkan eksplisit), seeder default aktif

### Contoh

```bash
# Dev — default migration + seeder
docker compose --profile dev up -d app-dev

# Prod — default seeder saja (tanpa migration otomatis)
docker compose --profile prod up -d app

# Prod + migration
docker compose --profile prod up -d app -e RUN_MIGRATIONS=true
```

Atau di `docker-compose.yml`:

```yaml
environment:
  RUN_MIGRATIONS: "true"
  RUN_SEEDERS: "true"
```

Matikan seeder:

```bash
docker compose --profile dev up -d app-dev -e RUN_SEEDERS=false
```

### Alur startup

1. Container start → entrypoint
2. Tunggu DB (retry)
3. Migration (jika enabled)
4. Seeder (jika enabled)
5. Start app

**Perilaku error**

- Gagal koneksi DB → container exit
- Gagal migration → exit (fail fast)
- Gagal seeder → log peringatan, lanjut (non-kritis)

### Troubleshooting entrypoint

- **Timeout DB**: naikkan `DB_MAX_RETRIES` / `DB_RETRY_INTERVAL`
- **Migration gagal**: cek koneksi, file migration, `docker compose logs app`, manual: `docker exec -it nestapi-app npm run migration:run`
- **Seeder gagal**: `docker compose logs app | grep -i seeder`
- **Debug tanpa entrypoint**: `docker run --entrypoint /bin/sh …`

### Praktik singkat

- Dev: biasakan auto migration + seeder
- Prod: migration biasanya eksplisit/review; seeder idempotent lebih aman di startup
- CI/CD: pertimbangkan migration di pipeline terpisah

---

## Entity Relation Patterns

Pola untuk menangani **circular dependencies** antara entities TypeORM + NestJS GraphQL dengan Bun runtime.

### Masalah

Dengan konfigurasi TypeScript:
- `isolatedModules: true`
- `emitDecoratorMetadata: true`

Circular imports antara entity (misal: `Achievement` ↔ `AchievementDocument`) menyebabkan error:
- `ReferenceError: Cannot access 'X' before initialization`
- `TS1272: A type referenced in a decorated signature must be imported with 'import type'`

### Solusi: String-based Relations + Relation Wrapper

**Untuk child entity (yang punya `@ManyToOne`):**

```typescript
import {
  Entity,
  ManyToOne,
  JoinColumn,
  // ... decorators lain
} from 'typeorm';
import type { Relation } from 'typeorm';  // ← WAJIB 'import type'
import { ObjectType, Field } from '@nestjs/graphql';
import { ParentEntity } from '../../parent/entities/parent.entity';  // ← import biasa untuk decorator

@ObjectType()
@Entity('child_table')
export class ChildEntity {
  // ...

  @Field(() => ParentEntity, { nullable: true })
  @ManyToOne('ParentEntity', 'childrenPropertyName', { onDelete: 'CASCADE' })  // ← STRING reference
  @JoinColumn({ name: 'parentId' })
  parent?: Relation<any>;  // ← Relation<any> untuk property type
}
```

**Untuk parent entity (yang punya `@OneToMany`):**

```typescript
import {
  Entity,
  OneToMany,
  // ...
} from 'typeorm';
import { ChildEntity } from '../../child/entities/child.entity';

@ObjectType()
@Entity('parent_table')
export class ParentEntity {
  // ...

  @Field(() => [ChildEntity], { nullable: true })
  @OneToMany('ChildEntity', 'parent')  // ← STRING reference
  children?: ChildEntity[];  // ← Array boleh pakai class langsung
}
```

### Penjelasan

| Komponen | Keterangan |
|----------|------------|
| `import type { Relation }` | Import type-only untuk `Relation` wrapper |
| `import { ParentEntity }` | Import biasa — dibutuhkan untuk `@Field(() => ParentEntity)` |
| `@ManyToOne('ParentEntity', ...)` | String-based reference, dievaluasi lazy |
| `parent?: Relation<any>` | Mencegah metadata emission yang menyebabkan circular error |

### Kapan menggunakan pola ini

Gunakan pada **semua entity** yang memiliki relasi `@ManyToOne` ke entity lain, terutama jika:
- Ada circular reference (A → B → A)
- Entity berada di folder berbeda
- Proyek dijalankan dengan Bun

### Contoh entities yang sudah menggunakan pola ini

- `AchievementDocument` → `Achievement`
- `AchievementParticipant` → `Achievement`
- `AchievementSupervisor` → `Achievement`
- `AchievementLink` → `Achievement`
- `ApprovalLog` → `Achievement`
- `ApprovalNotification` → `Achievement`
- `AchievementPointLog` → `Achievement`
- `UserRoleScope` → `UserRole`

### TypeORM tetap type-safe

TypeORM mendapatkan informasi tipe dari:
1. Callback decorator: `@ManyToOne('Achievement', ...)` atau `() => Achievement`
2. GraphQL: `@Field(() => Achievement)`

Property type `Relation<any>` hanya untuk mencegah error compile-time/runtime.

---

## Soft Delete Read Policy

Kebijakan default read di API: hanya menampilkan data aktif (`deletedAt IS NULL`) untuk entity yang memiliki soft delete.

### Aturan

1. Query/list/read default **wajib** memfilter root entity dengan `deletedAt IS NULL`.
2. Jika endpoint membaca child yang berelasi ke parent soft-delete, query child harus memfilter parent aktif juga (join dengan syarat `parent.deletedAt IS NULL`).
3. Data child yang parent-nya soft-delete tidak ditampilkan pada endpoint read default.
4. Jika dibutuhkan data terhapus (audit/trash), sediakan endpoint/flag khusus dan jangan dijadikan default.

### Contoh kasus yang ditangani

- `achievementParticipantsFindAll` dan `achievementParticipantsFindOne` hanya mengembalikan participant yang masih terhubung ke `achievement` aktif.
- Participant dari `achievement` yang sudah soft-delete tidak lagi muncul di read default.

---

## Validasi tanggal & waktu (date-fns)

Untuk aturan bisnis yang melibatkan **tanggal atau datetime** (misalnya tanggal selesai tidak boleh sebelum tanggal mulai, rentang periode, overlap), **gunakan pustaka [date-fns](https://www.npmjs.com/package/date-fns)** sebagai satu cara standar di proyek ini — jangan mengandalkan perbandingan `Date` mentah (`getTime()`, `>` / `<`) saja untuk logika per **hari kalender**, karena rentan timezone dan jam yang tidak disengaja.

- Dependensi: `date-fns` (lihat `package.json`).
- Helper umum untuk urutan *start* / *end*: `src/common/date/date-range.ts` — misalnya `assertEndOnOrAfterStart`, `isCalendarEndBeforeStart` (memakai `startOfDay` + `compareAsc` dari date-fns).
- Contoh pemakaian di service: `PeriodSettingsService`, `AchievementsService` (validasi `startDate` / `endDate`).

---

## Application file logs

NestJS menulis log ke folder **`logs/`** (volume Docker production: `./logs` → `/app/logs`) via Winston + `winston-daily-rotate-file`:

| File | Isi | Retensi default |
|------|-----|-----------------|
| `logs/app-YYYY-MM-DD.log` | Info / warn / error operasional | 30 hari (`LOG_APP_MAX_FILES`) / max 20MB per file |
| `logs/error-YYYY-MM-DD.log` | Hanya error | 30 hari (`LOG_ERROR_MAX_FILES`) / max 20MB per file |

Keduanya bisa dioverride lewat env (format `Nd`, contoh `30d`). Jika tidak di-set, production dan development sama-sama menyimpan 30 hari. Nilai yang tidak valid menggagalkan startup.

Logger Winston dibuat sebelum `ConfigModule`, jadi `createAppWinstonLogger` memuat `.env.local` lalu `.env` ke `process.env` sendiri (variabel yang sudah di-inject container tidak ditimpa), lalu meneruskan `LOG_APP_MAX_FILES` dan `LOG_ERROR_MAX_FILES` ke opsi `maxFiles` transport file.

Stdout tetap ada (untuk `docker compose logs`).

- Logger NestJS (`new Logger('Context')`) dikirim ke console serta kedua file Winston di atas. Pada production level minimum adalah `info`; pada development level minimum adalah `debug`.
- Error GraphQL selalu dicatat dengan context `GraphQL`, termasuk stack trace bila tersedia. Respons GraphQL yang diterima klien tetap disanitasi; stack trace dan detail `HttpException` hanya disertakan saat development.
- Kegagalan login password dicatat `AuthService` sebagai `Password login failed`. Kegagalan mulai Google, callback Google, dan tukar kode Google dicatat sebagai `Google login start failed`, `Google login callback failed`, dan `Google login exchange failed`. Callback REST yang ditangkap controller juga menulis `Google login callback failed`. Refresh token gagal dicatat sebagai `Refresh token failed`.
- Error muncul pada **dua** file: `app-YYYY-MM-DD.log` (semua level operasional) dan `error-YYYY-MM-DD.log` (khusus error).
- File ini adalah **log operasional aplikasi**, bukan audit trail transaksi bisnis.
- Superadmin membaca file itu dari menu **Logs** (`/system/logs`). Query `logsFindFiles` dan `logsFindEntriesPaginated` hanya untuk role sesi `superadmin`.
- Konfigurasi ada di `src/common/logger/app-logger.ts`; dipasang pada bootstrap di `src/main.ts`.

```bash
ls -lah ./logs
tail -f ./logs/app-$(date +%F).log
tail -f ./logs/error-$(date +%F).log
```

Jika container production tidak bisa menulis `./logs` (EACCES), di host: `mkdir -p logs && sudo chown -R 1001:1001 logs` lalu restart container. Image production menjalankan proses sebagai user `nestjs` (uid 1001).

---

## Kompleksitas query GraphQL

Di production, batas kedalaman tetap lewat `depthLimit` pada `validationRules`. Batas kompleksitas tidak lagi memakai `createComplexityRule` di fase validasi, karena rule itu tidak menerima variabel request. Akibatnya operasi dengan variabel wajib (login, mutasi CRUD) ditolak palsu dengan pesan bahwa variabel tidak dikirim.

Kompleksitas dihitung di plugin Apollo `didResolveOperation` (`src/common/graphql/query-complexity.ts`) dengan `getComplexity`, memakai `request.variables` dan `request.operationName`. Query yang melebihi batas (default 500) ditolak. Di development plugin ini tidak dipasang.

Import yang dipakai adalah `graphql-query-complexity/cjs`. Build ESM pustaka itu memuat salinan `graphql` lain, sehingga perhitungan kompleksitas gagal untuk schema Nest. Build CJS memakai instance `graphql` yang sama dengan aplikasi.

---

## Rate limit

Tidak ada rate limit global untuk seluruh aplikasi. `RATE_LIMIT_MAX` dan `RATE_LIMIT_WINDOW_MS` tidak digunakan. Limit diterapkan hanya pada mutation yang tercantum di bawah.

| Env key | Default | Dampak |
|---------|---------|--------|
| `AUTH_LOGIN_RATE_LIMIT_MAX` | 10 | Jumlah `authLogin` per IP dalam satu window. |
| `AUTH_REFRESH_RATE_LIMIT_MAX` | 10 | Jumlah `authRefreshToken` per IP dalam satu window. |
| `AUTH_RATE_LIMIT_WINDOW_MS` | 60000 ms | Window untuk login, refresh token, perubahan password, dan mutation publik yang memvalidasi token. `authChangePassword` memiliki limit tetap 10; `authResetPassword`, `authActivateAccount`, dan `authVerifyEmail` masing-masing limit tetap 5. |
| `EMAIL_PUBLIC_REQUEST_RATE_LIMIT_MAX` | 5 | Jumlah request publik `authRequestPasswordReset` per IP dalam window email. Respons tetap generik. |
| `EMAIL_AUTHENTICATED_REQUEST_RATE_LIMIT_MAX` | 5 | Jumlah request email oleh satu user terautentikasi dalam window email: resend verifikasi, reset password sendiri/oleh admin, dan kirim/resend aktivasi. |
| `EMAIL_RATE_LIMIT_WINDOW_MS` | 60000 ms | Window untuk dua limit email di atas. |
| `EMAIL_TARGET_COOLDOWN_SECONDS` | 60 detik | Cooldown lintas pemanggil untuk kombinasi akun penerima dan jenis email yang sama. Diterapkan atomik melalui Redis sebelum job masuk antrean. Tidak menghitung kuota pemanggil. |
| `AI_CALL_RATE_LIMIT_MAX` | 10 | Jumlah panggilan per user untuk masing-masing mutation `blogPostsGenerateSeo` dan `blogPagesGenerateSeo` dalam window AI. Permission `ai.call` tetap wajib. |
| `AI_CALL_RATE_LIMIT_WINDOW_MS` | 60000 ms | Window untuk mutation AI SEO. |
| `MESSAGES_SEND_RATE_LIMIT_MAX` | 10 | Jumlah mutation `messagesSend` per user dalam window messages. |
| `MESSAGES_SEND_RATE_LIMIT_WINDOW_MS` | 60000 ms | Window untuk `messagesSend`. |

`GraphqlThrottlerGuard` melacak request authenticated dengan user ID dan request publik dengan IP. Karena itu, limit email authenticated berlaku per orang yang menekan tombol, sedangkan cooldown penerima mencegah beberapa orang mengantrekan email berulang untuk akun tujuan yang sama. Tidak ada limiter tambahan pada worker BullMQ; queue tetap menangani proses kirim dan retry kegagalan SMTP. `AUTH_*`, `EMAIL_*`, `AI_CALL_*`, dan `MESSAGES_*` memiliki window terpisah kecuali key window yang disebutkan pada baris masing-masing.

---

## Surat internal dan notifikasi

Surat internal adalah kiriman 1:1 antar akun. Tidak ada katalog izin `messages.*`. Sesi dashboard yang sudah punya role boleh mengirim dan menerima. Sesi tanpa role tidak masuk aplikasi.

Tabelnya dibuat migrasi `database/migrations/1766300000000-CreateMessagesAndNotifications.ts`: `message_threads`, `messages`, `message_attachments`, dan `notifications`. Instalasi baru tetap mulai dari `CreatePublicSchema`, lalu menjalankan migrasi berikutnya. Lampiran baru disimpan pada `message-attachments/{threadId}/{uuid}.{ext}` di bucket privat. Nama asli dan hubungan ke pesan tetap ada di `message_attachments`. Jika draf berpindah thread, file disalin dan diverifikasi, lalu referensi lampiran dan thread pesan disimpan bersama dalam transaksi; file lama dibersihkan setelah commit. Akses tetap mengikuti peserta pesan dan tenant.

Lampiran lama yang memakai folder `messageId` dapat ditinjau dengan `bun database/scripts/migrate-message-attachments.ts`, lalu dipindahkan dengan menambahkan `--apply`. Skrip memverifikasi setiap salinan sebelum mengganti referensi dalam transaksi, dapat dijalankan ulang, dan tidak menghapus sumber yang masih direferensikan lampiran lain. Jika pembersihan file lama gagal, referensi baru tetap berlaku dan kegagalan dicatat pada output.

- Kirim dan balas memakai tenant aktif. Pengirim non-superadmin harus anggota tenant itu dan punya minimal satu role di sana. Superadmin memakai tenant aktif sesi tanpa baris `user_tenants`.
- Penerima harus aktif, bukan diri sendiri, bukan akun superadmin, anggota tenant aktif, dan punya minimal satu role di tenant itu.
- Satu thread untuk satu tenant, satu pasangan user, dan satu subject. Subject dicocokkan setelah trim dan tanpa membedakan huruf besar-kecil. Subject yang berbeda ke orang yang sama membuat thread baru. Subject yang sama memakai thread yang sudah ada. `message_threads` tidak unik pada pasangan user saja; indeks `(tenantId, userLowId, userHighId)` hanya mempercepat pencarian. Folder `all` menampilkan thread yang punya surat terkirim, baik diterima maupun dikirim. Folder `draft` menampilkan draf. Folder `inbox` dan `sent` tetap diterima query. Daftar menampilkan surat akun itu di semua tenant, dengan label tenant. Nama lawan bicara yang sama boleh muncul lebih dari sekali, masing-masing dengan subject-nya. Compose hanya memakai tenant aktif.
- Baca mengikuti identitas pengirim dan penerima. Setelah salah satu keluar dari tenant bersama, keduanya masih bisa membaca surat lama. Balas mensyaratkan tenant aktif sama dengan tenant surat, plus membership dan role di tenant itu. `canReply` memakai pemeriksaan penerima yang sama. Jika lawan bicara akun superadmin, `canReply` false dan balasan ditolak dengan `Recipient not found.`, meskipun superadmin sudah mengirim surat itu. Percakapan tetap bisa dibaca.
- Subject dan isi wajib untuk surat baru maupun penyimpanan draf. Setelah trim, subject maksimal 200 karakter dan isi maksimal 10000 karakter; nilai kosong ditolak. Emoji boleh.
- Balasan mengirim `threadId` dan tidak perlu subject. Server memakai subject thread itu dan mengabaikan subject baru. Subject thread tidak berubah saat balasan. Surat baru atau draf memilih thread dari tenant, pasangan user, dan subject. Subject thread tidak ditimpa oleh surat berikutnya. Satu pengirim hanya boleh punya satu draf pada thread subject itu.
- Lampiran: PDF, JPEG, atau PNG. Ukuran mengikuti `DOCUMENT_UPLOAD_MAX_MB`. Paling banyak 10 file.
- Query `messagesAttachmentLimits` mengembalikan batas jumlah dan ukuran file dalam byte dari konfigurasi backend untuk validasi frontend. Validasi server tetap berlaku pada setiap upload.
- Setelah Send, surat terkunci: tidak diubah dan tidak dihapus. Draf boleh diubah dan dihapus, dan tidak membuat notifikasi.
- Query: `messagesFindAllPaginated`, `messagesFindThread`, `messageRecipientsFindAllPaginated`. Mutation: `messagesSaveDraft`, `messagesSend`, `messagesMarkAsRead`, `messagesDeleteDraft`, `messagesDeleteDraftAttachment`.
- `messagesFindAllPaginated` memakai `limit` 1–250, default 10. Halaman `/messages` meminta 25 thread per muatan dan menambah halaman berikutnya saat daftar digulir. Folder halaman itu `all` atau `draft`. Query juga menerima `inbox` dan `sent`. Search mencocokkan subject, username, nama depan, nama belakang, dan nama lengkap lawan bicara.
- `messageRecipientsFindAllPaginated` memakai `limit` 1–250, default 100. Compose memakai query ini untuk daftar penerima tenant aktif.
- `messagesFindThread` mengembalikan surat thread itu dan tidak menandai surat atau notifikasi sudah dibaca. `messagesMarkAsRead` menandai satu surat masuk milik pemanggil, lalu menandai notifikasi sumber surat itu. Surat yang sudah dibaca tetap dikembalikan. Surat yang bukan milik penerima ditolak dengan `Message not found.`

Notifikasi disimpan di tabel `notifications`, dipakai lonceng header dan siap untuk fitur lain.

- Kirim surat membuat baris `message.received` untuk penerima. Cuplikan subject disimpan di baris itu, jadi daftar lonceng tidak join isi surat.
- Indeks: `(userId, readAt, createdAt)` dan `(sourceType, sourceId)`.
- `notificationsCountUnread` hanya menghitung baris `readAt` kosong milik pemanggil.
- `notificationsFindAllPaginated` mengembalikan notifikasi milik pemanggil, sudah dibaca maupun belum, terbaru dulu. `limit` 1–250, default 10. `unreadOnly: true` hanya mengembalikan baris `readAt` kosong. Lonceng meminta halaman 1, `limit` 20, dan `unreadOnly: true`.
- `notificationsMarkAsRead` dan `notificationsMarkAllAsRead` mengisi `readAt`. Baris yang sudah dibaca tetap ada.
- Hapus draf juga menghapus notifikasi sumber draf itu, bila ada.

---

## Blog domain

Website Astro membaca daftar artikel publik melalui query `blogPostsFindPublicPublishedPaginated` dan detail melalui `blogPostsFindPublicPublishedBySlug(tenantCode, slug)`. Kedua query tidak memerlukan sesi, menerima `tenantCode`, serta hanya mengembalikan blog tenant aktif berstatus published dan bukan soft-deleted; tenant default memakai kode `default` kecuali `DEFAULT_TENANT_CODE` di deployment diubah. Detail memuat konten editor, nama publik penulis, serta metadata publik; email penulis tidak ditampilkan sebagai nama publik. Respons daftar tetap berupa ringkasan. Ukuran halaman daftar dibatasi 1–50. Konfigurasi endpoint GraphQL browser dan kode tenant ada di `web-site/.env` (`PUBLIC_GRAPHQL_ENDPOINT`, `PUBLIC_BLOG_TENANT_CODE`); origin website perlu diizinkan pada `CORS_ORIGIN` backend production. Route arsip dan detail website adalah `/blog/posts/` dan `/blog/posts/<slug>/`; kartu memakai thumbnail 600×315 dengan fallback gambar master. Arsip demo Grimorio `/posts/` tetap tersedia.

Kontrak GraphQL SEO/static site ada di [web-site/README.md — SEO and static build contract](../../web-site/README.md#seo-and-static-build-contract). Kedua query post publik menyediakan metadata SEO, `updatedAt`, alt gambar, informasi publik author, dan URL publik master serta semua rendition (`thumbnailUrl`, `seoImageUrl`, `youtubeUrl`, `squareUrl`, `portraitUrl`, `storyUrl`, `landscape43Url`). Data post tetap dibatasi ke tenant dari `tenantCode` yang diminta, status published, dan record yang tidak dihapus; query branding juga hanya mencari tenant aktif/non-deleted dan mengembalikan allowlist identitas publik. `tenantsFindPublicBranding` menyediakan `socialProfiles` bertipe dengan platform dan URL kanonis. Hasil rendition yang belum ada bernilai `null`. Agregat tag/archive dihitung website saat build, sehingga tidak perlu query BE khusus.

Identitas publik tenant dikelola lewat form Tenants dengan `siteName`, `siteDescription`, upload logo, dan handle terpisah `siteInstagramHandle`, `siteXHandle`, `siteFacebookHandle`, `siteYouTubeHandle`, serta `siteTikTokHandle`. Semua kolom tenant branding dibuat langsung oleh migration `CreatePublicSchema1765000000000`. Seeder `tenants` mengisi identitas publik dan handle tenant default dari `DEFAULT_TENANT_SITE_NAME`, `DEFAULT_TENANT_SITE_DESCRIPTION`, serta environment handle per platform; untuk tenant yang sudah ada, nilai yang sudah terisi dipertahankan. Seeder tidak mengisi `logoUrl` atau `faviconRenditions`; logo tetap diunggah lewat form agar job generate favicon berjalan. Handle menerima nilai dengan atau tanpa `@` dan disimpan sesuai input setelah trim. `tenantsFindPublicBranding(tenantCode)` mengembalikan `socialProfiles` bertipe dengan pasangan platform dan URL kanonis. Upload hanya menerima PNG tepat 512×512; master sementara diproses lewat job `tenant-brand-logo-generate`, lalu file asli sementara dihapus. Logo dan seluruh favicon rendition dapat dihapus lewat mutation `tenantsBrandLogoDelete`, yang membersihkan record dan file aset; upload maupun delete memerlukan permission `tenants.update`. Output PNG memakai palette quantization quality 75 dan effort kompresi maksimal. Nilai quality mengatur fidelitas warna, bukan rasio ukuran file yang dijamin. Logo dan favicon PNG dihasilkan pada ukuran 16, 32, 48, 180, 192, dan 512 px. Tenant code hanya ditetapkan saat dibuat dan tidak dapat diubah. Site name kosong memakai `name` tenant; site description kosong tetap `null` dan tidak membocorkan deskripsi internal. Query publik `tenantsFindPublicBranding` hanya mengambil tenant yang tidak dihapus dan mengembalikan field allowlist tersebut; tidak mengekspos alamat, pengguna, atau data akses tenant.

Data author situs berasal dari nama lengkap user (`firstName` + `lastName`) dan `authorProfileUrl`; user tidak memiliki override nama author terpisah. Handle sosial disimpan di `authorInstagramHandle`, `authorXHandle`, `authorFacebookHandle`, `authorYouTubeHandle`, dan `authorTikTokHandle`. Semua kolom profil author dibuat langsung oleh migration `CreatePublicSchema1765000000000`. User dapat mengubahnya di profil sendiri; admin dengan `users.update` dapat mengubahnya pada form user. Input boleh menyertakan atau menghilangkan awalan `@`; backend menyimpan bentuk yang dimasukkan (setelah trim whitespace) dan membentuk URL kanonis per platform saat menyiapkan data post publik (`authorDisplayName`, `authorInstagramUrl`, `authorXUrl`, `authorFacebookUrl`, `authorYouTubeUrl`, `authorTikTokUrl`). URL sosial author adalah field GraphQL hasil komputasi, bukan kolom tabel. Login Google mengisi nama dan foto profil sesuai claim Google, tetapi tidak mengisi handle sosial.

Blog posts dan pages tersedia di setiap tenant aktif. Data tetap terisolasi berdasarkan tenant aktif, sementara menu dan operasi API mengikuti permission role pada tenant tersebut. Tenant default tidak mendapat perlakuan akses khusus di runtime; permission tetap menjadi gate untuk setiap operasi.

Tabel blog, termasuk hierarki kategori, dibuat oleh `database/migrations/1766400000000-CreateBlogCms.ts`. Post disimpan di `blog_posts`; kategorinya di `blog_categories`, tag di `blog_tags`, relasi tag di `blog_post_tags`, dan gambar turunan di `blog_post_images`. Foreign key memakai `blogPostId`, `blogCategoryId`, dan `blogTagId`. URL gambar master ada di `blog_posts.imageUrl`. Kolom itu nullable, varchar(500), dan hanya menyimpan URL. Nama kolom dan field GraphQL adalah `imageUrl`, bukan `blogImageUrl`. Label UI tetap **Blog image**. Gambar master bukan baris `blog_post_images`. URL ukuran turunan disimpan satu baris per post dan jenis, termasuk `sizeBytes`. Jenis yang dipakai sekarang: `thumbnail`, `seo`, `youtube`, `square`, `portrait`, dan `story`. Status generate ada di `blog_posts`. Slug unik per tenant. Status post: `draft`, `scheduled`, `published`, `archived`. Post memakai soft delete dan restore; kategori dan tag memakai delete permanen.

- Seeder `blog-categories` selalu menyiapkan kategori wajib `Articles` untuk setiap tenant aktif; `RUN_BLOG_SEEDERS` tidak memengaruhinya. Tenant yang dibuat lewat aplikasi juga langsung mendapat kategori itu dalam transaksi yang sama. `RUN_BLOG_SEEDERS=true` hanya mengaktifkan data contoh: kategori `Guides` dan `Engineering`, tag `Tutorial`, `Programming`, `Productivity`, dan `Career`, serta tiga blog post contoh untuk tenant default. Nilai default `false` melewati seluruh data contoh tersebut saat `seed:all` dijalankan otomatis ketika container mulai. Seeder wajib bersifat idempotent dan tidak mengisi gambar. Seeder `blog-posts` memakai superadmin yang dibuat seeder `users`.
- Kategori bawaan `Articles` (`slug: articles`, `isDefault`) ada satu per tenant, menjadi kategori fallback blog, serta tidak dapat diubah atau dihapus melalui aplikasi. Slug `articles` dicadangkan dan tidak dapat digunakan kategori biasa.
- Blog categories dan blog tags memakai hard delete. Keduanya tidak mempunyai kolom `deletedAt`, parameter GraphQL `isDeleted`, halaman Trashed, atau aksi Restore. Blog sendiri tetap memakai soft delete. Database development yang dibuat sebelum aturan ini perlu menjalankan skrip manual `database/scripts/make-blog-categories-tags-hard-delete.sql` sekali; migration awal sudah diselaraskan untuk instalasi baru.
- Aksi **Duplicate** pada daftar blog memerlukan `blog_posts.create` dan memanggil mutation `blogPostsDuplicate`. Backend membuat draft baru dengan slug unik, kategori, tag, konten, excerpt, dan metadata SEO dari sumber; author menjadi pemanggil. Gambar master dan turunan, status Featured, serta tanggal terbit tidak ikut disalin. Blog yang sudah trashed tidak dapat diduplikasi.
- Setiap blog mempunyai kategori. Blog baru tanpa kategori memakai Articles; mengosongkan kategori saat update juga memilih Articles. Menghapus kategori memindahkan blog terkait ke Articles dalam transaksi, dan memindahkan children ke parent kategori yang dihapus atau Articles jika tidak ada parent. Parent tidak boleh diri sendiri atau keturunannya. Menghapus tag menghapus relasi blog-tag, bukan blog.
- Untuk database development yang sudah memakai `BlogCategoryHierarchy1766500000000`, skrip manual `database/scripts/cleanup-blog-category-history.sql` menghapus izin restore yang tidak lagi dipakai dan baris riwayat migration tersebut tanpa mengubah schema. Periksa prasyarat dalam skrip sebelum menjalankannya.

- Query daftar: `blogPostsFindAllPaginated`, `blogCategoriesFindAllPaginated`, `blogTagsFindAllPaginated`. Limit 1–250, default 10.
- `blogPostsFindAccess` dan `blogPagesFindAccess` mengembalikan true bila user memiliki tenant aktif yang valid. Query ini hanya memeriksa konteks tenant; operasi dan menu tetap dikontrol permission katalog.
- Izin katalog: `blog_posts.create/read/update/delete/restore/publish`, plus CRUD untuk `blog_categories` dan `blog_tags`. Mutation `blogPostsPublish` dan `blogPostsUnpublish` hanya memerlukan `blog_posts.publish`; Publish menetapkan `publishedAt` ke waktu sekarang dan Unpublish mengembalikan status ke Draft serta mengosongkan `publishedAt`. Mutation `blogPostsSetFeatured(id, featured)` hanya memerlukan `blog_posts.update`. `blogPostsUpdate` memerlukan `blog_posts.update`; edit konten blog terbit tidak memerlukan `blog_posts.publish` selama status dan waktu terbit tidak berubah. Mengubah status atau waktu terbit tetap memerlukan `blog_posts.publish`. Superadmin lolos lewat bypass.
- `blog_posts.content` bertipe `jsonb` dan menyimpan JSON dokumen TipTap. GraphQL tetap mengirim `content` sebagai `String`. Content wajib berisi teks, maksimal `BLOG_CONTENT_MAX` karakter. Node yang diizinkan: `doc`, `paragraph`, `heading` level 2 atau 3, `bulletList`, `orderedList`, `listItem`, `blockquote`, `horizontalRule`, `hardBreak`, dan `text`. Mark yang diizinkan: `bold`, `italic`, `strike`, dan `link` dengan `https`, `http`, atau `mailto`. HTML ditolak pada create dan update. Content HTML lama masih bisa dibaca di editor dan halaman view; **Save** berikutnya menyimpan JSON.
- Mutation `blogPostsGenerateSeo(title, content)` dan `blogPagesGenerateSeo(title, content)` meminta saran ke OpenRouter dari nilai live form. Mutation mengembalikan `seoTitle` dan `seoDescription` saja, tanpa membaca atau menyimpan record database. Frontend mengisi kedua field sebagai draft dan perubahan baru persisten saat pengguna menekan **Save**. Keduanya hanya memerlukan permission `ai.call`, terpisah dari permission CRUD Blogs atau Pages. Permission ini tetap ditetapkan per tenant melalui role permissions. Backend membaca `OPENROUTER_API_KEY`, `OPENROUTER_API_URL`, dan `OPENROUTER_API_MODEL`; API key tidak dikirim ke frontend. TipTap JSON diekstrak menjadi teks. Backend menolak judul/konten kosong, title di atas 200 karakter, dan teks konten di atas 100000 karakter; output provider wajib JSON dengan SEO title maksimal 200 dan description maksimal 300 karakter. Timeout, provider error, dan output yang tidak valid dikembalikan sebagai error tanpa mengubah nilai form. Seeder `permissions` menambahkan `ai.call`; grant seeder awal disiapkan untuk admin tenant default. Untuk tenant lain, aktifkan `ai.call` pada role yang diinginkan melalui halaman Assign permissions.
- Gambar blog boleh kosong. Jika diisi, file harus JPEG atau JPG, tepat 3840×2160 piksel. PNG ditolak. Ukuran file mengikuti `DOCUMENT_UPLOAD_MAX_MB`.
- Gambar post yang diterima disimpan di bucket publik di bawah `blogs/posts/{blogPostId}/blog-image-{uuid}.jpg`. Gambar hasil generate juga berada di folder post yang sama. URL master ada di `blog_posts.imageUrl`; `imageAlt` adalah deskripsi alt editorial opsional (maksimal 500 karakter), disimpan pada record post dan tidak dibuat otomatis oleh crop job. Jenis turunan: `thumbnail`, `seo`, `youtube`, `square`, `portrait`, `story`, dan `landscape43` (1200×900, rasio 4:3). Ukuran dan URL turunan disimpan di `blog_post_images`; setiap baris unik untuk pasangan `blogPostId`/`kind` dan menyimpan `url`, `width`, `height`, serta `sizeBytes` dalam byte. Jenis turunan baru tidak memerlukan kolom di `blog_posts`. Form post tidak mengunggah gambar SEO.
- GraphQL `Blog` mengembalikan `imageUrl` dari `blog_posts.imageUrl`, serta `thumbnailUrl`, `seoImageUrl`, `youtubeUrl`, `squareUrl`, `portraitUrl`, dan `storyUrl` dari baris `blog_post_images`. Field `images` mengembalikan daftar baris turunan itu.
- Menyimpan gambar blog tidak membuat thumbnail atau ukuran turunan lain. Mengganti gambar blog memperbarui `imageUrl`; menghapusnya mengosongkan `imageUrl`. Keduanya menghapus baris dan file ukuran turunan yang sudah tersimpan serta menghentikan job generate yang masih menunggu.
- `blogPostsImagesGenerate` membutuhkan `blog_posts.update`. Mutation itu menerima daftar id, paling banyak 250, dan memasukkan satu job per blog ke antrean `blog-post-image-generate`. Blog tanpa `imageUrl`, atau yang statusnya `queued` atau `running`, dilewati. Hasilnya `queuedCount` dan `skippedCount`.
- Worker memproses paling banyak 2 job bersamaan. Potongan dari tengah master 3840×2160, lalu dikecilkan: YouTube 1280×720, pratinjau tautan 1200×630 sebagai jenis `seo`, thumbnail 600×315, Instagram kotak 1080×1080, Instagram potret 1080×1350, dan Story, Reels, TikTok 1080×1920. Master tetap di `blog_posts.imageUrl`. Jika gambar blog berganti saat job berjalan, hasil job lama tidak disimpan.
- Status generate tetap di `blog_posts.imageGenerateStatus`: `idle`, `queued`, `running`, `completed`, `failed`. Pesan gagal ada di `imageGenerateError`.
- Mutation gambar SEO `blogPostsSeoImageUpdate` dan `blogPostsSeoImageDelete` tetap ada. Jika `blogPostsSeoImageUpdate` dipakai, file mengikuti aturan master yang sama: JPEG atau JPG tepat 3840×2160.
- Mutation gambar: `blogPostsImageUpdate`, `blogPostsImageDelete`, `blogPostsSeoImageUpdate`, `blogPostsSeoImageDelete`, `blogPostsImagesGenerate`. Form blog memakai `blogPostsCreateWithImage` dan `blogPostsUpdateWithImage` untuk menyimpan field, tag, dan perubahan master dalam transaksi database setelah upload berhasil. Jika transaksi gagal, file baru dibersihkan. Setelah commit, file lama dibersihkan; kegagalan cleanup dicatat di log. Mengubah master mereset status generate dan menghapus referensi gambar turunan dalam transaksi yang sama. Worker memakai kunci baris sebelum menyimpan hasil agar gambar dari master lama tidak terpasang.
- Seeder permissions dan role-permissions menulis katalog ini untuk instalasi baru dan menyiapkan grant blog bagi admin tenant default. Tenant lain dapat diberi izin melalui halaman Assign permissions; menu dan operasi blog akan mengikuti grant pada tenant aktif. Database development yang sudah ada menerima baris katalog dan grant admin lewat SQL, tanpa menjalankan seeder.
- **Rencana fitur blog yang belum diimplementasikan:** dukung komentar pada konten publik (blog/page), termasuk pengiriman dari website dan aturan moderasi serta visibilitas. Detail model data, izin, tenant scope, dan alur komentar akan dibahas sebelum implementasi.

Kebutuhan lanjutan kontrak untuk website publik dicatat di [web-site/README.md — Backend follow-up requirements](../../web-site/README.md#backend-follow-up-requirements). `tenantsFindPublicBranding` memaparkan profil sosial tenant serta `publicContactPhone`, `publicContactEmail`, dan `publicContactAddress` (field admin terpisah dari alamat internal). Contact Us memakai mutation publik `contactSubmissionsCreate` (honeypot, throttle IP, lampiran opsional satu file) dan izin admin `contact_submissions.read|delete|reply`; balasan admin mengantri email ke pengirim lewat `contact-reply-delivery`, tanpa email ke admin saat submit. Query halaman CMS publik `blogPagesFindPublicPublishedNavigation` dan `blogPagesFindPublicPublishedByPath` memakai kolom `showInNavigation` dan `navigationOrder` pada `blog_pages`. Foto author publik pada query post tetap kondisional bila situs memerlukannya.

## Blog pages

Blog pages adalah resource blog terpisah dari blog posts dan tersedia pada setiap tenant aktif yang memiliki permission yang sesuai. Migration `1766400000000-CreateBlogCms.ts` membuat tabel `blog_pages` dan `blog_page_images` bersama tabel blog lainnya. Foreign key gambar memakai `blogPageId`. Setiap page wajib punya tenant, author, title, slug, konten TipTap, dan status. Gambar dan metadata SEO opsional. Statusnya `draft`, `scheduled`, `published`, atau `archived`; soft delete dan restore tersedia.

- Slug unik di dalam parent yang sama pada tenant aktif. Page root punya slug unik di antara page root. `path` dibentuk dari slug ancestor, misalnya `/about/team`; parent harus aktif pada tenant yang sama, tidak boleh page itu sendiri atau keturunannya.
- Page yang punya child aktif tidak bisa dihapus. Pindahkan atau hapus child dahulu. Restore page mensyaratkan parent aktif agar URL bertingkat tidak putus.
- CRUD memakai `blog_pages.create/read/update/delete/restore`, sedangkan publish dan unpublish memakai `blog_pages.publish`. Mengubah status atau tanggal publish melalui update juga memerlukan `blog_pages.publish`. Page draft tidak memerlukan izin publish saat dibuat. Superadmin memakai bypass izin yang sama seperti resource lain.
- GraphQL menggunakan `blogPagesFindAccess`, `blogPagesFindOne`, `blogPagesFindAllPaginated`, `blogPagesCreate`, `blogPagesUpdate`, `blogPagesCreateWithImage`, `blogPagesUpdateWithImage`, `blogPagesImagesGenerate`, `blogPagesGenerateSeo`, `blogPagesPublish`, `blogPagesUnpublish`, `blogPagesDelete`, dan `blogPagesRestore`. Query publik `@Public()`: `blogPagesFindPublicPublishedNavigation(tenantCode)` untuk navbar, dan `blogPagesFindPublicPublishedByPath(tenantCode, path)` untuk konten halaman terbit. Field `showInNavigation` dan `navigationOrder` hanya berlaku untuk page root terbit. Query daftar menerima search, status, parent, sort, pagination, dan scope soft delete.
- Editor page menggunakan format dan validasi TipTap yang sama dengan post. Gambar master page opsional dan mengikuti validasi JPEG/JPG tepat 3840×2160. Alt text editorial opsional disimpan di `blog_pages.imageAlt`. File disimpan di `blogs/pages/{blogPageId}/page-image-{uuid}.jpg`, gambar hasil generate juga berada di folder page yang sama, dan URL master disimpan di `blog_pages.imageUrl`. `blogPagesImagesGenerate` memakai job antrean `blog-page-image-generate` untuk membuat tujuh ukuran termasuk 1200×900 (4:3), sama seperti post; metadata hasil disimpan di `blog_page_images`. Mengganti atau menghapus gambar master membersihkan URL turunan dan mereset status generate.
- Frontend admin menyediakan `/pages`, `/pages/create`, `/pages/:id`, dan `/pages/:id/edit`. Menu Pages memerlukan `blog_pages.read`; data memakai tenant aktif.
- Seeder izin memasukkan `blog_pages.*` dan memberikan grant admin tenant default pada instalasi baru. Untuk database development yang sudah ada, jalankan hanya `bun run seed -- permissions` lalu `bun run seed -- role-permissions` dari `web-be`; dua seeder ini idempotent. Grant untuk tenant lain diatur melalui Assign permissions. Jangan menjalankan seluruh seeder pada production untuk mengubah grants.

---

## Job queue monitor

`jobQueueNames`, `jobQueueMonitor`, dan `jobQueueClearHistory` hanya untuk role sesi `superadmin`. Guard-nya `RolesGuard` dengan `@Roles(SUPERADMIN_ROLE_CODE)` pada `JobQueueResolver`. `jobQueueMonitor` mengembalikan statistik, schedule, sampai 100 job `waiting`/`active` pada `currentJobs`, dan sampai 100 job `completed`/`failed` pada `history`. Tabel **Current jobs** menunjukkan job yang masih antre atau berjalan; **History** berisi job terminal. Antrean yang boleh dipantau: `auth-session-retention`, `blog-post-image-generate`, `blog-page-image-generate`, dan `email-delivery`. Email aktivasi hanya dikirim manual lewat `usersSendActivation` setelah user dibuat; field `activationEmailSentAt` menentukan label **Send Activation** atau **Resend Activation**. Email verifikasi dan reset password juga diproses worker `EmailDeliveryProcessor`; payload queue hanya berisi id user dan tujuan email.

`jobQueueClearHistory(queueName)` menghapus semua job berstatus `completed` dan `failed` di queue itu. Mutation tidak menerima filter state; job `waiting` dan `active` tetap ada.

---

## Log viewer

`logsFindFiles` dan `logsFindEntriesPaginated` hanya untuk role sesi `superadmin`. Guard-nya `RolesGuard` dengan `@Roles(SUPERADMIN_ROLE_CODE)` pada `LogsQuery`. Modulnya `src/logs`, diimpor `AppModule`.

- `logsFindFiles` mengembalikan file `app-YYYY-MM-DD.log` dan `error-YYYY-MM-DD.log` di folder `logs/`, termasuk rotasi ukuran seperti `.log.1`. File lain di folder itu tidak ikut.
- `logsFindEntriesPaginated` wajib menerima `filename` yang lolos pola itu. Path di luar folder log ditolak dengan `Invalid log file`. File yang tidak ada ditolak dengan `Log file not found`.
- Entri diurai dari baris `timestamp LEVEL [Context] message`. Baris stack menempel pada entri sebelumnya.
- Pagination: `page` minimal 1, `limit` 1–250 default 10, `descending` default true sehingga entri terbaru tampil lebih dulu. `search` dan `level` opsional.
- Halaman frontend `/system/logs` memakai kedua query itu. Role selain superadmin diarahkan ke dashboard.

---

## Izin role per tenant

Katalog `roles` dan `permissions` bersifat global. Baris `role_permissions` unik pada `(roleId, permissionId, tenantId)`.

- `rolesAssignPermissions` tetap menulis izin hanya untuk `activeTenantId`. Tanda tangan mutation itu tidak berubah: `roleAssignPermissionsInput` berisi `roleId` dan `permissionIds`.
- `rolesAssignPermissionsForAllTenants` memakai input yang sama dan hanya untuk role sesi `superadmin`. Mutation itu menulis set izin yang sama pada setiap tenant yang belum dihapus.
- Membuat tenant tidak menyalin `role_permissions`. Tenant baru mulai kosong sampai izin ditetapkan.
- Tenant dengan kode `DEFAULT_TENANT_CODE` (default `default`) tidak dapat di-update, di-soft-delete, atau di-Force Delete melalui backend, termasuk oleh superadmin. UI menyembunyikan aksi Update, Delete, dan Force Delete untuk tenant tersebut; Restore tetap tersedia jika tenant default pernah terhapus.
- `rolesExportPermissions` mengembalikan JSON cadangan tenant aktif. Isinya kode tenant, waktu ekspor, dan daftar role non-superadmin beserta kode izin.
- `rolesImportPermissions` menerima JSON itu dan mengganti izin role yang tercantum hanya pada tenant aktif. Role yang tidak ada di file tidak diubah.
- `rolesExportRolePermissions` mengembalikan JSON cadangan satu role pada tenant aktif: `tenantCode`, `exportedAt`, `roleCode`, dan `permissionCodes`.
- `rolesImportRolePermissions` mengganti izin satu role hanya pada tenant aktif. File boleh berbentuk cadangan satu role, atau cadangan tenant yang memuat `roleCode` itu. Role lain di file tenant tidak diubah.
- Role `superadmin` tidak menyimpan daftar izin. Akses superadmin melewati daftar itu.
- Katalog memuat `permissions.read`. Query `permissionsFindAll`, `permissionsFindOne`, `permissionsFindByResource`, dan `permissionsFindByAction` memakai `PermissionsGuard` dengan izin itu. Superadmin lolos lewat bypass.
- `rolesFindAll` dan `rolesFindOne` boleh dipanggil dengan `roles.read` atau `permissions.read`, supaya role yang hanya boleh melihat izin tetap bisa membuka daftar role dan centang izinnya.
- Mengubah, mengekspor, dan mengimpor izin role tetap hanya untuk role sesi `superadmin`.
- Katalog `user_roles` hanya memuat `user_roles.read`. Tidak ada mutation `user_roles`, jadi seeder permissions hanya menulis `user_roles.read`. Query `userRolesFindAllPaginated` memakai `PermissionsGuard` dengan `user_roles.read`. Superadmin lolos lewat bypass.
- Daftar dan view user role scope tetap memakai `user_role_scopes.read` lewat `userRoleScopesFindAllPaginated` dan `userRoleScopesFindOne`. Dialog create dan update memuat dropdown User — role lewat `userRolesFindAllPaginated`, jadi role yang boleh membuat atau mengubah scope juga perlu `user_roles.read`. Izin itu ditetapkan manual. Tenant baru dan role yang sudah ada tidak mendapat `user_roles.read` secara otomatis.
- Seeder permissions hanya upsert. Baris katalog lama yang sudah tidak dipakai, termasuk sisa izin tulis `user_roles` di database development, dihapus manual. Pembersihan itu tidak memakai migration.
- Katalog permission blog memuat `blog_posts.*` termasuk `blog_posts.publish` dan `restore`, serta CRUD untuk `blog_categories.*` dan `blog_tags.*`. Seeder role-permissions memberi izin itu ke admin tenant default; role tenant lain dapat diberi grant melalui Assign permissions.

---

## User diri sendiri dan role admin

Izin `users.update` atau `users.delete` tidak membuka record pemanggil.

- `usersUpdate`, `usersDelete`, `usersForceDelete`, `usersRestore`, dan `usersAssignRoles` menolak bila id target sama dengan user JWT. Pesan update mengarahkan ke `usersOwnUpdateProfile`.
- Profil diri sendiri tetap `usersOwnUpdateProfile` (`firstName`, `lastName`, `phone`), plus `usersOwnAvatarUpdate`, `usersOwnAvatarDelete`, dan `authChangePassword`. Mutation itu tidak menerima `roleIds`.
- Role `admin` hanya boleh ditambahkan oleh pemanggil yang role sesinya `superadmin`. Pemanggil lain yang menyimpan user yang sudah punya role admin tidak menghapus role itu.
- `usersAssignRoles` dan `usersUpdate` yang mengirim `roleIds` boleh mengosongkan role user di tenant aktif. Create juga boleh tanpa role. Role admin yang dipertahankan untuk pemanggil non-superadmin, atau role superadmin yang sudah ada, tetap tidak dihapus.
- Role `superadmin` tetap tidak bisa ditetapkan lewat `assignRoles`.
- Tanda tangan mutation tidak berubah.
- `usersImpersonate(targetUserId)` menolak sesi yang sudah membawa `impersonatedByUserId`: `Tidak dapat melakukan impersonate saat sedang dalam mode impersonate`. Impersonate ke diri sendiri dan ke akun superadmin tetap ditolak. Keluar tetap `usersExitImpersonate`.

---

## Pemindahan tenant user

Tidak ada pencabutan tenant yang meninggalkan user tanpa tenant. Keluar dari satu tenant dilakukan sebagai pemindahan.

- Mutation `usersMoveTenant` hanya untuk role sesi `superadmin`. Guard-nya `RolesGuard` dengan `@Roles(SUPERADMIN_ROLE_CODE)`. Akun yang juga punya superadmin tetapi sedang bertindak sebagai role lain ditolak.
- Tenant sumber adalah `activeTenantId` pemanggil, bukan setiap keanggotaan user.
- Input wajib: `userId`, `destinationTenantId`, dan `roleIds` minimal satu. Beberapa role boleh dipilih. Role yang dipilih menjadi role user pada tenant tujuan.
- `removeSourceTenant` default `true`: keanggotaan, role, dan scope unit tenant sumber dihapus. Nilai `false` mempertahankan tenant sumber, sehingga user punya tenant sumber dan tenant tujuan.
- Tenant tujuan harus berbeda dari tenant sumber, belum dihapus, dan belum dimiliki user. User harus anggota tenant sumber. Bila user sudah anggota tenant tujuan, mutation ditolak dengan `User already belongs to the destination tenant.`
- Record diri sendiri dan akun yang punya role `superadmin` ditolak. Role `superadmin` tidak bisa ditetapkan. Role `admin` boleh ditetapkan karena pemanggil adalah superadmin.
- Scope unit tidak dipilih pada langkah ini. Role tanpa scope di tenant tujuan melihat semua unit di tenant itu sampai scope diatur di halaman user role scopes.
- User tidak boleh tersisa tanpa tenant. Cache user dihapus setelah pemindahan.
- Bila tenant sumber dipertahankan dan keanggotaannya lebih awal serta sudah punya role, login berikutnya tetap membuka tenant sumber sampai user mengganti tenant. Bila tenant sumber dihapus saat user sedang masuk di tenant itu, refresh menolak tenant tersebut.
- `usersMoveTenant` hanya menambah tenant yang belum dimiliki user. Tenant yang sudah dimiliki, termasuk keanggotaan tanpa role, ditolak dengan `User already belongs to the destination tenant.` Role pada keanggotaan yang sudah ada diisi lewat update user atau `usersAssignRoles` pada tenant itu.

---

## Media Library

- `mediaFindAll`, `mediaContext`, dan `mediaFindUrl` memerlukan `media.read`. File dibaca dari kedua bucket S3 yang dikonfigurasi. URL diberikan melalui presigned URL setelah pemeriksaan akses.
- Kepemilikan file lama dipetakan dari gambar blog, avatar dan keanggotaan tenant, serta lampiran pesan. Lampiran pesan hanya terbuka bagi pengirim atau penerimanya pada tenant aktif. Superadmin sesi dapat melihat seluruh objek, termasuk objek yang belum terpetakan. Objek yang belum terpetakan tidak tampil ke role lain.
- `mediaUpload` memerlukan `media.upload`; `mediaCreateFolder` memerlukan `media.create`; `mediaDelete` memerlukan `media.delete`. Superadmin sesi melewati pemeriksaan permission seperti modul lain.
- Katalog permission saat ini memakai `media.create` untuk membuat folder. Karena proyek masih baru, perubahan record pada database development diterapkan langsung dan definisi permission yang ada dianggap sebagai kondisi awal yang benar. Tidak diperlukan migration atau file seeder baru untuk perubahan ini.
- File dan folder baru dari Media Library disimpan di bucket privat pada `media/{activeTenantId}/{userId}/`. **My media** membuka folder user sesi aktif; tujuan upload dan folder baru berada di folder itu. Pembagian ini untuk organisasi: file Media Library tetap dapat dilihat dan dikelola menurut permission tenant aktif. File lama langsung di bawah `media/{activeTenantId}/` tetap tersedia dan tidak dipindahkan atau diberi pemilik yang ditebak. Batas upload mengikuti `DOCUMENT_UPLOAD_MAX_MB`. JPEG dan PNG dikenali dari isi, file lain disimpan sebagai `application/octet-stream`.
- File dan folder milik fitur lain serta objek yang belum terpetakan dilindungi dari perubahan dan penghapusan melalui katalog. Folder Media Library harus kosong sebelum dihapus. File Media Library tidak menimpa objek yang sudah ada.
- Katalog permission dan grant role admin tenant default didefinisikan di seeder yang ada. Database development diperbarui langsung tanpa menjalankan seeder; tidak dibuat migration atau file seeder tambahan. Tenant lain dapat diberi permission melalui Assign permissions.
- Listing saat ini membaca inventaris kedua bucket dan memfilter di backend sebelum mengirim data. Pagination tampilan berjalan di frontend; untuk bucket besar perlu pagination server dan indeks kepemilikan.

---

## Dokumentasi lainnya

| Berkas | Isi |
|--------|-----|
| [MODULE-STRUCTURE-PATTERN.md](./MODULE-STRUCTURE-PATTERN.md) | Struktur modul NestJS / resource |
| [TENANCY-SHARED-SCHEMA.md](./TENANCY-SHARED-SCHEMA.md) | PostgreSQL, schema `public`, isolasi `tenantId` + JWT `activeTenantId`, RBAC per tenant |
| [AUTH-ACTIVE-ROLE.md](./AUTH-ACTIVE-ROLE.md) | Sesi satu tenant, satu role, satu unit; izin mengikuti role aktif |
| [FORCE-DELETE-POLICY.md](./FORCE-DELETE-POLICY.md) | Aturan backend force delete, FK behavior, permission, dan status saat soft delete |
| [GRAPHQL-NAMING.md](./GRAPHQL-NAMING.md) | Konvensi Query & Mutation |
| [PAGINATION-PATTERN.md](./PAGINATION-PATTERN.md) | Pagination GraphQL, termasuk daftar surat dan notifikasi belum dibaca |
| [NOTES.md](./NOTES.md) | Catatan proyek |
| [APPROVAL-WORKFLOW-DESIGN.md](./APPROVAL-WORKFLOW-DESIGN.md) | Desain alur approval |

### Alur singkat setup

1. Konfigurasi database (bagian [Konfigurasi database](#konfigurasi-database))
2. [Migrations](#migrations) lalu [Seeders](#seeders)
3. [Docker](#docker--setup) dan [Entrypoint](#docker--entrypoint-migration--seeder) bila deploy dengan container
