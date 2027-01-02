# Google SSO Tenant Login

Dokumen ini menjelaskan implementasi login Google SSO pada backend dengan konteks tenancy shared schema.

## Tujuan

- Mendukung login Google per tenant.
- Menjaga callback OAuth tetap statis (`/auth/google/callback`).
- Menghindari pengiriman access token/refresh token melalui URL redirect frontend.

## Endpoint

- `GET /auth/:tenantId/google`
  - Memulai OAuth Google dengan tenant context.
- `GET /auth/google`
  - Shortcut tanpa tenant explicit; backend fallback ke tenant default.
- `GET /auth/google/callback`
  - Callback statis dari Google.
- `POST /auth/google/exchange-code`
  - Menukar one-time code menjadi access token + refresh token.
- `POST /auth/exchange-code`
  - Alias endpoint exchange-code untuk kompatibilitas.
- `POST /auth/google/native`
  - Memvalidasi Google ID token dari SDK native Android/iOS dan langsung menerbitkan sesi BlackPearl. Tidak menggunakan callback, `state`, atau one-time code.

## Alur Login

1. Frontend memanggil `GET /auth/:tenantId/google`.
2. Backend memvalidasi tenant, lalu membuat `state` signed berisi:
   - `tenantId`
   - `nonce`
   - masa berlaku (`expiresIn`)
3. Backend redirect ke halaman login Google.
4. Google callback ke `GET /auth/google/callback` dengan `code` dan `state`.
5. Backend:
   - memverifikasi `state`,
   - menukar `code` ke token Google,
   - membaca profil user dari Google userinfo endpoint,
   - menentukan apakah Google berwenang memverifikasi alamat email (lihat kebijakan bersama di bawah),
   - sinkronisasi user lokal (`syncFromGoogle`),
   - akun yang baru dibuat mendapat membership `user_tenants` dan role `guest` pada tenant OAuth,
   - akun yang sudah terdaftar tidak mendapat membership atau role `guest` baru. Sesinya memakai keanggotaan terawal yang sudah punya role, lalu role paling awal di tenant itu. Pemilihan ini sama dengan login password.
   - akun non-superadmin tanpa tenant aktif yang valid ditolak dengan `We can't sign in to your account`.
6. Backend membuat one-time login code (single-use, TTL pendek).
7. Backend redirect ke frontend URL login dengan query:
   - `success=true`
   - `code=<one_time_code>`
   - `tenantId=<tenant_id>`
8. Frontend memanggil `POST /auth/google/exchange-code` untuk menukar code menjadi token aplikasi.

## Kontrak Native (Android/iOS)

- Kirim `POST /auth/google/native` lewat HTTPS dengan `Content-Type: application/json` dan body `{"idToken":"<Google ID token>"}` saja. Jangan kirim access token Google, authorization code, atau tenant selector. ID token dibatasi 8192 karakter.
- Respons `200` (`Cache-Control: no-store`) berisi `access_token`, `refresh_token`, `token_type`, `expires_in`, `sessionId`, `activeTenantId`, `activeRoleCode`, `activeUnitId`, `token_purpose`, serta `user` dengan `id`, `username`, `email`, `fullname`, `firstName`, `lastName`, dan `phone`. Untuk data profil lengkap, gunakan `usersMe` setelah memperoleh sesi penuh.
- `token_purpose` bernilai `google_onboarding` jika profil harus dilengkapi lewat `authCompleteSsoOnboarding`. Jika tidak, nilainya `null`. Sesi penuh dengan `activeRoleCode: null` tidak boleh masuk dashboard; token dapat dipakai untuk operasi yang diizinkan backend.
- `400` untuk body invalid, `401` untuk ID token invalid/tidak terverifikasi atau login yang ditolak oleh status akun/verifikasi email, `403` bila tautan akun ditolak, `429` bila melewati limit, dan `503` bila konfigurasi audience tidak tersedia atau invalid.
- Backend memakai Google Auth Library untuk memverifikasi tanda tangan, issuer, audience dan waktu token; token yang sudah kedaluwarsa ditolak. Kredensial atau error mentah verifier tidak dicatat.
- Konfigurasi `GOOGLE_NATIVE_CLIENT_IDS` dengan nilai `aud` Google OAuth yang sengaja dipakai oleh aplikasi, dipisah koma bila lebih dari satu. Pada Android, `setServerClientId` memakai client ID server (tipe Web application), bukan Android client ID; di iOS, gunakan konfigurasi server client ID yang sesuai. Nilai ini tidak diwarisi dari `GOOGLE_CLIENT_ID`. Jika deployment sengaja memakai client ID yang sama untuk browser dan native, ID token dengan audience itu juga memenuhi pemeriksaan audience native; gunakan client ID terpisah untuk membatasi penerimaan.
- Google ID token adalah kredensial bearer. Route ini tidak menerapkan challenge/nonce aplikasi atau penukaran sekali pakai; token yang masih valid bisa dipakai kembali. Jangan simpan atau catat ID token di klien/proxy. Rate limit per IP memakai `AUTH_LOGIN_RATE_LIMIT_MAX` dan `AUTH_RATE_LIMIT_WINDOW_MS` dengan bucket terpisah dari login password. Limit lokal per proses dan memakai IP yang dikenali Fastify, bukan header forwarding yang tidak dipercaya; terapkan limit tambahan di ingress bila satu IP frontend berbagi banyak klien atau API memiliki beberapa replika.

