import TelegramBot from "node-telegram-bot-api";
import { networkInterfaces } from "os";

let bot = null;
let chatIds = new Set();
let latestReadings = { temp: "25.0", moist: "60", ec: "1.5" };
let sendCommand = null;
let monitoringActive = true;

export function initBot(token, sendCmdFn) {
  sendCommand = sendCmdFn;
  bot = new TelegramBot(token, { polling: true });

  bot.onText(/\/start/, (msg) => {
    chatIds.add(msg.chat.id);
    bot.sendMessage(msg.chat.id,
      "🌿 *حارس المزرعة*\n\n" +
      "✓ تم تفعيل التنبيهات والتقارير\n\n" +
      "*الأوامر:*\n" +
      "`/status` ─ حالة الحساسات\n" +
      "`/pump_on` ─ تشغيل المضخة\n" +
      "`/pump_off` ─ إطفاء المضخة\n" +
      "`/climate_on` ─ تشغيل المكيف\n" +
      "`/climate_off` ─ إطفاء المكيف\n" +
      "`/report` ─ تقرير كامل\n" +
      "`/stop` ─ إيقاف التحليل التلقائي\n" +
      "`/resume` ─ استئناف التحليل\n" +
      "`/link` ─ رابط لوحة التحكم\n" +
      "`/ping` ─ اختبار الاتصال",
      { parse_mode: "Markdown" }
    );
  });

  bot.onText(/\/status/, async (msg) => {
    const r = latestReadings;
    bot.sendMessage(msg.chat.id,
      `📊 *حالة الحساسات*\n\n` +
      `🌡️ الحرارة: \`${r.temp}°C\`\n` +
      `💧 رطوبة التربة: \`${r.moist}%\`\n` +
      `⚡ الملوحة EC: \`${r.ec} mS/cm\`\n` +
      `🕒 آخر تحديث: ${r.timestamp || "—"}`,
      { parse_mode: "Markdown" }
    );
  });

  bot.onText(/\/pump_on/, async (msg) => {
    const ok = await sendCommand("pump", "on", "أمر بوت");
    bot.sendMessage(msg.chat.id, ok
      ? `💧 *المضخة:* تشغيل ✅` : `❌ فشل`, { parse_mode: "Markdown" });
  });

  bot.onText(/\/pump_off/, async (msg) => {
    const ok = await sendCommand("pump", "off", "أمر بوت");
    bot.sendMessage(msg.chat.id, ok
      ? `💧 *المضخة:* إطفاء ⏹️` : `❌ فشل`, { parse_mode: "Markdown" });
  });

  bot.onText(/\/climate_on/, async (msg) => {
    const ok = await sendCommand("climate", "on", "أمر بوت");
    bot.sendMessage(msg.chat.id, ok
      ? `🌡️ *المكيف:* تشغيل ✅` : `❌ فشل`, { parse_mode: "Markdown" });
  });

  bot.onText(/\/climate_off/, async (msg) => {
    const ok = await sendCommand("climate", "off", "أمر بوت");
    bot.sendMessage(msg.chat.id, ok
      ? `🌡️ *المكيف:* إطفاء ⏹️` : `❌ فشل`, { parse_mode: "Markdown" });
  });

  bot.onText(/\/report/, async (msg) => {
    bot.sendMessage(msg.chat.id, await buildReport(), { parse_mode: "Markdown" });
  });

  bot.onText(/\/stop/, (msg) => {
    monitoringActive = false;
    bot.sendMessage(msg.chat.id, "⏸️ *تم إيقاف التحليل التلقائي*", { parse_mode: "Markdown" });
  });

  bot.onText(/\/resume/, (msg) => {
    monitoringActive = true;
    bot.sendMessage(msg.chat.id, "▶️ *تم استئناف التحليل التلقائي*", { parse_mode: "Markdown" });
  });

  bot.onText(/\/link/, (msg) => {
    const ip = getLocalIP();
    bot.sendMessage(msg.chat.id,
      `🔗 *رابط لوحة التحكم:*\nhttp://${ip}:3000`,
      { parse_mode: "Markdown" }
    );
  });

  bot.onText(/\/ping/, (msg) => {
    bot.sendMessage(msg.chat.id, "✅ البوت شغال!");
  });

  bot.on("polling_error", (err) => {
    console.error("⚠️ بوت تيليغرام:", err.message);
  });

  console.log("🤖 بوت التيليغرام شغال");
}

export function sendAlert(message) {
  if (!bot) return;
  for (const id of chatIds) {
    bot.sendMessage(id, `🚨 *تنبيه:* ${message}`, { parse_mode: "Markdown" }).catch(() => {});
  }
}

export function updateReadings(r) {
  latestReadings = r;
}

export function isMonitoringActive() {
  return monitoringActive;
}

export function getChatIds() {
  return [...chatIds];
}

async function buildReport() {
  const r = latestReadings;
  const temp = parseFloat(r.temp);
  const moist = parseFloat(r.moist);
  const ec = parseFloat(r.ec);

  let status = "✅ كل شيء طبيعي";
  if (moist < 30) status = "🚨 التربة جافة جداً";
  else if (moist > 85) status = "⚠️ رطوبة عالية";
  if (ec > 3.0) status = "⚠️ ملوحة مرتفعة";
  if (temp > 35) status = "🔥 حرارة عالية جداً";

  return (
    `📋 *تقرير المزرعة*\n\n` +
    `🌡️ الحرارة: \`${r.temp}°C\` (المثالي 20-28°C)\n` +
    `💧 الرطوبة: \`${r.moist}%\` (المثالي 60-80%)\n` +
    `⚡ الملوحة: \`${r.ec} mS/cm\` (المثالي 1.5-3.0)\n\n` +
    `${status}\n` +
    `🕒 ${r.timestamp || "—"}`
  );
}

function getLocalIP() {
  const nets = networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === "IPv4" && !net.internal) return net.address;
    }
  }
  return "localhost";
}

export async function sendHourlyReport() {
  if (!bot) return;
  for (const id of chatIds) {
    bot.sendMessage(id, await buildReport(), { parse_mode: "Markdown" }).catch(() => {});
  }
}
