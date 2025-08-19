import { getUsersFromSheet } from '../utils/googleSheets.js';

export default async function handler(req, res) {
  // Set CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET');

  try {
    const users = await getUsersFromSheet();

    // Sanitize user data before sending to the client
    const sanitizedUsers = users.map(user => ({
      name: user.nama,
      email: user.email,
      // The frontend needs a unique identifier for the user for the logger endpoint.
      // Using a slugified name or the email prefix would be good.
      endpoint: `/api/logger/testlog?user=${user.email.split('@')[0]}`,
      cron: {
        masuk: {
          jobId: user.cron.masuk.jobId
        },
        pulang: {
          jobId: user.cron.pulang.jobId
        },
        // The API key is the same for both cron jobs, so we can just pass it once.
        apiKey: user.cron.apiKey
      }
    }));

    res.status(200).json(sanitizedUsers);
  } catch (error) {
    console.error('Error in /api/users endpoint:', error.message);
    res.status(500).json({ error: 'Gagal mengambil data pengguna.' });
  }
}
