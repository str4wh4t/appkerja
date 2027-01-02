# Tenancy Shared Schema

Dokumen ini menjelaskan aturan implementasi tenancy dengan model shared database + shared schema di backend.

## Keputusan Arsitektur

- Tenant context request menggunakan pendekatan **Opsi 1 (implicit)**.
- Sumber tenant context adalah claim JWT `activeTenantId`.
- Perubahan tenant aktif dilakukan lewat endpoint auth (`authSetActiveTenant`), bukan lewat input tenant pada mutation umum.

## PostgreSQL

- Database yang dipakai hanya PostgreSQL (`pg`). Tidak ada jalur MySQL.
- Satu database per project, schema `public` (`SHARED_DB_SCHEMA`). Nama database mengikuti `DB_NAME`; starter ini memakai `blackpearl`.
- Semua tabel produk ada di `public`. Schema kostum `t_<tenants.code>` tidak dibuat sampai ada objek yang hanya milik satu tenant.
- Isolasi tenant adalah kolom `tenantId` ditambah claim JWT `activeTenantId`. Bukan schema terpisah per tenant, dan bukan Row Level Security.
- Instalasi baru memakai `database/migrations/1765000000000-CreatePublicSchema.ts`, lalu migrasi berikutnya. Surat internal dan notifikasi ada di `database/migrations/1766300000000-CreateMessagesAndNotifications.ts`. Blog domain ada di `database/migrations/1766400000000-CreateBlogCms.ts`, termasuk kolom `blog_posts.imageUrl`, tabel `blog_post_images`, kolom `sizeBytes`, dan status generate gambar. Komentar post ada di `database/migrations/1800000000000-CreateBlogPostComments.ts`, dan `blog_posts.commentsEnabled` berada di `1766400000000-CreateBlogCms.ts`. `synchronize` tetap `false`.
- Blog posts dan pages berjalan pada setiap tenant aktif yang valid. Data selalu difilter dengan `activeTenantId`; permission role pada tenant aktif tetap membatasi menu dan operasi.
- Setiap tenant aktif wajib memiliki kategori blog default `Articles` (`slug: articles`, `isDefault: true`). Seeder wajib memastikan kategori itu untuk semua tenant aktif, apa pun nilai `RUN_BLOG_SEEDERS`; pembuatan tenant baru membuat kategorinya dalam transaksi. Aplikasi melarang update atau delete kategori default dan mencadangkan slug `articles`.
- **Email transaksional tersedia:** cakupan saat ini meliputi aktivasi akun, verifikasi email, dan reset password. Aktivasi bukan invitation; invitation tenant/user akan menjadi alur terpisah. Pengiriman berjalan background melalui queue BullMQ `email-delivery`; payload queue tidak berisi token mentah. Admin mengirim aktivasi user secara manual setelah pembuatan. Pada route aktivasi, user menetapkan password pertamanya sekaligus memverifikasi email. Notifikasi email untuk Messages belum dibutuhkan. Development memakai satu container MailHog bersama di network `app-bridge`; SMTP produksi dapat diganti melalui konfigurasi environment. Token email disimpan dalam bentuk hash, bersifat sekali pakai dan memiliki masa berlaku. Login password mensyaratkan email terverifikasi. Google SSO memverifikasi otomatis hanya untuk Gmail atau Google Workspace dengan `email_verified=true` dan domain hosted yang cocok; alamat pihak ketiga tetap perlu verifikasi aplikasi. Untuk SSO lain, evaluasi klaim provider secara khusus. Detail ada di [EMAIL.md](./EMAIL.md).
- **Rencana provisioning tenant — dibahas setelah fitur email tersedia:** pembuatan tenant akan mendukung pemilihan user yang sudah ada sebagai owner atau mengundang user baru melalui email. Provisioning tenant, kategori `Articles`, membership, assignment role admin, dan grant permission tenant yang dikurasi harus disimpan atomik. Undangan dikirim sesudah commit melalui mekanisme email yang andal; jangan memakai akun bersama atau password default. Delete biasa menonaktifkan akses dengan soft-delete dan mempertahankan membership, RBAC, serta blog agar bisa direstore. Force delete tetap menjadi purge eksplisit yang baru boleh dilakukan setelah dependensi database dan file object storage ditangani.
- `blog_posts.content` bertipe `jsonb` dan menyimpan dokumen TipTap. GraphQL tetap memakai `String`.
- URL gambar master disimpan di `blog_posts.imageUrl`. Kolom itu nullable, varchar(500), dan tidak menyimpan lebar, tinggi, atau ukuran file. Nama kolom dan field GraphQL adalah `imageUrl`. Label UI tetap **Blog image**. Mutation simpan dan hapus gambar post adalah `blogPostsImageUpdate` dan `blogPostsImageDelete`. `blog_post_images` tidak menyimpan gambar master. URL ukuran turunan disimpan di `blog_post_images`: satu baris per `blogPostId` dan `kind`, dengan `url`, `width`, `height`, dan `sizeBytes`. `sizeBytes` menyimpan ukuran file dalam byte. Jenis yang dipakai sekarang adalah `thumbnail`, `seo`, `youtube`, `square`, `portrait`, dan `story`. Tabel ini tidak menambah kolom baru di `blog_posts` saat jenis turunan lain dibutuhkan. GraphQL `BlogPost` mengembalikan `imageUrl` dan URL turunan, serta daftar `images`. Gambar post boleh kosong. Jika diisi, file harus JPEG atau JPG tepat 3840×2160. Menyimpan gambar post tidak membuat ukuran turunan. `blogPostsImagesGenerate` mengantrekan job yang menulis baris ukuran turunan. Mengganti atau menghapus gambar post menghapus baris ukuran turunan. Status generate tetap di `blog_posts.imageGenerateStatus`.
- Dari container di network `app-bridge`, `DB_HOST=postgres-container`. Dari mesin host, nama itu tidak resolve; pakai `127.0.0.1` atau `localhost` pada port `5432`.
- Object storage terpisah dari database: container bersama `minio-container`, bucket `${APP_SLUG}-documents` dan `${APP_SLUG}-public-documents`. Starter ini memakai `blackpearl-documents` dan `blackpearl-public-documents`.

