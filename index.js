const express = require('express');
const bodyParser = require('body-parser');
const TelegramBot = require('node-telegram-bot-api');

// --- KONFIGURASI ---
// Ambil "secret" dari Environment Variables di Vercel, bukan di hardcode.
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const SAWERIA_STREAM_KEY = process.env.SAWERIA_STREAM_KEY;
const ADMIN_CHAT_ID = process.env.ADMIN_CHAT_ID;
const SAWERIA_ACCOUNT_NAME = process.env.SAWERIA_ACCOUNT_NAME; // Misal: "myusername"

// Pastikan semua variabel ada
if (!TELEGRAM_BOT_TOKEN || !SAWERIA_STREAM_KEY || !ADMIN_CHAT_ID || !SAWERIA_ACCOUNT_NAME) {
  console.error("FATAL ERROR: Pastikan semua Environment Variables (TELEGRAM_BOT_TOKEN, SAWERIA_STREAM_KEY, ADMIN_CHAT_ID, SAWERIA_ACCOUNT_NAME) sudah di-set di Vercel.");
  // In a serverless environment, we can't easily process.exit(1), but we can log the error.
}

// Definisikan produk Anda berdasarkan harga
const products = {
    10000: 'Paket Basic',
    25000: 'Paket Premium'
};
// --------------------

const bot = new TelegramBot(TELEGRAM_BOT_TOKEN);
const app = express();
app.use(bodyParser.json());

// Endpoint untuk menerima webhook dari Saweria
app.post('/api/saweria-webhook', (req, res) => {
    const signature = req.headers['x-saweria-signature'];

    if (signature !== SAWERIA_STREAM_KEY) {
        console.warn('Signature webhook tidak valid!');
        return res.status(401).send('Unauthorized');
    }

    const paymentData = req.body;
    const { amount_raw, message } = paymentData;
    const donatorName = paymentData.donator || 'Seseorang';
    const targetChatId = message;

    console.log(`Webhook diterima: User ${targetChatId} membayar Rp ${amount_raw}`);

    const productName = products[amount_raw];

    if (productName) {
        const successMessage = `✅ Pembayaran berhasil! Anda telah membeli **${productName}** seharga Rp ${amount_raw.toLocaleString('id-ID')}.\n\nTerima kasih!`;
        if (targetChatId) {
            bot.sendMessage(targetChatId, successMessage, { parse_mode: 'Markdown' });
        }
    } else {
        const donationMessage = `🙏 Terima kasih atas donasi Anda sebesar Rp ${amount_raw.toLocaleString('id-ID')}! Kami sangat menghargainya.`;
        if (targetChatId) {
            bot.sendMessage(targetChatId, donationMessage);
        }
    }
    
    const adminNotif = `🔔 Notifikasi Pembayaran\nDari: ${donatorName} (User ID: ${targetChatId})\nJumlah: Rp ${amount_raw.toLocaleString('id-ID')}\nStatus: ${productName ? `Pembelian ${productName}` : 'Donasi'}`;
    bot.sendMessage(ADMIN_CHAT_ID, adminNotif);

    res.status(200).send('Webhook processed successfully');
});

// Endpoint untuk bot telegram webhook (bukan polling)
app.post(`/api/bot${TELEGRAM_BOT_TOKEN}`, (req, res) => {
    bot.processUpdate(req.body);
    res.sendStatus(200);
});

// Command untuk user memulai pembelian
// Ini perlu di-set via BotFather atau diproses di webhook
bot.onText(///start/, (msg) => {
    handleBeli(msg);
});

bot.onText(///beli/, (msg) => {
    handleBeli(msg);
});

function handleBeli(msg) {
    const chatId = msg.chat.id;
    const response = `Silakan pilih paket Anda dengan melakukan pembayaran ke link di bawah. **PENTING: Jangan ubah isian pesan!**\n\n➡️ **Paket Basic (Rp 10.000)**\n[https://saweria.co/${SAWERIA_ACCOUNT_NAME}?amount=10000&message=${chatId}](https://saweria.co/${SAWERIA_ACCOUNT_NAME}?amount=10000&message=${chatId})\n\n➡️ **Paket Premium (Rp 25.000)**\n[https://saweria.co/${SAWERIA_ACCOUNT_NAME}?amount=25000&message=${chatId}](https://saweria.co/${SAWERIA_ACCOUNT_NAME}?amount=25000&message=${chatId})\n\nJika Anda ingin berdonasi dengan jumlah lain, cukup gunakan link utama kami.`;
    
    bot.sendMessage(chatId, response, { parse_mode: 'Markdown', disable_web_page_preview: true });
}


// Export aplikasi Express untuk Vercel
module.exports = app;