## Kebijakan Bersama Browser dan Native

- Identitas ditautkan terlebih dahulu melalui `sub` Google. Email dapat menautkan akun yang belum terhubung hanya bila `email_verified` benar dan alamatnya Gmail atau domain email cocok dengan `hd` (Google Workspace). Tautan `sub` yang sudah ada tidak dapat diganti melalui kecocokan email.
- Alamat pihak ketiga tidak dianggap terverifikasi oleh BlackPearl berdasarkan klaim Google saja. Akun baru dengan alamat tersebut harus mengikuti proses verifikasi email BlackPearl. Native juga mensyaratkan `email_verified` dari Google sebelum sinkronisasi.
- Akun Google baru dalam status `inactive` dapat memperoleh sesi terbatas untuk onboarding bila memenuhi syarat; akun nonaktif lainnya ditolak. Native menyelesaikan resolusi tenant default yang sama dengan `GET /auth/google`: akun baru memperoleh membership dan role `guest` di sana. Akun yang sudah ada tidak mendapat membership atau role baru; pemilihan tenant/role mengikuti login biasa.

## Keamanan

- Callback tenant context tidak diambil dari path callback, tetapi dari `state` signed.
- Access token dan refresh token tidak dikirim melalui URL redirect.
- One-time code bersifat:
  - sekali pakai (single-use),
  - berumur pendek (default 60 detik),
  - disimpan di Redis jika tersedia, fallback ke in-memory store jika Redis tidak aktif.

## Tenant Resolution

- `GET /auth/:tenantId/google` mencoba tenant berdasarkan nilai path.
- Jika tenant tidak ditemukan, backend fallback ke `DEFAULT_TENANT_CODE` (default: `default`).
- Jika tenant default juga tidak ada, request ditolak.

## Dependensi Data

- Tenant target harus ada dan tidak soft-deleted.
- Role `guest` harus tersedia di tabel `roles`.
- Sesi penuh mensyaratkan user aktif; akun Google `inactive` yang belum menyelesaikan profil memakai sesi onboarding.

## Konfigurasi Environment

Variabel yang dipakai:

- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GOOGLE_REDIRECT_URI`
- `GOOGLE_STATE_SECRET`
- `GOOGLE_STATE_EXPIRES_IN` (default `10m`)
- `GOOGLE_LOGIN_CODE_EXPIRES_IN_MS` (default `60000`)
- `GOOGLE_NATIVE_CLIENT_IDS` (default kosong; native nonaktif)
- `DEFAULT_TENANT_CODE` (default `default`)
- `FRONTEND_URL_LOGIN`

## Catatan Frontend

- Setelah menerima `code`, frontend harus segera menukar code ke backend.
- Setelah berhasil exchange, frontend disarankan membersihkan query URL (`history.replaceState`) agar code tidak tertinggal di browser history.