## Model Data

- `users` dan `tenants` berelasi melalui tabel `user_tenants`, unik `(userId, tenantId)`.
- `roles` dan `permissions` bersifat global (tanpa kolom `tenantId`).
- Penugasan per tenant:
  - `user_roles` unik `(userId, roleId, tenantId)`
  - `role_permissions` unik `(roleId, permissionId, tenantId)`
- `units` milik satu tenant, unik `(tenantId, code)`. Induk (`parentId`) harus unit di tenant yang sama. `code` unit dan `code` tenant hanya boleh huruf, angka, titik (`.`), dan tanda hubung (`-`). Spasi dan simbol lain ditolak.
- `user_role_scopes` anak dari baris `user_roles`. `scopeType` yang dipakai adalah `units`, dan `scopeId` harus unit di tenant yang sama.
- `message_threads` dikelompokkan per tenant, pasangan user, dan subject. Subject yang berbeda membuat thread baru. Surat terikat pengirim dan penerima. Kirim dan balas memakai `activeTenantId`. Baca mengikuti peserta thread, termasuk setelah salah satu keluar dari tenant itu.
- `Role.permissions` dan `User.roles` bukan `JoinTable`. Keduanya diisi di service menurut `activeTenantId`.
- Cache Redis user berbentuk `user:{id}:{tenantId}`.

## Aturan Otorisasi Tenant

- User non-superadmin hanya boleh mengakses tenant yang dimilikinya di `user_tenants`.
- Superadmin tidak wajib punya baris membership di `user_tenants`.
- Meski begitu, superadmin tetap harus membawa `activeTenantId` valid di token.

## Flow Operasional

1. Login menghasilkan token dengan `activeTenantId` default. Login password dan login Google memakai pemilihan yang sama. Akun non-superadmin tanpa tenant eksplisit membuka keanggotaan terawal yang sudah punya role. Bila keanggotaan pertama sudah punya role, tenant itu yang dibuka. Bila tidak ada keanggotaan yang punya role, login memakai keanggotaan terawal dan sesi tanpa role. Akun non-superadmin tanpa keanggotaan tenant, tenant yang hilang atau terhapus, dan tenant yang bukan milik user ditolak dengan `We can't sign in to your account`. Superadmin tanpa tenant valid juga ditolak dengan pesan yang sama.
2. User dapat mengganti tenant aktif via `authSetActiveTenant`. `authMyTenants` untuk non-superadmin hanya menampilkan tenant keanggotaan yang sudah punya role. Ganti ke tenant tanpa role ditolak dengan `This tenant has no role for your account.` Superadmin tetap dapat memilih setiap tenant yang belum dihapus.
3. Server menerbitkan token baru dengan `activeTenantId` terbaru.
4. Mutation tenancy-sensitive mengeksekusi data sesuai tenant aktif tersebut.

## Catatan Implementasi

