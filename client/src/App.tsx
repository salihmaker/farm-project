import React, { useState, useEffect, useRef, useCallback } from "react";
import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { motion, AnimatePresence } from "framer-motion";
import { ToastProvider } from "@/hooks/use-toast";

const queryClient = new QueryClient();

const SENSORS = [
  {
    key: "temp",
    label: "درجة الحرارة",
    unit: "°C",
    normal: [18, 28],
    color: "#ef4444",
    info: "تحتاج الطماطم درجة حرارة تربة لا تقل عن 14°م للإنبات، والمدى المثالي 18–21°م للنمو الجذري. درجات الحرارة فوق 33°م تؤدي إلى ضعف التلقيح وسقوط الأزهار.",
    source: "UC Davis Vegetable Research & Information Center"
  },
  {
    key: "moist",
    label: "رطوبة التربة",
    unit: "%",
    normal: [50, 80],
    color: "#3b82f6",
    info: "يفضّل أن تبقى رطوبة التربة بين 50% و80% من السعة الحقلية. الجفاف يسبب تشقق الثمار وعفن الطرف الزهري، والرطوبة الزائدة تشجع الأمراض الفطرية وتعفن الجذور.",
    source: "UF/IFAS Extension - Tomato Production Handbook"
  },
  {
    key: "ec",
    label: "الملوحة",
    unit: "mS/cm",
    normal: [1.0, 2.5],
    color: "#ea580c",
    info: "ملوحة التربة فوق 2.5 ديسي سيمنز/متر تقلل الإنتاجية. الصوديوم يتنافس مع البوتاسيوم، والكلوريد يعيق امتصاص النترات. ملوحة معتدلة (2–3 dS/m) قد تحسّن جودة الثمار وزيادة السكريات.",
    source: "Haifa Group + FAO Salinity Management Guide"
  },
];

type SensorData = {
  [key: string]: string;
};

type HistoryEntry = {
  time: string;
  value: number;
};

type SensorHistory = {
  [key: string]: HistoryEntry[];
};

type LogEntry = {
  id: number;
  timestamp: string;
  readNumber: number;
  values: Record<string, number>;
  alerts: string[];
  ageDays: number | null;
  stageLabel: string | null;
  stageIcon: string | null;
  stageColor: string | null;
};

type Farm = {
  id: string;
  name: string;
  plantingDate: string;
  readCount: number;
  logs: LogEntry[];
  history: SensorHistory;
  currentAlerts: string[];
  logExpanded: boolean;
  inputs: SensorData;
};

type StageNeeds = {
  water: string;
  npk: string;
  temp: string;
  humidity: string;
  light: string;
  ph: string;
  ec: string;
  tasks: string[];
};

