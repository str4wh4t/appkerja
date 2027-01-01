# Mobile AppKerja — arah pengembangan

Dokumen ini mencatat rancangan yang disepakati, bukan fitur yang sudah tersedia.

## Platform dan arsitektur

- Ganti scaffold Flutter dengan Kotlin Multiplatform untuk Android dan iOS. Gunakan Compose Multiplatform dan Material 3 untuk UI bersama.
- Pisahkan entry point `androidApp` dan `iosApp` dari modul `shared`. Di dalam `shared`, kelompokkan kode berdasarkan fitur (`auth`, `dashboard`) dan kebutuhan bersama (navigasi, design system, jaringan, dan sesi). Pisahkan modul Gradle tambahan jika ada kebutuhan nyata seperti pemakaian ulang atau waktu build.
- Gunakan MVVM dengan alur data satu arah: layar Compose mengirim aksi, ViewModel menyediakan `UiState` lewat `StateFlow`, dan repository mengakses API atau penyimpanan. ViewModel dapat diuji dengan repository palsu. Tambahkan use case jika ada logika yang perlu dibagi atau dikoordinasikan lintas repository.
- Gunakan Apollo Kotlin untuk GraphQL `web-be`. Simpan refresh token lewat penyimpanan aman masing-masing platform. Backend tetap menentukan izin, tenant, role, dan unit aktif.
- Pusatkan warna, tipografi, bentuk, dan mode terang/gelap dalam tema. Gunakan splash native, spinner pada tombol, skeleton saat dashboard dimuat, dan Lottie seperlunya untuk transisi atau empty state tanpa menunda navigasi.

## Cakupan versi pertama

1. Splash memeriksa sesi. Login menerima username/email dan password; **Continue with Google** tersedia sejak versi pertama. Tidak ada layar daftar.
2. Google Sign-In memakai Credential Manager di Android dan SDK resmi Google Sign-In di iOS. Backend perlu menyediakan jalur autentikasi mobile untuk memvalidasi ID token Google dan menerbitkan sesi AppKerja dengan aturan tenant, role, dan onboarding yang sama. Alur Google browser untuk web tetap berjalan.
3. Jika sesi bertujuan `google_onboarding`, tampilkan **Lengkapi Profil**: nama depan, username, dan telepon wajib; nama belakang opsional. Pakai `authCompleteSsoOnboarding`, seperti `web-fe`. Sesi tanpa role menampilkan keadaan khusus, bukan dashboard.
4. **Lupa Password** membuka form email dengan tombol **Send Reset Link** dan **Back to Login**. Kirim lewat `authRequestPasswordReset` dan tampilkan konfirmasi generik. Pengguna menetapkan password baru di web lewat tautan email.
5. Dashboard membaca profil (`usersMe`), tenant aktif (`authActiveTenant`), dan notifikasi dari `web-be`.

Rujukan: [struktur proyek KMP](https://kotlinlang.org/docs/multiplatform/multiplatform-project-recommended-structure.html), [ViewModel bersama](https://kotlinlang.org/docs/multiplatform/compose-viewmodel.html), dan [kontrak Google SSO backend](../web-be/docs/GOOGLE-SSO-TENANT-LOGIN.md).
