# AppKerja FE Development Notes

Dokumen ini merangkum pola implementasi, service, dan keputusan teknis yang sudah diterapkan selama proses development saat ini.

Keputusan yang mengubah perilaku frontend dicatat di dokumen yang sesuai pada saat yang sama, tanpa menunggu diingatkan. Aturan tampilan yang dipakai ulang masuk ke [`UI-CONVENTIONS.md`](./UI-CONVENTIONS.md). Catatan sesi dan pola implementasi tetap di berkas ini. Jangan menulis rahasia, status tugas sementara, atau dugaan.

## 1) Stack dan Arsitektur

- Frontend framework: Nuxt 3 (SPA mode, `ssr: false`).
- UI framework: Vuetify 3.
- State management: Pinia.
- API layer: Apollo Client + GraphQL.
- Containerization: Docker + Docker Compose (`dev` dan `prod` profile).

## 2) Pattern yang Dipakai

### A. GraphQL Service Layer Pattern

- Semua call API dibungkus di layer service (`services/graphql/*`), bukan langsung di komponen.
- `gqlQuery` dan `gqlMutation` jadi helper standar untuk query/mutation.
- Polling memakai satu timer bersama di `composables/useAppPolling.ts`. Fitur mendaftarkan tugas dengan id dan interval. Saat ini Messages setiap 15 detik dan jumlah notifikasi setiap 30 detik. Polling berhenti saat tab tersembunyi dan tidak menampilkan overlay pindah halaman atau spinner kanan atas. Fitur baru yang perlu polling mendaftar ke poller yang sama.
- Overlay buku Lottie hanya untuk pindah halaman dan refresh, sampai halaman tujuan tampil. Overlay tidak menunggu data halaman. Pada muat pertama atau refresh, overlay tetap sampai aplikasi terpasang dan halaman tujuan tampil. Lottie tampil di atas panel surface selebar layar. Form dan view tetap memakai skeleton. Tabel tetap memakai loading tabel.
- Request data di dalam halaman yang tidak ditutup loading tombol menampilkan spinner di pojok kanan atas. Query dan mutation GraphQL, unggah multipart, dan refresh token memakai spinner itu, kecuali ada `v-btn` yang sedang loading atau overlay halaman masih tampil. Jika request itu sudah ditutup loading tombol, spinner kanan atas tidak muncul setelah tombol selesai. Setiap `v-btn` yang memanggil AJAX memakai `:loading` pada tombol itu. `v-list-item` tidak diubah dan tidak memakai loading tombol. Pilihan **Select Role** adalah `v-list-item`. Ganti role memakai spinner kanan atas.
- Error dinormalisasi via `normalizeGraphQLError` agar komponen menerima format error yang konsisten.

### B. Auth Token Flow Pattern

- Login credentials menghasilkan `access_token` dan `refresh_token`.
- Token disimpan di browser storage.
- Header `Authorization` diinjeksi otomatis melalui Apollo `authLink`.
- Saat `UNAUTHENTICATED`/`401`, `errorLink` memicu refresh token otomatis lalu retry request.
- Terdapat guard halaman dashboard untuk memastikan route protected hanya bisa diakses user login.

### C. Runtime Config Pattern

- Konfigurasi publik dipusatkan di `runtimeConfig.public`:
  - `graphqlEndpoint`
  - `ssoLoginUrl`
  - `appName`
  - `appUrl`
- Nilai berasal dari environment variable agar mudah beda antar environment.

### D. UI/UX Pattern

- Branding aplikasi menggunakan `APP_NAME`.
- Judul tab browser memakai `APP_NAME` dari `runtimeConfig.public.appName`. Layout default memakai fallback **AppKerja** bila nilai itu kosong. Bila halaman tidak menetapkan judul sendiri, tab menampilkan `APP_NAME`. Judul halaman yang berbeda tampil sebagai `{halaman} - {APP_NAME}`.
- Profile area menggunakan data user login dari query `usersMe`.
- Overlay Lottie pasca login tidak lagi dipakai untuk request GraphQL. Overlay itu hanya tampil saat pindah halaman atau refresh, sampai halaman tujuan tampil.
- Dashboard dev panel hanya muncul pada environment development.
- **Konvensi UI yang berlaku sekarang** (header daftar, halaman create/update, tombol, filter, header aplikasi, tampilan di bawah 960px) ada di [`docs/UI-CONVENTIONS.md`](./UI-CONVENTIONS.md) bagian **0a–0l**. Pengembangan berikutnya mengikuti aturan itu. Create, update, dan view untuk resource yang sama memakai permukaan yang sama. Jika create memakai dialog di daftar, update dan view juga dialog di daftar. Jika create memakai halaman sendiri, update dan view juga halaman sendiri. Aturan itu diikuti saat menambah resource baru. Create dan update users, units, dan tenants adalah halaman. View users, units, dan tenants adalah halaman infolist. Roles tidak punya create/update. Create, update, dan view user role scope tetap dialog. Delete, force delete, dan restore tetap dialog konfirmasi di daftar.
- **Form create/update (`v-form`, rules, submit):** lihat [`docs/FORM-UI-UX.md`](./FORM-UI-UX.md). Halaman users, units, dan tenants memakai `validate-on="input lazy"`. Dialog user role scopes, profil (`ProfileAccountTab.vue`), dan onboarding (`complete-google-profile.vue`) memakai aturan yang sama. Field kosong tidak menampilkan error saat form pertama dibuka. Setelah field kehilangan fokus, error rule field itu tampil.

## 3) Service dan Modul Utama

- `plugins/apollo.client.ts`
  - Inisialisasi Apollo Client.
  - Inject access token.
  - Handle refresh flow + retry operation.

- `services/graphql/client.ts`
  - Wrapper query/mutation (`gqlQuery`, `gqlMutation`).
  - Normalisasi error.