- `PermissionsGuard` memakai izin role sesi (`activeRoleCode`) pada tenant aktif. Bypass superadmin hanya bila role sesi adalah `superadmin`.
- Melihat katalog permission memakai `permissions.read`. Melihat daftar role dan izin tercentang memakai `roles.read` atau `permissions.read`. Mengubah izin role tetap hanya untuk role sesi `superadmin`.
- Katalog `user_roles` hanya `user_roles.read`. Query `userRolesFindAllPaginated` memakai izin itu. Daftar dan view user role scope memakai `user_role_scopes.read`. Dropdown User — role pada dialog create dan update scope memakai `userRolesFindAllPaginated`, jadi butuh `user_roles.read`. Izin itu ditetapkan manual.
- Penugasan role `superadmin` ikut dimuat meskipun barisnya tersimpan di tenant lain. Detail sesi ada di [AUTH-ACTIVE-ROLE.md](./AUTH-ACTIVE-ROLE.md).
- Untuk operasi assign role/permission per tenant, tenant context diperlakukan sebagai konteks request aktif.
- `rolesAssignPermissions` tetap menulis `role_permissions` hanya untuk `activeTenantId`. Tanda tangan mutation itu tidak berubah.
- `rolesAssignPermissionsForAllTenants` hanya untuk role sesi `superadmin`. Mutation itu menulis set izin yang sama untuk role tersebut pada setiap tenant yang belum dihapus, lalu mengembalikan izin tenant aktif.
- Tenant baru tidak menyalin `role_permissions`. Tenant itu mulai tanpa baris izin role sampai izin ditetapkan.
- `rolesExportPermissions` mengembalikan JSON cadangan tenant aktif: `tenantCode`, `exportedAt`, dan `roles` berisi `roleCode` plus `permissionCodes`. Role `superadmin` tidak ikut. Hanya role sesi `superadmin`.
- `rolesImportPermissions` menerima JSON itu dan mengganti izin role yang tercantum hanya pada tenant aktif. Role yang tidak ada di file tidak diubah. Kode role atau permission yang tidak dikenal ditolak. Hanya role sesi `superadmin`.
- `rolesExportRolePermissions` mengembalikan JSON cadangan satu role pada tenant aktif. `rolesImportRolePermissions` mengganti izin role itu hanya pada tenant aktif. File satu role harus memakai `roleCode` yang sama. File cadangan tenant boleh dipakai bila memuat role itu; role lain di file itu tidak diubah.
- `usersAssignRoles` boleh meninggalkan user tanpa role di tenant aktif. Role admin yang dipertahankan, atau role superadmin yang sudah ada, tetap tidak dihapus. Detail ada di [README.md](./README.md#user-diri-sendiri-dan-role-admin).
- Pemindahan user antar tenant memakai `usersMoveTenant`. Hanya role sesi `superadmin`. Tenant sumber adalah `activeTenantId` pemanggil. Tenant tujuan harus tenant yang belum dimiliki user. Detail ada di [README.md](./README.md#pemindahan-tenant-user).
- Surat internal tidak memakai izin `messages.*`. Kirim hanya ke anggota tenant aktif yang punya role. Daftar penerima menyembunyikan akun superadmin. Balasan ke akun superadmin ditolak, dan percakapan itu tetap bisa dibaca. Daftar Mail menampilkan surat akun itu di semua tenant. Subject yang berbeda ke orang yang sama membuat thread baru. Balasan memakai subject thread dan tidak mengubah subject itu. Detail ada di [README.md](./README.md#surat-internal-dan-notifikasi).
- Seeder awal menyiapkan tenant default dan relasi awal user-tenant/user-role sesuai kebutuhan bootstrap.
- Semua properti relasi entity tenancy (`users`, `tenants`, `user_tenants`, `user_roles`, dst.) mengikuti tipe `Relation<T>` agar konsisten dengan standar ESM TypeORM.
- Referensi: [TypeORM FAQ - How to use TypeORM in ESM projects](https://typeorm.io/docs/help/faq#how-to-use-typeorm-in-esm-projects).

## Google SSO (Tenant Context)

- Inisiasi OAuth memakai endpoint `GET /auth/:tenantId/google`.
- Callback Google tetap statis di `GET /auth/google/callback`; konteks tenant dibawa aman melalui `state` yang ditandatangani backend.
- Setelah callback valid, user disinkronkan dari profil Google.
  - Akun baru mendapat membership dan role `guest` pada tenant OAuth.
  - Akun yang sudah terdaftar masuk ke keanggotaan terawal yang sudah punya role. Bila keanggotaan pertama sudah punya role, tenant itu yang dibuka. Callback tidak menambah `guest` di tenant default.
- Backend tidak mengirim access/refresh token di URL callback FE. Backend mengirim one-time `code` untuk ditukar melalui `POST /auth/google/exchange-code`.
- Dokumen rinci: **[GOOGLE-SSO-TENANT-LOGIN.md](./GOOGLE-SSO-TENANT-LOGIN.md)**.
