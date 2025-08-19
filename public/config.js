/**
 * KONFIGURASI STRUKTUR GOOGLE SHEET
 *
 * File ini mendeskripsikan struktur kolom yang diharapkan di Google Sheet Anda.
 * Pastikan urutan kolom di sheet Anda sesuai dengan yang didefinisikan di bawah ini.
 * Baris pertama (header) di sheet Anda harus cocok dengan nama-nama ini.
 *
 * NOTE: File ini hanya untuk dokumentasi dan panduan. Konfigurasi utama
 * untuk pemetaan kolom ada di backend (`api/utils/googleSheets.js`).
 */

const GoogleSheetConfig = {
  columns: [
    {
      name: "NAMA",
      description: "Nama lengkap siswa/pengguna. Akan ditampilkan di dashboard dan notifikasi."
    },
    {
      name: "EMAIL",
      description: "Email yang digunakan untuk login ke sistem absensi."
    },
    {
      name: "PASSWORD",
      description: "Password untuk akun sistem absensi."
    },
    {
      name: "QR_CODE",
      description: "Kode QR unik yang digunakan untuk proses absensi."
    },
    {
      name: "CRON_MASUK_ID",
      description: "ID dari cron-job.org untuk jadwal absensi MASUK."
    },
    {
      name: "CRON_PULANG_ID",
      description: "ID dari cron-job.org untuk jadwal absensi PULANG."
    },
    {
      name: "CRON_API_KEY",
      description: "API Key dari akun cron-job.org. (Biasanya sama untuk semua job)."
    },
    {
      name: "JAM_MASUK",
      description: "Diisi otomatis oleh sistem. Waktu absensi masuk terakhir."
    },
    {
      name: "STATUS_MASUK",
      description: "Diisi otomatis oleh sistem. Status absensi masuk (e.g., 'Sudah')."
    },
    {
      name: "JAM_PULANG",
      description: "Diisi otomatis oleh sistem. Waktu absensi pulang terakhir."
    },
    {
      name: "STATUS_PULANG",
      description: "Diisi otomatis oleh sistem. Status absensi pulang (e.g., 'Sudah')."
    }
  ]
};

// Contoh baris data:
// | NAMA        | EMAIL           | PASSWORD | QR_CODE              | CRON_MASUK_ID | CRON_PULANG_ID | CRON_API_KEY      | JAM_MASUK | STATUS_MASUK | JAM_PULANG | STATUS_PULANG |
// |-------------|-----------------|----------|----------------------|---------------|----------------|-------------------|-----------|--------------|------------|---------------|
// | John Doe    | john@example.com| 12345    | 2025/ABCD/SW2025-01-01| 1234567       | 1234568        | your_cron_api_key |           |              |            |               |