const GROWTH_STAGES: Array<{
  key: string;
  label: string;
  range: number[];
  icon: string;
  color: string;
  description: string;
  care: string;
  needs: StageNeeds;
  source: string;
}> = [
  {
    key: "germination",
    label: "الإنبات",
    range: [0, 14],
    icon: "🌱",
    color: "#10b981",
    description: "تخرج البادرة من البذرة وتظهر الورقتان الفلقيتان. الجذور تبدأ في التطور.",
    care: "حافظ على رطوبة ثابتة ودرجة حرارة 20–25°م. لا تحتاج تسميد كثيف. تجنّب الإفراط في الري.",
    needs: {
      water: "ري خفيف بالرذاذ مرتين يومياً (≈ 50–100 مل/شتلة)",
      npk: "بدون تسميد - الاحتياطي في البذرة كافٍ",
      temp: "21–27 °م (مثالي 24°م)",
      humidity: "70–80٪ (تربة رطبة دائماً)",
      light: "12–16 ساعة ضوء غير مباشر",
      ph: "6.0 – 6.8",
      ec: "0.5 – 1.0 mS/cm",
      tasks: [
        "غطّ البذور بـ 0.5 سم من التربة الناعمة",
        "استخدم صواني بذور معقمة لتجنّب الذبول الفجائي",
        "حافظ على تهوية جيدة لمنع العفن"
      ]
    },
    source: "UC Davis Vegetable Research Center"
  },
  {
    key: "seedling",
    label: "البادرة",
    range: [15, 35],
    icon: "🌿",
    color: "#06b6d4",
    description: "تظهر الأوراق الحقيقية وينمو الساق. مرحلة حساسة للأمراض الفطرية.",
    care: "ابدأ بتسميد خفيف بنسبة NPK متوازنة (10-10-10). انقل الشتلات للحقل عندما يصل ارتفاعها 15–20 سم.",
    needs: {
      water: "200–400 مل/شتلة كل يومين",
      npk: "متوازن 10-10-10 بتركيز ربع القوة (½ غم/لتر)",
      temp: "نهاراً 22–26 °م، ليلاً 16–18 °م",
      humidity: "60–70٪",
      light: "14–16 ساعة ضوء كامل (≥ 14000 لوكس)",
      ph: "6.0 – 6.5",
      ec: "1.0 – 1.5 mS/cm",
      tasks: [
        "خفّف الشتلات لإبقاء الأقوى فقط في كل وعاء",
        "ابدأ بتقسية الشتلات قبل النقل بأسبوع",
        "افحص الأوراق السفلى للكشف عن المنّ والذبابة البيضاء"
      ]
    },
    source: "UF/IFAS Tomato Production Handbook"
  },
  {
    key: "vegetative",
    label: "النمو الخضري",
    range: [36, 65],
    icon: "🍃",
    color: "#22c55e",
    description: "نمو سريع للساق والأوراق وبناء الكتلة الخضرية. يتطور الجذر بقوة.",
    care: "زيادة النيتروجين (150–200 ملغم/لتر). دعم النباتات بأعمدة. إزالة الأفرع الجانبية الضعيفة.",
    needs: {
      water: "1.5 – 2 لتر/نبتة يومياً",
      npk: "عالي النيتروجين 20-10-10 (نيتروجين 150–200 ppm)",
      temp: "نهاراً 24–28 °م، ليلاً 18–20 °م",
      humidity: "60–70٪",
      light: "8–10 ساعات شمس مباشرة",
      ph: "6.0 – 6.8",
      ec: "1.5 – 2.5 mS/cm",
      tasks: [
        "ركّب أعمدة دعم أو شبكات تربية",
        "أزل السرطانات (الأفرع الجانبية) أسبوعياً",
        "أضف كالسيوم وقائياً (150 ppm Ca) لتقوية الخلايا",
        "غطّ التربة بالتغطية العضوية (Mulching)"
      ]
    },
    source: "Haifa Group - Tomato Nutrition Guide"
  },
  {
    key: "flowering",
    label: "الإزهار",
    range: [66, 90],
    icon: "🌼",
    color: "#f59e0b",
    description: "تظهر العناقيد الزهرية الصفراء. مرحلة حرجة لتحديد الإنتاجية.",
    care: "قلّل النيتروجين تدريجياً. حافظ على درجة حرارة 21–27°م. الرطوبة العالية تعيق التلقيح.",
    needs: {
      water: "2 – 2.5 لتر/نبتة يومياً (ري منتظم تجنباً لسقوط الأزهار)",
      npk: "قلّل النيتروجين — سماد متوازن منخفض N (نيتروجين 80–100 ppm)",
      temp: "نهاراً 21–27 °م، ليلاً 15–20 °م (>32°م يُسبب سقوط الأزهار)",
      humidity: "50–65٪ (الرطوبة >80٪ تمنع التلقيح)",
      light: "8–10 ساعات شمس مباشرة",
      ph: "6.2 – 6.8",
      ec: "2.0 – 3.0 mS/cm",
      tasks: [
        "هزّ النباتات بلطف صباحاً لتشجيع التلقيح",
        "أضف بورون 0.5 ppm لتحسين عقد الأزهار",
        "تجنّب الرش الورقي على الأزهار",
        "راقب درجة الحرارة - الإجهاد الحراري عدوّ الإنتاج"
      ]
    },
    source: "UC IPM Production Guidelines"
  },
  {
    key: "fruiting",
    label: "عقد وتطور الثمار",
    range: [91, 120],
    icon: "🍅",
    color: "#ef4444",
    description: "تتكون الثمار الخضراء وتنمو حجماً. يزداد الطلب على الماء والمغذيات.",
    care: "أضف كالسيوم لمنع عفن الطرف الزهري. ري منتظم بكميات ثابتة لتجنّب تشقق الثمار.",
    needs: {
      water: "2.5 – 3.5 لتر/نبتة يومياً (ثابت لتجنّب التشقق)",
      npk: "سماد منخفض النيتروجين مع كالسيوم (نيتروجين 80 ppm، كالسيوم 200 ppm)",
      temp: "نهاراً 22–26 °م، ليلاً 16–18 °م",
      humidity: "55–65٪",
      light: "8 ساعات شمس مباشرة",
      ph: "6.2 – 6.8",
      ec: "2.5 – 3.5 mS/cm",
      tasks: [
        "أضف كالسيوم 200 ppm لمنع عفن الطرف الزهري",
        "أزل الأوراق السفلى الملامسة للتربة",
        "خفّف العناقيد الزائدة (5–6 ثمار لكل عنقود)",
        "ري منتظم بنفس الكميات يومياً"
      ]
    },
    source: "FAO Plant Production & Protection"
  },
  {
    key: "ripening",
    label: "النضج والحصاد",
    range: [121, 999],
    icon: "🌟",
    color: "#dc2626",
    description: "تتلوّن الثمار وتنضج. يبدأ الحصاد ويستمر لعدة أسابيع.",
    care: "قلّل الري قبل الحصاد بأسبوع لتركيز السكريات. اقطف الثمار في الصباح الباكر. الإيثيلين يُسرّع النضج.",
    needs: {
      water: "1.5 – 2 لتر/نبتة يومياً (تقليل تدريجي)",
      npk: "سماد خفيف جداً — قلّل النيتروجين لأقل من 50 ppm وأوقفه قبل الحصاد بأسبوع",
      temp: "نهاراً 20–24 °م، ليلاً 14–18 °م",
      humidity: "50–60٪",
      light: "6–8 ساعات شمس مباشرة",
      ph: "6.0 – 6.8",
      ec: "2.0 – 2.8 mS/cm",
      tasks: [
        "اقطف عند تلوّن 70–80٪ من الثمرة",
        "احصد في الصباح قبل اشتداد الحرارة",
        "خزّن الثمار غير الناضجة مع موزة لتسريع النضج",
        "نظّف بقايا النباتات لمنع انتقال الأمراض"
      ]
    },
    source: "USDA Agricultural Research Service"
  }
];

function getStageByAge(ageDays: number) {
  return GROWTH_STAGES.find(s => ageDays >= s.range[0] && ageDays <= s.range[1]) || GROWTH_STAGES[0];
}

