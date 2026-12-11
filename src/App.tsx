// @ts-nocheck
// Facilities Management Studio & App (v11.4.0)
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { initializeApp, getApps, getApp } from 'firebase/app';
import 'firebase/auth';
import 'firebase/firestore';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  doc,
  setDoc,
  getDocs,
  onSnapshot,
  collection
} from 'firebase/firestore';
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
  Share2
} from 'lucide-react';

// ============================================================================
// 1. Firebase 초기화 및 안전한 환경 설정
// ============================================================================
const CUSTOM_FIREBASE_CONFIG = {
  apiKey: "AIzaSyCjbAJhw4993qGYTxI-Y77EAK9ddU2DKTM",
  authDomain: "bms-check-list.firebaseapp.com",
  databaseURL: "https://bms-check-list-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "bms-check-list",
  storageBucket: "bms-check-list.firebasestorage.app",
  messagingSenderId: "321867643048",
  appId: "1:321867643048:web:0095eb2af2d2c9d8ffaa9d",
  measurementId: "G-7MFRBZ4NKB"
};

const isValidFirebaseConfig = (cfg) =>
  Boolean(
    cfg &&
      typeof cfg === 'object' &&
      cfg.apiKey &&
      cfg.apiKey !== 'demo-key' &&
      cfg.projectId &&
      cfg.projectId !== 'demo-project'
  );

const safeParseJson = (raw) => {
  try {
    if (!raw) return null;
    if (typeof raw === 'string') return JSON.parse(raw);
    return raw;
  } catch (e) {
    return null;
  }
};

const encodeUtf8Base64 = (str) => {
  try {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    bytes.forEach((b) => {
      binary += String.fromCharCode(b);
    });
    return window.btoa(binary);
  } catch (e) {
    return '';
  }
};

const decodeUtf8Base64 = (b64) => {
  try {
    const binary = window.atob(b64);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch (e) {
    return '';
  }
};

const parseUrlFirebaseConfig = () => {
  try {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const encoded = params.get('fb');
    if (!encoded) return null;
    const parsed = safeParseJson(decodeUtf8Base64(encoded));
    return isValidFirebaseConfig(parsed) ? parsed : null;
  } catch (e) {
    return null;
  }
};

const globalScope = typeof window !== 'undefined' ? window : {};
const rawEnvAppId = 'bms-incheon-app';
const urlFirebaseConfig = parseUrlFirebaseConfig();

const initialFirebaseConfig = isValidFirebaseConfig(CUSTOM_FIREBASE_CONFIG)
  ? CUSTOM_FIREBASE_CONFIG
  : isValidFirebaseConfig(urlFirebaseConfig)
  ? urlFirebaseConfig
  : null;

const formatFirebaseError = (err, context = '') => {
  const code = String(err?.code || '');
  const msg = String(err?.message || err || '');
  let hint = '';
  if (code.includes('permission-denied')) {
    hint = ' → Firebase 콘솔 > Firestore 규칙(Rules)에서 읽기/쓰기 허용 후 [게시]를 눌러주세요.';
  } else if (code.includes('unauthorized-domain')) {
    hint = ' → Authentication > 승인된 도메인에 bms-manage.vercel.app을 추가하세요.';
  } else if (code.includes('operation-not-allowed')) {
    hint = ' → Authentication > 익명(Anonymous) 로그인을 사용 설정하세요.';
  }
  return `${context ? `[${context}] ` : ''}${code ? `[${code}] ` : ''}${msg}${hint}`;
};

let fbApp = null;
let fbAuth = null;
let fbDb = null;
let fbInitError = '';
let activeFirebaseConfig = initialFirebaseConfig;

// Firebase SDK 번들 충돌 시에도 100% 작동하는 Firestore REST API 헬퍼
let cachedRestToken = '';
let cachedRestTokenExp = 0;
let restAuthDisabled = false;

const toFsValue = (val) => {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { integerValue: '0' };
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  return { stringValue: String(val) };
};

const toFsFields = (obj) => {
  const fields = {};
  Object.entries(obj || {}).forEach(([k, v]) => {
    fields[k] = toFsValue(v);
  });
  return fields;
};

const fromFsValue = (v) => {
  if (!v || typeof v !== 'object') return '';
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('nullValue' in v) return null;
  return '';
};

const fromFsFields = (fields) => {
  const out = {};
  Object.entries(fields || {}).forEach(([k, v]) => {
    out[k] = fromFsValue(v);
  });
  return out;
};

const getRestHeaders = async (cfg) => {
  const headers = { 'Content-Type': 'application/json' };
  const now = Date.now();
  if ((!cachedRestToken || now >= cachedRestTokenExp) && !restAuthDisabled && cfg?.apiKey) {
    try {
      const res = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${encodeURIComponent(cfg.apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ returnSecureToken: true })
        }
      );
      if (res.ok) {
        const json = await res.json();
        if (json?.idToken) {
          cachedRestToken = json.idToken;
          cachedRestTokenExp = now + 50 * 60 * 1000;
        }
      } else {
        restAuthDisabled = true;
      }
    } catch (e) {}
  }
  if (cachedRestToken) {
    headers.Authorization = `Bearer ${cachedRestToken}`;
  }
  return headers;
};

