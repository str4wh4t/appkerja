# Panduan kerja BlackPearl

## Mulai dari sini

- Gunakan `.agents/skills/blackpearl-project-workflow/SKILL.md` sebagai panduan proyek lintas kanal. Dokumen ini adalah Markdown standar dan sumber bersama untuk agent apa pun; ikuti juga instruksi khusus yang tersedia di lingkungan agent.
- Baca `README.md` dan dokumentasi yang relevan dengan perubahan sebelum mengubah kode. Periksa implementasi aktual karena sebagian catatan berisi riwayat sesi atau contoh lama.
- `web-fe` adalah aplikasi Nuxt 3/Vue 3 dengan Vuetify, Pinia, dan Apollo GraphQL. `web-be` adalah API NestJS/GraphQL dengan TypeORM dan PostgreSQL. `mobile` dan `desktop` adalah direktori kanal lain; periksa isinya sebelum mengasumsikan status implementasinya.
- Pertahankan perubahan pengguna yang sudah ada. Jangan commit kecuali diminta. Jangan menjalankan seeder atau menghapus `node_modules` kecuali diminta.
- Saat perilaku berubah, perbarui dokumentasi topik yang sesuai bersama perubahan kode. Jangan mencatat rahasia, dugaan, atau status tugas sementara sebagai aturan permanen.
- Validasi bisnis dan keamanan wajib ditegakkan di backend untuk setiap jalur API; frontend mengulangi aturan yang sama untuk umpan balik pengguna. Jangan mengandalkan validasi frontend, atribut HTML, atau batas database sebagai pengganti validasi backend. Lihat `web-be/docs/VALIDATION-AUDIT.md` dan tinjau ulang create, update, dan alur alternatif saat mengubah aturan.

## Backend

- Baca `web-be/docs/README.md` untuk database, migrasi, seeder, Docker, dan aturan domain. Baca juga `web-be/docs/MODULE-STRUCTURE-PATTERN.md` dan dokumentasi topik yang terkait.
- Backend menggunakan ESM: import/export relatif dalam source TypeScript memakai ekstensi `.js`. Modul domain berada di `web-be/src/resources/`; ikuti pola pemisahan service, DTO, entity, serta resolver query dan mutation.
- Ikuti `web-be/docs/GRAPHQL-NAMING.md`: operasi umumnya memakai nama resource jamak diikuti aksi, misalnya `usersFindAllPaginated`. Pertahankan kontrak yang dikunci dalam catatan pengembangan: `usersImpersonate(targetUserId)`, `usersExitImpersonate`, `authSetActiveRole`, dan `rolesAssignPermissions`.
- Tenant memakai database dan schema bersama; konteks tenant aktif berasal dari sesi. Izin mengikuti role aktif dan scope unit bila ada. Baca `web-be/docs/TENANCY-SHARED-SCHEMA.md` dan `web-be/docs/AUTH-ACTIVE-ROLE.md` sebelum mengubah akses data atau otorisasi.
- Ikuti `web-be/docs/PAGINATION-PATTERN.md`, termasuk batas 250 dan whitelist kolom sorting. Untuk penghapusan, ikuti kebijakan soft delete dan `web-be/docs/FORCE-DELETE-POLICY.md`.
- Ikuti kebijakan migrasi pada `web-be/docs/README.md`; jangan mengubah migrasi yang sudah dipakai pada rilis production. Berhati-hati dengan perintah yang menghapus data.
- Entrypoint container development dapat menjalankan migrasi dan seeder. Jangan me-restart container backend hanya untuk memuat ulang kode; periksa dampaknya terlebih dahulu.

## Frontend

- Baca `web-fe/docs/development-notes.md` dan `web-fe/docs/UI-CONVENTIONS.md`; untuk form baca juga `web-fe/docs/FORM-UI-UX.md`. Ikuti pola UI dan responsif yang sudah ada.
- Bungkus panggilan GraphQL di `web-fe/services/graphql/` menggunakan helper proyek. Untuk polling baru gunakan poller bersama di `web-fe/composables/useAppPolling.ts`.
- Pertahankan konsistensi pola create, update, dan view pada resource yang sama, termasuk validasi form, loading, dan penanganan error sesuai dokumentasi.

## Verifikasi

- Jalankan pemeriksaan yang sesuai dengan perubahan dan laporkan hasil serta keterbatasannya. Script backend dan frontend tersedia di `package.json` masing-masing; backend menggunakan Bun.
- Jangan menjalankan perintah destruktif seperti `migration:fresh` sebagai pemeriksaan rutin. Jika verifikasi membutuhkan layanan atau data yang tidak tersedia, jelaskan keterbatasannya.