- `services/graphql/auth.service.ts`
  - `loginWithCredentials()`
  - `refreshAuthToken()`
  - `getUserMe()`
  - `exchangeSsoToken()` (REST exchange one-time code ke `POST /auth/exchange-code`)

- `services/graphql/messages.service.ts`
  - Inbox, Sent, Draft, buka thread, daftar penerima, simpan draf, kirim, hapus draf.
  - Lampiran memakai `gqlMultipartMutate` dengan banyak file. Urutan field-nya `operations`, lalu `map`, lalu file. File yang dikirim sebelum `map` ditolak server.

- `services/graphql/notifications.service.ts`
  - Jumlah belum dibaca, daftar belum dibaca, tandai satu, tandai semua.

- `services/graphql/error-handler.ts`
  - Menyatukan berbagai bentuk error resolver/network menjadi format standar.

- `middleware/auth.ts` + inline route middleware dashboard
  - Proteksi route dashboard.
  - Redirect ke login dengan query `redirect`.

## 4) Implementasi UI yang Sudah Diterapkan

- Login page custom:
  - Username/email validation.
  - Password visibility toggle.
  - Error backend ditampilkan inline.
  - SSO button custom Microsoft.

- Dashboard custom:
  - Route dedicated: `/dashboards/dashboard`.
  - Sidebar menu produk ada di Access dan Tenancy, bukan hanya Home.
  - Header saat ini mengikuti bagian **0f** di [`UI-CONVENTIONS.md`](./UI-CONVENTIONS.md): tanpa kotak cari, dengan chip peran, menu profil, dan lonceng notifikasi. Di bawah 960px, chip desktop, lonceng, dan avatar disembunyikan; peran, tenant, Impersonating, lonceng, dan avatar ada di menu titik tiga. Badge di menu itu tetap lengkap dan ditumpuk di kanan. Settings tetap di header. Panel titik tiga, menu profil, dan menu notifikasi sejajar dengan header. Logo mobile menampilkan nama aplikasi penuh, tanpa `w-40`. Jangan menaruh `d-flex` pada elemen yang sama dengan `hidden-sm-and-down`.
  - Menu **Messages** ada di Home, tanpa izin katalog. Halaman `/messages` mengikuti bagian **0j**.
  - Polling memakai satu timer bersama. Messages dan lonceng mendaftar ke poller itu.
  - Dev-only auth debug panel.
  - Overlay Lottie sesudah login sukses (sekitar 2 detik).

- Profile dropdown:
  - Data user live dari `usersMe`.
  - Item `My Notes` dan `My Tasks` dihapus.
  - Logout sudah aktif.
  - Avatar menggunakan initials (tanpa foto).

## 5) Catatan Operasional Development

- Jika dependency baru tidak terbaca di container dev:
  - lakukan rebuild `docker compose --profile dev down && docker compose --profile dev up -d --build`.
- Jika error middleware named tidak terbaca pada runtime:
  - gunakan inline middleware per page sebagai fallback aman.

## 6) Docker Compose Flow

- Development mode (hot reload) pada `http://localhost:8088`:
  - `docker compose --profile dev up --build`
- Production-like mode (build + serve) pada `http://localhost:3001`:
  - `docker compose --profile prod up --build`
- Menjalankan dua profile sekaligus:
  - `docker compose --profile dev --profile prod up --build`

## 7) Runtime Config dan Environment Variables

Runtime config yang dipakai frontend:

- `NUXT_PUBLIC_GRAPHQL_ENDPOINT`: endpoint GraphQL untuk Apollo Client.
- `NUXT_PUBLIC_SSO_LOGIN_URL`: URL yang dibuka saat tombol `Login SSO` ditekan.
- `APP_NAME`: nama aplikasi untuk branding UI.
- `APP_URL`: URL aplikasi yang dipakai pada link brand/header.

Catatan:

- Credential login mutation di `services/graphql/auth.service.ts` (`LOGIN_MUTATION`) harus tetap selaras dengan schema backend GraphQL.

## 8) Referensi Environment Variables (aktif)

- `APP_NAME`
- `APP_URL`
- `NUXT_PUBLIC_GRAPHQL_ENDPOINT`
- `NUXT_PUBLIC_SSO_LOGIN_URL`

## 9) Google SSO Callback (One-Time Code)

- User yang sudah terdaftar dan login lewat Google masuk ke tenant yang sudah dimiliki, tanpa role `guest` baru di tenant default. Role `guest` di tenant OAuth hanya untuk akun yang baru dibuat pada callback itu.
- FE memulai login SSO melalui URL dari `NUXT_PUBLIC_SSO_LOGIN_URL`.
- Setelah redirect dari backend, halaman login menerima query `code`.
- `AuthLoginForm` otomatis menukar code ke backend lewat `exchangeSsoToken()`:
  - endpoint backend: `POST /auth/exchange-code`
  - hasil: `access_token` + `refresh_token`
- Setelah sukses:
  - token disimpan ke storage FE,
  - query callback dibersihkan dari URL,
  - user diarahkan ke route dashboard/redirect target.

## 10) Lanjutan sesi 19 Desember 2026

Backend dan frontend yang sudah berlaku, supaya sesi berikutnya tidak mengulang keputusan yang sama.

### Backend

