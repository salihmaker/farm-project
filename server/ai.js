import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const SYSTEM_PROMPT = `أنت خبير ذكي لإدارة مزرعة طماطم. عندك بيانات من حساسات:
- رطوبة التربة (0-100%)
- الملوحة EC (mS/cm)
- الحرارة (درجة مئوية)

تحت تصرفك أجهزة:
1. مضخة ماء (pump): تشغيل on / إطفاء off
2. مكيف/مروحة (climate): تشغيل on / إطفاء off

الظروف المثالية للطماطم:
- رطوبة التربة: 60-80%
- EC: 1.5-3.0
- الحرارة: 20-28°C

أجب بصيغة JSON فقط:
{
  "analysis": "تحليل مختصر للحالة",
  "actions": [
    {"device": "pump", "state": "on", "reason": "سبب القرار"}
  ],
  "advice": "نصيحة للمزارع"
}`;

let lastAnalysis = null;

export function getLastAnalysis() {
  return lastAnalysis;
}

export async function analyzeReadings(temp, moist, ec) {
  const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

  const prompt = `القراءات الحالية:
- الحرارة: ${temp}°C
- رطوبة التربة: ${moist}%
- EC: ${ec} mS/cm

حلل وقرر الإجراءات المناسبة.`;

  const result = await model.generateContent([
    { text: SYSTEM_PROMPT },
    { text: prompt }
  ]);

  const text = result.response.text();
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("لم يستجب AI بشكل صحيح");

  lastAnalysis = JSON.parse(jsonMatch[0]);
  lastAnalysis.timestamp = new Date().toISOString();
  return lastAnalysis;
}
