# Audit validasi frontend dan backend

Audit statis terhadap form produk dan input/service backend pada 23 Desember 2026. Daftar ini adalah temuan yang memerlukan tindak lanjut, bukan jaminan bahwa seluruh jalur API telah terbukti aman. Verifikasi ulang kode, dampak pada data lama, dan perilaku API sebelum memperbaiki; jangan mengubah kontrak publik tanpa mempertimbangkan klien lain.

## Aturan pengembangan

- Backend adalah sumber penegakan aturan: validasi setiap input tak tepercaya dan aturan bisnis di DTO, service, atau keduanya, sebelum efek samping. Jangan mengandalkan frontend, atribut `accept`, atau error database.
- Frontend mencerminkan field wajib, normalisasi, format, batas, serta aturan create/update backend untuk umpan balik yang konsisten. Penolakan backend yang relevan tetap harus ditampilkan kepada pengguna.
- Uji jalur API langsung untuk nilai hilang, kosong, hanya spasi, batas dan di luar batas; uji create dan update serta jalur alternatif seperti multipart bila berlaku. Uji nilai valid dan pertahankan perilaku data lama yang memang didukung.
- Catat dan selesaikan perbedaan perhitungan panjang karakter, normalisasi, dan null versus field yang tidak dikirim. Jangan mengasumsikan validasi DTO cukup tanpa memeriksa service dan database.

## Temuan yang perlu ditindaklanjuti

1. **User create — username.** `web-fe/components/users/UserForm.vue` mewajibkan 3–100 karakter dan hanya huruf, angka, titik, garis bawah, atau tanda hubung. `UserCreateInput` hanya memakai `IsNotEmpty`, dan `UsersService.create` tidak menerapkan aturan tersebut. Kolom database membatasi 100 karakter, tetapi tidak membatasi panjang minimum atau pola. Periksa juga normalisasi dan kompatibilitas akun yang sudah ada.
2. **Unit create/update — name.** Form mewajibkan nama nonkosong setelah trim dan maksimal 100 karakter. `UnitCreateInput` memakai `IsNotEmpty`, yang tidak menolak string berisi spasi saja, sedangkan `UnitUpdateInput` menerima string kosong; service tidak memeriksa nama. Kolom database membatasi panjang 100 tetapi tidak menolak nama kosong atau hanya spasi.
3. **Tenant create/update — name.** Form mewajibkan nama nonkosong setelah trim. DTO create memakai `IsNotEmpty` tanpa menolak string yang hanya berisi spasi; DTO update menerima string kosong, dan service langsung menyimpan input. Kolom database tidak menolak nama kosong.
4. **User create/update dan profil — lastName.** Form membatasi nama belakang hingga 255 karakter setelah trim. DTO `UserCreateInput` dan `UsersOwnUpdateProfileInput` tidak memiliki batas panjang itu, dan service terkait tidak memeriksanya. Kolom `varchar(255)` menolak nilai berlebih, tetapi itu bukan validasi aplikasi atau pesan yang setara. Onboarding SSO sudah memiliki batasnya.
5. **Media Library — nama folder.** Backend menolak nama lebih dari 160 karakter, `.` / `..`, slash, backslash, serta karakter kontrol; form hanya memeriksa kosong dan slash/backslash. Selaraskan validasi frontend agar kesalahan dapat ditampilkan sebelum submit, dengan backend tetap sebagai penegak.
6. **Messages — lampiran.** Backend membatasi maksimal 10 lampiran dan memvalidasi jenis serta ukuran file. Form menggunakan filter pemilih file, tetapi perlu menampilkan validasi yang setara sebelum submit untuk jumlah, jenis, ukuran, dan lampiran yang sudah ada pada draf; `accept` bukan validasi. Pastikan batas ukuran mengikuti konfigurasi backend.

## Area yang diperiksa

- Messages: setelah penyelarasan, Save Draft dan Send menolak subject atau isi kosong dan memakai batas yang sama di service; penerima juga diperiksa backend. Balasan menggunakan subject thread.
- Blog: service memvalidasi judul dan isi TipTap, termasuk isi kosong setelah ekstraksi teks. Kategori dan tag memvalidasi nama setelah trim; slug juga divalidasi backend. Perlu memeriksa ulang konsistensi batas dan normalisasi pada perubahan berikutnya.
- Unit dan tenant: format serta batas code ditetapkan di DTO create/update; scope dan relasi tetap divalidasi service. Temuan name di atas tetap terbuka.
- User dan autentikasi: aturan telepon, onboarding SSO, login, dan password memiliki validasi backend; temuan username dan lastName di atas tetap terbuka.
- Pagination, permission, tenant scope, upload, dan file storage juga memiliki batas atau pemeriksaan backend. Audit ini bukan pengujian penetrasi atau pembuktian menyeluruh atas seluruh kombinasi input dan otorisasi.