- Database hanya PostgreSQL, database `appkerja`, schema `public`. Isolasi tenant lewat kolom `tenantId` dan claim JWT `activeTenantId`. Detail: [`web-be/docs/TENANCY-SHARED-SCHEMA.md`](../../web-be/docs/TENANCY-SHARED-SCHEMA.md).
- Katalog `roles` dan `permissions` global. Penugasan `user_roles` dan `role_permissions` unik per tenant. `units` unik per `(tenantId, code)`.
- Katalog `user_roles` hanya `user_roles.read`. Query `userRolesFindAllPaginated` memakai izin itu. Daftar dan view user role scope memakai `user_role_scopes.read`. View adalah dialog di daftar, dengan InfoList satu kolom. Dialog create dan update memuat dropdown User — role lewat query user roles, jadi role yang boleh membuat atau mengubah scope juga perlu `user_roles.read`. Izin itu ditetapkan manual.
- Sesi adalah satu tenant, satu role, dan satu unit bila role punya scope. Izin sidebar dan API mengikuti role itu. Role tanpa unit mengakses semua unit di tenant. Job queues dan Logs ada di section System dan hanya untuk role sesi superadmin. Query `jobQueueNames`, `jobQueueMonitor`, dan mutation `jobQueueClearHistory` memakai `RolesGuard` superadmin. Tanda tangannya tidak berubah. Query `logsFindFiles` dan `logsFindEntriesPaginated` juga memakai `RolesGuard` superadmin.
- `usersUpdate`, `usersDelete`, `usersForceDelete`, `usersRestore`, dan `usersAssignRoles` menolak id milik pemanggil meskipun ada izin update atau delete. Profil diri sendiri tetap `usersOwnUpdateProfile`. Role `admin` hanya boleh ditambahkan oleh superadmin. User yang sudah punya role itu tidak kehilangan role tersebut saat disimpan oleh pemanggil lain. Update user boleh meninggalkan user tanpa role, sama seperti create. `usersAssignRoles` menerima daftar kosong. Role admin yang dipertahankan untuk pemanggil non-superadmin, atau role superadmin yang sudah ada, tetap tidak dihapus. Tanda tangan mutation tidak berubah.
- Pemindahan tenant user memakai `usersMoveTenant`. Hanya role sesi superadmin. Tenant sumber adalah tenant aktif pemanggil. Tenant tujuan harus tenant yang belum dimiliki user. Role tujuan diisi oleh role yang dipilih. `removeSourceTenant` default true menghapus keanggotaan, role, dan scope unit tenant sumber. Nilai false mempertahankan tenant sumber. Record diri sendiri dan akun superadmin ditolak. User tidak boleh tersisa tanpa tenant.
- Impersonate tetap `usersImpersonate(targetUserId)` dan keluar lewat `usersExitImpersonate`. Tanda tangan mutation tidak berubah. Sesi yang sudah impersonate ditolak dengan `Tidak dapat melakukan impersonate saat sedang dalam mode impersonate`. Tombol **Impersonate** disembunyikan selama klaim `impersonatedByUserId` ada, dan juga pada baris user yang sedang masuk.
- Storage objek memakai container bersama `minio-container`. Folder `appkerja-storage` sudah dihapus.
- Surat internal memakai messagesFindAllPaginated, messagesFindThread, messageRecipientsFindAllPaginated, messagesSaveDraft, messagesSend, messagesDeleteDraft, dan messagesDeleteDraftAttachment. Notifikasi lonceng memakai notificationsCountUnread, notificationsFindAllPaginated dengan unreadOnly true dan limit 20, notificationsMarkAsRead, dan notificationsMarkAllAsRead. Halaman riwayat memakai notificationsFindAllPaginated. Kirim dibatasi MESSAGES_SEND_RATE_LIMIT_MAX dan MESSAGES_SEND_RATE_LIMIT_WINDOW_MS.
- Seeder belum dijalankan pada sesi ini. Jangan commit kecuali diminta.

### Frontend yang sudah di halaman