const restListCollection = async (cfg, colPath) => {
  const headers = await getRestHeaders(cfg);
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/(default)/documents/${colPath}?pageSize=300&key=${encodeURIComponent(cfg.apiKey)}`;
  const res = await fetch(url, { method: 'GET', headers });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw {
      code: String(json?.error?.status || res.status).toLowerCase().replace(/_/g, '-'),
      message: json?.error?.message || `HTTP ${res.status}`
    };
  }
  const docs = Array.isArray(json?.documents) ? json.documents : [];
  return docs.map((d) => {
    const id = String(d?.name || '').split('/').pop() || '';
    return { _docId: id, ...fromFsFields(d?.fields) };
  });
};

const restSetDocument = async (cfg, colPath, docId, dataObj, mergeFields = null) => {
  const headers = await getRestHeaders(cfg);
  let query = `key=${encodeURIComponent(cfg.apiKey)}`;
  if (Array.isArray(mergeFields) && mergeFields.length) {
    query += '&' + mergeFields.map((f) => `updateMask.fieldPaths=${encodeURIComponent(f)}`).join('&');
  }
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/(default)/documents/${colPath}/${encodeURIComponent(docId)}?${query}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ fields: toFsFields(dataObj) })
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw {
      code: String(json?.error?.status || res.status).toLowerCase().replace(/_/g, '-'),
      message: json?.error?.message || `HTTP ${res.status}`
    };
  }
  return true;
};

const initFirebaseServices = (cfg) => {
  if (!isValidFirebaseConfig(cfg)) {
    fbInitError = '유효한 Firebase 설정값이 없습니다.';
    return { app: null, auth: null, db: null };
  }
  activeFirebaseConfig = cfg;
  try {
    const app = getApps().length > 0 ? getApp() : initializeApp(cfg);
    let db = null;
    try {
      db = initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
    } catch (fsErr) {
      try {
        db = getFirestore(app);
      } catch (e2) {
        db = null;
      }
    }
    let auth = null;
    try {
      auth = getAuth(app);
    } catch (authErr) {
      auth = null;
    }
    fbApp = app;
    fbAuth = auth;
    fbDb = db;
    fbInitError = '';
    return { app, auth, db };
  } catch (e) {
    fbApp = null;
    fbAuth = null;
    fbDb = null;
    fbInitError = '';
    return { app: null, auth: null, db: null };
  }
};

if (isValidFirebaseConfig(initialFirebaseConfig)) {
  initFirebaseServices(initialFirebaseConfig);
}

const APP_ID = rawEnvAppId;
const WORKREQ_DIRECT_URL = 'https://bms-manage.vercel.app/?form=workreq#workreq';

// 동적 파비콘(브라우저 탭 아이콘 우측 상단 빨간 원·흰색 숫자) 생성 및 적용
const updateDynamicFavicon = (count) => {
  try {
    if (typeof document === 'undefined') return;
    const safeCount = Math.max(0, Math.floor(Number(count) || 0));
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const applyIconHref = () => {
      const dataUrl = canvas.toDataURL('image/png');
      let link = document.querySelector("link[rel='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.type = 'image/png';
      link.href = dataUrl;
    };

    const drawBadgeOverlay = () => {
      if (safeCount <= 0) return;
      const label = safeCount > 99 ? '99+' : String(safeCount);
      const r = label.length >= 3 ? 34 : 30;
      const cx = size - r - 2;
      const cy = r + 2;

      ctx.beginPath();
      ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#ef4444';
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${label.length >= 3 ? 28 : 34}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, cy + 2);
    };

    const drawFallbackBase = () => {
      ctx.fillStyle = '#1f497d';
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(6, 6, size - 12, size - 12, 26) : ctx.fillRect(6, 6, size - 12, size - 12);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 50px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('FM', size / 2, size / 2 + 4);
      drawBadgeOverlay();
      applyIconHref();
    };

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(img, 4, 4, size - 8, size - 8);
      drawBadgeOverlay();
      applyIconHref();
    };
    img.onerror = drawFallbackBase;
    img.src = '/icon-512.png';
  } catch (e) {}
};

// 모바일 홈화면 앱 아이콘 배지(setAppBadge) + 타이틀 + 동적 파비콘 동시 갱신
const updateHomeAppBadge = async (count) => {
  try {
    const safeCount = Math.max(0, Math.floor(Number(count) || 0));
    if (typeof document !== 'undefined') {
      document.title = safeCount > 0 ? `(${safeCount}) 이랜드 시설관리` : '이랜드 시설관리';
    }
    updateDynamicFavicon(safeCount);
    if (typeof navigator !== 'undefined') {
      if (safeCount > 0 && typeof navigator.setAppBadge === 'function') {
        await navigator.setAppBadge(safeCount);
      } else if (safeCount === 0 && typeof navigator.clearAppBadge === 'function') {
        await navigator.clearAppBadge();
      }
    }
  } catch (e) {}
};

// ============================================================================
// 2. IndexedDB 로컬 저장소 (운영 데이터 + 버전 히스토리 영구 보관)
// ============================================================================
const IDB_NAME = 'BMS_FACILITY_STUDIO_DB_V11';
const IDB_STORE = 'kv_store';

const openIdb = () =>
  new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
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
      const tx = db.transaction(IDB_STORE, 'readwrite');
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
      const tx = db.transaction(IDB_STORE, 'readonly');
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
      const tx = db.transaction(IDB_STORE, 'readwrite');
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
const pad2 = (n) => String(n).padStart(2, '0');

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
  if (!iso) return '';
  const m = String(iso).match(/(\d{2,4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return String(iso);
  return `${m[1].slice(-2)}-${pad2(m[2])}-${pad2(m[3])}`;
};
const generateId = (prefix = 'id') => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
const formatComma = (num) => {
  const n = Number(String(num ?? 0).replace(/,/g, ''));
  return Number.isFinite(n) ? n.toLocaleString('ko-KR') : '0';
};

const copyTextSafely = (text) => {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch (e) {
    return false;
  }
};

const downloadTextFile = (filename, content, mimeType = 'text/plain;charset=utf-8') => {
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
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
    if (!file) return resolve('');
    const reader = new FileReader();
    reader.onload = (ev) => {
      const src = String(ev?.target?.result || '');
      const img = new Image();
      img.onload = () => {
        const renderAt = (wLimit, q) => {
          const canvas = document.createElement('canvas');
          const scale = img.width > wLimit ? wLimit / img.width : 1;
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) return src;
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          return canvas.toDataURL('image/jpeg', q);
        };
        let out = renderAt(maxWidth, quality);
        if (out.length > 200000) out = renderAt(300, 0.5);
        if (out.length > 200000) out = renderAt(240, 0.42);
        resolve(out);
      };
      img.onerror = () => resolve(src.length <= 220000 ? src : '');
      img.src = src;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });

const renderAdjustedPlateImage = (srcDataUrl, zoom = 1, offsetX = 0, offsetY = 0) =>
  new Promise((resolve) => {
    if (!srcDataUrl) return resolve('');
    const img = new Image();
    img.onload = () => {
      const w = 360;
      const h = 240;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(srcDataUrl);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);
      const baseScale = Math.max(w / img.width, h / img.height);
      const drawW = img.width * baseScale * zoom;
      const drawH = img.height * baseScale * zoom;
      ctx.drawImage(img, (w - drawW) / 2 + offsetX, (h - drawH) / 2 + offsetY, drawW, drawH);
      resolve(canvas.toDataURL('image/jpeg', 0.72));
    };
    img.onerror = () => resolve(srcDataUrl);
    img.src = srcDataUrl;
  });

const exportHtmlReport = async (mode, filename, title, htmlBody) => {
  const curPage = (typeof window !== 'undefined' && window.__bmsCurrentPage) || 12;
  const baseUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://bms-manage.vercel.app/';
  const prevUrl = `${baseUrl}?page=${curPage}`;
  const homeUrl = `${baseUrl}?page=2`;

  const navBarHtml = `
    <div class="no-print nav-bar">
      <button type="button" class="nav-btn nav-prev" onclick="goBackToApp()">← 이전으로</button>
      <button type="button" class="nav-btn nav-home" onclick="goHomeApp()">🏠 홈화면</button>
      <button type="button" class="nav-btn nav-print" onclick="window.print()">🖨️ 인쇄/PDF</button>
    </div>
  `;

  const navScriptHtml = `
    <script>
      function goBackToApp() {
        try {
          if (window.opener && !window.opener.closed) {
            window.opener.focus();
            window.close();
          }
        } catch (e) {}
        setTimeout(function() {
          location.href = '${prevUrl}';
        }, 180);
      }
      function goHomeApp() {
        location.href = '${homeUrl}';
      }
    <\/script>
  `;

  const fullHtml = `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/><title>${title}</title><style>
    body{font-family:'Malgun Gothic',sans-serif;margin:12px;color:#111;background:#fff}
    .nav-bar{position:sticky;top:0;z-index:999;display:flex;gap:8px;background:#f8fafc;padding:10px;margin:-12px -12px 14px;border-bottom:2px solid #cbd5e1;box-shadow:0 2px 6px rgba(0,0,0,0.08)}
    .nav-btn{flex:1;border:none;border-radius:12px;padding:11px 8px;font-size:13px;font-weight:900;cursor:pointer}
    .nav-prev{background:#cbd5e1;color:#0f172a}
    .nav-home{background:#2952ff;color:#fff}
    .nav-print{background:#0f766e;color:#fff}
    h2{background:#1f497d;color:#fff;padding:10px 14px;border-radius:10px;text-align:center;margin:0 0 12px;font-size:17px}
    table{width:100%;border-collapse:collapse;font-size:12px}
    th,td{border:1px solid #333;padding:6px 4px;text-align:center;vertical-align:middle;word-break:keep-all}
    th{background:#e2e8f0;font-weight:900;white-space:nowrap}
    img{border-radius:6px;object-fit:cover;max-width:100%}
    @media print{.no-print{display:none!important}body{margin:6mm}}
  </style></head><body>${navBarHtml}${htmlBody}${navScriptHtml}</body></html>`;

  if (mode === 'print' || mode === 'pdf') {
    const win = window.open('', '_blank');
    if (win) {
      win.document.open();
      win.document.write(fullHtml);
      win.document.close();
      setTimeout(() => {
        try {
          win.focus();
          win.print();
        } catch (e) {}
      }, 350);
      return true;
    }
    return false;
  }

  const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
  if (mode === 'share' && navigator.share) {
    try {
      const file = new File([blob], filename, { type: 'text/html' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title, files: [file] });
        return true;
      }
    } catch (e) {}
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
};

// 줄 단위 코드 비교(Diff) 계산 (LCS)
const computeLineDiff = (baseText = '', targetText = '') => {
  const a = String(baseText).split('\n').slice(0, 350);
  const b = String(targetText).split('\n').slice(0, 350);
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const rows = [];
  let i = 0;
  let j = 0;
  let added = 0;
  let removed = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      rows.push({ type: 'same', lineA: i + 1, lineB: j + 1, text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rows.push({ type: 'del', lineA: i + 1, lineB: '', text: a[i] });
      removed++;
      i++;
    } else {
      rows.push({ type: 'add', lineA: '', lineB: j + 1, text: b[j] });
      added++;
      j++;
    }
  }
  while (i < m) {
    rows.push({ type: 'del', lineA: i + 1, lineB: '', text: a[i++] });
    removed++;
  }
  while (j < n) {
    rows.push({ type: 'add', lineA: '', lineB: j + 1, text: b[j++] });
    added++;
  }
  return { rows, added, removed };
};

const suggestNextVersion = (ver = 'v11.4.0') => {
  const m = String(ver).match(/^v?(\d+)\.(\d+)\.(\d+)/);
  return m ? `v${m[1]}.${m[2]}.${Number(m[3]) + 1}` : 'v11.4.1';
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
  { id: 'car_1', plate: '08루4071', brand: '2F 마인드브릿지' },
  { id: 'car_2', plate: '103소9838', brand: '1F 엘칸토' },
  { id: 'car_3', plate: '107도7957', brand: '4F 쉬즈미스' },
  { id: 'car_4', plate: '11우7877', brand: '7F 휠라키즈' },
  { id: 'car_5', plate: '124다6768', brand: '3F 코데즈컴바인' },
  { id: 'car_6', plate: '126주6389', brand: '4F 시즈막스' }
];

const DEFAULT_NIGHT_RECORD = {
  id: 'n1',
  floor: '10F',
  brandName: '10층 공실 창고\n(구 신복관)',
  issue: '미소등',
  resolution: '소등조치',
  beforePhoto: DEFAULT_BEFORE_SVG,
  afterPhoto: DEFAULT_AFTER_SVG,
  date: '2026-10-31',
  time: '22:26',
  author: '김영덕',
  branch: '인천점',
  itemUpdatedAt: 1793453160000,
  deleted: false
};

const NIGHT_FLOORS = ['11F', '10F', '9F', '8F', '7F', '6F', '5F', '4F', '3F', '2F', '1F', 'B1', 'B2', 'B3', 'B4'];
const ENV_FLOORS = [
  '옥상',
  '12F', '11F', '10F', '9F', '8F', '7F', '6F', '5F', '4F', '3F', '2F', '1F',
  'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7'
];
const NIGHT_PRESETS = [
  { issue: '미소등', resolution: '소등조치' },
  { issue: '밸브열림', resolution: '잠금조치' },
  { issue: '선풍기 ON', resolution: 'OFF조치' },
  { issue: '전열기 ON', resolution: '전원차단' },
  { issue: '출입문 열림', resolution: '시건조치' }
];

const createDefaultWorkReqForm = () => ({
  id: generateId('wr'),
  date: getTodayIso(),
  brandName: '',
  workContent: '',
  workerCount: '3',
  workFloor: '10층',
  periodStart: getTodayIso(),
  periodEnd: getTodayIso(),
  timeStart: '21',
  timeEnd: '23',
  companyName: '',
  workers: [
    { role: '현장책임자', name: '', phone: '' },
    { role: '안전관리자', name: '', phone: '' },
    { role: '작업자1', name: '', phone: '' },
    { role: '작업자2', name: '', phone: '' },
    { role: '작업자3', name: '', phone: '' }
  ],
  etcRequest: '',
  returnItems: '일반공구',
  welding: {
    o2Qty: '',
    o2Loc: '',
    elecKw: '',
    elecCnt: '',
    elecLoc: '',
    argonKw: '',
    argonCnt: '',
    argonLoc: ''
  },
  oil: {
    paintQty: '',
    paintLoc: '',
    thinnerQty: '',
    thinnerLoc: '',
    etcQty: '',
    etcLoc: ''
  },
  complianceSigned: false,
  liabilitySigned: false,
  agreed: true,
  contractorName: '',
  contractorCeo: '',
  contractorPhone: '',
  agentName: '',
  agentPosition: '',
  agentPhone: ''
});

const DEFAULT_WORKREQ_LIST = [
  {
    ...createDefaultWorkReqForm(),
    id: 'wr_default_1',
    date: '2026-11-09',
    workFloor: '1층',
    brandName: '설화수',
    workContent: '매장 조명 보수',
    timeStart: '21',
    timeEnd: '23',
    companyName: 'OO실업',
    workers: [
      { role: '현장책임자', name: '박현수', phone: '010-1234-5678' },
      { role: '안전관리자', name: '김철수', phone: '010-2222-3333' },
      { role: '작업자1', name: '이영희', phone: '010-4444-5555' },
      { role: '작업자2', name: '', phone: '' },
      { role: '작업자3', name: '', phone: '' }
    ],
    etcRequest: '매장조명 및 지하2층 승강기 가동 요청',
    complianceSigned: true,
    liabilitySigned: true,
    contractorName: 'OO실업',
    contractorCeo: '박대표',
    contractorPhone: '010-9876-5432',
    agentName: '김매니저',
    agentPosition: '매니저',
    agentPhone: '010-5555-7777'
  }
];

const DEFAULT_ENV_RECORDS = [
  {
    id: 'env_default_1',
    floor: 'B2',
    location: '지하2층 주차장 동측 통로',
    problem: '형광등 깜빡임 및 배선 커버 탈락',
    action: 'LED 등기구 교체 및 배선 커버 고정 완료',
    beforePhoto: DEFAULT_BEFORE_SVG,
    afterPhoto: DEFAULT_AFTER_SVG,
    regDate: '2026-11-28',
    completeDate: '2026-11-30',
    status: 'completed',
    author: '김영덕',
    updatedAtMs: 1796000000000
  }
];

const DEFAULT_UTILITY_DATA = [
  { month: '1월', elecPrev: 42500, elecCurr: 41200, waterPrev: 3200, waterCurr: 3150, gasPrev: 8400, gasCurr: 7900 },
  { month: '2월', elecPrev: 39800, elecCurr: 38900, waterPrev: 2950, waterCurr: 2880, gasPrev: 7800, gasCurr: 7500 },
  { month: '3월', elecPrev: 41200, elecCurr: 40500, waterPrev: 3100, waterCurr: 3020, gasPrev: 6200, gasCurr: 5900 },
  { month: '10월', elecPrev: 44100, elecCurr: 42800, waterPrev: 3340, waterCurr: 3210, gasPrev: 4100, gasCurr: 3950 },
  { month: '11월', elecPrev: 45200, elecCurr: 43900, waterPrev: 3420, waterCurr: 3310, gasPrev: 6900, gasCurr: 6650 },
  { month: '12월', elecPrev: 48600, elecCurr: 47200, waterPrev: 3580, waterCurr: 3490, gasPrev: 9100, gasCurr: 8850 }
];

// --- 수광비 4종(2024~2026년) 21P~27P 메타·초기데이터·계산 유틸 ---
const UTILITY_META = [
  { key: 'elec',    page: 22, num: '1', circle: '①', label: '전기',     usageTitle: '1. 전기사용량 (KW)',    costTitle: '1-2. 전기료 (원)',       unit: 'KW' },
  { key: 'chiller', page: 23, num: '2', circle: '②', label: '냉온수기', usageTitle: '2. 냉온수기 (㎥)',      costTitle: '2-1. 냉온수 가스 (원)',  unit: '㎥' },
  { key: 'gas',     page: 24, num: '3', circle: '③', label: '가스',     usageTitle: '3. 가스 (㎥)',          costTitle: '3-1. 가스 (원)',         unit: '㎥' },
  { key: 'water',   page: 25, num: '4', circle: '④', label: '상하수도', usageTitle: '4. 상하수도 (㎥)',      costTitle: '4-1. 상하수도 비용(원)', unit: '㎥' }
];

const UTILITY_YEARS = ['2024', '2025', '2026'];
const makeEmptyYearArr = () => Array(12).fill(null);

const INITIAL_UTILITY_DATA_V2 = {
  elec: {
    usage: {
      '2024': [687360, 572736, 575520, 552528, 623280, 695328, 828960, 884395, 716605, 595920, 505680, 600240],
      '2025': [617782, 559687, 505464, 472235, 549308, 630130, 795737, 824172, 699564, 572607, 486168, 620144],
      '2026': [702477, 545515, 523705, 480237, null, null, null, null, null, null, null, null]
    },
    cost: { '2024': makeEmptyYearArr(), '2025': makeEmptyYearArr(), '2026': makeEmptyYearArr() }
  },
  chiller: {
    usage: {
      '2024': [19501, 15349, 6973, 1138, 694, 2221, 15179, 26307, 25936, 14821, 0, 477],
      '2025': [5756, 19634, 20881, 278, 74, 107, 18374, 25856, 29452, 5607, 460, 2035],
      '2026': [13273, 21442, 6728, 0, null, null, null, null, null, null, null, null]
    },
    cost: { '2024': makeEmptyYearArr(), '2025': makeEmptyYearArr(), '2026': makeEmptyYearArr() }
  },
  gas: {
    usage: {
      '2024': [6271, 5469, 5541, 7527, 4908, 4224, 3241, 2880, 2050, 2902, 2764, 6549],
      '2025': [7259, 7163, 8194, 5682, 4615, 3594, 3707, 2268, 2557, 2993, 3212, 5045],
      '2026': [5952, 6294, 5565, 6197, null, null, null, null, null, null, null, null]
    },
    cost: { '2024': makeEmptyYearArr(), '20
