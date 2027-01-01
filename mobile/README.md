# Mobile AppKerja

Aplikasi Kotlin Multiplatform untuk Android dan iOS. Backend tetap `web-be`; login Google memerlukan konfigurasi OAuth untuk aplikasi mobile.

## Menjalankan pengembangan

- **Android:** buka `mobile/` di Android Studio, gunakan JDK 17 atau yang kompatibel (JBR bawaan Android Studio bisa dipakai), lalu jalankan konfigurasi `androidApp`. Dari terminal dengan `JAVA_HOME` dan `ANDROID_HOME` yang sesuai, jalankan `./gradlew :androidApp:assembleDebug :shared:testDebugUnitTest`. Debug emulator memakai `http://10.0.2.2:3000` sebagai alamat backend.
- **iOS (minimum 17.2):** buka `iosApp/AppKerja.xcodeproj`, pilih skema `AppKerja`, lalu jalankan di simulator atau perangkat. Xcode membangun framework `Shared` lewat Gradle Wrapper dan mengunduh SDK Google melalui Swift Package Manager. Pastikan proses Xcode menemukan JDK dan Android SDK bila Gradle memerlukannya. Untuk build simulator dari terminal, biarkan signing aktif (`CODE_SIGN_IDENTITY=-` untuk ad hoc) agar uji sesi dapat memakai Keychain. Debug simulator memakai `http://localhost:3000`.
- Untuk perangkat fisik, gunakan alamat backend yang bisa diakses perangkat; alamat emulator di atas hanya berlaku pada simulator/emulator. Android membaca `API_BASE_URL` dari Gradle project property atau environment. Untuk iOS, gunakan `APPKERJA_API_SCHEME` dan `APPKERJA_API_HOST` di `iosApp/Config/Local.xcconfig`. Release kedua platform memerlukan URL HTTPS; jangan tambahkan `/graphql` di akhir alamat dasar.
- Siapkan backend sesuai [panduan `web-be`](../web-be/docs/README.md). Cek juga bahwa `FRONTEND_URL` menunjuk ke web yang dapat dibuka pengguna dari tautan email reset.

### Konfigurasi Google

- Android: buat klien OAuth Android untuk aplikasi `id.appkerja.mobile` dan fingerprint signing yang sesuai. Masukkan ID klien server OAuth ke `GOOGLE_SERVER_CLIENT_ID` (Gradle property atau environment).
- iOS: siapkan klien OAuth iOS untuk bundle ID dari proyek Xcode. Di `Local.xcconfig`, atur `GOOGLE_IOS_CLIENT_ID`, `GOOGLE_REVERSED_CLIENT_ID`, dan `GOOGLE_SERVER_CLIENT_ID`. Jangan tambahkan file konfigurasi lokal ini ke Git.
- Backend: masukkan ID klien server yang dipercaya ke `GOOGLE_NATIVE_CLIENT_IDS`. Secret OAuth tidak dimasukkan ke aplikasi. URL callback dan konfigurasi OAuth browser `web-fe` tetap terpisah.
- Jika iOS akan dipublikasikan di App Store umum, tinjau [aturan Login Services §4.8](https://developer.apple.com/app-store/review/guidelines/#sign-in-with-apple) untuk kebutuhan opsi login setara.

## Platform dan arsitektur

- Compose Multiplatform dan Material 3 menyediakan UI bersama; Flutter tidak digunakan.
- Pisahkan entry point `androidApp` dan `iosApp` dari modul `shared`. Di dalam `shared`, kelompokkan kode berdasarkan fitur (`auth`, `dashboard`) dan kebutuhan bersama (navigasi, design system, jaringan, dan sesi). Pisahkan modul Gradle tambahan jika ada kebutuhan nyata seperti pemakaian ulang atau waktu build.
- Gunakan MVVM dengan alur data satu arah: layar Compose mengirim aksi, ViewModel menyediakan `UiState` lewat `StateFlow`, dan repository mengakses API atau penyimpanan. ViewModel dapat diuji dengan repository palsu. Tambahkan use case jika ada logika yang perlu dibagi atau dikoordinasikan lintas repository.
- Gunakan Apollo Kotlin untuk GraphQL `web-be`. Simpan refresh token lewat penyimpanan aman masing-masing platform. Backend tetap menentukan izin, tenant, role, dan unit aktif.
- Pusatkan warna, tipografi, bentuk, dan mode terang/gelap dalam tema. Gunakan splash native, spinner pada tombol, skeleton saat dashboard dimuat, dan Lottie seperlunya untuk transisi atau empty state tanpa menunda navigasi.

## Cakupan versi pertama

1. Splash memeriksa sesi. Login menerima username/email dan password; **Continue with Google** tersedia sejak versi pertama. Tidak ada layar daftar.
2. Google Sign-In memakai Credential Manager di Android dan SDK resmi Google Sign-In di iOS. `POST /auth/google/native` memvalidasi ID token Google dan menerbitkan sesi AppKerja. Alur Google browser untuk web tetap terpisah.
3. Jika sesi bertujuan `google_onboarding`, tampilkan **Lengkapi Profil**: nama depan, username, dan telepon wajib; nama belakang opsional. Pakai `authCompleteSsoOnboarding`, seperti `web-fe`. Sesi tanpa role menampilkan keadaan khusus, bukan dashboard.
4. **Lupa Password** membuka form email dengan tombol **Send Reset Link** dan **Back to Login**. Kirim lewat `authRequestPasswordReset` dan tampilkan konfirmasi generik. Pengguna menetapkan password baru di web lewat tautan email.
5. Dashboard membaca profil (`usersMe`), tenant aktif (`authActiveTenant`), dan notifikasi dari `web-be`.

Operasi bersama ada di `shared/src/commonMain/graphql`. `schema.graphqls` adalah subset skema backend untuk operasi tersebut; saat kontrak berubah, validasi operasi terhadap `web-be/src/schema.gql` dan perbarui subsetnya.

Rujukan: [struktur proyek KMP](https://kotlinlang.org/docs/multiplatform/multiplatform-project-recommended-structure.html), [ViewModel bersama](https://kotlinlang.org/docs/multiplatform/compose-viewmodel.html), dan [kontrak Google SSO backend](../web-be/docs/GOOGLE-SSO-TENANT-LOGIN.md).