- Create dan update user, unit, dan tenant adalah halaman: `/users/create`, `/users/:id/edit`, `/units/create`, `/units/:id/edit`, `/tenants/create`, `/tenants/:id/edit`. Pemindahan tenant user adalah halaman `/users/:id/move-tenant`.
- Header form: judul dan subtitle di kiri, breadcrumb `… / Create`, `… / Update`, atau `… / Move tenant` di kanan.
- Footer form: **Back** di kiri; **Save**, **Reset Password** hanya pada ubah user, lalu **Cancel** di kanan. **Cancel** mengembalikan isian, bukan pindah halaman.
- **Save** yang berhasil pada halaman create kembali ke daftar. **Save** yang berhasil pada halaman update user, unit, atau tenant tetap di form edit, memuat ulang record, memperbarui baseline **Cancel**, dan menampilkan snackbar sukses. Error validasi field tetap di field. Error server saat **Save** update tampil di dialog berheader warna error; isinya pesan server apa adanya. Error gagal memuat form atau tidak punya izin tetap di alert halaman. Create, move tenant, dan dialog impor tidak berubah.
- Roles tidak punya halaman create atau update. Assign permissions adalah halaman `/roles/:id/permissions`. Create, update, dan view user role scope tetap dialog di daftar. Daftar dan view memakai `user_role_scopes.read`. Search daftar mengirim `search` ke `userRoleScopesFindAllPaginated` dan mencocokkan nama depan, nama belakang, nama lengkap, serta nama role. View memuat `userRoleScopesFindOne` dan menampilkan User — role, Scope type, Scope, dan Created dalam satu kolom. **Update** di dialog view menutup view lalu membuka dialog update. **`/user-role-scopes/:id`** mengarah ke **`/user-role-scopes?view=<id>`**. Dialog create dan update memuat dropdown User — role dari `userRolesFindAllPaginated`, yang membutuhkan `user_roles.read`. Field **User — role** dan **Unit** adalah `v-autocomplete`. Ketikan mengirim `search` ke `userRolesFindAllPaginated` atau `unitsFindAllPaginated`, halaman pertama 100 baris. Nilai yang sudah dipilih tetap ada di daftar bila hasil pencarian berikutnya tidak memuatnya. Pencarian User — role mencocokkan username, email, nama role, dan kode role. Pencarian Unit mencocokkan code, name, dan description. **Scope type** tetap `v-select`. Kartu User roles di Assign permissions hanya menampilkan Read.
- View user, unit, dan tenant adalah halaman infolist, bukan popup. Route: `/users/:id`, `/units/:id`, `/tenants/:id`. Record trashed memakai `?trashed=1`. Breadcrumb `… / View`. **Back** di kiri footer mengembalikan posisi daftar. Tiap field punya border abu tipis, latar abu yang sangat tipis, dan jarak antar kotak mengikuti gutter baris dense, 8px. Label tidak tebal, lebih kecil dari nilai, tanpa huruf besar. Dua kolom mulai breakpoint `sm`. Pada view user, **Account** tampil lebih dulu, lalu **Roles** di bawahnya sebagai chip tonal primary. **Update** di kanan footer membuka halaman edit user, unit, atau tenant. View user role scope adalah dialog di daftar, dengan baris InfoList yang sama dan satu kolom. User yang statusnya inactive tidak mendapat **Update**. Baris milik user yang sedang masuk hanya menampilkan **View**: **Update**, **Delete**, **Restore**, **Force Delete**, dan **Reset Password** disembunyikan. Halaman edit record itu mengarah ke `/account/profile`. Pada create dan update user, Roles boleh dikosongkan. Role **Admin** di form user hanya tampil bila role sesi adalah superadmin. Halaman user menampilkan **Impersonate** bila ada `users.impersonate`, record itu bukan milik pemanggil, dan sesi belum impersonate. Aksi itu tetap `usersImpersonate(targetUserId)` lalu memuat ulang halaman. Saat `impersonatedByUserId` ada, tombol itu disembunyikan di daftar dan di halaman view. **Reset Password** tetap ada bila ada `users.update` dan record itu bukan milik pemanggil. **Move tenant** tampil di daftar dan di halaman view hanya bila role sesi adalah superadmin, record bukan milik pemanggil, dan record tidak trashed. Ikon aksi di daftar dan tombol di halaman view memakai warna `darkgreen`. Di atas form, user yang dipindah ditampilkan sebagai panel infolist: **Account** (Username, Email, Full name, Phone, Status), lalu chip role di bawahnya. Nilai itu teks baca saja, bukan input disabled. Destination tenant dan Roles berada pada satu baris mulai breakpoint `md`, masing-masing setengah lebar. Pilihan Destination tenant hanya tenant yang belum dimiliki user yang dipilih. Pindah tenant tidak mengubah tenant yang sudah dimiliki, termasuk keanggotaan tanpa role. Role pada keanggotaan itu diisi lewat update user pada tenant tersebut. Form tetap tampil bila daftar itu kosong. Roles wajib diisi: simpan ditolak bila belum ada role yang dipilih. Lebih dari satu role tetap boleh. Sakelar **Remove current tenant** default Yes ada di bawahnya. Simpan memanggil `usersMoveTenant`, lalu kembali ke `/users` dengan notice. Delete, force delete, dan restore tetap dialog di daftar.
- Halaman Assign permissions memuat katalog lewat `permissionsFindAll` tanpa field `roles`. Centang datang dari `rolesFindOne.permissions`. **Save** memanggil `rolesAssignPermissions` dan hanya menulis tenant aktif. **Save for all tenants** menampilkan dialog konfirmasi, lalu memanggil `rolesAssignPermissionsForAllTenants` sehingga set izin role itu ditulis ke setiap tenant. Footer: **Back** di kiri; **Export**, **Import**, **Save**, **Save for all tenants**, lalu **Cancel** di kanan. **Export** dan **Import** di halaman itu memakai `rolesExportRolePermissions` dan `rolesImportRolePermissions` untuk role tersebut pada tenant aktif. Setelah impor berhasil, centang dimuat ulang dari `rolesFindOne` dan snackbar sukses tampil. Export yang berhasil di halaman itu juga menampilkan snackbar sukses. Jika impor gagal, dialog **Import permissions** tetap terbuka dan menampilkan pesan server di dalam dialog itu. Pesan yang sama tampil di dialog impor pada daftar Roles. **Cancel** mengembalikan centang yang dimuat. **Save** atau **Save for all tenants** yang berhasil tetap di halaman itu, memuat ulang centang, dan menampilkan snackbar sukses. **Save** yang gagal membuka dialog berheader warna error. **Save for all tenants** yang gagal tetap di dialog konfirmasi. **Back** kembali ke `/roles`. Halaman itu terbuka untuk superadmin sebagai Assign permissions, atau untuk sesi dengan `permissions.read` sebagai View permissions. Mode lihat menonaktifkan centang dan menyembunyikan Export, Import, Save, Save for all tenants, dan Cancel. Menu Roles tampil bila ada `roles.read` atau `permissions.read`. Katalog memuat `permissions.read`, tampil sebagai Read pada kartu Permissions. Daftar Roles menampilkan **Export** dan **Import** di toolbar tabel hanya untuk sesi superadmin. Export toolbar mengunduh cadangan tenant aktif dari `rolesExportPermissions`. Import toolbar meminta file JSON, menampilkan konfirmasi, lalu memanggil `rolesImportPermissions` hanya untuk tenant aktif. Menu aksi tiap baris role juga punya **Assign permissions**, **Export**, dan **Import** untuk satu role itu.
- Kolom **Actions** ada di depan pada daftar Users, Units, Tenants, User role scopes, dan Roles. Kursor pada seluruh sel kolom kedua adalah pointer, tanpa garis bawah. Lebar kolom mengikuti teks, sehingga teks tidak menimpa kolom berikutnya. Klik sel itu membuka view bila pemakai punya izin read: Name pada Users, Code pada Units dan Tenants, User — Role pada user role scopes. Pada user role scopes, klik itu membuka dialog view di daftar. Roles tidak punya halaman view, dan daftar Roles tidak menampilkan kolom ID.
- Menu Job queues tidak lagi di Access. Ia berada di section System, di bawah Tenancy, dan hanya tampil bila permission set adalah `*` (role sesi superadmin). Buka `/system/job-queues` tanpa role sesi itu mengarah ke dashboard.
- Menu **Logs** ada di section System, setelah Job queues, dan hanya tampil untuk role sesi superadmin. Halaman `/system/logs` membaca file `app-YYYY-MM-DD.log` dan `error-YYYY-MM-DD.log` lewat `logsFindFiles` dan `logsFindEntriesPaginated`. Entri dipaginasi, terbaru dulu. Header halaman hanya judul dan subtitle. Filter File ada di atas tabel. Di bawahnya ada kartu ringkasan outlined File, Type, Size, dan Updated, pola yang sama dengan kartu ringkasan Job queues. Type **Application** untuk file `app-`, Type **Error** untuk file `error-`. Level, Search, dan Refresh ada di toolbar tabel. Role lain yang membuka halaman itu diarahkan ke dashboard.
- Halaman Job queues juga memakai header judul saja. Filter Queue ada di atas panel kartu ringkasan. Refresh dan Clear history ada di toolbar tabel Schedule.
- Daftar Users, Roles, User role scopes, Units, Tenants, Job queues, dan Logs punya garis bawah pada blok judul.
- Tombol tonal, outlined, flat, dan elevated punya garis tepi 1px di `_VButtons.scss`.
- Toggle **All / Trashed** di Users, Units, dan Tenants bersudut 8px. Ketebalan border dan teks mengikuti tombol template (`thin`, capitalize, letter-spacing 0), bukan garis 1px pada tombol lain. Tombol **All** tidak memakai icon. Tombol **Trashed** tetap memakai `mdi-delete-outline`. Tombol yang sedang dipilih menampilkan loading selama daftar dimuat ulang.
- Filter daftar user adalah tombol ikon. Panel **Filters** berisi Status dan Roles, langsung diterapkan, plus **Reset**.
- Dashboard `/dashboards/dashboard` menampilkan kartu konteks: nama aplikasi dan versi, akun yang masuk dengan Sign out, lalu Date, Day, dan Time (WIB) zona Jakarta. Widget template tidak ditampilkan. Auth Snapshot tetap ada saat development.
- Login password dan login Google membuka keanggotaan terawal yang sudah punya role. Bila tenant pertama sudah punya role, tenant itu yang dibuka. Chip tenant aktif bisa diklik dan menampilkan ikon link `mdi-open-in-new` di dalam lingkaran penuh, menempel di tepi kanan badge dengan jarak dari nama tenant. Klik itu membuka dialog **Switch tenant**: lebar 920, header primary dengan tombol tutup, kolom cari plus tombol **Search**, tabel compact dengan hover dan 10 baris per halaman, kolom pertama tombol **Switch** berwarna `darkgreen` tonal dengan ikon `mdi-swap-horizontal`, sama seperti **Move tenant**, tenant aktif tetap tampil di urutan pertama dengan tanda **Current** dan tidak bisa dipilih. Daftar memakai `authMyTenants`. Non-superadmin hanya melihat keanggotaan yang sudah punya role. Superadmin tetap melihat semua tenant. Drawer Settings tidak lagi berisi pemilih tenant.
- Akun yang sudah login tanpa role aktif tidak masuk dashboard. Setelah login password, login Google, atau selesai profil Google, `activeRoleCode` kosong mengarah ke `/auth/no-role`. Middleware `auth` mengirim kunjungan berikutnya ke halaman yang sama bila `usersMe.activeRoleCode` kosong atau role itu sudah tidak ada di `usersMe.roles`. Halaman itu memakai layout login, copy English, tanpa kode error. **Back to Login** mengeluarkan sesi dan menampilkan loading pada tombol itu. Onboarding Google tetap ke `/auth/complete-google-profile` lebih dulu. Bila role pada tenant aktif dicabut sampai kosong, sesi yang masih berlaku menampilkan halaman itu sampai user login kembali atau token habis.
- Header aplikasi: tanpa kotak cari, chip Development, chip role aktif, chip tenant aktif (outlined, warna info, tanpa huruf besar, bisa diklik, ikon link `mdi-open-in-new` di dalam lingkaran penuh, menempel di tepi kanan badge dengan jarak dari nama tenant), chip Impersonating, menu profil, dan lonceng notifikasi. Di bawah 960px baris chip desktop, lonceng, dan avatar disembunyikan. Peran, tenant, Impersonating, lonceng, dan avatar tampil di menu titik tiga. Settings tetap di header dan tidak diulang di menu itu. Panel menu titik tiga, menu profil, dan menu notifikasi sejajar dengan bilah header. Panel titik tiga terbuka 8px di bawah header. Menu profil dan notifikasi terbuka di bawah panel titik tiga, berjarak 8px, tanpa menutup baris ikon. Menu profil menampilkan nama tenant aktif dan tidak menampilkan alamat tenant. Chip peran, tenant, dan Impersonating di menu itu tetap badge lengkap, sama seperti header desktop, termasuk tanda buka pada chip tenant, ditumpuk di kanan atas panel. Lonceng dan avatar ada bersama di kanan baris bawahnya. Lonceng memakai `variant="text"`, sama seperti lonceng header desktop, tanpa border. Salinan lonceng di menu itu berada di luar toolbar, jadi variant itu tetap ditulis eksplisit. Tombol tutup menu profil memakai `mdi-close` pada tombol tonal bulat. Border 1px dari chrome tonal di bagian 0a adalah satu-satunya garis pada tombol itu. Jangan menambah ikon tutup yang sudah berbentuk lingkaran. Penempatan panel mengikuti `plugins/mobile-header-popups.client.ts`. CSS Spike `.v-menu.mobile_popup` masih memakai max-width 92%, atau 96% mulai 767px, jadi penyelarasan ke tepi header tidak boleh hanya mengandalkan CSS itu. Chip Development hanya di desktop. Logo mobile menampilkan nama aplikasi penuh. Pembungkus sembunyi dan `d-flex` dipisah, karena `d-flex` memakai `display: flex !important` dan menimpa `hidden-sm-and-down`. Lonceng mendaftar ke poller bersama untuk memuat `notificationsCountUnread` setiap 30 detik. Klik item membuka `actionPath`. Surat masuk membuka `/messages?thread=…`. Footer lonceng selalu menampilkan **See all notifications**, termasuk saat daftar kosong, dan membuka `/notifications`. Sidebar **Home** memuat Dashboard, Messages, lalu Notifications. Setiap item sidebar vertikal tetap memakai warna hover sendiri. Hover dan item aktif menampilkan sapuan 12% dari warna tema itu, dengan animasi lebar 0,4 detik. **Tenants** memakai `purple`. Tema terang memakai `#9c6ade`. Tema gelap memakai `#b794f4`. Sapuan dan warna ikon diambil dari `--v-theme-purple` di `assets/scss/layout/_sidebar.scss`.
- Halaman `/messages` menampilkan Mail dan Draft dalam dua panel. Satu baris Mail adalah satu conversation untuk satu lawan bicara dan satu subject. Subject yang berbeda ke orang yang sama membuat baris baru. Mail menggabungkan surat masuk dan terkirim. Header kartu hanya judul dan subtitle. Di desktop Search dan Compose rata kanan. Di bawah 960px Search memenuhi lebar panel, dan Compose tetap di kanan baris berikutnya. Mail dan Draft ada di atas container daftar thread, rata kiri. Compose ada di kanan Search, dengan gaya yang sama seperti Create Record: success tonal, compact, tinggi 40, dan ikon `mdi-plus`. Daftar kiri memuat 25 thread, lalu menambah 25 lagi saat digulir ke bawah. Waktu pada baris daftar ada di baris sendiri di bawah subject, rata kiri, dan lebih kecil dari subject. Isi pesan terakhir tidak ditampilkan pada baris. Nama tenant tidak ditampilkan pada baris. Badge jumlah pesan belum dibaca tidak ditampilkan. Nama pada baris yang belum dibaca tetap tebal. Subject memakai lebar penuh di samping avatar. Subject berjarak 5px di bawah nama lawan bicara. Baris yang di-hover atau diklik memakai sapuan warna info dan animasi lebar 0,4 detik, sama seperti item menu Units. Animasi klik memakai sapuan itu. Kontainer daftar tetap memakai radius 8px. Barisnya bersudut siku. Tiap baris memakai padding 16px di atas dan di bawah. Tidak ada Rows, Previous, atau Next. Ganti folder atau pencarian mulai lagi dari 25 pertama. Messages mendaftar ke poller bersama setiap 15 detik, menyegarkan 25 pertama, dan menggabungkannya tanpa mengembalikan gulir. Polling itu tidak menampilkan overlay pindah halaman, spinner kanan atas, progress bar daftar, atau tulisan **Loading conversation...**. **Compose**, **Mail**, **Draft**, dan **Delete draft** menampilkan loading pada tombol itu. Sebelum percakapan dipilih, panel kanan menampilkan empty state dengan ikon surat, judul Select a message to read it, dan petunjuk memilih percakapan. Setelah dipilih, header panel kanan memakai gaya, padding, dan margin yang sama dengan header kartu utama: `pa-6 border-b`, judul `text-h4 font-weight-bold mb-1`, dan subtitle `text-subtitle-1 text-medium-emphasis mb-0`. Judulnya subject thread. Subtitlenya nama tenant percakapan itu. Panel balasan menimpa bagian bawah daftar surat. Di atas panel itu ada fade setinggi 56px yang mem-blur teks surat dan bergradasi ke permukaan panel, kelas `messages-reply-panel`. Daftar surat memakai padding bawah 75px, dan padding atas panel balasan lebih kecil, supaya surat terakhir tetap di atas fade itu. Setiap surat terkirim menampilkan pengirim, waktu, dan isi. Waktu di bawah nama pengirim memakai ukuran kecil yang sama dengan waktu pada baris daftar. Surat masuk yang belum dibaca tampil tertutup sebagai panel di tengah: judul **New message**, petunjuk **Open this letter to read the message.**, dan tombol pill success tonal **Open** dengan ikon `mdi-email-open-outline`. **Open** menampilkan isi dan lampiran, lalu menandai surat itu sudah dibaca. Membuka thread, termasuk saat polling sementara thread tetap terbuka, membiarkan surat yang belum dibaca tetap tertutup. Klik notifikasi surat membuka thread itu tanpa menandai surat sudah dibaca. Lampiran ada di akhir isi surat: ikon, nama file, dan ukuran. Klik lampiran membuka dialog preview dengan header primary dan nama file. PDF tampil di frame, JPEG dan PNG tampil sebagai gambar. Footer dialog berisi **Open in new tab** dan **Close**. JPEG dan PNG adalah lampiran. Compose dan edit draf adalah dialog di halaman itu, dengan To dan Subject. Penerima yang sudah dipilih tetap ada di daftar To. Teks field yang sama dengan nama penerima itu tidak mengosongkan daftar. Pencarian nama lengkap tetap mencocokkan nama depan dan nama belakang sekaligus. Footer dialog: paperclip, Send, Save draft, lalu Close. Lampiran dipilih lewat ikon paperclip di kiri tombol Send. Tombol Send pada balasan dan Compose memakai success tonal, plus `BrandTelegramIcon` dari `vue-tabler-icons` (`tabler:brand-telegram`). Balasan hanya berisi isi dan lampiran, tanpa subject. Isi balasan wajib di frontend; kosong menampilkan **Reply is required** pada field. Sukses memakai snackbar kanan atas seperti halaman lain. Gagal muat, buka, simpan, kirim, dan hapus memakai snackbar error kanan atas, dengan pesan server sebagai deskripsi. Halaman dan dialog compose tidak memakai `v-alert`. Validasi Compose ada di field. **To** kosong menampilkan **Recipient is required**. **Subject** kosong menampilkan **Subject is required**, dan **Message** kosong menampilkan **Message is required**. Error itu tampil saat field kehilangan fokus, lalu lagi saat **Send**. **Save draft** tetap boleh tanpa subject atau isi, tetapi **To** tetap wajib. Kirim hanya ke penerima tenant aktif. Mail menampilkan surat semua tenant milik akun. Nama tenant tidak ditampilkan pada baris daftar. Balas hanya bila tenant aktif sama dengan tenant surat. Jika `canReply` false, panel balasan menampilkan kotak di tengah: judul **Reply unavailable**, lalu petunjuk **You can still read this conversation, but can't send any reply.** Kotak itu memakai tata letak tengah, radius 12px, dan sapuan primary yang sama dengan surat tertutup. Tidak ada izin `messages.*`.
- Halaman `/notifications` menampilkan riwayat notifikasi sebagai item list, bukan tabel. Barisnya mengikuti daftar Messages: ikon surat, judul, isi, dan waktu. Kontainer daftar memakai radius 8px. Barisnya bersudut siku, dengan padding 16px di atas dan di bawah. Isi berjarak 5px di bawah judul. Waktu ada di baris sendiri di bawah isi, rata kiri, berjarak 4px dari isi, dan lebih kecil dari isi. Hover dan klik memakai sapuan warna info yang sama dengan daftar Messages. Judul yang belum dibaca tetap tebal, dan titik unread tetap tampil. Filter **All** dan **Unread**. Tombol filter yang dipilih menampilkan loading selama daftar dimuat ulang. Muatan pertama 10 baris, lalu **Load more** menambah 10 baris berikutnya. **Mark all as read** ada di halaman itu. Query-nya `notificationsFindAllPaginated`. Filter unread mengirim `unreadOnly: true`. Klik item mengikuti lonceng. Membuka halaman itu tidak menandai notifikasi sudah dibaca.
- Panel lonceng menampilkan judul, isi, dan waktu, dengan jarak yang sama seperti daftar di halaman `/notifications`. Tiap baris memakai padding 16px di atas dan di bawah. Isi berjarak 5px di bawah judul. Waktu menempel di bawah isi tanpa margin atas tambahan, dan rata kiri. Ukuran judul dan isi panel tetap lebih kecil: judul memakai `text-body-2`, isi memakai `text-caption`. Ukuran waktu sama dengan waktu pada daftar Messages: `0.6875rem`, line-height `1.2`, dan letter-spacing `0.02em`.
- Chip role aktif menampilkan nama role sesi. Popup **Select Role** membuka setelah dashboard bila kombinasi role dan unit lebih dari satu dan sesi bukan impersonate. Satu role dengan dua unit adalah dua pilihan. Menutup popup mempertahankan kombinasi pertama. Unit tampil di bawah nama role pada popup dan pada menu profil. Setiap pilihan adalah `v-list-item`, tanpa loading tombol. Ganti role memakai spinner di pojok kanan atas. **Logout** di menu profil menampilkan loading pada tombol itu.
- Chip Impersonating adalah chip tonal warning dengan ikon incognito. Tepi chip ada di `_VChip.scss`.
- Field disabled mempertahankan border, label, dan hint seperti field yang bisa diisi. Hanya nilainya yang tetap tipis. Username dan email pada update user, serta pada **Personal details** di `/account/profile`, memakai pola disabled ini.
- Card di dalam card halaman memakai `variant="outlined"`. Card halaman tetap `elevation="10"`. Bagian profil Account dan Security mengikuti ini. Jangan menaruh card `elevation="10"` lagi di dalamnya.
- Switch Active pada form unit adalah fieldset outlined 40px: label Active, sakelar inset, status Yes atau No.
- Pagination daftar tidak punya opsi All. Pilihan per halaman: 10, 25, 50, 100, 250. Backend menolak `limit` di atas 250.
- Code pada form unit dan tenant hanya boleh huruf, angka, titik, dan tanda hubung. Spasi ditolak. Aturan yang sama ada di input create dan update backend.
- Cache izin menu terikat pada user, role aktif, dan unit aktif di token. Logout dan ganti role membersihkan cache itu.
- Di bawah 960px, kartu halaman menjaga margin kiri dan kanan. Tabel tetap tabel dan bisa digeser horizontal, dengan kolom pertama menempel. Search tetap di depan tombol. Di desktop grup Search dan tombol rata kanan. Di Messages, Search dan Compose rata kanan di desktop. Mail dan Draft ada di atas container daftar thread, rata kiri. Di mobile Search memenuhi lebar panel, Compose tetap di kanan, dropdown Queue di Job queues dan File di Application logs juga memenuhi lebar isi kartu, dan toolbar tabel memakai padding 16px di samping serta 12px di atas dan bawah agar kontrol tidak menempel ke garis tabel. Jika ruang masih lega, tombol berlabel yang sudah punya ikon tetap menampilkan label, terutama jika hanya satu atau dua tombol. Label disembunyikan hanya jika tombol berlabel tidak muat di baris itu. Dialog mobile selebar layar tanpa margin luar. Chip role memakai `mdi-shield-account-outline`. Di menu titik tiga, chip peran, tenant, dan Impersonating tetap badge lengkap dan ditumpuk di kanan atas panel. Lonceng dan avatar ada bersama di kanan baris bawahnya. Settings tidak diulang di menu itu. Tombol tutup menu profil memakai satu border. Panel itu sejajar dengan header dan terbuka 8px di bawah header. Menu profil atau notifikasi terbuka 8px di bawah panel itu, tanpa overlap. Footer membungkus. Aturan lengkap ada di `UI-CONVENTIONS.md` bagian 0l.