function makeFarm(name: string, id?: string): Farm {
  return {
    id: id ?? `farm-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    name,
    plantingDate: "",
    readCount: 0,
    logs: [],
    history: {},
    currentAlerts: [],
    logExpanded: true,
    inputs: {},
  };
}

function Home() {
  const { toast } = useToast();
  const [pumpOn, setPumpOn] = useState(false);
  const [climateOn, setClimateOn] = useState(false);
  const [autoMode, setAutoMode] = useState(true);
  const [isAutoAnalyzing, setIsAutoAnalyzing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastInputsRef = useRef<string>("");
  const lastServerRef = useRef<string>("");

  const [farms, setFarms] = useState<Farm[]>(() => {
    try {
      const saved = localStorage.getItem("tg_farms");
      if (saved) {
        const parsed = JSON.parse(saved) as Farm[];
        if (parsed.length > 0) return parsed;
      }
    } catch {}
    return [makeFarm("مزرعتي الأولى", "farm-default")];
  });

  const [activeFarmId, setActiveFarmId] = useState<string>(() => {
    return localStorage.getItem("tg_activeFarmId") || "farm-default";
  });

  useEffect(() => {
    localStorage.setItem("tg_farms", JSON.stringify(farms));
  }, [farms]);

  useEffect(() => {
    localStorage.setItem("tg_activeFarmId", activeFarmId);
  }, [activeFarmId]);

  const activeFarm = farms.find(f => f.id === activeFarmId) ?? farms[0];

  const patchFarm = useCallback((id: string, updates: Partial<Farm>) => {
    setFarms(prev => prev.map(f => f.id === id ? { ...f, ...updates } : f));
  }, []);

  const addFarm = () => {
    const f = makeFarm(`مزرعة ${farms.length + 1}`);
    setFarms(prev => [...prev, f]);
    setActiveFarmId(f.id);
  };

  const deleteFarm = (id: string) => {
    if (farms.length === 1) {
      toast({ title: "لا يمكن الحذف", description: "يجب أن تبقى مزرعة واحدة على الأقل", variant: "destructive" });
      return;
    }
    setFarms(prev => {
      const idx = prev.findIndex(f => f.id === id);
      const next = prev.filter(f => f.id !== id);
      if (activeFarmId === id) {
        setActiveFarmId(next[Math.max(0, idx - 1)].id);
      }
      return next;
    });
  };

  const commitRename = (id: string) => {
    const trimmed = editingName.trim();
    if (trimmed) patchFarm(id, { name: trimmed });
    setEditingId(null);
  };

  const { plantingDate, readCount, logs, currentAlerts, logExpanded, inputs } = activeFarm;
  const farmId = activeFarm.id;

  const setPlantingDate = (v: string) => patchFarm(farmId, { plantingDate: v });
  const setLogExpanded = (v: boolean | ((p: boolean) => boolean)) =>
    patchFarm(farmId, { logExpanded: typeof v === "function" ? v(logExpanded) : v });
  const setInputs = (v: SensorData | ((p: SensorData) => SensorData)) =>
    patchFarm(farmId, { inputs: typeof v === "function" ? v(inputs) : v });

  const ageDays = plantingDate
    ? Math.max(0, Math.floor((Date.now() - new Date(plantingDate).getTime()) / (1000 * 60 * 60 * 24)))
    : null;
  const currentStage = ageDays !== null ? getStageByAge(ageDays) : null;
  const totalCycle = 130;
  const cycleProgress = ageDays !== null ? Math.min(100, (ageDays / totalCycle) * 100) : 0;

  const { data: serverData } = useQuery({
    queryKey: ["serverReading", farmId],
    queryFn: async () => {
      const res = await fetch("http://localhost:3000/api/latest");
      if (!res.ok) throw new Error("فشل الاتصال");
      return res.json();
    },
    refetchInterval: 1000,
  });

  const { data: aiAnalysis } = useQuery({
    queryKey: ["aiAnalysis"],
    queryFn: async () => {
      const res = await fetch("http://localhost:3000/api/analysis");
      if (!res.ok) throw new Error("فشل");
      return res.json();
    },
    refetchInterval: 5000,
  });

  const { data: commands } = useQuery({
    queryKey: ["commands"],
    queryFn: async () => {
      const res = await fetch("http://localhost:3000/api/commands");
      if (!res.ok) throw new Error("فشل");
      return res.json();
    },
    refetchInterval: 3000,
  });

  let commandsList: any[] = [];
  if (commands && Array.isArray(commands)) commandsList = commands;

  useEffect(() => {
    if (!serverData || !serverData.timestamp) return;
    const key = `${serverData.temp}|${serverData.moist}|${serverData.ec}`;
    if (key === lastServerRef.current) return;
    lastServerRef.current = key;
    const parsed: SensorData = {
      temp: serverData.temp,
      moist: serverData.moist,
      ec: serverData.ec,
    };
    setInputs(parsed);
  }, [serverData]);

  const handleRandomize = () => {
    const randomData: SensorData = {};
    SENSORS.forEach((sensor) => {
      const [min, max] = sensor.normal;
      const range = max - min;
      const vary = range * 0.2;
      randomData[sensor.key] = ((min - vary) + Math.random() * (range + vary * 2)).toFixed(1);
    });
    setInputs(randomData);
  };

  const runAnalysis = useCallback((sourceInputs: SensorData, isAuto: boolean) => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString('ar-EG', { hour12: false });
    const parsedValues: Record<string, number> = {};
    const newAlerts: string[] = [];

    setFarms(prev => prev.map(f => {
      if (f.id !== farmId) return f;
      const newHistory = { ...f.history };
      const newCount = f.readCount + 1;

      const prevAlerts = f.currentAlerts;

      SENSORS.forEach((sensor) => {
        const val = Number(sourceInputs[sensor.key]);
        parsedValues[sensor.key] = val;
        if (!newHistory[sensor.key]) newHistory[sensor.key] = [];
        newHistory[sensor.key].push({ time: timeStr, value: val });
        if (newHistory[sensor.key].length > 20) newHistory[sensor.key].shift();
        if (val < 0.1) {
          newAlerts.push(`🚨 ${sensor.label}: قراءة صفر - الحساس مفصول أو تالف`);
        } else if (val < sensor.normal[0]) {
          newAlerts.push(`⚠️ ${sensor.label}: منخفضة (${val.toFixed(1)} ${sensor.unit})`);
        } else if (val > sensor.normal[1]) {
          newAlerts.push(`🔥 ${sensor.label}: مرتفعة (${val.toFixed(1)} ${sensor.unit})`);
        }
      });

      function stripVal(s: string) { return s.replace(/\([^)]+\)/g, ''); }
      const sameAsPrev = newAlerts.length === prevAlerts.length && newAlerts.every((a, i) => stripVal(a) === stripVal(prevAlerts[i]));

      if (sameAsPrev && newAlerts.length > 0) {
        return {
          ...f,
          readCount: newCount,
          history: newHistory,
          inputs: isAuto ? f.inputs : {},
        };
      }

      const newLog: LogEntry = {
        id: Date.now(),
        timestamp: timeStr,
        readNumber: newCount,
        values: parsedValues,
        alerts: newAlerts,
        ageDays,
        stageLabel: currentStage?.label ?? null,
        stageIcon: currentStage?.icon ?? null,
        stageColor: currentStage?.color ?? null,
      };

      return {
        ...f,
        readCount: newCount,
        history: newHistory,
        currentAlerts: newAlerts,
        logs: [newLog, ...f.logs].slice(0, 50),
        inputs: isAuto ? f.inputs : {},
      };
    }));
  }, [farmId, ageDays, currentStage]);

  useEffect(() => {
    const allFilled = SENSORS.every(s => {
      const v = inputs[s.key];
      return v !== undefined && v !== '' && !isNaN(Number(v));
    });
    if (!allFilled) return;
    const inputsKey = SENSORS.map(s => inputs[s.key]).join("|");
    if (inputsKey === lastInputsRef.current) return;
    lastInputsRef.current = inputsKey;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setIsAutoAnalyzing(true);
    debounceRef.current = setTimeout(() => {
      runAnalysis(inputs, true);
      setIsAutoAnalyzing(false);
    }, 0);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [inputs, autoMode]);

  const handleAnalyze = () => {
    for (const sensor of SENSORS) {
      if (!inputs[sensor.key] || isNaN(Number(inputs[sensor.key]))) {
        toast({ title: "خطأ", description: "يرجى إدخال أرقام صحيحة في جميع الحقول", variant: "destructive" });
        return;
      }
    }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setIsAutoAnalyzing(false);
    runAnalysis(inputs, false);
  };

  const bannerState = currentAlerts.length === 0 ? "success" : currentAlerts.length === 1 ? "warning" : "danger";

  return (
    <div className="min-h-screen w-full bg-background text-foreground p-4 md:p-8 font-sans selection:bg-primary/30">
      <div className="max-w-7xl mx-auto space-y-8">

        {/* Header */}
        <header className="flex flex-col gap-4 border-b border-border/50 pb-6">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-primary flex items-center gap-3">
                🌿 حارس الحقل <span className="text-sm px-2 py-1 bg-primary/10 text-primary rounded-full font-mono">v3.0</span>
              </h1>
              <p className="text-muted-foreground mt-2 font-medium">نظام مختبر متطور</p>
            </div>
            <div className="flex flex-wrap gap-3 items-center">
              {serverData?.timestamp ? (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-medium bg-emerald-500/10 border-emerald-500/30 text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" style={{ boxShadow: '0 0 6px #4ade80' }} />
                  متصل بالسيرفر
                </div>
              ) : (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-medium bg-amber-500/10 border-amber-500/30 text-amber-400">
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                  غير متصل
                </div>
              )}
              {isAutoAnalyzing && (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-medium bg-primary/20 border-primary/50 text-primary animate-pulse">
                  <span className="w-2 h-2 rounded-full bg-primary" />
                  جاري التحليل...
                </div>
              )}
              <Button variant="secondary" onClick={handleRandomize} className="gap-2">🎲 قراءة عشوائية</Button>
              <Button onClick={handleAnalyze} className="gap-2 shadow-[0_0_15px_rgba(99,102,241,0.3)] hover:shadow-[0_0_25px_rgba(99,102,241,0.5)] transition-all">
                🚀 تحليل يدوي
              </Button>
            </div>
          </div>

          {/* Farm Tabs */}
          <div className="flex items-center gap-2 flex-wrap">
            {farms.map(farm => (
              <div
                key={farm.id}
                onClick={() => { if (editingId !== farm.id) setActiveFarmId(farm.id); }}
                className={`group relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium border transition-all cursor-pointer select-none
                  ${activeFarm.id === farm.id
                    ? 'bg-primary/20 border-primary/50 text-primary'
                    : 'bg-white/5 border-white/10 text-muted-foreground hover:border-white/25 hover:text-foreground'}`}
              >
                <span className="text-base">🌿</span>
                {editingId === farm.id ? (
                  <input
                    autoFocus
                    value={editingName}
                    onChange={e => setEditingName(e.target.value)}
                    onBlur={() => commitRename(farm.id)}
                    onKeyDown={e => { if (e.key === 'Enter') commitRename(farm.id); if (e.key === 'Escape') setEditingId(null); }}
                    onClick={e => e.stopPropagation()}
                    className="bg-transparent outline-none border-b border-primary/50 w-24 text-sm text-foreground"
                    dir="rtl"
                  />
                ) : (
                  <>
                    <span>{farm.name}</span>
                    {activeFarm.id === farm.id && (
                      <button
                        onClick={e => { e.stopPropagation(); setEditingId(farm.id); setEditingName(farm.name); }}
                        className="text-xs text-primary/60 hover:text-primary transition-colors leading-none"
                        title="تغيير اسم المزرعة"
                      >
                        ✏️
                      </button>
                    )}
                  </>
                )}
                {farm.readCount > 0 && (
                  <span className="text-[10px] font-mono opacity-60 bg-white/10 px-1 rounded">
                    {farm.readCount}
                  </span>
                )}
                {farms.length > 1 && editingId !== farm.id && (
                  <button
                    onClick={e => { e.stopPropagation(); deleteFarm(farm.id); }}
                    className="opacity-0 group-hover:opacity-100 transition-opacity text-xs text-red-400/70 hover:text-red-400 mr-0.5 leading-none"
                    title="حذف المزرعة"
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
            <button
              onClick={addFarm}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm border border-dashed border-white/20 text-muted-foreground hover:border-primary/50 hover:text-primary transition-all"
            >
              <span>+</span>
              <span>مزرعة جديدة</span>
            </button>
          </div>
        </header>

        {/* Status Banner */}
        {readCount > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`p-4 rounded-xl border backdrop-blur-md flex items-center justify-between shadow-lg
              ${bannerState === 'success' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' :
                bannerState === 'warning' ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' :
                'bg-red-500/10 border-red-500/30 text-red-400 animate-pulse-slow'}`}
          >
            <div className="font-semibold text-lg flex items-center gap-2">
              {bannerState === 'success' ? "✅ كل شيء مثالي" :
               bannerState === 'warning' ? currentAlerts[0] :
               `🚨 ${currentAlerts.length} تنبيه حرج`}
            </div>
            <div className="text-sm font-mono opacity-80">
              القراءة #{readCount} | {new Date().toLocaleTimeString('ar-EG', { hour12: false })}
            </div>
          </motion.div>
        )}

        {/* Alerts Panel */}
        {readCount > 0 && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
            <Card className="bg-card/50 backdrop-blur-sm border-white/5 overflow-hidden">
              <div className="p-4 border-b border-white/5 flex items-center justify-between">
                <h2 className="font-semibold text-lg flex items-center gap-2">🔔 لوحة التنبيهات</h2>
                <span className={`text-xs px-2 py-1 rounded-full font-mono
                  ${currentAlerts.length === 0 ? 'bg-emerald-400/10 text-emerald-400' :
                    currentAlerts.length === 1 ? 'bg-amber-400/10 text-amber-400' :
                    'bg-red-400/10 text-red-400'}`}>
                  {currentAlerts.length} {currentAlerts.length === 1 ? 'تنبيه' : 'تنبيهات'}
                </span>
              </div>
              <div className="p-4">
                {currentAlerts.length === 0 ? (
                  <div className="flex items-center gap-3 text-emerald-400/90 bg-emerald-500/5 border border-emerald-500/20 rounded-lg p-4">
                    <span className="text-2xl">✅</span>
                    <div>
                      <p className="font-semibold">جميع القراءات ضمن المعدل الطبيعي</p>
                      <p className="text-xs text-muted-foreground mt-1">لا توجد تنبيهات نشطة في الوقت الحالي</p>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <AnimatePresence>
                      {currentAlerts.map((alert, idx) => {
                        const isZero = alert.startsWith("🚨");
                        const isLow = alert.startsWith("⚠️");
                        const alertIcon = isZero ? '🚨' : isLow ? '⚠️' : '🔥';
                        const alertBg = isZero ? 'bg-purple-500/10 border-purple-500/20 text-purple-300' :
                          isLow ? 'bg-amber-500/10 border-amber-500/20 text-amber-300' :
                          'bg-red-500/10 border-red-500/20 text-red-300';
                        const alertDesc = isZero ? 'الحساس لا يقرأ - تحقق من التوصيلات' :
                          isLow ? 'القيمة أقل من النطاق الموصى به' :
                          'القيمة أعلى من النطاق الموصى به';
                        return (
                          <motion.div
                            key={`${readCount}-${idx}`}
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 }}
                            transition={{ delay: idx * 0.05 }}
                            className={`flex items-start gap-3 p-3 rounded-lg border ${alertBg}`}
                          >
                            <span className="text-xl flex-shrink-0">{alertIcon}</span>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium leading-relaxed">{alert.replace(/^[🚨⚠️🔥]\s*/, '')}</p>
                              <p className="text-[11px] opacity-70 mt-1">{alertDesc}</p>
                            </div>
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </div>
                )}
              </div>
            </Card>
          </motion.div>
        )}

        {/* Plant Age & Growth Stage */}
        <Card className="bg-card/50 backdrop-blur-sm border-white/5 overflow-hidden">
          <div className="p-4 border-b border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-2xl">🌱</span>
              <div>
                <h2 className="font-semibold text-lg">عمر النبتة ومرحلة النمو</h2>
                <p className="text-xs text-muted-foreground mt-0.5">حدّد تاريخ الزراعة لمتابعة المرحلة الحالية والتوصيات المخصصة</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs text-muted-foreground whitespace-nowrap">تاريخ الزراعة:</label>
              <Input
                type="date"
                value={plantingDate}
                onChange={(e) => setPlantingDate(e.target.value)}
                max={new Date().toISOString().split('T')[0]}
                className="bg-black/20 border-white/10 font-mono text-sm w-auto"
                dir="ltr"
              />
              {plantingDate && (
                <Button variant="ghost" size="sm" onClick={() => setPlantingDate("")} className="text-xs text-muted-foreground">
                  مسح
                </Button>
              )}
            </div>
          </div>

          {ageDays === null || !currentStage ? (
            <div className="p-8 text-center text-muted-foreground/60 flex flex-col items-center gap-3">
              <span className="text-4xl opacity-50">📅</span>
              <p className="text-sm">اختر تاريخ زراعة الطماطم لعرض المرحلة الحالية والنصائح</p>
            </div>
          ) : (
            <div className="p-4 space-y-4">
              <motion.div
                key={currentStage.key}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="rounded-lg p-4 border-2"
                style={{ backgroundColor: `${currentStage.color}10`, borderColor: `${currentStage.color}40` }}
              >
                <div className="flex items-start gap-4">
                  <div
                    className="w-16 h-16 rounded-full flex items-center justify-center text-3xl flex-shrink-0"
                    style={{ backgroundColor: `${currentStage.color}20`, boxShadow: `0 0 20px ${currentStage.color}40` }}
                  >
                    {currentStage.icon}
                  </div>
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <h3 className="font-bold text-lg" style={{ color: currentStage.color }}>{currentStage.label}</h3>
                        <p className="text-xs text-muted-foreground font-mono mt-0.5">
                          المرحلة من اليوم {currentStage.range[0]} إلى {currentStage.range[1] === 999 ? '∞' : currentStage.range[1]}
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="font-mono text-2xl font-bold" style={{ color: currentStage.color }}>{ageDays}</div>
                        <div className="text-[11px] text-muted-foreground">يوم منذ الزراعة</div>
                      </div>
                    </div>
                    <p className="text-sm text-foreground/90 leading-relaxed">{currentStage.description}</p>
                    <div className="bg-black/20 rounded-lg p-3 border border-white/5">
                      <p className="text-[11px] text-muted-foreground mb-1 font-semibold">💡 توصيات الرعاية:</p>
                      <p className="text-xs text-foreground/80 leading-relaxed">{currentStage.care}</p>
                    </div>
                    <p className="text-[10px] text-muted-foreground/70">
                      المصدر: <span className="text-primary/80">{currentStage.source}</span>
                    </p>
                  </div>
                </div>
              </motion.div>

              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-base">📋</span>
                  <h3 className="font-semibold text-sm">احتياجات النبات في هذه المرحلة</h3>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    { icon: "💧", label: "الماء", value: currentStage.needs.water, color: "#06b6d4" },
                    { icon: "🧪", label: "التسميد NPK", value: currentStage.needs.npk, color: "#22c55e" },
                    { icon: "🌡️", label: "الحرارة", value: currentStage.needs.temp, color: "#ef4444" },
                    { icon: "💨", label: "الرطوبة الجوية", value: currentStage.needs.humidity, color: "#3b82f6" },
                    { icon: "☀️", label: "الإضاءة", value: currentStage.needs.light, color: "#f59e0b" },
                    { icon: "⚗️", label: "الحموضة pH", value: currentStage.needs.ph, color: "#a855f7" },
                    { icon: "⚡", label: "الملوحة EC", value: currentStage.needs.ec, color: "#f97316" },
                    { icon: "🎯", label: "إجمالي المهام", value: `${currentStage.needs.tasks.length} مهام مهمة`, color: currentStage.color },
                  ].map((item, idx) => (
                    <motion.div
                      key={`need-${currentStage.key}-${idx}`}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.04 }}
                      className="bg-black/20 rounded-lg p-3 border border-white/5"
                      style={{ borderRightWidth: '3px', borderRightColor: item.color }}
                    >
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="text-base">{item.icon}</span>
                        <span className="text-[11px] text-muted-foreground font-semibold">{item.label}</span>
                      </div>
                      <p className="text-xs text-foreground/90 leading-relaxed">{item.value}</p>
                    </motion.div>
                  ))}
                </div>

                <div className="bg-black/20 rounded-lg p-4 border border-white/5">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-base">✅</span>
                    <h4 className="text-sm font-semibold">المهام الموصى بها لهذه المرحلة</h4>
                  </div>
                  <ul className="space-y-2">
                    {currentStage.needs.tasks.map((task, idx) => (
                      <motion.li
                        key={`task-${currentStage.key}-${idx}`}
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.3 + idx * 0.05 }}
                        className="flex items-start gap-2.5 text-xs text-foreground/85 leading-relaxed"
                      >
                        <span
                          className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 text-[10px] font-bold"
                          style={{ backgroundColor: `${currentStage.color}25`, color: currentStage.color }}
                        >
                          {idx + 1}
                        </span>
                        <span>{task}</span>
                      </motion.li>
                    ))}
                  </ul>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-muted-foreground">دورة الحياة الكاملة (≈ 130 يوم)</span>
                  <span className="text-xs font-mono text-primary">{cycleProgress.toFixed(0)}%</span>
                </div>
                <div className="relative h-12 bg-black/30 rounded-lg overflow-hidden border border-white/5">
                  <div className="absolute inset-0 flex">
                    {GROWTH_STAGES.map((stage) => {
                      const stageEnd = stage.range[1] === 999 ? 130 : stage.range[1];
                      const stageStart = stage.range[0];
                      const widthPct = ((stageEnd - stageStart) / 130) * 100;
                      const isCurrent = stage.key === currentStage.key;
                      return (
                        <div
                          key={stage.key}
                          className="h-full flex items-center justify-center border-l border-white/10 transition-all relative group"
                          style={{ width: `${widthPct}%`, backgroundColor: isCurrent ? `${stage.color}30` : 'transparent' }}
                          title={`${stage.label} (${stage.range[0]}-${stage.range[1] === 999 ? '∞' : stage.range[1]} يوم)`}
                        >
                          <span className="text-lg opacity-60 group-hover:opacity-100 transition-opacity">{stage.icon}</span>
                        </div>
                      );
                    })}
                  </div>
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-primary shadow-[0_0_8px_rgba(99,102,241,0.8)] transition-all"
                    style={{ right: `${cycleProgress}%` }}
                  >
                    <div className="absolute -top-1 -right-1.5 w-3 h-3 rounded-full bg-primary shadow-[0_0_8px_rgba(99,102,241,0.8)]" />
                  </div>
                </div>
                <div className="flex justify-between mt-1 text-[10px] text-muted-foreground/60 font-mono">
                  <span>0 يوم</span>
                  <span>الحصاد ←</span>
                  <span>130+ يوم</span>
                </div>
              </div>
            </div>
          )}
        </Card>

        {/* AI Analysis */}
        <Card className="bg-card/40 backdrop-blur-sm border-white/5 overflow-hidden">
          <div className="p-4 border-b border-white/5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xl">🧠</span>
              <h2 className="font-semibold text-lg">تحليل الذكاء الاصطناعي</h2>
            </div>
            <span className="text-xs bg-primary/10 text-primary px-2 py-1 rounded-full">Gemini AI</span>
          </div>
          <div className="p-4">
            {!aiAnalysis || !aiAnalysis.analysis ? (
              <div className="flex items-center gap-3 text-muted-foreground/60 bg-black/20 border border-white/5 rounded-lg p-4">
                <span className="text-2xl">⏳</span>
                <p className="text-sm">بانتظار قراءات للتحليل...</p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="bg-primary/5 border border-primary/20 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground mb-1 font-semibold">📊 التحليل:</p>
                  <p className="text-sm text-foreground/90 leading-relaxed">{aiAnalysis.analysis}</p>
                </div>
                {aiAnalysis.actions?.length > 0 && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-2 font-semibold">⚡ الإجراءات المتخذة:</p>
                    <div className="space-y-2">
                      {aiAnalysis.actions.map((act: any, idx: number) => (
                        <div
                          key={idx}
                          className={`flex items-start gap-2 p-2 rounded-lg border text-xs ${
                            act.state === "on"
                              ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-300"
                              : "bg-gray-500/10 border-gray-500/20 text-muted-foreground"
                          }`}
                        >
                          <span>{act.state === "on" ? "⏺️" : "⏹️"}</span>
                          <div>
                            <span className="font-semibold">{act.device === "pump" ? "مضخة" : "مكيف"}</span>
                            <span className="mx-1">→</span>
                            <span>{act.state === "on" ? "تشغيل" : "إطفاء"}</span>
                            <p className="text-[11px] opacity-70 mt-0.5">{act.reason}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {aiAnalysis.advice && (
                  <div className="bg-amber-500/5 border border-amber-500/20 rounded-lg p-3">
                    <p className="text-xs text-muted-foreground mb-1 font-semibold">💡 نصيحة:</p>
                    <p className="text-sm text-amber-300/90 leading-relaxed">{aiAnalysis.advice}</p>
                  </div>
                )}
                <p className="text-[10px] text-muted-foreground/50">
                  آخر تحليل: {aiAnalysis.timestamp ? new Date(aiAnalysis.timestamp).toLocaleTimeString("ar-EG", { hour12: false }) : ""}
                </p>
              </div>
            )}
          </div>
        </Card>

        {/* Manual Controls */}
        <Card className="bg-card/40 backdrop-blur-sm border-white/5 overflow-hidden">
          <div className="p-4 border-b border-white/5">
            <h2 className="font-semibold text-lg flex items-center gap-2">🎮 تحكم يدوي</h2>
          </div>
          <div className="p-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground font-semibold">💧 المضخة</p>
                <div className="flex gap-2">
                  <Button
                    onClick={() => {
                      setPumpOn(true);
                      fetch("http://localhost:3000/api/esp32/command", {
                        method: "POST", headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ device: "pump", state: "on", reason: "يدوي" }),
                      }).catch(() => {});
                    }}
                    variant={pumpOn ? "default" : "secondary"}
                    className="flex-1 text-xs"
                  >تشغيل</Button>
                  <Button
                    onClick={() => {
                      setPumpOn(false);
                      fetch("http://localhost:3000/api/esp32/command", {
                        method: "POST", headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ device: "pump", state: "off", reason: "يدوي" }),
                      }).catch(() => {});
                    }}
                    variant={!pumpOn ? "default" : "secondary"}
                    className="flex-1 text-xs"
                  >إطفاء</Button>
                </div>
              </div>
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground font-semibold">🌡️ المكيف/المروحة</p>
                <div className="flex gap-2">
                  <Button
                    onClick={() => {
                      setClimateOn(true);
                      fetch("http://localhost:3000/api/esp32/command", {
                        method: "POST", headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ device: "climate", state: "on", reason: "يدوي" }),
                      }).catch(() => {});
                    }}
                    variant={climateOn ? "default" : "secondary"}
                    className="flex-1 text-xs"
                  >تشغيل</Button>
                  <Button
                    onClick={() => {
                      setClimateOn(false);
                      fetch("http://localhost:3000/api/esp32/command", {
                        method: "POST", headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ device: "climate", state: "off", reason: "يدوي" }),
                      }).catch(() => {});
                    }}
                    variant={!climateOn ? "default" : "secondary"}
                    className="flex-1 text-xs"
                  >إطفاء</Button>
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* Command Log */}
        <Card className="bg-card/40 backdrop-blur-sm border-white/5 overflow-hidden">
          <div className="p-4 border-b border-white/5 flex items-center justify-between">
            <h2 className="font-semibold text-lg flex items-center gap-2">📝 سجل الأوامر</h2>
            <span className="text-xs bg-primary/10 text-primary px-2 py-1 rounded-full">آخر 20</span>
          </div>
          <div className="p-4">
            {commandsList.length === 0 ? (
              <p className="text-sm text-muted-foreground/50 text-center py-4">لا توجد أوامر بعد</p>
            ) : (
              <ScrollArea className="h-48">
                <div className="space-y-1">
                  {[...commandsList].reverse().map((cmd, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-xs p-2 rounded-lg bg-black/20 border border-white/5">
                      <span>{cmd.state === "on" ? "⏺️" : "⏹️"}</span>
                      <span className="font-semibold">{cmd.device === "pump" ? "مضخة" : "مكيف"}</span>
                      <span>{cmd.state === "on" ? "تشغيل" : "إطفاء"}</span>
                      {cmd.reason && <span className="text-muted-foreground">| {cmd.reason}</span>}
                      {cmd.error && <span className="text-red-400">| ⚠️ فشل</span>}
                      <span className="text-muted-foreground mr-auto">
                        {cmd.time ? new Date(cmd.time).toLocaleTimeString("ar-EG", { hour12: false }) : ""}
                      </span>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </div>
        </Card>

        {/* Guide */}
        <Card className="bg-card/40 backdrop-blur-sm border-white/5 overflow-hidden">
          <details className="group">
            <summary className="p-4 cursor-pointer hover:bg-white/5 transition-colors flex items-center justify-between list-none">
              <div className="flex items-center gap-3">
                <span className="text-2xl">📚</span>
                <div>
                  <h2 className="font-semibold text-lg">دليل زراعة الطماطم - المعايير المثالية</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">معلومات علمية موثوقة عن كل حساس ومصادرها</p>
                </div>
              </div>
              <span className="text-muted-foreground text-sm group-open:rotate-180 transition-transform">▼</span>
            </summary>
            <div className="p-4 pt-0 grid grid-cols-1 md:grid-cols-2 gap-3">
              {SENSORS.map((sensor) => (
                <div
                  key={`info-${sensor.key}`}
                  className="bg-black/20 border border-white/5 rounded-lg p-4 space-y-2"
                  style={{ borderRightWidth: '3px', borderRightColor: sensor.color }}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-sm" style={{ color: sensor.color }}>{sensor.label}</h3>
                    <span className="text-[11px] font-mono bg-white/5 px-2 py-0.5 rounded">
                      {sensor.normal[0]}–{sensor.normal[1]} {sensor.unit}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground/90 leading-relaxed">{sensor.info}</p>
                  <div className="pt-2 border-t border-white/5 flex items-center gap-2">
                    <span className="text-[10px] text-muted-foreground/60">المصدر:</span>
                    <span className="text-[10px] text-primary/80 font-medium">{sensor.source}</span>
                  </div>
                </div>
              ))}
              <div className="md:col-span-2 mt-2 p-3 rounded-lg bg-primary/5 border border-primary/20 text-xs text-muted-foreground">
                <p className="font-semibold text-primary mb-1">المراجع الرئيسية:</p>
                <ul className="space-y-1 list-disc pr-5">
                  <li>UC Davis Vegetable Research & Information Center (vric.ucdavis.edu)</li>
                  <li>UC IPM - Statewide Integrated Pest Management Program (ipm.ucanr.edu)</li>
                  <li>UF/IFAS Extension - University of Florida (edis.ifas.ufl.edu)</li>
                  <li>Haifa Group - Nutritional Recommendations for Tomato (haifa-group.com)</li>
                  <li>FAO - Food and Agriculture Organization (fao.org)</li>
                  <li>USDA Agricultural Research Service (ars.usda.gov)</li>
                </ul>
              </div>
            </div>
          </details>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {SENSORS.map((sensor, i) => (
                <motion.div
                  key={sensor.key}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <Card className="bg-card/50 backdrop-blur-sm border-white/5 overflow-hidden group">
                    <CardContent className="p-4 relative">
                      <div
                        className="absolute top-4 left-4 w-2 h-2 rounded-full"
                        style={{ backgroundColor: sensor.color, boxShadow: `0 0 8px ${sensor.color}` }}
                      />
                      <label className="text-sm text-muted-foreground block mb-2">{sensor.label}</label>
                      <div className="flex items-center gap-2">
                        <Input
                          dir="ltr"
                          type="number"
                          value={inputs[sensor.key] || ''}
                          onChange={(e) => setInputs(prev => ({ ...prev, [sensor.key]: e.target.value }))}
                          className="font-mono text-lg bg-black/20 border-white/10 focus-visible:ring-1 focus-visible:ring-primary/50 text-right"
                          placeholder="0.0"
                        />
                        <span className="text-xs text-muted-foreground font-mono w-10 text-left">{sensor.unit}</span>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Activity Log */}
          <div className="lg:col-span-1">
            <Card className={`flex flex-col bg-card/50 backdrop-blur-sm border-white/5 transition-all duration-300
              ${logExpanded ? 'h-[calc(100vh-8rem)] min-h-[500px]' : 'h-14 overflow-hidden'}`}>
              <div
                className="p-4 border-b border-white/5 flex items-center justify-between shrink-0 cursor-pointer select-none hover:bg-white/5 transition-colors"
                onClick={() => setLogExpanded(v => !v)}
              >
                <div className="flex items-center gap-2">
                  <h2 className="font-semibold text-lg">📋 سجل القراءات</h2>
                  <span className="text-xs text-muted-foreground bg-white/5 px-2 py-1 rounded-full">{logs.length} قراءة</span>
                </div>
                <motion.span
                  animate={{ rotate: logExpanded ? 0 : 180 }}
                  transition={{ duration: 0.2 }}
                  className="text-muted-foreground text-sm"
                >▼</motion.span>
              </div>
              {logExpanded && (
                <ScrollArea className="flex-1 p-4 pt-2">
                  {logs.length === 0 ? (
                    <p className="text-muted-foreground/50 text-sm text-center py-8">لا توجد قراءات بعد</p>
                  ) : (
                    <div className="space-y-2">
                      {logs.map((log) => (
                        <div key={log.id} className="p-3 rounded-lg bg-black/20 border border-white/5 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-mono text-muted-foreground">#{log.readNumber}</span>
                            <span className="text-xs font-mono text-muted-foreground">{log.timestamp}</span>
                          </div>
                          {log.stageLabel && (
                            <div className="flex items-center gap-1.5 text-xs">
                              <span>{log.stageIcon}</span>
                              <span style={{ color: log.stageColor ?? undefined }}>{log.stageLabel}</span>
                            </div>
                          )}
                          <div className="grid grid-cols-3 gap-1 text-xs font-mono">
                            {SENSORS.map(s => (
                              <div key={s.key}>
                                <span className="text-muted-foreground">{s.label}: </span>
                                <span>{log.values[s.key]?.toFixed(1)}</span>
                              </div>
                            ))}
                          </div>
                          {log.alerts.length > 0 && (
                            <div className="space-y-1">
                              {log.alerts.map((a, i) => (
                                <p key={i} className="text-[11px] text-red-400/80">{a}</p>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </ScrollArea>
              )}
            </Card>
          </div>
        </div>

        <footer className="text-center text-xs text-muted-foreground/50 pb-8">
          🌿 حارس الحقل v3.0 — نظام مراقبة ذكي لزراعة الطماطم
        </footer>
      </div>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <TooltipProvider>
          <WouterRouter>
            <Switch>
              <Route path="/" component={Home} />
              <Route component={NotFound} />
            </Switch>
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

export default App;
