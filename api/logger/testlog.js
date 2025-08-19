import fetch from 'node-fetch';
import { CookieJar } from 'tough-cookie';
import fetchCookie from 'fetch-cookie';
import { getUsersFromSheet } from '../utils/googleSheets.js';

const jar = new CookieJar();
const fetchWithCookies = fetchCookie(fetch, jar);

function getDateRange() {
  const today = new Date();
  const fiveDaysAgo = new Date(today);
  fiveDaysAgo.setDate(today.getDate() - 5);

  const format = (date) => {
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}-${month}-${year}`;
  };

  return {
    from: format(fiveDaysAgo),
    to: format(today)
  };
}

export default async function handler(req, res) {
  const { user: userQuery } = req.query;

  if (!userQuery) {
    return res.status(400).send('Parameter "user" tidak ditemukan.');
  }

  try {
    const allUsers = await getUsersFromSheet();
    // Cari user berdasarkan prefix email, sesuai dengan format di frontend lama
    const targetUser = allUsers.find(u => u.email.startsWith(userQuery + '@'));

    if (!targetUser) {
      return res.status(404).send('User tidak ditemukan di Google Sheet.');
    }

    const { email, password } = targetUser;

    // Login
    const loginRes = await fetchWithCookies('https://absenpkl.stmbksimo.com/sw-proses?action=login', {
      method: 'POST',
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
        'User-Agent': 'Mozilla/5.0',
        'Referer': 'https://absenpkl.stmbksimo.com/',
      },
      body: new URLSearchParams({ email, password })
    });

    const loginText = await loginRes.text();
    if (!loginText.toLowerCase().includes('success')) {
      return res.status(401).send('Login gagal. Cek kredensial di Google Sheet.');
    }

    // Ambil History
    const { from, to } = getDateRange();
    const historyRes = await fetchWithCookies('https://absenpkl.stmbksimo.com/sw-proses?action=history', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'X-Requested-With': 'XMLHttpRequest',
        'Referer': 'https://absenpkl.stmbksimo.com/history',
      },
      body: new URLSearchParams({ from, to })
    });

    const historyText = await historyRes.text();
    res.setHeader('Content-Type', 'text/html');
    res.status(200).send(historyText);

  } catch (err) {
    console.error(`Error saat mengambil history untuk user ${userQuery}:`, err.message);
    res.status(500).send('Terjadi kesalahan saat mengambil history.');
  }
}
