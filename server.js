try {
  process.loadEnvFile();
} catch (error) {
  if (error.code !== "ENOENT") {
    throw error;
  }
}

const express = require("express");
const path = require("path");
const Database = require("better-sqlite3");

const app = express();
const PORT = process.env.PORT || 3000;

// اتصال به پایگاه داده
const dbPath = process.env.DB_PATH || path.join(__dirname, "contacts.db");
const db = new Database(dbPath);

db.pragma("journal_mode = WAL");

// ساخت جدول شماره‌های در انتظار ارسال
db.exec(`
  CREATE TABLE IF NOT EXISTS contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phone TEXT NOT NULL,
    created_at TEXT NOT NULL,
    attempts INTEGER DEFAULT 0,
    next_attempt_at INTEGER DEFAULT 0
  )
`);

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// تبدیل اعداد فارسی و عربی به انگلیسی
function normalizePhone(phone) {
  return phone
    .replace(/[۰-۹]/g, (digit) => "۰۱۲۳۴۵۶۷۸۹".indexOf(digit))
    .replace(/[٠-٩]/g, (digit) => "٠١٢٣٤٥٦٧٨٩".indexOf(digit))
    .trim();
}

// جلوگیری از اجرای هم‌زمان چند صف ارسال
let processingQueue = false;

// ارسال شماره‌های ذخیره‌شده به تلگرام
async function processQueue() {
  if (processingQueue) return;

  processingQueue = true;

  try {
    while (true) {
      const contact = db
        .prepare(
          `
        SELECT * FROM contacts
        WHERE next_attempt_at <= ?
        ORDER BY id ASC
        LIMIT 1
      `,
        )
        .get(Date.now());

      if (!contact) break;

      const botToken = process.env.BOT_TOKEN;
      const chatId = process.env.CHAT_ID;

      if (!botToken || !chatId) {
        console.log("Telegram settings are missing.");
        break;
      }

      try {
        const response = await fetch(
          `https://api.telegram.org/bot${botToken}/sendMessage`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              chat_id: chatId,
              text:
                "📩 شماره جدید با رضایت صاحب شماره دریافت شد:\n" +
                contact.phone,
            }),
            signal: AbortSignal.timeout(15000),
          },
        );

        const result = await response.json();

        if (!response.ok || !result.ok) {
          throw new Error(result.description || "Telegram error");
        }

        // ارسال موفق؛ حذف شماره از صف
        db.prepare("DELETE FROM contacts WHERE id = ?").run(contact.id);

        console.log("A queued message was sent successfully.");
      } catch (error) {
        // ارسال ناموفق؛ ذخیره برای تلاش مجدد
        const attempts = contact.attempts + 1;

        // فاصله تلاش مجدد: ۳۰ ثانیه تا حداکثر ۱۵ دقیقه
        const delay = Math.min(
          30000 * Math.pow(2, attempts - 1),
          15 * 60 * 1000,
        );

        db.prepare(
          `
          UPDATE contacts
          SET attempts = ?, next_attempt_at = ?
          WHERE id = ?
        `,
        ).run(attempts, Date.now() + delay, contact.id);

        console.log("Telegram unavailable. Message saved for retry.");
        break;
      }
    }
  } finally {
    processingQueue = false;
  }
}

// بررسی وضعیت سرور
app.get("/api/status", (req, res) => {
  res.json({
    success: true,
    message: "Server is running",
  });
});

// دریافت و ذخیره شماره
app.post("/api/contact", (req, res) => {
  try {
    const { phone, consent } = req.body || {};

    if (consent !== true) {
      return res.status(400).json({
        success: false,
        message: "رضایت ثبت نشده است.",
      });
    }

    if (typeof phone !== "string") {
      return res.status(400).json({
        success: false,
        message: "شماره معتبر نیست.",
      });
    }

    const cleanPhone = normalizePhone(phone);

    if (!/^09\d{9}$/.test(cleanPhone)) {
      return res.status(400).json({
        success: false,
        message: "شماره معتبر نیست.",
      });
    }

    // ابتدا ذخیره دائمی شماره
    db.prepare(
      `
      INSERT INTO contacts (phone, created_at, attempts, next_attempt_at)
      VALUES (?, ?, 0, ?)
    `,
    ).run(cleanPhone, new Date().toISOString(), Date.now());

    // شروع ارسال در پس‌زمینه
    processQueue().catch((error) => {
      console.error("Queue error:", error.message);
    });

    // تأیید فقط پس از ذخیره موفق
    return res.status(202).json({
      success: true,
      message: "اطلاعات با موفقیت ثبت شد.",
    });
  } catch (error) {
    console.error("Database error:", error.message);

    return res.status(500).json({
      success: false,
      message: "ثبت اطلاعات انجام نشد. لطفاً دوباره تلاش کنید.",
    });
  }
});

// تلاش مجدد خودکار هر ۳۰ ثانیه
setInterval(() => {
  processQueue().catch((error) => {
    console.error("Queue error:", error.message);
  });
}, 30000);

// شروع سرور
app.listen(PORT, () => {
  console.log("Server is running on port " + PORT);

  processQueue().catch((error) => {
    console.error("Queue error:", error.message);
  });
});
