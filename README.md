# AppKerja Monorepo

Monorepo untuk layanan utama AppKerja.

## Struktur Proyek

- `web-fe` - Frontend web (Nuxt 3 + Apollo GraphQL client)
- `web-be` - Backend API (NestJS + GraphQL)
- `mobile` - Aplikasi mobile (incoming)
- `desktop` - Aplikasi desktop (incoming)

## Platform Status

- **Web**: channel utama operasional saat ini (`web-fe` + `web-be`).
- **Mobile**: channel berjalan untuk kebutuhan mobile user (`mobile`).
- **Desktop (Incoming)**: folder inisialisasi sudah tersedia (`desktop`) dan dipersiapkan sebagai channel tambahan.
- **Object storage**: container bersama `minio-container` di network `app-bridge`. Backend memakai bucket `appkerja-documents` dan `appkerja-public-documents`.

## Tech Stack

- **Web Frontend (`web-fe`)**: Nuxt 3, Vue 3, TypeScript, Vuetify 3, Apollo Client (GraphQL), SCSS.
- **Backend API (`web-be`)**: NestJS, TypeScript, GraphQL, TypeORM.
- **Mobile (`mobile`)**: Flutter (Dart).
- **Desktop (`desktop`)**: Incoming (stack akan ditetapkan pada fase implementasi).
- **Object storage**: S3-compatible lewat `minio-container` (bukan folder di repo ini).

## Menjalankan Proyek

Masuk ke folder service yang ingin dijalankan, lalu install dependency dan jalankan script sesuai service tersebut.

Contoh:

```bash
cd web-fe
npm install
npm run dev
```

atau

```bash
cd web-be
npm install
npm run start:dev
```

## Build dan Verifikasi

Build aplikasi dilakukan di lingkungan Docker service terkait, bukan memakai toolchain native host. Ini menjaga versi runtime, dependency, dan binary platform tetap sama dengan image yang dipakai aplikasi. Untuk frontend dan backend:

```bash
cd web-fe
docker compose --profile prod build app

cd ../web-be
docker compose --profile prod build app
```

Untuk service lain, ikuti Dockerfile dan Compose milik service tersebut. Jika service belum memiliki build container, siapkan jalur build Docker sebelum memvalidasi build. Jangan menjalankan build frontend/backend langsung di host.

Selama pengembangan, jangan menjalankan test atau verifikasi runtime terhadap environment production. Pengujian production dilakukan setelah semua service siap dan sebagai satu tahap uji coba tersendiri. Build image Docker saja tidak menjalankan service production.

## Shared Development Services

MailHog development dijalankan terpisah dari Compose project agar dapat dipakai beberapa project sekaligus. Jalankan `scripts/start-mailhog.sh` secara manual setelah network `app-bridge` tersedia. Container dan project harus terhubung ke network itu; konfigurasi SMTP di container memakai host `mailhog` dan port `1025`. UI tersedia di `http://localhost:8025`.

## Catatan

- Setiap service bisa memiliki `.env` dan dokumen operasional masing-masing.
- Gunakan README di masing-masing service untuk instruksi yang lebih detail.
