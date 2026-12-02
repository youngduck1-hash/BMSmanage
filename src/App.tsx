// @ts-nocheck
// Facilities Management Studio & App (v11.2.0)
// 구성: 첨부 시설관리 앱 전 페이지(1P~21P) + 실시간 미리보기 + 코드 뷰어/편집기 + 내보내기 + 버전 히스토리 관리
import React, { useState, useEffect, useRef, useMemo } from "react";
import { initializeApp } from "firebase/app";
import {
  getAuth,
  signInAnonymously,
  signInWithCustomToken,
  onAuthStateChanged,
} from "firebase/auth";
import {
  getFirestore,
  doc,
  setDoc,
  getDocs,
  onSnapshot,
  collection,
} from "firebase/firestore";
import {
  Save,
  CheckCircle,
  RefreshCw,
  History,
  Settings,
  Copy,
  ZoomIn,
  ZoomOut,
  Crosshair,
  X,
  PauseCircle,
  PlayCircle,
  Wrench,
  Code,
  Eye,
  Download,
  Upload,
  GitBranch,
  RotateCcw,
  Trash2,
  FileCode,
  FileText,
  Smartphone,
  Tablet,
  Monitor,
  Maximize2,
  Minimize2,
  Plus,
  Search,
  AlertTriangle,
  ArrowLeftRight,
  Printer,
  Share2,
} from "lucide-react";

// ============================================================================
// 1. Firebase 초기화 및 안전한 환경 설정
// ============================================================================
const CUSTOM_FIREBASE_CONFIG = {
  apiKey: "AIzaSyCjbAJhw4993qGYTxI-Y77EAK9ddU2DKTM",
  authDomain: "bms-check-list.firebaseapp.com",
  databaseURL:
    "https://bms-check-list-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "bms-check-list",
  storageBucket: "bms-check-list.firebasestorage.app",
  messagingSenderId: "321867643048",
  appId: "1:321867643048:web:0095eb2af2d2c9d8ffaa9d",
  measurementId: "G-7MFRBZ4NKB",
};

const isValidFirebaseConfig = (cfg) =>
  Boolean(
    cfg &&
      typeof cfg === "object" &&
      cfg.apiKey &&
      cfg.apiKey !== "demo-key" &&
      cfg.projectId &&
      cfg.projectId !== "demo-project"
  );

const safeParseJson = (raw) => {
  try {
    if (!raw) return null;
    if (typeof raw === "string") return JSON.parse(raw);
    return raw;
  } catch (e) {
    return null;
  }
};

const encodeUtf8Base64 = (str) => {
  try {
    const bytes = new TextEncoder().encode(str);
    let binary = "";
    bytes.forEach((b) => {
      binary += String.fromCharCode(b);
    });
    return window.btoa(binary);
  } catch (e) {
    return "";
  }
};

const decodeUtf8Base64 = (b64) => {
  try {
    const binary = window.atob(b64);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch (e) {
    return "";
  }
};

const parseUrlFirebaseConfig = () => {
  try {
    if (typeof window === "undefined") return null;
    const params = new URLSearchParams(window.location.search);
    const encoded = params.get("fb");
    if (!encoded) return null;
    const parsed = safeParseJson(decodeUtf8Base64(encoded));
    return isValidFirebaseConfig(parsed) ? parsed : null;
  } catch (e) {
    return null;
  }
};

const globalScope = typeof window !== "undefined" ? window : {};
const rawEnvFirebaseConfig =
  typeof __firebase_config !== "undefined"
    ? __firebase_config
    : globalScope.__firebase_config || null;
const rawEnvAppId =
  typeof __app_id !== "undefined" && __app_id
    ? __app_id
    : globalScope.__app_id || "bms-incheon-app";
const rawEnvAuthToken =
  typeof __initial_auth_token !== "undefined" && __initial_auth_token
    ? __initial_auth_token
    : globalScope.__initial_auth_token || null;

const urlFirebaseConfig = parseUrlFirebaseConfig();
const parsedGlobalFirebaseConfig = safeParseJson(rawEnvFirebaseConfig);
const initialFirebaseConfig = isValidFirebaseConfig(parsedGlobalFirebaseConfig)
  ? parsedGlobalFirebaseConfig
  : isValidFirebaseConfig(CUSTOM_FIREBASE_CONFIG)
  ? CUSTOM_FIREBASE_CONFIG
  : isValidFirebaseConfig(urlFirebaseConfig)
  ? urlFirebaseConfig
  : null;

let fbApp = null;
let fbAuth = null;
let fbDb = null;

if (isValidFirebaseConfig(initialFirebaseConfig)) {
  try {
    fbApp = initializeApp(initialFirebaseConfig);
    fbAuth = getAuth(fbApp);
    fbDb = getFirestore(fbApp);
  } catch (e) {
    fbApp = null;
    fbAuth = null;
    fbDb = null;
  }
}

const APP_ID = rawEnvAppId;
const WORKREQ_DIRECT_URL =
  "https://bms-manage.vercel.app/?form=workreq#workreq";

// ============================================================================
// 2. IndexedDB 로컬 저장소 (운영 데이터 + 버전 히스토리 영구 보관)
// ============================================================================
const IDB_NAME = "BMS_FACILITY_STUDIO_DB_V11";
const IDB_STORE = "kv_store";

const openIdb = () =>
  new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") {
        resolve(null);
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE))
          db.createObjectStore(IDB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch (e) {
      resolve(null);
    }
  });

const idbSetItem = async (key, value) => {
  try {
    const db = await openIdb();
    if (!db) return;
    await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch (e) {}
};

const idbGetItem = async (key) => {
  try {
    const db = await openIdb();
    if (!db) return null;
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => resolve(null);
    });
  } catch (e) {
    return null;
  }
};

const idbClearAll = async () => {
  try {
    const db = await openIdb();
    if (!db) return;
    await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch (e) {}
};

// ============================================================================
// 3. 날짜·문자열·이미지·내보내기·Diff 유틸리티
// ============================================================================
const toArray = (v) => (Array.isArray(v) ? v : []);
const pad2 = (n) => String(n).padStart(2, "0");

const getTodayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};
const getYesterdayIso = () => {
  const d = new Date(Date.now() - 86400000);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};
const getMonthStartIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-01`;
};
const getCurrentTimeStr = () => {
  const d = new Date();
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};
const getNowDateTimeStr = () => `${getTodayIso()} ${getCurrentTimeStr()}`;
const formatShortDate = (iso) => {
  if (!iso) return "";
  const m = String(iso).match(/(\d{2,4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return String(iso);
  return `${m[1].slice(-2)}-${pad2(m[2])}-${pad2(m[3])}`;
};
const generateId = (prefix = "id") =>
  `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
const formatComma = (num) => {
  const n = Number(String(num ?? 0).replace(/,/g, ""));
  return Number.isFinite(n) ? n.toLocaleString("ko-KR") : "0";
};

const copyTextSafely = (text) => {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch (e) {
    return false;
  }
};

const downloadTextFile = (
  filename,
  content,
  mimeType = "text/plain;charset=utf-8"
) => {
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch (e) {
    return false;
  }
};

const compressImageToBase64 = (file, maxWidth = 400, quality = 0.65) =>
  new Promise((resolve) => {
    if (!file) return resolve("");
    const reader = new FileReader();
    reader.onload = (ev) => {
      const src = String(ev?.target?.result || "");
      const img = new Image();
      img.onload = () => {
        const renderAt = (wLimit, q) => {
          const canvas = document.createElement("canvas");
          const scale = img.width > wLimit ? wLimit / img.width : 1;
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext("2d");
          if (!ctx) return src;
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          return canvas.toDataURL("image/jpeg", q);
        };
        let out = renderAt(maxWidth, quality);
        if (out.length > 200000) out = renderAt(300, 0.5);
        if (out.length > 200000) out = renderAt(240, 0.42);
        resolve(out);
      };
      img.onerror = () => resolve(src.length <= 220000 ? src : "");
      img.src = src;
    };
    reader.onerror = () => resolve("");
    reader.readAsDataURL(file);
  });

const renderAdjustedPlateImage = (
  srcDataUrl,
  zoom = 1,
  offsetX = 0,
  offsetY = 0
) =>
  new Promise((resolve) => {
    if (!srcDataUrl) return resolve("");
    const img = new Image();
    img.onload = () => {
      const w = 360;
      const h = 240;
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(srcDataUrl);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, w, h);
      const baseScale = Math.max(w / img.width, h / img.height);
      const drawW = img.width * baseScale * zoom;
      const drawH = img.height * baseScale * zoom;
      ctx.drawImage(
        img,
        (w - drawW) / 2 + offsetX,
        (h - drawH) / 2 + offsetY,
        drawW,
        drawH
      );
      resolve(canvas.toDataURL("image/jpeg", 0.72));
    };
    img.onerror = () => resolve(srcDataUrl);
    img.src = srcDataUrl;
  });

const exportHtmlReport = async (mode, filename, title, htmlBody) => {
  const fullHtml = `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/><title>${title}</title><style>body{font-family:'Malgun Gothic',sans-serif;margin:16px;color:#111;background:#fff}h2{background:#1f497d;color:#fff;padding:10px 14px;border-radius:10px;text-align:center;margin:0 0 12px}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #333;padding:6px;text-align:center;vertical-align:middle}th{background:#e2e8f0;font-weight:900}img{border-radius:6px;object-fit:cover}@media print{.no-print{display:none!important}body{margin:6mm}}</style></head><body>${htmlBody}</body></html>`;

  if (mode === "print" || mode === "pdf") {
    const win = window.open("", "_blank");
    if (win) {
      win.document.open();
      win.document.write(fullHtml);
      win.document.close();
      setTimeout(() => {
        try {
          win.focus();
          win.print();
        } catch (e) {}
      }, 300);
      return true;
    }
    return false;
  }

  const blob = new Blob([fullHtml], { type: "text/html;charset=utf-8" });
  if (mode === "share" && navigator.share) {
    try {
      const file = new File([blob], filename, { type: "text/html" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title, files: [file] });
        return true;
      }
    } catch (e) {}
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
};

// 줄 단위 코드 비교(Diff) 계산 (LCS)
const computeLineDiff = (baseText = "", targetText = "") => {
  const a = String(baseText).split("\n").slice(0, 350);
  const b = String(targetText).split("\n").slice(0, 350);
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] =
        a[i] === b[j]
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const rows = [];
  let i = 0;
  let j = 0;
  let added = 0;
  let removed = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      rows.push({ type: "same", lineA: i + 1, lineB: j + 1, text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rows.push({ type: "del", lineA: i + 1, lineB: "", text: a[i] });
      removed++;
      i++;
    } else {
      rows.push({ type: "add", lineA: "", lineB: j + 1, text: b[j] });
      added++;
      j++;
    }
  }
  while (i < m) {
    rows.push({ type: "del", lineA: i + 1, lineB: "", text: a[i++] });
    removed++;
  }
  while (j < n) {
    rows.push({ type: "add", lineA: "", lineB: j + 1, text: b[j++] });
    added++;
  }
  return { rows, added, removed };
};

const suggestNextVersion = (ver = "v11.2.0") => {
  const m = String(ver).match(/^v?(\d+)\.(\d+)\.(\d+)/);
  return m ? `v${m[1]}.${m[2]}.${Number(m[3]) + 1}` : "v11.2.1";
};

// ============================================================================
// 4. 기본 에셋 및 초기 운영 데이터
// ============================================================================
const DEFAULT_BEFORE_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="120" viewBox="0 0 160 120"><rect width="160" height="120" fill="#d6c6b2"/><rect x="0" y="0" width="160" height="28" fill="#efe9df"/><circle cx="38" cy="14" r="5" fill="#fff9c4"/><circle cx="80" cy="14" r="5" fill="#fff9c4"/><circle cx="122" cy="14" r="5" fill="#fff9c4"/><rect x="10" y="42" width="38" height="68" fill="#8b6b4a" rx="3"/><rect x="54" y="54" width="52" height="56" fill="#475569" rx="3"/><rect x="112" y="34" width="40" height="76" fill="#a67c52" rx="3"/><text x="80" y="114" font-size="10" fill="#1e293b" font-family="sans-serif" font-weight="bold" text-anchor="middle">점등 상태 (미소등)</text></svg>'
)}`;
const DEFAULT_AFTER_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="120" viewBox="0 0 160 120"><rect width="160" height="120" fill="#1e293b"/><rect x="0" y="0" width="160" height="28" fill="#0f172a"/><rect x="10" y="42" width="38" height="68" fill="#3b2f24" rx="3"/><rect x="54" y="54" width="52" height="56" fill="#334155" rx="3"/><rect x="112" y="34" width="40" height="76" fill="#473628" rx="3"/><text x="80" y="114" font-size="10" fill="#cbd5e1" font-family="sans-serif" font-weight="bold" text-anchor="middle">소등 완료</text></svg>'
)}`;

const DEFAULT_PARKING_CARS = [
  { id: "car_1", plate: "08루4071", brand: "2F 마인드브릿지" },
  { id: "car_2", plate: "103소9838", brand: "1F 엘칸토" },
  { id: "car_3", plate: "107도7957", brand: "4F 쉬즈미스" },
  { id: "car_4", plate: "11우7877", brand: "7F 휠라키즈" },
  { id: "car_5", plate: "124다6768", brand: "3F 코데즈컴바인" },
  { id: "car_6", plate: "126주6389", brand: "4F 시즈막스" },
];

const DEFAULT_NIGHT_RECORD = {
  id: "n1",
  floor: "10F",
  brandName: "10층 공실 창고\n(구 신복관)",
  issue: "미소등",
  resolution: "소등조치",
  beforePhoto: DEFAULT_BEFORE_SVG,
  afterPhoto: DEFAULT_AFTER_SVG,
  date: "2026-10-31",
  time: "22:26",
  author: "김영덕",
  branch: "인천점",
  itemUpdatedAt: 1793453160000,
  deleted: false,
};

const NIGHT_FLOORS = [
  "11F",
  "10F",
  "9F",
  "8F",
  "7F",
  "6F",
  "5F",
  "4F",
  "3F",
  "2F",
  "1F",
  "B1",
  "B2",
  "B3",
  "B4",
];
const NIGHT_PRESETS = [
  { issue: "미소등", resolution: "소등조치" },
  { issue: "밸브열림", resolution: "잠금조치" },
  { issue: "선풍기 ON", resolution: "OFF조치" },
  { issue: "전열기 ON", resolution: "전원차단" },
  { issue: "출입문 열림", resolution: "시건조치" },
];

const createDefaultWorkReqForm = () => ({
  id: generateId("wr"),
  date: getTodayIso(),
  brandName: "",
  workContent: "",
  workerCount: "3",
  workFloor: "10층",
  periodStart: getTodayIso(),
  periodEnd: getTodayIso(),
  timeStart: "21",
  timeEnd: "23",
  companyName: "",
  workers: [
    { role: "현장책임자", name: "", phone: "" },
    { role: "안전관리자", name: "", phone: "" },
    { role: "작업자1", name: "", phone: "" },
    { role: "작업자2", name: "", phone: "" },
    { role: "작업자3", name: "", phone: "" },
  ],
  etcRequest: "",
  returnItems: "일반공구",
  welding: {
    o2Qty: "10",
    o2Loc: "1층 작업공간",
    elecKw: "10",
    elecCnt: "1",
    elecLoc: "현장",
    argonKw: "10",
    argonCnt: "1",
    argonLoc: "현장",
  },
  oil: {
    paintQty: "10",
    paintLoc: "1층 작업공간",
    thinnerQty: "10",
    thinnerLoc: "현장",
    etcQty: "10",
    etcLoc: "현장",
  },
  complianceSigned: false,
  liabilitySigned: false,
  agreed: true,
  contractorName: "",
  contractorCeo: "",
  contractorPhone: "",
  agentName: "",
  agentPosition: "",
  agentPhone: "",
});

const DEFAULT_WORKREQ_LIST = [
  {
    ...createDefaultWorkReqForm(),
    id: "wr_default_1",
    date: "2026-11-09",
    workFloor: "1층",
    brandName: "설화수",
    workContent: "매장 조명 보수",
    timeStart: "21",
    timeEnd: "23",
    companyName: "OO실업",
    workers: [
      { role: "현장책임자", name: "박현수", phone: "010-1234-5678" },
      { role: "안전관리자", name: "김철수", phone: "010-2222-3333" },
      { role: "작업자1", name: "이영희", phone: "010-4444-5555" },
      { role: "작업자2", name: "", phone: "" },
      { role: "작업자3", name: "", phone: "" },
    ],
    etcRequest: "매장조명 및 지하2층 승강기 가동 요청",
    complianceSigned: true,
    liabilitySigned: true,
    contractorName: "OO실업",
    contractorCeo: "박대표",
    contractorPhone: "010-9876-5432",
    agentName: "김매니저",
    agentPosition: "매니저",
    agentPhone: "010-5555-7777",
  },
];

const DEFAULT_ENV_RECORDS = [
  {
    id: "env_default_1",
    floor: "B2",
    location: "지하2층 주차장 동측 통로",
    problem: "형광등 깜빡임 및 배선 커버 탈락",
    action: "LED 등기구 교체 및 배선 커버 고정 완료",
    beforePhoto: DEFAULT_BEFORE_SVG,
    afterPhoto: DEFAULT_AFTER_SVG,
    regDate: "2026-11-28",
    completeDate: "2026-11-30",
    status: "completed",
    author: "김영덕",
    updatedAtMs: 1796000000000,
  },
];

const DEFAULT_UTILITY_DATA = [
  {
    month: "1월",
    elecPrev: 42500,
    elecCurr: 41200,
    waterPrev: 3200,
    waterCurr: 3150,
    gasPrev: 8400,
    gasCurr: 7900,
  },
  {
    month: "2월",
    elecPrev: 39800,
    elecCurr: 38900,
    waterPrev: 2950,
    waterCurr: 2880,
    gasPrev: 7800,
    gasCurr: 7500,
  },
  {
    month: "3월",
    elecPrev: 41200,
    elecCurr: 40500,
    waterPrev: 3100,
    waterCurr: 3020,
    gasPrev: 6200,
    gasCurr: 5900,
  },
  {
    month: "10월",
    elecPrev: 44100,
    elecCurr: 42800,
    waterPrev: 3340,
    waterCurr: 3210,
    gasPrev: 4100,
    gasCurr: 3950,
  },
  {
    month: "11월",
    elecPrev: 45200,
    elecCurr: 43900,
    waterPrev: 3420,
    waterCurr: 3310,
    gasPrev: 6900,
    gasCurr: 6650,
  },
  {
    month: "12월",
    elecPrev: 48600,
    elecCurr: 47200,
    waterPrev: 3580,
    waterCurr: 3490,
    gasPrev: 9100,
    gasCurr: 8850,
  },
];

const mergeNightRecords = (localList, remoteList, deletedIds = []) => {
  const delSet = new Set(toArray(deletedIds));
  const map = new Map();
  const upsert = (raw) => {
    if (!raw || !raw.id || raw.deleted || delSet.has(raw.id)) return;
    const prev = map.get(raw.id);
    if (!prev) map.set(raw.id, raw);
    else {
      const prevTs = Number(prev.itemUpdatedAt) || 0;
      const nextTs = Number(raw.itemUpdatedAt) || 0;
      const newer = nextTs >= prevTs ? raw : prev;
      const older = nextTs >= prevTs ? prev : raw;
      map.set(raw.id, {
        ...older,
        ...newer,
        beforePhoto: newer.beforePhoto || older.beforePhoto || "",
        afterPhoto: newer.afterPhoto || older.afterPhoto || "",
        itemUpdatedAt: Math.max(prevTs, nextTs),
      });
    }
  };
  toArray(localList).forEach(upsert);
  toArray(remoteList).forEach(upsert);
  if (
    !delSet.has(DEFAULT_NIGHT_RECORD.id) &&
    !map.has(DEFAULT_NIGHT_RECORD.id)
  ) {
    map.set(DEFAULT_NIGHT_RECORD.id, DEFAULT_NIGHT_RECORD);
  }
  return Array.from(map.values()).sort((a, b) => {
    const dtA = `${a.date || ""} ${a.time || ""}`;
    const dtB = `${b.date || ""} ${b.time || ""}`;
    return dtB !== dtA
      ? dtB.localeCompare(dtA)
      : (Number(b.itemUpdatedAt) || 0) - (Number(a.itemUpdatedAt) || 0);
  });
};

const mergeEnvRecords = (localList, remoteList) => {
  const map = new Map();
  const upsert = (item) => {
    if (!item || !item.id) return;
    const prev = map.get(item.id);
    if (!prev) map.set(item.id, item);
    else {
      const prevTs = Number(prev.updatedAtMs) || 0;
      const nextTs = Number(item.updatedAtMs) || 0;
      const newer = nextTs >= prevTs ? item : prev;
      const older = nextTs >= prevTs ? prev : item;
      map.set(item.id, {
        ...older,
        ...newer,
        beforePhoto: newer.beforePhoto || older.beforePhoto || "",
        afterPhoto: newer.afterPhoto || older.afterPhoto || "",
        updatedAtMs: Math.max(prevTs, nextTs),
      });
    }
  };
  toArray(localList).forEach(upsert);
  toArray(remoteList).forEach(upsert);
  return Array.from(map.values()).sort(
    (a, b) => (Number(b.updatedAtMs) || 0) - (Number(a.updatedAtMs) || 0)
  );
};

const sortParkingCars = (list) => {
  const map = new Map();
  toArray(list).forEach((item) => {
    if (!item || !item.plate) return;
    const plate = String(item.plate).replace(/\s+/g, "");
    map.set(plate, {
      id: item.id || `car_${plate}`,
      plate,
      brand: String(item.brand || "").trim(),
    });
  });
  return Array.from(map.values()).sort((a, b) =>
    a.plate.localeCompare(b.plate, "ko")
  );
};

// ============================================================================
// 5. 코드 생성기 (React TSX 소스 / 단독 HTML 웹앱 소스)
// ============================================================================
const buildReactTsxSource = ({
  version,
  branchName,
  userName,
  activeProjectId,
  counts,
}) => `// Facilities Management App (${version})
// 지점: ${branchName} | 담당자: ${userName} | Firebase: ${
  activeProjectId || "로컬모드"
}
// 데이터 현황: 등록차량 ${counts.parking}대 / 적발 ${
  counts.violations
}건 / 야간보안 ${counts.night}건 / 작업신청 ${counts.workReq}건 / 환경개선 ${
  counts.env
}건
import React, { useState } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import { getFirestore, doc, setDoc, collection } from 'firebase/firestore';

export const APP_CONFIG = {
  version: '${version}',
  branchName: '${branchName}',
  defaultManager: '${userName}',
  appId: '${APP_ID}',
  workReqDirectUrl: '${WORKREQ_DIRECT_URL}',
  firebaseProjectId: '${activeProjectId || ""}',
  generatedAt: '${getNowDateTimeStr()}'
};

export const PAGES = [
  { p: 1, name: '로그인 / 서버설정' },
  { p: 2, name: '시설관리 항목 (메인)' },
  { p: 4, name: '주차등록' },
  { p: 5, name: '주차적발 (B2~B4)' },
  { p: 10, name: '야간보안 층 선택' },
  { p: 11, name: '야간보안 점검 등록' },
  { p: 12, name: '보안점검 결과표' },
  { p: 13, name: '작업신청서 (QR코드)' },
  { p: 14, name: '작업신청서 (작성하기)' },
  { p: 15, name: '(관리자용) 작업신청서 7열' },
  { p: 16, name: '작업신청서 (출력용)' },
  { p: 17, name: '환경개선 메뉴' },
  { p: 18, name: '환경개선 사전등록 (AS-IS)' },
  { p: 19, name: '환경개선 결과등록 (TO-BE)' },
  { p: 20, name: '환경개선 결과보고' },
  { p: 21, name: '수도광열비 현황 (월)' }
];

export default function FacilitiesManagementApp() {
  const [page, setPage] = useState(1);
  const [branch, setBranch] = useState(APP_CONFIG.branchName);
  const [manager, setManager] = useState(APP_CONFIG.defaultManager);
  const [syncPaused, setSyncPaused] = useState(false);

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white rounded-[32px] p-5 shadow-2xl border-4 border-slate-200">
        <header className="bg-[#1f497d] text-white text-xl font-black py-3.5 rounded-2xl text-center mb-4">
          {branch} 시설관리 시스템 ({APP_CONFIG.version})
        </header>
        <div className="text-xs font-bold text-slate-700 mb-3 flex justify-between">
          <span>담당자: {manager}</span>
          <span>상태: {syncPaused ? '안전정지' : '정상작동'}</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {PAGES.map((item) => (
            <button
              key={item.p}
              onClick={() => setPage(item.p)}
              className={\`p-2 rounded-xl text-left text-[11px] font-black border \${
                page === item.p ? 'bg-[#2952ff] text-white border-[#2952ff]' : 'bg-slate-50 text-slate-800 border-slate-200'
              }\`}
            >
              <div>{item.p}P</div>
              <div className="truncate">{item.name}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
`;

