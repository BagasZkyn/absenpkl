import { google } from 'googleapis';

// --- Konfigurasi Awal ---
const SPREADSHEET_ID = process.env.GOOGLE_SHEET_ID;
const SHEET_NAME = process.env.GOOGLE_SHEET_NAME;

// Objek untuk memetakan nama kolom di sheet ke properti di objek user
// Ini akan diganti dengan file konfigurasi nanti
const COLUMN_MAPPING = {
    NAMA: 0,
    EMAIL: 1,
    PASSWORD: 2,
    QR_CODE: 3,
    CRON_MASUK_ID: 4,
    CRON_PULANG_ID: 5,
    CRON_API_KEY: 6,
    JAM_MASUK: 7,
    STATUS_MASUK: 8,
    JAM_PULANG: 9,
    STATUS_PULANG: 10
};

// Fungsi untuk otentikasi dan mendapatkan instance Google Sheets
async function getSheetsInstance() {
    const clientEmail = process.env.GOOGLE_CLIENT_EMAIL;
    const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n');
    const projectId = process.env.GOOGLE_PROJECT_ID;

    if (!clientEmail || !privateKey || !projectId || !SPREADSHEET_ID || !SHEET_NAME) {
        throw new Error("Variabel lingkungan untuk Google Sheets tidak lengkap.");
    }

    const auth = new google.auth.GoogleAuth({
        credentials: {
            client_email: clientEmail,
            project_id: projectId,
            private_key: privateKey,
        },
        scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });

    return google.sheets({ version: 'v4', auth });
}

/**
 * Mengambil semua data pengguna dari Google Sheet.
 * @returns {Promise<Array<Object>>} Array of user objects.
 */
export async function getUsersFromSheet() {
    try {
        const sheets = await getSheetsInstance();
        const range = `${SHEET_NAME}!A2:K`; // Asumsi data dari kolom A sampai K

        const response = await sheets.spreadsheets.values.get({
            spreadsheetId: SPREADSHEET_ID,
            range: range,
        });

        const rows = response.data.values;
        if (!rows || rows.length === 0) {
            console.log('Tidak ada data pengguna ditemukan di sheet.');
            return [];
        }

        const users = rows.map((row, index) => ({
            rowIndex: index + 2, // +2 karena sheet 1-indexed dan kita skip header
            nama: row[COLUMN_MAPPING.NAMA],
            email: row[COLUMN_MAPPING.EMAIL],
            password: row[COLUMN_MAPPING.PASSWORD],
            qrcode: row[COLUMN_MAPPING.QR_CODE],
            cron: {
                masuk: { jobId: row[COLUMN_MAPPING.CRON_MASUK_ID] },
                pulang: { jobId: row[COLUMN_MAPPING.CRON_PULANG_ID] },
                apiKey: row[COLUMN_MAPPING.CRON_API_KEY]
            }
        }));

        return users.filter(user => user.nama && user.email); // Filter baris kosong
    } catch (error) {
        console.error('Error saat mengambil data dari Google Sheet:', error.message);
        throw new Error('Gagal mengambil data pengguna dari Google Sheet.');
    }
}

/**
 * Mengupdate status absensi di Google Sheet untuk baris tertentu.
 * @param {number} rowIndex - Index baris yang akan diupdate.
 * @param {string} time - Waktu absensi (e.g., '07:00:00').
 * @param {string} type - Jenis absensi ('Masuk' or 'Pulang').
 */
export async function updateAbsenStatus(rowIndex, time, type) {
    try {
        const sheets = await getSheetsInstance();

        let timeColumn, statusColumn;
        if (type === 'Masuk') {
            timeColumn = String.fromCharCode(65 + COLUMN_MAPPING.JAM_MASUK);
            statusColumn = String.fromCharCode(65 + COLUMN_MAPPING.STATUS_MASUK);
        } else if (type === 'Pulang') {
            timeColumn = String.fromCharCode(65 + COLUMN_MAPPING.JAM_PULANG);
            statusColumn = String.fromCharCode(65 + COLUMN_MAPPING.STATUS_PULANG);
        } else {
            throw new Error("Jenis absen tidak valid. Gunakan 'Masuk' atau 'Pulang'.");
        }

        // Update waktu absensi
        await sheets.spreadsheets.values.update({
            spreadsheetId: SPREADSHEET_ID,
            range: `${SHEET_NAME}!${timeColumn}${rowIndex}`,
            valueInputOption: 'USER_ENTERED',
            resource: { values: [[time]] },
        });

        // Update status menjadi "Sudah"
        await sheets.spreadsheets.values.update({
            spreadsheetId: SPREADSHEET_ID,
            range: `${SHEET_NAME}!${statusColumn}${rowIndex}`,
            valueInputOption: 'USER_ENTERED',
            resource: { values: [['Sudah']] },
        });

        console.log(`Sheet berhasil diupdate untuk baris ${rowIndex}, Absen ${type} pukul ${time}`);
        return true;
    } catch (error) {
        console.error(`Error saat update Google Sheet untuk baris ${rowIndex}:`, error.message);
        return false;
    }
}
