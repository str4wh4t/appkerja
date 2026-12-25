# Email Transaksional

## Cakupan

Alur email yang tersedia saat ini mencakup aktivasi akun, verifikasi alamat email, serta reset password. Aktivasi akun bukan invitation; invitation akan menjadi alur terpisah bila fitur undangan tenant/user ditambahkan. Messages dan Notifications internal belum mengirim email.

Backend memasukkan email transaksi ke antrean BullMQ `email-delivery`. Worker mengirim email melalui SMTP dengan Nodemailer di background dan mencoba ulang pengiriman sampai tiga kali dengan exponential backoff. Payload queue hanya berisi `userId` dan tujuan email; token aksi dibuat oleh worker dan tidak disimpan di Redis. Development memakai satu container MailHog bersama di luar Compose project; production memakai host dan kredensial SMTP dari `.env`. Jangan menyimpan kredensial provider di source control.

## Menjalankan MailHog

Jalankan sekali dari root monorepo:

```bash
./scripts/start-mailhog.sh
```

Script menjalankan satu perintah `docker run` untuk container `mailhog-shared` dengan alias network `mailhog`. Network `app-bridge` harus sudah tersedia. Image `minidocks/mailhog` mendukung `linux/arm64` dan `linux/amd64`. Kotak masuk tersedia di `http://localhost:8025`. SMTP memakai port `1025`; semua container di `app-bridge` dapat memakai `SMTP_HOST=mailhog` dan `SMTP_PORT=1025`. Host dapat memakai `localhost:1025`.

Container shared tidak dimulai atau dihentikan oleh Compose tiap project. Jalankan script sebelum service aplikasi yang perlu mengirim email. Untuk menghentikannya gunakan `docker stop mailhog-shared`; untuk menghapusnya gunakan `docker rm -f mailhog-shared`.

Permintaan reset password publik tetap memberi respons generik setelah job diterima queue, tanpa menunggu SMTP. Pembuatan user tidak mengirim email aktivasi otomatis. Admin mengirimkannya dari detail user melalui **Send Activation**; setelah pengiriman SMTP berhasil, tombol menjadi **Resend Activation**. Reset password admin dan aktivasi mengonfirmasi bahwa job sudah masuk antrean; UI menyebut status itu sebagai **queued for delivery**. Worker memeriksa kembali user aktif dan status verifikasi sebelum membuat token serta mengirim email.

Atur `FRONTEND_URL` ke origin frontend. Link email menggunakan route berikut:

- `/auth/activate-account?token=…` (mutation `authActivateAccount`)
- `/auth/verify-email?token=…`
- `/auth/reset-password?token=…`

## Aturan keamanan

- Database hanya menyimpan hash SHA-256 token email. Token acak, sekali pakai, memiliki masa berlaku, dan token lama untuk user serta tujuan yang sama diganti saat token baru dibuat.
- Respons permintaan reset password dibuat generik agar pemanggil tidak bisa memastikan apakah suatu email terdaftar.
- User yang dibuat admin tidak menerima aktivasi otomatis. Backend menyimpan password acak yang tidak diketahui siapa pun sampai user menetapkan password pertamanya.
- Admin mengirim aktivasi manual melalui **Send Activation**; setelah SMTP menerima email, detail user memakai **Resend Activation** untuk pengiriman berikutnya.
- Tautan satu kali `/auth/activate-account` meminta user menetapkan dan mengonfirmasi password pertama. Penyelesaian aktivasi menyimpan password baru dan memverifikasi alamat email; login password tetap ditolak sebelum langkah ini selesai.
- Reset password oleh admin mengirim link reset; aplikasi tidak menetapkan password bersama atau password default dari environment.
- Email aktivasi hanya dikirim atas tindakan admin. `activationEmailSentAt` diisi setelah server SMTP menerima email; field ini menentukan apakah UI menampilkan **Send Activation** atau **Resend Activation**.
- Google SSO otomatis memverifikasi hanya jika Google mengirim `email_verified=true` dan alamat memakai Gmail atau domain Google Workspace yang cocok dengan klaim hosted domain. Alamat email pihak ketiga perlu verifikasi melalui aplikasi.
- Mutation email publik dan terautentikasi dibatasi. Nilai default dapat diatur melalui `EMAIL_PUBLIC_REQUEST_RATE_LIMIT_MAX`, `EMAIL_AUTHENTICATED_REQUEST_RATE_LIMIT_MAX`, dan `EMAIL_RATE_LIMIT_WINDOW_MS`. Request publik dihitung per IP; request terautentikasi per user. `EMAIL_TARGET_COOLDOWN_SECONDS` membatasi satu tujuan email per penerima melalui Redis untuk melindungi antrean dari permintaan berulang lintas user/IP. Tidak ada rate limit tambahan pada worker BullMQ. Bila Redis tidak tersedia, endpoint throttling tetap berlaku dan BullMQ tetap membutuhkan Redis untuk menerima job. Jangan mencatat token mentah, kredensial SMTP, atau link reset lengkap ke log.
- Mutation SEO `blogPostsGenerateSeo` dan `blogPagesGenerateSeo` dibatasi per user/per mutation melalui `AI_CALL_RATE_LIMIT_MAX` (default 10) dan `AI_CALL_RATE_LIMIT_WINDOW_MS` (default 60000 ms), selain tetap memerlukan permission `ai.call`.

## Template email

Email transaksional memakai layout bermerek sesuai `APP_NAME`, CSS inline agar kompatibel dengan email client, versi plain text, tombol aksi, dan link cadangan. Pesan mencantumkan tujuan link, masa berlaku, serta langkah yang perlu diambil bila penerima tidak meminta email tersebut.

## Konfigurasi

`APP_NAME` mengatur nama aplikasi yang tampil di subjek, isi email, dan nama pengirim. `EMAIL_FROM` mengatur alamat pengirim; nama tampilannya selalu mengikuti `APP_NAME`. `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `FRONTEND_URL`, dan `EMAIL_ACTION_TOKEN_TTL_MINUTES` mengatur pengiriman dan link. Container backend development memakai `SMTP_HOST=mailhog`, `SMTP_PORT=1025`, dan `SMTP_SECURE=false` melalui konfigurasi Compose. Jika backend berjalan langsung di host, gunakan `SMTP_HOST=localhost`. Di production, ganti `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, dan `SMTP_PASSWORD` sesuai kredensial SMTP provider seperti Brevo.

## Provisioning tenant

Undangan owner tenant dan provisioning RBAC khusus tenant tetap menjadi pekerjaan lanjutan. Pembuatan tenant tidak boleh bergantung pada password default bersama.
