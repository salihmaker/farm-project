import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import "dotenv/config";
import { analyzeReadings, getLastAnalysis } from "./ai.js";
import { initBot, sendAlert, updateReadings, isMonitoringActive, sendHourlyReport } from "./telegram.js";

const app = express();
app.use(cors());
app.use(express.json());

const __dirname = path.dirname(fileURLToPath(import.meta.url));
app.use(express.static(path.join(__dirname, "..", "client", "dist")));

const ESP32_IP = "10.195.74.193";

let latestReadings = {
  temp: "25.0",
  moist: "60",
  ec: "1.5",
  timestamp: ""
};

let commandLog = [];
let lastAnalysisTime = 0;
let lastAlertKey = "";

app.post("/api/reading", async (req, res) => {
  const { temp, moist, ec } = req.body;
  latestReadings = {
    temp: temp ?? latestReadings.temp,
    moist: moist ?? latestReadings.moist,
    ec: ec ?? latestReadings.ec,
    timestamp: new Date().toLocaleTimeString("ar-EG", { hour12: false })
  };
  updateReadings(latestReadings);
  console.log("استقبلت:", latestReadings);

  const t = parseFloat(temp), m = parseFloat(moist), e = parseFloat(ec);
  let alertMsg = "";
  if (m < 0.1) alertMsg = `⚠️ حساس الرطوبة لا يقرأ (قراءة صفر)`;
  else if (m < 30) alertMsg = `⚠️ رطوبة التربة منخفضة جداً: ${m}%`;
  else if (m > 85) alertMsg = `⚠️ رطوبة التربة مرتفعة جداً: ${m}%`;
  if (e > 3.0) alertMsg += `\n⚠️ الملوحة مرتفعة: ${e} mS/cm`;
  if (t > 35) alertMsg += `\n🔥 الحرارة عالية جداً: ${t}°C`;
  if (t < 10) alertMsg += `\n❄️ الحرارة منخفضة جداً: ${t}°C`;
  const alertKey = `${m.toFixed(0)}|${e.toFixed(1)}|${t.toFixed(0)}`;
  if (alertMsg && alertKey !== lastAlertKey) {
    lastAlertKey = alertKey;
    sendAlert(alertMsg);
  }

  if (isMonitoringActive() && Date.now() - lastAnalysisTime > 30000) {
    lastAnalysisTime = Date.now();
    try {
      const analysis = await analyzeReadings(temp, moist, ec);
      console.log("تحليل AI:", JSON.stringify(analysis, null, 2));

      for (const action of analysis.actions || []) {
        await sendToESP32(action.device, action.state, action.reason);
      }
    } catch (e) {
      console.error("خطأ AI:", e.message);
    }
  }

  res.json({ status: "ok" });
});

app.get("/api/latest", (req, res) => {
  res.json(latestReadings);
});

app.get("/api/analysis", (req, res) => {
  res.json(getLastAnalysis());
});

app.get("/api/commands", (req, res) => {
  res.json(commandLog.slice(-20));
});

async function sendToESP32(device, state, reason) {
  try {
    const resp = await fetch(`http://${ESP32_IP}/api/actuate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ device, state })
    });
    const data = await resp.json();
    commandLog.push({
      device, state, reason,
      result: data.status,
      time: new Date().toISOString()
    });
    console.log(`أمر: ${device} → ${state} (${reason})`);
    return true;
  } catch (e) {
    console.error(`فشل إرسال الأمر إلى ESP32: ${e.message}`);
    commandLog.push({
      device, state, reason,
      result: "failed",
      error: e.message,
      time: new Date().toISOString()
    });
    return false;
  }
}

app.post("/api/esp32/command", async (req, res) => {
  const { device, state, reason } = req.body;
  if (!device || !state) {
    return res.status(400).json({ error: "device و state مطلوبين" });
  }
  await sendToESP32(device, state, reason || "يدوي");
  res.json({ status: "sent" });
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "client", "dist", "index.html"));
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`🚀 السيرفر شغال على http://localhost:${PORT}`);
});

const botToken = process.env.TELEGRAM_BOT_TOKEN;
if (botToken && botToken !== "هنا_ضع_توكن_البوت") {
  initBot(botToken, sendToESP32);
  setInterval(sendHourlyReport, 3600000);
} else {
  console.log("⚠️ ماكو توكن بوت تيليغرام - البوت معطل");
}
