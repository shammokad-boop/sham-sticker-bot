
import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  downloadMediaMessage
} from "@whiskeysockets/baileys";

import sharp from "sharp";
import pino from "pino";
import qrcode from "qrcode-terminal";

const logger = pino({ level: "silent" });

async function startBot() {
  const { state, saveCreds } =
    await useMultiFileAuthState("./session");

  const sock = makeWASocket({
    auth: state,
    logger,
    browser: ["SHAM STICKER BOT", "Chrome", "1.0"]
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", ({ connection, qr, lastDisconnect }) => {
    if (qr) {
      console.log("SCAN QR WHATSAPP:");
      qrcode.generate(qr, { small: true });
    }

    if (connection === "open") {
      console.log("SHAM STICKER BOT ONLINE!");
    }

    if (connection === "close") {
      const code = lastDisconnect?.error?.output?.statusCode;

      if (code !== DisconnectReason.loggedOut) {
        setTimeout(startBot, 3000);
      } else {
        console.log("Login WhatsApp terputus. Hubungkan ulang.");
      }
    }
  });

  sock.ev.on("messages.upsert", async ({ messages }) => {
    const msg = messages[0];

    if (!msg?.message || msg.key.fromMe) return;

    const jid = msg.key.remoteJid;
    if (!jid || jid === "status@broadcast") return;

    const content = msg.message;
    const text =
      content.conversation ||
      content.extendedTextMessage?.text || "";

    try {
      if (text.trim() === "!menu") {
        await sock.sendMessage(jid, {
          text: `🔥 SHAM STICKER BOT

📸 Kirim foto = Jadi stiker
!menu = Menu bot
!ping = Cek bot
!help = Bantuan

Created by SHAM`
        });
        return;
      }

      if (text.trim() === "!ping") {
        await sock.sendMessage(jid, {
          text: "PONG! 🟢 SHAM BOT ONLINE!"
        });
        return;
      }

      if (content.imageMessage) {
        await sock.sendMessage(jid, {
          text: "⏳ Sedang membuat stiker..."
        });

        const buffer = await downloadMediaMessage(
          msg,
          "buffer",
          {},
          { logger }
        );

        const sticker = await sharp(buffer)
          .rotate()
          .resize(512, 512, {
            fit: "inside",
            withoutEnlargement: false
          })
          .webp({ quality: 85 })
          .toBuffer();

        await sock.sendMessage(
          jid,
          { sticker },
          { quoted: msg }
        );
      }

    } catch (error) {
      console.error("ERROR:", error.message);

      await sock.sendMessage(jid, {
        text: "❌ Gagal membuat stiker. Coba foto lain."
      });
    }
  });
}

startBot().catch(console.error);
          