### Belum dikerjakan

- Typecheck frontend pernah gagal karena modul `@rollup/rollup-darwin-arm64` tidak ada. Jangan menghapus `node_modules` untuk itu kecuali diminta.
- Perubahan sesi ini belum di-commit.

## 11) Lanjutan sesi 21 Desember 2026

Catatan ini untuk melanjutkan pekerjaan keesokan harinya. Perilaku yang sudah berlaku tetap di bagian 10 dan di dokumen aturan. Jangan commit kecuali diminta. Jangan jalankan seeder. Jangan hapus `node_modules`. Jangan ubah tanda tangan mutation yang dikunci: `usersImpersonate(targetUserId)`, `usersExitImpersonate`, `authSetActiveRole`, `rolesAssignPermissions`.

### Yang sudah diterapkan

- Jarak teks tengah pada daftar Messages, daftar `/notifications`, dan panel lonceng adalah 5px. Timestamp daftar Messages dan riwayat notifikasi tetap 4px. Timestamp panel lonceng margin atas 0.
- Ukuran timestamp panel lonceng sama dengan daftar Messages: `0.6875rem`, line-height `1.2`, letter-spacing `0.02em`. Judul dan isi panel tetap lebih kecil.
- Jika `canReply` false, panel balasan menampilkan kotak tengah **Reply unavailable** dan petunjuk **You can still read this conversation, but can't send any reply.**
- Subtitle header percakapan Messages adalah nama tenant percakapan itu. Daftar kiri tetap tidak menampilkan nama tenant.
- Validasi Compose ada di field. **Send** wajib **To**, **Subject**, dan **Message**. Error required tampil saat field kehilangan fokus. **Save draft** wajib **To**, subject dan isi boleh kosong.
- Superadmin bisa mengirim surat, tetapi tidak bisa menjadi penerima. Karena itu balasan ke Super Admin tertutup. Aturan itu belum diubah. Pemeriksaan 21 Desember 2026: thread **Pesan dari admin** adalah surat dari `superadmin` ke `arif.miftahul` di tenant CV. Aksa Cipta Mandiri.
- Form produk diselaraskan ke `FORM-UI-UX.md`. Compose memakai id `message-compose-form` dan **Send** sebagai submit. Field Compose dan Reply memakai `color="primary"`. Reply compact, dan isi lebih dari 10000 karakter ditolak di field. Personal details memakai id `profile-personal-details-form` dan **Save** sebagai submit. Atribut `required` pada Phone dihapus. Email create user maksimal 255 karakter. Password login minimal 6 karakter. Description unit tidak lagi dibatasi 10000 karakter di frontend. Halaman sisa template tidak diubah.
- Header mobile: baris chip desktop memakai `hidden-sm-and-down` dan `d-flex` pada elemen yang sama, sehingga chip tetap tampil di layar sempit dan mendorong settings, lonceng, avatar, serta menu titik tiga keluar dari header. Kelas sembunyi sekarang ada di pembungkus, dan `d-flex` ada di elemen dalam. Logo mobile tidak lagi memakai `w-40`, karena kelas itu di `_topbar.scss` memotong lebar menjadi 40px. Aturan itu dicatat di `UI-CONVENTIONS.md` bagian 0f.
- Tampilan di bawah 960px mengikuti `UI-CONVENTIONS.md` bagian 0l. Kartu dashboard memakai `minmax(0, 1fr)` agar margin kiri dan kanan tetap seimbang. Menu profil tidak lagi memakai lebar tetap 385px. Tabel tetap tabel dan bisa digeser horizontal; kolom pertama menempel. Search tetap di depan tombol. Di desktop grup itu rata kanan. Di Messages, Search dan Compose tetap di kanan, termasuk di mobile. Mail dan Draft ada di atas container daftar thread, rata kiri. Compose menampilkan label selama barisnya masih muat. Di mobile Search memenuhi lebar panel, dropdown Queue di Job queues dan File di Application logs juga memenuhi lebar isi kartu, tombol toolbar tetap di kanan selama masih ada label, dengan padding toolbar agar tidak menempel ke garis tabel. Jika semua tombol pada grup itu sudah ikon saja, grup itu pindah ke kiri. Jika ruang masih lega, tombol berlabel yang sudah punya ikon tetap menampilkan label, terutama jika hanya satu atau dua tombol. Dialog mobile selebar layar tanpa margin luar. Chip role memakai `mdi-shield-account-outline`. Di menu titik tiga, chip role, tenant, dan Impersonating tetap badge lengkap dan ditumpuk di kanan atas panel. Lonceng dan avatar ada bersama di kanan baris bawahnya. Settings tidak diulang di menu itu. Tombol tutup menu profil memakai satu border. Panel itu sejajar dengan header dan terbuka 8px di bawah header. Menu profil atau notifikasi terbuka 8px di bawah panel itu, tanpa overlap. Penempatan itu dijaga `plugins/mobile-header-popups.client.ts`, termasuk bila Vuetify menulis ulang posisi overlay. Footer membungkus, pagination menyembunyikan tombol halaman pertama dan terakhir, dan tab Assign permissions tetap bisa digeser. Pengembangan berikutnya mengikuti `UI-CONVENTIONS.md` bagian 0a, 0f, dan 0l.

### Cara lanjut

- Frontend lokal `http://localhost:8088`, GraphQL `http://localhost:3000/graphql`. Container: `appkerja-fe-dev`, `appkerja-be-app-dev`, `postgres-container`.
- Host tidak punya `bun` di PATH. Tes backend: `npx --yes bun@1.3.12 test` dari `web-be`.
- Verifikasi UI login dan halaman setelah masuk dicek di browser pada `http://localhost:8088`.
- Perubahan belum di-commit.

