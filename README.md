# AppKerja Monorepo

Monorepo untuk layanan utama AppKerja.

## Struktur Proyek

- `web-fe` - Frontend web (Nuxt 3 + Apollo GraphQL client)
- `web-site` - Website publik berbasis Astro
- `web-be` - Backend API (NestJS + GraphQL)
- `mobile` - Aplikasi mobile (incoming)
- `desktop` - Aplikasi desktop (incoming)

## Platform Status

- **Web app**: channel utama operasional saat ini (`web-fe` + `web-be`).
- **Public website**: theme blog Astro tersedia di `web-site`; route `/blogs/` membaca blog published tenant AppKerja dari API publik, sedangkan `/posts/` masih menyediakan konten demo Grimorio.
- **Mobile**: channel berjalan untuk kebutuhan mobile user (`mobile`).
- **Desktop (Incoming)**: folder inisialisasi sudah tersedia (`desktop`) dan dipersiapkan sebagai channel tambahan.
- **Object storage**: container bersama `minio-container` di network `app-bridge`. Backend memakai bucket `appkerja-documents` dan `appkerja-public-documents`.

## Tech Stack

- **Web Frontend (`web-fe`)**: Nuxt 3, Vue 3, TypeScript, Vuetify 3, Apollo Client (GraphQL), SCSS.
- **Public Website (`web-site`)**: Astro, Bun, static output.
- **Backend API (`web-be`)**: NestJS, TypeScript, GraphQL, TypeORM.
- **Mobile (`mobile`)**: Flutter (Dart).
- **Desktop (`desktop`)**: Incoming (stack akan ditetapkan pada fase implementasi).
- **Object storage**: S3-compatible lewat `minio-container` (bukan folder di repo ini).

## Menjalankan Proyek

Masuk ke folder service yang ingin dijalankan, lalu jalankan container development service tersebut.

Contoh:

```bash
cd web-fe
docker compose --profile dev up --build app-dev
```

atau

```bash
cd web-site
docker compose --profile dev up --build app-dev
```

atau

```bash
cd web-be
docker compose --profile dev up --build app-dev
```

## Build dan Verifikasi

Build aplikasi tetap dilakukan di lingkungan Docker service terkait, bukan memakai toolchain native host. Selama development, jangan menjalankan build Docker sebagai validasi rutin kecuali diminta secara eksplisit; build memakan waktu dan dapat dijalankan kemudian saat diperlukan. Jika build diminta selama development, gunakan profile `dev`. Contoh untuk frontend, website, dan backend:

```bash
cd web-fe
docker compose --profile dev build app-dev

cd ../web-be
docker compose --profile dev build app-dev

cd ../web-site
docker compose --profile dev build app-dev
```

Untuk service lain, ikuti Dockerfile dan Compose milik service tersebut. Jika service belum memiliki build container, siapkan jalur build Docker sebelum memvalidasi build. Jangan menjalankan build frontend/backend langsung di host.

Profile `prod` hanya digunakan setelah pengembangan semua service selesai dan kita mulai tahap uji production bersama. Selama development, jangan membangun atau menjalankan profile `prod`, dan jangan menjalankan test atau verifikasi runtime terhadap environment production.

## Shared Development Services

MailHog development dijalankan terpisah dari Compose project agar dapat dipakai beberapa project sekaligus. Jalankan `scripts/start-mailhog.sh` secara manual setelah network `app-bridge` tersedia. Container dan project harus terhubung ke network itu; konfigurasi SMTP di container memakai host `mailhog` dan port `1025`. UI tersedia di `http://localhost:8025`.

## Catatan

- Setiap service bisa memiliki `.env` dan dokumen operasional masing-masing.
- Gunakan README di masing-masing service untuk instruksi yang lebih detail.
