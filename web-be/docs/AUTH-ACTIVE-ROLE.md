# Sesi: satu tenant, satu role, satu unit

Satu login membawa tepat satu tenant (`activeTenantId`), satu role (`activeRoleCode`), dan satu unit (`activeUnitId`) bila role itu punya scope unit. Izin API dan menu mengikuti role itu saja. Login tanpa tenant aktif yang valid ditolak dengan `We can't sign in to your account`.

## Pemilihan

- Login password dan login Google memakai pemilihan tenant yang sama. Akun non-superadmin tanpa tenant eksplisit membuka keanggotaan terawal menurut `createdAt` yang sudah punya minimal satu `user_roles`. Bila keanggotaan pertama sudah punya role, tenant itu yang dibuka. Bila tidak ada keanggotaan yang punya role, login memakai keanggotaan terawal, `activeRoleCode` null, dan frontend menampilkan `/auth/no-role`.
- Login tanpa role memakai penugasan pertama pada tenant aktif: `user_roles` terawal menurut `createdAt`, lalu `id`. Bila tidak ada penugasan, `activeRoleCode` null. Login tetap menerbitkan sesi. Frontend menahan masuk aplikasi dan menampilkan `/auth/no-role`.
- Role dengan scope unit memakai scope terawal menurut `id`. Role tanpa scope (misalnya admin) membawa `activeUnitId` null dan boleh mengakses semua unit di tenant itu.
- `authSetActiveRole` menerima `activeRoleCode` wajib dan `activeUnitId` opsional. Unit kosong memakai scope pertama. Unit pada role tanpa scope ditolak: `Role ini tidak memiliki unit scope.` Unit yang bukan scope role itu ditolak: `Unit ini bukan scope dari role yang dipilih.`
- Role yang bukan milik user pada tenant aktif ditolak: `activeRoleCode "…" bukan role yang dimiliki user`.
- Ganti tenant lewat `authSetActiveTenant` memilih lagi role pertama dan unit pertama pada tenant baru. Role dan unit tenant sebelumnya tidak ikut.
- `authMyTenants` untuk non-superadmin hanya menampilkan keanggotaan yang sudah punya role. Superadmin tetap melihat semua tenant yang belum dihapus.
- `authSetActiveTenant` menolak tenant non-superadmin yang belum punya role dengan `This tenant has no role for your account.`
- Refresh mempertahankan role dan unit. Bila unit itu sudah bukan scope, refresh memakai scope pertama. Role yang sudah tidak dimiliki tetap ditolak.
- Setelah masuk dashboard, popup **Select Role** tampil bila ada lebih dari satu kombinasi role dan unit, dan sesi bukan impersonate. Menutup popup mempertahankan kombinasi pertama. Satu role dengan dua unit dihitung dua pilihan.

## Izin

- `PermissionsGuard` memakai permission role aktif saja. Tanpa `activeRoleCode`, izin itu kosong.
- Bypass superadmin hanya berlaku bila `activeRoleCode` adalah `superadmin`. Role superadmin yang hanya tersimpan di akun, sementara sesi memakai role lain, tidak melewati guard.
- `RolesGuard` mencocokkan `activeRoleCode`. Job queue, `rolesAssignPermissions`, `rolesAssignPermissionsForAllTenants`, `rolesExportPermissions`, `rolesImportPermissions`, `rolesExportRolePermissions`, dan `rolesImportRolePermissions` ikut aturan ini. Operasi ubah, ekspor, dan impor izin role itu hanya untuk role sesi `superadmin`.
- Query katalog permission (`permissionsFindAll` dan query permission lainnya) memakai `permissions.read`. `rolesFindAll` dan `rolesFindOne` menerima `roles.read` atau `permissions.read`.
- Query `userRolesFindAllPaginated` memakai `user_roles.read`. Daftar dan view user role scope memakai `user_role_scopes.read`. Dialog create dan update scope memuat dropdown User — role lewat query user roles itu, jadi role yang boleh membuat atau mengubah scope juga perlu `user_roles.read`. Izin itu ditetapkan manual.
- Blog domain memakai izin `blog_posts.*`, `blog_categories.*`, dan `blog_tags.*`. Operasi itu juga menolak tenant aktif yang bukan tenant default.
- Kode izin tidak berubah karena unit. Unit hanya membatasi baris `units`: role berscope melihat dan mengubah unit itu saja, tidak boleh membuat unit lain (`Role dengan unit scope tidak dapat membuat unit lain.`), dan unit lain ditolak (`Unit ini di luar unit sesi aktif.`). Daftar user, tenant, dan role tidak disaring per unit.
- Cek bisnis pada pemanggil (menetapkan role admin, menghapus admin, job queue) mengikuti role sesi. Cek pada user target tetap memakai role yang dimiliki target.
- Surat internal tidak memakai katalog izin. Query dan mutation messages mensyaratkan `activeTenantId` dan `activeRoleCode`. Tanpa role, kirim dan baca ditolak.
- Lonceng dan riwayat notifikasi hanya menampilkan baris tenant aktif. Notifikasi surat tetap tanpa katalog izin. Notifikasi Contact Us dan komentar tampil hanya bila role aktif punya izin baca terkait, atau sesi adalah superadmin. Scope unit tidak menyaring notifikasi itu.

## Impersonate

- `usersImpersonate(targetUserId)` tidak membawa bypass superadmin. Token target memakai kombinasi pertama target pada tenant pemanggil.
- `usersExitImpersonate` kembali ke kombinasi pertama user asli pada tenant yang sama.

## Penyimpanan

| Lokasi | Perilaku |
|--------|----------|
| Access token dan refresh token | Claim `activeTenantId`, `activeRoleCode`, dan `activeUnitId` bila unit tidak kosong. |
| Database | Tidak ada kolom sesi. `User.activeRoleCode`, `User.activeTenantId`, dan `User.activeUnitId` diisi dari JWT. |
| `usersMe.roles[].unitScopes` | Diisi dari `user_role_scopes` penugasan pada tenant aktif. Label unit berbentuk `code — name`. |
| Redis | Snapshot user memakai kunci `user:{id}:{tenantId}:session`. |

## Referensi kode

- `src/resources/auth/session-access.ts` — pemilihan role dan unit, izin role aktif
- `src/resources/auth/auth.service.ts` — `login`, `setActiveRole`, `setActiveTenant`, `refreshToken`
- `src/resources/auth/guards/permissions.guard.ts`, `roles.guard.ts`
- `src/resources/units/units.service.ts` — batas unit sesi
