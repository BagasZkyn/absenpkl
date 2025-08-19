import fetch from 'node-fetch';
import { CookieJar } from 'tough-cookie';
import fetchCookie from 'fetch-cookie';
import moment from 'moment-timezone';
import { getUsersFromSheet, updateAbsenStatus } from '../utils/googleSheets.js';

// --- Konfigurasi Notifikasi ---
const WHATSAPP_API_URL = process.env.WHATSAPP_API_URL;
const WHATSAPP_API_TOKEN = process.env.WHATSAPP_API_TOKEN;
const WHATSAPP_TARGET_GROUP = process.env.WHATSAPP_TARGET_GROUP; // e.g., '120363415349017222@g.us'

// Fungsi untuk mengecek apakah absen berhasil berdasarkan response
function isAbsenSuccessful(absenText) {
    const lowerText = absenText.toLowerCase();
    const failureConditions = ['error', 'gagal', 'invalid qr code', 'sudah melakukan absen', 'pulang belum diperbolehkan', 'qr code tidak valid', 'absen sudah dilakukan'];
    if (failureConditions.some(cond => lowerText.includes(cond))) {
        return false;
    }
    const successConditions = ['success', 'berhasil', 'sukses', 'absen tercatat'];
    if (successConditions.some(cond => lowerText.includes(cond))) {
        return true;
    }
    console.warn(`⚠️ Response absen tidak jelas: ${absenText}`);
    return false;
}

// Fungsi untuk mengirim notifikasi WhatsApp
async function sendWhatsAppNotification(message) {
    if (!WHATSAPP_API_URL || !WHATSAPP_TARGET_GROUP) {
        console.log('WhatsApp API URL atau Target Group tidak di-set, notifikasi dilewati.');
        return;
    }

    try {
        const authHeader = WHATSAPP_API_TOKEN ? `Bearer ${WHATSAPP_API_TOKEN}` : 'Basic ' + Buffer.from('admin:admin').toString('base64');

        await fetch(WHATSAPP_API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': authHeader
            },
            body: JSON.stringify({
                phone: WHATSAPP_TARGET_GROUP,
                message,
                reply_message_id: ''
            })
        });
        console.log('✅ Notifikasi WhatsApp terkirim.');
    } catch (waError) {
        console.error('❌ Gagal mengirim notifikasi WhatsApp:', waError.message || waError);
    }
}

// Fungsi untuk menjalankan proses absen untuk satu pengguna
async function processUser(user) {
    const { nama, email, password, qrcode, rowIndex } = user;
    console.log(`\n--- Memproses Absen untuk: ${nama} ---`);
    
    const jar = new CookieJar();
    const fetchWithCookies = fetchCookie(fetch, jar);

    try {
        // 1. Login
        console.log(`[${nama}] 🔐 Mencoba login...`);
        const loginRes = await fetchWithCookies('https://absenpkl.stmbksimo.com/sw-proses?action=login', {
            method: 'POST',
            headers: { 'X-Requested-With': 'XMLHttpRequest', 'User-Agent': 'Mozilla/5.0' },
            body: new URLSearchParams({ email, password })
        });
        const loginText = await loginRes.text();
        if (!loginText.toLowerCase().includes('success')) {
            throw new Error(`Login gagal. Respon: ${loginText}`);
        }
        console.log(`[${nama}] ✅ Login berhasil.`);

        // 2. Absen
        console.log(`[${nama}] 📝 Mencoba absen...`);
        const absenRes = await fetchWithCookies('https://absenpkl.stmbksimo.com/sw-proses?action=absent', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' },
            body: new URLSearchParams({ qrcode, latitude: '-7.530607277797366,110.58327667415142', radius: '2' })
        });
        const absenText = await absenRes.text();
        console.log(`[${nama}] 📋 Respon absen: ${absenText}`);

        // 3. Cek hasil dan update
        if (!isAbsenSuccessful(absenText)) {
            console.log(`[${nama}] ❌ Absen ditolak/gagal: ${absenText}`);
            return `[${nama}] Absen ditolak/gagal: ${absenText}`;
        }

        const waktu = moment().tz('Asia/Jakarta').format('HH:mm:ss');
        const jam = moment().tz('Asia/Jakarta').hour();
        const jenisAbsen = jam < 12 ? 'Masuk' : 'Pulang';

        console.log(`[${nama}] ✅ Absen berhasil! Mengupdate Google Sheet untuk absen ${jenisAbsen}...`);
        const sheetUpdateSuccess = await updateAbsenStatus(rowIndex, waktu, jenisAbsen);

        // 4. Kirim Notifikasi
        const message = `✅ *Absensi Berhasil*\n\n👤 *Nama* : ${nama}\n⏰ *Waktu* : ${waktu} WIB\n📌 *Status* : ${jenisAbsen}\n📊 *Google Sheet* : ${sheetUpdateSuccess ? 'Terupdate' : 'Gagal update'}\n\nRespon Server: ${absenText}`;
        await sendWhatsAppNotification(message);

        return `[${nama}] Absen ${jenisAbsen} berhasil pada ${waktu}. Sheet: ${sheetUpdateSuccess ? 'OK' : 'Gagal'}`;

    } catch (error) {
        console.error(`[${nama}] ❌ ERROR:`, error.message);
        return `[${nama}] Gagal: ${error.message}`;
    }
}

export default async function handler(req, res) {
    // Tambahkan perlindungan sederhana, misalnya dengan secret key di query
    if (process.env.CRON_SECRET && req.query.secret !== process.env.CRON_SECRET) {
        return res.status(401).send('Unauthorized');
    }

    try {
        console.log("🚀 Cron Job Absen Dimulai...");
        const users = await getUsersFromSheet();
        if (users.length === 0) {
            return res.status(200).send("Tidak ada pengguna untuk diproses.");
        }

        const results = [];
        for (const user of users) {
            // Hanya proses jika semua data penting ada
            if (user.email && user.password && user.qrcode) {
                const result = await processUser(user);
                results.push(result);
            } else {
                console.warn(`⚠️ Data tidak lengkap untuk pengguna: ${user.nama || 'Tanpa Nama'}. Dilewati.`);
                results.push(`[${user.nama || 'Tanpa Nama'}] Dilewati karena data tidak lengkap.`);
            }
        }

        console.log("\n🏁 Cron Job Absen Selesai.");
        res.status(200).json({ message: "Proses absen selesai.", results });

    } catch (err) {
        console.error("❌ ERROR SAAT PROSES ABSEN UTAMA:", err.message || err);
        res.status(500).send(`Terjadi kesalahan internal: ${err.message}`);
    }
}