const buildStandaloneHtmlSource = ({
  version,
  branchName,
  userName,
  parkingCars,
  violations,
  nightRecords,
  workReqList,
  envRecords,
  utilityRows,
}) => {
  const safeJson = (obj) =>
    JSON.stringify(obj).replace(/<\/script>/gi, "<\\/script>");
  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>(${branchName}) 시설관리 시스템 ${version}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body { font-family: 'Malgun Gothic', -apple-system, BlinkMacSystemFont, sans-serif; }
    @media print { .no-print { display: none !important; } }
  </style>
</head>
<body class="bg-slate-900 min-h-screen flex items-center justify-center p-3">
  <div class="w-full max-w-md bg-white rounded-[32px] p-4 shadow-2xl border-4 border-slate-200">
    <div class="bg-[#1f497d] text-white rounded-2xl p-4 text-center mb-3">
      <div class="text-xs font-bold opacity-80">${branchName} · 담당자 ${userName}</div>
      <h1 class="text-xl font-black mt-0.5">시설관리 통합 웹앱 (${version})</h1>
    </div>

    <div class="grid grid-cols-5 gap-1 mb-3 no-print text-[11px] font-black">
      <button onclick="showTab('parking')" id="btn-parking" class="tab-btn py-2 rounded-xl bg-blue-600 text-white">주차</button>
      <button onclick="showTab('night')" id="btn-night" class="tab-btn py-2 rounded-xl bg-slate-100 text-slate-700">보안</button>
      <button onclick="showTab('work')" id="btn-work" class="tab-btn py-2 rounded-xl bg-slate-100 text-slate-700">작업</button>
      <button onclick="showTab('env')" id="btn-env" class="tab-btn py-2 rounded-xl bg-slate-100 text-slate-700">환경</button>
      <button onclick="showTab('util')" id="btn-util" class="tab-btn py-2 rounded-xl bg-slate-100 text-slate-700">광열비</button>
    </div>

    <div id="content" class="max-h-[460px] overflow-y-auto text-xs space-y-2"></div>

    <div class="mt-3 flex gap-2 no-print">
      <button onclick="window.print()" class="flex-1 bg-slate-800 text-white font-black py-2.5 rounded-xl text-xs">인쇄 / PDF 저장</button>
    </div>
  </div>

  <script>
    const DATA = {
      parkingCars: ${safeJson(parkingCars)},
      violations: ${safeJson(violations)},
      nightRecords: ${safeJson(nightRecords)},
      workReqList: ${safeJson(workReqList)},
      envRecords: ${safeJson(envRecords)},
      utilityRows: ${safeJson(utilityRows)}
    };

    function showTab(tab) {
      document.querySelectorAll('.tab-btn').forEach(b => {
        b.className = 'tab-btn py-2 rounded-xl bg-slate-100 text-slate-700';
      });
      const activeBtn = document.getElementById('btn-' + tab);
      if (activeBtn) activeBtn.className = 'tab-btn py-2 rounded-xl bg-blue-600 text-white';

      const el = document.getElementById('content');
      if (tab === 'parking') {
        el.innerHTML = '<div class="font-black text-slate-800 mb-1">등록차량 (' + DATA.parkingCars.length + '대) / 적발 (' + DATA.violations.length + '건)</div>' +
          DATA.parkingCars.map(c => '<div class="p-2 bg-slate-50 border rounded-xl flex justify-between"><b>' + c.plate + '</b><span class="text-blue-700 font-bold">' + c.brand + '</span></div>').join('');
      } else if (tab === 'night') {
        el.innerHTML = '<div class="font-black text-slate-800 mb-1">야간보안 점검 (' + DATA.nightRecords.length + '건)</div>' +
          DATA.nightRecords.map(r => '<div class="p-2.5 bg-slate-50 border rounded-xl"><div class="flex justify-between font-black"><span>[' + r.floor + '] ' + r.brandName + '</span><span class="text-slate-500">' + r.date + ' ' + r.time + '</span></div><div class="mt-1"><span class="text-red-600 font-bold">' + r.issue + '</span> ▶ <span class="text-blue-600 font-bold">' + r.resolution + '</span></div></div>').join('');
      } else if (tab === 'work') {
        el.innerHTML = '<div class="font-black text-slate-800 mb-1">작업신청서 (' + DATA.workReqList.length + '건)</div>' +
          DATA.workReqList.map(w => '<div class="p-2.5 bg-slate-50 border rounded-xl"><div class="font-black">[' + w.workFloor + '] ' + w.brandName + ' - ' + w.workContent + '</div><div class="text-slate-600 mt-0.5">' + w.date + ' (' + w.timeStart + '~' + w.timeEnd + '시) / ' + (w.companyName || '-') + '</div></div>').join('');
      } else if (tab === 'env') {
        el.innerHTML = '<div class="font-black text-slate-800 mb-1">환경개선 (' + DATA.envRecords.length + '건)</div>' +
          (DATA.envRecords.length ? DATA.envRecords.map(e => '<div class="p-2.5 bg-slate-50 border rounded-xl"><div class="font-black">[' + e.floor + '] ' + e.location + '</div><div class="text-red-600 mt-0.5">AS-IS: ' + e.problem + '</div><div class="text-blue-700">TO-BE: ' + (e.action || '조치대기') + '</div></div>').join('') : '<div class="text-center text-slate-400 py-8">등록된 내역 없음</div>');
      } else if (tab === 'util') {
        el.innerHTML = '<div class="font-black text-slate-800 mb-1">수도광열비 현황 (' + DATA.utilityRows.length + '개월)</div>' +
          '<table class="w-full border text-center"><thead class="bg-slate-100"><tr><th class="border p-1">월</th><th class="border p-1">전기</th><th class="border p-1">수도</th><th class="border p-1">가스</th></tr></thead><tbody>' +
          DATA.utilityRows.map(u => '<tr><td class="border p-1 font-black">' + u.month + '</td><td class="border p-1">' + Number(u.elecCurr).toLocaleString() + '</td><td class="border p-1">' + Number(u.waterCurr).toLocaleString() + '</td><td class="border p-1">' + Number(u.gasCurr).toLocaleString() + '</td></tr>').join('') +
          '</tbody></table>';
      }
    }
    showTab('parking');
  </script>
</body>
</html>`;
};

const createInitialVersionHistory = () => {
  const baseCounts = {
    parking: DEFAULT_PARKING_CARS.length,
    violations: 0,
    night: 1,
    workReq: DEFAULT_WORKREQ_LIST.length,
    env: DEFAULT_ENV_RECORDS.length,
  };
  const v1120Tsx = buildReactTsxSource({
    version: "v11.2.0",
    branchName: "인천점",
    userName: "김영덕",
    activeProjectId: "",
    counts: baseCounts,
  });
  const v1120Html = buildStandaloneHtmlSource({
    version: "v11.2.0",
    branchName: "인천점",
    userName: "김영덕",
    parkingCars: DEFAULT_PARKING_CARS,
    violations: [],
    nightRecords: [DEFAULT_NIGHT_RECORD],
    workReqList: DEFAULT_WORKREQ_LIST,
    envRecords: DEFAULT_ENV_RECORDS,
    utilityRows: DEFAULT_UTILITY_DATA,
  });
  const v1110Tsx = buildReactTsxSource({
    version: "v11.1.0",
    branchName: "인천점",
    userName: "김영덕",
    activeProjectId: "",
    counts: { ...baseCounts, env: 0 },
  }).replace("정상작동", "안전점검모드");

  return [
    {
      id: "ver_11_2_0",
      version: "v11.2.0",
      date: "2026-12-02 13:38",
      author: "김영덕",
      tag: "기능추가",
      title:
        "코드·미리보기·내보내기 스튜디오 & 버전 히스토리 통합 (1P~21P 완성)",
      details:
        "작업신청서 하단/관리자 7열/출력용, 환경개선(AS-IS/TO-BE/결과보고), 수도광열비 전 화면 완성 및 코드 편집·내보내기·버전 Diff/복원 탑재.",
      codeTsx: v1120Tsx,
      codeHtml: v1120Html,
      configSnapshot: { branchName: "인천점", userName: "김영덕" },
      dataSnapshot: {
        parkingCars: DEFAULT_PARKING_CARS,
        violations: [],
        nightRecords: [DEFAULT_NIGHT_RECORD],
        workReqList: DEFAULT_WORKREQ_LIST,
        envRecords: DEFAULT_ENV_RECORDS,
        utilityRows: DEFAULT_UTILITY_DATA,
      },
    },
    {
      id: "ver_11_1_0",
      version: "v11.1.0",
      date: "2026-12-02 09:30",
      author: "김영덕",
      tag: "안정화",
      title: "클린 빌드 및 단계별 안전 점검 모드 추가",
      details: "자동연동 정지/재개 스위치 및 단계별 바로가기 메뉴 추가.",
      codeTsx: v1110Tsx,
      codeHtml: v1120Html.replace(/v11\.2\.0/g, "v11.1.0"),
      configSnapshot: { branchName: "인천점", userName: "김영덕" },
      dataSnapshot: {
        parkingCars: DEFAULT_PARKING_CARS,
        violations: [],
        nightRecords: [DEFAULT_NIGHT_RECORD],
        workReqList: DEFAULT_WORKREQ_LIST,
        envRecords: [],
        utilityRows: DEFAULT_UTILITY_DATA,
      },
    },
  ];
};

// 디바이스 크기별 앱 래퍼
function PageShell({ deviceMode = "mobile", children }) {
  const widthClass =
    deviceMode === "mobile"
      ? "max-w-[390px]"
      : deviceMode === "tablet"
      ? "max-w-[660px]"
      : "max-w-2xl";
  return (
    <div
      className="w-full flex items-start justify-center p-2 sm:p-4 pb-10 notranslate"
      translate="no"
    >
      <div
        className={`w-full ${widthClass} bg-white rounded-[34px] p-4 shadow-2xl border-4 border-slate-200 flex flex-col min-h-[640px] transition-all`}
      >
        {children}
      </div>
    </div>
  );
}

// ============================================================================
// 6. 메인 통합 컴포넌트 (스튜디오 워크스페이스 + 시설관리 앱 1P~21P)
// ============================================================================
export default function App() {
  const getInitialPage = () => {
    try {
      if (
        typeof window !== "undefined" &&
        (window.location.href || "").includes("workreq")
      )
        return 14;
    } catch (e) {}
    return 1;
  };

  // 스튜디오 상태
  const [studioTab, setStudioTab] = useState("preview"); // 'preview' | 'code' | 'export' | 'history'
  const [fullscreenApp, setFullscreenApp] = useState(false);
  const [previewDevice, setPreviewDevice] = useState("mobile"); // 'mobile' | 'tablet' | 'desktop'
  const [previewEngine, setPreviewEngine] = useState("react"); // 'react' | 'html'

  // 코드 편집기 상태
  const [codeFormat, setCodeFormat] = useState("tsx"); // 'tsx' | 'html' | 'json'
  const [customTsxCode, setCustomTsxCode] = useState("");
  const [customHtmlCode, setCustomHtmlCode] = useState("");
  const [customJsonCode, setCustomJsonCode] = useState("");
  const [isCodeDirty, setIsCodeDirty] = useState(false);
  const [codeSearch, setCodeSearch] = useState("");
  const [codeFontSize, setCodeFontSize] = useState(12);

  // 버전 히스토리 상태
  const [versionHistory, setVersionHistory] = useState(() =>
    createInitialVersionHistory()
  );
  const [activeVersionId, setActiveVersionId] = useState("ver_11_2_0");
  const [historyTagFilter, setHistoryTagFilter] = useState("전체");
  const [historySearch, setHistorySearch] = useState("");
  const [diffBaseId, setDiffBaseId] = useState("ver_11_1_0");
  const [diffTargetId, setDiffTargetId] = useState("ver_11_2_0");
  const [diffCodeType, setDiffCodeType] = useState("tsx");
  const [showNewVersionModal, setShowNewVersionModal] = useState(false);
  const [newVerForm, setNewVerForm] = useState({
    version: "v11.2.1",
    tag: "기능추가",
    title: "",
    details: "",
  });
  const [rollbackTarget, setRollbackTarget] = useState(null);
  const [restoreWithData, setRestoreWithData] = useState(true);
  const [deleteVerTarget, setDeleteVerTarget] = useState(null);

  // 시설관리 앱 상태
  const [page, setPage] = useState(getInitialPage);
  const [branchName, setBranchName] = useState("인천점");
  const [userName, setUserName] = useState("김영덕");
  const [selectedMenu, setSelectedMenu] = useState(1);
  const [syncPaused, setSyncPaused] = useState(false);
  const [showStepInspector, setShowStepInspector] = useState(false);

  const dbRef = useRef(fbDb);
  const authRef = useRef(fbAuth);
  const [fbRuntimeKey, setFbRuntimeKey] = useState(0);
  const [user, setUser] = useState(null);
  const [isFirebaseReal, setIsFirebaseReal] = useState(() =>
    isValidFirebaseConfig(initialFirebaseConfig)
  );
  const [activeProjectId, setActiveProjectId] = useState(() =>
    isValidFirebaseConfig(initialFirebaseConfig)
      ? initialFirebaseConfig.projectId
      : ""
  );
  const [cloudErrorMsg, setCloudErrorMsg] = useState("");
  const [showFirebaseSetupModal, setShowFirebaseSetupModal] = useState(false);
  const [firebaseConfigInput, setFirebaseConfigInput] = useState("");
  const [showResetModal, setShowResetModal] = useState(false);
  const [showVersionModal, setShowVersionModal] = useState(false);
  const [showWorkNoticeModal, setShowWorkNoticeModal] = useState(false);

  const [toastMsg, setToastMsg] = useState("");
  const toastTimerRef = useRef(null);
  const showToast = (msg) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(""), 3200);
  };

  // 모듈별 운영 데이터
  const [parkingCars, setParkingCars] = useState(() =>
    sortParkingCars(DEFAULT_PARKING_CARS)
  );
  const [checkedCarIds, setCheckedCarIds] = useState([]);
  const [bulkCarText, setBulkCarText] = useState("");
  const [parkingFloorTab, setParkingFloorTab] = useState("B2");
  const [violations, setViolations] = useState([]);
  const [plateModal, setPlateModal] = useState({
    open: false,
    editId: null,
    rawPhoto: "",
    plate: "",
    brand: "",
    floor: "B2",
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
  });
  const lastParkingTsRef = useRef(0);

  const [nightFloor, setNightFloor] = useState("4F");
  const [nightRecords, setNightRecords] = useState(() => [
    DEFAULT_NIGHT_RECORD,
  ]);
  const [nightCloudCount, setNightCloudCount] = useState(0);
  const [nightForm, setNightForm] = useState({
    brandName: "",
    issue: "미소등",
    resolution: "소등조치",
    beforePhoto: "",
    afterPhoto: "",
  });
  const [isPhotoProcessing, setIsPhotoProcessing] = useState(false);
  const [isSavingNight, setIsSavingNight] = useState(false);
  const [nightPeriodTab, setNightPeriodTab] = useState("all");
  const [nightDateFilter, setNightDateFilter] = useState({
    start: "2026-10-31",
    end: getTodayIso(),
  });
  const [checkedNightIds, setCheckedNightIds] = useState(["n1"]);
  const deletedNightIdsRef = useRef([]);
  const localRecentNightIdsRef = useRef(new Set());
  const isCloudLoadedRef = useRef(false);

  const [workReqList, setWorkReqList] = useState(DEFAULT_WORKREQ_LIST);
  const [workReqForm, setWorkReqForm] = useState(createDefaultWorkReqForm);
  const [selectedWorkReqId, setSelectedWorkReqId] = useState("wr_default_1");
  const [checkedWorkReqIds, setCheckedWorkReqIds] = useState([]);
  const [workReqPeriodTab, setWorkReqPeriodTab] = useState("all");
  const [workReqDateFilter, setWorkReqDateFilter] = useState({
    start: getMonthStartIso(),
    end: getTodayIso(),
  });
  const [showWeldingBox, setShowWeldingBox] = useState(true);
  const [showComplianceBox, setShowComplianceBox] = useState(true);
  const [showLiabilityBox, setShowLiabilityBox] = useState(true);
  const [shortWorkUrl, setShortWorkUrl] = useState("");
  const [useShortUrl, setUseShortUrl] = useState(true);

  const [envRecords, setEnvRecords] = useState(DEFAULT_ENV_RECORDS);
  const [envPreForm, setEnvPreForm] = useState({
    floor: "1F",
    location: "",
    problem: "",
    beforePhoto: "",
  });
  const [envResultForm, setEnvResultForm] = useState({
    selectedId: "",
    action: "",
    completeDate: getTodayIso(),
    afterPhoto: "",
  });
  const [checkedEnvIds, setCheckedEnvIds] = useState([]);

  const [utilityRows, setUtilityRows] = useState(DEFAULT_UTILITY_DATA);
  const [selectedUtilIdx, setSelectedUtilIdx] = useState(4);
  const [newMonthLabel, setNewMonthLabel] = useState("");

  const activeVersionObj = useMemo(
    () =>
      versionHistory.find((v) => v.id === activeVersionId) || versionHistory[0],
    [versionHistory, activeVersionId]
  );
  const APP_VERSION = activeVersionObj?.version || "v11.2.0";

  // 실시간 코드 생성
  const generatedTsxCode = useMemo(
    () =>
      buildReactTsxSource({
        version: APP_VERSION,
        branchName,
        userName,
        activeProjectId,
        counts: {
          parking: parkingCars.length,
          violations: violations.length,
          night: nightRecords.length,
          workReq: workReqList.length,
          env: envRecords.length,
        },
      }),
    [
      APP_VERSION,
      branchName,
      userName,
      activeProjectId,
      parkingCars.length,
      violations.length,
      nightRecords.length,
      workReqList.length,
      envRecords.length,
    ]
  );

  const generatedHtmlCode = useMemo(
    () =>
      buildStandaloneHtmlSource({
        version: APP_VERSION,
        branchName,
        userName,
        parkingCars,
        violations,
        nightRecords,
        workReqList,
        envRecords,
        utilityRows,
      }),
    [
      APP_VERSION,
      branchName,
      userName,
      parkingCars,
      violations,
      nightRecords,
      workReqList,
      envRecords,
      utilityRows,
    ]
  );

  const generatedJsonCode = useMemo(
    () =>
      JSON.stringify(
        {
          meta: {
            version: APP_VERSION,
            branchName,
            userName,
            exportedAt: getNowDateTimeStr(),
          },
          parkingCars,
          violations,
          nightRecords,
          workReqList,
          envRecords,
          utilityRows,
        },
        null,
        2
      ),
    [
      APP_VERSION,
      branchName,
      userName,
      parkingCars,
      violations,
      nightRecords,
      workReqList,
      envRecords,
      utilityRows,
    ]
  );

  useEffect(() => {
    if (!isCodeDirty) {
      setCustomTsxCode(generatedTsxCode);
      setCustomHtmlCode(generatedHtmlCode);
      setCustomJsonCode(generatedJsonCode);
    }
  }, [generatedTsxCode, generatedHtmlCode, generatedJsonCode, isCodeDirty]);

  // 단축 URL 조회
  useEffect(() => {
    if (syncPaused || page !== 13 || shortWorkUrl) return;
    let active = true;
    fetch(
      `https://tinyurl.com/api-create.php?url=${encodeURIComponent(
        WORKREQ_DIRECT_URL
      )}`
    )
      .then((r) => (r.ok ? r.text() : ""))
      .then((txt) => {
        if (active && txt && txt.startsWith("https://tinyurl.com/"))
          setShortWorkUrl(txt.trim());
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [page, shortWorkUrl, syncPaused]);

  // IndexedDB 초기 복원
  useEffect(() => {
    let mounted = true;
    const initLocal = async () => {
      if (urlFirebaseConfig) {
        await idbSetItem("custom_firebase_config", urlFirebaseConfig);
      } else if (!isValidFirebaseConfig(initialFirebaseConfig)) {
        const savedCfg = await idbGetItem("custom_firebase_config");
        if (mounted && isValidFirebaseConfig(savedCfg)) {
          try {
            const customApp = initializeApp(
              savedCfg,
              `bms_custom_${Date.now()}`
            );
            authRef.current = getAuth(customApp);
            dbRef.current = getFirestore(customApp);
            setIsFirebaseReal(true);
            setActiveProjectId(savedCfg.projectId);
            setFbRuntimeKey((k) => k + 1);
          } catch (e) {}
        }
      }

      const [
        savedCars,
        savedViols,
        savedNight,
        savedWr,
        savedEnv,
        savedUtil,
        savedVers,
      ] = await Promise.all([
        idbGetItem("parking_registered_cars"),
        idbGetItem("parking_violations"),
        idbGetItem("night_data"),
        idbGetItem("workreq_data"),
        idbGetItem("env_data"),
        idbGetItem("utility_data"),
        idbGetItem("bms_version_history_v1"),
      ]);

      if (!mounted) return;
      if (savedCars?.items?.length) {
        lastParkingTsRef.current = Number(savedCars.updatedAtMs) || 0;
        setParkingCars(sortParkingCars(savedCars.items));
      }
      if (Array.isArray(savedViols)) setViolations(savedViols);
      if (savedNight?.items) {
        if (Array.isArray(savedNight.deletedIds)) {
          deletedNightIdsRef.current = Array.from(
            new Set([...deletedNightIdsRef.current, ...savedNight.deletedIds])
          );
        }
        setNightRecords((prev) =>
          mergeNightRecords(prev, savedNight.items, deletedNightIdsRef.current)
        );
      }
      if (Array.isArray(savedWr) && savedWr.length) setWorkReqList(savedWr);
      if (Array.isArray(savedEnv) && savedEnv.length) setEnvRecords(savedEnv);
      if (Array.isArray(savedUtil) && savedUtil.length)
        setUtilityRows(savedUtil);
      if (Array.isArray(savedVers) && savedVers.length) {
        setVersionHistory(savedVers);
        setActiveVersionId(savedVers[0].id);
        setDiffTargetId(savedVers[0].id);
        if (savedVers[1]) setDiffBaseId(savedVers[1].id);
      }
    };
    initLocal();
    return () => {
      mounted = false;
    };
  }, []);

  // Firebase 인증
  useEffect(() => {
    if (syncPaused || !isFirebaseReal || !authRef.current) {
      if (syncPaused) setUser(null);
      return;
    }
    const activeAuth = authRef.current;
    const doAuth = async () => {
      try {
        if (rawEnvAuthToken && activeAuth === fbAuth) {
          await signInWithCustomToken(activeAuth, rawEnvAuthToken).catch(() =>
            signInAnonymously(activeAuth)
          );
        } else {
          await signInAnonymously(activeAuth);
        }
      } catch (e) {
        setCloudErrorMsg(String(e?.message || "인증 오류"));
      }
    };
    doAuth();
    const unsub = onAuthStateChanged(activeAuth, (u) => {
      setUser(u);
      if (u) setCloudErrorMsg("");
    });
    return () => unsub();
  }, [fbRuntimeKey, isFirebaseReal, syncPaused]);

  // 야간보안 실시간 구독
  useEffect(() => {
    if (syncPaused || !user || !isFirebaseReal || !dbRef.current) return;
    const nightColRef = collection(
      dbRef.current,
      "artifacts",
      APP_ID,
      "public",
      "data",
      "night_records"
    );
    const unsub = onSnapshot(
      nightColRef,
      (snap) => {
        const activeItems = [];
        const deletedIds = [];
        let hasRemoteUpdate = false;
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          if (!d) return;
          const id = d.id || docSnap.id;
          if (d.deleted) deletedIds.push(id);
          else activeItems.push({ ...d, id });
        });
        snap.docChanges().forEach((ch) => {
          if (ch.type === "added" || ch.type === "modified") {
            const d = ch.doc.data() || {};
            const id = d.id || ch.doc.id;
            if (!d.deleted && !localRecentNightIdsRef.current.has(id))
              hasRemoteUpdate = true;
          }
        });
        if (deletedIds.length) {
          deletedNightIdsRef.current = Array.from(
            new Set([...deletedNightIdsRef.current, ...deletedIds])
          );
        }
        setNightCloudCount(activeItems.length);
        setNightRecords((prev) => {
          const merged = mergeNightRecords(
            prev,
            activeItems,
            deletedNightIdsRef.current
          );
          idbSetItem("night_data", {
            items: merged,
            deletedIds: deletedNightIdsRef.current,
            updatedAtMs: Date.now(),
          });
          return merged;
        });
        if (isCloudLoadedRef.current && hasRemoteUpdate)
          showToast("🔔 다른 기기의 야간보안 점검 기록이 반영되었습니다!");
      },
      (err) => setCloudErrorMsg(String(err?.message || "실시간 수신 오류"))
    );
    return () => unsub();
  }, [user, fbRuntimeKey, isFirebaseReal, syncPaused]);

  // 공용 데이터 구독
  useEffect(() => {
    if (syncPaused || !user || !isFirebaseReal || !dbRef.current) return;
    const colRef = collection(
      dbRef.current,
      "artifacts",
      APP_ID,
      "public",
      "data",
      "bms_cloud_store"
    );
    const unsub = onSnapshot(
      colRef,
      (snap) => {
        snap.docChanges().forEach((ch) => {
          if (ch.type !== "added" && ch.type !== "modified") return;
          const id = ch.doc.id;
          const data = ch.doc.data() || {};
          const items = safeParseJson(data.payloadJson);
          if (!Array.isArray(items)) return;

          if (id === "parking_registered_cars") {
            const ts = Number(data.updatedAtMs) || 0;
            if (
              (items.length > 0 || data.explicitlyCleared) &&
              ts >= lastParkingTsRef.current
            ) {
              lastParkingTsRef.current = ts;
              const sorted = sortParkingCars(items);
              setParkingCars(sorted);
              idbSetItem("parking_registered_cars", {
                items: sorted,
                updatedAtMs: ts,
              });
            }
          } else if (id === "parking_violations") {
            setViolations(items);
            idbSetItem("parking_violations", items);
          } else if (id === "workreq_data") {
            setWorkReqList(items);
            idbSetItem("workreq_data", items);
          } else if (id === "env_data") {
            setEnvRecords((prev) => {
              const merged = mergeEnvRecords(prev, items);
              idbSetItem("env_data", merged);
              return merged;
            });
          } else if (id === "utility_data") {
            setUtilityRows(items);
            idbSetItem("utility_data", items);
          }
        });
        isCloudLoadedRef.current = true;
      },
      (err) => setCloudErrorMsg(String(err?.message || "동기화 오류"))
    );
    return () => unsub();
  }, [user, fbRuntimeKey, isFirebaseReal, syncPaused]);

  // 저장 헬퍼
  const saveStoreDoc = async (docId, payload, toastSuccess = "저장 완료!") => {
    const nowMs = Date.now();
    try {
      if (docId === "parking_registered_cars") {
        lastParkingTsRef.current = nowMs;
        await idbSetItem("parking_registered_cars", {
          items: payload,
          updatedAtMs: nowMs,
        });
      } else {
        await idbSetItem(docId, payload);
      }
      if (syncPaused) {
        if (toastSuccess)
          showToast("⏸️ 연동 정지 상태 — 로컬에 안전하게 저장되었습니다.");
        return false;
      }
      const activeUser = user || authRef.current?.currentUser;
      if (isFirebaseReal && activeUser && dbRef.current) {
        await setDoc(
          doc(
            dbRef.current,
            "artifacts",
            APP_ID,
            "public",
            "data",
            "bms_cloud_store",
            docId
          ),
          {
            payloadJson: JSON.stringify(payload),
            updatedAtMs: nowMs,
            explicitlyCleared: Array.isArray(payload) && payload.length === 0,
          }
        );
        if (toastSuccess) showToast(`✅ ${toastSuccess}`);
        return true;
      }
      if (toastSuccess) showToast(`✅ ${toastSuccess} (로컬 보관)`);
      return false;
    } catch (e) {
      setCloudErrorMsg(String(e?.message || "저장 오류"));
      if (toastSuccess) showToast("⚠️ 저장 중 오류가 발생했습니다.");
      return false;
    }
  };

  const saveSingleNightToCloud = async (rec) => {
    if (syncPaused) return { ok: false, reason: "paused" };
    const clean = {
      id: String(rec.id || generateId("night")),
      floor: String(rec.floor || ""),
      brandName: String(rec.brandName || ""),
      issue: String(rec.issue || ""),
      resolution: String(rec.resolution || ""),
      beforePhoto: String(rec.beforePhoto || ""),
      afterPhoto: String(rec.afterPhoto || ""),
      date: String(rec.date || getTodayIso()),
      time: String(rec.time || getCurrentTimeStr()),
      author: String(rec.author || userName || ""),
      branch: String(rec.branch || branchName || ""),
      itemUpdatedAt: Number(rec.itemUpdatedAt) || Date.now(),
      deleted: false,
    };
    localRecentNightIdsRef.current.add(clean.id);
    setTimeout(() => localRecentNightIdsRef.current.delete(clean.id), 6000);
    try {
      let activeUser = user || authRef.current?.currentUser;
      if (isFirebaseReal && !activeUser && authRef.current) {
        const cred = await signInAnonymously(authRef.current).catch(() => null);
        activeUser = cred?.user || null;
      }
      if (!isFirebaseReal || !activeUser || !dbRef.current)
        return { ok: false, reason: "no_cloud" };
      await setDoc(
        doc(
          dbRef.current,
          "artifacts",
          APP_ID,
          "public",
          "data",
          "night_records",
          clean.id
        ),
        clean
      );
      return { ok: true };
    } catch (e) {
      setCloudErrorMsg(String(e?.message || "저장 실패"));
      return { ok: false, reason: String(e?.message || "error") };
    }
  };

  const syncNightFromCloud = async (showFeedback = false) => {
    if (syncPaused) {
      if (showFeedback) showToast("⏸️ 현재 자동연동 정지 상태입니다.");
      return;
    }
    try {
      const activeUser = user || authRef.current?.currentUser;
      if (!isFirebaseReal || !activeUser || !dbRef.current) {
        if (showFeedback) showToast("⚠️ 클라우드 미연결 상태입니다.");
        return;
      }
      const snap = await getDocs(
        collection(
          dbRef.current,
          "artifacts",
          APP_ID,
          "public",
          "data",
          "night_records"
        )
      );
      const activeItems = [];
      const deletedIds = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (!d) return;
        const id = d.id || docSnap.id;
        if (d.deleted) deletedIds.push(id);
        else activeItems.push({ ...d, id });
      });
      if (deletedIds.length)
        deletedNightIdsRef.current = Array.from(
          new Set([...deletedNightIdsRef.current, ...deletedIds])
        );
      setNightCloudCount(activeItems.length);
      setNightRecords((prev) => {
        const merged = mergeNightRecords(
          prev,
          activeItems,
          deletedNightIdsRef.current
        );
        idbSetItem("night_data", {
          items: merged,
          deletedIds: deletedNightIdsRef.current,
          updatedAtMs: Date.now(),
        });
        return merged;
      });
      if (showFeedback)
        showToast(
          `✅ 클라우드 점검기록 ${activeItems.length}건을 불러왔습니다!`
        );
    } catch (e) {
      if (showFeedback) showToast("⚠️ 새로고침 오류");
    }
  };

  const deleteNightIdsFromCloud = async (ids) => {
    const targets = toArray(ids).filter(Boolean);
    if (!targets.length) return;
    deletedNightIdsRef.current = Array.from(
      new Set([...deletedNightIdsRef.current, ...targets])
    );
    if (syncPaused) return;
    const activeUser = user || authRef.current?.currentUser;
    if (!isFirebaseReal || !activeUser || !dbRef.current) return;
    const nowMs = Date.now();
    await Promise.all(
      targets.map((id) =>
        setDoc(
          doc(
            dbRef.current,
            "artifacts",
            APP_ID,
            "public",
            "data",
            "night_records",
            id
          ),
          { id, deleted: true, itemUpdatedAt: nowMs },
          { merge: true }
        ).catch(() => {})
      )
    );
  };

  const updateNightInline = (id, patch, syncNow = false) => {
    const nowMs = Date.now();
    let updatedTarget = null;
    setNightRecords((prev) => {
      const next = prev.map((r) => {
        if (r.id !== id) return r;
        updatedTarget = { ...r, ...patch, itemUpdatedAt: nowMs };
        return updatedTarget;
      });
      idbSetItem("night_data", {
        items: next,
        deletedIds: deletedNightIdsRef.current,
        updatedAtMs: nowMs,
      });
      return next;
    });
    if (syncNow && updatedTarget) {
      saveSingleNightToCloud(updatedTarget).then((res) => {
        if (res.ok) showToast("✅ 수정 내용이 실시간 공유되었습니다!");
      });
    }
  };

  // ============================================================================
  // 7. 버전 히스토리 관리 액션 (생성 / 복원 / 삭제 / 백업 불러오기)
  // ============================================================================
  const persistVersionHistory = async (nextList) => {
    setVersionHistory(nextList);
    await idbSetItem("bms_version_history_v1", nextList);
  };

  const openCreateVersionModal = () => {
    setNewVerForm({
      version: suggestNextVersion(APP_VERSION),
      tag: isCodeDirty ? "코드수정" : "기능추가",
      title: "",
      details: "",
    });
    setShowNewVersionModal(true);
  };

  const handleSaveNewVersion = async () => {
    const verStr = newVerForm.version.trim() || suggestNextVersion(APP_VERSION);
    const newId = generateId("ver");
    const newEntry = {
      id: newId,
      version: verStr,
      date: getNowDateTimeStr(),
      author: userName || "관리자",
      tag: newVerForm.tag || "백업",
      title: newVerForm.title.trim() || `${verStr} 스냅샷 저장`,
      details:
        newVerForm.details.trim() ||
        "현재 코드 및 시설관리 운영 데이터 스냅샷이 저장되었습니다.",
      codeTsx: customTsxCode || generatedTsxCode,
      codeHtml: customHtmlCode || generatedHtmlCode,
      configSnapshot: { branchName, userName },
      dataSnapshot: {
        parkingCars,
        violations,
        nightRecords,
        workReqList,
        envRecords,
        utilityRows,
      },
    };
    const nextList = [newEntry, ...versionHistory];
    await persistVersionHistory(nextList);
    setActiveVersionId(newId);
    setDiffBaseId(versionHistory[0]?.id || newId);
    setDiffTargetId(newId);
    setIsCodeDirty(false);
    setShowNewVersionModal(false);
    showToast(`✅ 새 버전 [${verStr}] 스냅샷이 저장되었습니다!`);
  };

  const handleExecuteRollback = async () => {
    if (!rollbackTarget) return;
    const safetyBackup = {
      id: generateId("ver_auto"),
      version: `${APP_VERSION}-auto`,
      date: getNowDateTimeStr(),
      author: userName || "시스템",
      tag: "자동백업",
      title: `[자동백업] ${rollbackTarget.version} 복원 직전 상태`,
      details: `${rollbackTarget.version} 복원 전 현재 상태를 자동 보관했습니다.`,
      codeTsx: customTsxCode || generatedTsxCode,
      codeHtml: customHtmlCode || generatedHtmlCode,
      configSnapshot: { branchName, userName },
      dataSnapshot: {
        parkingCars,
        violations,
        nightRecords,
        workReqList,
        envRecords,
        utilityRows,
      },
    };
    await persistVersionHistory([safetyBackup, ...versionHistory]);

    if (rollbackTarget.codeTsx) setCustomTsxCode(rollbackTarget.codeTsx);
    if (rollbackTarget.codeHtml) setCustomHtmlCode(rollbackTarget.codeHtml);
    if (rollbackTarget.configSnapshot?.branchName)
      setBranchName(rollbackTarget.configSnapshot.branchName);
    if (rollbackTarget.configSnapshot?.userName)
      setUserName(rollbackTarget.configSnapshot.userName);
    setIsCodeDirty(true);

    if (restoreWithData && rollbackTarget.dataSnapshot) {
      const ds = rollbackTarget.dataSnapshot;
      if (Array.isArray(ds.parkingCars)) {
        setParkingCars(sortParkingCars(ds.parkingCars));
        await idbSetItem("parking_registered_cars", {
          items: ds.parkingCars,
          updatedAtMs: Date.now(),
        });
      }
      if (Array.isArray(ds.violations)) {
        setViolations(ds.violations);
        await idbSetItem("parking_violations", ds.violations);
      }
      if (Array.isArray(ds.nightRecords)) {
        setNightRecords(ds.nightRecords);
        await idbSetItem("night_data", {
          items: ds.nightRecords,
          deletedIds: [],
          updatedAtMs: Date.now(),
        });
      }
      if (Array.isArray(ds.workReqList)) {
        setWorkReqList(ds.workReqList);
        await idbSetItem("workreq_data", ds.workReqList);
      }
      if (Array.isArray(ds.envRecords)) {
        setEnvRecords(ds.envRecords);
        await idbSetItem("env_data", ds.envRecords);
      }
      if (Array.isArray(ds.utilityRows)) {
        setUtilityRows(ds.utilityRows);
        await idbSetItem("utility_data", ds.utilityRows);
      }
    }

    setActiveVersionId(rollbackTarget.id);
    const vName = rollbackTarget.version;
    setRollbackTarget(null);
    showToast(`🔄 [${vName}] 버전으로 복원 완료! (복원 전 상태 자동백업됨)`);
  };

  const handleDeleteVersion = async () => {
    if (!deleteVerTarget) return;
    if (versionHistory.length <= 1) {
      showToast("최소 1개의 버전은 유지되어야 합니다.");
      setDeleteVerTarget(null);
      return;
    }
    const next = versionHistory.filter((v) => v.id !== deleteVerTarget.id);
    await persistVersionHistory(next);
    if (activeVersionId === deleteVerTarget.id) setActiveVersionId(next[0].id);
    if (diffBaseId === deleteVerTarget.id)
      setDiffBaseId(next[next.length - 1].id);
    if (diffTargetId === deleteVerTarget.id) setDiffTargetId(next[0].id);
    setDeleteVerTarget(null);
    showToast("선택한 버전이 삭제되었습니다.");
  };

  const handleApplyEditedJson = async () => {
    const parsed = safeParseJson(customJsonCode);
    if (!parsed || typeof parsed !== "object") {
      showToast("⚠️ 올바른 JSON 형식이 아닙니다.");
      return;
    }
    if (parsed.meta?.branchName) setBranchName(parsed.meta.branchName);
    if (parsed.meta?.userName) setUserName(parsed.meta.userName);
    if (Array.isArray(parsed.parkingCars))
      setParkingCars(sortParkingCars(parsed.parkingCars));
    if (Array.isArray(parsed.violations)) setViolations(parsed.violations);
    if (Array.isArray(parsed.nightRecords))
      setNightRecords(parsed.nightRecords);
    if (Array.isArray(parsed.workReqList)) setWorkReqList(parsed.workReqList);
    if (Array.isArray(parsed.envRecords)) setEnvRecords(parsed.envRecords);
    if (Array.isArray(parsed.utilityRows)) setUtilityRows(parsed.utilityRows);
    setIsCodeDirty(false);
    showToast("✅ 수정된 JSON 데이터가 실시간 앱에 반영되었습니다!");
  };

  const handleImportBackupFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const parsed = safeParseJson(String(ev?.target?.result || ""));
      if (!parsed) {
        showToast("⚠️ 유효한 백업 JSON 파일이 아닙니다.");
        return;
      }
      if (parsed.meta?.branchName) setBranchName(parsed.meta.branchName);
      if (parsed.meta?.userName) setUserName(parsed.meta.userName);
      if (Array.isArray(parsed.parkingCars))
        setParkingCars(sortParkingCars(parsed.parkingCars));
      if (Array.isArray(parsed.violations)) setViolations(parsed.violations);
      if (Array.isArray(parsed.nightRecords))
        setNightRecords(parsed.nightRecords);
      if (Array.isArray(parsed.workReqList)) setWorkReqList(parsed.workReqList);
      if (Array.isArray(parsed.envRecords)) setEnvRecords(parsed.envRecords);
      if (Array.isArray(parsed.utilityRows)) setUtilityRows(parsed.utilityRows);
      if (
        Array.isArray(parsed.versionHistory) &&
        parsed.versionHistory.length
      ) {
        await persistVersionHistory(parsed.versionHistory);
        setActiveVersionId(parsed.versionHistory[0].id);
      }
      showToast("✅ 백업 파일(데이터+버전히스토리) 복원 완료!");
    };
    reader.readAsText(file);
  };

  const handleStopAndReset = async (clearData = false) => {
    setSyncPaused(true);
    setShowResetModal(false);
    if (clearData) {
      await idbClearAll();
      setParkingCars(sortParkingCars(DEFAULT_PARKING_CARS));
      setViolations([]);
      setNightRecords([DEFAULT_NIGHT_RECORD]);
      setWorkReqList(DEFAULT_WORKREQ_LIST);
      setEnvRecords(DEFAULT_ENV_RECORDS);
      setUtilityRows(DEFAULT_UTILITY_DATA);
      const initHist = createInitialVersionHistory();
      setVersionHistory(initHist);
      setActiveVersionId(initHist[0].id);
    } else {
      await idbSetItem("custom_firebase_config", null);
    }
    setPage(1);
    showToast(
      clearData
        ? "✅ 전체 초기화 완료!"
        : "✅ 자동연동 정지(안전모드) 전환 완료!"
    );
  };

  const STEP_PAGES = [
    { step: "0단계", label: "로그인/서버설정", p: 1 },
    { step: "홈", label: "시설관리 항목", p: 2 },
    { step: "1-1", label: "주차등록", p: 4 },
    { step: "1-2", label: "주차적발(B2~B4)", p: 5 },
    { step: "2-1", label: "야간보안 층선택", p: 10 },
    { step: "2-2", label: "야간보안 등록", p: 11 },
    { step: "2-3", label: "보안점검 결과표", p: 12 },
    { step: "3-1", label: "작업신청서 QR", p: 13 },
    { step: "3-2", label: "작업신청서 작성", p: 14 },
    { step: "3-3", label: "관리자 7열 목록", p: 15 },
    { step: "3-4", label: "작업신청서 출력용", p: 16 },
    { step: "4-0", label: "환경개선 메뉴", p: 17 },
    { step: "4-1", label: "환경 사전(AS-IS)", p: 18 },
    { step: "4-2", label: "환경 결과(TO-BE)", p: 19 },
    { step: "4-3", label: "환경 결과보고", p: 20 },
    { step: "5", label: "수도광열비(월)", p: 21 },
  ];

  // 앱 하단 공통 바
  const renderFooterBar = () => (
    <div className="mt-3 flex items-center justify-center gap-2">
      <button
        type="button"
        onClick={() => setShowVersionModal(true)}
        className="inline-flex items-center gap-1 bg-slate-800 text-yellow-300 font-black text-[11px] px-3 py-1.5 rounded-full shadow"
      >
        <History className="w-3 h-3" />
        <span>버전 ({APP_VERSION})</span>
      </button>
      <button
        type="button"
        onClick={() => setShowStepInspector(true)}
        className="inline-flex items-center gap-1 bg-slate-100 border border-slate-300 text-slate-800 font-black text-[11px] px-3 py-1.5 rounded-full shadow-sm"
      >
        <Wrench className="w-3 h-3 text-blue-600" />
        <span>단계별 점검 ({page}P)</span>
      </button>
    </div>
  );

  // ============================================================================
  // 8. 시설관리 앱 내부 페이지 렌더러 (1P ~ 21P 전 페이지 완성)
  // ============================================================================
  const renderFacilitiesAppPage = () => {
    // --- PAGE 1: 로그인 / 접속 화면 ---
    if (page === 1) {
      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#1f497d] text-white text-2xl font-black py-4 rounded-2xl text-center mb-4 shadow">
            시설관리 시스템
          </div>
          <div className="space-y-3.5 mb-auto">
            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">
                지점명
              </label>
              <input
                type="text"
                value={branchName}
                onChange={(e) => setBranchName(e.target.value)}
                placeholder="예: 인천점"
                className="w-full border-2 border-slate-300 rounded-2xl px-4 py-2.5 text-base font-black text-slate-900 bg-slate-50 focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">
                담당자 성명
              </label>
              <input
                type="text"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                placeholder="성명을 입력하세요"
                className="w-full border-2 border-slate-300 rounded-2xl px-4 py-2.5 text-base font-black text-slate-900 bg-slate-50 focus:outline-none focus:border-blue-600"
              />
            </div>
            <div
              className={`rounded-2xl p-3 border-2 ${
                syncPaused
                  ? "bg-slate-100 border-slate-400"
                  : isFirebaseReal && user
                  ? "bg-emerald-50 border-emerald-200"
                  : "bg-amber-50 border-amber-300"
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-black text-xs">
                <div className="flex items-center gap-1.5 text-slate-900">
                  <CheckCircle className="w-4 h-4 shrink-0 text-emerald-600" />
                  <span>
                    {syncPaused
                      ? "⏸️ 자동연동 정지(안전모드)"
                      : isFirebaseReal && user
                      ? "Firebase: 실시간 연결됨"
                      : "로컬모드 (IndexedDB 저장)"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowFirebaseSetupModal(true)}
                  className="inline-flex items-center gap-1 text-[11px] font-black px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-800 shadow-sm shrink-0"
                >
                  <Settings className="w-3 h-3" />
                  서버설정
                </button>
              </div>
              <p className="text-[11px] font-bold mt-1.5 text-slate-700 leading-relaxed">
                {syncPaused
                  ? "백그라운드 통신이 정지된 안전 상태입니다."
                  : isFirebaseReal && user
                  ? `클라우드(${activeProjectId})와 연결되어 실시간 공유 중입니다.`
                  : "현재 기기에 자동 저장됩니다. 다중 기기 실시간 공유는 [서버설정]에서 연결할 수 있습니다."}
              </p>
              {cloudErrorMsg && (
                <div className="mt-1 text-[10px] font-bold text-red-600">
                  {cloudErrorMsg}
                </div>
              )}
              <div className="mt-2 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSyncPaused((v) => !v);
                    showToast(
                      !syncPaused
                        ? "⏸️ 자동연동을 정지했습니다."
                        : "▶️ 실시간 연동을 재개합니다."
                    );
                  }}
                  className={`flex-1 py-1.5 rounded-xl text-[11px] font-black text-white flex items-center justify-center gap-1 ${
                    syncPaused ? "bg-emerald-600" : "bg-slate-700"
                  }`}
                >
                  {syncPaused ? (
                    <PlayCircle className="w-3.5 h-3.5" />
                  ) : (
                    <PauseCircle className="w-3.5 h-3.5" />
                  )}
                  {syncPaused ? "연동 재개" : "자동연동 정지"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowStepInspector(true)}
                  className="flex-1 py-1.5 rounded-xl text-[11px] font-black bg-blue-600 text-white flex items-center justify-center gap-1"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  단계별 바로가기
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPage(2)}
            className="mt-5 w-full bg-[#2952ff] hover:bg-blue-700 text-white font-black py-4 rounded-2xl text-xl shadow-lg active:scale-95 transition"
          >
            접속하기 →
          </button>
          <button
            type="button"
            onClick={() => setShowResetModal(true)}
            className="mt-2 w-full bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 font-black py-2 rounded-2xl text-xs flex items-center justify-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            오류 시 정지하고 다시 셋팅하기
          </button>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 2: 시설관리 항목 ---
    if (page === 2) {
      const menus = [
        { id: 1, label: "1. 주차관리(일)", icon: "🚗", target: 4 },
        { id: 2, label: "2. 야간보안 점검 결과(일)", icon: "🛡️", target: 10 },
        { id: 3, label: "3. 작업신청서(일)", icon: "📋", target: 13 },
        { id: 4, label: "4. 환경개선(월)", icon: "🌿", target: 17 },
        { id: 5, label: "5. 수도광열비 현황(월)", icon: "⚡", target: 21 },
      ];
      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#dc2626] text-white text-2xl font-black py-4 rounded-2xl text-center mb-5 shadow">
            시설관리 항목
          </div>
          <div className="space-y-3 mb-auto">
            {menus.map((m) => {
              const active = selectedMenu === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMenu(m.id)}
                  onDoubleClick={() => setPage(m.target)}
                  className={`w-full flex items-center justify-between px-4 py-4 rounded-2xl font-black text-base transition border-2 ${
                    active
                      ? "bg-[#2c4a7c] text-white border-[#1e3a6d] shadow-md"
                      : "bg-slate-100 text-slate-800 border-slate-200 hover:bg-slate-200"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                        active ? "border-white" : "border-slate-500"
                      }`}
                    >
                      {active && (
                        <span className="w-2.5 h-2.5 rounded-full bg-white" />
                      )}
                    </span>
                    <span>{m.label}</span>
                  </div>
                  <span className="text-xl">{m.icon}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={() => setPage(1)}
              className="flex-[0.42] bg-slate-300 text-slate-900 font-black py-4 rounded-2xl text-lg"
            >
              ←이전
            </button>
            <button
              type="button"
              onClick={() => {
                const f = menus.find((m) => m.id === selectedMenu);
                if (f) setPage(f.target);
              }}
              className="flex-1 bg-[#2952ff] text-white font-black py-4 rounded-2xl text-xl shadow-lg"
            >
              다음 →
            </button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 4: 주차등록 ---
    if (page === 4) {
      const handleBulkAddCars = async () => {
        const lines = bulkCarText
          .split(/\n+/)
          .map((s) => s.trim())
          .filter(Boolean);
        if (!lines.length)
          return showToast("차량번호와 브랜드명을 입력해주세요.");
        const parsed = lines
          .map((line) => {
            const m = line.match(/([0-9]{2,3}[가-힣][0-9]{4})\s*(.*)/);
            if (m)
              return { id: generateId("car"), plate: m[1], brand: m[2].trim() };
            const parts = line.split(/\s+/);
            return {
              id: generateId("car"),
              plate: parts[0],
              brand: parts.slice(1).join(" "),
            };
          })
          .filter((x) => x.plate);
        const merged = sortParkingCars([...parkingCars, ...parsed]);
        setParkingCars(merged);
        setBulkCarText("");
        await saveStoreDoc(
          "parking_registered_cars",
          merged,
          `차량 ${parsed.length}대 등록 완료!`
        );
      };

      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#1f497d] text-white px-4 py-3 rounded-2xl flex items-center justify-between mb-3 shadow">
            <span className="text-2xl font-black">주차등록</span>
            <button
              type="button"
              onClick={() =>
                saveStoreDoc(
                  "parking_registered_cars",
                  parkingCars,
                  "주차등록 목록 저장 완료!"
                )
              }
              className="bg-purple-600 text-white font-black text-xs px-3 py-2 rounded-xl flex items-center gap-1 shadow"
            >
              <Save className="w-3.5 h-3.5" />
              저장
            </button>
          </div>
          <button
            type="button"
            onClick={handleBulkAddCars}
            className="w-full bg-[#334155] text-white font-black py-3 rounded-2xl text-sm mb-2 shadow"
          >
            📄 차량번호 브랜드명 넣기
          </button>
          <div className="grid grid-cols-2 gap-2 mb-2">
            <button
              type="button"
              onClick={handleBulkAddCars}
              className="bg-slate-100 border border-slate-300 text-slate-900 font-black py-2 rounded-2xl text-sm"
            >
              +추가
            </button>
            <button
              type="button"
              onClick={async () => {
                if (!checkedCarIds.length)
                  return showToast("삭제할 차량을 체크해주세요.");
                const next = parkingCars.filter(
                  (c) => !checkedCarIds.includes(c.id)
                );
                setParkingCars(next);
                setCheckedCarIds([]);
                await saveStoreDoc(
                  "parking_registered_cars",
                  next,
                  "선택 차량 삭제 완료"
                );
              }}
              className="bg-slate-100 border-2 border-slate-800 text-slate-900 font-black py-2 rounded-2xl text-sm"
            >
              삭제
            </button>
          </div>
          <textarea
            rows={3}
            value={bulkCarText}
            onChange={(e) => setBulkCarText(e.target.value)}
            placeholder={"예) 08루4071 2F 마인드브릿지\n238가5908 4F 모스코나"}
            className="w-full border-4 border-slate-200 rounded-2xl p-2.5 text-xs font-bold mb-2.5 focus:outline-none focus:border-blue-500"
          />
          <div className="flex-1 overflow-y-auto border-2 border-slate-200 rounded-2xl mb-3 max-h-60">
            <table className="w-full text-xs">
              <thead className="bg-slate-100 sticky top-0 border-b">
                <tr>
                  <th className="py-2 w-10">선택</th>
                  <th className="py-2">차량번호</th>
                  <th className="py-2">브랜드명</th>
                </tr>
              </thead>
              <tbody>
                {parkingCars.map((car) => (
                  <tr key={car.id} className="border-b border-slate-100">
                    <td className="py-2 text-center">
                      <input
                        type="checkbox"
                        checked={checkedCarIds.includes(car.id)}
                        onChange={(e) =>
                          setCheckedCarIds((p) =>
                            e.target.checked
                              ? [...p, car.id]
                              : p.filter((id) => id !== car.id)
                          )
                        }
                        className="w-4 h-4 accent-blue-600"
                      />
                    </td>
                    <td className="py-2 text-center font-black">{car.plate}</td>
                    <td className="py-2 text-center font-bold text-slate-700">
                      {car.brand}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setPage(2)}
              className="flex-[0.42] bg-slate-300 text-slate-900 font-black py-3.5 rounded-2xl text-lg"
            >
              ←이전
            </button>
            <button
              type="button"
              onClick={() => setPage(5)}
              className="flex-1 bg-[#2952ff] text-white font-black py-3.5 rounded-2xl text-xl shadow-lg"
            >
              다음 →
            </button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 5: 주차적발 ---
    if (page === 5) {
      const floorViolations = violations.filter(
        (v) => v.floor === parkingFloorTab
      );
      const exportParkingReport = (mode) => {
        const rowsHtml = violations
          .map(
            (v, i) =>
              `<tr><td>${i + 1}</td><td>${v.floor}</td><td><b>${
                v.plate
              }</b></td><td>${v.brand}</td><td>${
                v.photo
                  ? `<img src="${v.photo}" width="110" height="72"/>`
                  : "-"
              }</td><td>${formatShortDate(v.date)}<br/>${v.time}</td></tr>`
          )
          .join("");
        exportHtmlReport(
          mode,
          `주차적발_현황_${getTodayIso()}.html`,
          `(${branchName}) 주차적발 현황`,
          `<h2>(${branchName}) 주차적발 현황</h2><table><thead><tr><th>NO</th><th>층</th><th>차량번호</th><th>브랜드명</th><th>사진</th><th>시간</th></tr></thead><tbody>${rowsHtml}</tbody></table>`
        );
      };

      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#1f497d] text-white px-4 py-3 rounded-2xl flex items-center justify-between mb-3 shadow">
            <span className="text-xl font-black">
              주차적발 ({parkingFloorTab})
            </span>
            <button
              type="button"
              onClick={() =>
                setPlateModal({
                  open: true,
                  editId: null,
                  rawPhoto: "",
                  plate: "",
                  brand: "",
                  floor: parkingFloorTab,
                  zoom: 1,
                  offsetX: 0,
                  offsetY: 0,
                })
              }
              className="bg-emerald-500 text-white font-black text-xs px-3 py-2 rounded-xl shadow"
            >
              + 항목추가
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2 mb-3">
            {["B2", "B3", "B4"].map((fl) => (
              <button
                key={fl}
                type="button"
                onClick={() => setParkingFloorTab(fl)}
                className={`py-2.5 rounded-xl font-black text-sm border-2 ${
                  parkingFloorTab === fl
                    ? "bg-[#2952ff] text-white border-[#2952ff]"
                    : "bg-slate-100 text-slate-800 border-slate-200"
                }`}
              >
                {fl} ({violations.filter((v) => v.floor === fl).length})
              </button>
            ))}
          </div>
          <div className="flex-1 overflow-y-auto space-y-2 mb-3 max-h-72">
            {!floorViolations.length ? (
              <div className="border-2 border-dashed border-slate-200 rounded-2xl py-12 text-center text-xs font-bold text-slate-400">
                {parkingFloorTab} 적발 내역이 없습니다. [+ 항목추가]를 눌러
                등록하세요.
              </div>
            ) : (
              floorViolations.map((v) => (
                <div
                  key={v.id}
                  className="border-2 border-slate-200 rounded-2xl p-2.5 flex items-center gap-2.5 bg-slate-50"
                >
                  <div
                    onClick={() =>
                      setPlateModal({
                        open: true,
                        editId: v.id,
                        rawPhoto: v.photo || "",
                        plate: v.plate,
                        brand: v.brand,
                        floor: v.floor,
                        zoom: 1,
                        offsetX: 0,
                        offsetY: 0,
                      })
                    }
                    className="w-20 h-14 rounded-xl bg-slate-200 overflow-hidden shrink-0 cursor-pointer flex items-center justify-center text-[10px] font-bold text-slate-500"
                  >
                    {v.photo ? (
                      <img
                        src={v.photo}
                        alt={v.plate}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      "사진추가"
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-black text-sm">{v.plate}</div>
                    <div className="text-xs font-bold text-blue-700 truncate">
                      {v.brand}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {v.date} {v.time}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const next = violations.filter((x) => x.id !== v.id);
                      setViolations(next);
                      await saveStoreDoc(
                        "parking_violations",
                        next,
                        "적발 항목 삭제 완료"
                      );
                    }}
                    className="px-2 py-1.5 rounded-lg bg-red-100 text-red-700 font-black text-xs"
                  >
                    삭제
                  </button>
                </div>
              ))
            )}
          </div>
          <div className="grid grid-cols-4 gap-1.5 mb-2.5">
            <button
              type="button"
              onClick={() => exportParkingReport("share")}
              className="bg-amber-300 text-slate-900 font-black py-2 rounded-xl text-[11px]"
            >
              공유(.html)
            </button>
            <button
              type="button"
              onClick={() => exportParkingReport("download")}
              className="bg-emerald-600 text-white font-black py-2 rounded-xl text-[11px]"
            >
              html다운
            </button>
            <button
              type="button"
              onClick={() => exportParkingReport("pdf")}
              className="bg-red-600 text-white font-black py-2 rounded-xl text-[11px]"
            >
              PDF다운
            </button>
            <button
              type="button"
              onClick={() => exportParkingReport("print")}
              className="bg-sky-500 text-white font-black py-2 rounded-xl text-[11px]"
            >
              인쇄
            </button>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setPage(4)}
              className="flex-[0.42] bg-slate-300 text-slate-900 font-black py-3.5 rounded-2xl text-lg"
            >
              ←이전
            </button>
            <button
              type="button"
              onClick={() => setPage(2)}
              className="flex-1 bg-[#2952ff] text-white font-black py-3.5 rounded-2xl text-xl shadow-lg"
            >
              홈화면 →
            </button>
          </div>
          {renderFooterBar()}

          {plateModal.open && (
            <div className="fixed inset-0 z-[9998] bg-black/80 flex items-center justify-center p-4">
              <div className="w-full max-w-sm bg-white rounded-3xl p-4 space-y-2.5 shadow-2xl">
                <div className="bg-[#1f497d] text-white font-black py-2 px-4 rounded-xl text-center text-sm">
                  📷 차량번호 촬영 · 확대/축소 · 이동
                </div>
                <div className="relative h-40 bg-slate-900 rounded-2xl overflow-hidden flex items-center justify-center">
                  {plateModal.rawPhoto ? (
                    <img
                      src={plateModal.rawPhoto}
                      alt="차량"
                      style={{
                        transform: `translate(${plateModal.offsetX}px, ${plateModal.offsetY}px) scale(${plateModal.zoom})`,
                      }}
                      className="max-w-full max-h-full object-contain transition-transform"
                    />
                  ) : (
                    <span className="text-xs font-bold text-slate-300">
                      사진 촬영/선택 버튼을 눌러주세요
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <label className="flex-1 bg-blue-600 text-white font-black py-2 rounded-xl text-xs text-center cursor-pointer">
                    📷 사진 선택
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const b64 = await compressImageToBase64(f, 480, 0.72);
                        setPlateModal((p) => ({
                          ...p,
                          rawPhoto: b64,
                          zoom: 1,
                          offsetX: 0,
                          offsetY: 0,
                        }));
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setPlateModal((p) => ({
                        ...p,
                        zoom: Math.min(3, +(p.zoom + 0.25).toFixed(2)),
                      }))
                    }
                    className="p-2 bg-slate-200 rounded-xl"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPlateModal((p) => ({
                        ...p,
                        zoom: Math.max(0.6, +(p.zoom - 0.25).toFixed(2)),
                      }))
                    }
                    className="p-2 bg-slate-200 rounded-xl"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPlateModal((p) => ({
                        ...p,
                        zoom: 1,
                        offsetX: 0,
                        offsetY: 0,
                      }))
                    }
                    className="px-2.5 py-2 bg-amber-300 rounded-xl font-black text-[11px] flex items-center gap-1"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    중앙
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1 text-xs font-black">
                  <button
                    type="button"
                    onClick={() =>
                      setPlateModal((p) => ({ ...p, offsetX: p.offsetX - 15 }))
                    }
                    className="bg-slate-100 py-1.5 rounded-lg"
                  >
                    ◀ 좌
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPlateModal((p) => ({ ...p, offsetX: p.offsetX + 15 }))
                    }
                    className="bg-slate-100 py-1.5 rounded-lg"
                  >
                    우 ▶
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPlateModal((p) => ({ ...p, offsetY: p.offsetY - 15 }))
                    }
                    className="bg-slate-100 py-1.5 rounded-lg"
                  >
                    ▲ 상
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPlateModal((p) => ({ ...p, offsetY: p.offsetY + 15 }))
                    }
                    className="bg-slate-100 py-1.5 rounded-lg"
                  >
                    하 ▼
                  </button>
                </div>
                <input
                  type="text"
                  value={plateModal.plate}
                  onChange={(e) => {
                    const cleaned = e.target.value.replace(/\s+/g, "");
                    const matched = parkingCars.find(
                      (c) =>
                        c.plate === cleaned ||
                        (cleaned.length >= 4 && c.plate.endsWith(cleaned))
                    );
                    setPlateModal((p) => ({
                      ...p,
                      plate: cleaned,
                      brand: matched ? matched.brand : p.brand,
                    }));
                  }}
                  placeholder="차량번호 (예: 238가5908)"
                  className="w-full border-2 border-slate-300 rounded-xl px-3 py-2 text-sm font-black"
                />
                <input
                  type="text"
                  value={plateModal.brand}
                  onChange={(e) =>
                    setPlateModal((p) => ({ ...p, brand: e.target.value }))
                  }
                  placeholder="브랜드명 (등록차량 자동매칭)"
                  className="w-full border-2 border-slate-300 rounded-xl px-3 py-2 text-sm font-bold"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setPlateModal((p) => ({ ...p, open: false }))
                    }
                    className="flex-1 bg-slate-200 py-2.5 rounded-xl font-black text-sm"
                  >
                    취소
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!plateModal.plate.trim())
                        return showToast("차량번호를 입력해주세요.");
                      const photo = plateModal.rawPhoto
                        ? await renderAdjustedPlateImage(
                            plateModal.rawPhoto,
                            plateModal.zoom,
                            plateModal.offsetX,
                            plateModal.offsetY
                          )
                        : "";
                      const rec = {
                        id: plateModal.editId || generateId("viol"),
                        floor: plateModal.floor,
                        plate: plateModal.plate.trim(),
                        brand: plateModal.brand.trim() || "미등록 차량",
                        photo,
                        date: getTodayIso(),
                        time: getCurrentTimeStr(),
                      };
                      const next = plateModal.editId
                        ? violations.map((v) =>
                            v.id === plateModal.editId ? rec : v
                          )
                        : [rec, ...violations];
                      setViolations(next);
                      setPlateModal((p) => ({ ...p, open: false }));
                      await saveStoreDoc(
                        "parking_violations",
                        next,
                        `[${rec.floor}] 적발 등록 완료!`
                      );
                    }}
                    className="flex-1 bg-[#2952ff] text-white py-2.5 rounded-xl font-black text-sm"
                  >
                    저장
                  </button>
                </div>
              </div>
            </div>
          )}
        </PageShell>
      );
    }

    // --- PAGE 10: 야간보안 층 선택 ---
    if (page === 10) {
      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#1f497d] text-white text-2xl font-black py-3.5 rounded-2xl text-center mb-4 shadow">
            야간보안 층 선택
          </div>
          <div className="grid grid-cols-3 gap-2.5 mb-auto">
            {NIGHT_FLOORS.map((fl) => {
              const cnt = nightRecords.filter((r) => r.floor === fl).length;
              return (
                <button
                  key={fl}
                  type="button"
                  onClick={() => {
                    setNightFloor(fl);
                    setPage(11);
                  }}
                  className={`py-3.5 rounded-2xl font-black text-base border-2 relative ${
                    nightFloor === fl
                      ? "bg-[#2952ff] text-white border-[#2952ff]"
                      : "bg-slate-50 text-slate-800 border-slate-200 hover:bg-blue-50"
                  }`}
                >
                  {fl}
                  {cnt > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 bg-red-600 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full">
                      {cnt}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="mt-4 flex gap-3">
            <button
              type="button"
              onClick={() => setPage(2)}
              className="flex-[0.42] bg-slate-300 text-slate-900 font-black py-3.5 rounded-2xl text-lg"
            >
              ←이전
            </button>
            <button
              type="button"
              onClick={() => {
                syncNightFromCloud(false);
                setPage(12);
              }}
              className="flex-1 bg-[#2952ff] text-white font-black py-3.5 rounded-2xl text-xl shadow-lg"
            >
              결과표 보기 →
            </button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 11: 야간보안 점검 등록 ---
    if (page === 11) {
      const floorCount = nightRecords.filter(
        (r) => r.floor === nightFloor
      ).length;
      const handleRegisterNight = async () => {
        if (isPhotoProcessing || isSavingNight) return;
        setIsSavingNight(true);
        const nowMs = Date.now();
        const newRec = {
          id: `night_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
          floor: nightFloor,
          brandName: nightForm.brandName.trim() || `${nightFloor} 점검구역`,
          issue: nightForm.issue.trim() || "미소등",
          resolution: nightForm.resolution.trim() || "소등조치",
          beforePhoto: nightForm.beforePhoto || "",
          afterPhoto: nightForm.afterPhoto || "",
          date: getTodayIso(),
          time: getCurrentTimeStr(),
          author: userName,
          branch: branchName,
          itemUpdatedAt: nowMs,
          deleted: false,
        };
        const nextList = mergeNightRecords(
          nightRecords,
          [newRec],
          deletedNightIdsRef.current
        );
        setNightRecords(nextList);
        setCheckedNightIds((p) => Array.from(new Set([newRec.id, ...p])));
        await idbSetItem("night_data", {
          items: nextList,
          deletedIds: deletedNightIdsRef.current,
          updatedAtMs: nowMs,
        });
        const res = await saveSingleNightToCloud(newRec);
        setNightForm({
          brandName: "",
          issue: "미소등",
          resolution: "소등조치",
          beforePhoto: "",
          afterPhoto: "",
        });
        setIsSavingNight(false);
        showToast(
          res.ok
            ? `✅ [${nightFloor}] 등록 및 실시간 공유 완료!`
            : `✅ [${nightFloor}] 점검 항목이 등록되었습니다!`
        );
      };

      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#1f497d] text-white text-2xl font-black py-3.5 rounded-2xl text-center mb-3 shadow">
            야간보안 점검 등록 ({nightFloor})
          </div>
          <div className="space-y-2.5 flex-1">
            <div className="flex items-center gap-2">
              <span className="w-20 bg-slate-200 font-black text-xs py-3 rounded-xl text-center shrink-0">
                브랜드명
              </span>
              <div className="flex-1 flex items-center bg-amber-50 border-2 border-amber-300 rounded-xl px-2.5 py-1.5 gap-1.5 min-w-0">
                <input
                  type="text"
                  value={nightForm.brandName}
                  onChange={(e) =>
                    setNightForm((p) => ({ ...p, brandName: e.target.value }))
                  }
                  placeholder="예: 상담실 / 지원실"
                  className="flex-1 bg-transparent text-sm font-black focus:outline-none min-w-0"
                />
                <span className="bg-slate-800 text-white text-[11px] font-black px-2 py-1 rounded-lg">
                  {floorCount}건
                </span>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <span className="w-20 bg-slate-200 font-black text-xs py-3 rounded-xl text-center shrink-0">
                발견사항
              </span>
              <div className="flex-1 bg-amber-50 border-2 border-amber-300 rounded-xl p-2 space-y-1.5 min-w-0">
                <input
                  type="text"
                  value={nightForm.issue}
                  onChange={(e) =>
                    setNightForm((p) => ({ ...p, issue: e.target.value }))
                  }
                  className="w-full bg-red-50 border border-red-300 rounded-lg px-2.5 py-1.5 text-sm font-black text-red-700"
                />
                <div className="flex flex-wrap gap-1">
                  {NIGHT_PRESETS.map((pr) => (
                    <button
                      key={pr.issue}
                      type="button"
                      onClick={() =>
                        setNightForm((p) => ({
                          ...p,
                          issue: pr.issue,
                          resolution: pr.resolution,
                        }))
                      }
                      className="px-2 py-0.5 bg-white border border-slate-300 rounded-md text-[10px] font-bold"
                    >
                      {pr.issue}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-20 bg-slate-200 font-black text-xs py-3 rounded-xl text-center shrink-0">
                해결조치
              </span>
              <input
                type="text"
                value={nightForm.resolution}
                onChange={(e) =>
                  setNightForm((p) => ({ ...p, resolution: e.target.value }))
                }
                className="flex-1 bg-blue-50 border-2 border-blue-300 rounded-xl px-3 py-2 text-sm font-black text-blue-700 min-w-0"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              {[
                { key: "beforePhoto", label: "📷 조치 전 사진" },
                { key: "afterPhoto", label: "📷 조치 후 사진" },
              ].map((ph) => (
                <label
                  key={ph.key}
                  className="h-28 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 flex items-center justify-center cursor-pointer overflow-hidden"
                >
                  {nightForm[ph.key] ? (
                    <img
                      src={nightForm[ph.key]}
                      alt={ph.label}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-xs font-extrabold text-slate-600">
                      {ph.label}
                    </span>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setIsPhotoProcessing(true);
                      const b64 = await compressImageToBase64(f);
                      if (b64) setNightForm((p) => ({ ...p, [ph.key]: b64 }));
                      setIsPhotoProcessing(false);
                    }}
                  />
                </label>
              ))}
            </div>
            <button
              type="button"
              disabled={isPhotoProcessing || isSavingNight}
              onClick={handleRegisterNight}
              className="w-full bg-[#15803d] hover:bg-emerald-800 text-white font-black py-3.5 rounded-2xl text-base shadow-md"
            >
              {isPhotoProcessing
                ? "📷 사진 압축 중..."
                : "+ 점검 항목 등록하기"}
            </button>
          </div>
          <div className="mt-4 flex gap-3">
            <button
              type="button"
              onClick={() => setPage(10)}
              className="flex-[0.42] bg-slate-300 text-slate-900 font-black py-3.5 rounded-2xl text-lg"
            >
              ←이전
            </button>
            <button
              type="button"
              onClick={() => {
                syncNightFromCloud(false);
                setPage(12);
              }}
              className="flex-1 bg-[#2952ff] text-white font-black py-3.5 rounded-2xl text-xl shadow-lg"
            >
              결과표 보기 →
            </button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 12: 보안점검 결과표 ---
    if (page === 12) {
      const filteredNight =
        nightPeriodTab === "all"
          ? nightRecords
          : nightRecords.filter(
              (r) =>
                (!nightDateFilter.start || r.date >= nightDateFilter.start) &&
                (!nightDateFilter.end || r.date <= nightDateFilter.end)
            );

      const exportNight = (mode) => {
        const rows = (filteredNight.length ? filteredNight : nightRecords)
          .map(
            (r, idx) =>
              `<tr><td>${idx + 1}</td><td><b>${
                r.floor
              }</b></td><td style="white-space:pre-line;"><b>${
                r.brandName
              }</b></td><td><div style="display:flex;align-items:center;justify-content:center;gap:8px;"><div>${
                r.beforePhoto
                  ? `<img src="${r.beforePhoto}" width="110" height="86"/>`
                  : "-"
              }<div style="color:#dc2626;font-weight:900;">${
                r.issue
              }</div></div><div>▶</div><div>${
                r.afterPhoto
                  ? `<img src="${r.afterPhoto}" width="110" height="86"/>`
                  : "-"
              }<div style="color:#2563eb;font-weight:900;">${
                r.resolution
              }</div></div></div></td><td>${formatShortDate(r.date)}<br/>${
                r.time
              }</td></tr>`
          )
          .join("");
        exportHtmlReport(
          mode,
          `야간보안점검_결과표_${getTodayIso()}.html`,
          `(${branchName}) 야간 보안점검 결과표`,
          `<h2>(${branchName}) 야간 보안점검 결과표</h2><table><thead><tr><th>NO</th><th>층</th><th>브랜드명</th><th>사진 (발견/해결)</th><th>완료시간</th></tr></thead><tbody>${rows}</tbody></table>`
        );
      };

      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#1f497d] text-white text-2xl font-black py-3 rounded-2xl text-center mb-2 shadow">
            보안점검 결과표
          </div>
          <div className="grid grid-cols-5 gap-1 mb-2">
            {[
              { k: "all", l: "전체", fn: () => setNightPeriodTab("all") },
              {
                k: "yesterday",
                l: "어제",
                fn: () => {
                  const y = getYesterdayIso();
                  setNightPeriodTab("yesterday");
                  setNightDateFilter({ start: y, end: y });
                },
              },
              {
                k: "today",
                l: "오늘",
                fn: () => {
                  const t = getTodayIso();
                  setNightPeriodTab("today");
                  setNightDateFilter({ start: t, end: t });
                },
              },
              {
                k: "month",
                l: "이번달",
                fn: () => {
                  setNightPeriodTab("month");
                  setNightDateFilter({
                    start: getMonthStartIso(),
                    end: getTodayIso(),
                  });
                },
              },
            ].map((b) => (
              <button
                key={b.k}
                type="button"
                onClick={b.fn}
                className={`py-1.5 rounded-xl text-[11px] font-black border ${
                  nightPeriodTab === b.k
                    ? "bg-[#2952ff] text-white border-[#2952ff]"
                    : "bg-white border-slate-300"
                }`}
              >
                {b.l}
              </button>
            ))}
            <button
              type="button"
              onClick={() => syncNightFromCloud(true)}
              className="py-1.5 rounded-xl bg-indigo-600 text-white text-[11px] font-black"
            >
              새로고침
            </button>
          </div>
          <div className="flex gap-1.5 mb-2">
            <button
              type="button"
              onClick={async () => {
                if (!checkedNightIds.length)
                  return showToast("삭제할 항목을 체크해주세요.");
                const next = nightRecords.filter(
                  (r) => !checkedNightIds.includes(r.id)
                );
                setNightRecords(next);
                await deleteNightIdsFromCloud(checkedNightIds);
                setCheckedNightIds([]);
                showToast("선택 항목 삭제 완료");
              }}
              className="flex-1 bg-slate-200 text-slate-800 font-black py-1.5 rounded-xl text-xs"
            >
              선택 삭제
            </button>
            <button
              type="button"
              onClick={async () => {
                const allIds = nightRecords.map((r) => r.id);
                setNightRecords([]);
                setCheckedNightIds([]);
                await deleteNightIdsFromCloud(allIds);
                showToast("전체 삭제 완료");
              }}
              className="flex-1 bg-red-600 text-white font-black py-1.5 rounded-xl text-xs"
            >
              전체 삭제
            </button>
          </div>
          <div className="flex-1 overflow-auto border-2 border-slate-200 rounded-2xl mb-2.5 max-h-72">
            <table className="w-full text-[11px]">
              <thead className="bg-slate-100 sticky top-0 border-b">
                <tr>
                  <th className="py-2 w-6">✓</th>
                  <th className="py-2 w-9">층</th>
                  <th className="py-2 w-20">브랜드명</th>
                  <th className="py-2">사진(발견/해결)</th>
                  <th className="py-2 w-14">시간</th>
                </tr>
              </thead>
              <tbody>
                {filteredNight.map((r) => (
                  <tr
                    key={r.id}
                    className="border-b border-slate-100 align-middle"
                  >
                    <td className="text-center">
                      <input
                        type="checkbox"
                        checked={checkedNightIds.includes(r.id)}
                        onChange={(e) =>
                          setCheckedNightIds((p) =>
                            e.target.checked
                              ? [...p, r.id]
                              : p.filter((id) => id !== r.id)
                          )
                        }
                        className="w-4 h-4 accent-blue-600"
                      />
                    </td>
                    <td>
                      <input
                        value={r.floor}
                        onChange={(e) =>
                          updateNightInline(r.id, { floor: e.target.value })
                        }
                        className="w-full text-center font-black bg-transparent"
                      />
                    </td>
                    <td>
                      <textarea
                        rows={2}
                        value={r.brandName}
                        onChange={(e) =>
                          updateNightInline(r.id, { brandName: e.target.value })
                        }
                        className="w-full text-center font-black text-[10px] bg-transparent resize-none"
                      />
                    </td>
                    <td className="py-1.5">
                      <div className="flex items-center justify-center gap-1">
                        <div className="flex flex-col items-center w-12">
                          <label className="w-12 h-10 rounded bg-slate-100 border overflow-hidden cursor-pointer flex items-center justify-center text-[9px]">
                            {r.beforePhoto ? (
                              <img
                                src={r.beforePhoto}
                                alt="전"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              "사진+"
                            )}
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                const b64 = await compressImageToBase64(f);
                                if (b64)
                                  updateNightInline(
                                    r.id,
                                    { beforePhoto: b64 },
                                    true
                                  );
                              }}
                            />
                          </label>
                          <input
                            value={r.issue}
                            onChange={(e) =>
                              updateNightInline(r.id, { issue: e.target.value })
                            }
                            className="w-12 text-center text-[9px] font-black text-red-600 bg-transparent"
                          />
                        </div>
                        <span className="text-[10px] font-black">▶</span>
                        <div className="flex flex-col items-center w-12">
                          <label className="w-12 h-10 rounded bg-slate-100 border overflow-hidden cursor-pointer flex items-center justify-center text-[9px]">
                            {r.afterPhoto ? (
                              <img
                                src={r.afterPhoto}
                                alt="후"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              "사진+"
                            )}
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                const b64 = await compressImageToBase64(f);
                                if (b64)
                                  updateNightInline(
                                    r.id,
                                    { afterPhoto: b64 },
                                    true
                                  );
                              }}
                            />
                          </label>
                          <input
                            value={r.resolution}
                            onChange={(e) =>
                              updateNightInline(r.id, {
                                resolution: e.target.value,
                              })
                            }
                            className="w-12 text-center text-[9px] font-black text-blue-600 bg-transparent"
                          />
                        </div>
                      </div>
                    </td>
                    <td className="text-center text-[10px] font-black">
                      {formatShortDate(r.date)}
                      <br />
                      {r.time}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid grid-cols-4 gap-1.5 mb-2.5">
            <button
              type="button"
              onClick={() => exportNight("share")}
              className="bg-amber-300 text-slate-900 font-black py-2 rounded-xl text-[11px]"
            >
              공유
            </button>
            <button
              type="button"
              onClick={() => exportNight("download")}
              className="bg-emerald-600 text-white font-black py-2 rounded-xl text-[11px]"
            >
              html다운
            </button>
            <button
              type="button"
              onClick={() => exportNight("pdf")}
              className="bg-red-600 text-white font-black py-2 rounded-xl text-[11px]"
            >
              PDF
            </button>
            <button
              type="button"
              onClick={() => exportNight("print")}
              className="bg-sky-500 text-white font-black py-2 rounded-xl text-[11px]"
            >
              인쇄
            </button>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setPage(11)}
              className="flex-[0.42] bg-slate-300 text-slate-900 font-black py-3.5 rounded-2xl text-lg"
            >
              ←이전
            </button>
            <button
              type="button"
              onClick={() => setPage(2)}
              className="flex-1 bg-[#2952ff] text-white font-black py-3.5 rounded-2xl text-xl shadow-lg"
            >
              홈화면 →
            </button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 13: 작업신청서 (QR코드) ---
    if (page === 13) {
      const activeUrl =
        useShortUrl && shortWorkUrl ? shortWorkUrl : WORKREQ_DIRECT_URL;
      const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(
        activeUrl
      )}`;
      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#1f497d] text-white text-2xl font-black py-3.5 rounded-2xl text-center mb-2.5 shadow">
            작업신청서 (QR코드)
          </div>
          <div className="flex justify-end mb-2.5">
            <button
              type="button"
              onClick={() => setPage(15)}
              className="bg-slate-800 text-yellow-300 font-black text-xs px-3.5 py-2 rounded-full shadow"
            >
              📄 (관리자용) 작업신청서 보기 →
            </button>
          </div>
          <div className="bg-slate-50 border-2 border-slate-200 rounded-3xl p-5 flex flex-col items-center justify-center mb-3 flex-1">
            <button
              type="button"
              onClick={() => {
                setWorkReqForm(createDefaultWorkReqForm());
                setPage(14);
              }}
              className="bg-white p-3 rounded-2xl shadow-md border"
            >
              <img src={qrSrc} alt="작업신청서 QR" className="w-44 h-44" />
            </button>
            <button
              type="button"
              onClick={() => {
                setWorkReqForm(createDefaultWorkReqForm());
                setPage(14);
              }}
              className="mt-3 bg-white border border-slate-300 px-4 py-1.5 rounded-full text-xs font-black shadow-sm"
            >
              ① QR코드 스캔 / 터치하여 작성
            </button>
          </div>
          <div className="bg-slate-800 rounded-2xl p-3 mb-3 space-y-2">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-white text-xs font-black">링크주소:</span>
              <button
                type="button"
                onClick={() => {
                  setWorkReqForm(createDefaultWorkReqForm());
                  setPage(14);
                }}
                className="bg-amber-400 text-slate-950 font-black text-[11px] px-3 py-1 rounded-full"
              >
                ② 바로가기 클릭
              </button>
              <button
                type="button"
                onClick={() => setUseShortUrl((v) => !v)}
                className="bg-slate-600 text-white font-bold text-[11px] px-2.5 py-1 rounded-lg"
              >
                {useShortUrl && shortWorkUrl ? "원본URL" : "단축URL"}
              </button>
            </div>
            <div className="flex items-center gap-1.5 bg-slate-950 px-2.5 py-2 rounded-xl">
              <span className="flex-1 text-amber-300 text-[11px] font-bold truncate">
                {activeUrl}
              </span>
              <button
                type="button"
                onClick={() => {
                  copyTextSafely(activeUrl);
                  showToast("✅ 링크 복사 완료!");
                }}
                className="bg-blue-600 text-white px-2 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 shrink-0"
              >
                <Copy className="w-3 h-3" />
                복사
              </button>
            </div>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setPage(2)}
              className="flex-[0.42] bg-slate-300 text-slate-900 font-black py-3.5 rounded-2xl text-lg"
            >
              ←이전
            </button>
            <button
              type="button"
              onClick={() => {
                setWorkReqForm(createDefaultWorkReqForm());
                setPage(14);
              }}
              className="flex-1 bg-[#2952ff] text-white font-black py-3.5 rounded-2xl text-xl shadow-lg"
            >
              다음 →
            </button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 14: 작업신청서 (작성하기 - 전체 항목 완성) ---
    if (page === 14) {
      const handleSubmitWorkReq = async (goToPrint = false) => {
        if (!workReqForm.brandName.trim())
          return showToast("브랜드명을 입력해주세요.");
        const savedItem = {
          ...workReqForm,
          id: workReqForm.id || generateId("wr"),
          date: workReqForm.periodStart || getTodayIso(),
        };
        const exists = workReqList.some((w) => w.id === savedItem.id);
        const nextList = exists
          ? workReqList.map((w) => (w.id === savedItem.id ? savedItem : w))
          : [savedItem, ...workReqList];
        setWorkReqList(nextList);
        setSelectedWorkReqId(savedItem.id);
        await saveStoreDoc(
          "workreq_data",
          nextList,
          "작업신청서가 등록되었습니다!"
        );
        setPage(goToPrint ? 16 : 15);
      };

      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#1f497d] text-white px-4 py-3 rounded-2xl flex items-center justify-between mb-2.5 shadow">
            <span className="text-lg font-black">작업신청서(작성하기)</span>
            <button
              type="button"
              onClick={() => setShowWorkNoticeModal(true)}
              className="bg-amber-400 text-slate-950 font-black text-xs px-3 py-1.5 rounded-full"
            >
              📢 공지사항
            </button>
          </div>
          <div className="flex-1 overflow-y-auto space-y-2.5 pr-0.5 max-h-[460px] text-xs">
            <div className="border-2 border-slate-200 rounded-2xl p-2.5 space-y-2 bg-slate-50">
              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <div className="font-black mb-0.5">브랜드명</div>
                  <input
                    value={workReqForm.brandName}
                    onChange={(e) =>
                      setWorkReqForm((p) => ({
                        ...p,
                        brandName: e.target.value,
                      }))
                    }
                    placeholder="예: 설화수"
                    className="w-full bg-amber-50 border border-amber-300 rounded-lg px-2 py-1.5 font-bold"
                  />
                </div>
                <div>
                  <div className="font-black mb-0.5">작업인원(명)</div>
                  <input
                    value={workReqForm.workerCount}
                    onChange={(e) =>
                      setWorkReqForm((p) => ({
                        ...p,
                        workerCount: e.target.value,
                      }))
                    }
                    className="w-full bg-amber-50 border border-amber-300 rounded-lg px-2 py-1.5 font-bold text-center"
                  />
                </div>
              </div>
              <div>
                <div className="font-black mb-0.5">작업내용</div>
                <input
                  value={workReqForm.workContent}
                  onChange={(e) =>
                    setWorkReqForm((p) => ({
                      ...p,
                      workContent: e.target.value,
                    }))
                  }
                  placeholder="매장 조명 보수"
                  className="w-full bg-amber-50 border border-amber-300 rounded-lg px-2 py-1.5 font-bold"
                />
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <div className="font-black mb-0.5">작업위치(층)</div>
                  <input
                    value={workReqForm.workFloor}
                    onChange={(e) =>
                      setWorkReqForm((p) => ({
                        ...p,
                        workFloor: e.target.value,
                      }))
                    }
                    className="w-full bg-amber-50 border border-amber-300 rounded-lg px-2 py-1.5 font-bold"
                  />
                </div>
                <div>
                  <div className="font-black mb-0.5">업체명</div>
                  <input
                    value={workReqForm.companyName}
                    onChange={(e) =>
                      setWorkReqForm((p) => ({
                        ...p,
                        companyName: e.target.value,
                      }))
                    }
                    placeholder="OO실업"
                    className="w-full bg-amber-50 border border-amber-300 rounded-lg px-2 py-1.5 font-bold"
                  />
                </div>
              </div>
              <div className="flex items-center gap-1">
                <input
                  type="date"
                  value={workReqForm.periodStart}
                  onChange={(e) =>
                    setWorkReqForm((p) => ({
                      ...p,
                      periodStart: e.target.value,
                    }))
                  }
                  className="flex-1 bg-amber-50 border border-amber-300 rounded-lg px-1 py-1 font-bold min-w-0"
                />
                <span>~</span>
                <input
                  type="date"
                  value={workReqForm.periodEnd}
                  onChange={(e) =>
                    setWorkReqForm((p) => ({ ...p, periodEnd: e.target.value }))
                  }
                  className="flex-1 bg-amber-50 border border-amber-300 rounded-lg px-1 py-1 font-bold min-w-0"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-black">시간:</span>
                <input
                  value={workReqForm.timeStart}
                  onChange={(e) =>
                    setWorkReqForm((p) => ({ ...p, timeStart: e.target.value }))
                  }
                  className="w-12 bg-amber-50 border border-amber-300 rounded-lg py-1 text-center font-bold"
                />
                시 ~
                <input
                  value={workReqForm.timeEnd}
                  onChange={(e) =>
                    setWorkReqForm((p) => ({ ...p, timeEnd: e.target.value }))
                  }
                  className="w-12 bg-amber-50 border border-amber-300 rounded-lg py-1 text-center font-bold"
                />
                시
              </div>
            </div>

            <div className="border-2 border-slate-200 rounded-2xl p-2.5 space-y-1.5">
              <div className="font-black">■ 작업인원명단 및 연락처</div>
              {workReqForm.workers.map((w, idx) => (
                <div
                  key={w.role}
                  className="grid grid-cols-[62px_66px_1fr] gap-1 items-center"
                >
                  <span className="bg-slate-100 py-1 rounded text-center font-black text-[10px]">
                    {w.role}
                  </span>
                  <input
                    value={w.name}
                    placeholder="성명"
                    onChange={(e) => {
                      const next = [...workReqForm.workers];
                      next[idx] = { ...next[idx], name: e.target.value };
                      setWorkReqForm((p) => ({ ...p, workers: next }));
                    }}
                    className="bg-amber-50 border border-amber-300 rounded px-1 py-1 font-bold text-center min-w-0"
                  />
                  <input
                    value={w.phone}
                    placeholder="010-0000-0000"
                    onChange={(e) => {
                      const next = [...workReqForm.workers];
                      next[idx] = { ...next[idx], phone: e.target.value };
                      setWorkReqForm((p) => ({ ...p, workers: next }));
                    }}
                    className="bg-amber-50 border border-amber-300 rounded px-2 py-1 font-bold min-w-0"
                  />
                </div>
              ))}
              <input
                value={workReqForm.etcRequest}
                onChange={(e) =>
                  setWorkReqForm((p) => ({ ...p, etcRequest: e.target.value }))
                }
                placeholder="기타 요청사항 (조명 점등, E/L 가동 등)"
                className="w-full bg-amber-50 border border-amber-300 rounded-lg px-2 py-1.5 font-bold"
              />
            </div>

            <div className="border-2 border-slate-200 rounded-2xl p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-black">■ 용접 및 위험물 작업</span>
                <button
                  type="button"
                  onClick={() => setShowWeldingBox((v) => !v)}
                  className="bg-sky-100 border border-sky-400 px-2 py-0.5 rounded font-black text-[10px]"
                >
                  {showWeldingBox ? "▼접기" : "▶펴기"}
                </button>
              </div>
              {showWeldingBox && (
                <div className="space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="font-black">
                      1. 용접기 (산소/전기/알곤)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setWorkReqForm((p) => ({
                          ...p,
                          welding: {
                            o2Qty: "",
                            o2Loc: "",
                            elecKw: "",
                            elecCnt: "",
                            elecLoc: "",
                            argonKw: "",
                            argonCnt: "",
                            argonLoc: "",
                          },
                        }))
                      }
                      className="bg-sky-100 border border-sky-400 text-red-600 px-2 py-0.5 rounded font-black text-[10px]"
                    >
                      없음
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    <input
                      value={workReqForm.welding.o2Qty}
                      onChange={(e) =>
                        setWorkReqForm((p) => ({
                          ...p,
                          welding: { ...p.welding, o2Qty: e.target.value },
                        }))
                      }
                      placeholder="산소(set)"
                      className="bg-amber-50 border rounded px-1.5 py-1 text-center font-bold"
                    />
                    <input
                      value={workReqForm.welding.elecKw}
                      onChange={(e) =>
                        setWorkReqForm((p) => ({
                          ...p,
                          welding: { ...p.welding, elecKw: e.target.value },
                        }))
                      }
                      placeholder="전기(Kw)"
                      className="bg-amber-50 border rounded px-1.5 py-1 text-center font-bold"
                    />
                    <input
                      value={workReqForm.welding.argonKw}
                      onChange={(e) =>
                        setWorkReqForm((p) => ({
                          ...p,
                          welding: { ...p.welding, argonKw: e.target.value },
                        }))
                      }
                      placeholder="알곤(Kw)"
                      className="bg-amber-50 border rounded px-1.5 py-1 text-center font-bold"
                    />
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-black">2. 유성 (페인트/신나)</span>
                    <button
                      type="button"
                      onClick={() =>
                        setWorkReqForm((p) => ({
                          ...p,
                          oil: {
                            paintQty: "",
                            paintLoc: "",
                            thinnerQty: "",
                            thinnerLoc: "",
                            etcQty: "",
                            etcLoc: "",
                          },
                        }))
                      }
                      className="bg-sky-100 border border-sky-400 text-red-600 px-2 py-0.5 rounded font-black text-[10px]"
                    >
                      없음
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    <input
                      value={workReqForm.oil.paintQty}
                      onChange={(e) =>
                        setWorkReqForm((p) => ({
                          ...p,
                          oil: { ...p.oil, paintQty: e.target.value },
                        }))
                      }
                      placeholder="페인트(ℓ)"
                      className="bg-amber-50 border rounded px-1.5 py-1 text-center font-bold"
                    />
                    <input
                      value={workReqForm.oil.thinnerQty}
                      onChange={(e) =>
                        setWorkReqForm((p) => ({
                          ...p,
                          oil: { ...p.oil, thinnerQty: e.target.value },
                        }))
                      }
                      placeholder="신나(ℓ)"
                      className="bg-amber-50 border rounded px-1.5 py-1 text-center font-bold"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="border-2 border-slate-200 rounded-2xl p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-black">
                  ■ 준수사항 <span className="text-red-600">*</span>
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setShowComplianceBox((v) => !v)}
                    className="bg-sky-100 border border-sky-400 px-2 py-0.5 rounded font-black text-[10px]"
                  >
                    {showComplianceBox ? "▼" : "▶"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setWorkReqForm((p) => ({
                        ...p,
                        complianceSigned: !p.complianceSigned,
                      }))
                    }
                    className={`px-2 py-0.5 rounded font-black text-[10px] border ${
                      workReqForm.complianceSigned
                        ? "bg-emerald-600 text-white"
                        : "bg-amber-100 border-amber-400"
                    }`}
                  >
                    {workReqForm.complianceSigned ? "✓ 서명완료" : "확인서명"}
                  </button>
                </div>
              </div>
              {showComplianceBox && (
                <div className="text-[10px] text-slate-700 bg-slate-50 p-2 rounded-xl border">
                  ① 화재 예방 및 소화기 위치 숙지 ② 안전교육 실시 및 책임자 상주
                  ③ 야간 작업신청서 당일 18시 전 방재실 제출.
                </div>
              )}

              <div className="flex items-center justify-between">
                <span className="font-black">■ 책임사항</span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setShowLiabilityBox((v) => !v)}
                    className="bg-sky-100 border border-sky-400 px-2 py-0.5 rounded font-black text-[10px]"
                  >
                    {showLiabilityBox ? "▼" : "▶"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setWorkReqForm((p) => ({
                        ...p,
                        liabilitySigned: !p.liabilitySigned,
                      }))
                    }
                    className={`px-2 py-0.5 rounded font-black text-[10px] border ${
                      workReqForm.liabilitySigned
                        ? "bg-emerald-600 text-white"
                        : "bg-amber-100 border-amber-400"
                    }`}
                  >
                    {workReqForm.liabilitySigned ? "✓ 서명완료" : "확인서명"}
                  </button>
                </div>
              </div>
              {showLiabilityBox && (
                <div className="text-[10px] text-slate-700 bg-slate-50 p-2 rounded-xl border">
                  작업 중 발생하는 인명사고·화재·시설물 파손에 대한 민·형사상
                  책임은 시공업체 및 신청인이 전액 부담합니다.
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5">
                <input
                  value={workReqForm.contractorName}
                  onChange={(e) =>
                    setWorkReqForm((p) => ({
                      ...p,
                      contractorName: e.target.value,
                    }))
                  }
                  placeholder="시공업체명"
                  className="bg-amber-50 border border-amber-300 rounded px-2 py-1 text-[11px] font-bold"
                />
                <input
                  value={workReqForm.agentName}
                  onChange={(e) =>
                    setWorkReqForm((p) => ({ ...p, agentName: e.target.value }))
                  }
                  placeholder="매장 신청인"
                  className="bg-amber-50 border border-amber-300 rounded px-2 py-1 text-[11px] font-bold"
                />
              </div>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setPage(13)}
              className="bg-slate-300 text-slate-900 font-black py-3 rounded-2xl text-sm"
            >
              ←이전
            </button>
            <button
              type="button"
              onClick={() => handleSubmitWorkReq(false)}
              className="bg-[#15803d] text-white font-black py-3 rounded-2xl text-xs shadow"
            >
              등록/전송
            </button>
            <button
              type="button"
              onClick={() => handleSubmitWorkReq(true)}
              className="bg-[#2952ff] text-white font-black py-3 rounded-2xl text-xs shadow"
            >
              저장·출력→
            </button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 15: (관리자용) 작업신청서 7열 테이블 ---
    if (page === 15) {
      const filteredWr =
        workReqPeriodTab === "all"
          ? workReqList
          : workReqList.filter(
              (w) =>
                (!workReqDateFilter.start ||
                  w.date >= workReqDateFilter.start) &&
                (!workReqDateFilter.end || w.date <= workReqDateFilter.end)
            );
      const exportWrTable = (mode) => {
        const rows = filteredWr
          .map(
            (w, i) =>
              `<tr><td>${i + 1}</td><td>${formatShortDate(w.date)}</td><td>${
                w.workFloor
              }</td><td><b>${w.brandName}</b></td><td>${
                w.workContent
              }</td><td>${w.timeStart}~${w.timeEnd}시</td><td>${
                w.companyName || "-"
              }</td></tr>`
          )
          .join("");
        exportHtmlReport(
          mode,
          `작업신청서_관리자목록_${getTodayIso()}.html`,
          `(${branchName}) 작업신청서 현황`,
          `<h2>(${branchName}) 작업신청서 접수 현황</h2><table><thead><tr><th>NO</th><th>일자</th><th>층</th><th>브랜드명</th><th>작업내용</th><th>시간</th><th>업체명</th></tr></thead><tbody>${rows}</tbody></table>`
        );
      };

      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#1f497d] text-white text-xl font-black py-3 rounded-2xl text-center mb-2.5 shadow">
            (관리자용) 작업신청서
          </div>
          <div className="flex gap-1.5 mb-2">
            <button
              type="button"
              onClick={() => {
                setWorkReqForm(createDefaultWorkReqForm());
                setPage(14);
              }}
              className="flex-1 bg-emerald-600 text-white font-black py-2 rounded-xl text-xs"
            >
              + 새 신청서 작성
            </button>
            <button
              type="button"
              onClick={async () => {
                if (!checkedWorkReqIds.length)
                  return showToast("삭제할 항목을 체크해주세요.");
                const next = workReqList.filter(
                  (w) => !checkedWorkReqIds.includes(w.id)
                );
                setWorkReqList(next);
                setCheckedWorkReqIds([]);
                await saveStoreDoc(
                  "workreq_data",
                  next,
                  "선택 신청서 삭제 완료"
                );
              }}
              className="px-3 bg-red-100 text-red-700 font-black py-2 rounded-xl text-xs"
            >
              선택삭제
            </button>
          </div>
          <div className="flex-1 overflow-auto border-2 border-slate-200 rounded-2xl mb-2 max-h-72">
            <table className="w-full text-[10.5px]">
              <thead className="bg-slate-100 sticky top-0 border-b">
                <tr>
                  <th className="py-2 w-6">✓</th>
                  <th>일자</th>
                  <th>층</th>
                  <th>브랜드</th>
                  <th>작업내용</th>
                  <th>시간</th>
                  <th>업체</th>
                </tr>
              </thead>
              <tbody>
                {filteredWr.map((w) => (
                  <tr
                    key={w.id}
                    onClick={() => {
                      setSelectedWorkReqId(w.id);
                      setPage(16);
                    }}
                    className="border-b hover:bg-blue-50 cursor-pointer"
                  >
                    <td
                      className="text-center py-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        checked={checkedWorkReqIds.includes(w.id)}
                        onChange={(e) =>
                          setCheckedWorkReqIds((p) =>
                            e.target.checked
                              ? [...p, w.id]
                              : p.filter((id) => id !== w.id)
                          )
                        }
                      />
                    </td>
                    <td className="text-center">{formatShortDate(w.date)}</td>
                    <td className="text-center font-black text-blue-700">
                      {w.workFloor}
                    </td>
                    <td className="text-center font-black">{w.brandName}</td>
                    <td className="text-center truncate max-w-[68px]">
                      {w.workContent}
                    </td>
                    <td className="text-center">
                      {w.timeStart}~{w.timeEnd}
                    </td>
                    <td className="text-center truncate max-w-[50px]">
                      {w.companyName || "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="text-[10px] font-bold text-slate-500 text-center mb-2">
            ※ 행을 터치하면 출력용 상세 신청서(16P)로 이동합니다.
          </div>
          <div className="grid grid-cols-4 gap-1.5 mb-2.5">
            <button
              type="button"
              onClick={() => exportWrTable("share")}
              className="bg-amber-300 font-black py-2 rounded-xl text-[11px]"
            >
              공유
            </button>
            <button
              type="button"
              onClick={() => exportWrTable("download")}
              className="bg-emerald-600 text-white font-black py-2 rounded-xl text-[11px]"
            >
              html다운
            </button>
            <button
              type="button"
              onClick={() => exportWrTable("pdf")}
              className="bg-red-600 text-white font-black py-2 rounded-xl text-[11px]"
            >
              PDF
            </button>
            <button
              type="button"
              onClick={() => exportWrTable("print")}
              className="bg-sky-500 text-white font-black py-2 rounded-xl text-[11px]"
            >
              인쇄
            </button>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setPage(13)}
              className="flex-[0.42] bg-slate-300 font-black py-3.5 rounded-2xl text-lg"
            >
              ←이전
            </button>
            <button
              type="button"
              onClick={() => setPage(16)}
              className="flex-1 bg-[#2952ff] text-white font-black py-3.5 rounded-2xl text-lg shadow-lg"
            >
              출력용 보기 →
            </button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 16: 작업신청서 (출력용) ---
    if (page === 16) {
      const cur =
        workReqList.find((w) => w.id === selectedWorkReqId) ||
        workReqList[0] ||
        workReqForm;
      const exportSingleWr = (mode) => {
        const wHtml = toArray(cur.workers)
          .filter((w) => w.name || w.phone)
          .map(
            (w) =>
              `<tr><td>${w.role}</td><td>${w.name}</td><td>${w.phone}</td></tr>`
          )
          .join("");
        exportHtmlReport(
          mode,
          `작업신청서_${cur.brandName || "문서"}_${cur.date}.html`,
          `(${branchName}) 야간 작업신청서`,
          `<h2>(${branchName}) 야간 작업신청서</h2><table><tr><th>브랜드명</th><td><b>${
            cur.brandName
          }</b></td><th>위치</th><td>${
            cur.workFloor
          }</td></tr><tr><th>작업기간</th><td>${cur.periodStart}~${
            cur.periodEnd
          }</td><th>시간</th><td>${cur.timeStart}~${
            cur.timeEnd
          }시</td></tr><tr><th>업체명</th><td>${
            cur.companyName || "-"
          }</td><th>인원</th><td>${
            cur.workerCount
          }명</td></tr><tr><th>작업내용</th><td colspan="3">${
            cur.workContent
          }</td></tr><tr><th>요청사항</th><td colspan="3">${
            cur.etcRequest || "-"
          }</td></tr></table><h3 style="margin:10px 0 6px;">작업자 명단</h3><table><thead><tr><th>구분</th><th>성명</th><th>연락처</th></tr></thead><tbody>${
            wHtml || '<tr><td colspan="3">미기재</td></tr>'
          }</tbody></table>`
        );
      };

      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#1f497d] text-white text-xl font-black py-3 rounded-2xl text-center mb-2.5 shadow">
            작업신청서 (출력용)
          </div>
          <div className="flex-1 overflow-y-auto border-2 border-slate-300 rounded-2xl p-3 bg-white text-[11px] space-y-2.5 max-h-[430px]">
            <div className="flex items-start justify-between border-b-2 border-slate-800 pb-2">
              <div>
                <div className="text-base font-black">야간 작업신청서</div>
                <div className="text-[10px] font-bold text-slate-500">
                  {branchName} 방재실 / 시설관리팀
                </div>
              </div>
              <table className="border border-slate-700 text-[9px] text-center">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-700 px-2">담당</th>
                    <th className="border border-slate-700 px-2">팀장</th>
                    <th className="border border-slate-700 px-2">점장</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-700 h-7"></td>
                    <td className="border border-slate-700"></td>
                    <td className="border border-slate-700"></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <table className="w-full border border-slate-400">
              <tbody>
                <tr>
                  <th className="bg-slate-100 border p-1.5 w-16">브랜드</th>
                  <td className="border p-1.5 font-black">{cur.brandName}</td>
                  <th className="bg-slate-100 border p-1.5 w-12">위치</th>
                  <td className="border p-1.5">{cur.workFloor}</td>
                </tr>
                <tr>
                  <th className="bg-slate-100 border p-1.5">기간</th>
                  <td className="border p-1.5">
                    {formatShortDate(cur.periodStart)}~
                    {formatShortDate(cur.periodEnd)}
                  </td>
                  <th className="bg-slate-100 border p-1.5">시간</th>
                  <td className="border p-1.5 font-bold">
                    {cur.timeStart}~{cur.timeEnd}시
                  </td>
                </tr>
                <tr>
                  <th className="bg-slate-100 border p-1.5">작업내용</th>
                  <td colSpan={3} className="border p-1.5 font-bold">
                    {cur.workContent}
                  </td>
                </tr>
                <tr>
                  <th className="bg-slate-100 border p-1.5">요청사항</th>
                  <td
                    colSpan={3}
                    className="border p-1.5 text-blue-700 font-bold"
                  >
                    {cur.etcRequest || "-"}
                  </td>
                </tr>
              </tbody>
            </table>
            <div className="bg-slate-50 border rounded-xl p-2 flex justify-between font-black">
              <span>
                준수사항: {cur.complianceSigned ? "✅ 서명완료" : "⬜ 미서명"}
              </span>
              <span>
                책임사항: {cur.liabilitySigned ? "✅ 서명완료" : "⬜ 미서명"}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-1.5 my-2.5">
            <button
              type="button"
              onClick={() => exportSingleWr("share")}
              className="bg-amber-300 font-black py-2 rounded-xl text-[11px]"
            >
              공유
            </button>
            <button
              type="button"
              onClick={() => exportSingleWr("download")}
              className="bg-emerald-600 text-white font-black py-2 rounded-xl text-[11px]"
            >
              html다운
            </button>
            <button
              type="button"
              onClick={() => exportSingleWr("pdf")}
              className="bg-red-600 text-white font-black py-2 rounded-xl text-[11px]"
            >
              PDF
            </button>
            <button
              type="button"
              onClick={() => exportSingleWr("print")}
              className="bg-sky-500 text-white font-black py-2 rounded-xl text-[11px]"
            >
              인쇄
            </button>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage(15)}
              className="flex-1 bg-slate-300 font-black py-3 rounded-2xl text-sm"
            >
              ←목록
            </button>
            <button
              type="button"
              onClick={() => {
                setWorkReqForm(cur);
                setPage(14);
              }}
              className="flex-1 bg-amber-500 text-white font-black py-3 rounded-2xl text-sm"
            >
              수정하기
            </button>
            <button
              type="button"
              onClick={() => setPage(2)}
              className="flex-1 bg-[#2952ff] text-white font-black py-3 rounded-2xl text-sm"
            >
              홈화면
            </button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 17: 환경개선 메뉴 ---
    if (page === 17) {
      const doneCnt = envRecords.filter((e) => e.status === "completed").length;
      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#15803d] text-white text-2xl font-black py-4 rounded-2xl text-center mb-4 shadow">
            환경개선 관리 (월)
          </div>
          <div className="grid grid-cols-3 gap-2 mb-4 text-center">
            <div className="bg-slate-100 rounded-2xl p-2.5 border">
              <div className="text-[11px] font-bold text-slate-500">전체</div>
              <div className="text-xl font-black">{envRecords.length}건</div>
            </div>
            <div className="bg-amber-50 rounded-2xl p-2.5 border border-amber-200">
              <div className="text-[11px] font-bold text-amber-700">
                조치대기
              </div>
              <div className="text-xl font-black text-amber-700">
                {envRecords.length - doneCnt}건
              </div>
            </div>
            <div className="bg-emerald-50 rounded-2xl p-2.5 border border-emerald-200">
              <div className="text-[11px] font-bold text-emerald-700">
                개선완료
              </div>
              <div className="text-xl font-black text-emerald-700">
                {doneCnt}건
              </div>
            </div>
          </div>
          <div className="space-y-3 mb-auto">
            <button
              type="button"
              onClick={() => setPage(18)}
              className="w-full p-4 rounded-2xl bg-red-50 border-2 border-red-200 text-left flex justify-between items-center"
            >
              <div>
                <div className="font-black text-base text-red-800">
                  1. 환경개선 사전등록 (AS-IS)
                </div>
                <div className="text-xs font-bold text-red-600">
                  개선 전 문제점 및 사진 등록
                </div>
              </div>
              <span className="text-2xl">📸</span>
            </button>
            <button
              type="button"
              onClick={() => setPage(19)}
              className="w-full p-4 rounded-2xl bg-blue-50 border-2 border-blue-200 text-left flex justify-between items-center"
            >
              <div>
                <div className="font-black text-base text-blue-800">
                  2. 환경개선 결과등록 (TO-BE)
                </div>
                <div className="text-xs font-bold text-blue-600">
                  조치 내용 및 완료 사진 등록
                </div>
              </div>
              <span className="text-2xl">🛠️</span>
            </button>
            <button
              type="button"
              onClick={() => setPage(20)}
              className="w-full p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-200 text-left flex justify-between items-center"
            >
              <div>
                <div className="font-black text-base text-emerald-800">
                  3. 환경개선 결과보고서
                </div>
                <div className="text-xs font-bold text-emerald-600">
                  AS-IS ▶ TO-BE 비교표 및 출력
                </div>
              </div>
              <span className="text-2xl">📊</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => setPage(2)}
            className="mt-6 w-full bg-slate-300 font-black py-4 rounded-2xl text-lg"
          >
            ← 홈화면으로
          </button>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 18: 환경개선 사전등록 (AS-IS) ---
    if (page === 18) {
      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#dc2626] text-white text-xl font-black py-3.5 rounded-2xl text-center mb-3 shadow">
            환경개선 사전등록 (AS-IS)
          </div>
          <div className="space-y-3 flex-1 text-xs">
            <div className="grid grid-cols-3 gap-2">
              <select
                value={envPreForm.floor}
                onChange={(e) =>
                  setEnvPreForm((p) => ({ ...p, floor: e.target.value }))
                }
                className="border-2 border-slate-300 rounded-xl p-2 font-black bg-white"
              >
                {NIGHT_FLOORS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
              <input
                value={envPreForm.location}
                onChange={(e) =>
                  setEnvPreForm((p) => ({ ...p, location: e.target.value }))
                }
                placeholder="상세 위치 (예: B2 동측 통로)"
                className="col-span-2 border-2 border-slate-300 rounded-xl p-2 font-bold bg-amber-50"
              />
            </div>
            <textarea
              rows={3}
              value={envPreForm.problem}
              onChange={(e) =>
                setEnvPreForm((p) => ({ ...p, problem: e.target.value }))
              }
              placeholder="문제점 및 개선 필요 내용 입력"
              className="w-full border-2 border-slate-300 rounded-xl p-2.5 font-bold bg-amber-50"
            />
            <label className="h-36 rounded-2xl border-2 border-dashed border-red-300 bg-red-50 flex items-center justify-center cursor-pointer overflow-hidden">
              {envPreForm.beforePhoto ? (
                <img
                  src={envPreForm.beforePhoto}
                  alt="AS-IS"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-black text-red-700">
                  📷 개선 전(AS-IS) 사진 선택
                </span>
              )}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const b64 = await compressImageToBase64(f);
                  if (b64) setEnvPreForm((p) => ({ ...p, beforePhoto: b64 }));
                }}
              />
            </label>
            <button
              type="button"
              onClick={async () => {
                if (!envPreForm.location.trim() || !envPreForm.problem.trim())
                  return showToast("위치와 문제점을 입력해주세요.");
                const rec = {
                  id: generateId("env"),
                  floor: envPreForm.floor,
                  location: envPreForm.location.trim(),
                  problem: envPreForm.problem.trim(),
                  action: "",
                  beforePhoto: envPreForm.beforePhoto,
                  afterPhoto: "",
                  regDate: getTodayIso(),
                  completeDate: "",
                  status: "pending",
                  author: userName,
                  updatedAtMs: Date.now(),
                };
                const next = [rec, ...envRecords];
                setEnvRecords(next);
                setEnvPreForm({
                  floor: "1F",
                  location: "",
                  problem: "",
                  beforePhoto: "",
                });
                await saveStoreDoc(
                  "env_data",
                  next,
                  "사전등록(AS-IS) 저장 완료!"
                );
              }}
              className="w-full bg-[#dc2626] text-white font-black py-3.5 rounded-2xl text-base shadow"
            >
              + AS-IS 사전등록 저장
            </button>
          </div>
          <div className="mt-4 flex gap-3">
            <button
              type="button"
              onClick={() => setPage(17)}
              className="flex-[0.42] bg-slate-300 font-black py-3.5 rounded-2xl text-lg"
            >
              ←이전
            </button>
            <button
              type="button"
              onClick={() => setPage(19)}
              className="flex-1 bg-[#2952ff] text-white font-black py-3.5 rounded-2xl text-lg shadow-lg"
            >
              결과등록(TO-BE) →
            </button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 19: 환경개선 결과등록 (TO-BE) ---
    if (page === 19) {
      const targetRec =
        envRecords.find((e) => e.id === envResultForm.selectedId) ||
        envRecords[0] ||
        null;
      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#2952ff] text-white text-xl font-black py-3.5 rounded-2xl text-center mb-3 shadow">
            환경개선 결과등록 (TO-BE)
          </div>
          <div className="space-y-3 flex-1 text-xs">
            <select
              value={targetRec?.id || ""}
              onChange={(e) => {
                const found = envRecords.find((x) => x.id === e.target.value);
                setEnvResultForm({
                  selectedId: e.target.value,
                  action: found?.action || "",
                  completeDate: found?.completeDate || getTodayIso(),
                  afterPhoto: found?.afterPhoto || "",
                });
              }}
              className="w-full border-2 border-slate-300 rounded-xl p-2.5 font-black bg-white"
            >
              {!envRecords.length ? (
                <option value="">사전등록 항목이 없습니다</option>
              ) : (
                envRecords.map((item) => (
                  <option key={item.id} value={item.id}>
                    [{item.floor}] {item.location} (
                    {item.status === "completed" ? "완료" : "대기"})
                  </option>
                ))
              )}
            </select>
            {targetRec && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-2.5">
                <div className="font-black text-red-700">
                  AS-IS 문제점: {targetRec.problem}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  등록일: {targetRec.regDate}
                </div>
              </div>
            )}
            <textarea
              rows={3}
              value={envResultForm.action}
              onChange={(e) =>
                setEnvResultForm((p) => ({ ...p, action: e.target.value }))
              }
              placeholder="개선 조치 내용 입력"
              className="w-full border-2 border-slate-300 rounded-xl p-2.5 font-bold bg-blue-50"
            />
            <input
              type="date"
              value={envResultForm.completeDate}
              onChange={(e) =>
                setEnvResultForm((p) => ({
                  ...p,
                  completeDate: e.target.value,
                }))
              }
              className="w-full border-2 border-slate-300 rounded-xl p-2 font-black"
            />
            <label className="h-32 rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50 flex items-center justify-center cursor-pointer overflow-hidden">
              {envResultForm.afterPhoto ? (
                <img
                  src={envResultForm.afterPhoto}
                  alt="TO-BE"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-black text-blue-700">
                  📷 개선 후(TO-BE) 완료 사진 선택
                </span>
              )}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const b64 = await compressImageToBase64(f);
                  if (b64) setEnvResultForm((p) => ({ ...p, afterPhoto: b64 }));
                }}
              />
            </label>
            <button
              type="button"
              onClick={async () => {
                if (!targetRec)
                  return showToast("먼저 사전등록 항목을 등록하세요.");
                if (!envResultForm.action.trim())
                  return showToast("개선 조치 내용을 입력해주세요.");
                const next = envRecords.map((item) =>
                  item.id === targetRec.id
                    ? {
                        ...item,
                        action: envResultForm.action.trim(),
                        completeDate:
                          envResultForm.completeDate || getTodayIso(),
                        afterPhoto: envResultForm.afterPhoto || item.afterPhoto,
                        status: "completed",
                        updatedAtMs: Date.now(),
                      }
                    : item
                );
                setEnvRecords(next);
                await saveStoreDoc(
                  "env_data",
                  next,
                  "개선 결과(TO-BE) 저장 완료!"
                );
                setPage(20);
              }}
              className="w-full bg-[#2952ff] text-white font-black py-3.5 rounded-2xl text-base shadow"
            >
              ✓ TO-BE 결과 저장 및 보고서 보기
            </button>
          </div>
          <div className="mt-4 flex gap-3">
            <button
              type="button"
              onClick={() => setPage(18)}
              className="flex-[0.42] bg-slate-300 font-black py-3.5 rounded-2xl text-lg"
            >
              ←이전
            </button>
            <button
              type="button"
              onClick={() => setPage(20)}
              className="flex-1 bg-emerald-600 text-white font-black py-3.5 rounded-2xl text-lg shadow-lg"
            >
              결과보고서 →
            </button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 20: 환경개선 결과보고서 ---
    if (page === 20) {
      const exportEnv = (mode) => {
        const rows = envRecords
          .map(
            (e, i) =>
              `<tr><td>${i + 1}</td><td><b>${e.floor}</b><br/>${
                e.location
              }</td><td>${
                e.beforePhoto
                  ? `<img src="${e.beforePhoto}" width="110" height="82"/>`
                  : "-"
              }<div style="color:#dc2626;font-weight:bold;">${
                e.problem
              }</div></td><td>${
                e.afterPhoto
                  ? `<img src="${e.afterPhoto}" width="110" height="82"/>`
                  : "-"
              }<div style="color:#2563eb;font-weight:bold;">${
                e.action || "조치대기"
              }</div></td><td>${e.completeDate || e.regDate}</td></tr>`
          )
          .join("");
        exportHtmlReport(
          mode,
          `환경개선_결과보고서_${getTodayIso()}.html`,
          `(${branchName}) 환경개선 결과보고서`,
          `<h2>(${branchName}) 환경개선 결과보고서 (AS-IS ▶ TO-BE)</h2><table><thead><tr><th>NO</th><th>층/위치</th><th>개선 전 (AS-IS)</th><th>개선 후 (TO-BE)</th><th>완료일</th></tr></thead><tbody>${rows}</tbody></table>`
        );
      };

      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#15803d] text-white text-xl font-black py-3 rounded-2xl text-center mb-2.5 shadow">
            환경개선 결과보고
          </div>
          <div className="flex justify-end mb-2">
            <button
              type="button"
              onClick={async () => {
                if (!checkedEnvIds.length)
                  return showToast("삭제할 항목을 체크해주세요.");
                const next = envRecords.filter(
                  (e) => !checkedEnvIds.includes(e.id)
                );
                setEnvRecords(next);
                setCheckedEnvIds([]);
                await saveStoreDoc(
                  "env_data",
                  next,
                  "선택 환경개선 항목 삭제 완료"
                );
              }}
              className="px-3 py-1.5 rounded-xl bg-red-100 text-red-700 font-black text-xs"
            >
              선택 삭제
            </button>
          </div>
          <div className="flex-1 overflow-y-auto space-y-2.5 max-h-[390px] mb-2.5">
            {envRecords.map((e) => (
              <div
                key={e.id}
                className="border-2 border-slate-200 rounded-2xl p-2.5 bg-slate-50 text-xs space-y-2"
              >
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 font-black">
                    <input
                      type="checkbox"
                      checked={checkedEnvIds.includes(e.id)}
                      onChange={(ev) =>
                        setCheckedEnvIds((p) =>
                          ev.target.checked
                            ? [...p, e.id]
                            : p.filter((id) => id !== e.id)
                        )
                      }
                    />
                    <span>
                      [{e.floor}] {e.location}
                    </span>
                  </label>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                      e.status === "completed"
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {e.status === "completed" ? "개선완료" : "조치대기"}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-white border border-red-200 rounded-xl p-1.5 text-center">
                    <div className="h-20 bg-slate-100 rounded-lg overflow-hidden mb-1">
                      {e.beforePhoto ? (
                        <img
                          src={e.beforePhoto}
                          alt="AS-IS"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="h-full flex items-center justify-center text-[10px] text-slate-400">
                          사진없음
                        </div>
                      )}
                    </div>
                    <div className="text-[10px] font-black text-red-600">
                      {e.problem}
                    </div>
                  </div>
                  <div className="bg-white border border-blue-200 rounded-xl p-1.5 text-center">
                    <div className="h-20 bg-slate-100 rounded-lg overflow-hidden mb-1">
                      {e.afterPhoto ? (
                        <img
                          src={e.afterPhoto}
                          alt="TO-BE"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="h-full flex items-center justify-center text-[10px] text-slate-400">
                          조치대기
                        </div>
                      )}
                    </div>
                    <div className="text-[10px] font-black text-blue-700">
                      {e.action || "조치대기"}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-4 gap-1.5 mb-2.5">
            <button
              type="button"
              onClick={() => exportEnv("share")}
              className="bg-amber-300 font-black py-2 rounded-xl text-[11px]"
            >
              공유
            </button>
            <button
              type="button"
              onClick={() => exportEnv("download")}
              className="bg-emerald-600 text-white font-black py-2 rounded-xl text-[11px]"
            >
              html다운
            </button>
            <button
              type="button"
              onClick={() => exportEnv("pdf")}
              className="bg-red-600 text-white font-black py-2 rounded-xl text-[11px]"
            >
              PDF
            </button>
            <button
              type="button"
              onClick={() => exportEnv("print")}
              className="bg-sky-500 text-white font-black py-2 rounded-xl text-[11px]"
            >
              인쇄
            </button>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setPage(17)}
              className="flex-[0.42] bg-slate-300 font-black py-3.5 rounded-2xl text-lg"
            >
              ←메뉴
            </button>
            <button
              type="button"
              onClick={() => setPage(2)}
              className="flex-1 bg-[#2952ff] text-white font-black py-3.5 rounded-2xl text-xl shadow-lg"
            >
              홈화면 →
            </button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 21: 수도광열비 현황 (월) ---
    const selUtil = utilityRows[selectedUtilIdx] || utilityRows[0];
    const calcPct = (prev, curr) =>
      !prev ? "0.0" : (((curr - prev) / prev) * 100).toFixed(1);
    const exportUtility = (mode) => {
      const rows = utilityRows
        .map(
          (u) =>
            `<tr><td><b>${u.month}</b></td><td>${formatComma(
              u.elecPrev
            )}</td><td><b>${formatComma(u.elecCurr)}</b> (${calcPct(
              u.elecPrev,
              u.elecCurr
            )}%)</td><td>${formatComma(u.waterPrev)}</td><td><b>${formatComma(
              u.waterCurr
            )}</b> (${calcPct(
              u.waterPrev,
              u.waterCurr
            )}%)</td><td>${formatComma(u.gasPrev)}</td><td><b>${formatComma(
              u.gasCurr
            )}</b> (${calcPct(u.gasPrev, u.gasCurr)}%)</td></tr>`
        )
        .join("");
      exportHtmlReport(
        mode,
        `수도광열비_현황_${getTodayIso()}.html`,
        `(${branchName}) 수도광열비 현황`,
        `<h2>(${branchName}) 월별 수도광열비 현황 (전년 대비)</h2><table><thead><tr><th>월</th><th>전기(전년)</th><th>전기(당년)</th><th>수도(전년)</th><th>수도(당년)</th><th>가스(전년)</th><th>가스(당년)</th></tr></thead><tbody>${rows}</tbody></table>`
      );
    };

    const updateUtilField = (field, val) => {
      const num = Number(String(val).replace(/[^0-9]/g, "")) || 0;
      const next = utilityRows.map((row, i) =>
        i === selectedUtilIdx ? { ...row, [field]: num } : row
      );
      setUtilityRows(next);
    };

    return (
      <PageShell deviceMode={previewDevice}>
        <div className="bg-[#1f497d] text-white px-4 py-3 rounded-2xl flex items-center justify-between mb-3 shadow">
          <span className="text-xl font-black">수도광열비 현황(월)</span>
          <button
            type="button"
            onClick={() =>
              saveStoreDoc(
                "utility_data",
                utilityRows,
                "수도광열비 데이터 저장 완료!"
              )
            }
            className="bg-indigo-500 text-white font-black text-xs px-2.5 py-1.5 rounded-xl flex items-center gap-1"
          >
            <Save className="w-3.5 h-3.5" />
            저장
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5 mb-3">
          {utilityRows.map((u, idx) => (
            <button
              key={u.month}
              type="button"
              onClick={() => setSelectedUtilIdx(idx)}
              className={`px-3 py-1.5 rounded-xl text-xs font-black border ${
                selectedUtilIdx === idx
                  ? "bg-[#2952ff] text-white border-[#2952ff]"
                  : "bg-slate-100 text-slate-800 border-slate-200"
              }`}
            >
              {u.month}
            </button>
          ))}
        </div>
        {selUtil && (
          <div className="space-y-2.5 flex-1 text-xs">
            {[
              {
                title: "⚡ 전기 (kWh)",
                prevK: "elecPrev",
                currK: "elecCurr",
                color: "bg-amber-500",
              },
              {
                title: "💧 수도 (톤)",
                prevK: "waterPrev",
                currK: "waterCurr",
                color: "bg-sky-500",
              },
              {
                title: "🔥 가스 (㎥)",
                prevK: "gasPrev",
                currK: "gasCurr",
                color: "bg-rose-500",
              },
            ].map((item) => {
              const pct = Number(
                calcPct(selUtil[item.prevK], selUtil[item.currK])
              );
              const maxV = Math.max(
                selUtil[item.prevK],
                selUtil[item.currK],
                1
              );
              return (
                <div
                  key={item.title}
                  className="border-2 border-slate-200 rounded-2xl p-2.5 bg-slate-50 space-y-1.5"
                >
                  <div className="flex items-center justify-between font-black">
                    <span>{item.title}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] ${
                        pct <= 0
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      전년대비 {pct > 0 ? `+${pct}%` : `${pct}%`}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="text-[10px] text-slate-500 font-bold">
                        전년
                      </span>
                      <input
                        value={selUtil[item.prevK]}
                        onChange={(e) =>
                          updateUtilField(item.prevK, e.target.value)
                        }
                        className="w-full bg-white border rounded-lg px-2 py-1 font-black text-right"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] text-blue-700 font-bold">
                        당년
                      </span>
                      <input
                        value={selUtil[item.currK]}
                        onChange={(e) =>
                          updateUtilField(item.currK, e.target.value)
                        }
                        className="w-full bg-amber-50 border border-amber-300 rounded-lg px-2 py-1 font-black text-right"
                      />
                    </label>
                  </div>
                  <div className="space-y-1">
                    <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-slate-400 rounded-full"
                        style={{
                          width: `${(selUtil[item.prevK] / maxV) * 100}%`,
                        }}
                      />
                    </div>
                    <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${item.color} rounded-full`}
                        style={{
                          width: `${(selUtil[item.currK] / maxV) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
            <div className="flex gap-1.5">
              <input
                value={newMonthLabel}
                onChange={(e) => setNewMonthLabel(e.target.value)}
                placeholder="월 추가 (예: 4월)"
                className="flex-1 border-2 border-slate-200 rounded-xl px-2.5 py-1.5 font-bold"
              />
              <button
                type="button"
                onClick={() => {
                  const m = newMonthLabel.trim();
                  if (!m) return;
                  const next = [
                    ...utilityRows,
                    {
                      month: m,
                      elecPrev: 40000,
                      elecCurr: 39500,
                      waterPrev: 3000,
                      waterCurr: 2950,
                      gasPrev: 6000,
                      gasCurr: 5800,
                    },
                  ];
                  setUtilityRows(next);
                  setSelectedUtilIdx(next.length - 1);
                  setNewMonthLabel("");
                }}
                className="px-3 bg-slate-800 text-white font-black rounded-xl"
              >
                +월추가
              </button>
            </div>
          </div>
        )}
        <div className="grid grid-cols-4 gap-1.5 my-2.5">
          <button
            type="button"
            onClick={() => exportUtility("share")}
            className="bg-amber-300 font-black py-2 rounded-xl text-[11px]"
          >
            공유
          </button>
          <button
            type="button"
            onClick={() => exportUtility("download")}
            className="bg-emerald-600 text-white font-black py-2 rounded-xl text-[11px]"
          >
            html다운
          </button>
          <button
            type="button"
            onClick={() => exportUtility("pdf")}
            className="bg-red-600 text-white font-black py-2 rounded-xl text-[11px]"
          >
            PDF
          </button>
          <button
            type="button"
            onClick={() => exportUtility("print")}
            className="bg-sky-500 text-white font-black py-2 rounded-xl text-[11px]"
          >
            인쇄
          </button>
        </div>
        <button
          type="button"
          onClick={() => setPage(2)}
          className="w-full bg-[#2952ff] text-white font-black py-3.5 rounded-2xl text-xl shadow-lg"
        >
          홈화면 →
        </button>
        {renderFooterBar()}
      </PageShell>
    );
  };

  // ============================================================================
  // 9. 스튜디오 워크스페이스 뷰: 코드 / 내보내기 / 버전 히스토리
  // ============================================================================
  const activeEditorValue =
    codeFormat === "tsx"
      ? customTsxCode
      : codeFormat === "html"
      ? customHtmlCode
      : customJsonCode;
  const setActiveEditorValue = (val) => {
    setIsCodeDirty(true);
    if (codeFormat === "tsx") setCustomTsxCode(val);
    else if (codeFormat === "html") setCustomHtmlCode(val);
    else setCustomJsonCode(val);
  };

  const diffBaseObj =
    versionHistory.find((v) => v.id === diffBaseId) ||
    versionHistory[versionHistory.length - 1];
  const diffTargetObj =
    versionHistory.find((v) => v.id === diffTargetId) || versionHistory[0];
  const diffResult = useMemo(() => {
    const aText =
      diffCodeType === "tsx"
        ? diffBaseObj?.codeTsx || ""
        : diffBaseObj?.codeHtml || "";
    const bText =
      diffCodeType === "tsx"
        ? diffTargetObj?.codeTsx || ""
        : diffTargetObj?.codeHtml || "";
    return computeLineDiff(aText, bText);
  }, [diffBaseObj, diffTargetObj, diffCodeType]);

  const filteredVersions = useMemo(
    () =>
      versionHistory.filter((v) => {
        if (historyTagFilter !== "전체" && v.tag !== historyTagFilter)
          return false;
        if (historySearch.trim()) {
          const q = historySearch.toLowerCase();
          return (
            v.version.toLowerCase().includes(q) ||
            v.title.toLowerCase().includes(q) ||
            v.details.toLowerCase().includes(q)
          );
        }
        return true;
      }),
    [versionHistory, historyTagFilter, historySearch]
  );

  // ============================================================================
  // 10. 공통 모달 오버레이
  // ============================================================================
  const studioOverlays = (
    <>
      {toastMsg && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[10000] bg-slate-900/95 text-yellow-300 font-black px-4 py-2.5 rounded-2xl shadow-2xl border border-yellow-400 text-xs max-w-[92vw] text-center">
          {toastMsg}
        </div>
      )}

      {showStepInspector && (
        <div className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl p-4 shadow-2xl border-2 border-slate-800 space-y-3">
            <div className="flex items-center justify-between bg-slate-900 text-white px-4 py-2.5 rounded-xl">
              <span className="font-black text-sm flex items-center gap-1.5">
                <Wrench className="w-4 h-4 text-yellow-300" />
                단계별 바로가기 ({page}P)
              </span>
              <button type="button" onClick={() => setShowStepInspector(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5 max-h-72 overflow-y-auto">
              {STEP_PAGES.map((item) => (
                <button
                  key={item.p}
                  type="button"
                  onClick={() => {
                    setPage(item.p);
                    setStudioTab("preview");
                    setPreviewEngine("react");
                    setShowStepInspector(false);
                  }}
                  className={`p-2 rounded-xl text-left border text-[11px] font-black ${
                    page === item.p
                      ? "bg-[#2952ff] text-white border-[#2952ff]"
                      : "bg-slate-50 text-slate-800 border-slate-200"
                  }`}
                >
                  <div className="text-[10px] opacity-80">
                    {item.step} ({item.p}P)
                  </div>
                  <div className="truncate">{item.label}</div>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowStepInspector(false)}
              className="w-full bg-slate-800 text-white font-black py-2.5 rounded-xl text-xs"
            >
              닫기
            </button>
          </div>
        </div>
      )}

      {showFirebaseSetupModal && (
        <div className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border-2 border-[#1f497d] space-y-3">
            <div className="bg-[#1f497d] text-white font-black text-sm py-2.5 px-4 rounded-xl text-center">
              ☁️ 클라우드(Firebase) 연동 설정
            </div>
            <textarea
              rows={4}
              value={firebaseConfigInput}
              onChange={(e) => setFirebaseConfigInput(e.target.value)}
              placeholder='{"apiKey":"...","projectId":"..."}'
              className="w-full border-2 border-slate-300 rounded-2xl p-2.5 text-xs font-mono bg-slate-50"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowFirebaseSetupModal(false)}
                className="flex-1 bg-slate-200 font-black py-2.5 rounded-xl text-xs"
              >
                닫기
              </button>
              <button
                type="button"
                onClick={async () => {
                  const parsed = safeParseJson(firebaseConfigInput.trim());
                  if (!isValidFirebaseConfig(parsed))
                    return showToast("올바른 Firebase JSON을 입력해주세요.");
                  try {
                    await idbSetItem("custom_firebase_config", parsed);
                    const customApp = initializeApp(
                      parsed,
                      `bms_custom_${Date.now()}`
                    );
                    authRef.current = getAuth(customApp);
                    dbRef.current = getFirestore(customApp);
                    setSyncPaused(false);
                    setIsFirebaseReal(true);
                    setActiveProjectId(parsed.projectId);
                    setFbRuntimeKey((k) => k + 1);
                    setShowFirebaseSetupModal(false);
                    showToast(`✅ Firebase(${parsed.projectId}) 연결 완료!`);
                  } catch (e) {
                    showToast("Firebase 초기화 실패");
                  }
                }}
                className="flex-1 bg-[#2952ff] text-white font-black py-2.5 rounded-xl text-xs"
              >
                저장 및 연결
              </button>
            </div>
          </div>
        </div>
      )}

      {showVersionModal && (
        <div className="fixed inset-0 z-[9999] bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border-2 border-slate-700 space-y-3">
            <div className="flex items-center justify-between bg-slate-800 text-white px-4 py-2.5 rounded-xl">
              <span className="font-black text-sm">
                업데이트 내역 ({APP_VERSION})
              </span>
              <button type="button" onClick={() => setShowVersionModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {versionHistory.map((v) => (
                <div
                  key={v.id}
                  className={`border rounded-xl p-2.5 ${
                    v.id === activeVersionId
                      ? "bg-blue-50 border-blue-400"
                      : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <div className="flex justify-between text-xs font-black text-blue-700">
                    <span>{v.version}</span>
                    <span className="text-slate-500 text-[10px]">{v.date}</span>
                  </div>
                  <div className="text-xs font-black mt-0.5">{v.title}</div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    {v.details}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowVersionModal(false);
                  setFullscreenApp(false);
                  setStudioTab("history");
                }}
                className="flex-1 bg-indigo-600 text-white font-black py-2.5 rounded-xl text-xs"
              >
                버전관리 탭 열기
              </button>
              <button
                type="button"
                onClick={() => setShowVersionModal(false)}
                className="flex-1 bg-slate-800 text-white font-black py-2.5 rounded-xl text-xs"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}

      {showNewVersionModal && (
        <div className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-5 shadow-2xl border-2 border-indigo-600 space-y-3">
            <div className="flex items-center justify-between bg-indigo-600 text-white px-4 py-2.5 rounded-xl">
              <span className="font-black text-sm flex items-center gap-1.5">
                <GitBranch className="w-4 h-4" />새 버전 스냅샷 저장
              </span>
              <button
                type="button"
                onClick={() => setShowNewVersionModal(false)}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-black block mb-1">
                  버전 번호
                </label>
                <input
                  value={newVerForm.version}
                  onChange={(e) =>
                    setNewVerForm((p) => ({ ...p, version: e.target.value }))
                  }
                  className="w-full border-2 border-slate-300 rounded-xl px-3 py-2 text-sm font-black"
                />
              </div>
              <div>
                <label className="text-xs font-black block mb-1">
                  분류 태그
                </label>
                <select
                  value={newVerForm.tag}
                  onChange={(e) =>
                    setNewVerForm((p) => ({ ...p, tag: e.target.value }))
                  }
                  className="w-full border-2 border-slate-300 rounded-xl px-3 py-2 text-sm font-black bg-white"
                >
                  <option value="기능추가">기능추가</option>
                  <option value="코드수정">코드수정</option>
                  <option value="버그수정">버그수정</option>
                  <option value="안정화">안정화</option>
                  <option value="백업">백업</option>
                </select>
              </div>
            </div>
            <div>
              <label className="text-xs font-black block mb-1">
                변경 요약 제목
              </label>
              <input
                value={newVerForm.title}
                onChange={(e) =>
                  setNewVerForm((p) => ({ ...p, title: e.target.value }))
                }
                placeholder="예: 12월 야간보안 점검 및 광열비 반영"
                className="w-full border-2 border-slate-300 rounded-xl px-3 py-2 text-xs font-bold"
              />
            </div>
            <div>
              <label className="text-xs font-black block mb-1">상세 메모</label>
              <textarea
                rows={3}
                value={newVerForm.details}
                onChange={(e) =>
                  setNewVerForm((p) => ({ ...p, details: e.target.value }))
                }
                placeholder="변경 내역을 입력하세요."
                className="w-full border-2 border-slate-300 rounded-xl p-2.5 text-xs"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowNewVersionModal(false)}
                className="flex-1 bg-slate-200 font-black py-2.5 rounded-xl text-xs"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleSaveNewVersion}
                className="flex-[1.5] bg-indigo-600 text-white font-black py-2.5 rounded-xl text-xs shadow"
              >
                스냅샷 저장
              </button>
            </div>
          </div>
        </div>
      )}

      {rollbackTarget && (
        <div className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-5 shadow-2xl border-2 border-amber-500 space-y-3">
            <div className="flex items-center gap-2 bg-amber-500 text-white px-4 py-2.5 rounded-xl font-black text-sm">
              <RotateCcw className="w-4 h-4" />
              버전 복원 확인 ({rollbackTarget.version})
            </div>
            <p className="text-xs font-bold text-slate-700 leading-relaxed">
              <b>{rollbackTarget.version}</b> 시점으로 복원합니다. 복원 직전
              현재 상태는 <span className="text-indigo-700">[자동백업]</span>
              으로 안전 보관됩니다.
            </p>
            <label className="flex items-center gap-2 bg-slate-50 border p-2.5 rounded-xl text-xs font-black cursor-pointer">
              <input
                type="checkbox"
                checked={restoreWithData}
                onChange={(e) => setRestoreWithData(e.target.checked)}
                className="w-4 h-4 accent-indigo-600"
              />
              <span>
                당시 운영 데이터(주차·보안·작업·환경·광열비)도 함께 복원
              </span>
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRollbackTarget(null)}
                className="flex-1 bg-slate-200 font-black py-2.5 rounded-xl text-xs"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleExecuteRollback}
                className="flex-[1.4] bg-amber-600 text-white font-black py-2.5 rounded-xl text-xs"
              >
                복원 실행
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteVerTarget && (
        <div className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border-2 border-red-500 space-y-3">
            <div className="flex items-center gap-2 bg-red-600 text-white px-4 py-2.5 rounded-xl font-black text-sm">
              <AlertTriangle className="w-4 h-4" />
              버전 기록 삭제
            </div>
            <p className="text-xs font-bold text-slate-700">
              <b>{deleteVerTarget.version}</b> 스냅샷을 삭제하시겠습니까?
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDeleteVerTarget(null)}
                className="flex-1 bg-slate-200 font-black py-2.5 rounded-xl text-xs"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleDeleteVersion}
                className="flex-1 bg-red-600 text-white font-black py-2.5 rounded-xl text-xs"
              >
                삭제
              </button>
            </div>
          </div>
        </div>
      )}

      {showResetModal && (
        <div className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border-2 border-red-600 space-y-3">
            <div className="bg-red-600 text-white font-black text-sm py-2.5 rounded-xl text-center">
              🔄 정지 및 초기화
            </div>
            <button
              type="button"
              onClick={() => handleStopAndReset(false)}
              className="w-full bg-blue-600 text-white font-black py-2.5 rounded-xl text-xs"
            >
              1. 자동연동만 정지 (자료 유지)
            </button>
            <button
              type="button"
              onClick={() => handleStopAndReset(true)}
              className="w-full bg-red-600 text-white font-black py-2.5 rounded-xl text-xs"
            >
              2. 전체 캐시 비우고 초기화
            </button>
            <button
              type="button"
              onClick={() => setShowResetModal(false)}
              className="w-full bg-slate-200 font-black py-2.5 rounded-xl text-xs"
            >
              취소
            </button>
          </div>
        </div>
      )}

      {showWorkNoticeModal && (
        <div className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border-2 border-[#1f497d] space-y-3">
            <div className="bg-[#1f497d] text-white font-black text-sm py-2.5 rounded-xl text-center">
              📢 작업신청서 작성 공지사항
            </div>
            <div className="text-xs font-bold text-slate-700 space-y-1.5 bg-slate-50 p-3 rounded-xl border">
              <p>
                1. 야간 작업신청서는 당일{" "}
                <b className="text-red-600">18:00 이전</b> 제출 완료해야 합니다.
              </p>
              <p>2. 용접·유성 도장 시 소화기 2대 이상 필수 비치 바랍니다.</p>
              <p>3. 작업 완료 후 청소·소등·원상복구 확인 후 퇴실합니다.</p>
            </div>
            <button
              type="button"
              onClick={() => setShowWorkNoticeModal(false)}
              className="w-full bg-[#1f497d] text-white font-black py-2.5 rounded-xl text-xs"
            >
              확인
            </button>
          </div>
        </div>
      )}
    </>
  );

  // ============================================================================
  // 11. 전체 레이아웃 렌더링 (전체화면 앱 모드 vs 스튜디오 워크스페이스 모드)
  // ============================================================================
  if (fullscreenApp) {
    return (
      <div className="min-h-screen bg-slate-900 relative flex flex-col items-center justify-center">
        {studioOverlays}
        <button
          type="button"
          onClick={() => setFullscreenApp(false)}
          className="fixed top-3 right-3 z-[9995] bg-slate-800/95 hover:bg-slate-700 text-yellow-300 border border-slate-600 px-3 py-1.5 rounded-full text-xs font-black flex items-center gap-1.5 shadow-xl"
        >
          <Minimize2 className="w-3.5 h-3.5" />
          스튜디오 열기
        </button>
        {renderFacilitiesAppPage()}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {studioOverlays}

      {/* 상단 스튜디오 네비게이션 바 */}
      <header className="sticky top-0 z-50 bg-slate-900/95 backdrop-blur border-b border-slate-800 px-3 sm:px-5 py-2.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center font-black text-white shadow">
              FM
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-black text-sm sm:text-base text-white tracking-tight">
                  시설관리 앱 스튜디오
                </h1>
                <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 border border-indigo-400/40 text-indigo-300 text-[11px] font-black">
                  {APP_VERSION}
                </span>
                {isCodeDirty && (
                  <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-300 text-[10px] font-black">
                    수정됨
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-400 font-semibold hidden sm:block">
                {branchName} · 담당자 {userName} · 스냅샷{" "}
                {versionHistory.length}개 보관중
              </div>
            </div>
          </div>

          {/* 핵심 4개 탭: 미리보기 / 코드 / 내보내기 / 버전 히스토리 */}
          <nav className="flex items-center bg-slate-950 p-1 rounded-2xl border border-slate-800 gap-1">
            {[
              { id: "preview", label: "미리보기", icon: Eye },
              { id: "code", label: "코드", icon: Code },
              { id: "export", label: "내보내기", icon: Download },
              {
                id: "history",
                label: `버전(${versionHistory.length})`,
                icon: GitBranch,
              },
            ].map((t) => {
              const Icon = t.icon;
              const active = studioTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setStudioTab(t.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition ${
                    active
                      ? "bg-blue-600 text-white shadow"
                      : "text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </nav>

          {/* 우측 퀵 액션 */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={openCreateVersionModal}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1 shadow"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">버전 저장</span>
            </button>
            <button
              type="button"
              onClick={() => setFullscreenApp(true)}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
              title="앱 전체화면 보기"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* 메인 워크스페이스 영역 */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-5">
        {/* ================= TAB 1: 실시간 미리보기 ================= */}
        {studioTab === "preview" && (
          <div className="space-y-3">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-black text-slate-400 px-1">
                  실행 모드:
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewEngine("react")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-black ${
                    previewEngine === "react"
                      ? "bg-blue-600 text-white"
                      : "bg-slate-800 text-slate-300"
                  }`}
                >
                  실시간 React 앱 (1P~21P)
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewEngine("html")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-black ${
                    previewEngine === "html"
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-800 text-slate-300"
                  }`}
                >
                  내보내기 HTML 미리보기
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                {previewEngine === "react" && (
                  <select
                    value={page}
                    onChange={(e) => setPage(Number(e.target.value))}
                    className="bg-slate-800 border border-slate-700 text-slate-100 rounded-lg px-2.5 py-1 text-xs font-bold"
                  >
                    {STEP_PAGES.map((sp) => (
                      <option key={sp.p} value={sp.p}>
                        {sp.p}P · {sp.label}
                      </option>
                    ))}
                  </select>
                )}

                <div className="flex items-center bg-slate-950 p-0.5 rounded-lg border border-slate-800">
                  {[
                    { k: "mobile", icon: Smartphone, title: "모바일" },
                    { k: "tablet", icon: Tablet, title: "태블릿" },
                    { k: "desktop", icon: Monitor, title: "데스크탑" },
                  ].map((d) => {
                    const DIcon = d.icon;
                    return (
                      <button
                        key={d.k}
                        type="button"
                        onClick={() => setPreviewDevice(d.k)}
                        title={d.title}
                        className={`p-1.5 rounded-md ${
                          previewDevice === d.k
                            ? "bg-blue-600 text-white"
                            : "text-slate-400 hover:text-white"
                        }`}
                      >
                        <DIcon className="w-3.5 h-3.5" />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {previewEngine === "react" ? (
              <div className="bg-slate-900/60 border border-slate-800 rounded-3xl min-h-[680px] flex items-start justify-center py-2">
                {renderFacilitiesAppPage()}
              </div>
            ) : (
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-3 flex justify-center">
                <iframe
                  title="HTML Preview"
                  srcDoc={customHtmlCode || generatedHtmlCode}
                  className={`bg-white rounded-2xl border-4 border-slate-700 h-[680px] transition-all ${
                    previewDevice === "mobile"
                      ? "w-[390px]"
                      : previewDevice === "tablet"
                      ? "w-[680px]"
                      : "w-full"
                  }`}
                />
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 2: 코드 뷰어 및 편집기 ================= */}
        {studioTab === "code" && (
          <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden flex flex-col">
            <div className="p-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-900/80">
              <div className="flex items-center gap-1.5">
                {[
                  { id: "tsx", label: "React TSX (.tsx)", icon: FileCode },
                  { id: "html", label: "단독 HTML (.html)", icon: Code },
                  { id: "json", label: "앱 데이터 (.json)", icon: FileText },
                ].map((fmt) => {
                  const FIcon = fmt.icon;
                  return (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => setCodeFormat(fmt.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 ${
                        codeFormat === fmt.id
                          ? "bg-blue-600 text-white"
                          : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                      }`}
                    >
                      <FIcon className="w-3.5 h-3.5" />
                      {fmt.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={codeSearch}
                    onChange={(e) => setCodeSearch(e.target.value)}
                    placeholder="코드 키워드 검색..."
                    className="bg-slate-950 border border-slate-700 rounded-lg pl-8 pr-2.5 py-1 text-xs text-slate-200 w-40 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setCodeFontSize((s) => Math.max(10, s - 1))}
                  className="px-2 py-1 bg-slate-800 rounded-lg text-xs font-black"
                >
                  A-
                </button>
                <button
                  type="button"
                  onClick={() => setCodeFontSize((s) => Math.min(18, s + 1))}
                  className="px-2 py-1 bg-slate-800 rounded-lg text-xs font-black"
                >
                  A+
                </button>
                <button
                  type="button"
                  onClick={() => {
                    copyTextSafely(activeEditorValue);
                    showToast("✅ 현재 코드가 클립보드에 복사되었습니다!");
                  }}
                  className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg text-xs font-black flex items-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5" />
                  복사
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsCodeDirty(false);
                    setCustomTsxCode(generatedTsxCode);
                    setCustomHtmlCode(generatedHtmlCode);
                    setCustomJsonCode(generatedJsonCode);
                    showToast(
                      "🔄 최신 앱 상태 기준으로 코드를 새로고침했습니다."
                    );
                  }}
                  className="px-3 py-1.5 bg-slate-800 border border-slate-700 hover:bg-slate-700 rounded-lg text-xs font-black flex items-center gap-1"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  동기화
                </button>
                {codeFormat === "json" && (
                  <button
                    type="button"
                    onClick={handleApplyEditedJson}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-black"
                  >
                    앱에 즉시 반영
                  </button>
                )}
                {codeFormat === "html" && (
                  <button
                    type="button"
                    onClick={() => {
                      setStudioTab("preview");
                      setPreviewEngine("html");
                    }}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-black"
                  >
                    HTML 미리보기 →
                  </button>
                )}
                <button
                  type="button"
                  onClick={openCreateVersionModal}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-black flex items-center gap-1"
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  버전 스냅샷
                </button>
              </div>
            </div>

            {codeSearch.trim() && (
              <div className="px-4 py-1.5 bg-blue-950/60 border-b border-slate-800 text-[11px] font-bold text-blue-300">
                검색어 "{codeSearch}" 일치 줄 수:{" "}
                {
                  activeEditorValue
                    .split("\n")
                    .filter((line) =>
                      line.toLowerCase().includes(codeSearch.toLowerCase())
                    ).length
                }
                줄
              </div>
            )}

            <div className="relative flex-1 bg-[#0b1120]">
              <textarea
                value={activeEditorValue}
                onChange={(e) => setActiveEditorValue(e.target.value)}
                spellCheck={false}
                style={{ fontSize: `${codeFontSize}px` }}
                className="w-full h-[580px] bg-[#0b1120] text-emerald-300 font-mono p-4 leading-relaxed focus:outline-none resize-none"
              />
            </div>

            <div className="px-4 py-2 bg-slate-900 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400 font-bold">
              <span>
                총 {activeEditorValue.split("\n").length}줄 ·{" "}
                {activeEditorValue.length.toLocaleString()}자
              </span>
              <span>
                형식: {codeFormat.toUpperCase()}{" "}
                {isCodeDirty ? "(사용자 편집됨)" : "(앱 상태 자동동기화)"}
              </span>
            </div>
          </div>
        )}

        {/* ================= TAB 3: 내보내기 & 백업/복원 ================= */}
        {studioTab === "export" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* 1. React TSX 내보내기 */}
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 flex flex-col justify-between space-y-4">
                <div>
                  <div className="w-10 h-10 rounded-2xl bg-blue-500/20 text-blue-400 flex items-center justify-center mb-3">
                    <FileCode className="w-5 h-5" />
                  </div>
                  <h2 className="text-base font-black text-white">
                    React 소스코드 (.tsx)
                  </h2>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    현재 버전({APP_VERSION}) 및 지점 설정이 반영된 React
                    TypeScript 소스 파일을 다운로드하거나 복사합니다.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      downloadTextFile(
                        `facilities_app_${APP_VERSION}.tsx`,
                        customTsxCode || generatedTsxCode,
                        "text/plain;charset=utf-8"
                      );
                      showToast("✅ .tsx 소스 파일 다운로드 완료!");
                    }}
                    className="flex-1 bg-blue-600 hover:bg-blue-500 text-white font-black py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    .tsx 다운로드
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      copyTextSafely(customTsxCode || generatedTsxCode);
                      showToast("✅ TSX 코드 복사 완료!");
                    }}
                    className="px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 font-black py-2.5 rounded-xl text-xs"
                  >
                    복사
                  </button>
                </div>
              </div>

              {/* 2. 단독 실행 HTML 웹앱 내보내기 */}
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 flex flex-col justify-between space-y-4">
                <div>
                  <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center mb-3">
                    <Code className="w-5 h-5" />
                  </div>
                  <h2 className="text-base font-black text-white">
                    단독 실행 웹앱 (.html)
                  </h2>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    별도 서버 없이 핸드폰·PC 브라우저에서 바로 열 수 있는 올인원
                    시설관리 HTML 리포트 웹앱을 생성합니다.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      downloadTextFile(
                        `시설관리_통합앱_${branchName}_${APP_VERSION}.html`,
                        customHtmlCode || generatedHtmlCode,
                        "text/html;charset=utf-8"
                      );
                      showToast("✅ 단독 실행 HTML 웹앱 다운로드 완료!");
                    }}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-black py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    .html 다운로드
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const win = window.open("", "_blank");
                      if (win) {
                        win.document.open();
                        win.document.write(customHtmlCode || generatedHtmlCode);
                        win.document.close();
                      }
                    }}
                    className="px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 font-black py-2.5 rounded-xl text-xs"
                  >
                    새창열기
                  </button>
                </div>
              </div>

              {/* 3. 전체 백업 & 복원 (.json) */}
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 flex flex-col justify-between space-y-4">
                <div>
                  <div className="w-10 h-10 rounded-2xl bg-purple-500/20 text-purple-400 flex items-center justify-center mb-3">
                    <Save className="w-5 h-5" />
                  </div>
                  <h2 className="text-base font-black text-white">
                    전체 데이터 + 버전 백업 (.json)
                  </h2>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    주차·보안·작업신청·환경개선·광열비 데이터와 버전 히스토리(
                    {versionHistory.length}개) 전체를 백업하거나 복원합니다.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const bundle = JSON.stringify(
                        {
                          meta: {
                            version: APP_VERSION,
                            branchName,
                            userName,
                            exportedAt: getNowDateTimeStr(),
                          },
                          parkingCars,
                          violations,
                          nightRecords,
                          workReqList,
                          envRecords,
                          utilityRows,
                          versionHistory,
                        },
                        null,
                        2
                      );
                      downloadTextFile(
                        `시설관리_전체백업_${branchName}_${getTodayIso()}.json`,
                        bundle,
                        "application/json;charset=utf-8"
                      );
                      showToast("✅ 전체 백업 JSON 파일이 저장되었습니다!");
                    }}
                    className="flex-1 bg-purple-600 hover:bg-purple-500 text-white font-black py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    백업 저장
                  </button>
                  <label className="flex-1 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-black py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    백업 복원
                    <input
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={(e) =>
                        handleImportBackupFile(e.target.files?.[0])
                      }
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* 모듈별 문서 즉시 출력 패널 */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5">
              <h3 className="text-sm font-black text-white mb-3 flex items-center gap-2">
                <Printer className="w-4 h-4 text-amber-400" />
                항목별 보고서 즉시 내보내기 / 인쇄
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                {[
                  {
                    title: "주차적발 현황",
                    count: `${violations.length}건`,
                    fn: (m) =>
                      exportHtmlReport(
                        m,
                        `주차적발_${getTodayIso()}.html`,
                        `(${branchName}) 주차적발 현황`,
                        `<h2>(${branchName}) 주차적발 현황</h2><table><thead><tr><th>NO</th><th>층</th><th>차량번호</th><th>브랜드</th><th>일시</th></tr></thead><tbody>${violations
                          .map(
                            (v, i) =>
                              `<tr><td>${i + 1}</td><td>${v.floor}</td><td>${
                                v.plate
                              }</td><td>${v.brand}</td><td>${v.date} ${
                                v.time
                              }</td></tr>`
                          )
                          .join("")}</tbody></table>`
                      ),
                  },
                  {
                    title: "야간보안 결과표",
                    count: `${nightRecords.length}건`,
                    fn: (m) =>
                      exportHtmlReport(
                        m,
                        `야간보안_${getTodayIso()}.html`,
                        `(${branchName}) 야간보안 결과표`,
                        `<h2>(${branchName}) 야간보안 점검 결과표</h2><table><thead><tr><th>NO</th><th>층</th><th>브랜드</th><th>발견</th><th>조치</th><th>시간</th></tr></thead><tbody>${nightRecords
                          .map(
                            (r, i) =>
                              `<tr><td>${i + 1}</td><td>${r.floor}</td><td>${
                                r.brandName
                              }</td><td>${r.issue}</td><td>${
                                r.resolution
                              }</td><td>${r.date} ${r.time}</td></tr>`
                          )
                          .join("")}</tbody></table>`
                      ),
                  },
                  {
                    title: "작업신청서 목록",
                    count: `${workReqList.length}건`,
                    fn: (m) =>
                      exportHtmlReport(
                        m,
                        `작업신청서_${getTodayIso()}.html`,
                        `(${branchName}) 작업신청서 목록`,
                        `<h2>(${branchName}) 작업신청서 접수 현황</h2><table><thead><tr><th>NO</th><th>일자</th><th>층</th><th>브랜드</th><th>내용</th><th>업체</th></tr></thead><tbody>${workReqList
                          .map(
                            (w, i) =>
                              `<tr><td>${i + 1}</td><td>${w.date}</td><td>${
                                w.workFloor
                              }</td><td>${w.brandName}</td><td>${
                                w.workContent
                              }</td><td>${w.companyName}</td></tr>`
                          )
                          .join("")}</tbody></table>`
                      ),
                  },
                  {
                    title: "환경개선 보고서",
                    count: `${envRecords.length}건`,
                    fn: (m) =>
                      exportHtmlReport(
                        m,
                        `환경개선_${getTodayIso()}.html`,
                        `(${branchName}) 환경개선 결과보고`,
                        `<h2>(${branchName}) 환경개선 결과보고</h2><table><thead><tr><th>NO</th><th>층/위치</th><th>AS-IS</th><th>TO-BE</th><th>상태</th></tr></thead><tbody>${envRecords
                          .map(
                            (e, i) =>
                              `<tr><td>${i + 1}</td><td>${e.floor} ${
                                e.location
                              }</td><td>${e.problem}</td><td>${
                                e.action || "-"
                              }</td><td>${e.status}</td></tr>`
                          )
                          .join("")}</tbody></table>`
                      ),
                  },
                  {
                    title: "수도광열비 현황",
                    count: `${utilityRows.length}개월`,
                    fn: (m) =>
                      exportHtmlReport(
                        m,
                        `수도광열비_${getTodayIso()}.html`,
                        `(${branchName}) 수도광열비 현황`,
                        `<h2>(${branchName}) 월별 수도광열비 현황</h2><table><thead><tr><th>월</th><th>전기(당년)</th><th>수도(당년)</th><th>가스(당년)</th></tr></thead><tbody>${utilityRows
                          .map(
                            (u) =>
                              `<tr><td>${u.month}</td><td>${formatComma(
                                u.elecCurr
                              )}</td><td>${formatComma(
                                u.waterCurr
                              )}</td><td>${formatComma(u.gasCurr)}</td></tr>`
                          )
                          .join("")}</tbody></table>`
                      ),
                  },
                ].map((card) => (
                  <div
                    key={card.title}
                    className="bg-slate-950 border border-slate-800 rounded-2xl p-3 space-y-2"
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-black text-white">
                        {card.title}
                      </span>
                      <span className="text-[10px] font-black text-blue-400">
                        {card.count}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => card.fn("download")}
                        className="bg-emerald-600/90 hover:bg-emerald-500 text-white py-1.5 rounded-lg text-[11px] font-black flex items-center justify-center gap-1"
                      >
                        <Download className="w-3 h-3" />
                        HTML
                      </button>
                      <button
                        type="button"
                        onClick={() => card.fn("print")}
                        className="bg-sky-600/90 hover:bg-sky-500 text-white py-1.5 rounded-lg text-[11px] font-black flex items-center justify-center gap-1"
                      >
                        <Printer className="w-3 h-3" />
                        인쇄
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 4: 버전 히스토리 관리 ================= */}
        {studioTab === "history" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* 좌측: 버전 타임라인 목록 */}
            <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-3xl p-4 flex flex-col space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-black text-white flex items-center gap-1.5">
                  <History className="w-4 h-4 text-yellow-400" />
                  버전 히스토리 ({versionHistory.length})
                </h2>
                <button
                  type="button"
                  onClick={openCreateVersionModal}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />새 버전 저장
                </button>
              </div>

              <div className="flex gap-1.5">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                    placeholder="버전·변경내용 검색..."
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-8 pr-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <select
                  value={historyTagFilter}
                  onChange={(e) => setHistoryTagFilter(e.target.value)}
                  className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-200"
                >
                  {[
                    "전체",
                    "기능추가",
                    "코드수정",
                    "버그수정",
                    "안정화",
                    "백업",
                    "자동백업",
                  ].map((tg) => (
                    <option key={tg} value={tg}>
                      {tg}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                {filteredVersions.map((v) => {
                  const isActive = v.id === activeVersionId;
                  return (
                    <div
                      key={v.id}
                      className={`rounded-2xl p-3.5 border transition ${
                        isActive
                          ? "bg-blue-950/50 border-blue-500 shadow-lg"
                          : "bg-slate-950 border-slate-800 hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="font-black text-sm text-white">
                            {v.version}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                            {v.tag}
                          </span>
                          {isActive && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300">
                              현재 적용중
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-400 font-semibold">
                          {v.date}
                        </span>
                      </div>
                      <div className="text-xs font-black text-slate-100 mt-1.5">
                        {v.title}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                        {v.details}
                      </div>
                      <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-[10px] text-slate-500 font-bold">
                          작성자: {v.author}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setDiffTargetId(v.id)}
                            className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-black text-slate-200"
                          >
                            비교대상 선택
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              downloadTextFile(
                                `facilities_${v.version}.tsx`,
                                v.codeTsx || ""
                              );
                              showToast(
                                `✅ ${v.version} 소스코드 내보내기 완료!`
                              );
                            }}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                            title="이 버전 코드 다운로드"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          {!isActive && (
                            <button
                              type="button"
                              onClick={() => setRollbackTarget(v)}
                              className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-[10px] font-black flex items-center gap-1"
                            >
                              <RotateCcw className="w-3 h-3" />
                              복원
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setDeleteVerTarget(v)}
                            className="p-1.5 rounded-lg bg-red-950/60 hover:bg-red-900/60 text-red-400"
                            title="버전 삭제"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 우측: 버전 간 코드 변경점 비교(Diff) 뷰어 */}
            <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-3xl p-4 flex flex-col space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black text-white flex items-center gap-1.5">
                  <ArrowLeftRight className="w-4 h-4 text-emerald-400" />
                  버전 코드 변경 비교 (Diff)
                </h3>
                <div className="flex items-center gap-1.5 text-xs font-black">
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300">
                    +{diffResult.added} 추가
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-red-500/20 text-red-300">
                    -{diffResult.removed} 삭제
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-400 font-bold mb-1">
                    기준 버전 (이전)
                  </label>
                  <select
                    value={diffBaseId}
                    onChange={(e) => setDiffBaseId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-black text-white"
                  >
                    {versionHistory.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.version} ({v.date.slice(0, 10)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 font-bold mb-1">
                    비교 버전 (대상)
                  </label>
                  <select
                    value={diffTargetId}
                    onChange={(e) => setDiffTargetId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-black text-white"
                  >
                    {versionHistory.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.version} ({v.date.slice(0, 10)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 font-bold mb-1">
                    비교 대상 파일
                  </label>
                  <div className="grid grid-cols-2 gap-1 bg-slate-950 p-0.5 rounded-xl border border-slate-700">
                    <button
                      type="button"
                      onClick={() => setDiffCodeType("tsx")}
                      className={`py-1 rounded-lg text-xs font-black ${
                        diffCodeType === "tsx"
                          ? "bg-blue-600 text-white"
                          : "text-slate-400"
                      }`}
                    >
                      TSX
                    </button>
                    <button
                      type="button"
                      onClick={() => setDiffCodeType("html")}
                      className={`py-1 rounded-lg text-xs font-black ${
                        diffCodeType === "html"
                          ? "bg-blue-600 text-white"
                          : "text-slate-400"
                      }`}
                    >
                      HTML
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex-1 bg-[#0b1120] border border-slate-800 rounded-2xl overflow-auto max-h-[520px] font-mono text-[11px]">
                {diffResult.rows.map((row, idx) => (
                  <div
                    key={idx}
                    className={`flex px-2.5 py-0.5 whitespace-pre ${
                      row.type === "add"
                        ? "bg-emerald-950/70 text-emerald-300"
                        : row.type === "del"
                        ? "bg-red-950/70 text-red-300"
                        : "text-slate-400"
                    }`}
                  >
                    <span className="w-8 shrink-0 text-right pr-2 opacity-50 select-none">
                      {row.lineA}
                    </span>
                    <span className="w-8 shrink-0 text-right pr-2 opacity-50 select-none">
                      {row.lineB}
                    </span>
                    <span className="w-4 shrink-0 font-black select-none">
                      {row.type === "add"
                        ? "+"
                        : row.type === "del"
                        ? "-"
                        : " "}
                    </span>
                    <span className="flex-1">{row.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
