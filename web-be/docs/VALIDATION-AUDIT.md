# Audit validasi frontend dan backend

Audit statis terhadap form produk dan input/service backend pada 23 Desember 2026. Daftar ini adalah temuan yang memerlukan tindak lanjut, bukan jaminan bahwa seluruh jalur API telah terbukti aman. Verifikasi ulang kode, dampak pada data lama, dan perilaku API sebelum memperbaiki; jangan mengubah kontrak publik tanpa mempertimbangkan klien lain.

## Aturan pengembangan

- Backend adalah sumber penegakan aturan: validasi setiap input tak tepercaya dan aturan bisnis di DTO, service, atau keduanya, sebelum efek samping. Jangan mengandalkan frontend, atribut `accept`, atau error database.
- Frontend mencerminkan field wajib, normalisasi, format, batas, serta aturan create/update backend untuk umpan balik yang konsisten. Penolakan backend yang relevan tetap harus ditampilkan kepada pengguna.
- Uji jalur API langsung untuk nilai hilang, kosong, hanya spasi, batas dan di luar batas; uji create dan update serta jalur alternatif seperti multipart bila berlaku. Uji nilai valid dan pertahankan perilaku data lama yang memang didukung.
- Catat dan selesaikan perbedaan perhitungan panjang karakter, normalisasi, dan null versus field yang tidak dikirim. Jangan mengasumsikan validasi DTO cukup tanpa memeriksa service dan database.

## Temuan dan tindak lanjut

Keenam temuan di bawah telah ditangani: DTO backend menegakkan batas username dan nama, form folder mengikuti aturan backend, dan form Messages memuat batas lampiran dari query `messagesAttachmentLimits` yang membaca konfigurasi backend. Form menghitung lampiran draf yang sudah tersimpan. Backend tetap memvalidasi seluruh input dan file. Data lama tidak diubah; record yang nilainya tidak sesuai harus diperbaiki saat disimpan kembali.

1. **User create — username.** DTO kini mewajibkan 3–100 karakter dan pola yang sama dengan form: huruf, angka, titik, garis bawah, dan tanda hubung.
2. **Unit create/update — name.** DTO menolak string kosong atau hanya spasi dan membatasi panjang 100 karakter.
3. **Tenant create/update — name.** DTO menolak string kosong atau hanya spasi dan membatasi panjang 255 karakter.
4. **User create/update dan profil — lastName.** DTO membatasi nama belakang hingga 255 karakter; onboarding SSO sudah memiliki batasnya.
5. **Media Library — nama folder.** Form kini memeriksa batas 160 karakter, `.` / `..`, slash, backslash, dan karakter kontrol sesuai backend.
6. **Messages — lampiran.** Form memeriksa jumlah, MIME, dan ukuran berdasarkan batas backend, termasuk lampiran draf yang sudah tersimpan. Validasi backend tetap berlaku; jika batas tidak dapat dimuat, pemilihan lampiran ditolak dan pengguna dapat mencoba lagi.

## Area yang diperiksa

- Messages: setelah penyelarasan, Save Draft dan Send menolak subject atau isi kosong dan memakai batas yang sama di service; penerima juga diperiksa backend. Balasan menggunakan subject thread.
- Blog: service memvalidasi judul dan isi TipTap, termasuk isi kosong setelah ekstraksi teks. Kategori dan tag memvalidasi nama setelah trim; slug juga divalidasi backend. Perlu memeriksa ulang konsistensi batas dan normalisasi pada perubahan berikutnya.
- Blog post comments: backend memvalidasi tenant publik, post terbit yang tidak dihapus, `commentsEnabled`, honeypot, nama (200), email (255), isi (2000), induk approved pada post yang sama, dan batas kedalaman. Query publik tidak mengembalikan email atau IP. Form situs mengulang batas panjang untuk umpan balik; backend tetap menolak input tidak valid.
- Blog pages: backend memvalidasi title (200), slug (180 dan pola), isi TipTap (100000), metadata SEO (200/300), status, tanggal jadwal, parent tenant aktif, siklus hierarki, akses tenant, izin publish, dan konflik slug. Form memakai `v-form validate-on="input lazy"` untuk menampilkan validasi title, slug, dan isi di field sebelum mutation; batas SEO juga dibatasi pada input. Form menolak jadwal yang bukan tanggal masa depan. Backend dapat membuat slug dari title jika field slug tidak dikirim, sedangkan UI selalu membuat dan meminta slug. Parent validity, siklus, izin publish, dan konflik slug bergantung pada data/konteks saat request, sehingga tetap diperiksa backend dan error-nya ditampilkan pada form. Mutation multipart memakai validasi JPEG/JPG dan dimensi backend yang sama seperti blog.
- Unit dan tenant: format serta batas code ditetapkan di DTO create/update; scope dan relasi tetap divalidasi service.
- User dan autentikasi: aturan telepon, onboarding SSO, login, dan password memiliki validasi backend. Reset password dan aktivasi akun juga memeriksa kebijakan password yang sama di frontend sebelum mutation, sambil tetap mempertahankan validasi backend. `authorBio` pada create user, update user, dan profil sendiri opsional, di-trim, dan dibatasi 500 karakter; nilai kosong atau hanya spasi disimpan `null`. Query publik `usersFindPublicAuthorByUsername` memvalidasi `username` 3–100 karakter dengan pola huruf, angka, titik, garis bawah, dan tanda hubung, serta `tenantCode` 1–100 karakter. User yang dihapus atau tanpa post published pada tenant itu dikembalikan `null`.
- Blog post publik: `blogPostsFindPublicPublishedPaginated` memvalidasi `authorUsername` opsional dengan batas dan pola username yang sama.
- Pagination, permission, tenant scope, upload, dan file storage juga memiliki batas atau pemeriksaan backend. Audit ini bukan pengujian penetrasi atau pembuktian menyeluruh atas seluruh kombinasi input dan otorisasi.
