// @ts-nocheck
// Facilities Management Studio & App (v11.2.0)
// 구성: 첨부 시설관리 앱 전 페이지(1P~21P) + 실시간 미리보기 + 코드 뷰어/편집기 + 내보내기 + 버전 히스토리 관리
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, initializeFirestore, doc, setDoc, getDoc, getDocs, onSnapshot, collection } from 'firebase/firestore';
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
  Bell,
  BellRing,
  Lock,
  Unlock,
  ClipboardPaste,
  KeyRound,
  BellOff,
  Cloud,
  QrCode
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

// 1순위: 코드에 직접 입력된 CUSTOM_FIREBASE_CONFIG (bms-check-list)
const initialFirebaseConfig = isValidFirebaseConfig(CUSTOM_FIREBASE_CONFIG)
  ? CUSTOM_FIREBASE_CONFIG
  : isValidFirebaseConfig(urlFirebaseConfig)
  ? urlFirebaseConfig
  : null;

const formatFirebaseError = (err) => {
  const code = String(err?.code || '');
  const msg = String(err?.message || err || '');
  if (code.includes('permission-denied')) {
    return `[${code}] Firestore 보안 규칙에서 읽기/쓰기 권한이 차단되었습니다.`;
  }
  if (code.includes('unauthorized-domain')) {
    return `[${code}] Firebase Authentication > 승인된 도메인에 현재 주소(bms-manage.vercel.app)를 추가해주세요.`;
  }
  if (code.includes('operation-not-allowed') || code.includes('admin-restricted-operation')) {
    return `[${code}] Firebase Authentication > 익명(Anonymous) 로그인을 활성화해주세요.`;
  }
  if (code.includes('api-key-not-valid')) {
    return `[${code}] Firebase apiKey가 올바르지 않습니다.`;
  }
  return code ? `[${code}] ${msg}` : msg;
};

// JSON / JS 객체 형태 모두 안전하게 파싱
const parseFirebaseConfigFlexible = (raw) => {
  const text = String(raw || '').trim();
  if (!text) return null;
  const direct = safeParseJson(text);
  if (isValidFirebaseConfig(direct)) return direct;
  try {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start === -1 || end === -1 || end <= start) return null;
    const objStr = text
      .slice(start, end + 1)
      .replace(/(['"])?([a-zA-Z0-9_]+)(['"])?\s*:/g, '"$2":')
      .replace(/'/g, '"')
      .replace(/,\s*}/g, '}');
    const parsed = JSON.parse(objStr);
    return isValidFirebaseConfig(parsed) ? parsed : null;
  } catch (e) {
    return null;
  }
};

// 중복 앱 충돌 방지 + 사내망/모바일 LongPolling 자동 감지 초기화
const createFirebaseHandles = (cfg, name = '[DEFAULT]') => {
  const existing = getApps().find((a) => a.name === name);
  const app = existing || (name === '[DEFAULT]' ? initializeApp(cfg) : initializeApp(cfg, name));
  let auth = null;
  try {
    auth = getAuth(app);
  } catch (e) {}
  let db = null;
  try {
    db = initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
  } catch (e) {
    db = getFirestore(app);
  }
  return { app, auth, db };
};

let fbApp = null;
let fbAuth = null;
let fbDb = null;
let fbInitError = '';

if (isValidFirebaseConfig(initialFirebaseConfig)) {
  try {
    const handles = createFirebaseHandles(initialFirebaseConfig, '[DEFAULT]');
    fbApp = handles.app;
    fbAuth = handles.auth;
    fbDb = handles.db;
  } catch (e) {
    fbInitError = formatFirebaseError(e);
  }
}

const APP_ID = rawEnvAppId;
const BASE_BUILD_VERSION = 'v11.6.2';
const AUTO_BUILD_ID = process.env.REACT_APP_BUILD_ID || '';
const CURRENT_BUILD_VERSION = AUTO_BUILD_ID
  ? `${BASE_BUILD_VERSION} (${AUTO_BUILD_ID})`
  : BASE_BUILD_VERSION;
const CURRENT_BUILD_TITLE =
  (process.env.REACT_APP_COMMIT_MSG && process.env.REACT_APP_COMMIT_MSG !== 'Update App.tsx'
    ? process.env.REACT_APP_COMMIT_MSG
    : '') || '오프닝 화면 적용 및 시스템 자동 버전업';
const WORKREQ_DIRECT_URL = 'https://bms-manage.vercel.app/?form=workreq#workreq';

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

// PDF 변환 라이브러리(html2pdf.js) 필요 시 1회 동적 로드
let html2PdfLoaderPromise = null;
const loadHtml2PdfLib = () => {
  if (typeof window !== 'undefined' && window.html2pdf) {
    return Promise.resolve(window.html2pdf);
  }
  if (!html2PdfLoaderPromise) {
    html2PdfLoaderPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
      script.async = true;
      script.onload = () => (window.html2pdf ? resolve(window.html2pdf) : reject(new Error('html2pdf load failed')));
      script.onerror = () => reject(new Error('html2pdf network error'));
      document.head.appendChild(script);
    });
  }
  return html2PdfLoaderPromise;
};

// 긴 테이블을 A4 단위로 분할 + 모든 페이지에 첫줄 헤더·테두리·배경·사진 크기 인라인 고정
const buildPaginatedReportHtml = (htmlBody) => {
  const applyDefaultStyle = (el, styles) => {
    Object.entries(styles).forEach(([k, v]) => {
      if (!el.style[k]) el.style[k] = v;
    });
  };

  try {
    if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
      return `<div class="pdf-page-block">${htmlBody}</div>`;
    }
    const parser = new DOMParser();
    const parsedDoc = parser.parseFromString(`<div id="bms-pdf-root">${htmlBody}</div>`, 'text/html');
    const root = parsedDoc.getElementById('bms-pdf-root');
    if (!root) return `<div class="pdf-page-block">${htmlBody}</div>`;

    // 1) h2, table, th, td, img에 인라인 스타일 직접 적용 (html2pdf 복제 시 스타일 유실 원천 차단)
    root.querySelectorAll('h2').forEach((el) => {
      applyDefaultStyle(el, {
        backgroundColor: '#1f497d',
        color: '#ffffff',
        padding: '10px 14px',
        borderRadius: '10px',
        textAlign: 'center',
        margin: '0 0 10px 0',
        fontSize: '17px',
        fontWeight: '900',
        lineHeight: '1.35'
      });
    });

    root.querySelectorAll('table').forEach((el) => {
      applyDefaultStyle(el, {
        width: '100%',
        borderCollapse: 'collapse',
        tableLayout: 'fixed',
        fontSize: '12px',
        backgroundColor: '#ffffff',
        color: '#111111'
      });
    });

    root.querySelectorAll('th').forEach((el) => {
      applyDefaultStyle(el, {
        border: '1px solid #334155',
        padding: '7px 4px',
        textAlign: 'center',
        verticalAlign: 'middle',
        backgroundColor: '#e2e8f0',
        color: '#0f172a',
        fontWeight: '900',
        fontSize: '12px'
      });
    });

    root.querySelectorAll('td').forEach((el) => {
      applyDefaultStyle(el, {
        border: '1px solid #334155',
        padding: '6px 4px',
        textAlign: 'center',
        verticalAlign: 'middle',
        backgroundColor: '#ffffff',
        color: '#111111',
        wordBreak: 'keep-all',
        overflowWrap: 'break-word'
      });
    });

    // Tailwind의 img { height: auto } 덮어쓰기 방지: width/height 속성을 인라인 px로 고정
    root.querySelectorAll('img').forEach((el) => {
      const wAttr = el.getAttribute('width');
      const hAttr = el.getAttribute('height');
      if (wAttr && !el.style.width) el.style.width = `${wAttr}px`;
      if (hAttr && !el.style.height) el.style.height = `${hAttr}px`;
      el.style.objectFit = 'cover';
      el.style.borderRadius = '6px';
      el.style.display = 'block';
      if (!el.style.margin) el.style.margin = '0 auto';
    });

    const tables = root.querySelectorAll('table');
    if (tables.length !== 1) {
      return `<div class="pdf-page-block" style="width:100%;background:#ffffff;">${root.innerHTML}</div>`;
    }

    const table = tables[0];
    const thead = table.querySelector('thead');
    const tbody = table.querySelector('tbody');
    if (!thead || !tbody) {
      return `<div class="pdf-page-block" style="width:100%;background:#ffffff;">${root.innerHTML}</div>`;
    }

    const allRows = Array.from(tbody.querySelectorAll('tr'));
    const hasImages = Boolean(tbody.querySelector('img'));
    const rowsPerPage = hasImages ? 7 : 22;

    if (allRows.length <= rowsPerPage) {
      return `<div class="pdf-page-block" style="width:100%;background:#ffffff;">${root.innerHTML}</div>`;
    }

    const headingEl = root.querySelector('h2');
    const headingHtml = headingEl ? headingEl.outerHTML : '';
    const tableStyle = table.getAttribute('style') || 'width:100%;border-collapse:collapse;table-layout:fixed;font-size:12px;';
    const theadHtml = thead.outerHTML;
    const totalPages = Math.ceil(allRows.length / rowsPerPage);

    const pagesHtml = [];
    for (let p = 0; p < totalPages; p++) {
      const chunk = allRows.slice(p * rowsPerPage, (p + 1) * rowsPerPage);
      const rowsHtml = chunk.map((tr) => tr.outerHTML).join('');
      const isLast = p === totalPages - 1;
      pagesHtml.push(
        `<div class="pdf-page-block" style="width:100%;background:#ffffff;${isLast ? '' : 'page-break-after:always;break-after:page;margin-bottom:18px;'}">
          ${p === 0 ? headingHtml : ''}
          <div style="text-align:right;font-size:10.5px;font-weight:900;color:#475569;margin-bottom:4px;">(${p + 1} / ${totalPages} 페이지)</div>
          <table style="${tableStyle}">${theadHtml}<tbody>${rowsHtml}</tbody></table>
        </div>`
      );
    }
    return pagesHtml.join('');
  } catch (e) {
    return `<div class="pdf-page-block" style="width:100%;background:#ffffff;">${htmlBody}</div>`;
  }
};

// 앱 내부 결과표 미리보기(좌측상단 X 닫기 포함) 연결 핸들러
let openReportPreviewHandler = null;

const exportHtmlReport = async (mode, filename, title, htmlBody) => {
  const fullHtml = `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/><title>${title}</title><style>body{font-family:'Malgun Gothic',sans-serif;margin:16px;color:#111;background:#fff}h2{background:#1f497d;color:#fff;padding:10px 14px;border-radius:10px;text-align:center;margin:0 0 12px}table{width:100%;border-collapse:collapse;font-size:12px}thead{display:table-header-group}tr{break-inside:avoid;page-break-inside:avoid}th,td{border:1px solid #333;padding:6px;text-align:center;vertical-align:middle}th{background:#e2e8f0;font-weight:900}img{border-radius:6px;object-fit:cover}@media print{.no-print{display:none!important}body{margin:6mm}}</style></head><body>${htmlBody}</body></html>`;

  if (mode === 'print' || mode === 'pdf') {
    const baseName = String(filename || title || '보고서').replace(/\.(html|pdf)$/i, '');
    const pdfFilename = `${baseName}.pdf`;
    const paginatedHtml = buildPaginatedReportHtml(htmlBody);
    if (typeof openReportPreviewHandler === 'function') {
      openReportPreviewHandler({
        open: true,
        mode,
        title,
        filename: pdfFilename,
        htmlBody: paginatedHtml,
        openedAt: Date.now()
      });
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

const suggestNextVersion = (ver = 'v11.2.0') => {
  const m = String(ver).match(/^v?(\d+)\.(\d+)\.(\d+)/);
  return m ? `v${m[1]}.${m[2]}.${Number(m[3]) + 1}` : 'v11.2.1';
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
    o2Qty: '10',
    o2Loc: '1층 작업공간',
    elecKw: '10',
    elecCnt: '1',
    elecLoc: '현장',
    argonKw: '10',
    argonCnt: '1',
    argonLoc: '현장'
  },
  oil: {
    paintQty: '10',
    paintLoc: '1층 작업공간',
    thinnerQty: '10',
    thinnerLoc: '현장',
    etcQty: '10',
    etcLoc: '현장'
  },
  complianceSigned: false,
  liabilitySigned: false,
  agreed: false,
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

// 기존 호환용 유지
const DEFAULT_UTILITY_DATA = [
  { month: '1월', elecPrev: 617782, elecCurr: 702477, waterPrev: 4878, waterCurr: 4817, gasPrev: 7269, gasCurr: 5952 }
];

const UTILITY_YEARS = ['2024', '2025', '2026'];
const UTILITY_MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const UTILITY_CATEGORIES = [
  { key: 'elec', page: 22, num: '1', label: '전기', usageTitle: '1. 전기사용량 (KW)', costTitle: '1-2. 전기료 (원)', unitPriceTitle: '1-3. 전기 KW당 단가 (원)', unit: 'KW', priceDecimals: 2 },
  { key: 'chiller', page: 23, num: '2', label: '냉온수기', usageTitle: '2. 냉온수기 (㎥)', costTitle: '2-1. 냉온수 가스 (원)', unitPriceTitle: '2-3. 냉온수 (㎥)단위당 단가 (원)', unit: '㎥', priceDecimals: 0 },
  { key: 'gas', page: 24, num: '3', label: '가스', usageTitle: '3. 가스 (㎥)', costTitle: '3-1. 가스 (원)', unitPriceTitle: '3-3. 가스 (㎥)단위당 단가 (원)', unit: '㎥', priceDecimals: 0 },
  { key: 'water', page: 25, num: '4', label: '상하수도', usageTitle: '4. 상하수도 (㎥)', costTitle: '4-1. 상하수도 비용 (원)', unitPriceTitle: '4-3. 상하수도 (㎥)단위당 단가 (원)', unit: '㎥', priceDecimals: 0 }
];

const empty12 = () => Array(12).fill(null);

const DEFAULT_UTILITY_BOOK = {
  elec: {
    usage: {
      '2024': [687360, 572736, 575520, 552528, 623280, 695328, 828960, 884395, 716605, 595920, 505680, 600240],
      '2025': [617782, 559687, 505464, 472235, 549308, 630130, 795737, 824172, 699564, 572607, 486168, 620144],
      '2026': [702477, 545515, 523705, 480237, null, null, null, null, null, null, null, null]
    },
    cost: { '2024': empty12(), '2025': empty12(), '2026': empty12() }
  },
  chiller: {
    usage: {
      '2024': [18981, 15548, 6973, 1138, 864, 2331, 15179, 26587, 23936, 16821, null, 477],
      '2025': [9258, 19834, 20081, 278, 74, 107, 18614, 23854, 20452, 2687, 466, 2813],
      '2026': [13415, 21442, 6728, null, null, null, null, null, null, null, null, null]
    },
    cost: { '2024': empty12(), '2025': empty12(), '2026': empty12() }
  },
  gas: {
    usage: {
      '2024': [6271, 5609, 5541, 7527, 6988, 6654, 5241, 2898, 2858, 2882, 2764, 6549],
      '2025': [7269, 7163, 8194, 5602, 6015, 5504, 3797, 2248, 2557, 2999, 3212, 5043],
      '2026': [5952, 8294, 5565, 6197, null, null, null, null, null, null, null, null]
    },
    cost: { '2024': empty12(), '2025': empty12(), '2026': empty12() }
  },
  water: {
    usage: {
      '2024': [7864, 7955, 6291, 7691, 6784, 6574, 263, 10626, 11918, 7253, 5667, 4218],
      '2025': [4878, 4904, 4346, 4967, 4158, 4282, 4181, 4142, 4224, 4584, 4982, 4247],
      '2026': [4817, 4950, 4212, 4325, null, null, null, null, null, null, null, null]
    },
cost: { '2024': empty12(), '2025': empty12(), '2026': empty12() }
  }
};

// 수광비 4종 × 3년 × 12개월 구조 안전 정규화
const normalizeUtilityBook = (raw) => {
  const base = JSON.parse(JSON.stringify(DEFAULT_UTILITY_BOOK));
  if (!raw || typeof raw !== 'object') return base;
  UTILITY_CATEGORIES.forEach(({ key }) => {
    ['usage', 'cost'].forEach((metric) => {
      UTILITY_YEARS.forEach((y) => {
        const arr = raw?.[key]?.[metric]?.[y];
        if (Array.isArray(arr)) {
          base[key][metric][y] = UTILITY_MONTHS.map((_, idx) => {
            const v = arr[idx];
            if (v === null || v === undefined || v === '') return null;
            const n = Number(v);
            return Number.isFinite(n) ? n : null;
          });
        }
      });
    });
  });
  return base;
};

// 합계·평균 자동계산 (#DIV/0! 방지)
const calcColStats = (arr = []) => {
  const nums = arr.filter((v) => v !== null && v !== '' && Number.isFinite(Number(v))).map(Number);
  if (!nums.length) return { sum: null, avg: null };
  const sum = nums.reduce((a, b) => a + b, 0);
  return { sum, avg: Math.round(sum / nums.length) };
};

// 단위당 단가 자동계산 (월별: 비용 ÷ 사용량 / 연간 합계·평균: 가중평균 단가)
const calcUnitPriceValue = (costVal, usageVal) => {
  if (costVal === null || costVal === undefined || costVal === '') return null;
  if (usageVal === null || usageVal === undefined || usageVal === '') return null;
  const c = Number(costVal);
  const u = Number(usageVal);
  if (!Number.isFinite(c) || !Number.isFinite(u) || u <= 0) return null;
  return c / u;
};

const calcAnnualUnitPrice = (costArr = [], usageArr = []) => {
  let sumC = 0;
  let sumU = 0;
  for (let i = 0; i < 12; i++) {
    const c = costArr[i];
    const u = usageArr[i];
    if (c !== null && c !== undefined && c !== '' && u !== null && u !== undefined && u !== '') {
      const cn = Number(c);
      const un = Number(u);
      if (Number.isFinite(cn) && Number.isFinite(un) && un > 0) {
        sumC += cn;
        sumU += un;
      }
    }
  }
  return sumU > 0 ? sumC / sumU : null;
};

const formatUnitPrice = (val, decimals = 0) => {
  if (val === null || val === undefined || !Number.isFinite(Number(val))) return '-';
  const num = Number(val);
  if (decimals > 0) {
    return num.toLocaleString('ko-KR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  }
  return Math.round(num).toLocaleString('ko-KR');
};

// 엑셀 복사(TSV/CSV) → 수광비 테이블 자동 반영 파서
const applyExcelPasteToUtility = (book, catKey, metric, rawText, startYearIdx = 0, startMonthIdx = 0) => {
  const nextBook = JSON.parse(JSON.stringify(book));
  const lines = String(rawText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter((l) => l.trim() !== '');
  let rowOffset = 0;
  let updatedCount = 0;

  lines.forEach((line) => {
    const rawCols = line.includes('\t') ? line.split('\t') : line.trim().split(/\s+/);
    const firstCell = (rawCols[0] || '').trim();
    // 헤더('월별','2024년'), '합계', '평균' 행은 자동 건너뛰기
    if (/^(월별|구분|합계|평균|2024년)/.test(firstCell)) return;

    // 첫 칸이 '1월'~'12월' 형태이면 해당 월을 자동 인식하고 첫 칸 제외
    let targetMonthIdx = startMonthIdx + rowOffset;
    let valueCols = rawCols;
    const monthMatch = firstCell.match(/^(\d{1,2})\s*월$/);
    if (monthMatch) {
      targetMonthIdx = Number(monthMatch[1]) - 1;
      valueCols = rawCols.slice(1);
    }

    if (targetMonthIdx < 0 || targetMonthIdx >= 12) return;
    valueCols.forEach((cell, cIdx) => {
      const yIdx = startYearIdx + cIdx;
      if (yIdx < 0 || yIdx >= UTILITY_YEARS.length) return;
      const year = UTILITY_YEARS[yIdx];
      const cleaned = String(cell || '').replace(/[,원\s]/g, '');
      if (cleaned === '' || cleaned === '-' || cleaned === '#DIV/0!') {
        nextBook[catKey][metric][year][targetMonthIdx] = null;
      } else {
        const num = Number(cleaned);
        if (Number.isFinite(num)) {
          nextBook[catKey][metric][year][targetMonthIdx] = num;
          updatedCount++;
        }
      }
    });
    rowOffset++;
  });

  return { nextBook, updatedCount };
};

// 야간보안 알람 차임벨 + 진동
const playAlarmChime = (enableSound = true, enableVibrate = true) => {
  try {
    if (enableVibrate && navigator.vibrate) navigator.vibrate([220, 100, 220]);
    if (!enableSound || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [880, 1174.66].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.18, ctx.currentTime + idx * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.18 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.18);
      osc.stop(ctx.currentTime + idx * 0.18 + 0.36);
    });
  } catch (e) {}
};
// 모바일 홈 화면 앱 아이콘 우측 상단 빨간 숫자 배지 동기화 (PWA Badging API)
const syncAppIconBadge = async (count = 0, branch = '인천점') => {
  try {
    const safeCount = Math.max(0, Math.floor(Number(count) || 0));
    if (typeof document !== 'undefined') {
      document.title = safeCount > 0 ? `(${safeCount}) ${branch} 시설관리` : `${branch} 시설관리`;
    }
    if (typeof navigator !== 'undefined') {
      if (safeCount > 0 && typeof navigator.setAppBadge === 'function') {
        await navigator.setAppBadge(safeCount);
      } else if (safeCount === 0 && typeof navigator.clearAppBadge === 'function') {
        await navigator.clearAppBadge();
      }
    }
  } catch (e) {}
};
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
        beforePhoto: newer.beforePhoto || older.beforePhoto || '',
        afterPhoto: newer.afterPhoto || older.afterPhoto || '',
        itemUpdatedAt: Math.max(prevTs, nextTs)
      });
    }
  };
  toArray(localList).forEach(upsert);
  toArray(remoteList).forEach(upsert);
  if (!delSet.has(DEFAULT_NIGHT_RECORD.id) && !map.has(DEFAULT_NIGHT_RECORD.id)) {
    map.set(DEFAULT_NIGHT_RECORD.id, DEFAULT_NIGHT_RECORD);
  }
  return Array.from(map.values()).sort((a, b) => {
    const dtA = `${a.date || ''} ${a.time || ''}`;
    const dtB = `${b.date || ''} ${b.time || ''}`;
    return dtB !== dtA ? dtB.localeCompare(dtA) : (Number(b.itemUpdatedAt) || 0) - (Number(a.itemUpdatedAt) || 0);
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
        beforePhoto: newer.beforePhoto || older.beforePhoto || '',
        afterPhoto: newer.afterPhoto || older.afterPhoto || '',
        updatedAtMs: Math.max(prevTs, nextTs)
      });
    }
  };
  toArray(localList).forEach(upsert);
  toArray(remoteList).forEach(upsert);
  return Array.from(map.values()).sort((a, b) => (Number(b.updatedAtMs) || 0) - (Number(a.updatedAtMs) || 0));
};

const sortParkingCars = (list) => {
  const map = new Map();
  toArray(list).forEach((item) => {
    if (!item || !item.plate) return;
    const plate = String(item.plate).replace(/\s+/g, '');
    map.set(plate, { id: item.id || `car_${plate}`, plate, brand: String(item.brand || '').trim() });
  });
  return Array.from(map.values()).sort((a, b) => a.plate.localeCompare(b.plate, 'ko'));
};

// ============================================================================
// 5. 코드 생성기 (React TSX 소스 / 단독 HTML 웹앱 소스)
// ============================================================================
const buildReactTsxSource = ({ version, branchName, userName, activeProjectId, counts }) => `// Facilities Management App (${version})
// 지점: ${branchName} | 담당자: ${userName} | Firebase: ${activeProjectId || '로컬모드'}
// 데이터 현황: 등록차량 ${counts.parking}대 / 적발 ${counts.violations}건 / 야간보안 ${counts.night}건 / 작업신청 ${counts.workReq}건 / 환경개선 ${counts.env}건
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
  firebaseProjectId: '${activeProjectId || ''}',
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
  utilityRows
}) => {
  const safeJson = (obj) => JSON.stringify(obj).replace(/<\/script>/gi, '<\\/script>');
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
    env: DEFAULT_ENV_RECORDS.length
  };
  const v1120Tsx = buildReactTsxSource({ version: 'v11.2.0', branchName: '인천점', userName: '김영덕', activeProjectId: '', counts: baseCounts });
  const v1120Html = buildStandaloneHtmlSource({
    version: 'v11.2.0',
    branchName: '인천점',
    userName: '김영덕',
    parkingCars: DEFAULT_PARKING_CARS,
    violations: [],
    nightRecords: [DEFAULT_NIGHT_RECORD],
    workReqList: DEFAULT_WORKREQ_LIST,
    envRecords: DEFAULT_ENV_RECORDS,
    utilityRows: DEFAULT_UTILITY_DATA
  });
  const v1110Tsx = buildReactTsxSource({
    version: 'v11.1.0',
    branchName: '인천점',
    userName: '김영덕',
    activeProjectId: '',
    counts: { ...baseCounts, env: 0 }
  }).replace('정상작동', '안전점검모드');

  return [
    {
      id: 'ver_11_2_0',
      version: CURRENT_BUILD_VERSION,
      date: getNowDateTimeStr(),
      author: '김영덕',
      tag: '기능추가',
      title: CURRENT_BUILD_TITLE,
      details: '작업신청서 하단/관리자 7열/출력용, 환경개선(AS-IS/TO-BE/결과보고), 수도광열비 전 화면 완성 및 코드 편집·내보내기·버전 Diff/복원 탑재.',
      codeTsx: v1120Tsx,
      codeHtml: v1120Html,
      configSnapshot: { branchName: '인천점', userName: '김영덕' },
      dataSnapshot: {
        parkingCars: DEFAULT_PARKING_CARS,
        violations: [],
        nightRecords: [DEFAULT_NIGHT_RECORD],
        workReqList: DEFAULT_WORKREQ_LIST,
        envRecords: DEFAULT_ENV_RECORDS,
        utilityRows: DEFAULT_UTILITY_DATA
      }
    },
    {
      id: 'ver_11_1_0',
      version: 'v11.1.0',
      date: '2026-12-02 09:30',
      author: '김영덕',
      tag: '안정화',
      title: '클린 빌드 및 단계별 안전 점검 모드 추가',
      details: '자동연동 정지/재개 스위치 및 단계별 바로가기 메뉴 추가.',
      codeTsx: v1110Tsx,
      codeHtml: v1120Html.replace(/v11\.2\.0/g, 'v11.1.0'),
      configSnapshot: { branchName: '인천점', userName: '김영덕' },
      dataSnapshot: {
        parkingCars: DEFAULT_PARKING_CARS,
        violations: [],
        nightRecords: [DEFAULT_NIGHT_RECORD],
        workReqList: DEFAULT_WORKREQ_LIST,
        envRecords: [],
        utilityRows: DEFAULT_UTILITY_DATA
      }
    }
  ];
};

// 디바이스 크기별 앱 래퍼
function PageShell({ deviceMode = 'mobile', children }) {
  const widthClass = deviceMode === 'mobile' ? 'max-w-[390px]' : deviceMode === 'tablet' ? 'max-w-[660px]' : 'max-w-2xl';
  return (
    <div className="w-full flex items-start justify-center p-2 sm:p-4 pb-10 notranslate" translate="no">
      <div className={`w-full ${widthClass} bg-white text-slate-900 rounded-[34px] p-4 shadow-2xl border-4 border-slate-200 flex flex-col min-h-[640px] transition-all`}>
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
      if (typeof window !== 'undefined' && (window.location.href || '').includes('workreq')) return 14;
    } catch (e) {}
    return 1;
  };

  // 스튜디오 상태
  const [studioTab, setStudioTab] = useState('preview'); // 'preview' | 'code' | 'export' | 'history'
  const [fullscreenApp, setFullscreenApp] = useState(false);
  const [previewDevice, setPreviewDevice] = useState('mobile'); // 'mobile' | 'tablet' | 'desktop'
  const [previewEngine, setPreviewEngine] = useState('react'); // 'react' | 'html'

  // 코드 편집기 상태
  const [codeFormat, setCodeFormat] = useState('tsx'); // 'tsx' | 'html' | 'json'
  const [customTsxCode, setCustomTsxCode] = useState('');
  const [customHtmlCode, setCustomHtmlCode] = useState('');
  const [customJsonCode, setCustomJsonCode] = useState('');
  const [isCodeDirty, setIsCodeDirty] = useState(false);
  const [codeSearch, setCodeSearch] = useState('');
  const [codeFontSize, setCodeFontSize] = useState(12);

  // 버전 히스토리 상태
  const [versionHistory, setVersionHistory] = useState(() => createInitialVersionHistory());
  const [activeVersionId, setActiveVersionId] = useState('ver_11_2_0');
  const [historyTagFilter, setHistoryTagFilter] = useState('전체');
  const [historySearch, setHistorySearch] = useState('');
  const [diffBaseId, setDiffBaseId] = useState('ver_11_1_0');
  const [diffTargetId, setDiffTargetId] = useState('ver_11_2_0');
  const [diffCodeType, setDiffCodeType] = useState('tsx');
  const [showNewVersionModal, setShowNewVersionModal] = useState(false);
  const [newVerForm, setNewVerForm] = useState({ version: 'v11.2.1', tag: '기능추가', title: '', details: '' });
  const [rollbackTarget, setRollbackTarget] = useState(null);
  const [restoreWithData, setRestoreWithData] = useState(true);
  const [deleteVerTarget, setDeleteVerTarget] = useState(null);

 // 시설관리 앱 상태
  const [page, setPage] = useState(getInitialPage);
  const [showOpening, setShowOpening] = useState(() => getInitialPage() === 1);
  const [branchName, setBranchName] = useState('인천점');
  const [userName, setUserName] = useState('김영덕');
  const [selectedMenu, setSelectedMenu] = useState(1);
  const [syncPaused, setSyncPaused] = useState(false);
  const [showStepInspector, setShowStepInspector] = useState(false);

  // 첫 페이지 오프닝 화면 2.2초 후 자동 전환
  useEffect(() => {
    if (!showOpening) return;
    const timer = setTimeout(() => setShowOpening(false), 2200);
    return () => clearTimeout(timer);
  }, [showOpening]);

  const dbRef = useRef(fbDb);
  const authRef = useRef(fbAuth);
  const [fbRuntimeKey, setFbRuntimeKey] = useState(0);
  const [user, setUser] = useState(null);
  const [isFirebaseReal, setIsFirebaseReal] = useState(() => isValidFirebaseConfig(initialFirebaseConfig));
  const [activeProjectId, setActiveProjectId] = useState(() =>
    isValidFirebaseConfig(initialFirebaseConfig) ? initialFirebaseConfig.projectId : ''
  );
  const [cloudErrorMsg, setCloudErrorMsg] = useState(fbInitError);
  const [authReady, setAuthReady] = useState(false);
  const [cloudConnected, setCloudConnected] = useState(false);
  const [showFirebaseSetupModal, setShowFirebaseSetupModal] = useState(false);
  const [firebaseConfigInput, setFirebaseConfigInput] = useState('');
  const [showResetModal, setShowResetModal] = useState(false);
  const [showVersionModal, setShowVersionModal] = useState(false);
  const [showWorkNoticeModal, setShowWorkNoticeModal] = useState(false);

  const [toastMsg, setToastMsg] = useState('');
  const toastTimerRef = useRef(null);
  const showToast = (msg) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 3200);
  };
// 결과표 미리보기(좌측상단 X 닫기) 및 PDF·사진첩 저장 상태
  const [reportPreview, setReportPreview] = useState({
    open: false,
    mode: 'print',
    title: '',
    filename: '',
    htmlBody: '',
    openedAt: 0
  });
  const [isPdfDownloading, setIsPdfDownloading] = useState(false);
  const [isImageSaving, setIsImageSaving] = useState(false);
  const [preparedExport, setPreparedExport] = useState({ openedAt: 0, pdfFile: null, pngFiles: [] });
  const reportSheetRef = useRef(null);

  useEffect(() => {
    openReportPreviewHandler = (payload) => {
      setPreparedExport({ openedAt: 0, pdfFile: null, pngFiles: [] });
      setReportPreview(payload);
    };
    return () => {
      openReportPreviewHandler = null;
    };
  }, []);

// PC·모바일 동일 A4 폭(760px)으로 페이지별 캡처 (좌표 어긋남·잘림·스타일 유실 방지)
  const buildReportExportFiles = async (htmlBody, targetFilename) => {
    const html2pdf = await loadHtml2PdfLib();
    const rawName = String(targetFilename || `보고서_${getTodayIso()}.pdf`);
    const baseName = rawName.replace(/\.(pdf|html|png)$/i, '');
    const pdfName = `${baseName}.pdf`;

    const parser = new DOMParser();
    const parsed = parser.parseFromString(`<div>${htmlBody}</div>`, 'text/html');
    const blocks = Array.from(parsed.querySelectorAll('.pdf-page-block'));
    const pageHtmlList = blocks.length ? blocks.map((b) => b.outerHTML) : [htmlBody];

    const prevScrollX = typeof window !== 'undefined' ? window.scrollX || 0 : 0;
    const prevScrollY = typeof window !== 'undefined' ? window.scrollY || 0 : 0;
    const realWinW = typeof window !== 'undefined' ? window.innerWidth || 820 : 820;
    const isNarrowMobile = realWinW < 820;
    const captureWinW = Math.max(realWinW, 820);

    if (typeof window !== 'undefined') window.scrollTo(0, 0);

    try {
      const canvases = [];
      for (const pageHtml of pageHtmlList) {
        const singlePageMarkup = `
          <div style="width:760px;margin:0 auto;padding:12px 14px;box-sizing:border-box;background:#ffffff;font-family:'Malgun Gothic',-apple-system,BlinkMacSystemFont,sans-serif;color:#111111;">
            ${pageHtml}
          </div>`;
        const canvas = await html2pdf()
          .set({
            margin: 0,
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
            html2canvas: {
              scale: 2,
              useCORS: true,
              logging: false,
              backgroundColor: '#ffffff',
              scrollX: 0,
              scrollY: 0,
              windowWidth: captureWinW,
              onclone: (clonedDoc) => {
                if (isNarrowMobile) {
                  const overlay = clonedDoc.querySelector('.html2pdf__overlay');
                  const container = clonedDoc.querySelector('.html2pdf__container');
                  if (overlay) overlay.style.width = `${captureWinW}px`;
                  if (container) {
                    container.style.margin = '0';
                    container.style.left = '0';
                    container.style.right = 'auto';
                  }
                }
              }
            }
          })
          .from(singlePageMarkup, 'string')
          .toCanvas()
          .get('canvas');
        canvases.push(canvas);
      }

      // 1) 페이지별 PNG 이미지 파일 생성 (모바일 사진첩 저장용)
      const pngFiles = [];
      for (let i = 0; i < canvases.length; i++) {
        const pngBlob = await new Promise((resolve) => canvases[i].toBlob((b) => resolve(b), 'image/png'));
        if (pngBlob) {
          const suffix = canvases.length > 1 ? `_${i + 1}P` : '';
          pngFiles.push(new File([pngBlob], `${baseName}${suffix}.png`, { type: 'image/png' }));
        }
      }

      // 2) 페이지별 캔버스를 동일한 가로 비율로 A4 PDF에 삽입
      const pdf = await html2pdf()
        .set({ margin: 0, jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' } })
        .from('<div style="width:10px;height:10px;background:#ffffff;"></div>', 'string')
        .toPdf()
        .get('pdf');

      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const marginX = 6;
      const marginY = 8;
      const maxW = pageW - marginX * 2;
      const maxH = pageH - marginY * 2;

      canvases.forEach((canvas) => {
        pdf.addPage();
        const ratio = Math.min(maxW / canvas.width, maxH / canvas.height);
        const drawW = canvas.width * ratio;
        const drawH = canvas.height * ratio;
        const offsetX = marginX + (maxW - drawW) / 2;
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.94), 'JPEG', offsetX, marginY, drawW, drawH);
      });
      pdf.deletePage(1);

      const pdfBlob = pdf.output('blob');
      const pdfFile = new File([pdfBlob], pdfName, { type: 'application/pdf' });
      return { pdfFile, pngFiles };
    } finally {
      if (typeof window !== 'undefined') window.scrollTo(prevScrollX, prevScrollY);
    }
  };

  const triggerBlobDownload = (blobOrFile, filename) => {
    const url = URL.createObjectURL(blobOrFile);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const runPdfDownload = async (targetFilename, fromUserTap = true) => {
    if (isPdfDownloading) return;
    setIsPdfDownloading(true);
    try {
      let pdfFile = preparedExport.openedAt === reportPreview.openedAt ? preparedExport.pdfFile : null;
      if (!pdfFile) {
        showToast('📄 PDF 파일을 생성하고 있습니다...');
        const built = await buildReportExportFiles(reportPreview.htmlBody, targetFilename || reportPreview.filename);
        setPreparedExport({ openedAt: reportPreview.openedAt, pdfFile: built.pdfFile, pngFiles: built.pngFiles });
        pdfFile = built.pdfFile;
      }
      const isMobileUa = typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
      if (fromUserTap && isMobileUa && navigator.share && navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
        try {
          await navigator.share({ title: pdfFile.name, files: [pdfFile] });
          showToast(`✅ ${pdfFile.name} 저장/공유 완료!`);
          return;
        } catch (err) {
          if (err?.name === 'AbortError') return;
        }
      }
      triggerBlobDownload(pdfFile, pdfFile.name);
      showToast(`✅ ${pdfFile.name} 다운로드 완료!`);
    } catch (e) {
      showToast('⚠️ PDF 생성 실패 — 우측 [인쇄] 버튼으로 PDF 저장을 이용해 주세요.');
    } finally {
      setIsPdfDownloading(false);
    }
  };

  // 모바일 사진첩(사진/이미지)과 동일한 위치로 저장하기 (.png 이미지 변환 후 네이티브 공유/저장)
  const runImageSave = async () => {
    if (isImageSaving) return;
    setIsImageSaving(true);
    try {
      let pngFiles = preparedExport.openedAt === reportPreview.openedAt ? preparedExport.pngFiles : [];
      if (!pngFiles.length) {
        showToast('🖼️ 사진첩 저장용 이미지를 생성하고 있습니다...');
        const built = await buildReportExportFiles(reportPreview.htmlBody, reportPreview.filename);
        setPreparedExport({ openedAt: reportPreview.openedAt, pdfFile: built.pdfFile, pngFiles: built.pngFiles });
        pngFiles = built.pngFiles;
      }
      if (!pngFiles.length) {
        showToast('⚠️ 이미지 생성에 실패했습니다.');
        return;
      }
      if (navigator.share && navigator.canShare && navigator.canShare({ files: pngFiles })) {
        try {
          await navigator.share({ title: reportPreview.title || '결과표 이미지', files: pngFiles });
          showToast(`✅ 공유창에서 [이미지 저장]을 누르면 사진첩에 저장됩니다! (${pngFiles.length}장)`);
          return;
        } catch (err) {
          if (err?.name === 'AbortError') return;
        }
      }
      pngFiles.forEach((f) => triggerBlobDownload(f, f.name));
      showToast(`✅ 이미지 ${pngFiles.length}장 다운로드 완료!`);
    } catch (e) {
      showToast('⚠️ 이미지 저장 중 오류가 발생했습니다.');
    } finally {
      setIsImageSaving(false);
    }
  };

  const runReportPrint = () => {
    const prevTitle = document.title;
    const baseTitle = String(reportPreview.filename || reportPreview.title || '보고서').replace(/\.pdf$/i, '');
    document.title = baseTitle;
    try {
      window.print();
    } catch (e) {}
    setTimeout(() => {
      document.title = prevTitle;
    }, 500);
  };

  // 미리보기 열릴 때 PDF·이미지 사전 생성 (PC는 자동 다운로드, 모바일은 터치 즉시 저장 대기)
  useEffect(() => {
    if (!reportPreview.open || !reportPreview.openedAt) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (reportPreview.mode === 'print') {
        runReportPrint();
        return;
      }
      if (reportPreview.mode === 'pdf') {
        setIsPdfDownloading(true);
        try {
          const built = await buildReportExportFiles(reportPreview.htmlBody, reportPreview.filename);
          if (cancelled) return;
          setPreparedExport({ openedAt: reportPreview.openedAt, pdfFile: built.pdfFile, pngFiles: built.pngFiles });
          const isMobileUa = typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
          if (!isMobileUa) {
            triggerBlobDownload(built.pdfFile, built.pdfFile.name);
            showToast(`✅ ${built.pdfFile.name} 다운로드 완료!`);
          } else {
            showToast('✅ 준비 완료! 상단 [사진저장](사진첩) 또는 [PDF다운]을 눌러 저장하세요.');
          }
        } catch (e) {
          if (!cancelled) showToast('⚠️ 상단 [PDF다운] 또는 [사진저장] 버튼을 눌러주세요.');
        } finally {
          if (!cancelled) setIsPdfDownloading(false);
        }
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [reportPreview.openedAt]);
  // 모듈별 운영 데이터
  const [parkingCars, setParkingCars] = useState(() => sortParkingCars(DEFAULT_PARKING_CARS));
  const [checkedCarIds, setCheckedCarIds] = useState([]);
  const [bulkCarText, setBulkCarText] = useState('');
  const [parkingFloorTab, setParkingFloorTab] = useState('B2');
  const [violations, setViolations] = useState([]);
  const [plateModal, setPlateModal] = useState({
    open: false, editId: null, rawPhoto: '', plate: '', brand: '', floor: 'B2', zoom: 1, offsetX: 0, offsetY: 0
  });
  const lastParkingTsRef = useRef(0);

  const [nightFloor, setNightFloor] = useState('4F');
  const [nightRecords, setNightRecords] = useState(() => [DEFAULT_NIGHT_RECORD]);
  const [nightCloudCount, setNightCloudCount] = useState(0);
  const [nightForm, setNightForm] = useState({ brandName: '', issue: '미소등', resolution: '소등조치', beforePhoto: '', afterPhoto: '' });
  const [isPhotoProcessing, setIsPhotoProcessing] = useState(false);
  const [isSavingNight, setIsSavingNight] = useState(false);
  const [nightPeriodTab, setNightPeriodTab] = useState('all');
  const [nightDateFilter, setNightDateFilter] = useState({ start: '2026-10-31', end: getTodayIso() });
  const [checkedNightIds, setCheckedNightIds] = useState(['n1']);
  const deletedNightIdsRef = useRef([]);
  const localRecentNightIdsRef = useRef(new Set());
  const isCloudLoadedRef = useRef(false);

  const [workReqList, setWorkReqList] = useState(DEFAULT_WORKREQ_LIST);
  const [workReqForm, setWorkReqForm] = useState(createDefaultWorkReqForm);
  const [selectedWorkReqId, setSelectedWorkReqId] = useState('wr_default_1');
  const [checkedWorkReqIds, setCheckedWorkReqIds] = useState([]);
  const [workReqPeriodTab, setWorkReqPeriodTab] = useState('all');
  const [workReqDateFilter, setWorkReqDateFilter] = useState({ start: getMonthStartIso(), end: getTodayIso() });
  // 14P 용접은 기본 접힘(false), 준수사항·책임사항은 전체 내용이 보이도록 기본 펼침(true)
  const [showWeldingBox, setShowWeldingBox] = useState(false);
  const [showComplianceBox, setShowComplianceBox] = useState(true);
  const [showLiabilityBox, setShowLiabilityBox] = useState(true);
  const [shortWorkUrl, setShortWorkUrl] = useState('');
  const [useShortUrl, setUseShortUrl] = useState(true);

  const [envRecords, setEnvRecords] = useState(DEFAULT_ENV_RECORDS);
  const [envPreForm, setEnvPreForm] = useState({ floor: '1F', location: '', problem: '', beforePhoto: '' });
  const [envResultForm, setEnvResultForm] = useState({ selectedId: '', action: '', completeDate: getTodayIso(), afterPhoto: '' });
  const [checkedEnvIds, setCheckedEnvIds] = useState([]);

  // 수광비 4종 × 2024~2026년 데이터 및 분석/엑셀 붙여넣기 상태
  const [utilityRows, setUtilityRows] = useState(DEFAULT_UTILITY_DATA);
  const [utilityBook, setUtilityBook] = useState(DEFAULT_UTILITY_BOOK);
  const lastUtilityTsRef = useRef(0);
  const utilityCloudLoadedRef = useRef(false);
  const utilityAutoSaveTimerRef = useRef(null);
  const [utilitySyncState, setUtilitySyncState] = useState(''); // '' | 'saving' | 'synced' | 'error'
  const [selectedUtilCat, setSelectedUtilCat] = useState('elec');
  const [excelPasteModal, setExcelPasteModal] = useState({
    open: false, catKey: 'elec', metric: 'usage', startYearIdx: 0, startMonthIdx: 0, text: ''
  });
  const [anYearA, setAnYearA] = useState('2026');
  const [anYearB, setAnYearB] = useState('2025');
  const [anMonthStart, setAnMonthStart] = useState(4);
  const [anMonthEnd, setAnMonthEnd] = useState(4);
  const [an2MonthStart, setAn2MonthStart] = useState(1);
  const [an2MonthEnd, setAn2MonthEnd] = useState(4);
  const [an2Category, setAn2Category] = useState('elec');
  const [an3Category, setAn3Category] = useState('elec');
  const [an3Metric, setAn3Metric] = useState('usage'); // 'usage' | 'cost' | 'unitPrice'
  const [showAvgLines, setShowAvgLines] = useState(true); // 평균선 표시/숨기기
  const [selectedGraphMonth, setSelectedGraphMonth] = useState(null);

  // 야간보안 점검 알람 & 빨간 배지 상태
  const [nightAlarmConfig, setNightAlarmConfig] = useState({
    enabled: true,
    times: ['21:30', '22:30'],
    sound: true,
    vibrate: true,
    onRemoteNew: true
  });
  const [nightUnreadCount, setNightUnreadCount] = useState(1);
  const [showAlarmModal, setShowAlarmModal] = useState(false);
const [newAlarmTime, setNewAlarmTime] = useState('23:00');
  const lastFiredMinuteRef = useRef('');
  const nightAlarmRef = useRef(nightAlarmConfig);
  useEffect(() => {
    nightAlarmRef.current = nightAlarmConfig;
  }, [nightAlarmConfig]);
  const [showAppShareModal, setShowAppShareModal] = useState(false);
  const [notifPermission, setNotifPermission] = useState(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  // 김영덕 전용 코드 비밀번호 잠금 상태 (초기 비번: 1234)
  const [codePassword, setCodePassword] = useState('1234');
  const [isCodeUnlocked, setIsCodeUnlocked] = useState(false);
  const [showCodeAuthModal, setShowCodeAuthModal] = useState(false);
  const [codeAuthForm, setCodeAuthForm] = useState({ name: '김영덕', pw: '' });
  const [pendingCodeAction, setPendingCodeAction] = useState(null);
  const [showChangePwModal, setShowChangePwModal] = useState(false);
  const [changePwForm, setChangePwForm] = useState({ name: '김영덕', currentPw: '', newPw: '', confirmPw: '' });

  const openChangePwModal = () => {
    setChangePwForm({ name: '김영덕', currentPw: '', newPw: '', confirmPw: '' });
    setShowCodeAuthModal(false);
    setShowChangePwModal(true);
  };

  const handleSaveChangedPassword = async () => {
    const nextPw = changePwForm.newPw.trim();
    if (changePwForm.name.trim() !== '김영덕') {
      return showToast('⚠️ [김영덕] 관리자만 비밀번호를 변경할 수 있습니다.');
    }
    if (changePwForm.currentPw !== codePassword) {
      return showToast('⚠️ 현재 비밀번호가 일치하지 않습니다.');
    }
    if (nextPw.length < 4) {
      return showToast('⚠️ 새 비밀번호는 4자리 이상 입력해주세요.');
    }
    if (nextPw !== changePwForm.confirmPw.trim()) {
      return showToast('⚠️ 새 비밀번호 확인이 일치하지 않습니다.');
    }
    setCodePassword(nextPw);
    setShowChangePwModal(false);
    setChangePwForm({ name: '김영덕', currentPw: '', newPw: '', confirmPw: '' });
    await saveStoreDoc('code_lock_pw', nextPw, '코드 비밀번호가 변경되어 모든 기기에 저장되었습니다!');
  };

  const activeVersionObj = useMemo(
    () => versionHistory.find((v) => v.id === activeVersionId) || versionHistory[0],
    [versionHistory, activeVersionId]
  );
  const APP_VERSION = activeVersionObj?.version || CURRENT_BUILD_VERSION;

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
          env: envRecords.length
        }
      }),
    [APP_VERSION, branchName, userName, activeProjectId, parkingCars.length, violations.length, nightRecords.length, workReqList.length, envRecords.length]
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
        utilityRows
      }),
    [APP_VERSION, branchName, userName, parkingCars, violations, nightRecords, workReqList, envRecords, utilityRows]
  );

  const generatedJsonCode = useMemo(
    () =>
      JSON.stringify(
        {
          meta: { version: APP_VERSION, branchName, userName, exportedAt: getNowDateTimeStr() },
          parkingCars,
          violations,
          nightRecords,
          workReqList,
          envRecords,
          utilityRows
        },
        null,
        2
      ),
    [APP_VERSION, branchName, userName, parkingCars, violations, nightRecords, workReqList, envRecords, utilityRows]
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
    fetch(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(WORKREQ_DIRECT_URL)}`)
      .then((r) => (r.ok ? r.text() : ''))
      .then((txt) => {
        if (active && txt && txt.startsWith('https://tinyurl.com/')) setShortWorkUrl(txt.trim());
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [page, shortWorkUrl, syncPaused]);

// IndexedDB 초기 복원 (bms-check-list와 다른 구 설정 캐시 자동 무시)
  useEffect(() => {
    let mounted = true;
    const initLocal = async () => {
      const targetProjectId = CUSTOM_FIREBASE_CONFIG?.projectId || '';
      if (urlFirebaseConfig && (!targetProjectId || urlFirebaseConfig.projectId === targetProjectId)) {
        await idbSetItem('custom_firebase_config', urlFirebaseConfig);
      } else {
        const savedCfg = await idbGetItem('custom_firebase_config');
        if (savedCfg && targetProjectId && savedCfg.projectId !== targetProjectId) {
          await idbSetItem('custom_firebase_config', null);
        } else if (mounted && !isValidFirebaseConfig(initialFirebaseConfig) && isValidFirebaseConfig(savedCfg)) {
          try {
            const handles = createFirebaseHandles(savedCfg, `bms_custom_${Date.now()}`);
            authRef.current = handles.auth;
            dbRef.current = handles.db;
            setIsFirebaseReal(true);
            setActiveProjectId(savedCfg.projectId);
            setFbRuntimeKey((k) => k + 1);
          } catch (e) {}
        }
      }

      const [savedCars, savedViols, savedNight, savedWr, savedEnv, savedUtil, savedVers, savedUtilBook, savedAlarm, savedCodePw] =
        await Promise.all([
          idbGetItem('parking_registered_cars'),
          idbGetItem('parking_violations'),
          idbGetItem('night_data'),
          idbGetItem('workreq_data'),
          idbGetItem('env_data'),
          idbGetItem('utility_data'),
          idbGetItem('bms_version_history_v1'),
          idbGetItem('utility_book_v2'),
          idbGetItem('night_alarm_config'),
          idbGetItem('code_lock_pw')
        ]);
      // ...기존 복원 코드 바로 아래에 추가:
      const rawSavedUtil = savedUtilBook?.data?.elec ? savedUtilBook.data : savedUtilBook?.elec ? savedUtilBook : null;
      const savedUtilTs = Number(savedUtilBook?.updatedAtMs) || 0;
      if (mounted && rawSavedUtil && (lastUtilityTsRef.current === 0 || savedUtilTs > lastUtilityTsRef.current)) {
        lastUtilityTsRef.current = savedUtilTs;
        setUtilityBook(normalizeUtilityBook(rawSavedUtil));
      }
      if (savedAlarm && typeof savedAlarm === 'object') setNightAlarmConfig(savedAlarm);
      if (typeof savedCodePw === 'string' && savedCodePw.trim()) setCodePassword(savedCodePw);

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
      if (Array.isArray(savedUtil) && savedUtil.length) setUtilityRows(savedUtil);
      if (Array.isArray(savedVers) && savedVers.length) {
        let finalVers = savedVers;
        if (!savedVers.some((v) => v.version === CURRENT_BUILD_VERSION)) {
          const autoUpEntry = {
            id: `ver_${CURRENT_BUILD_VERSION.replace(/[^a-zA-Z0-9]/g, '_')}`,
            version: CURRENT_BUILD_VERSION,
            date: getNowDateTimeStr(),
            author: '김영덕',
            tag: '자동업데이트',
            title: CURRENT_BUILD_TITLE,
            details: `${CURRENT_BUILD_VERSION} 업데이트가 자동 반영되었습니다.`,
            codeTsx: savedVers[0]?.codeTsx || '',
            codeHtml: savedVers[0]?.codeHtml || '',
            configSnapshot: { branchName: '인천점', userName: '김영덕' },
            dataSnapshot: null
          };
          finalVers = [autoUpEntry, ...savedVers];
          await idbSetItem('bms_version_history_v1', finalVers);
        }
        setVersionHistory(finalVers);
        setActiveVersionId(finalVers[0].id);
        setDiffTargetId(finalVers[0].id);
        if (finalVers[1]) setDiffBaseId(finalVers[1].id);
      }
    };
    initLocal();
    return () => {
      mounted = false;
    };
  }, []);

 // Firebase 익명 인증 (실패해도 Firestore 규칙이 열려있으면 연결 진행)
  useEffect(() => {
    if (syncPaused || !isFirebaseReal || !dbRef.current) {
      if (syncPaused) {
        setUser(null);
        setCloudConnected(false);
      }
      setAuthReady(false);
      return;
    }
    const activeAuth = authRef.current;
    if (!activeAuth) {
      setAuthReady(true);
      return;
    }
    let mounted = true;
    const unsub = onAuthStateChanged(activeAuth, (u) => {
      if (!mounted) return;
      setUser(u);
      if (u) {
        setCloudErrorMsg('');
        setAuthReady(true);
      }
    });
    signInAnonymously(activeAuth)
      .then((cred) => {
        if (!mounted) return;
        if (cred?.user) setUser(cred.user);
        setCloudErrorMsg('');
        setAuthReady(true);
      })
      .catch((e) => {
        if (!mounted) return;
        setCloudErrorMsg(formatFirebaseError(e));
        setAuthReady(true);
      });
    return () => {
      mounted = false;
      unsub();
    };
  }, [fbRuntimeKey, isFirebaseReal, syncPaused]);

  // 야간보안 실시간 구독
  useEffect(() => {
    if (syncPaused || !authReady || !isFirebaseReal || !dbRef.current) return;
    const nightColRef = collection(dbRef.current, 'artifacts', APP_ID, 'public', 'data', 'night_records');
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
          if (ch.type === 'added' || ch.type === 'modified') {
            const d = ch.doc.data() || {};
            const id = d.id || ch.doc.id;
            if (!d.deleted && !localRecentNightIdsRef.current.has(id)) hasRemoteUpdate = true;
          }
        });
        if (deletedIds.length) {
          deletedNightIdsRef.current = Array.from(new Set([...deletedNightIdsRef.current, ...deletedIds]));
        }
        setCloudConnected(true);
        setCloudErrorMsg('');
        setNightCloudCount(activeItems.length);
        setNightRecords((prev) => {
          const merged = mergeNightRecords(prev, activeItems, deletedNightIdsRef.current);
          idbSetItem('night_data', { items: merged, deletedIds: deletedNightIdsRef.current, updatedAtMs: Date.now() });
          return merged;
        });
        if (isCloudLoadedRef.current && hasRemoteUpdate) {
          const cfg = nightAlarmRef.current;
          setNightUnreadCount((c) => c + 1);
          if (cfg.enabled && cfg.onRemoteNew) {
            playAlarmChime(cfg.sound, cfg.vibrate);
          }
          showToast('🔔 다른 기기의 야간보안 점검 기록이 반영되었습니다!');
        }
        },
     (err) => {
        setCloudConnected(false);
        setCloudErrorMsg(formatFirebaseError(err));
      }
    );
    return () => unsub();
  }, [authReady, fbRuntimeKey, isFirebaseReal, syncPaused]);

  // 공용 데이터 구독
  useEffect(() => {
    if (syncPaused || !authReady || !isFirebaseReal || !dbRef.current) return; 
    const colRef = collection(dbRef.current, 'artifacts', APP_ID, 'public', 'data', 'bms_cloud_store');
    const unsub = onSnapshot(
      colRef,
      (snap) => {
        snap.docChanges().forEach((ch) => {
          if (ch.type !== 'added' && ch.type !== 'modified') return;
        const id = ch.doc.id;
          const data = ch.doc.data() || {};
          const items = safeParseJson(data.payloadJson);

          if (id === 'utility_book_v2') return; // 아래 수광비 전용 실시간 구독에서 처리

          if (id === 'code_lock_pw') {
            const pwVal = typeof items === 'string' ? items : items?.pw;
            if (typeof pwVal === 'string' && pwVal.trim()) {
              setCodePassword(pwVal.trim());
              idbSetItem('code_lock_pw', pwVal.trim());
            }
            return;
          }

          if (!Array.isArray(items)) return;

       if (id === 'parking_registered_cars') {
            const ts = Number(data.updatedAtMs) || 0;
            if ((items.length > 0 || data.explicitlyCleared) && ts >= lastParkingTsRef.current) {
              lastParkingTsRef.current = ts;
              const sorted = sortParkingCars(items);
              setParkingCars(sorted);
              idbSetItem('parking_registered_cars', { items: sorted, updatedAtMs: ts });
            }
          } else if (id === 'parking_violations') {
            setViolations(items);
            idbSetItem('parking_violations', items);
          } else if (id === 'workreq_data') {
            setWorkReqList(items);
            idbSetItem('workreq_data', items);
          } else if (id === 'env_data') {
            setEnvRecords((prev) => {
              const merged = mergeEnvRecords(prev, items);
              idbSetItem('env_data', merged);
              return merged;
            });
          } else if (id === 'utility_data') {
            setUtilityRows(items);
            idbSetItem('utility_data', items);
          }
        });
        setCloudConnected(true);
        isCloudLoadedRef.current = true;
      },
      (err) => {
        setCloudConnected(false);
        setCloudErrorMsg(formatFirebaseError(err));
      }
    );
    return () => unsub();
  }, [authReady, fbRuntimeKey, isFirebaseReal, syncPaused]);
  // 수광비(utility_book_v2) 전용 실시간 양방향 구독
  useEffect(() => {
    if (syncPaused || !authReady || !isFirebaseReal || !dbRef.current) return;
    const utilDocRef = doc(dbRef.current, 'artifacts', APP_ID, 'public', 'data', 'bms_cloud_store', 'utility_book_v2');
    const unsub = onSnapshot(
      utilDocRef,
      (docSnap) => {
        setCloudConnected(true);
        if (!docSnap.exists()) {
          utilityCloudLoadedRef.current = true;
          return;
        }
        if (docSnap.metadata?.hasPendingWrites) return;
        const data = docSnap.data() || {};
        const parsed = safeParseJson(data.payloadJson);
        const ts = Number(data.updatedAtMs) || 0;
        if (parsed && parsed.elec && ts > lastUtilityTsRef.current) {
          lastUtilityTsRef.current = ts;
          const normalized = normalizeUtilityBook(parsed);
          setUtilityBook(normalized);
          idbSetItem('utility_book_v2', { data: normalized, updatedAtMs: ts });
          setUtilitySyncState('synced');
          if (utilityCloudLoadedRef.current) {
            showToast('🔄 다른 기기의 수광비 자료가 실시간 반영되었습니다!');
          }
        }
        utilityCloudLoadedRef.current = true;
      },
      (err) => {
        setUtilitySyncState('error');
        setCloudErrorMsg(formatFirebaseError(err));
      }
    );
    return () => unsub();
  }, [authReady, fbRuntimeKey, isFirebaseReal, syncPaused]);
  // 미확인 건수(nightUnreadCount) 변경 시 홈 화면 앱 아이콘 우측 상단 숫자 배지 자동 반영
  useEffect(() => {
    const badgeNum = nightAlarmConfig.enabled ? nightUnreadCount : 0;
    syncAppIconBadge(badgeNum, branchName);
  }, [nightUnreadCount, nightAlarmConfig.enabled, branchName]);

  // [알림켬 / 알림끔] 원터치 토글 (아이폰 PWA 배지 권한 요청 포함)
  const handleToggleAppAlarm = async () => {
    if (!nightAlarmConfig.enabled) {
      let perm = notifPermission;
      if (typeof Notification !== 'undefined') {
        try {
          perm = await Notification.requestPermission();
          setNotifPermission(perm);
        } catch (e) {}
      }
      const next = { ...nightAlarmConfig, enabled: true };
      setNightAlarmConfig(next);
      await idbSetItem('night_alarm_config', next);
      await syncAppIconBadge(nightUnreadCount, branchName);
      playAlarmChime(next.sound, next.vibrate);
      if (perm === 'granted') {
        showToast(`🔔 알림켬 완료! 홈 화면 아이콘 배지(${nightUnreadCount})가 활성화되었습니다.`);
      } else {
        showToast('🔔 앱 내 알림이 켜졌습니다. 아이폰은 [홈 화면에 추가] 후 알림 허용 시 아이콘 배지가 표시됩니다.');
      }
    } else {
      const next = { ...nightAlarmConfig, enabled: false };
      setNightAlarmConfig(next);
      await idbSetItem('night_alarm_config', next);
      await syncAppIconBadge(0, branchName);
      showToast('🔕 알림이 꺼지고 앱 아이콘 배지가 해제되었습니다.');
    }
  };
  // 야간보안 정기 알람 체크 (15초마다 현재 HH:MM 확인)
  useEffect(() => {
    if (!nightAlarmConfig.enabled) return;
    const timer = setInterval(() => {
      const nowHM = getCurrentTimeStr();
      const key = `${getTodayIso()}_${nowHM}`;
      if (nightAlarmConfig.times.includes(nowHM) && lastFiredMinuteRef.current !== key) {
        lastFiredMinuteRef.current = key;
        playAlarmChime(nightAlarmConfig.sound, nightAlarmConfig.vibrate);
        setNightUnreadCount((c) => c + 1);
        showToast(`🔔 [${nowHM}] 야간보안 점검 시간입니다!`);
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          new Notification(`(${branchName}) 야간보안 점검 알람`, { body: `${nowHM} 야간보안 순찰 및 결과 등록 시간입니다.` });
        }
      }
    }, 15000);
    return () => clearInterval(timer);
  }, [nightAlarmConfig, branchName]);

  // 담당자 이름이 '김영덕'이 아니면 코드 잠금 자동 활성화
  useEffect(() => {
    if (userName.trim() !== '김영덕' && isCodeUnlocked) {
      setIsCodeUnlocked(false);
      if (studioTab === 'code') setStudioTab('preview');
    }
  }, [userName, isCodeUnlocked, studioTab]);

  // 코드 열람 인증 게이트 헬퍼 (김영덕 + 비밀번호)
  const requireOwnerCodeAuth = (onGranted) => {
    if (isCodeUnlocked && userName.trim() === '김영덕') {
      onGranted();
      return;
    }
    setCodeAuthForm({ name: userName || '김영덕', pw: '' });
    setPendingCodeAction(() => onGranted);
    setShowCodeAuthModal(true);
  };

  // 저장 헬퍼
const saveStoreDoc = async (docId, payload, toastSuccess = '저장 완료!') => {
    const nowMs = Date.now();
    try {
      if (docId === 'parking_registered_cars') {
        lastParkingTsRef.current = nowMs;
        await idbSetItem('parking_registered_cars', { items: payload, updatedAtMs: nowMs });
      } else if (docId === 'utility_book_v2') {
        lastUtilityTsRef.current = nowMs;
        await idbSetItem('utility_book_v2', { data: payload, updatedAtMs: nowMs });
      } else {
        await idbSetItem(docId, payload);
      }
      if (syncPaused) {
        if (toastSuccess) showToast('⏸️ 연동 정지 상태 — 로컬에 안전하게 저장되었습니다.');
        return false;
      }
      if (isFirebaseReal && !user && authRef.current && !authRef.current.currentUser) {
        await signInAnonymously(authRef.current).catch(() => null);
      }
      if (isFirebaseReal && dbRef.current) {
        await setDoc(doc(dbRef.current, 'artifacts', APP_ID, 'public', 'data', 'bms_cloud_store', docId), {
          payloadJson: JSON.stringify(payload),
          updatedAtMs: nowMs,
          explicitlyCleared: Array.isArray(payload) && payload.length === 0
        });
        setCloudConnected(true);
        setCloudErrorMsg('');
        if (toastSuccess) showToast(`✅ ${toastSuccess}`);
        return true;
      }
      if (toastSuccess) showToast(`✅ ${toastSuccess} (로컬 보관)`);
      return false;
    } catch (e) {
      const errMsg = formatFirebaseError(e);
      setCloudErrorMsg(errMsg);
      if (toastSuccess) showToast(`⚠️ 클라우드 저장 실패: ${errMsg}`);
      return false;
    }
  };

  // 수광비 클라우드 수동/자동 불러오기
  const syncUtilityFromCloud = async (showFeedback = false) => {
    if (syncPaused) {
      if (showFeedback) showToast('⏸️ 현재 자동연동 정지 상태입니다.');
      return;
    }
    try {
      if (isFirebaseReal && !user && authRef.current && !authRef.current.currentUser) {
        await signInAnonymously(authRef.current).catch(() => null);
      }
      if (!isFirebaseReal || !dbRef.current) {
        if (showFeedback) showToast(`⚠️ 클라우드 미연결: ${cloudErrorMsg || '서버설정을 확인해주세요.'}`);
        return;
      }
      const snap = await getDoc(doc(dbRef.current, 'artifacts', APP_ID, 'public', 'data', 'bms_cloud_store', 'utility_book_v2'));
      setCloudConnected(true);
      if (!snap.exists()) {
        if (showFeedback) showToast('ℹ️ 클라우드에 저장된 수광비 자료가 아직 없습니다. [클라우드저장]을 먼저 눌러주세요.');
        return;
      }
      const data = snap.data() || {};
      const parsed = safeParseJson(data.payloadJson);
      const ts = Number(data.updatedAtMs) || Date.now();
      if (parsed && parsed.elec && (showFeedback || ts > lastUtilityTsRef.current)) {
        lastUtilityTsRef.current = ts;
        const normalized = normalizeUtilityBook(parsed);
        setUtilityBook(normalized);
        await idbSetItem('utility_book_v2', { data: normalized, updatedAtMs: ts });
        setUtilitySyncState('synced');
        if (showFeedback) showToast('✅ 최신 수광비 자료를 클라우드에서 불러왔습니다!');
      } else if (showFeedback) {
        showToast('✅ 이미 최신 수광비 자료입니다.');
      }
    } catch (e) {
      const errMsg = formatFirebaseError(e);
      setUtilitySyncState('error');
      setCloudErrorMsg(errMsg);
      if (showFeedback) showToast(`⚠️ 수광비 동기화 오류: ${errMsg}`);
    }
  };

  // 수광비 수정 즉시 로컬 저장 + 자동 클라우드 업로드 (입력 0.7초 디바운스 / 붙여넣기 즉시)
  const commitUtilityBook = (nextBook, { immediate = false, toastMsg = '' } = {}) => {
    const normalized = normalizeUtilityBook(nextBook);
    const nowMs = Date.now();
    lastUtilityTsRef.current = nowMs;
    setUtilityBook(normalized);
    idbSetItem('utility_book_v2', { data: normalized, updatedAtMs: nowMs });

    if (utilityAutoSaveTimerRef.current) {
      clearTimeout(utilityAutoSaveTimerRef.current);
      utilityAutoSaveTimerRef.current = null;
    }

    const pushToCloud = async () => {
      setUtilitySyncState('saving');
      const ok = await saveStoreDoc('utility_book_v2', normalized, toastMsg);
      setUtilitySyncState(ok ? 'synced' : syncPaused ? '' : 'error');
    };

    if (immediate) {
      pushToCloud();
    } else {
      setUtilitySyncState('saving');
      utilityAutoSaveTimerRef.current = setTimeout(() => {
        pushToCloud();
      }, 700);
    }
  };

  // 수광비 화면(21P~28P) 진입 및 모바일 앱 복귀 시 최신 자료 자동 동기화
  useEffect(() => {
    if (syncPaused || !authReady || !isFirebaseReal || page < 21 || page > 28) return;
    syncUtilityFromCloud(false);
    const handleVisible = () => {
      if (document.visibilityState === 'visible') syncUtilityFromCloud(false);
    };
    document.addEventListener('visibilitychange', handleVisible);
    return () => document.removeEventListener('visibilitychange', handleVisible);
  }, [page, authReady, isFirebaseReal, syncPaused]);

  const saveSingleNightToCloud = async (rec) => {
    if (syncPaused) return { ok: false, reason: 'paused' };
    const clean = {
      id: String(rec.id || generateId('night')),
      floor: String(rec.floor || ''),
      brandName: String(rec.brandName || ''),
      issue: String(rec.issue || ''),
      resolution: String(rec.resolution || ''),
      beforePhoto: String(rec.beforePhoto || ''),
      afterPhoto: String(rec.afterPhoto || ''),
      date: String(rec.date || getTodayIso()),
      time: String(rec.time || getCurrentTimeStr()),
      author: String(rec.author || userName || ''),
      branch: String(rec.branch || branchName || ''),
      itemUpdatedAt: Number(rec.itemUpdatedAt) || Date.now(),
      deleted: false
    };
    localRecentNightIdsRef.current.add(clean.id);
    setTimeout(() => localRecentNightIdsRef.current.delete(clean.id), 6000);
    try {
      if (isFirebaseReal && !user && authRef.current && !authRef.current.currentUser) {
        await signInAnonymously(authRef.current).catch(() => null);
      }
      if (!isFirebaseReal || !dbRef.current) return { ok: false, reason: 'Firebase 미초기화' };
      await setDoc(doc(dbRef.current, 'artifacts', APP_ID, 'public', 'data', 'night_records', clean.id), clean);
      setCloudConnected(true);
      setCloudErrorMsg('');
      return { ok: true };
    } catch (e) {
      const errMsg = formatFirebaseError(e);
      setCloudErrorMsg(errMsg);
      return { ok: false, reason: errMsg };
    }
  };

  const syncNightFromCloud = async (showFeedback = false) => {
    if (syncPaused) {
      if (showFeedback) showToast('⏸️ 현재 자동연동 정지 상태입니다.');
      return;
    }
    try {
      if (isFirebaseReal && !user && authRef.current && !authRef.current.currentUser) {
        await signInAnonymously(authRef.current).catch(() => null);
      }
      if (!isFirebaseReal || !dbRef.current) {
        if (showFeedback) showToast(`⚠️ 클라우드 미연결: ${cloudErrorMsg || '서버설정을 확인해주세요.'}`);
        return;
      }
      const snap = await getDocs(collection(dbRef.current, 'artifacts', APP_ID, 'public', 'data', 'night_records'));
      const activeItems = [];
      const deletedIds = [];
      const remoteAllIds = new Set();
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (!d) return;
        const id = d.id || docSnap.id;
        remoteAllIds.add(id);
        if (d.deleted) deletedIds.push(id);
        else activeItems.push({ ...d, id });
      });
      if (deletedIds.length) {
        deletedNightIdsRef.current = Array.from(new Set([...deletedNightIdsRef.current, ...deletedIds]));
      }

      // 이 기기에만 로컬 저장되어 미전송된 기록이 있으면 클라우드로 자동 업로드
      const unsyncedLocals = nightRecords.filter(
        (r) => r?.id && r.id !== DEFAULT_NIGHT_RECORD.id && !remoteAllIds.has(r.id) && !deletedNightIdsRef.current.includes(r.id)
      );
      let uploadedCnt = 0;
      for (const localRec of unsyncedLocals) {
        const up = await saveSingleNightToCloud(localRec);
        if (up.ok) {
          uploadedCnt++;
          activeItems.push(localRec);
        }
      }

      setCloudConnected(true);
      setCloudErrorMsg('');
      setNightCloudCount(activeItems.length);
      setNightRecords((prev) => {
        const merged = mergeNightRecords(prev, activeItems, deletedNightIdsRef.current);
        idbSetItem('night_data', { items: merged, deletedIds: deletedNightIdsRef.current, updatedAtMs: Date.now() });
        return merged;
      });
      if (showFeedback) {
        showToast(
          uploadedCnt > 0
            ? `✅ 미전송 ${uploadedCnt}건 업로드 및 총 ${activeItems.length}건 동기화 완료!`
            : `✅ 클라우드 점검기록 ${activeItems.length}건을 불러왔습니다!`
        );
      }
    } catch (e) {
      const errMsg = formatFirebaseError(e);
      setCloudConnected(false);
      setCloudErrorMsg(errMsg);
      if (showFeedback) showToast(`⚠️ 클라우드 오류: ${errMsg}`);
    }
  };

  const deleteNightIdsFromCloud = async (ids) => {
    const targets = toArray(ids).filter(Boolean);
    if (!targets.length) return;
    deletedNightIdsRef.current = Array.from(new Set([...deletedNightIdsRef.current, ...targets]));
    if (syncPaused) return;
    if (!isFirebaseReal || !dbRef.current) return;
    const nowMs = Date.now();
    await Promise.all(
      targets.map((id) =>
        setDoc(doc(dbRef.current, 'artifacts', APP_ID, 'public', 'data', 'night_records', id), { id, deleted: true, itemUpdatedAt: nowMs }, { merge: true }).catch(() => {})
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
      idbSetItem('night_data', { items: next, deletedIds: deletedNightIdsRef.current, updatedAtMs: nowMs });
      return next;
    });
    if (syncNow && updatedTarget) {
      saveSingleNightToCloud(updatedTarget).then((res) => {
        if (res.ok) showToast('✅ 수정 내용이 실시간 공유되었습니다!');
      });
    }
  };

  // ============================================================================
  // 7. 버전 히스토리 관리 액션 (생성 / 복원 / 삭제 / 백업 불러오기)
  // ============================================================================
  const persistVersionHistory = async (nextList) => {
    setVersionHistory(nextList);
    await idbSetItem('bms_version_history_v1', nextList);
  };

  const openCreateVersionModal = () => {
    setNewVerForm({
      version: suggestNextVersion(APP_VERSION),
      tag: isCodeDirty ? '코드수정' : '기능추가',
      title: '',
      details: ''
    });
    setShowNewVersionModal(true);
  };

  const handleSaveNewVersion = async () => {
    const verStr = newVerForm.version.trim() || suggestNextVersion(APP_VERSION);
    const newId = generateId('ver');
    const newEntry = {
      id: newId,
      version: verStr,
      date: getNowDateTimeStr(),
      author: userName || '관리자',
      tag: newVerForm.tag || '백업',
      title: newVerForm.title.trim() || `${verStr} 스냅샷 저장`,
      details: newVerForm.details.trim() || '현재 코드 및 시설관리 운영 데이터 스냅샷이 저장되었습니다.',
      codeTsx: customTsxCode || generatedTsxCode,
      codeHtml: customHtmlCode || generatedHtmlCode,
      configSnapshot: { branchName, userName },
      dataSnapshot: { parkingCars, violations, nightRecords, workReqList, envRecords, utilityRows }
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
      id: generateId('ver_auto'),
      version: `${APP_VERSION}-auto`,
      date: getNowDateTimeStr(),
      author: userName || '시스템',
      tag: '자동백업',
      title: `[자동백업] ${rollbackTarget.version} 복원 직전 상태`,
      details: `${rollbackTarget.version} 복원 전 현재 상태를 자동 보관했습니다.`,
      codeTsx: customTsxCode || generatedTsxCode,
      codeHtml: customHtmlCode || generatedHtmlCode,
      configSnapshot: { branchName, userName },
      dataSnapshot: { parkingCars, violations, nightRecords, workReqList, envRecords, utilityRows }
    };
    await persistVersionHistory([safetyBackup, ...versionHistory]);

    if (rollbackTarget.codeTsx) setCustomTsxCode(rollbackTarget.codeTsx);
    if (rollbackTarget.codeHtml) setCustomHtmlCode(rollbackTarget.codeHtml);
    if (rollbackTarget.configSnapshot?.branchName) setBranchName(rollbackTarget.configSnapshot.branchName);
    if (rollbackTarget.configSnapshot?.userName) setUserName(rollbackTarget.configSnapshot.userName);
    setIsCodeDirty(true);

    if (restoreWithData && rollbackTarget.dataSnapshot) {
      const ds = rollbackTarget.dataSnapshot;
      if (Array.isArray(ds.parkingCars)) {
        setParkingCars(sortParkingCars(ds.parkingCars));
        await idbSetItem('parking_registered_cars', { items: ds.parkingCars, updatedAtMs: Date.now() });
      }
      if (Array.isArray(ds.violations)) {
        setViolations(ds.violations);
        await idbSetItem('parking_violations', ds.violations);
      }
      if (Array.isArray(ds.nightRecords)) {
        setNightRecords(ds.nightRecords);
        await idbSetItem('night_data', { items: ds.nightRecords, deletedIds: [], updatedAtMs: Date.now() });
      }
      if (Array.isArray(ds.workReqList)) {
        setWorkReqList(ds.workReqList);
        await idbSetItem('workreq_data', ds.workReqList);
      }
      if (Array.isArray(ds.envRecords)) {
        setEnvRecords(ds.envRecords);
        await idbSetItem('env_data', ds.envRecords);
      }
      if (Array.isArray(ds.utilityRows)) {
        setUtilityRows(ds.utilityRows);
        await idbSetItem('utility_data', ds.utilityRows);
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
      showToast('최소 1개의 버전은 유지되어야 합니다.');
      setDeleteVerTarget(null);
      return;
    }
    const next = versionHistory.filter((v) => v.id !== deleteVerTarget.id);
    await persistVersionHistory(next);
    if (activeVersionId === deleteVerTarget.id) setActiveVersionId(next[0].id);
    if (diffBaseId === deleteVerTarget.id) setDiffBaseId(next[next.length - 1].id);
    if (diffTargetId === deleteVerTarget.id) setDiffTargetId(next[0].id);
    setDeleteVerTarget(null);
    showToast('선택한 버전이 삭제되었습니다.');
  };

  const handleApplyEditedJson = async () => {
    const parsed = safeParseJson(customJsonCode);
    if (!parsed || typeof parsed !== 'object') {
      showToast('⚠️ 올바른 JSON 형식이 아닙니다.');
      return;
    }
    if (parsed.meta?.branchName) setBranchName(parsed.meta.branchName);
    if (parsed.meta?.userName) setUserName(parsed.meta.userName);
    if (Array.isArray(parsed.parkingCars)) setParkingCars(sortParkingCars(parsed.parkingCars));
    if (Array.isArray(parsed.violations)) setViolations(parsed.violations);
    if (Array.isArray(parsed.nightRecords)) setNightRecords(parsed.nightRecords);
    if (Array.isArray(parsed.workReqList)) setWorkReqList(parsed.workReqList);
    if (Array.isArray(parsed.envRecords)) setEnvRecords(parsed.envRecords);
    if (Array.isArray(parsed.utilityRows)) setUtilityRows(parsed.utilityRows);
    setIsCodeDirty(false);
    showToast('✅ 수정된 JSON 데이터가 실시간 앱에 반영되었습니다!');
  };

  const handleImportBackupFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const parsed = safeParseJson(String(ev?.target?.result || ''));
      if (!parsed) {
        showToast('⚠️ 유효한 백업 JSON 파일이 아닙니다.');
        return;
      }
      if (parsed.meta?.branchName) setBranchName(parsed.meta.branchName);
      if (parsed.meta?.userName) setUserName(parsed.meta.userName);
      if (Array.isArray(parsed.parkingCars)) setParkingCars(sortParkingCars(parsed.parkingCars));
      if (Array.isArray(parsed.violations)) setViolations(parsed.violations);
      if (Array.isArray(parsed.nightRecords)) setNightRecords(parsed.nightRecords);
      if (Array.isArray(parsed.workReqList)) setWorkReqList(parsed.workReqList);
      if (Array.isArray(parsed.envRecords)) setEnvRecords(parsed.envRecords);
      if (Array.isArray(parsed.utilityRows)) setUtilityRows(parsed.utilityRows);
      if (Array.isArray(parsed.versionHistory) && parsed.versionHistory.length) {
        await persistVersionHistory(parsed.versionHistory);
        setActiveVersionId(parsed.versionHistory[0].id);
      }
      showToast('✅ 백업 파일(데이터+버전히스토리) 복원 완료!');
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
      await idbSetItem('custom_firebase_config', null);
    }
    setPage(1);
    showToast(clearData ? '✅ 전체 초기화 완료!' : '✅ 자동연동 정지(안전모드) 전환 완료!');
  };

  const STEP_PAGES = [
    { step: '0단계', label: '로그인/서버설정', p: 1 },
    { step: '홈', label: '시설관리 항목', p: 2 },
    { step: '1-1', label: '주차등록', p: 4 },
    { step: '1-2', label: '주차적발(B2~B4)', p: 5 },
    { step: '2-1', label: '야간보안 층선택', p: 10 },
    { step: '2-2', label: '야간보안 등록', p: 11 },
    { step: '2-3', label: '보안점검 결과표', p: 12 },
    { step: '3-1', label: '작업신청서 QR', p: 13 },
    { step: '3-2', label: '작업신청서 작성', p: 14 },
    { step: '3-3', label: '관리자 7열 목록', p: 15 },
    { step: '3-4', label: '작업신청서 출력용', p: 16 },
    { step: '4-0', label: '환경개선 메뉴', p: 17 },
    { step: '4-1', label: '환경 사전(AS-IS)', p: 18 },
    { step: '4-2', label: '환경 결과(TO-BE)', p: 19 },
    { step: '4-3', label: '환경 결과보고', p: 20 },
    { step: '5-0', label: '수광비 종류', p: 21 },
    { step: '5-1', label: '수광비(전기)', p: 22 },
    { step: '5-2', label: '수광비(냉온수기)', p: 23 },
    { step: '5-3', label: '수광비(가스)', p: 24 },
    { step: '5-4', label: '수광비(상하수도)', p: 25 },
    { step: '5-5', label: '수광비 분석(1)', p: 26 },
    { step: '5-6', label: '수광비 분석(2)', p: 27 },
    { step: '5-7', label: '수광비 분석(3) 그래프', p: 28 }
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
  // 8. 시설관리 앱 내부 페이지 렌더러 (오프닝 + 1P ~ 28P)
  // ============================================================================
  const renderFacilitiesAppPage = () => {
    // --- OPENING: 첫 페이지 오프닝 화면 ---
    if (showOpening) {
      const widthClass =
        previewDevice === 'mobile' ? 'max-w-[390px]' : previewDevice === 'tablet' ? 'max-w-[660px]' : 'max-w-2xl';
      return (
        <div className="w-full flex items-start justify-center p-2 sm:p-4 pb-10 notranslate" translate="no">
          <div
            onClick={() => setShowOpening(false)}
            className={`relative w-full ${widthClass} bg-[#0c192c] rounded-[34px] overflow-hidden shadow-2xl border-4 border-slate-200 min-h-[640px] flex flex-col items-center justify-center cursor-pointer select-none`}
          >
            <img
              src="/오프닝.png"
              alt="이랜드 시설관리 오프닝"
              className="w-full h-full min-h-[640px] object-cover"
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowOpening(false);
              }}
              className="absolute bottom-4 right-4 bg-slate-900/75 hover:bg-slate-900 text-white/95 border border-white/25 text-[11px] font-black px-3 py-1.5 rounded-full backdrop-blur-sm"
            >
              바로 시작 →
            </button>
          </div>
        </div>
      );
    }

    // --- PAGE 1: 로그인 / 접속 화면 ---
    if (page === 1) {
      return (
        <PageShell deviceMode={previewDevice}>
<div className="relative bg-[#1f497d] text-white text-2xl font-black py-4 rounded-2xl text-center mb-4 shadow">
            <span>시설관리 시스템</span>
            <button
              type="button"
              onClick={() => setShowOpening(true)}
              className="absolute right-3 top-1/2 -translate-y-1/2 bg-white/15 hover:bg-white/25 text-white text-[10px] font-black px-2 py-1 rounded-lg"
            >
              오프닝
            </button>
          </div>
          <div className="space-y-3.5 mb-auto">
            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">지점명</label>
              <input type="text" value={branchName} onChange={(e) => setBranchName(e.target.value)} placeholder="예: 인천점" className="w-full border-2 border-slate-300 rounded-2xl px-4 py-2.5 text-base font-black text-slate-900 bg-slate-50 focus:outline-none focus:border-blue-600" />
            </div>
            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">담당자 성명</label>
              <input type="text" value={userName} onChange={(e) => setUserName(e.target.value)} placeholder="성명을 입력하세요" className="w-full border-2 border-slate-300 rounded-2xl px-4 py-2.5 text-base font-black text-slate-900 bg-slate-50 focus:outline-none focus:border-blue-600" />
            </div>
            <div className={`rounded-3xl p-3.5 border-2 ${syncPaused ? 'bg-slate-100 border-slate-400' : isFirebaseReal && (user || cloudConnected) ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-300'}`}>
              <div className="flex items-center justify-between gap-2">
                {/* 좌측 연결 상태 안내 */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 font-black text-xs text-emerald-900">
                    <Cloud className="w-4 h-4 shrink-0 text-emerald-700" />
                    <span className="truncate">
                      {syncPaused ? '자동연동 정지(안전모드)' : isFirebaseReal && (user || cloudConnected) ? 'Firebase: 실시간 연결됨' : '로컬모드 (기기저장)'}
                    </span>
                  </div>
                  <p className="text-[11px] font-bold mt-1 text-emerald-800/90 leading-snug">
                    {syncPaused
                      ? '백그라운드 통신이 정지된 안전 상태입니다.'
                      : isFirebaseReal && (user || cloudConnected)
                      ? '여러 기기의 시설점검과 알림이 실시간 공유됩니다.'
                      : '서버설정 연결 시 여러 기기에 실시간 공유됩니다.'}
                  </p>
                </div>

                {/* 우측 3버튼: 알림켬 / 앱공유 / 설정 */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleToggleAppAlarm}
                    className={`relative w-12 h-14 rounded-2xl flex flex-col items-center justify-center gap-0.5 font-black text-[10px] shadow-sm transition active:scale-95 ${
                      nightAlarmConfig.enabled
                        ? 'bg-[#2952ff] text-white'
                        : 'bg-white border-2 border-slate-300 text-slate-600'
                    }`}
                  >
                    {nightAlarmConfig.enabled ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
                    <span>{nightAlarmConfig.enabled ? '알림켬' : '알림끔'}</span>
                    {nightAlarmConfig.enabled && nightUnreadCount > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-black flex items-center justify-center border-2 border-white shadow">
                        {nightUnreadCount}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowAppShareModal(true)}
                    className="w-12 h-14 rounded-2xl bg-white border-2 border-emerald-300 text-emerald-900 flex flex-col items-center justify-center gap-0.5 font-black text-[10px] shadow-sm active:scale-95"
                  >
                    <QrCode className="w-4 h-4 text-emerald-700" />
                    <span>앱공유</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowFirebaseSetupModal(true)}
                    className="w-11 h-14 rounded-2xl bg-white border-2 border-emerald-300 text-emerald-900 flex flex-col items-center justify-center gap-0.5 font-black text-[10px] shadow-sm active:scale-95"
                  >
                    <Settings className="w-4 h-4 text-emerald-700" />
                    <span>설정</span>
                  </button>
                </div>
              </div>

              {cloudErrorMsg && <div className="mt-1.5 text-[10px] font-bold text-red-600">{cloudErrorMsg}</div>}
              <div className="mt-2.5 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowAlarmModal(true)}
                  className="flex-1 py-1.5 rounded-xl text-[11px] font-black bg-white border border-emerald-300 text-emerald-900 flex items-center justify-center gap-1"
                >
                  <BellRing className="w-3.5 h-3.5 text-blue-600" />알람시간 ({nightAlarmConfig.times.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSyncPaused((v) => !v);
                    showToast(!syncPaused ? '⏸️ 자동연동을 정지했습니다.' : '▶️ 실시간 연동을 재개합니다.');
                  }}
                  className={`flex-1 py-1.5 rounded-xl text-[11px] font-black text-white flex items-center justify-center gap-1 ${syncPaused ? 'bg-emerald-600' : 'bg-slate-700'}`}
                >
                  {syncPaused ? <PlayCircle className="w-3.5 h-3.5" /> : <PauseCircle className="w-3.5 h-3.5" />}
                  {syncPaused ? '연동 재개' : '연동 정지'}
                </button>
                <button type="button" onClick={() => setShowStepInspector(true)} className="px-2.5 py-1.5 rounded-xl text-[11px] font-black bg-blue-600 text-white flex items-center justify-center gap-1">
                  <Wrench className="w-3.5 h-3.5" />점검
                </button>
              </div>
            </div>
          </div>

          <button type="button" onClick={() => setPage(2)} className="mt-5 w-full bg-[#2952ff] hover:bg-blue-700 text-white font-black py-4 rounded-2xl text-xl shadow-lg active:scale-95 transition">
            접속하기 →
          </button>
          <button type="button" onClick={() => setShowResetModal(true)} className="mt-2 w-full bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 font-black py-2 rounded-2xl text-xs flex items-center justify-center gap-1.5">
            <RefreshCw className="w-3.5 h-3.5" />오류 시 정지하고 다시 셋팅하기
          </button>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 2: 시설관리 항목 ---
    if (page === 2) {
      const menus = [
        { id: 1, label: '1. 주차관리(일)', icon: '🚗', target: 4 },
        { id: 2, label: '2. 야간보안 점검 결과(일)', icon: '🛡️', target: 10 },
        { id: 3, label: '3. 작업신청서(일)', icon: '📋', target: 13 },
        { id: 4, label: '4. 환경개선(월)', icon: '🌿', target: 17 },
        { id: 5, label: '5. 수도광열비 현황(월)', icon: '⚡', target: 21 }
      ];
      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#dc2626] text-white text-2xl font-black py-4 rounded-2xl text-center mb-5 shadow">시설관리 항목</div>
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
                    active ? 'bg-[#2c4a7c] text-white border-[#1e3a6d] shadow-md' : 'bg-slate-100 text-slate-800 border-slate-200 hover:bg-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${active ? 'border-white' : 'border-slate-500'}`}>
                      {active && <span className="w-2.5 h-2.5 rounded-full bg-white" />}
                    </span>
                    <span>{m.label}</span>
                  </div>
                 <div className="flex items-center gap-1.5">
                    {m.id === 2 && nightAlarmConfig.enabled && nightUnreadCount > 0 && (
                      <span className="min-w-[24px] h-6 px-1.5 rounded-full bg-red-600 text-white text-xs font-black flex items-center justify-center shadow">
                        {nightUnreadCount}
                      </span>
                    )}
                    <span className="text-xl">{m.icon}</span>
                  </div>
                </button>
              );
            })}
          </div>
          <div className="mt-6 flex gap-3">
            <button type="button" onClick={() => setPage(1)} className="flex-[0.42] bg-slate-300 text-slate-900 font-black py-4 rounded-2xl text-lg">←이전</button>
            <button type="button" onClick={() => { const f = menus.find((m) => m.id === selectedMenu); if (f) setPage(f.target); }} className="flex-1 bg-[#2952ff] text-white font-black py-4 rounded-2xl text-xl shadow-lg">다음 →</button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 4: 주차등록 ---
    if (page === 4) {
      const handleBulkAddCars = async () => {
        const lines = bulkCarText.split(/\n+/).map((s) => s.trim()).filter(Boolean);
        if (!lines.length) return showToast('차량번호와 브랜드명을 입력해주세요.');
        const parsed = lines
          .map((line) => {
            const m = line.match(/([0-9]{2,3}[가-힣][0-9]{4})\s*(.*)/);
            if (m) return { id: generateId('car'), plate: m[1], brand: m[2].trim() };
            const parts = line.split(/\s+/);
            return { id: generateId('car'), plate: parts[0], brand: parts.slice(1).join(' ') };
          })
          .filter((x) => x.plate);
        const merged = sortParkingCars([...parkingCars, ...parsed]);
        setParkingCars(merged);
        setBulkCarText('');
        await saveStoreDoc('parking_registered_cars', merged, `차량 ${parsed.length}대 등록 완료!`);
      };

      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#1f497d] text-white px-4 py-3 rounded-2xl flex items-center justify-between mb-3 shadow">
            <span className="text-2xl font-black">주차등록</span>
            <button type="button" onClick={() => saveStoreDoc('parking_registered_cars', parkingCars, '주차등록 목록 저장 완료!')} className="bg-purple-600 text-white font-black text-xs px-3 py-2 rounded-xl flex items-center gap-1 shadow">
              <Save className="w-3.5 h-3.5" />저장
            </button>
          </div>
          <button type="button" onClick={handleBulkAddCars} className="w-full bg-[#334155] text-white font-black py-3 rounded-2xl text-sm mb-2 shadow">📄 차량번호 브랜드명 넣기</button>
          <div className="grid grid-cols-2 gap-2 mb-2">
            <button type="button" onClick={handleBulkAddCars} className="bg-slate-100 border border-slate-300 text-slate-900 font-black py-2 rounded-2xl text-sm">+추가</button>
            <button
              type="button"
              onClick={async () => {
                if (!checkedCarIds.length) return showToast('삭제할 차량을 체크해주세요.');
                const next = parkingCars.filter((c) => !checkedCarIds.includes(c.id));
                setParkingCars(next);
                setCheckedCarIds([]);
                await saveStoreDoc('parking_registered_cars', next, '선택 차량 삭제 완료');
              }}
              className="bg-slate-100 border-2 border-slate-800 text-slate-900 font-black py-2 rounded-2xl text-sm"
            >
              삭제
            </button>
          </div>
          <textarea rows={3} value={bulkCarText} onChange={(e) => setBulkCarText(e.target.value)} placeholder={'예) 08루4071 2F 마인드브릿지\n238가5908 4F 모스코나'} className="w-full border-4 border-slate-200 rounded-2xl p-2.5 text-xs font-bold mb-2.5 focus:outline-none focus:border-blue-500" />
          <div className="flex-1 overflow-y-auto border-2 border-slate-200 rounded-2xl mb-3 max-h-60">
            <table className="w-full text-xs">
              <thead className="bg-slate-100 sticky top-0 border-b">
                <tr><th className="py-2 w-10">선택</th><th className="py-2">차량번호</th><th className="py-2">브랜드명</th></tr>
              </thead>
              <tbody>
                {parkingCars.map((car) => (
                  <tr key={car.id} className="border-b border-slate-100">
                    <td className="py-2 text-center">
                      <input type="checkbox" checked={checkedCarIds.includes(car.id)} onChange={(e) => setCheckedCarIds((p) => (e.target.checked ? [...p, car.id] : p.filter((id) => id !== car.id)))} className="w-4 h-4 accent-blue-600" />
                    </td>
                    <td className="py-2 text-center font-black">{car.plate}</td>
                    <td className="py-2 text-center font-bold text-slate-700">{car.brand}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => setPage(2)} className="flex-[0.42] bg-slate-300 text-slate-900 font-black py-3.5 rounded-2xl text-lg">←이전</button>
            <button type="button" onClick={() => setPage(5)} className="flex-1 bg-[#2952ff] text-white font-black py-3.5 rounded-2xl text-xl shadow-lg">다음 →</button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 5: 주차적발 ---
    if (page === 5) {
      const floorViolations = violations.filter((v) => v.floor === parkingFloorTab);
      const exportParkingReport = (mode) => {
        const rowsHtml = violations
          .map((v, i) => `<tr><td>${i + 1}</td><td>${v.floor}</td><td><b>${v.plate}</b></td><td>${v.brand}</td><td>${v.photo ? `<img src="${v.photo}" width="110" height="72"/>` : '-'}</td><td>${formatShortDate(v.date)}<br/>${v.time}</td></tr>`)
          .join('');
        exportHtmlReport(mode, `주차적발_현황_${getTodayIso()}.html`, `(${branchName}) 주차적발 현황`, `<h2>(${branchName}) 주차적발 현황</h2><table><thead><tr><th>NO</th><th>층</th><th>차량번호</th><th>브랜드명</th><th>사진</th><th>시간</th></tr></thead><tbody>${rowsHtml}</tbody></table>`);
      };

      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#1f497d] text-white px-4 py-3 rounded-2xl flex items-center justify-between mb-3 shadow">
            <span className="text-xl font-black">주차적발 ({parkingFloorTab})</span>
            <button type="button" onClick={() => setPlateModal({ open: true, editId: null, rawPhoto: '', plate: '', brand: '', floor: parkingFloorTab, zoom: 1, offsetX: 0, offsetY: 0 })} className="bg-emerald-500 text-white font-black text-xs px-3 py-2 rounded-xl shadow">
              + 항목추가
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2 mb-3">
            {['B2', 'B3', 'B4'].map((fl) => (
              <button key={fl} type="button" onClick={() => setParkingFloorTab(fl)} className={`py-2.5 rounded-xl font-black text-sm border-2 ${parkingFloorTab === fl ? 'bg-[#2952ff] text-white border-[#2952ff]' : 'bg-slate-100 text-slate-800 border-slate-200'}`}>
                {fl} ({violations.filter((v) => v.floor === fl).length})
              </button>
            ))}
          </div>
          <div className="flex-1 overflow-y-auto space-y-2 mb-3 max-h-72">
            {!floorViolations.length ? (
              <div className="border-2 border-dashed border-slate-200 rounded-2xl py-12 text-center text-xs font-bold text-slate-400">
                {parkingFloorTab} 적발 내역이 없습니다. [+ 항목추가]를 눌러 등록하세요.
              </div>
            ) : (
              floorViolations.map((v) => (
                <div key={v.id} className="border-2 border-slate-200 rounded-2xl p-2.5 flex items-center gap-2.5 bg-slate-50">
                  <div onClick={() => setPlateModal({ open: true, editId: v.id, rawPhoto: v.photo || '', plate: v.plate, brand: v.brand, floor: v.floor, zoom: 1, offsetX: 0, offsetY: 0 })} className="w-20 h-14 rounded-xl bg-slate-200 overflow-hidden shrink-0 cursor-pointer flex items-center justify-center text-[10px] font-bold text-slate-500">
                    {v.photo ? <img src={v.photo} alt={v.plate} className="w-full h-full object-cover" /> : '사진추가'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-black text-sm">{v.plate}</div>
                    <div className="text-xs font-bold text-blue-700 truncate">{v.brand}</div>
                    <div className="text-[10px] text-slate-500">{v.date} {v.time}</div>
                  </div>
                  <button type="button" onClick={async () => { const next = violations.filter((x) => x.id !== v.id); setViolations(next); await saveStoreDoc('parking_violations', next, '적발 항목 삭제 완료'); }} className="px-2 py-1.5 rounded-lg bg-red-100 text-red-700 font-black text-xs">삭제</button>
                </div>
              ))
            )}
          </div>
          <div className="grid grid-cols-4 gap-1.5 mb-2.5">
            <button type="button" onClick={() => exportParkingReport('share')} className="bg-amber-300 text-slate-900 font-black py-2 rounded-xl text-[11px]">공유(.html)</button>
            <button type="button" onClick={() => exportParkingReport('download')} className="bg-emerald-600 text-white font-black py-2 rounded-xl text-[11px]">html다운</button>
            <button type="button" onClick={() => exportParkingReport('pdf')} className="bg-red-600 text-white font-black py-2 rounded-xl text-[11px]">PDF다운</button>
            <button type="button" onClick={() => exportParkingReport('print')} className="bg-sky-500 text-white font-black py-2 rounded-xl text-[11px]">인쇄</button>
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => setPage(4)} className="flex-[0.42] bg-slate-300 text-slate-900 font-black py-3.5 rounded-2xl text-lg">←이전</button>
            <button type="button" onClick={() => setPage(2)} className="flex-1 bg-[#2952ff] text-white font-black py-3.5 rounded-2xl text-xl shadow-lg">홈화면 →</button>
          </div>
          {renderFooterBar()}

          {plateModal.open && (
            <div className="fixed inset-0 z-[9998] bg-black/80 flex items-center justify-center p-4">
              <div className="w-full max-w-sm bg-white rounded-3xl p-4 space-y-2.5 shadow-2xl">
                <div className="bg-[#1f497d] text-white font-black py-2 px-4 rounded-xl text-center text-sm">📷 차량번호 촬영 · 확대/축소 · 이동</div>
                <div className="relative h-40 bg-slate-900 rounded-2xl overflow-hidden flex items-center justify-center">
                  {plateModal.rawPhoto ? (
                    <img src={plateModal.rawPhoto} alt="차량" style={{ transform: `translate(${plateModal.offsetX}px, ${plateModal.offsetY}px) scale(${plateModal.zoom})` }} className="max-w-full max-h-full object-contain transition-transform" />
                  ) : (
                    <span className="text-xs font-bold text-slate-300">사진 촬영/선택 버튼을 눌러주세요</span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <label className="flex-1 bg-blue-600 text-white font-black py-2 rounded-xl text-xs text-center cursor-pointer">
                    📷 사진 선택
                    <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const b64 = await compressImageToBase64(f, 480, 0.72); setPlateModal((p) => ({ ...p, rawPhoto: b64, zoom: 1, offsetX: 0, offsetY: 0 })); }} />
                  </label>
                  <button type="button" onClick={() => setPlateModal((p) => ({ ...p, zoom: Math.min(3, +(p.zoom + 0.25).toFixed(2)) }))} className="p-2 bg-slate-200 rounded-xl"><ZoomIn className="w-4 h-4" /></button>
                  <button type="button" onClick={() => setPlateModal((p) => ({ ...p, zoom: Math.max(0.6, +(p.zoom - 0.25).toFixed(2)) }))} className="p-2 bg-slate-200 rounded-xl"><ZoomOut className="w-4 h-4" /></button>
                  <button type="button" onClick={() => setPlateModal((p) => ({ ...p, zoom: 1, offsetX: 0, offsetY: 0 }))} className="px-2.5 py-2 bg-amber-300 rounded-xl font-black text-[11px] flex items-center gap-1"><Crosshair className="w-3.5 h-3.5" />중앙</button>
                </div>
                <div className="grid grid-cols-4 gap-1 text-xs font-black">
                  <button type="button" onClick={() => setPlateModal((p) => ({ ...p, offsetX: p.offsetX - 15 }))} className="bg-slate-100 py-1.5 rounded-lg">◀ 좌</button>
                  <button type="button" onClick={() => setPlateModal((p) => ({ ...p, offsetX: p.offsetX + 15 }))} className="bg-slate-100 py-1.5 rounded-lg">우 ▶</button>
                  <button type="button" onClick={() => setPlateModal((p) => ({ ...p, offsetY: p.offsetY - 15 }))} className="bg-slate-100 py-1.5 rounded-lg">▲ 상</button>
                  <button type="button" onClick={() => setPlateModal((p) => ({ ...p, offsetY: p.offsetY + 15 }))} className="bg-slate-100 py-1.5 rounded-lg">하 ▼</button>
                </div>
                <input
                  type="text"
                  value={plateModal.plate}
                  onChange={(e) => {
                    const cleaned = e.target.value.replace(/\s+/g, '');
                    const matched = parkingCars.find((c) => c.plate === cleaned || (cleaned.length >= 4 && c.plate.endsWith(cleaned)));
                    setPlateModal((p) => ({ ...p, plate: cleaned, brand: matched ? matched.brand : p.brand }));
                  }}
                  placeholder="차량번호 (예: 238가5908)"
                  className="w-full border-2 border-slate-300 rounded-xl px-3 py-2 text-sm font-black"
                />
                <input type="text" value={plateModal.brand} onChange={(e) => setPlateModal((p) => ({ ...p, brand: e.target.value }))} placeholder="브랜드명 (등록차량 자동매칭)" className="w-full border-2 border-slate-300 rounded-xl px-3 py-2 text-sm font-bold" />
                <div className="flex gap-2">
                  <button type="button" onClick={() => setPlateModal((p) => ({ ...p, open: false }))} className="flex-1 bg-slate-200 py-2.5 rounded-xl font-black text-sm">취소</button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!plateModal.plate.trim()) return showToast('차량번호를 입력해주세요.');
                      const photo = plateModal.rawPhoto ? await renderAdjustedPlateImage(plateModal.rawPhoto, plateModal.zoom, plateModal.offsetX, plateModal.offsetY) : '';
                      const rec = { id: plateModal.editId || generateId('viol'), floor: plateModal.floor, plate: plateModal.plate.trim(), brand: plateModal.brand.trim() || '미등록 차량', photo, date: getTodayIso(), time: getCurrentTimeStr() };
                      const next = plateModal.editId ? violations.map((v) => (v.id === plateModal.editId ? rec : v)) : [rec, ...violations];
                      setViolations(next);
                      setPlateModal((p) => ({ ...p, open: false }));
                      await saveStoreDoc('parking_violations', next, `[${rec.floor}] 적발 등록 완료!`);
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
          <div className="bg-[#1f497d] text-white text-2xl font-black py-3.5 rounded-2xl text-center mb-4 shadow">야간보안 층 선택</div>
          <div className="grid grid-cols-3 gap-2.5 mb-auto">
            {NIGHT_FLOORS.map((fl) => {
              const cnt = nightRecords.filter((r) => r.floor === fl).length;
              return (
                <button key={fl} type="button" onClick={() => { setNightFloor(fl); setPage(11); }} className={`py-3.5 rounded-2xl font-black text-base border-2 relative ${nightFloor === fl ? 'bg-[#2952ff] text-white border-[#2952ff]' : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-blue-50'}`}>
                  {fl}
                  {cnt > 0 && <span className="absolute -top-1.5 -right-1.5 bg-red-600 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full">{cnt}</span>}
                </button>
              );
            })}
          </div>
          <div className="mt-4 flex gap-3">
            <button type="button" onClick={() => setPage(2)} className="flex-[0.42] bg-slate-300 text-slate-900 font-black py-3.5 rounded-2xl text-lg">←이전</button>
            <button type="button" onClick={() => { syncNightFromCloud(false); setPage(12); }} className="flex-1 bg-[#2952ff] text-white font-black py-3.5 rounded-2xl text-xl shadow-lg">결과표 보기 →</button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 11: 야간보안 점검 등록 ---
    if (page === 11) {
      const floorCount = nightRecords.filter((r) => r.floor === nightFloor).length;
      const handleRegisterNight = async () => {
        if (isPhotoProcessing || isSavingNight) return;
        setIsSavingNight(true);
        const nowMs = Date.now();
        const newRec = {
          id: `night_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
          floor: nightFloor,
          brandName: nightForm.brandName.trim() || `${nightFloor} 점검구역`,
          issue: nightForm.issue.trim() || '미소등',
          resolution: nightForm.resolution.trim() || '소등조치',
          beforePhoto: nightForm.beforePhoto || '',
          afterPhoto: nightForm.afterPhoto || '',
          date: getTodayIso(),
          time: getCurrentTimeStr(),
          author: userName,
          branch: branchName,
          itemUpdatedAt: nowMs,
          deleted: false
        };
        const nextList = mergeNightRecords(nightRecords, [newRec], deletedNightIdsRef.current);
        setNightRecords(nextList);
        setCheckedNightIds((p) => Array.from(new Set([newRec.id, ...p])));
        await idbSetItem('night_data', { items: nextList, deletedIds: deletedNightIdsRef.current, updatedAtMs: nowMs });
        const res = await saveSingleNightToCloud(newRec);
        setNightForm({ brandName: '', issue: '미소등', resolution: '소등조치', beforePhoto: '', afterPhoto: '' });
        setIsSavingNight(false);
        showToast(
          res.ok
            ? `✅ [${nightFloor}] 등록 및 실시간 클라우드 공유 완료!`
            : `⚠️ [${nightFloor}] 기기에만 저장됨 (${res.reason || '클라우드 미연결'})`
        );
      };

      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#1f497d] text-white text-2xl font-black py-3.5 rounded-2xl text-center mb-3 shadow">야간보안 점검 등록 ({nightFloor})</div>
          <div className="space-y-2.5 flex-1">
            <div className="flex items-center gap-2">
              <span className="w-20 bg-slate-200 font-black text-xs py-3 rounded-xl text-center shrink-0">브랜드명</span>
              <div className="flex-1 flex items-center bg-amber-50 border-2 border-amber-300 rounded-xl px-2.5 py-1.5 gap-1.5 min-w-0">
                <input type="text" value={nightForm.brandName} onChange={(e) => setNightForm((p) => ({ ...p, brandName: e.target.value }))} placeholder="예: 상담실 / 지원실" className="flex-1 bg-transparent text-sm font-black focus:outline-none min-w-0" />
                <span className="bg-slate-800 text-white text-[11px] font-black px-2 py-1 rounded-lg">{floorCount}건</span>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <span className="w-20 bg-slate-200 font-black text-xs py-3 rounded-xl text-center shrink-0">발견사항</span>
              <div className="flex-1 bg-amber-50 border-2 border-amber-300 rounded-xl p-2 space-y-1.5 min-w-0">
                <input type="text" value={nightForm.issue} onChange={(e) => setNightForm((p) => ({ ...p, issue: e.target.value }))} className="w-full bg-red-50 border border-red-300 rounded-lg px-2.5 py-1.5 text-sm font-black text-red-700" />
                <div className="flex flex-wrap gap-1">
                  {NIGHT_PRESETS.map((pr) => (
                    <button key={pr.issue} type="button" onClick={() => setNightForm((p) => ({ ...p, issue: pr.issue, resolution: pr.resolution }))} className="px-2 py-0.5 bg-white border border-slate-300 rounded-md text-[10px] font-bold">
                      {pr.issue}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-20 bg-slate-200 font-black text-xs py-3 rounded-xl text-center shrink-0">해결조치</span>
              <input type="text" value={nightForm.resolution} onChange={(e) => setNightForm((p) => ({ ...p, resolution: e.target.value }))} className="flex-1 bg-blue-50 border-2 border-blue-300 rounded-xl px-3 py-2 text-sm font-black text-blue-700 min-w-0" />
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              {[
                { key: 'beforePhoto', label: '📷 조치 전 사진' },
                { key: 'afterPhoto', label: '📷 조치 후 사진' }
              ].map((ph) => (
                <label key={ph.key} className="h-28 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 flex items-center justify-center cursor-pointer overflow-hidden">
                  {nightForm[ph.key] ? <img src={nightForm[ph.key]} alt={ph.label} className="w-full h-full object-cover" /> : <span className="text-xs font-extrabold text-slate-600">{ph.label}</span>}
                  <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; setIsPhotoProcessing(true); const b64 = await compressImageToBase64(f); if (b64) setNightForm((p) => ({ ...p, [ph.key]: b64 })); setIsPhotoProcessing(false); }} />
                </label>
              ))}
            </div>
            <button type="button" disabled={isPhotoProcessing || isSavingNight} onClick={handleRegisterNight} className="w-full bg-[#15803d] hover:bg-emerald-800 text-white font-black py-3.5 rounded-2xl text-base shadow-md">
              {isPhotoProcessing ? '📷 사진 압축 중...' : '+ 점검 항목 등록하기'}
            </button>
          </div>
          <div className="mt-4 flex gap-3">
            <button type="button" onClick={() => setPage(10)} className="flex-[0.42] bg-slate-300 text-slate-900 font-black py-3.5 rounded-2xl text-lg">←이전</button>
            <button type="button" onClick={() => { syncNightFromCloud(false); setPage(12); }} className="flex-1 bg-[#2952ff] text-white font-black py-3.5 rounded-2xl text-xl shadow-lg">결과표 보기 →</button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 12: 보안점검 결과표 ---
    if (page === 12) {
      const filteredNight =
        nightPeriodTab === 'all'
          ? nightRecords
          : nightRecords.filter((r) => (!nightDateFilter.start || r.date >= nightDateFilter.start) && (!nightDateFilter.end || r.date <= nightDateFilter.end));

     const exportNight = (mode) => {
        const rows = (filteredNight.length ? filteredNight : nightRecords)
          .map(
            (r, idx) => `<tr>
              <td style="width:6%;">${idx + 1}</td>
              <td style="width:7%;"><b>${r.floor}</b></td>
              <td style="width:22%;white-space:pre-line;word-break:keep-all;"><b>${r.brandName}</b></td>
              <td style="width:49%;">
                <div style="display:flex;align-items:center;justify-content:center;gap:8px;">
                  <div style="width:112px;text-align:center;">
                    ${r.beforePhoto ? `<img src="${r.beforePhoto}" width="108" height="78" style="width:108px;height:78px;object-fit:cover;border-radius:6px;display:block;margin:0 auto;"/>` : '<div style="height:78px;line-height:78px;color:#94a3b8;">-</div>'}
                    <div style="color:#dc2626;font-weight:900;font-size:11px;margin-top:3px;">${r.issue}</div>
                  </div>
                  <div style="font-size:11px;font-weight:900;color:#334155;">▶</div>
                  <div style="width:112px;text-align:center;">
                    ${r.afterPhoto ? `<img src="${r.afterPhoto}" width="108" height="78" style="width:108px;height:78px;object-fit:cover;border-radius:6px;display:block;margin:0 auto;"/>` : '<div style="height:78px;line-height:78px;color:#94a3b8;">-</div>'}
                    <div style="color:#2563eb;font-weight:900;font-size:11px;margin-top:3px;">${r.resolution}</div>
                  </div>
                </div>
              </td>
              <td style="width:16%;white-space:nowrap;font-weight:700;">${formatShortDate(r.date)}<br/>${r.time}</td>
            </tr>`
          )
          .join('');
        exportHtmlReport(
          mode,
          `야간보안점검_결과표_${getTodayIso()}.html`,
          `(${branchName}) 야간 보안점검 결과표`,
          `<h2>(${branchName}) 야간 보안점검 결과표</h2><table><thead><tr><th style="width:6%;">NO</th><th style="width:7%;">층</th><th style="width:22%;">브랜드명</th><th style="width:49%;">사진 (발견/해결)</th><th style="width:16%;">완료시간</th></tr></thead><tbody>${rows}</tbody></table>`
        );
      };
      return (
        <PageShell deviceMode={previewDevice}>
         <div className="bg-[#1f497d] text-white px-3 py-3 rounded-2xl flex items-center justify-between mb-2 shadow">
            <span className="text-xl font-black">보안점검 결과표</span>
            <button
              type="button"
              onClick={() => {
                setNightUnreadCount(0);
                setShowAlarmModal(true);
              }}
              className="relative bg-slate-900/80 border border-yellow-400 text-yellow-300 font-black text-[11px] px-2.5 py-1.5 rounded-xl flex items-center gap-1"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>알람({nightAlarmConfig.enabled ? 'ON' : 'OFF'})</span>
              {nightUnreadCount > 0 && (
                <span className="absolute -top-2 -right-2 bg-red-600 text-white text-[10px] font-black px-1.5 rounded-full">
                  {nightUnreadCount}
                </span>
              )}
            </button>
          </div>
          <div className="grid grid-cols-5 gap-1 mb-2">
            {[
              { k: 'all', l: '전체', fn: () => setNightPeriodTab('all') },
              { k: 'yesterday', l: '어제', fn: () => { const y = getYesterdayIso(); setNightPeriodTab('yesterday'); setNightDateFilter({ start: y, end: y }); } },
              { k: 'today', l: '오늘', fn: () => { const t = getTodayIso(); setNightPeriodTab('today'); setNightDateFilter({ start: t, end: t }); } },
              { k: 'month', l: '이번달', fn: () => { setNightPeriodTab('month'); setNightDateFilter({ start: getMonthStartIso(), end: getTodayIso() }); } }
            ].map((b) => (
              <button key={b.k} type="button" onClick={b.fn} className={`py-1.5 rounded-xl text-[11px] font-black border ${nightPeriodTab === b.k ? 'bg-[#2952ff] text-white border-[#2952ff]' : 'bg-white border-slate-300'}`}>{b.l}</button>
            ))}
            <button type="button" onClick={() => syncNightFromCloud(true)} className="py-1.5 rounded-xl bg-indigo-600 text-white text-[11px] font-black">새로고침</button>
          </div>
          <div className="flex gap-1.5 mb-2">
            <button
              type="button"
              onClick={async () => {
                if (!checkedNightIds.length) return showToast('삭제할 항목을 체크해주세요.');
                const next = nightRecords.filter((r) => !checkedNightIds.includes(r.id));
                setNightRecords(next);
                await deleteNightIdsFromCloud(checkedNightIds);
                setCheckedNightIds([]);
                showToast('선택 항목 삭제 완료');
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
                showToast('전체 삭제 완료');
              }}
              className="flex-1 bg-red-600 text-white font-black py-1.5 rounded-xl text-xs"
            >
              전체 삭제
            </button>
          </div>
          <div className="flex-1 overflow-auto border-2 border-slate-200 rounded-2xl mb-2.5 max-h-72">
            <table className="w-full text-[11px]">
              <thead className="bg-slate-100 sticky top-0 border-b">
                <tr><th className="py-2 w-6">✓</th><th className="py-2 w-9">층</th><th className="py-2 w-20">브랜드명</th><th className="py-2">사진(발견/해결)</th><th className="py-2 w-[68px]">시간</th></tr>
              </thead>
              <tbody>
                {filteredNight.map((r) => (
                  <tr key={r.id} className="border-b border-slate-100 align-middle">
                    <td className="text-center"><input type="checkbox" checked={checkedNightIds.includes(r.id)} onChange={(e) => setCheckedNightIds((p) => (e.target.checked ? [...p, r.id] : p.filter((id) => id !== r.id)))} className="w-4 h-4 accent-blue-600" /></td>
                    <td><input value={r.floor} onChange={(e) => updateNightInline(r.id, { floor: e.target.value })} className="w-full text-center font-black bg-transparent" /></td>
                    <td><textarea rows={2} value={r.brandName} onChange={(e) => updateNightInline(r.id, { brandName: e.target.value })} className="w-full text-center font-black text-[10px] bg-transparent resize-none" /></td>
                    <td className="py-1.5">
                      <div className="flex items-center justify-center gap-1">
                        <div className="flex flex-col items-center w-12">
                          <label className="w-12 h-10 rounded bg-slate-100 border overflow-hidden cursor-pointer flex items-center justify-center text-[9px]">
                            {r.beforePhoto ? <img src={r.beforePhoto} alt="전" className="w-full h-full object-cover" /> : '사진+'}
                            <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const b64 = await compressImageToBase64(f); if (b64) updateNightInline(r.id, { beforePhoto: b64 }, true); }} />
                          </label>
                          <input value={r.issue} onChange={(e) => updateNightInline(r.id, { issue: e.target.value })} className="w-12 text-center text-[9px] font-black text-red-600 bg-transparent" />
                        </div>
                        <span className="text-[10px] font-black">▶</span>
                        <div className="flex flex-col items-center w-12">
                          <label className="w-12 h-10 rounded bg-slate-100 border overflow-hidden cursor-pointer flex items-center justify-center text-[9px]">
                            {r.afterPhoto ? <img src={r.afterPhoto} alt="후" className="w-full h-full object-cover" /> : '사진+'}
                            <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const b64 = await compressImageToBase64(f); if (b64) updateNightInline(r.id, { afterPhoto: b64 }, true); }} />
                          </label>
                          <input value={r.resolution} onChange={(e) => updateNightInline(r.id, { resolution: e.target.value })} className="w-12 text-center text-[9px] font-black text-blue-600 bg-transparent" />
                        </div>
                      </div>
                    </td>
                    <td className="text-center align-middle px-0.5 py-1">
                      <div className="flex flex-col items-center gap-0.5">
                        <div className="relative w-[62px]">
                          <div className="px-1 py-0.5 rounded bg-amber-50 border border-amber-300 text-[9.5px] font-black text-slate-900 leading-tight">
                            {formatShortDate(r.date) || '일자선택'}
                          </div>
                          <input
                            type="date"
                            value={r.date || ''}
                            onClick={(e) => { try { e.currentTarget.showPicker?.(); } catch (err) {} }}
                            onChange={(e) => {
                              if (e.target.value) updateNightInline(r.id, { date: e.target.value }, true);
                            }}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                            title="일자 변경"
                          />
                        </div>
                        <div className="relative w-[62px]">
                          <div className="px-1 py-0.5 rounded bg-sky-50 border border-sky-300 text-[9.5px] font-black text-blue-800 leading-tight">
                            {r.time || '시간선택'}
                          </div>
                          <input
                            type="time"
                            value={r.time || ''}
                            onClick={(e) => { try { e.currentTarget.showPicker?.(); } catch (err) {} }}
                            onChange={(e) => {
                              if (e.target.value) updateNightInline(r.id, { time: e.target.value }, true);
                            }}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                            title="시간 변경"
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid grid-cols-4 gap-1.5 mb-2.5">
            <button type="button" onClick={() => exportNight('share')} className="bg-amber-300 text-slate-900 font-black py-2 rounded-xl text-[11px]">공유</button>
            <button type="button" onClick={() => exportNight('download')} className="bg-emerald-600 text-white font-black py-2 rounded-xl text-[11px]">html다운</button>
            <button type="button" onClick={() => exportNight('pdf')} className="bg-red-600 text-white font-black py-2 rounded-xl text-[11px]">PDF다운</button>
            <button type="button" onClick={() => exportNight('print')} className="bg-sky-500 text-white font-black py-2 rounded-xl text-[11px]">인쇄</button>
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => setPage(11)} className="flex-[0.42] bg-slate-300 text-slate-900 font-black py-3.5 rounded-2xl text-lg">←이전</button>
            <button type="button" onClick={() => setPage(2)} className="flex-1 bg-[#2952ff] text-white font-black py-3.5 rounded-2xl text-xl shadow-lg">홈화면 →</button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 13: 작업신청서 (QR코드) ---
    if (page === 13) {
      const activeUrl = useShortUrl && shortWorkUrl ? shortWorkUrl : WORKREQ_DIRECT_URL;
      const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(activeUrl)}`;
      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#1f497d] text-white text-2xl font-black py-3.5 rounded-2xl text-center mb-2.5 shadow">작업신청서 (QR코드)</div>
          <div className="flex justify-end mb-2.5">
            <button type="button" onClick={() => setPage(15)} className="bg-slate-800 text-yellow-300 font-black text-xs px-3.5 py-2 rounded-full shadow">📄 (관리자용) 작업신청서 보기 →</button>
          </div>
          <div className="bg-slate-50 border-2 border-slate-200 rounded-3xl p-5 flex flex-col items-center justify-center mb-3 flex-1">
            <button type="button" onClick={() => { setWorkReqForm(createDefaultWorkReqForm()); setPage(14); }} className="bg-white p-3 rounded-2xl shadow-md border">
              <img src={qrSrc} alt="작업신청서 QR" className="w-44 h-44" />
            </button>
            <button type="button" onClick={() => { setWorkReqForm(createDefaultWorkReqForm()); setPage(14); }} className="mt-3 bg-white border border-slate-300 px-4 py-1.5 rounded-full text-xs font-black shadow-sm">
              ① QR코드 스캔 / 터치하여 작성
            </button>
          </div>
          <div className="bg-slate-800 rounded-2xl p-3 mb-3 space-y-2">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-white text-xs font-black">링크주소:</span>
              <button type="button" onClick={() => { setWorkReqForm(createDefaultWorkReqForm()); setPage(14); }} className="bg-amber-400 text-slate-950 font-black text-[11px] px-3 py-1 rounded-full">② 바로가기 클릭</button>
              <button type="button" onClick={() => setUseShortUrl((v) => !v)} className="bg-slate-600 text-white font-bold text-[11px] px-2.5 py-1 rounded-lg">{useShortUrl && shortWorkUrl ? '원본URL' : '단축URL'}</button>
            </div>
            <div className="flex items-center gap-1.5 bg-slate-950 px-2.5 py-2 rounded-xl">
              <span className="flex-1 text-amber-300 text-[11px] font-bold truncate">{activeUrl}</span>
              <button type="button" onClick={() => { copyTextSafely(activeUrl); showToast('✅ 링크 복사 완료!'); }} className="bg-blue-600 text-white px-2 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 shrink-0"><Copy className="w-3 h-3" />복사</button>
            </div>
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => setPage(2)} className="flex-[0.42] bg-slate-300 text-slate-900 font-black py-3.5 rounded-2xl text-lg">←이전</button>
            <button type="button" onClick={() => { setWorkReqForm(createDefaultWorkReqForm()); setPage(14); }} className="flex-1 bg-[#2952ff] text-white font-black py-3.5 rounded-2xl text-xl shadow-lg">다음 →</button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 14: 작업신청서 (작성하기 - 전체 항목·필수검증 완성) ---
    if (page === 14) {
      const handleSubmitWorkReq = async (goToPrint = false) => {
        const w0 = workReqForm.workers?.[0] || {};
        const w1 = workReqForm.workers?.[1] || {};

        if (!workReqForm.brandName.trim()) return showToast('⚠️ [필수] 브랜드명을 입력해주세요.');
        if (!String(workReqForm.workerCount || '').trim()) return showToast('⚠️ [필수] 작업인원을 입력해주세요.');
        if (!workReqForm.workContent.trim()) return showToast('⚠️ [필수] 작업내용을 입력해주세요.');
        if (!workReqForm.workFloor.trim()) return showToast('⚠️ [필수] 작업위치를 입력해주세요.');
        if (!workReqForm.companyName.trim()) return showToast('⚠️ [필수] 업체명을 입력해주세요.');
        if (!workReqForm.periodStart || !workReqForm.periodEnd) return showToast('⚠️ [필수] 작업기간을 입력해주세요.');
        if (!String(workReqForm.timeStart || '').trim() || !String(workReqForm.timeEnd || '').trim()) {
          return showToast('⚠️ [필수] 작업시간을 입력해주세요.');
        }
        if (!String(w0.name || '').trim() || !String(w0.phone || '').trim()) {
          return showToast('⚠️ [필수] 현장책임자 성명과 연락처를 입력해주세요.');
        }
        if (!String(w1.name || '').trim() || !String(w1.phone || '').trim()) {
          return showToast('⚠️ [필수] 안전관리자 성명과 연락처를 입력해주세요.');
        }
        if (!workReqForm.complianceSigned) return showToast('⚠️ [필수] 준수사항 [확인서명하기]를 눌러주세요.');
        if (!workReqForm.liabilitySigned) return showToast('⚠️ [필수] 책임사항 [확인서명하기]를 눌러주세요.');
        if (!workReqForm.agreed) return showToast('⚠️ [필수] 내용 숙지 및 동의에 체크해주세요.');
        if (!workReqForm.contractorName.trim() || !workReqForm.contractorCeo.trim() || !workReqForm.contractorPhone.trim()) {
          return showToast('⚠️ [필수] 시공업체(업체명·대표자·전화번호)를 모두 입력해주세요.');
        }
        if (!workReqForm.agentName.trim() || !workReqForm.agentPosition.trim() || !workReqForm.agentPhone.trim()) {
          return showToast('⚠️ [필수] 현장대리인(성명·직책·연락처)을 모두 입력해주세요.');
        }

        const savedItem = { ...workReqForm, id: workReqForm.id || generateId('wr'), date: workReqForm.periodStart || getTodayIso() };
        const exists = workReqList.some((w) => w.id === savedItem.id);
        const nextList = exists ? workReqList.map((w) => (w.id === savedItem.id ? savedItem : w)) : [savedItem, ...workReqList];
        setWorkReqList(nextList);
        setSelectedWorkReqId(savedItem.id);
        await saveStoreDoc('workreq_data', nextList, '작업신청서가 등록되었습니다!');
        setPage(goToPrint ? 16 : 15);
      };

      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#1f497d] text-white px-4 py-3 rounded-2xl flex items-center justify-between mb-2 shadow">
            <span className="text-lg font-black">작업신청서(작성하기)</span>
            <button type="button" onClick={() => setShowWorkNoticeModal(true)} className="bg-amber-400 text-slate-950 font-black text-xs px-3 py-1.5 rounded-full">📢 공지사항</button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2.5 pr-0.5 max-h-[520px] text-xs">
            {/* 감독부서 결재란 */}
            <table className="w-full border border-slate-400 text-[10px] text-center bg-white">
              <thead>
                <tr className="bg-sky-100 font-black">
                  <th rowSpan={2} className="border border-slate-400 w-10">감독<br />부서</th>
                  <th colSpan={2} className="border border-slate-400 py-0.5">발주</th>
                  <th colSpan={3} className="border border-slate-400 py-0.5">합의</th>
                </tr>
                <tr className="bg-sky-50 font-bold">
                  <th className="border border-slate-400 py-0.5">층관리자</th>
                  <th className="border border-slate-400 py-0.5">지원실장</th>
                  <th className="border border-slate-400 py-0.5">시설소장</th>
                  <th className="border border-slate-400 py-0.5">보안소장</th>
                  <th className="border border-slate-400 py-0.5">총무팀장</th>
                </tr>
              </thead>
              <tbody>
                <tr className="text-slate-400">
                  <td className="border border-slate-400 bg-slate-50 font-black text-slate-600">서명</td>
                  <td className="border border-slate-400 py-1.5">서명</td>
                  <td className="border border-slate-400 py-1.5">서명</td>
                  <td className="border border-slate-400 py-1.5">서명</td>
                  <td className="border border-slate-400 py-1.5">서명</td>
                  <td className="border border-slate-400 py-1.5">서명</td>
                </tr>
              </tbody>
            </table>
            <div className="flex items-center justify-between text-[10px] font-black">
              <span className="text-red-600">* 표시는 필수 입력 항목입니다.</span>
              <span className="text-slate-600">※ 노란색 부분에 작성하여 주세요</span>
            </div>

            {/* 기본 작업정보 */}
            <div className="border-2 border-slate-200 rounded-2xl p-2.5 space-y-2 bg-slate-50">
              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <div className="font-black mb-0.5">브랜드명 <span className="text-red-600">*</span></div>
                  <input value={workReqForm.brandName} onChange={(e) => setWorkReqForm((p) => ({ ...p, brandName: e.target.value }))} placeholder="예: 설화수" className="w-full bg-amber-50 border border-amber-300 rounded-lg px-2 py-1.5 font-bold" />
                </div>
                <div>
                  <div className="font-black mb-0.5">작업인원(명) <span className="text-red-600">*</span></div>
                  <input value={workReqForm.workerCount} onChange={(e) => setWorkReqForm((p) => ({ ...p, workerCount: e.target.value }))} className="w-full bg-amber-50 border border-amber-300 rounded-lg px-2 py-1.5 font-bold text-center" />
                </div>
              </div>
              <div>
                <div className="font-black mb-0.5">작업내용 <span className="text-red-600">*</span></div>
                <input value={workReqForm.workContent} onChange={(e) => setWorkReqForm((p) => ({ ...p, workContent: e.target.value }))} placeholder="매장 조명 보수" className="w-full bg-amber-50 border border-amber-300 rounded-lg px-2 py-1.5 font-bold" />
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <div className="font-black mb-0.5">작업위치(층) <span className="text-red-600">*</span></div>
                  <input value={workReqForm.workFloor} onChange={(e) => setWorkReqForm((p) => ({ ...p, workFloor: e.target.value }))} placeholder="10층" className="w-full bg-amber-50 border border-amber-300 rounded-lg px-2 py-1.5 font-bold" />
                </div>
                <div>
                  <div className="font-black mb-0.5">업체명 <span className="text-red-600">*</span></div>
                  <input value={workReqForm.companyName} onChange={(e) => setWorkReqForm((p) => ({ ...p, companyName: e.target.value }))} placeholder="OO실업" className="w-full bg-amber-50 border border-amber-300 rounded-lg px-2 py-1.5 font-bold" />
                </div>
              </div>
              <div>
                <div className="font-black mb-0.5">작업기간 <span className="text-red-600">*</span></div>
                <div className="flex items-center gap-1">
                  <input type="date" value={workReqForm.periodStart} onChange={(e) => setWorkReqForm((p) => ({ ...p, periodStart: e.target.value }))} className="flex-1 bg-amber-50 border border-amber-300 rounded-lg px-1 py-1 font-bold min-w-0" />
                  <span>~</span>
                  <input type="date" value={workReqForm.periodEnd} onChange={(e) => setWorkReqForm((p) => ({ ...p, periodEnd: e.target.value }))} className="flex-1 bg-amber-50 border border-amber-300 rounded-lg px-1 py-1 font-bold min-w-0" />
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-black">작업시간 <span className="text-red-600">*</span> :</span>
                <input value={workReqForm.timeStart} onChange={(e) => setWorkReqForm((p) => ({ ...p, timeStart: e.target.value }))} className="w-12 bg-amber-50 border border-amber-300 rounded-lg py-1 text-center font-bold" />시 ~
                <input value={workReqForm.timeEnd} onChange={(e) => setWorkReqForm((p) => ({ ...p, timeEnd: e.target.value }))} className="w-12 bg-amber-50 border border-amber-300 rounded-lg py-1 text-center font-bold" />시
              </div>
            </div>

            {/* 작업인원명단 및 연락처 */}
            <div className="border-2 border-slate-200 rounded-2xl p-2.5 space-y-1.5">
              <div className="font-black">■ 작업인원명단 및 연락처</div>
              {workReqForm.workers.map((w, idx) => {
                const isReqWorker = idx === 0 || idx === 1;
                return (
                  <div key={w.role} className="grid grid-cols-[68px_64px_1fr] gap-1 items-center">
                    <span className="bg-slate-100 py-1 rounded text-center font-black text-[10px]">
                      {w.role}{isReqWorker && <span className="text-red-600">*</span>}
                    </span>
                    <input value={w.name} placeholder="성명" onChange={(e) => { const next = [...workReqForm.workers]; next[idx] = { ...next[idx], name: e.target.value }; setWorkReqForm((p) => ({ ...p, workers: next })); }} className="bg-amber-50 border border-amber-300 rounded px-1 py-1 font-bold text-center min-w-0" />
                    <input value={w.phone} placeholder="010-0000-0000" onChange={(e) => { const next = [...workReqForm.workers]; next[idx] = { ...next[idx], phone: e.target.value }; setWorkReqForm((p) => ({ ...p, workers: next })); }} className="bg-amber-50 border border-amber-300 rounded px-2 py-1 font-bold min-w-0" />
                  </div>
                );
              })}
              <input value={workReqForm.etcRequest} onChange={(e) => setWorkReqForm((p) => ({ ...p, etcRequest: e.target.value }))} placeholder="기타 요청사항 (조명 점등, E/L 가동 등)" className="w-full bg-amber-50 border border-amber-300 rounded-lg px-2 py-1.5 font-bold" />
              <div className="flex items-center gap-1.5">
                <span className="bg-slate-100 px-2 py-1.5 rounded font-black text-[10px] shrink-0">반출품목</span>
                <input value={workReqForm.returnItems} onChange={(e) => setWorkReqForm((p) => ({ ...p, returnItems: e.target.value }))} placeholder="일반공구" className="flex-1 bg-amber-50 border border-amber-300 rounded-lg px-2 py-1 font-bold" />
              </div>
            </div>

            {/* 용접 및 위험물 작업 (기본 접힘) */}
            <div className="border-2 border-slate-200 rounded-2xl p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-1">
                <span className="font-black">■ 용접 및 위험물 작업</span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setWorkReqForm((p) => ({
                        ...p,
                        welding: { o2Qty: '', o2Loc: '', elecKw: '', elecCnt: '', elecLoc: '', argonKw: '', argonCnt: '', argonLoc: '' },
                        oil: { paintQty: '', paintLoc: '', thinnerQty: '', thinnerLoc: '', etcQty: '', etcLoc: '' }
                      }));
                      setShowWeldingBox(false);
                      showToast('용접/위험물 작업 [없음]으로 설정되었습니다.');
                    }}
                    className="bg-slate-200 border border-slate-400 text-slate-800 px-2 py-0.5 rounded font-black text-[10px]"
                  >
                    없음
                  </button>
                  <button type="button" onClick={() => setShowWeldingBox((v) => !v)} className="bg-sky-100 border border-sky-400 px-2 py-0.5 rounded font-black text-[10px]">
                    {showWeldingBox ? '▲접기' : '▼접기/펴기'}
                  </button>
                </div>
              </div>
              {showWeldingBox && (
                <div className="space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="font-black">1. 용접기 (산소/전기/알곤)</span>
                    <button type="button" onClick={() => setWorkReqForm((p) => ({ ...p, welding: { o2Qty: '', o2Loc: '', elecKw: '', elecCnt: '', elecLoc: '', argonKw: '', argonCnt: '', argonLoc: '' } }))} className="bg-sky-100 border border-sky-400 text-red-600 px-2 py-0.5 rounded font-black text-[10px]">없음</button>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    <input value={workReqForm.welding.o2Qty} onChange={(e) => setWorkReqForm((p) => ({ ...p, welding: { ...p.welding, o2Qty: e.target.value } }))} placeholder="산소(set)" className="bg-amber-50 border rounded px-1.5 py-1 text-center font-bold" />
                    <input value={workReqForm.welding.elecKw} onChange={(e) => setWorkReqForm((p) => ({ ...p, welding: { ...p.welding, elecKw: e.target.value } }))} placeholder="전기(Kw)" className="bg-amber-50 border rounded px-1.5 py-1 text-center font-bold" />
                    <input value={workReqForm.welding.argonKw} onChange={(e) => setWorkReqForm((p) => ({ ...p, welding: { ...p.welding, argonKw: e.target.value } }))} placeholder="알곤(Kw)" className="bg-amber-50 border rounded px-1.5 py-1 text-center font-bold" />
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-black">2. 유성 (페인트/신나)</span>
                    <button type="button" onClick={() => setWorkReqForm((p) => ({ ...p, oil: { paintQty: '', paintLoc: '', thinnerQty: '', thinnerLoc: '', etcQty: '', etcLoc: '' } }))} className="bg-sky-100 border border-sky-400 text-red-600 px-2 py-0.5 rounded font-black text-[10px]">없음</button>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    <input value={workReqForm.oil.paintQty} onChange={(e) => setWorkReqForm((p) => ({ ...p, oil: { ...p.oil, paintQty: e.target.value } }))} placeholder="페인트(ℓ)" className="bg-amber-50 border rounded px-1.5 py-1 text-center font-bold" />
                    <input value={workReqForm.oil.thinnerQty} onChange={(e) => setWorkReqForm((p) => ({ ...p, oil: { ...p.oil, thinnerQty: e.target.value } }))} placeholder="신나(ℓ)" className="bg-amber-50 border rounded px-1.5 py-1 text-center font-bold" />
                  </div>
                </div>
              )}
            </div>

            {/* 준수사항 (①~⑪ 전문 + 하단 안내) */}
            <div className="border-2 border-slate-200 rounded-2xl p-2.5 space-y-2 bg-white">
              <div className="flex items-center justify-between gap-1">
                <span className="font-black">■ 준수사항 <span className="text-red-600">*</span></span>
                <div className="flex gap-1">
                  <button type="button" onClick={() => setShowComplianceBox((v) => !v)} className="bg-sky-100 border border-sky-400 px-2 py-0.5 rounded font-black text-[10px]">
                    {showComplianceBox ? '▲접기' : '▼접기/펴기'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setWorkReqForm((p) => ({ ...p, complianceSigned: !p.complianceSigned }))}
                    className={`px-2 py-0.5 rounded font-black text-[10px] border ${
                      workReqForm.complianceSigned ? 'bg-emerald-600 text-white border-emerald-700' : 'bg-yellow-100 border-amber-400 text-slate-900'
                    }`}
                  >
                    {workReqForm.complianceSigned ? '✓ 서명완료' : <>확인서명하기 <span className="text-red-600">*</span></>}
                  </button>
                </div>
              </div>
              {showComplianceBox && (
                <div className="space-y-1.5 text-[10.5px] leading-relaxed text-slate-900">
                  <div className="border border-slate-700 p-2 rounded-lg space-y-1 bg-white">
                    <p>① 화재가 발생되지 않도록 관리감독을 철저히 한다. (소화기, 소화전 위치 및 사용법 숙지)</p>
                    <p>
                      ② 현장 공사 책임자는 매일 작업 전 안전교육 (작업자 서명) 실시 후 안전교육일지 (현장관리자에게 제출)
                      <br />
                      <span className="pl-2 text-slate-700">※ 안전교육 미 이수자 및 명찰 미 패용 시 공사장 출입 불가, 현장 안전책임자는 상시 상주를 원칙으로 한다.</span>
                    </p>
                    <p>③ 현장 안전책임자는 상시 상주를 원칙으로 한다. ※ 부재시 안전책임자(부) 지정</p>
                    <p>④ 공사장 정리/정돈, 청결 유지 후 작업 진행 (폐자재는 당일공사 종료 후 반출)</p>
                    <p>⑤ 고소작업 (사다리 작업포함), 천장 작업 등은 안전 및 보건조치(산업안전보건법 준수) 후 작업 진행한다.</p>
                    <p>⑥ 위험물 (유성페인트, 신나 등) 취급 시 신나는 희석하여 사용량만 반입하고, 남은 양은 외부 지정된 장소에 보관한다. 단, 신나 내부 반입 시 담당부서 협의 후 진행 가능.</p>
                    <p>⑦ 용접 및 위험물 취급시 별도의 확인 필증을 방재실에서 발급받아 부착해야 한다. 도장작업 병행금지.</p>
                    <p>⑧ 모든 작업은 사전 협의된 테넌트 시방서에 의거 시공한다. 지정된 장소 외 흡연을 금지한다.</p>
                    <p>⑨ 작업 시 발생된 폐자재 등은 관련법 (폐기물관리법, 건설폐기물 재활용 촉진 법률)에 의거 운반 및 처리한다.</p>
                    <p>⑩ 작업자 및 공구 자재의 반입, 출입은 지정된 통로를 이용한다.</p>
                    <p>⑪ 안전수칙 위반 시 작업의 중지 및 철수를 요구 할 수 있다.</p>
                  </div>
                  <div className="bg-slate-200/90 border border-slate-300 p-2 rounded-lg text-[10px] font-bold space-y-0.5 text-slate-900">
                    <p>※ 작업 신청서 야간 작업은 <span className="text-red-600 font-black">당일 18시까지 최종 방재실에 제출</span> 하여야 한다. (주간 작업은 2시간 전, 휴점일은 하루 전 18시까지)</p>
                    <p className="pl-2">FAX제출시 작업신청서 3장 모두 같은 직인 날인된 것만 인정된다. (발주책임자 확인) 긴급 작업시 담당자 협의 후 진행한다.</p>
                    <p className="pl-2">QR코드를 접속하여, 작성한 자료에 서명(날인)하여야 작업신청이 인정됩니다.</p>
                  </div>
                </div>
              )}

              {/* 책임사항 (전문) */}
              <div className="flex items-center justify-between gap-1 pt-1">
                <span className="font-black">■ 책임사항 <span className="text-red-600">*</span></span>
                <div className="flex gap-1">
                  <button type="button" onClick={() => setShowLiabilityBox((v) => !v)} className="bg-sky-100 border border-sky-400 px-2 py-0.5 rounded font-black text-[10px]">
                    {showLiabilityBox ? '▲접기' : '▼접기/펴기'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setWorkReqForm((p) => ({ ...p, liabilitySigned: !p.liabilitySigned }))}
                    className={`px-2 py-0.5 rounded font-black text-[10px] border ${
                      workReqForm.liabilitySigned ? 'bg-emerald-600 text-white border-emerald-700' : 'bg-yellow-100 border-amber-400 text-slate-900'
                    }`}
                  >
                    {workReqForm.liabilitySigned ? '✓ 서명완료' : <>확인서명하기 <span className="text-red-600">*</span></>}
                  </button>
                </div>
              </div>
              {showLiabilityBox && (
                <div className="border border-slate-700 p-2 rounded-lg bg-white text-[10.5px] font-black leading-relaxed text-slate-900">
                  시설안전 담당의 안전수칙 위반사항 적발 및 시정요청에도 안전수칙 불이행으로 인한 사고 발생시 현장업체 관리자 및 발주부서 담당자는 모든 관리상의 민,형사상 책임 발생합니다. 업체 현장관리자와 발주부서 요청으로 추후 작업 진행 중 안전수칙 불이행 및 관리 미흡으로 인한 사고 발생시 작업을 요청한 공사 담당은{' '}
                  <span className="text-red-600">산업안전보건법 및 중대재해처벌법 위반사항에 대한 법적 책임과 귀책사유가 발생</span> 될 수 있습니다.
                </div>
              )}

              {/* 동의 체크 */}
              <label className="flex items-center justify-between bg-amber-50 border-2 border-amber-300 rounded-xl px-2.5 py-2 font-black text-[11px] cursor-pointer">
                <span>내용을 숙지하고, 위 사항에 모두 동의합니다.</span>
                <span className="flex items-center gap-1 text-blue-700 shrink-0">
                  <input type="checkbox" checked={workReqForm.agreed} onChange={(e) => setWorkReqForm((p) => ({ ...p, agreed: e.target.checked }))} className="w-4 h-4 accent-blue-600" />
                  동의 <span className="text-red-600">*</span>
                </span>
              </label>

              {/* 시공업체 & 현장대리인 */}
              <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
                <div className="border-2 border-slate-300 rounded-xl p-1.5 bg-slate-50 space-y-1">
                  <div className="font-black text-center bg-slate-700 text-white rounded py-0.5">시공업체 <span className="text-red-300">*</span></div>
                  <div>
                    <div className="text-[10px] font-black text-slate-700">업체명 <span className="text-red-600">*</span></div>
                    <input value={workReqForm.contractorName} onChange={(e) => setWorkReqForm((p) => ({ ...p, contractorName: e.target.value }))} placeholder="업체명" className="w-full bg-amber-50 border border-amber-300 rounded px-1.5 py-1 font-bold" />
                  </div>
                  <div>
                    <div className="text-[10px] font-black text-slate-700">대표자 <span className="text-red-600">*</span></div>
                    <input value={workReqForm.contractorCeo} onChange={(e) => setWorkReqForm((p) => ({ ...p, contractorCeo: e.target.value }))} placeholder="홍길동" className="w-full bg-amber-50 border border-amber-300 rounded px-1.5 py-1 font-bold" />
                  </div>
                  <div>
                    <div className="text-[10px] font-black text-slate-700">전화번호 <span className="text-red-600">*</span></div>
                    <input value={workReqForm.contractorPhone} onChange={(e) => setWorkReqForm((p) => ({ ...p, contractorPhone: e.target.value }))} placeholder="010-0000-1234" className="w-full bg-amber-50 border border-amber-300 rounded px-1.5 py-1 font-bold" />
                  </div>
                </div>
                <div className="border-2 border-slate-300 rounded-xl p-1.5 bg-slate-50 space-y-1">
                  <div className="font-black text-center bg-slate-700 text-white rounded py-0.5">현장대리인 <span className="text-red-300">*</span></div>
                  <div>
                    <div className="text-[10px] font-black text-slate-700">성명 <span className="text-red-600">*</span></div>
                    <input value={workReqForm.agentName} onChange={(e) => setWorkReqForm((p) => ({ ...p, agentName: e.target.value }))} placeholder="홍길동" className="w-full bg-amber-50 border border-amber-300 rounded px-1.5 py-1 font-bold" />
                  </div>
                  <div>
                    <div className="text-[10px] font-black text-slate-700">직책 <span className="text-red-600">*</span></div>
                    <input value={workReqForm.agentPosition} onChange={(e) => setWorkReqForm((p) => ({ ...p, agentPosition: e.target.value }))} placeholder="팀장" className="w-full bg-amber-50 border border-amber-300 rounded px-1.5 py-1 font-bold" />
                  </div>
                  <div>
                    <div className="text-[10px] font-black text-slate-700">연락처 <span className="text-red-600">*</span></div>
                    <input value={workReqForm.agentPhone} onChange={(e) => setWorkReqForm((p) => ({ ...p, agentPhone: e.target.value }))} placeholder="010-0000-1234" className="w-full bg-amber-50 border border-amber-300 rounded px-1.5 py-1 font-bold" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <button type="button" onClick={() => setPage(13)} className="bg-slate-300 text-slate-900 font-black py-3 rounded-2xl text-sm">←이전</button>
            <button type="button" onClick={() => handleSubmitWorkReq(false)} className="bg-[#15803d] text-white font-black py-3 rounded-2xl text-xs shadow">등록/전송</button>
            <button type="button" onClick={() => handleSubmitWorkReq(true)} className="bg-[#2952ff] text-white font-black py-3 rounded-2xl text-xs shadow">저장·출력→</button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 15: (관리자용) 작업신청서 7열 테이블 ---
   // --- PAGE 15: (관리자용) 작업신청서 7열 테이블 ---
    if (page === 15) {
      const filteredWr =
        workReqPeriodTab === 'all'
          ? workReqList
          : workReqList.filter((w) => (!workReqDateFilter.start || w.date >= workReqDateFilter.start) && (!workReqDateFilter.end || w.date <= workReqDateFilter.end));

      const formatLead = (w) => {
        const lead = toArray(w.workers)[0];
        return lead?.name ? `${lead.name} (${lead.phone || '-'})` : '-';
      };
      const formatCrew = (w) =>
        toArray(w.workers)
          .slice(1)
          .filter((x) => x.name || x.phone)
          .map((x) => `${x.name || ''}${x.phone ? `(${x.phone})` : ''}`)
          .join(', ') || '-';

      const exportWrTable = (mode) => {
        const rows = filteredWr
          .map(
            (w) =>
              `<tr><td>${formatShortDate(w.date)}</td><td>${w.workFloor}</td><td><b>${w.brandName}</b><br/>${w.workContent}</td><td>${formatLead(w)}</td><td>${w.workFloor} / ${w.timeStart}~${w.timeEnd}시</td><td>${formatCrew(w)}</td><td>${w.etcRequest || '-'}</td></tr>`
          )
          .join('');
        exportHtmlReport(
          mode,
          `작업신청서_관리자목록_${getTodayIso()}.html`,
          `(${branchName}) 작업신청서 현황`,
          `<h2>(${branchName}) 작업신청서 접수 현황</h2><table><thead><tr><th>일자</th><th>층</th><th>브랜드 및 작업내용</th><th>현장 책임자 및 연락처</th><th>작업위치 및 작업시간</th><th>작업인원 명단 및 연락처</th><th>기타(요청사항)</th></tr></thead><tbody>${rows}</tbody></table>`
        );
      };

      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#1f497d] text-white text-xl font-black py-3 rounded-2xl text-center mb-2 shadow">(관리자용) 작업신청서</div>
          {/* 어제 / 오늘 / 이번달 + 클라우드 저장 */}
          <div className="grid grid-cols-5 gap-1 mb-1.5">
            <button type="button" onClick={() => { const y = getYesterdayIso(); setWorkReqPeriodTab('yesterday'); setWorkReqDateFilter({ start: y, end: y }); }} className={`py-1.5 rounded-xl text-[11px] font-black border ${workReqPeriodTab === 'yesterday' ? 'bg-[#2952ff] text-white' : 'bg-white border-slate-300'}`}>어제</button>
            <button type="button" onClick={() => { const t = getTodayIso(); setWorkReqPeriodTab('today'); setWorkReqDateFilter({ start: t, end: t }); }} className={`py-1.5 rounded-xl text-[11px] font-black border ${workReqPeriodTab === 'today' ? 'bg-[#2952ff] text-white' : 'bg-white border-slate-300'}`}>오늘</button>
            <button type="button" onClick={() => { setWorkReqPeriodTab('month'); setWorkReqDateFilter({ start: getMonthStartIso(), end: getTodayIso() }); }} className={`py-1.5 rounded-xl text-[11px] font-black border ${workReqPeriodTab === 'month' ? 'bg-[#2952ff] text-white' : 'bg-white border-slate-300'}`}>이번달</button>
            <button type="button" onClick={() => saveStoreDoc('workreq_data', workReqList, '작업신청서 클라우드 저장 완료!')} className="col-span-2 py-1.5 rounded-xl bg-indigo-600 text-white text-[11px] font-black shadow">☁️ 클라우드 저장</button>
          </div>
          {/* 기간 선택 */}
          <div className="flex items-center gap-1 mb-2 text-[11px]">
            <button type="button" onClick={() => setWorkReqPeriodTab('all')} className={`px-2 py-1 rounded-lg font-black ${workReqPeriodTab === 'all' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-white'}`}>기간</button>
            <input type="date" value={workReqDateFilter.start} onChange={(e) => { setWorkReqPeriodTab('custom'); setWorkReqDateFilter((p) => ({ ...p, start: e.target.value })); }} className="flex-1 border rounded-lg px-1 py-1 font-bold min-w-0" />
            <span>~</span>
            <input type="date" value={workReqDateFilter.end} onChange={(e) => { setWorkReqPeriodTab('custom'); setWorkReqDateFilter((p) => ({ ...p, end: e.target.value })); }} className="flex-1 border rounded-lg px-1 py-1 font-bold min-w-0" />
          </div>
          {/* 7열 가로스크롤 테이블 */}
          <div className="flex-1 overflow-auto border-2 border-slate-200 rounded-2xl mb-2 max-h-72">
            <table className="w-full min-w-[680px] text-[10px] border-collapse">
              <thead className="bg-sky-100 sticky top-0 border-b border-slate-300">
                <tr>
                  <th className="p-1.5 border">일자</th>
                  <th className="p-1.5 border">층</th>
                  <th className="p-1.5 border">브랜드 및 작업내용</th>
                  <th className="p-1.5 border">현장 책임자 및 연락처</th>
                  <th className="p-1.5 border">작업위치 및 작업시간</th>
                  <th className="p-1.5 border">작업인원 명단 및 연락처</th>
                  <th className="p-1.5 border">기타(요청사항)</th>
                </tr>
              </thead>
              <tbody>
                {filteredWr.map((w) => (
                  <tr key={w.id} onClick={() => { setSelectedWorkReqId(w.id); setPage(16); }} className="border-b hover:bg-blue-50 cursor-pointer text-center">
                    <td className="p-1.5 border font-bold">{formatShortDate(w.date)}</td>
                    <td className="p-1.5 border font-black text-blue-700">{w.workFloor}</td>
                    <td className="p-1.5 border text-left"><b>{w.brandName}</b><div className="text-slate-600">{w.workContent}</div></td>
                    <td className="p-1.5 border">{formatLead(w)}</td>
                    <td className="p-1.5 border">{w.workFloor}<br />{w.timeStart}~{w.timeEnd}시</td>
                    <td className="p-1.5 border text-left">{formatCrew(w)}</td>
                    <td className="p-1.5 border text-left text-blue-700">{w.etcRequest || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid grid-cols-3 gap-1.5 mb-2.5">
            <button type="button" onClick={() => exportWrTable('share')} className="bg-amber-300 font-black py-2 rounded-xl text-[11px]">공유(.html)</button>
            <button type="button" onClick={() => exportWrTable('download')} className="bg-emerald-600 text-white font-black py-2 rounded-xl text-[11px]">html(다운)</button>
            <button type="button" onClick={() => exportWrTable('print')} className="bg-sky-500 text-white font-black py-2 rounded-xl text-[11px]">인쇄</button>
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => setPage(13)} className="flex-[0.42] bg-slate-300 font-black py-3.5 rounded-2xl text-lg">←이전</button>
            <button type="button" onClick={() => setPage(2)} className="flex-1 bg-[#2952ff] text-white font-black py-3.5 rounded-2xl text-lg shadow-lg">홈화면 →</button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    }

  // --- PAGE 16: 작업신청서 (출력용 - 양식 전문 반영) ---
    if (page === 16) {
      const cur = workReqList.find((w) => w.id === selectedWorkReqId) || workReqList[0] || workReqForm;
      const wInfo = cur.welding || {};
      const oInfo = cur.oil || {};
      const hasWeldingOrOil = Boolean(
        wInfo.o2Qty || wInfo.elecKw || wInfo.argonKw || oInfo.paintQty || oInfo.thinnerQty || oInfo.etcQty
      );
      const workersList = toArray(cur.workers);

      const exportSingleWr = (mode) => {
        const workersRowsHtml = workersList
          .map(
            (w) =>
              `<tr><td style="background:#f8fafc;font-weight:900;">${w.role || ''}</td><td>${w.name || '-'}</td><td>${w.phone || '-'}</td></tr>`
          )
          .join('');

        const weldingHtml = hasWeldingOrOil
          ? `<div style="display:flex;gap:8px;margin-top:4px;">
              <table style="flex:1;font-size:10.5px;">
                <thead><tr><th colspan="3">1. 용접기</th></tr><tr><th>품목</th><th>수량</th><th>보관장소</th></tr></thead>
                <tbody>
                  <tr><td>산소</td><td>${wInfo.o2Qty ? `${wInfo.o2Qty} set` : '-'}</td><td>${wInfo.o2Loc || '-'}</td></tr>
                  <tr><td>전기</td><td>${wInfo.elecKw ? `${wInfo.elecKw} Kw / ${wInfo.elecCnt || '1'}대` : '-'}</td><td>${wInfo.elecLoc || '-'}</td></tr>
                  <tr><td>알곤</td><td>${wInfo.argonKw ? `${wInfo.argonKw} Kw / ${wInfo.argonCnt || '1'}대` : '-'}</td><td>${wInfo.argonLoc || '-'}</td></tr>
                </tbody>
              </table>
              <table style="flex:1;font-size:10.5px;">
                <thead><tr><th colspan="3">2. 유성 (위험물)</th></tr><tr><th>품목</th><th>수량</th><th>보관장소</th></tr></thead>
                <tbody>
                  <tr><td>페인트</td><td>${oInfo.paintQty ? `${oInfo.paintQty} ℓ` : '-'}</td><td>${oInfo.paintLoc || '-'}</td></tr>
                  <tr><td>신나</td><td>${oInfo.thinnerQty ? `${oInfo.thinnerQty} ℓ` : '-'}</td><td>${oInfo.thinnerLoc || '-'}</td></tr>
                  <tr><td>기타</td><td>${oInfo.etcQty || '-'}</td><td>${oInfo.etcLoc || '-'}</td></tr>
                </tbody>
              </table>
            </div>`
          : `<div style="border:1px solid #64748b;padding:5px 8px;font-size:11px;text-align:center;background:#f8fafc;margin-top:4px;"><b>해당 없음</b></div>`;

        const printBody = `
          <div style="max-width:780px;margin:0 auto;font-size:11px;line-height:1.45;">
            <div style="background:#0f172a;color:#fff;font-size:20px;font-weight:900;letter-spacing:10px;text-align:center;padding:8px 0;margin-bottom:8px;">작 업 신 청 서</div>

            <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:6px;">
              <div style="font-size:11px;font-weight:900;color:#1e293b;">${branchName} 방재실 / 시설관리팀 (작성일: ${cur.date || getTodayIso()})</div>
              <table style="width:410px;font-size:10px;">
                <thead>
                  <tr><th rowspan="2" style="width:36px;">감독<br/>부서</th><th colspan="2">발주</th><th colspan="3">합의</th></tr>
                  <tr><th>층관리자</th><th>지원실장</th><th>시설소장</th><th>보안소장</th><th>총무팀장</th></tr>
                </thead>
                <tbody>
                  <tr><td style="background:#f8fafc;font-weight:900;">서명</td><td style="height:28px;color:#94a3b8;">서명</td><td style="color:#94a3b8;">서명</td><td style="color:#94a3b8;">서명</td><td style="color:#94a3b8;">서명</td><td style="color:#94a3b8;">서명</td></tr>
                </tbody>
              </table>
            </div>

            <table style="font-size:11px;margin-bottom:6px;">
              <tbody>
                <tr>
                  <th style="width:13%;">브랜드명</th><td style="width:22%;font-weight:900;">${cur.brandName || '-'}</td>
                  <th style="width:13%;">작업내용</th><td style="width:27%;font-weight:900;">${cur.workContent || '-'}</td>
                  <th style="width:13%;">작업인원</th><td style="width:12%;font-weight:900;">${cur.workerCount || '0'} 명</td>
                </tr>
                <tr>
                  <th>작업위치</th><td style="font-weight:900;">${cur.workFloor || '-'}</td>
                  <th>작업기간</th><td>${cur.periodStart || '-'} ~ ${cur.periodEnd || '-'}</td>
                  <th>작업시간</th><td style="font-weight:900;">${cur.timeStart || '-'}시 ~ ${cur.timeEnd || '-'}시</td>
                </tr>
                <tr>
                  <th>업체명</th><td colspan="2" style="font-weight:900;">${cur.companyName || '-'}</td>
                  <th>반출품목</th><td colspan="2">${cur.returnItems || '-'}</td>
                </tr>
                <tr>
                  <th>기타(요청사항)</th><td colspan="5" style="text-align:left;padding-left:8px;font-weight:900;color:#1d4ed8;">${cur.etcRequest || '-'}</td>
                </tr>
              </tbody>
            </table>

            <div style="font-weight:900;margin:6px 0 3px;">■ 작업인원명단 및 연락처</div>
            <table style="font-size:10.5px;margin-bottom:6px;">
              <thead><tr><th style="width:24%;">구분</th><th style="width:26%;">성명</th><th style="width:50%;">연락처</th></tr></thead>
              <tbody>${workersRowsHtml || '<tr><td colspan="3">미기재</td></tr>'}</tbody>
            </table>

            <div style="font-weight:900;margin:6px 0 2px;">■ 용접 및 위험물 작업</div>
            ${weldingHtml}

            <div style="display:flex;justify-content:space-between;align-items:center;margin:8px 0 3px;">
              <span style="font-weight:900;">■ 준수사항</span>
              <span style="font-weight:900;padding:2px 8px;border:1px solid #334155;background:${cur.complianceSigned ? '#dcfce7' : '#fef9c3'};">
                확인서명: ${cur.complianceSigned ? '☑ 서명완료' : '☐ 미서명'}
              </span>
            </div>
            <div style="border:1.5px solid #1e293b;padding:6px 8px;font-size:10px;line-height:1.42;text-align:left;">
              <div>① 화재가 발생되지 않도록 관리감독을 철저히 한다. (소화기, 소화전 위치 및 사용법 숙지)</div>
              <div>② 현장 공사 책임자는 매일 작업 전 안전교육 (작업자 서명) 실시 후 안전교육일지 (현장관리자에게 제출)<br/><span style="padding-left:12px;">※ 안전교육 미 이수자 및 명찰 미 패용 시 공사장 출입 불가, 현장 안전책임자는 상시 상주를 원칙으로 한다.</span></div>
              <div>③ 현장 안전책임자는 상시 상주를 원칙으로 한다. ※ 부재시 안전책임자(부) 지정</div>
              <div>④ 공사장 정리/정돈, 청결 유지 후 작업 진행 (폐자재는 당일공사 종료 후 반출)</div>
              <div>⑤ 고소작업 (사다리 작업포함), 천장 작업 등은 안전 및 보건조치(산업안전보건법 준수) 후 작업 진행한다.</div>
              <div>⑥ 위험물 (유성페인트, 신나 등) 취급 시 신나는 희석하여 사용량만 반입하고, 남은 양은 외부 지정된 장소에 보관한다. 단, 신나 내부 반입 시 담당부서 협의 후 진행 가능.</div>
              <div>⑦ 용접 및 위험물 취급시 별도의 확인 필증을 방재실에서 발급받아 부착해야 한다. 도장작업 병행금지.</div>
              <div>⑧ 모든 작업은 사전 협의된 테넌트 시방서에 의거 시공한다. 지정된 장소 외 흡연을 금지한다.</div>
              <div>⑨ 작업 시 발생된 폐자재 등은 관련법 (폐기물관리법, 건설폐기물 재활용 촉진 법률)에 의거 운반 및 처리한다.</div>
              <div>⑩ 작업자 및 공구 자재의 반입, 출입은 지정된 통로를 이용한다.</div>
              <div>⑪ 안전수칙 위반 시 작업의 중지 및 철수를 요구 할 수 있다.</div>
            </div>
            <div style="background:#e2e8f0;border:1px solid #94a3b8;padding:5px 8px;font-size:9.8px;font-weight:700;text-align:left;margin-top:3px;">
              <div>※ 작업 신청서 야간 작업은 <span style="color:#dc2626;font-weight:900;">당일 18시까지 최종 방재실에 제출</span> 하여야 한다. (주간 작업은 2시간 전, 휴점일은 하루 전 18시까지)</div>
              <div style="padding-left:10px;">FAX제출시 작업신청서 3장 모두 같은 직인 날인된 것만 인정된다. (발주책임자 확인) 긴급 작업시 담당자 협의 후 진행한다.</div>
              <div style="padding-left:10px;">QR코드를 접속하여, 작성한 자료에 서명(날인)하여야 작업신청이 인정됩니다.</div>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;margin:8px 0 3px;">
              <span style="font-weight:900;">■ 책임사항</span>
              <span style="font-weight:900;padding:2px 8px;border:1px solid #334155;background:${cur.liabilitySigned ? '#dcfce7' : '#fef9c3'};">
                확인서명: ${cur.liabilitySigned ? '☑ 서명완료' : '☐ 미서명'}
              </span>
            </div>
            <div style="border:1.5px solid #1e293b;padding:6px 8px;font-size:10px;font-weight:900;line-height:1.45;text-align:left;">
              시설안전 담당의 안전수칙 위반사항 적발 및 시정요청에도 안전수칙 불이행으로 인한 사고 발생시 현장업체 관리자 및 발주부서 담당자는 모든 관리상의 민,형사상 책임 발생합니다. 업체 현장관리자와 발주부서 요청으로 추후 작업 진행 중 안전수칙 불이행 및 관리 미흡으로 인한 사고 발생시 작업을 요청한 공사 담당은 <span style="color:#dc2626;">산업안전보건법 및 중대재해처벌법 위반사항에 대한 법적 책임과 귀책사유가 발생</span> 될 수 있습니다.
            </div>

            <div style="text-align:center;font-weight:900;font-size:11.5px;margin:8px 0;padding:5px;background:#fef9c3;border:1px solid #ca8a04;">
              내용을 숙지하고, 위 사항에 모두 동의합니다. &nbsp;&nbsp; ${cur.agreed ? '☑ 동의함' : '☐ 미동의'}
            </div>

            <div style="display:flex;gap:10px;margin-top:6px;">
              <table style="flex:1;font-size:10.5px;">
                <tbody>
                  <tr><th rowspan="3" style="width:52px;background:#334155;color:#fff;">시공<br/>업체</th><th style="width:62px;">업체명</th><td style="font-weight:900;">${cur.contractorName || '-'}</td></tr>
                  <tr><th>대표자</th><td style="font-weight:900;">${cur.contractorCeo || '-'} (인)</td></tr>
                  <tr><th>전화번호</th><td>${cur.contractorPhone || '-'}</td></tr>
                </tbody>
              </table>
              <table style="flex:1;font-size:10.5px;">
                <tbody>
                  <tr><th rowspan="3" style="width:52px;background:#334155;color:#fff;">현장<br/>대리인</th><th style="width:62px;">성명</th><td style="font-weight:900;">${cur.agentName || '-'} (인)</td></tr>
                  <tr><th>직책</th><td>${cur.agentPosition || '-'}</td></tr>
                  <tr><th>연락처</th><td>${cur.agentPhone || '-'}</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        `;

        exportHtmlReport(
          mode,
          `작업신청서_${cur.brandName || '문서'}_${cur.date || getTodayIso()}.html`,
          `(${branchName}) 작업신청서`,
          printBody
        );
      };

      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#1f497d] text-white text-xl font-black py-3 rounded-2xl text-center mb-2.5 shadow">작업신청서 (출력용)</div>
          <div className="flex-1 overflow-y-auto border-2 border-slate-300 rounded-2xl p-2.5 bg-white text-[10.5px] space-y-2 max-h-[460px]">
            {/* 제목 & 감독부서 결재란 */}
            <div className="bg-slate-900 text-white text-center font-black py-1.5 rounded-lg tracking-[0.4em] text-xs">작업신청서</div>
            <table className="w-full border border-slate-500 text-[9px] text-center">
              <thead>
                <tr className="bg-sky-100 font-black">
                  <th rowSpan={2} className="border border-slate-500 w-9">감독<br />부서</th>
                  <th colSpan={2} className="border border-slate-500 py-0.5">발주</th>
                  <th colSpan={3} className="border border-slate-500 py-0.5">합의</th>
                </tr>
                <tr className="bg-sky-50 font-bold">
                  <th className="border border-slate-500 py-0.5">층관리자</th>
                  <th className="border border-slate-500 py-0.5">지원실장</th>
                  <th className="border border-slate-500 py-0.5">시설소장</th>
                  <th className="border border-slate-500 py-0.5">보안소장</th>
                  <th className="border border-slate-500 py-0.5">총무팀장</th>
                </tr>
              </thead>
              <tbody>
                <tr className="text-slate-400">
                  <td className="border border-slate-500 bg-slate-50 font-black text-slate-700">서명</td>
                  <td className="border border-slate-500 h-6">서명</td>
                  <td className="border border-slate-500">서명</td>
                  <td className="border border-slate-500">서명</td>
                  <td className="border border-slate-500">서명</td>
                  <td className="border border-slate-500">서명</td>
                </tr>
              </tbody>
            </table>

            {/* 기본 정보 */}
            <table className="w-full border border-slate-400">
              <tbody>
                <tr><th className="bg-slate-100 border p-1 w-14">브랜드</th><td className="border p-1 font-black">{cur.brandName || '-'}</td><th className="bg-slate-100 border p-1 w-12">인원</th><td className="border p-1 font-bold">{cur.workerCount || '0'}명</td></tr>
                <tr><th className="bg-slate-100 border p-1">위치</th><td className="border p-1 font-bold">{cur.workFloor || '-'}</td><th className="bg-slate-100 border p-1">업체명</th><td className="border p-1 font-bold">{cur.companyName || '-'}</td></tr>
                <tr><th className="bg-slate-100 border p-1">기간</th><td className="border p-1">{formatShortDate(cur.periodStart)}~{formatShortDate(cur.periodEnd)}</td><th className="bg-slate-100 border p-1">시간</th><td className="border p-1 font-bold">{cur.timeStart}~{cur.timeEnd}시</td></tr>
                <tr><th className="bg-slate-100 border p-1">작업내용</th><td colSpan={3} className="border p-1 font-bold">{cur.workContent || '-'}</td></tr>
                <tr><th className="bg-slate-100 border p-1">요청사항</th><td colSpan={3} className="border p-1 text-blue-700 font-bold">{cur.etcRequest || '-'}</td></tr>
                <tr><th className="bg-slate-100 border p-1">반출품목</th><td colSpan={3} className="border p-1">{cur.returnItems || '-'}</td></tr>
              </tbody>
            </table>

            {/* 작업인원명단 */}
            <div>
              <div className="font-black mb-0.5">■ 작업인원명단 및 연락처</div>
              <table className="w-full border border-slate-400 text-[10px]">
                <thead className="bg-slate-100">
                  <tr><th className="border p-1">구분</th><th className="border p-1">성명</th><th className="border p-1">연락처</th></tr>
                </thead>
                <tbody>
                  {workersList.map((w) => (
                    <tr key={w.role} className="text-center">
                      <td className="border p-1 bg-slate-50 font-bold">{w.role}</td>
                      <td className="border p-1 font-bold">{w.name || '-'}</td>
                      <td className="border p-1">{w.phone || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* 용접 및 위험물 작업 */}
            <div>
              <div className="font-black mb-0.5">■ 용접 및 위험물 작업</div>
              {hasWeldingOrOil ? (
                <div className="border border-slate-400 rounded-lg p-1.5 text-[10px] bg-slate-50 space-y-0.5">
                  <div><b>용접기:</b> 산소({wInfo.o2Qty || '-'} set) / 전기({wInfo.elecKw || '-'} Kw) / 알곤({wInfo.argonKw || '-'} Kw)</div>
                  <div><b>유성:</b> 페인트({oInfo.paintQty || '-'} ℓ) / 신나({oInfo.thinnerQty || '-'} ℓ)</div>
                </div>
              ) : (
                <div className="border border-slate-300 rounded-lg py-1 text-center text-[10px] font-bold bg-slate-50 text-slate-600">해당 없음</div>
              )}
            </div>

            {/* 준수사항 ①~⑪ 전문 */}
            <div className="space-y-1">
              <div className="flex items-center justify-between font-black">
                <span>■ 준수사항</span>
                <span className={`px-2 py-0.5 rounded text-[9.5px] ${cur.complianceSigned ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                  {cur.complianceSigned ? '✅ 확인서명 완료' : '⬜ 미서명'}
                </span>
              </div>
              <div className="border border-slate-700 p-2 rounded-lg text-[9.5px] leading-relaxed space-y-0.5">
                <p>① 화재가 발생되지 않도록 관리감독을 철저히 한다. (소화기, 소화전 위치 및 사용법 숙지)</p>
                <p>② 현장 공사 책임자는 매일 작업 전 안전교육 (작업자 서명) 실시 후 안전교육일지 (현장관리자에게 제출)<br /><span className="pl-2 text-slate-600">※ 안전교육 미 이수자 및 명찰 미 패용 시 공사장 출입 불가, 현장 안전책임자는 상시 상주를 원칙으로 한다.</span></p>
                <p>③ 현장 안전책임자는 상시 상주를 원칙으로 한다. ※ 부재시 안전책임자(부) 지정</p>
                <p>④ 공사장 정리/정돈, 청결 유지 후 작업 진행 (폐자재는 당일공사 종료 후 반출)</p>
                <p>⑤ 고소작업 (사다리 작업포함), 천장 작업 등은 안전 및 보건조치(산업안전보건법 준수) 후 작업 진행한다.</p>
                <p>⑥ 위험물 (유성페인트, 신나 등) 취급 시 신나는 희석하여 사용량만 반입하고, 남은 양은 외부 지정된 장소에 보관한다. 단, 신나 내부 반입 시 담당부서 협의 후 진행 가능.</p>
                <p>⑦ 용접 및 위험물 취급시 별도의 확인 필증을 방재실에서 발급받아 부착해야 한다. 도장작업 병행금지.</p>
                <p>⑧ 모든 작업은 사전 협의된 테넌트 시방서에 의거 시공한다. 지정된 장소 외 흡연을 금지한다.</p>
                <p>⑨ 작업 시 발생된 폐자재 등은 관련법 (폐기물관리법, 건설폐기물 재활용 촉진 법률)에 의거 운반 및 처리한다.</p>
                <p>⑩ 작업자 및 공구 자재의 반입, 출입은 지정된 통로를 이용한다.</p>
                <p>⑪ 안전수칙 위반 시 작업의 중지 및 철수를 요구 할 수 있다.</p>
              </div>
              <div className="bg-slate-200 p-1.5 rounded text-[9px] font-bold space-y-0.5">
                <p>※ 작업 신청서 야간 작업은 <span className="text-red-600 font-black">당일 18시까지 최종 방재실에 제출</span> 하여야 한다. (주간 작업은 2시간 전, 휴점일은 하루 전 18시까지)</p>
                <p>FAX제출시 작업신청서 3장 모두 같은 직인 날인된 것만 인정된다. (발주책임자 확인) 긴급 작업시 담당자 협의 후 진행한다.</p>
                <p>QR코드를 접속하여, 작성한 자료에 서명(날인)하여야 작업신청이 인정됩니다.</p>
              </div>
            </div>

            {/* 책임사항 전문 */}
            <div className="space-y-1">
              <div className="flex items-center justify-between font-black">
                <span>■ 책임사항</span>
                <span className={`px-2 py-0.5 rounded text-[9.5px] ${cur.liabilitySigned ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                  {cur.liabilitySigned ? '✅ 확인서명 완료' : '⬜ 미서명'}
                </span>
              </div>
              <div className="border border-slate-700 p-2 rounded-lg text-[9.5px] font-black leading-relaxed">
                시설안전 담당의 안전수칙 위반사항 적발 및 시정요청에도 안전수칙 불이행으로 인한 사고 발생시 현장업체 관리자 및 발주부서 담당자는 모든 관리상의 민,형사상 책임 발생합니다. 업체 현장관리자와 발주부서 요청으로 추후 작업 진행 중 안전수칙 불이행 및 관리 미흡으로 인한 사고 발생시 작업을 요청한 공사 담당은{' '}
                <span className="text-red-600">산업안전보건법 및 중대재해처벌법 위반사항에 대한 법적 책임과 귀책사유가 발생</span> 될 수 있습니다.
              </div>
            </div>

            {/* 동의 및 서명란 */}
            <div className="bg-amber-50 border border-amber-300 rounded-lg py-1.5 px-2 text-center font-black text-[10px]">
              내용을 숙지하고, 위 사항에 모두 동의합니다. &nbsp;{cur.agreed ? '☑ 동의함' : '☐ 미동의'}
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[10px]">
              <div className="border border-slate-400 rounded-lg p-1.5 bg-slate-50 space-y-0.5">
                <div className="font-black text-center bg-slate-700 text-white rounded py-0.5">시공업체</div>
                <div>업체명: <b>{cur.contractorName || '-'}</b></div>
                <div>대표자: <b>{cur.contractorCeo || '-'} (인)</b></div>
                <div>연락처: {cur.contractorPhone || '-'}</div>
              </div>
              <div className="border border-slate-400 rounded-lg p-1.5 bg-slate-50 space-y-0.5">
                <div className="font-black text-center bg-slate-700 text-white rounded py-0.5">현장대리인</div>
                <div>성명: <b>{cur.agentName || '-'} (인)</b></div>
                <div>직책: {cur.agentPosition || '-'}</div>
                <div>연락처: {cur.agentPhone || '-'}</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5 my-2.5">
            <button type="button" onClick={() => exportSingleWr('share')} className="bg-amber-300 font-black py-2 rounded-xl text-[11px]">공유</button>
            <button type="button" onClick={() => exportSingleWr('download')} className="bg-emerald-600 text-white font-black py-2 rounded-xl text-[11px]">html다운</button>
            <button type="button" onClick={() => exportSingleWr('pdf')} className="bg-red-600 text-white font-black py-2 rounded-xl text-[11px]">PDF</button>
            <button type="button" onClick={() => exportSingleWr('print')} className="bg-sky-500 text-white font-black py-2 rounded-xl text-[11px]">인쇄</button>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setPage(15)} className="flex-1 bg-slate-300 font-black py-3 rounded-2xl text-sm">←목록</button>
            <button type="button" onClick={() => { setWorkReqForm(cur); setPage(14); }} className="flex-1 bg-amber-500 text-white font-black py-3 rounded-2xl text-sm">수정하기</button>
            <button type="button" onClick={() => setPage(2)} className="flex-1 bg-[#2952ff] text-white font-black py-3 rounded-2xl text-sm">홈화면</button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 17: 환경개선 메뉴 ---
    if (page === 17) {
      const doneCnt = envRecords.filter((e) => e.status === 'completed').length;
      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#15803d] text-white text-2xl font-black py-4 rounded-2xl text-center mb-4 shadow">환경개선 관리 (월)</div>
          <div className="grid grid-cols-3 gap-2 mb-4 text-center">
            <div className="bg-slate-100 rounded-2xl p-2.5 border"><div className="text-[11px] font-bold text-slate-500">전체</div><div className="text-xl font-black">{envRecords.length}건</div></div>
            <div className="bg-amber-50 rounded-2xl p-2.5 border border-amber-200"><div className="text-[11px] font-bold text-amber-700">조치대기</div><div className="text-xl font-black text-amber-700">{envRecords.length - doneCnt}건</div></div>
            <div className="bg-emerald-50 rounded-2xl p-2.5 border border-emerald-200"><div className="text-[11px] font-bold text-emerald-700">개선완료</div><div className="text-xl font-black text-emerald-700">{doneCnt}건</div></div>
          </div>
          <div className="space-y-3 mb-auto">
            <button type="button" onClick={() => setPage(18)} className="w-full p-4 rounded-2xl bg-red-50 border-2 border-red-200 text-left flex justify-between items-center">
              <div><div className="font-black text-base text-red-800">1. 환경개선 사전등록 (AS-IS)</div><div className="text-xs font-bold text-red-600">개선 전 문제점 및 사진 등록</div></div><span className="text-2xl">📸</span>
            </button>
            <button type="button" onClick={() => setPage(19)} className="w-full p-4 rounded-2xl bg-blue-50 border-2 border-blue-200 text-left flex justify-between items-center">
              <div><div className="font-black text-base text-blue-800">2. 환경개선 결과등록 (TO-BE)</div><div className="text-xs font-bold text-blue-600">조치 내용 및 완료 사진 등록</div></div><span className="text-2xl">🛠️</span>
            </button>
            <button type="button" onClick={() => setPage(20)} className="w-full p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-200 text-left flex justify-between items-center">
              <div><div className="font-black text-base text-emerald-800">3. 환경개선 결과보고서</div><div className="text-xs font-bold text-emerald-600">AS-IS ▶ TO-BE 비교표 및 출력</div></div><span className="text-2xl">📊</span>
            </button>
          </div>
          <button type="button" onClick={() => setPage(2)} className="mt-6 w-full bg-slate-300 font-black py-4 rounded-2xl text-lg">← 홈화면으로</button>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 18: 환경개선 사전등록 (AS-IS) ---
    if (page === 18) {
      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#dc2626] text-white text-xl font-black py-3.5 rounded-2xl text-center mb-3 shadow">환경개선 사전등록 (AS-IS)</div>
          <div className="space-y-3 flex-1 text-xs">
            <div className="grid grid-cols-3 gap-2">
              <select
                value={envPreForm.floor}
                onChange={(e) => setEnvPreForm((p) => ({ ...p, floor: e.target.value }))}
                className="border-2 border-slate-300 rounded-xl p-2 font-black bg-white text-slate-900 focus:outline-none focus:border-red-500"
              >
                {NIGHT_FLOORS.map((f) => (
                  <option key={f} value={f} className="bg-white text-slate-900 font-black">
                    {f}
                  </option>
                ))}
              </select>
              <input value={envPreForm.location} onChange={(e) => setEnvPreForm((p) => ({ ...p, location: e.target.value }))} placeholder="상세 위치 (예: B2 동측 통로)" className="col-span-2 border-2 border-slate-300 rounded-xl p-2 font-bold bg-amber-50 text-slate-900 placeholder:text-slate-400" />
            </div>
            <textarea rows={3} value={envPreForm.problem} onChange={(e) => setEnvPreForm((p) => ({ ...p, problem: e.target.value }))} placeholder="문제점 및 개선 필요 내용 입력" className="w-full border-2 border-slate-300 rounded-xl p-2.5 font-bold bg-amber-50 text-slate-900 placeholder:text-slate-400" />
            <label className="h-36 rounded-2xl border-2 border-dashed border-red-300 bg-red-50 flex items-center justify-center cursor-pointer overflow-hidden">
              {envPreForm.beforePhoto ? <img src={envPreForm.beforePhoto} alt="AS-IS" className="w-full h-full object-cover" /> : <span className="font-black text-red-700">📷 개선 전(AS-IS) 사진 선택</span>}
              <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const b64 = await compressImageToBase64(f); if (b64) setEnvPreForm((p) => ({ ...p, beforePhoto: b64 })); }} />
            </label>
            <button
              type="button"
              onClick={async () => {
                if (!envPreForm.location.trim() || !envPreForm.problem.trim()) return showToast('위치와 문제점을 입력해주세요.');
                const rec = { id: generateId('env'), floor: envPreForm.floor, location: envPreForm.location.trim(), problem: envPreForm.problem.trim(), action: '', beforePhoto: envPreForm.beforePhoto, afterPhoto: '', regDate: getTodayIso(), completeDate: '', status: 'pending', author: userName, updatedAtMs: Date.now() };
                const next = [rec, ...envRecords];
                setEnvRecords(next);
                setEnvPreForm({ floor: '1F', location: '', problem: '', beforePhoto: '' });
                await saveStoreDoc('env_data', next, '사전등록(AS-IS) 저장 완료!');
              }}
              className="w-full bg-[#dc2626] text-white font-black py-3.5 rounded-2xl text-base shadow"
            >
              + AS-IS 사전등록 저장
            </button>
          </div>
          <div className="mt-4 flex gap-3">
            <button type="button" onClick={() => setPage(17)} className="flex-[0.42] bg-slate-300 font-black py-3.5 rounded-2xl text-lg">←이전</button>
            <button type="button" onClick={() => setPage(19)} className="flex-1 bg-[#2952ff] text-white font-black py-3.5 rounded-2xl text-lg shadow-lg">결과등록(TO-BE) →</button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 19: 환경개선 결과등록 (TO-BE) ---
    if (page === 19) {
      const targetRec = envRecords.find((e) => e.id === envResultForm.selectedId) || envRecords[0] || null;
      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#2952ff] text-white text-xl font-black py-3.5 rounded-2xl text-center mb-3 shadow">환경개선 결과등록 (TO-BE)</div>
          <div className="space-y-3 flex-1 text-xs">
            <select
              value={targetRec?.id || ''}
              onChange={(e) => {
                const found = envRecords.find((x) => x.id === e.target.value);
                setEnvResultForm({ selectedId: e.target.value, action: found?.action || '', completeDate: found?.completeDate || getTodayIso(), afterPhoto: found?.afterPhoto || '' });
              }}
              className="w-full border-2 border-slate-300 rounded-xl p-2.5 font-black bg-white text-slate-900 focus:outline-none focus:border-blue-600"
            >
              {!envRecords.length ? (
                <option value="" className="bg-white text-slate-900">사전등록 항목이 없습니다</option>
              ) : (
                envRecords.map((item) => (
                  <option key={item.id} value={item.id} className="bg-white text-slate-900 font-bold">
                    [{item.floor}] {item.location} ({item.status === 'completed' ? '완료' : '대기'})
                  </option>
                ))
              )}
            </select>
            {targetRec && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-2.5">
                <div className="font-black text-red-700">AS-IS 문제점: {targetRec.problem}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">등록일: {targetRec.regDate}</div>
              </div>
            )}
            <textarea rows={3} value={envResultForm.action} onChange={(e) => setEnvResultForm((p) => ({ ...p, action: e.target.value }))} placeholder="개선 조치 내용 입력" className="w-full border-2 border-slate-300 rounded-xl p-2.5 font-bold bg-blue-50 text-slate-900 placeholder:text-slate-400" />
            <input type="date" value={envResultForm.completeDate} onChange={(e) => setEnvResultForm((p) => ({ ...p, completeDate: e.target.value }))} className="w-full border-2 border-slate-300 rounded-xl p-2 font-black bg-white text-slate-900" />
            <label className="h-32 rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50 flex items-center justify-center cursor-pointer overflow-hidden">
              {envResultForm.afterPhoto ? <img src={envResultForm.afterPhoto} alt="TO-BE" className="w-full h-full object-cover" /> : <span className="font-black text-blue-700">📷 개선 후(TO-BE) 완료 사진 선택</span>}
              <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const b64 = await compressImageToBase64(f); if (b64) setEnvResultForm((p) => ({ ...p, afterPhoto: b64 })); }} />
            </label>
            <button
              type="button"
              onClick={async () => {
                if (!targetRec) return showToast('먼저 사전등록 항목을 등록하세요.');
                if (!envResultForm.action.trim()) return showToast('개선 조치 내용을 입력해주세요.');
                const next = envRecords.map((item) =>
                  item.id === targetRec.id ? { ...item, action: envResultForm.action.trim(), completeDate: envResultForm.completeDate || getTodayIso(), afterPhoto: envResultForm.afterPhoto || item.afterPhoto, status: 'completed', updatedAtMs: Date.now() } : item
                );
                setEnvRecords(next);
                await saveStoreDoc('env_data', next, '개선 결과(TO-BE) 저장 완료!');
                setPage(20);
              }}
              className="w-full bg-[#2952ff] text-white font-black py-3.5 rounded-2xl text-base shadow"
            >
              ✓ TO-BE 결과 저장 및 보고서 보기
            </button>
          </div>
          <div className="mt-4 flex gap-3">
            <button type="button" onClick={() => setPage(18)} className="flex-[0.42] bg-slate-300 font-black py-3.5 rounded-2xl text-lg">←이전</button>
            <button type="button" onClick={() => setPage(20)} className="flex-1 bg-emerald-600 text-white font-black py-3.5 rounded-2xl text-lg shadow-lg">결과보고서 →</button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 20: 환경개선 결과보고서 ---
    if (page === 20) {
      const exportEnv = (mode) => {
        const rows = envRecords
          .map((e, i) => `<tr><td>${i + 1}</td><td><b>${e.floor}</b><br/>${e.location}</td><td>${e.beforePhoto ? `<img src="${e.beforePhoto}" width="110" height="82"/>` : '-'}<div style="color:#dc2626;font-weight:bold;">${e.problem}</div></td><td>${e.afterPhoto ? `<img src="${e.afterPhoto}" width="110" height="82"/>` : '-'}<div style="color:#2563eb;font-weight:bold;">${e.action || '조치대기'}</div></td><td>${e.completeDate || e.regDate}</td></tr>`)
          .join('');
        exportHtmlReport(mode, `환경개선_결과보고서_${getTodayIso()}.html`, `(${branchName}) 환경개선 결과보고서`, `<h2>(${branchName}) 환경개선 결과보고서 (AS-IS ▶ TO-BE)</h2><table><thead><tr><th>NO</th><th>층/위치</th><th>개선 전 (AS-IS)</th><th>개선 후 (TO-BE)</th><th>완료일</th></tr></thead><tbody>${rows}</tbody></table>`);
      };

      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#15803d] text-white text-xl font-black py-3 rounded-2xl text-center mb-2.5 shadow">환경개선 결과보고</div>
          <div className="flex justify-end mb-2">
            <button
              type="button"
              onClick={async () => {
                if (!checkedEnvIds.length) return showToast('삭제할 항목을 체크해주세요.');
                const next = envRecords.filter((e) => !checkedEnvIds.includes(e.id));
                setEnvRecords(next);
                setCheckedEnvIds([]);
                await saveStoreDoc('env_data', next, '선택 환경개선 항목 삭제 완료');
              }}
              className="px-3 py-1.5 rounded-xl bg-red-100 text-red-700 font-black text-xs"
            >
              선택 삭제
            </button>
          </div>
          <div className="flex-1 overflow-y-auto space-y-2.5 max-h-[390px] mb-2.5">
            {envRecords.map((e) => (
              <div key={e.id} className="border-2 border-slate-200 rounded-2xl p-2.5 bg-slate-50 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 font-black">
                    <input type="checkbox" checked={checkedEnvIds.includes(e.id)} onChange={(ev) => setCheckedEnvIds((p) => (ev.target.checked ? [...p, e.id] : p.filter((id) => id !== e.id)))} />
                    <span>[{e.floor}] {e.location}</span>
                  </label>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${e.status === 'completed' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{e.status === 'completed' ? '개선완료' : '조치대기'}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-white border border-red-200 rounded-xl p-1.5 text-center">
                    <div className="h-20 bg-slate-100 rounded-lg overflow-hidden mb-1">{e.beforePhoto ? <img src={e.beforePhoto} alt="AS-IS" className="w-full h-full object-cover" /> : <div className="h-full flex items-center justify-center text-[10px] text-slate-400">사진없음</div>}</div>
                    <div className="text-[10px] font-black text-red-600">{e.problem}</div>
                  </div>
                  <div className="bg-white border border-blue-200 rounded-xl p-1.5 text-center">
                    <div className="h-20 bg-slate-100 rounded-lg overflow-hidden mb-1">{e.afterPhoto ? <img src={e.afterPhoto} alt="TO-BE" className="w-full h-full object-cover" /> : <div className="h-full flex items-center justify-center text-[10px] text-slate-400">조치대기</div>}</div>
                    <div className="text-[10px] font-black text-blue-700">{e.action || '조치대기'}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-4 gap-1.5 mb-2.5">
            <button type="button" onClick={() => exportEnv('share')} className="bg-amber-300 font-black py-2 rounded-xl text-[11px]">공유</button>
            <button type="button" onClick={() => exportEnv('download')} className="bg-emerald-600 text-white font-black py-2 rounded-xl text-[11px]">html다운</button>
            <button type="button" onClick={() => exportEnv('pdf')} className="bg-red-600 text-white font-black py-2 rounded-xl text-[11px]">PDF</button>
            <button type="button" onClick={() => exportEnv('print')} className="bg-sky-500 text-white font-black py-2 rounded-xl text-[11px]">인쇄</button>
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => setPage(17)} className="flex-[0.42] bg-slate-300 font-black py-3.5 rounded-2xl text-lg">←메뉴</button>
            <button type="button" onClick={() => setPage(2)} className="flex-1 bg-[#2952ff] text-white font-black py-3.5 rounded-2xl text-xl shadow-lg">홈화면 →</button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 21: 수광비 종류 ---
    if (page === 21) {
      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#1f497d] text-white text-2xl font-black py-3.5 rounded-2xl text-center mb-3 shadow">수광비 종류</div>
          <div className="bg-sky-500 text-white font-black text-center py-2 rounded-xl text-sm mb-3 shadow-sm">자료등록</div>
          <div className="space-y-2.5 mb-auto">
            {UTILITY_CATEGORIES.map((c) => {
              const active = selectedUtilCat === c.key;
              return (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setSelectedUtilCat(c.key)}
                  onDoubleClick={() => setPage(c.page)}
                  className={`w-full py-4 rounded-2xl font-black text-base transition shadow-sm ${
                    active ? 'bg-[#2952ff] text-white shadow-md' : 'bg-slate-300 text-slate-800 hover:bg-slate-400/70'
                  }`}
                >
                  {c.num}. {c.label}
                </button>
              );
            })}
            <button type="button" onClick={() => setPage(26)} className="w-full py-3 rounded-2xl font-black text-sm bg-emerald-600 text-white shadow mt-2">
              📊 수광비 분석(1)·(2) 바로가기 →
            </button>
          </div>
          <div className="mt-5 flex gap-3">
            <button type="button" onClick={() => setPage(2)} className="flex-[0.42] bg-slate-300 font-black py-3.5 rounded-2xl text-lg">←이전</button>
            <button
              type="button"
              onClick={() => {
                const found = UTILITY_CATEGORIES.find((c) => c.key === selectedUtilCat);
                setPage(found ? found.page : 22);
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

    // --- PAGE 22~25: 수광비 (자료등록) + 엑셀 복사·붙여넣기 ---
    if (page >= 22 && page <= 25) {
      const cat = UTILITY_CATEGORIES.find((c) => c.page === page) || UTILITY_CATEGORIES[0];
      const catData = utilityBook[cat.key];

      const updateCell = (metric, year, mIdx, val) => {
        const cleaned = String(val).replace(/,/g, '').trim();
        const num = cleaned === '' ? null : Number(cleaned);
        if (cleaned !== '' && !Number.isFinite(num)) return;
        const next = JSON.parse(JSON.stringify(utilityBook));
        next[cat.key][metric][year][mIdx] = num;
        commitUtilityBook(next, { immediate: false });
      };

      const handleDirectCellPaste = (e, metric, yIdx, mIdx) => {
        const text = e.clipboardData?.getData('text') || '';
        if (!text.includes('\t') && !text.includes('\n')) return; // 단일 숫자는 일반 붙여넣기
        e.preventDefault();
        const { nextBook, updatedCount } = applyExcelPasteToUtility(utilityBook, cat.key, metric, text, yIdx, mIdx);
        commitUtilityBook(nextBook, {
          immediate: true,
          toastMsg: `엑셀 ${updatedCount}개 셀 입력 및 PC·모바일 실시간 저장 완료!`
        });
      };

      const renderUtilityTable = (metric, title) => (
        <div className="border-2 border-slate-300 rounded-2xl overflow-hidden bg-white">
          <div className="bg-slate-100 px-2.5 py-1.5 flex items-center justify-between border-b">
            <span className="text-[11px] font-black text-slate-800">{title}</span>
            <button
              type="button"
              onClick={() => setExcelPasteModal({ open: true, catKey: cat.key, metric, startYearIdx: 0, startMonthIdx: 0, text: '' })}
              className="bg-emerald-600 text-white text-[10px] font-black px-2 py-1 rounded-lg flex items-center gap-1"
            >
              <ClipboardPaste className="w-3 h-3"/>엑셀 붙여넣기
            </button>
          </div>
          <table className="w-full text-[10px] text-center border-collapse">
            <thead>
              <tr className="bg-sky-200 font-black">
                <th className="border p-1 w-10">월별</th>
                {UTILITY_YEARS.map((y) => <th key={y} className="border p-1">{y}년</th>)}
              </tr>
            </thead>
            <tbody>
              <tr className="bg-amber-50 font-black">
                <td className="border p-1">합계</td>
                {UTILITY_YEARS.map((y) => {
                  const st = calcColStats(catData[metric][y]);
                  return <td key={y} className="border p-1 text-right pr-1.5">{st.sum === null ? '-' : formatComma(st.sum)}</td>;
                })}
              </tr>
              <tr className="bg-yellow-300 font-black">
                <td className="border p-1">평균</td>
                {UTILITY_YEARS.map((y) => {
                  const st = calcColStats(catData[metric][y]);
                  return <td key={y} className="border p-1 text-right pr-1.5">{st.avg === null ? '-' : formatComma(st.avg)}</td>;
                })}
              </tr>
              {UTILITY_MONTHS.map((m, mIdx) => (
                <tr key={m} className="border-b">
                  <td className="border p-1 font-black bg-slate-50">{m}월</td>
                  {UTILITY_YEARS.map((y, yIdx) => {
                    const v = catData[metric][y][mIdx];
                    return (
                      <td key={y} className="border p-0">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={v === null || v === undefined ? '' : formatComma(v)}
                          onChange={(e) => updateCell(metric, y, mIdx, e.target.value)}
                          onPaste={(e) => handleDirectCellPaste(e, metric, yIdx, mIdx)}
                          placeholder="-"
                          className="w-full px-1 py-1 text-right font-bold bg-transparent focus:bg-amber-100 focus:outline-none"
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
         </table>
        </div>
      );

      // 단위당 단가표 (비용 ÷ 사용량 실시간 자동계산)
      const renderUnitPriceTable = () => (
        <div className="border-2 border-indigo-300 rounded-2xl overflow-hidden bg-white">
          <div className="bg-indigo-50 px-2.5 py-1.5 flex items-center justify-between border-b border-indigo-200">
            <span className="text-[11px] font-black text-indigo-900">{cat.unitPriceTitle}</span>
            <span className="bg-indigo-600 text-white text-[9.5px] font-black px-2 py-0.5 rounded-md">자동계산 (비용÷사용량)</span>
          </div>
          <table className="w-full text-[10px] text-center border-collapse">
            <thead>
              <tr className="bg-sky-200 font-black">
                <th className="border p-1 w-10">월별</th>
                {UTILITY_YEARS.map((y) => <th key={y} className="border p-1">{y}년</th>)}
              </tr>
            </thead>
            <tbody>
              <tr className="bg-amber-50 font-black">
                <td className="border p-1">합계</td>
                {UTILITY_YEARS.map((y) => {
                  const val = calcAnnualUnitPrice(catData.cost[y], catData.usage[y]);
                  return <td key={y} className="border p-1 text-right pr-1.5">{formatUnitPrice(val, cat.priceDecimals)}</td>;
                })}
              </tr>
              <tr className="bg-yellow-300 font-black">
                <td className="border p-1">평균</td>
                {UTILITY_YEARS.map((y) => {
                  const val = calcAnnualUnitPrice(catData.cost[y], catData.usage[y]);
                  return <td key={y} className="border p-1 text-right pr-1.5">{formatUnitPrice(val, cat.priceDecimals)}</td>;
                })}
              </tr>
              {UTILITY_MONTHS.map((m, mIdx) => (
                <tr key={m} className="border-b">
                  <td className="border p-1 font-black bg-slate-50">{m}월</td>
                  {UTILITY_YEARS.map((y) => {
                    const val = calcUnitPriceValue(catData.cost[y][mIdx], catData.usage[y][mIdx]);
                    return (
                      <td key={y} className="border px-1.5 py-1 text-right font-black text-slate-800 bg-slate-50/40">
                        {formatUnitPrice(val, cat.priceDecimals)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#1f497d] text-white text-xl font-black py-3 rounded-2xl text-center mb-2 shadow">수광비(자료등록)</div>
          {/* 상단 4종 전환 탭 */}
          <div className="grid grid-cols-4 gap-1 mb-2">
            {UTILITY_CATEGORIES.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => { setSelectedUtilCat(c.key); setPage(c.page); }}
                className={`py-2 rounded-xl text-xs font-black ${c.page === page ? 'bg-[#2952ff] text-white shadow' : 'bg-slate-300 text-slate-800'}`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between gap-1.5 mb-2">
            <span className="text-[10px] font-bold text-slate-600 truncate">
              {utilitySyncState === 'saving'
                ? '☁️ 실시간 저장 중...'
                : utilitySyncState === 'synced'
                ? '✅ PC·모바일 실시간 연동됨'
                : utilitySyncState === 'error'
                ? '⚠️ 연동 오류 (새로고침 확인)'
                : '※ 입력·붙여넣기 시 자동 실시간 저장'}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => syncUtilityFromCloud(true)}
                className="bg-indigo-600 text-white text-[11px] font-black px-2.5 py-1.5 rounded-xl shadow"
              >
                새로고침
              </button>
              <button
                type="button"
                onClick={() => commitUtilityBook(utilityBook, { immediate: true, toastMsg: `수광비(${cat.label}) 클라우드 저장 완료!` })}
                className="bg-purple-700 text-white text-[11px] font-black px-2.5 py-1.5 rounded-xl shadow"
              >
                클라우드저장
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto space-y-3 max-h-[430px] pr-0.5 mb-2.5">
            {renderUtilityTable('usage', cat.usageTitle)}
            {renderUtilityTable('cost', cat.costTitle)}
            {renderUnitPriceTable()}
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => setPage(21)} className="flex-[0.42] bg-slate-300 font-black py-3.5 rounded-2xl text-lg">←이전</button>
            <button type="button" onClick={() => setPage(26)} className="flex-1 bg-[#2952ff] text-white font-black py-3.5 rounded-2xl text-xl shadow-lg">다음 →</button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    // 수광비 클라우드 수동/자동 불러오기
  const syncUtilityFromCloud = async (showFeedback = false) => {
    if (syncPaused) {
      if (showFeedback) showToast('⏸️ 현재 자동연동 정지 상태입니다.');
      return;
    }
    try {
      if (isFirebaseReal && !user && authRef.current && !authRef.current.currentUser) {
        await signInAnonymously(authRef.current).catch(() => null);
      }
      if (!isFirebaseReal || !dbRef.current) {
        if (showFeedback) showToast(`⚠️ 클라우드 미연결: ${cloudErrorMsg || '서버설정을 확인해주세요.'}`);
        return;
      }
      const snap = await getDoc(doc(dbRef.current, 'artifacts', APP_ID, 'public', 'data', 'bms_cloud_store', 'utility_book_v2'));
      setCloudConnected(true);
      if (!snap.exists()) {
        if (showFeedback) showToast('ℹ️ 클라우드에 저장된 수광비 자료가 아직 없습니다. [클라우드저장]을 먼저 눌러주세요.');
        return;
      }
      const data = snap.data() || {};
      const parsed = safeParseJson(data.payloadJson);
      const ts = Number(data.updatedAtMs) || Date.now();
      if (parsed && parsed.elec && (showFeedback || ts > lastUtilityTsRef.current)) {
        lastUtilityTsRef.current = ts;
        const normalized = normalizeUtilityBook(parsed);
        setUtilityBook(normalized);
        await idbSetItem('utility_book_v2', { data: normalized, updatedAtMs: ts });
        setUtilitySyncState('synced');
        if (showFeedback) showToast('✅ 최신 수광비 자료를 클라우드에서 불러왔습니다!');
      } else if (showFeedback) {
        showToast('✅ 이미 최신 수광비 자료입니다.');
      }
    } catch (e) {
      const errMsg = formatFirebaseError(e);
      setUtilitySyncState('error');
      setCloudErrorMsg(errMsg);
      if (showFeedback) showToast(`⚠️ 수광비 동기화 오류: ${errMsg}`);
    }
  };

  // 수광비 수정 즉시 로컬 저장 + 자동 클라우드 업로드 (입력 0.7초 디바운스 / 붙여넣기 즉시)
  const commitUtilityBook = (nextBook, { immediate = false, toastMsg = '' } = {}) => {
    const normalized = normalizeUtilityBook(nextBook);
    const nowMs = Date.now();
    lastUtilityTsRef.current = nowMs;
    setUtilityBook(normalized);
    idbSetItem('utility_book_v2', { data: normalized, updatedAtMs: nowMs });

    if (utilityAutoSaveTimerRef.current) {
      clearTimeout(utilityAutoSaveTimerRef.current);
      utilityAutoSaveTimerRef.current = null;
    }

    const pushToCloud = async () => {
      setUtilitySyncState('saving');
      const ok = await saveStoreDoc('utility_book_v2', normalized, toastMsg);
      setUtilitySyncState(ok ? 'synced' : syncPaused ? '' : 'error');
    };

    if (immediate) {
      pushToCloud();
    } else {
      setUtilitySyncState('saving');
      utilityAutoSaveTimerRef.current = setTimeout(() => {
        pushToCloud();
      }, 700);
    }
  };

  // 수광비 화면(21P~28P) 진입 및 모바일 앱 복귀 시 최신 자료 자동 동기화
  useEffect(() => {
    if (syncPaused || !authReady || !isFirebaseReal || page < 21 || page > 28) return;
    syncUtilityFromCloud(false);
    const handleVisible = () => {
      if (document.visibilityState === 'visible') syncUtilityFromCloud(false);
    };
    document.addEventListener('visibilitychange', handleVisible);
    return () => document.removeEventListener('visibilitychange', handleVisible);
  }, [page, authReady, isFirebaseReal, syncPaused]);  
    }

    // --- PAGE 26: 수광비 분석(1) (4종 기간·년도 비교) ---
    const sumRange = (arr = [], sM, eM) => {
      let s = 0;
      let has = false;
      for (let m = Math.min(sM, eM); m <= Math.max(sM, eM); m++) {
        const v = arr[m - 1];
        if (v !== null && v !== undefined && Number.isFinite(Number(v))) {
          s += Number(v);
          has = true;
        }
      }
      return has ? s : null;
    };
    const fmtDiffPct = (a, b) => {
      if (a === null || b === null || b === 0) return '-';
      const p = ((a - b) / b) * 100;
      return `${p > 0 ? '+' : ''}${p.toFixed(1)}%`;
    };
    const fmtDiffVal = (a, b, isMillion = false) => {
      if (a === null || b === null) return '-';
      const d = isMillion ? (a - b) / 1000000 : a - b;
      return isMillion ? `${d > 0 ? '+' : ''}${d.toFixed(2)}` : `${d > 0 ? '+' : ''}${formatComma(Math.round(d))}`;
    };

    if (page === 26) {
      const exportAn1 = (mode) => {
        const rows = UTILITY_CATEGORIES.map((c) => {
          const uA = sumRange(utilityBook[c.key].usage[anYearA], anMonthStart, anMonthEnd);
          const uB = sumRange(utilityBook[c.key].usage[anYearB], anMonthStart, anMonthEnd);
          const cA = sumRange(utilityBook[c.key].cost[anYearA], anMonthStart, anMonthEnd);
          const cB = sumRange(utilityBook[c.key].cost[anYearB], anMonthStart, anMonthEnd);
          return `<tr><td rowspan="2"><b>${c.label}</b></td><td>${c.unit}</td><td>${uA === null ? '-' : formatComma(uA)}</td><td>${uB === null ? '-' : formatComma(uB)}</td><td>${fmtDiffPct(uA, uB)}</td><td>${fmtDiffVal(uA, uB)}</td></tr><tr><td>백만</td><td>${cA === null ? '-' : (cA / 1e6).toFixed(1)}</td><td>${cB === null ? '-' : (cB / 1e6).toFixed(1)}</td><td>${fmtDiffPct(cA, cB)}</td><td>${fmtDiffVal(cA, cB, true)}</td></tr>`;
        }).join('');
        exportHtmlReport(mode, `수광비분석1_${anYearA}vs${anYearB}.html`, `(${branchName}) 수광비 분석(1)`, `<h2>(${branchName}) 수광비 분석(1) [${anYearA} vs ${anYearB} / ${anMonthStart}월~${anMonthEnd}월]</h2><table><thead><tr><th>구분</th><th>단위</th><th>${anYearA}</th><th>${anYearB}</th><th>성장률</th><th>증감</th></tr></thead><tbody>${rows}</tbody></table>`);
      };

      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#1f497d] text-white text-xl font-black py-3 rounded-2xl text-center mb-2.5 shadow">수광비 분석(1)</div>
          {/* 기간(년도 Vs 년도, 월 ~ 월) 스크롤 선택 */}
          <div className="bg-slate-100 border-2 border-slate-300 rounded-2xl p-2 mb-2.5 flex items-center gap-2 text-xs font-black">
            <div className="bg-slate-900 text-white px-2.5 py-4 rounded-xl text-center shrink-0">기간</div>
            <div className="flex-1 space-y-1.5">
              <div className="flex items-center gap-1.5">
                <span className="bg-slate-900 text-white px-2 py-1 rounded-lg">년도</span>
                <select value={anYearA} onChange={(e) => setAnYearA(e.target.value)} className="bg-[#2952ff] text-white rounded-lg px-2 py-1 font-black">
                  {UTILITY_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
                <span>Vs</span>
                <select value={anYearB} onChange={(e) => setAnYearB(e.target.value)} className="bg-sky-100 border border-slate-400 rounded-lg px-2 py-1 font-black">
                  {UTILITY_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="bg-slate-900 text-white px-2.5 py-1 rounded-lg">월</span>
                <select value={anMonthStart} onChange={(e) => setAnMonthStart(Number(e.target.value))} className="bg-[#2952ff] text-white rounded-lg px-2 py-1 font-black">
                  {UTILITY_MONTHS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
                <span>월 ~</span>
                <select value={anMonthEnd} onChange={(e) => setAnMonthEnd(Number(e.target.value))} className="bg-[#2952ff] text-white rounded-lg px-2 py-1 font-black">
                  {UTILITY_MONTHS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
                <span>월</span>
              </div>
            </div>
          </div>
          {/* 4종 비교 테이블 */}
          <div className="flex-1 overflow-y-auto space-y-2 mb-2.5 text-[11px]">
            <div className="grid grid-cols-[56px_30px_1fr_1fr_52px_58px] gap-1 text-center font-black bg-sky-100 py-1.5 rounded-xl">
              <span>구분</span><span>단위</span><span>{anYearA.slice(-2)}년</span><span>{anYearB.slice(-2)}년</span><span>성장률</span><span>증감</span>
            </div>
            {UTILITY_CATEGORIES.map((c) => {
              const uA = sumRange(utilityBook[c.key].usage[anYearA], anMonthStart, anMonthEnd);
              const uB = sumRange(utilityBook[c.key].usage[anYearB], anMonthStart, anMonthEnd);
              const cA = sumRange(utilityBook[c.key].cost[anYearA], anMonthStart, anMonthEnd);
              const cB = sumRange(utilityBook[c.key].cost[anYearB], anMonthStart, anMonthEnd);
              return (
                <div key={c.key} className="grid grid-cols-[56px_1fr] gap-1 items-stretch">
                  <button type="button" onClick={() => { setAn2Category(c.key); setPage(27); }} className="bg-[#2952ff] text-white font-black rounded-xl p-1 text-[11px] flex flex-col items-center justify-center">
                    <span>{c.num}</span><span>{c.label}</span>
                  </button>
                  <div className="space-y-1">
                    <div className="grid grid-cols-[30px_1fr_1fr_52px_58px] gap-1 text-center font-black bg-amber-50 border rounded-lg py-1.5 items-center">
                      <span className="text-[10px] text-slate-600">{c.unit}</span>
                      <span>{uA === null ? '-' : formatComma(uA)}</span>
                      <span>{uB === null ? '-' : formatComma(uB)}</span>
                      <span className="text-blue-700">{fmtDiffPct(uA, uB)}</span>
                      <span className="text-blue-700">{fmtDiffVal(uA, uB)}</span>
                    </div>
                    <div className="grid grid-cols-[30px_1fr_1fr_52px_58px] gap-1 text-center font-black bg-yellow-50 border rounded-lg py-1.5 items-center">
                      <span className="text-[10px] text-slate-600">백만</span>
                      <span>{cA === null ? '-' : (cA / 1e6).toFixed(1)}</span>
                      <span>{cB === null ? '-' : (cB / 1e6).toFixed(1)}</span>
                      <span className="text-red-600">{fmtDiffPct(cA, cB)}</span>
                      <span className="text-red-600">{fmtDiffVal(cA, cB, true)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="grid grid-cols-3 gap-1.5 mb-2.5">
            <button type="button" onClick={() => exportAn1('share')} className="bg-amber-300 font-black py-2 rounded-xl text-[11px]">공유(.html)</button>
            <button type="button" onClick={() => exportAn1('download')} className="bg-emerald-600 text-white font-black py-2 rounded-xl text-[11px]">html(다운)</button>
            <button type="button" onClick={() => exportAn1('print')} className="bg-sky-500 text-white font-black py-2 rounded-xl text-[11px]">인쇄</button>
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => setPage(21)} className="flex-[0.42] bg-slate-300 font-black py-3.5 rounded-2xl text-lg">←이전</button>
            <button type="button" onClick={() => setPage(26)} className="flex-1 bg-[#2952ff] text-white font-black py-3.5 rounded-2xl text-xl shadow-lg">다음 →</button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 26: 수광비 분석(1) (4종 기간·년도 비교) ---
    if (page === 27) {
      const activeCat2 = UTILITY_CATEGORIES.find((c) => c.key === an2Category) || UTILITY_CATEGORIES[0];
      const mMin = Math.min(an2MonthStart, an2MonthEnd);
      const mMax = Math.max(an2MonthStart, an2MonthEnd);
      const monthsSlice = UTILITY_MONTHS.filter((m) => m >= mMin && m <= mMax);
      const cumUA = sumRange(utilityBook[activeCat2.key].usage[anYearA], mMin, mMax);
      const cumUB = sumRange(utilityBook[activeCat2.key].usage[anYearB], mMin, mMax);
      const cumCA = sumRange(utilityBook[activeCat2.key].cost[anYearA], mMin, mMax);
      const cumCB = sumRange(utilityBook[activeCat2.key].cost[anYearB], mMin, mMax);

      const exportAn2 = (mode) => {
        const mRows = monthsSlice
          .map((m) => {
            const uA = utilityBook[activeCat2.key].usage[anYearA][m - 1];
            const uB = utilityBook[activeCat2.key].usage[anYearB][m - 1];
            return `<tr><td><b>${m}월</b></td><td>${uA === null ? '-' : formatComma(uA)}</td><td>${uB === null ? '-' : formatComma(uB)}</td><td>${fmtDiffPct(uA, uB)}</td><td>${fmtDiffVal(uA, uB)}</td></tr>`;
          })
          .join('');
        exportHtmlReport(mode, `수광비분석2_${activeCat2.label}_${anYearA}vs${anYearB}.html`, `(${branchName}) 수광비 분석(2)`, `<h2>(${branchName}) 수광비 월별 분석 - ${activeCat2.label} (${mMin}월~${mMax}월)</h2><table><thead><tr><th>구분</th><th>${anYearA}</th><th>${anYearB}</th><th>성장률</th><th>증감</th></tr></thead><tbody><tr><td><b>누적(합계)</b></td><td>${cumUA === null ? '-' : formatComma(cumUA)}</td><td>${cumUB === null ? '-' : formatComma(cumUB)}</td><td>${fmtDiffPct(cumUA, cumUB)}</td><td>${fmtDiffVal(cumUA, cumUB)}</td></tr>${mRows}</tbody></table>`);
      };

      return (
        <PageShell deviceMode={previewDevice}>
          <div className="bg-[#1f497d] text-white text-xl font-black py-3 rounded-2xl text-center mb-2 shadow">수광비 분석(2)</div>
          <div className="grid grid-cols-4 gap-1 mb-2">
            {UTILITY_CATEGORIES.map((c) => (
              <button key={c.key} type="button" onClick={() => setAn2Category(c.key)} className={`py-1.5 rounded-xl text-[11px] font-black ${an2Category === c.key ? 'bg-[#2952ff] text-white' : 'bg-slate-200 text-slate-800'}`}>{c.label}</button>
            ))}
          </div>
          <div className="bg-slate-100 border-2 border-slate-300 rounded-2xl p-2 mb-2 flex items-center gap-2 text-xs font-black">
            <div className="bg-slate-900 text-white px-2.5 py-3.5 rounded-xl shrink-0">기간</div>
            <div className="flex-1 space-y-1">
              <div className="flex items-center gap-1.5">
                <span className="bg-slate-900 text-white px-2 py-0.5 rounded">년도</span>
                <select value={anYearA} onChange={(e) => setAnYearA(e.target.value)} className="bg-[#2952ff] text-white rounded px-1.5 py-0.5">{UTILITY_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}</select>
                <span>Vs</span>
                <select value={anYearB} onChange={(e) => setAnYearB(e.target.value)} className="bg-sky-100 border rounded px-1.5 py-0.5">{UTILITY_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}</select>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="bg-slate-900 text-white px-2.5 py-0.5 rounded">월</span>
                <select value={an2MonthStart} onChange={(e) => setAn2MonthStart(Number(e.target.value))} className="bg-[#2952ff] text-white rounded px-1.5 py-0.5">{UTILITY_MONTHS.map((m) => <option key={m} value={m}>{m}</option>)}</select>
                <span>월 ~</span>
                <select value={an2MonthEnd} onChange={(e) => setAn2MonthEnd(Number(e.target.value))} className="bg-[#2952ff] text-white rounded px-1.5 py-0.5">{UTILITY_MONTHS.map((m) => <option key={m} value={m}>{m}</option>)}</select>
                <span>월</span>
              </div>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto space-y-1.5 max-h-[340px] mb-2 text-[10.5px]">
            <div className="grid grid-cols-[54px_28px_1fr_1fr_48px_54px] gap-1 text-center font-black bg-sky-100 py-1.5 rounded-xl">
              <span>구분</span><span>단위</span><span>{anYearA}</span><span>{anYearB}</span><span>성장률</span><span>증감</span>
            </div>
            {[
              { label: '누적\n(합계)', uA: cumUA, uB: cumUB, cA: cumCA, cB: cumCB, highlight: true },
              ...monthsSlice.map((m) => ({
                label: `${m}월`,
                uA: utilityBook[activeCat2.key].usage[anYearA][m - 1],
                uB: utilityBook[activeCat2.key].usage[anYearB][m - 1],
                cA: utilityBook[activeCat2.key].cost[anYearA][m - 1],
                cB: utilityBook[activeCat2.key].cost[anYearB][m - 1],
                highlight: false
              }))
            ].map((row) => (
              <div key={row.label} className="grid grid-cols-[54px_1fr] gap-1 items-stretch">
                <div className={`rounded-xl font-black text-center flex items-center justify-center whitespace-pre-line p-1 ${row.highlight ? 'bg-slate-700 text-white' : 'bg-slate-300 text-slate-900'}`}>
                  {row.label}
                </div>
                <div className="space-y-0.5">
                  <div className="grid grid-cols-[28px_1fr_1fr_48px_54px] gap-1 text-center font-black bg-amber-50 border rounded-lg py-1 items-center">
                    <span className="text-[9px] text-slate-600">{activeCat2.unit}</span>
                    <span>{row.uA === null ? '-' : formatComma(row.uA)}</span>
                    <span>{row.uB === null ? '-' : formatComma(row.uB)}</span>
                    <span className="text-blue-700">{fmtDiffPct(row.uA, row.uB)}</span>
                    <span className="text-blue-700">{fmtDiffVal(row.uA, row.uB)}</span>
                  </div>
                  <div className="grid grid-cols-[28px_1fr_1fr_48px_54px] gap-1 text-center font-black bg-yellow-50 border rounded-lg py-1 items-center">
                    <span className="text-[9px] text-slate-600">백만</span>
                    <span>{row.cA === null ? '-' : (row.cA / 1e6).toFixed(1)}</span>
                    <span>{row.cB === null ? '-' : (row.cB / 1e6).toFixed(1)}</span>
                    <span className="text-red-600">{fmtDiffPct(row.cA, row.cB)}</span>
                    <span className="text-red-600">{fmtDiffVal(row.cA, row.cB, true)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-1.5 mb-2.5">
            <button type="button" onClick={() => exportAn2('share')} className="bg-amber-300 font-black py-2 rounded-xl text-[11px]">공유(.html)</button>
            <button type="button" onClick={() => exportAn2('download')} className="bg-emerald-600 text-white font-black py-2 rounded-xl text-[11px]">html(다운)</button>
            <button type="button" onClick={() => exportAn2('print')} className="bg-sky-500 text-white font-black py-2 rounded-xl text-[11px]">인쇄</button>
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => setPage(26)} className="flex-[0.42] bg-slate-300 font-black py-3.5 rounded-2xl text-lg">←이전</button>
            <button type="button" onClick={() => { setAn3Category(an2Category); setPage(28); }} className="flex-1 bg-[#2952ff] text-white font-black py-3.5 rounded-2xl text-lg shadow-lg">분석(3) 그래프 →</button>
          </div>
          {renderFooterBar()}
        </PageShell>
      );
    }

    // --- PAGE 28: 수광비 분석(3) (월별 그래프 + 금년/전년 평균선 및 숨기기) ---
    const activeCat3 = UTILITY_CATEGORIES.find((c) => c.key === an3Category) || UTILITY_CATEGORIES[0];
    const cat3Data = utilityBook[activeCat3.key];

    const getSeries = (year) =>
      UTILITY_MONTHS.map((_, idx) => {
        if (an3Metric === 'usage') return cat3Data.usage[year][idx];
        if (an3Metric === 'cost') return cat3Data.cost[year][idx];
        return calcUnitPriceValue(cat3Data.cost[year][idx], cat3Data.usage[year][idx]);
      });

    const seriesA = getSeries(anYearA);
    const seriesB = getSeries(anYearB);

    const calcSeriesAvg = (arr, year) => {
      if (an3Metric === 'unitPrice') return calcAnnualUnitPrice(cat3Data.cost[year], cat3Data.usage[year]);
      const nums = arr.filter((v) => v !== null && v !== undefined && Number.isFinite(Number(v))).map(Number);
      if (!nums.length) return null;
      return nums.reduce((s, n) => s + n, 0) / nums.length;
    };

    const avgA = calcSeriesAvg(seriesA, anYearA);
    const avgB = calcSeriesAvg(seriesB, anYearB);

    const allNums = [...seriesA, ...seriesB, avgA, avgB].filter((v) => v !== null && v !== undefined && Number.isFinite(Number(v))).map(Number);
    const maxVal = allNums.length ? Math.max(...allNums) * 1.15 : 100;
    const safeMax = maxVal > 0 ? maxVal : 100;

    const metricLabel = an3Metric === 'usage' ? `사용량 (${activeCat3.unit})` : an3Metric === 'cost' ? '금액 (원)' : '단가 (원)';
    const fmtGraphVal = (v) => {
      if (v === null || v === undefined || !Number.isFinite(Number(v))) return '-';
      if (an3Metric === 'unitPrice') return formatUnitPrice(v, activeCat3.priceDecimals);
      return formatComma(Math.round(Number(v)));
    };
    const fmtAxisTick = (v) => {
      if (v >= 100000000) return `${(v / 100000000).toFixed(1)}억`;
      if (v >= 1000000) return `${(v / 1000000).toFixed(1)}M`;
      if (v >= 10000) return `${Math.round(v / 1000)}K`;
      return formatComma(Math.round(v));
    };

    // SVG 좌표 계산 (가로 1~12월, 세로 0~safeMax)
    const svgW = 350;
    const svgH = 225;
    const padL = 44;
    const padR = 10;
    const padT = 18;
    const padB = 26;
    const plotW = svgW - padL - padR;
    const plotH = svgH - padT - padB;
    const slotW = plotW / 12;
    const barW = Math.max(6, slotW * 0.34);
    const toY = (v) => padT + plotH - (Math.max(0, Number(v)) / safeMax) * plotH;

    const selMIdx = selectedGraphMonth !== null ? selectedGraphMonth : null;

    const exportAn3 = (mode) => {
      const tableRows = UTILITY_MONTHS.map((m, idx) => {
        const a = seriesA[idx];
        const b = seriesB[idx];
        return `<tr><td><b>${m}월</b></td><td>${fmtGraphVal(a)}</td><td>${fmtGraphVal(b)}</td><td>${fmtDiffPct(a, b)}</td></tr>`;
      }).join('');
      const svgBars = UTILITY_MONTHS.map((m, idx) => {
        const gx = padL + idx * slotW;
        const a = seriesA[idx];
        const b = seriesB[idx];
        const barB = b !== null && b !== undefined ? `<rect x="${(gx + 2).toFixed(1)}" y="${toY(b).toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(1, padT + plotH - toY(b)).toFixed(1)}" fill="#fb923c" rx="2"/>` : '';
        const barA = a !== null && a !== undefined ? `<rect x="${(gx + 2 + barW + 1).toFixed(1)}" y="${toY(a).toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(1, padT + plotH - toY(a)).toFixed(1)}" fill="#2563eb" rx="2"/>` : '';
        return `${barB}${barA}<text x="${(gx + slotW / 2).toFixed(1)}" y="${svgH - 8}" font-size="9" text-anchor="middle" fill="#334155">${m}월</text>`;
      }).join('');
      const avgLinesSvg = showAvgLines
        ? `${avgB !== null ? `<line x1="${padL}" y1="${toY(avgB).toFixed(1)}" x2="${svgW - padR}" y2="${toY(avgB).toFixed(1)}" stroke="#ea580c" stroke-width="1.6" stroke-dasharray="4 3"/>` : ''}${avgA !== null ? `<line x1="${padL}" y1="${toY(avgA).toFixed(1)}" x2="${svgW - padR}" y2="${toY(avgA).toFixed(1)}" stroke="#1d4ed8" stroke-width="1.8" stroke-dasharray="4 3"/>` : ''}`
        : '';
      const chartHtml = `<div style="text-align:center;margin-bottom:10px;"><svg viewBox="0 0 ${svgW} ${svgH}" width="620" height="390" style="border:1px solid #cbd5e1;border-radius:10px;background:#fff;"><line x1="${padL}" y1="${padT + plotH}" x2="${svgW - padR}" y2="${padT + plotH}" stroke="#64748b"/>${svgBars}${avgLinesSvg}</svg><div style="font-size:11px;font-weight:bold;margin-top:4px;">■ ${anYearA}년 (평균: ${fmtGraphVal(avgA)}) &nbsp;|&nbsp; ■ ${anYearB}년 (평균: ${fmtGraphVal(avgB)})</div></div>`;
      exportHtmlReport(
        mode,
        `수광비분석3_그래프_${activeCat3.label}_${anYearA}vs${anYearB}.html`,
        `(${branchName}) 수광비 분석(3) 그래프`,
        `<h2>(${branchName}) 수광비 분석(3) 그래프 - ${activeCat3.label} [${metricLabel}]</h2>${chartHtml}<table><thead><tr><th>월</th><th>${anYearA}년</th><th>${anYearB}년</th><th>전년대비</th></tr></thead><tbody><tr><td><b>연평균</b></td><td><b>${fmtGraphVal(avgA)}</b></td><td><b>${fmtGraphVal(avgB)}</b></td><td><b>${fmtDiffPct(avgA, avgB)}</b></td></tr>${tableRows}</tbody></table>`
      );
    };

    return (
      <PageShell deviceMode={previewDevice}>
        <div className="bg-[#1f497d] text-white text-xl font-black py-3 rounded-2xl text-center mb-2 shadow">수광비 분석(3) 그래프</div>

        {/* 1) 항목 선택 (전기 / 냉온수기 / 가스 / 상하수도) */}
        <div className="grid grid-cols-4 gap-1 mb-1.5">
          {UTILITY_CATEGORIES.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => { setAn3Category(c.key); setSelectedGraphMonth(null); }}
              className={`py-1.5 rounded-xl text-[11px] font-black ${an3Category === c.key ? 'bg-[#2952ff] text-white shadow' : 'bg-slate-200 text-slate-800'}`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* 2) 세로축 지표 선택 (사용량 / 금액 / 단가) */}
        <div className="grid grid-cols-3 gap-1 mb-2">
          {[
            { k: 'usage', l: `사용량(${activeCat3.unit})` },
            { k: 'cost', l: '금액(원)' },
            { k: 'unitPrice', l: '단가(원)' }
          ].map((m) => (
            <button
              key={m.k}
              type="button"
              onClick={() => { setAn3Metric(m.k); setSelectedGraphMonth(null); }}
              className={`py-1.5 rounded-xl text-[11px] font-black border ${
                an3Metric === m.k ? 'bg-slate-900 text-yellow-300 border-slate-900' : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              {m.l}
            </button>
          ))}
        </div>

        {/* 3) 년도 비교 선택 + 평균선 (숨기기/보이기) 토글 */}
        <div className="bg-slate-100 border border-slate-300 rounded-2xl p-2 mb-2 flex items-center justify-between gap-1.5 text-[11px] font-black">
          <div className="flex items-center gap-1">
            <select value={anYearA} onChange={(e) => setAnYearA(e.target.value)} className="bg-[#2952ff] text-white rounded-lg px-1.5 py-1 font-black">
              {UTILITY_YEARS.map((y) => <option key={y} value={y}>{y}년</option>)}
            </select>
            <span>Vs</span>
            <select value={anYearB} onChange={(e) => setAnYearB(e.target.value)} className="bg-orange-400 text-white rounded-lg px-1.5 py-1 font-black">
              {UTILITY_YEARS.map((y) => <option key={y} value={y}>{y}년</option>)}
            </select>
          </div>
          <button
            type="button"
            onClick={() => setShowAvgLines((v) => !v)}
            className={`px-2.5 py-1 rounded-xl text-[10.5px] font-black border transition ${
              showAvgLines ? 'bg-indigo-600 text-white border-indigo-700' : 'bg-white text-slate-600 border-slate-400'
            }`}
          >
            {showAvgLines ? '평균선 숨기기' : '평균선 보이기'}
          </button>
        </div>

        {/* 4) 월별(1~12월) 비교 그래프 + 평균 라인 */}
        <div className="border-2 border-slate-200 rounded-2xl p-2 bg-white mb-2">
          <div className="flex items-center justify-between text-[10px] font-black mb-1 px-1">
            <span className="text-slate-600">세로: {metricLabel}</span>
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1 text-blue-700"><span className="w-2.5 h-2.5 rounded-sm bg-blue-600 inline-block" />{anYearA}</span>
              <span className="flex items-center gap-1 text-orange-600"><span className="w-2.5 h-2.5 rounded-sm bg-orange-400 inline-block" />{anYearB}</span>
            </div>
          </div>

          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto select-none">
            {/* Y축 가로 가이드라인 및 눈금 */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
              const val = safeMax * ratio;
              const y = toY(val);
              return (
                <g key={ratio}>
                  <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke={ratio === 0 ? '#64748b' : '#e2e8f0'} strokeWidth={ratio === 0 ? 1.2 : 1} />
                  <text x={padL - 4} y={y + 3} fontSize="8.5" textAnchor="end" fill="#64748b" fontWeight="bold">
                    {fmtAxisTick(val)}
                  </text>
                </g>
              );
            })}

            {/* 1~12월 막대 */}
            {UTILITY_MONTHS.map((m, idx) => {
              const gx = padL + idx * slotW;
              const valB = seriesB[idx];
              const valA = seriesA[idx];
              const isSelected = selMIdx === idx;
              return (
                <g key={m} onClick={() => setSelectedGraphMonth(isSelected ? null : idx)} className="cursor-pointer">
                  <rect x={gx} y={padT} width={slotW} height={plotH} fill={isSelected ? 'rgba(59,130,246,0.10)' : 'transparent'} />
                  {valB !== null && valB !== undefined && (
                    <rect
                      x={gx + (slotW - barW * 2 - 1) / 2}
                      y={toY(valB)}
                      width={barW}
                      height={Math.max(1.5, padT + plotH - toY(valB))}
                      fill="#fb923c"
                      rx="2"
                    />
                  )}
                  {valA !== null && valA !== undefined && (
                    <rect
                      x={gx + (slotW - barW * 2 - 1) / 2 + barW + 1}
                      y={toY(valA)}
                      width={barW}
                      height={Math.max(1.5, padT + plotH - toY(valA))}
                      fill="#2563eb"
                      rx="2"
                    />
                  )}
                  <text x={gx + slotW / 2} y={svgH - 8} fontSize="8.5" textAnchor="middle" fill={isSelected ? '#1d4ed8' : '#334155'} fontWeight="900">
                    {m}월
                  </text>
                </g>
              );
            })}

            {/* 금년·전년 평균 라인 (숨기기 토글 연동) */}
            {showAvgLines && avgB !== null && (
              <g>
                <line x1={padL} y1={toY(avgB)} x2={svgW - padR} y2={toY(avgB)} stroke="#ea580c" strokeWidth="1.6" strokeDasharray="4 3" />
                <rect x={svgW - padR - 86} y={Math.max(padT, toY(avgB) - 13)} width="84" height="12" rx="3" fill="#fff7ed" stroke="#fb923c" strokeWidth="0.8" />
                <text x={svgW - padR - 44} y={Math.max(padT + 9, toY(avgB) - 4)} fontSize="7.8" textAnchor="middle" fill="#c2410c" fontWeight="900">
                  {anYearB.slice(-2)}평균 {fmtGraphVal(avgB)}
                </text>
              </g>
            )}
            {showAvgLines && avgA !== null && (
              <g>
                <line x1={padL} y1={toY(avgA)} x2={svgW - padR} y2={toY(avgA)} stroke="#1d4ed8" strokeWidth="1.8" strokeDasharray="4 3" />
                <rect x={padL + 2} y={Math.max(padT, toY(avgA) - 13)} width="84" height="12" rx="3" fill="#eff6ff" stroke="#3b82f6" strokeWidth="0.8" />
                <text x={padL + 44} y={Math.max(padT + 9, toY(avgA) - 4)} fontSize="7.8" textAnchor="middle" fill="#1d4ed8" fontWeight="900">
                  {anYearA.slice(-2)}평균 {fmtGraphVal(avgA)}
                </text>
              </g>
            )}
          </svg>

          {!allNums.length && (
            <div className="text-center text-[11px] font-bold text-slate-400 py-1">
              선택한 지표({metricLabel})에 입력된 자료가 없습니다. 22~25P에서 자료를 먼저 등록해주세요.
            </div>
          )}
        </div>

        {/* 5) 평균 요약 & 선택한 월 상세 수치 */}
        <div className="grid grid-cols-2 gap-1.5 mb-2 text-[10.5px]">
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-2 text-center">
            <div className="font-bold text-blue-700">{anYearA}년 평균</div>
            <div className="font-black text-sm text-blue-900">{fmtGraphVal(avgA)}</div>
          </div>
          <div className="bg-orange-50 border border-orange-200 rounded-xl p-2 text-center">
            <div className="font-bold text-orange-700">{anYearB}년 평균 ({fmtDiffPct(avgA, avgB)})</div>
            <div className="font-black text-sm text-orange-900">{fmtGraphVal(avgB)}</div>
          </div>
        </div>

        {selMIdx !== null ? (
          <div className="bg-slate-900 text-white rounded-xl px-3 py-2 mb-2 text-[11px] flex items-center justify-between">
            <span className="font-black text-yellow-300">{selMIdx + 1}월 상세</span>
            <span className="font-bold">
              {anYearA}: <b>{fmtGraphVal(seriesA[selMIdx])}</b> / {anYearB}: <b>{fmtGraphVal(seriesB[selMIdx])}</b> ({fmtDiffPct(seriesA[selMIdx], seriesB[selMIdx])})
            </span>
          </div>
        ) : (
          <div className="text-center text-[10px] font-bold text-slate-500 mb-2">※ 그래프의 월(1~12월)을 터치하면 상세 수치가 표시됩니다.</div>
        )}

        <div className="grid grid-cols-3 gap-1.5 mb-2.5">
          <button type="button" onClick={() => exportAn3('share')} className="bg-amber-300 font-black py-2 rounded-xl text-[11px]">공유(.html)</button>
          <button type="button" onClick={() => exportAn3('download')} className="bg-emerald-600 text-white font-black py-2 rounded-xl text-[11px]">html(다운)</button>
          <button type="button" onClick={() => exportAn3('print')} className="bg-sky-500 text-white font-black py-2 rounded-xl text-[11px]">인쇄</button>
        </div>
        <div className="flex gap-3">
          <button type="button" onClick={() => setPage(27)} className="flex-[0.42] bg-slate-300 font-black py-3.5 rounded-2xl text-lg">←이전</button>
          <button type="button" onClick={() => setPage(2)} className="flex-1 bg-[#2952ff] text-white font-black py-3.5 rounded-2xl text-xl shadow-lg">다음(홈) →</button>
        </div>
        {renderFooterBar()}
      </PageShell>
    );
  };  

  // ============================================================================
  // 9. 스튜디오 워크스페이스 뷰: 코드 / 내보내기 / 버전 히스토리
  // ============================================================================
  const activeEditorValue = codeFormat === 'tsx' ? customTsxCode : codeFormat === 'html' ? customHtmlCode : customJsonCode;
  const setActiveEditorValue = (val) => {
    setIsCodeDirty(true);
    if (codeFormat === 'tsx') setCustomTsxCode(val);
    else if (codeFormat === 'html') setCustomHtmlCode(val);
    else setCustomJsonCode(val);
  };

  const diffBaseObj = versionHistory.find((v) => v.id === diffBaseId) || versionHistory[versionHistory.length - 1];
  const diffTargetObj = versionHistory.find((v) => v.id === diffTargetId) || versionHistory[0];
  const diffResult = useMemo(() => {
    const aText = diffCodeType === 'tsx' ? diffBaseObj?.codeTsx || '' : diffBaseObj?.codeHtml || '';
    const bText = diffCodeType === 'tsx' ? diffTargetObj?.codeTsx || '' : diffTargetObj?.codeHtml || '';
    return computeLineDiff(aText, bText);
  }, [diffBaseObj, diffTargetObj, diffCodeType]);

  const filteredVersions = useMemo(
    () =>
      versionHistory.filter((v) => {
        if (historyTagFilter !== '전체' && v.tag !== historyTagFilter) return false;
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
              <span className="font-black text-sm flex items-center gap-1.5"><Wrench className="w-4 h-4 text-yellow-300" />단계별 바로가기 ({page}P)</span>
              <button type="button" onClick={() => setShowStepInspector(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-1.5 max-h-72 overflow-y-auto">
              {STEP_PAGES.map((item) => (
                <button key={item.p} type="button" onClick={() => { setPage(item.p); setStudioTab('preview'); setPreviewEngine('react'); setShowStepInspector(false); }} className={`p-2 rounded-xl text-left border text-[11px] font-black ${page === item.p ? 'bg-[#2952ff] text-white border-[#2952ff]' : 'bg-slate-50 text-slate-800 border-slate-200'}`}>
                  <div className="text-[10px] opacity-80">{item.step} ({item.p}P)</div>
                  <div className="truncate">{item.label}</div>
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setShowStepInspector(false)} className="w-full bg-slate-800 text-white font-black py-2.5 rounded-xl text-xs">닫기</button>
          </div>
        </div>
      )}

{showFirebaseSetupModal && (
        <div className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white text-slate-900 rounded-3xl p-5 shadow-2xl border-2 border-[#1f497d] space-y-3">
            <div className="bg-[#1f497d] text-white font-black text-sm py-2.5 px-4 rounded-xl text-center">☁️ 클라우드(Firebase) 연동 설정</div>
            {cloudErrorMsg && (
              <div className="bg-red-50 border border-red-300 rounded-xl p-2.5 text-[11px] font-bold text-red-700 break-all">
                현재 오류: {cloudErrorMsg}
              </div>
            )}
            <button
              type="button"
              onClick={async () => {
                try {
                  await idbSetItem('custom_firebase_config', null);
                  const handles = createFirebaseHandles(CUSTOM_FIREBASE_CONFIG, `bms_default_${Date.now()}`);
                  authRef.current = handles.auth;
                  dbRef.current = handles.db;
                  setSyncPaused(false);
                  setIsFirebaseReal(true);
                  setActiveProjectId(CUSTOM_FIREBASE_CONFIG.projectId);
                  setCloudErrorMsg('');
                  setFbRuntimeKey((k) => k + 1);
                  setShowFirebaseSetupModal(false);
                  showToast(`✅ 기본 서버(${CUSTOM_FIREBASE_CONFIG.projectId}) 재연결 시도!`);
                } catch (e) {
                  const errMsg = formatFirebaseError(e);
                  setCloudErrorMsg(errMsg);
                  showToast(`⚠️ 재연결 실패: ${errMsg}`);
                }
              }}
              className="w-full bg-emerald-600 text-white font-black py-2.5 rounded-xl text-xs shadow"
            >
              🔄 기본 서버(bms-check-list) 자동 재연결
            </button>
            <textarea
              rows={4}
              value={firebaseConfigInput}
              onChange={(e) => setFirebaseConfigInput(e.target.value)}
              placeholder='다른 프로젝트 연결 시에만 JSON 붙여넣기 ({"apiKey":"...","projectId":"..."})'
              className="w-full border-2 border-slate-300 rounded-2xl p-2.5 text-xs font-mono bg-slate-50 text-slate-900"
            />
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowFirebaseSetupModal(false)} className="flex-1 bg-slate-200 text-slate-900 font-black py-2.5 rounded-xl text-xs">닫기</button>
              <button
                type="button"
                onClick={async () => {
                  const parsed = parseFirebaseConfigFlexible(firebaseConfigInput);
                  if (!isValidFirebaseConfig(parsed)) return showToast('올바른 Firebase 설정(apiKey, projectId 포함)을 입력해주세요.');
                  try {
                    await idbSetItem('custom_firebase_config', parsed);
                    const handles = createFirebaseHandles(parsed, `bms_custom_${Date.now()}`);
                    authRef.current = handles.auth;
                    dbRef.current = handles.db;
                    setSyncPaused(false);
                    setIsFirebaseReal(true);
                    setActiveProjectId(parsed.projectId);
                    setCloudErrorMsg('');
                    setFbRuntimeKey((k) => k + 1);
                    setShowFirebaseSetupModal(false);
                    showToast(`✅ Firebase(${parsed.projectId}) 연결 완료!`);
                  } catch (e) {
                    const errMsg = formatFirebaseError(e);
                    setCloudErrorMsg(errMsg);
                    showToast(`⚠️ 초기화 실패: ${errMsg}`);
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
              <span className="font-black text-sm">업데이트 내역 ({APP_VERSION})</span>
              <button type="button" onClick={() => setShowVersionModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {versionHistory.map((v) => (
                <div key={v.id} className={`border rounded-xl p-2.5 ${v.id === activeVersionId ? 'bg-blue-50 border-blue-400' : 'bg-slate-50 border-slate-200'}`}>
                  <div className="flex justify-between text-xs font-black text-blue-700"><span>{v.version}</span><span className="text-slate-500 text-[10px]">{v.date}</span></div>
                  <div className="text-xs font-black mt-0.5">{v.title}</div>
                  <div className="text-[11px] text-slate-600 mt-0.5">{v.details}</div>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => { setShowVersionModal(false); setFullscreenApp(false); setStudioTab('history'); }} className="flex-1 bg-indigo-600 text-white font-black py-2.5 rounded-xl text-xs">버전관리 탭 열기</button>
              <button type="button" onClick={() => setShowVersionModal(false)} className="flex-1 bg-slate-800 text-white font-black py-2.5 rounded-xl text-xs">닫기</button>
            </div>
          </div>
        </div>
      )}

      {showNewVersionModal && (
        <div className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-5 shadow-2xl border-2 border-indigo-600 space-y-3">
            <div className="flex items-center justify-between bg-indigo-600 text-white px-4 py-2.5 rounded-xl">
              <span className="font-black text-sm flex items-center gap-1.5"><GitBranch className="w-4 h-4" />새 버전 스냅샷 저장</span>
              <button type="button" onClick={() => setShowNewVersionModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="text-xs font-black block mb-1">버전 번호</label><input value={newVerForm.version} onChange={(e) => setNewVerForm((p) => ({ ...p, version: e.target.value }))} className="w-full border-2 border-slate-300 rounded-xl px-3 py-2 text-sm font-black" /></div>
              <div>
                <label className="text-xs font-black block mb-1">분류 태그</label>
                <select value={newVerForm.tag} onChange={(e) => setNewVerForm((p) => ({ ...p, tag: e.target.value }))} className="w-full border-2 border-slate-300 rounded-xl px-3 py-2 text-sm font-black bg-white">
                  <option value="기능추가">기능추가</option>
                  <option value="코드수정">코드수정</option>
                  <option value="버그수정">버그수정</option>
                  <option value="안정화">안정화</option>
                  <option value="백업">백업</option>
                </select>
              </div>
            </div>
            <div><label className="text-xs font-black block mb-1">변경 요약 제목</label><input value={newVerForm.title} onChange={(e) => setNewVerForm((p) => ({ ...p, title: e.target.value }))} placeholder="예: 12월 야간보안 점검 및 광열비 반영" className="w-full border-2 border-slate-300 rounded-xl px-3 py-2 text-xs font-bold" /></div>
            <div><label className="text-xs font-black block mb-1">상세 메모</label><textarea rows={3} value={newVerForm.details} onChange={(e) => setNewVerForm((p) => ({ ...p, details: e.target.value }))} placeholder="변경 내역을 입력하세요." className="w-full border-2 border-slate-300 rounded-xl p-2.5 text-xs" /></div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowNewVersionModal(false)} className="flex-1 bg-slate-200 font-black py-2.5 rounded-xl text-xs">취소</button>
              <button type="button" onClick={handleSaveNewVersion} className="flex-[1.5] bg-indigo-600 text-white font-black py-2.5 rounded-xl text-xs shadow">스냅샷 저장</button>
            </div>
          </div>
        </div>
      )}

      {rollbackTarget && (
        <div className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-5 shadow-2xl border-2 border-amber-500 space-y-3">
            <div className="flex items-center gap-2 bg-amber-500 text-white px-4 py-2.5 rounded-xl font-black text-sm"><RotateCcw className="w-4 h-4" />버전 복원 확인 ({rollbackTarget.version})</div>
            <p className="text-xs font-bold text-slate-700 leading-relaxed">
              <b>{rollbackTarget.version}</b> 시점으로 복원합니다. 복원 직전 현재 상태는 <span className="text-indigo-700">[자동백업]</span>으로 안전 보관됩니다.
            </p>
            <label className="flex items-center gap-2 bg-slate-50 border p-2.5 rounded-xl text-xs font-black cursor-pointer">
              <input type="checkbox" checked={restoreWithData} onChange={(e) => setRestoreWithData(e.target.checked)} className="w-4 h-4 accent-indigo-600" />
              <span>당시 운영 데이터(주차·보안·작업·환경·광열비)도 함께 복원</span>
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={() => setRollbackTarget(null)} className="flex-1 bg-slate-200 font-black py-2.5 rounded-xl text-xs">취소</button>
              <button type="button" onClick={handleExecuteRollback} className="flex-[1.4] bg-amber-600 text-white font-black py-2.5 rounded-xl text-xs">복원 실행</button>
            </div>
          </div>
        </div>
      )}

      {deleteVerTarget && (
        <div className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border-2 border-red-500 space-y-3">
            <div className="flex items-center gap-2 bg-red-600 text-white px-4 py-2.5 rounded-xl font-black text-sm"><AlertTriangle className="w-4 h-4" />버전 기록 삭제</div>
            <p className="text-xs font-bold text-slate-700"><b>{deleteVerTarget.version}</b> 스냅샷을 삭제하시겠습니까?</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setDeleteVerTarget(null)} className="flex-1 bg-slate-200 font-black py-2.5 rounded-xl text-xs">취소</button>
              <button type="button" onClick={handleDeleteVersion} className="flex-1 bg-red-600 text-white font-black py-2.5 rounded-xl text-xs">삭제</button>
            </div>
          </div>
        </div>
      )}

      {showResetModal && (
        <div className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border-2 border-red-600 space-y-3">
            <div className="bg-red-600 text-white font-black text-sm py-2.5 rounded-xl text-center">🔄 정지 및 초기화</div>
            <button type="button" onClick={() => handleStopAndReset(false)} className="w-full bg-blue-600 text-white font-black py-2.5 rounded-xl text-xs">1. 자동연동만 정지 (자료 유지)</button>
            <button type="button" onClick={() => handleStopAndReset(true)} className="w-full bg-red-600 text-white font-black py-2.5 rounded-xl text-xs">2. 전체 캐시 비우고 초기화</button>
            <button type="button" onClick={() => setShowResetModal(false)} className="w-full bg-slate-200 font-black py-2.5 rounded-xl text-xs">취소</button>
          </div>
        </div>
      )}

      {showWorkNoticeModal && (
        <div className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border-2 border-[#1f497d] space-y-3">
            <div className="bg-[#1f497d] text-white font-black text-sm py-2.5 rounded-xl text-center">📢 작업신청서 작성 공지사항</div>
            <div className="text-xs font-bold text-slate-700 space-y-1.5 bg-slate-50 p-3 rounded-xl border">
              <p>1. 야간 작업신청서는 당일 <b className="text-red-600">18:00 이전</b> 제출 완료해야 합니다.</p>
              <p>2. 용접·유성 도장 시 소화기 2대 이상 필수 비치 바랍니다.</p>
              <p>3. 작업 완료 후 청소·소등·원상복구 확인 후 퇴실합니다.</p>
            </div>
            <button type="button" onClick={() => setShowWorkNoticeModal(false)} className="w-full bg-[#1f497d] text-white font-black py-2.5 rounded-xl text-xs">확인</button>
          </div>
        </div>
      )}
      {/* 1) 엑셀 복사·붙여넣기 모달 */}
      {excelPasteModal.open && (
        <div className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white text-slate-900 rounded-3xl p-5 shadow-2xl border-2 border-emerald-600 space-y-3">
            <div className="flex items-center justify-between bg-emerald-600 text-white px-4 py-2.5 rounded-xl font-black text-sm">
              <span>📋 수광비 엑셀 일괄 붙여넣기</span>
              <button type="button" onClick={() => setExcelPasteModal((p) => ({ ...p, open: false }))}><X className="w-4 h-4"/></button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs font-black">
              <label>시작 년도
                <select value={excelPasteModal.startYearIdx} onChange={(e) => setExcelPasteModal((p) => ({ ...p, startYearIdx: Number(e.target.value) }))} className="w-full mt-1 border-2 rounded-xl p-1.5">
                  {UTILITY_YEARS.map((y, i) => <option key={y} value={i}>{y}년</option>)}
                </select>
              </label>
              <label>시작 월
                <select value={excelPasteModal.startMonthIdx} onChange={(e) => setExcelPasteModal((p) => ({ ...p, startMonthIdx: Number(e.target.value) }))} className="w-full mt-1 border-2 rounded-xl p-1.5">
                  {UTILITY_MONTHS.map((m, i) => <option key={m} value={i}>{m}월</option>)}
                </select>
              </label>
            </div>
            <textarea
              rows={7}
              value={excelPasteModal.text}
              onChange={(e) => setExcelPasteModal((p) => ({ ...p, text: e.target.value }))}
              placeholder={'엑셀에서 [2024~2026년 1~12월] 범위를 복사(Ctrl+C)한 뒤 여기에 붙여넣으세요.\n(월별/합계/평균 행 및 쉼표 자동 처리)'}
              className="w-full border-2 border-slate-300 rounded-2xl p-2.5 text-xs font-mono bg-slate-50"
            />
            <div className="flex gap-2">
              <button type="button" onClick={() => setExcelPasteModal((p) => ({ ...p, open: false }))} className="flex-1 bg-slate-200 font-black py-2.5 rounded-xl text-xs">취소</button>
              <button
                type="button"
                onClick={() => {
                  const { nextBook, updatedCount } = applyExcelPasteToUtility(
                    utilityBook, excelPasteModal.catKey, excelPasteModal.metric,
                    excelPasteModal.text, excelPasteModal.startYearIdx, excelPasteModal.startMonthIdx
                  );
                  setExcelPasteModal((p) => ({ ...p, open: false, text: '' }));
                  commitUtilityBook(nextBook, {
                    immediate: true,
                    toastMsg: `엑셀 데이터 ${updatedCount}개 셀 반영 및 실시간 동기화 완료!`
                  });
                }}
                className="flex-[1.5] bg-emerald-600 text-white font-black py-2.5 rounded-xl text-xs"
              >
                테이블에 반영하기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2) 야간보안 점검 알람 설정 모달 */}
      {showAlarmModal && (
        <div className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white text-slate-900 rounded-3xl p-5 shadow-2xl border-2 border-[#1f497d] space-y-3 text-xs">
            <div className="flex items-center justify-between bg-[#1f497d] text-white px-4 py-2.5 rounded-xl font-black text-sm">
              <span className="flex items-center gap-1.5"><BellRing className="w-4 h-4 text-yellow-300"/>야간보안 점검 알람 설정</span>
              <button type="button" onClick={() => setShowAlarmModal(false)}><X className="w-4 h-4"/></button>
            </div>
            <label className="flex items-center justify-between bg-slate-100 p-2.5 rounded-xl font-black">
              <span>알람 전체 사용 (매일 반복)</span>
              <input type="checkbox" checked={nightAlarmConfig.enabled} onChange={(e) => { const next = { ...nightAlarmConfig, enabled: e.target.checked }; setNightAlarmConfig(next); idbSetItem('night_alarm_config', next); }} className="w-4 h-4 accent-blue-600" />
            </label>
            <div className="space-y-1.5">
              <div className="font-black">정기 점검 예약 시간</div>
              <div className="flex flex-wrap gap-1.5">
                {nightAlarmConfig.times.map((tm) => (
                  <span key={tm} className="inline-flex items-center gap-1 bg-blue-100 text-blue-800 px-2.5 py-1 rounded-full font-black">
                    {tm}
                    <button type="button" onClick={() => { const next = { ...nightAlarmConfig, times: nightAlarmConfig.times.filter((x) => x !== tm) }; setNightAlarmConfig(next); idbSetItem('night_alarm_config', next); }}>×</button>
                  </span>
                ))}
              </div>
              <div className="flex gap-1.5">
                <input type="time" value={newAlarmTime} onChange={(e) => setNewAlarmTime(e.target.value)} className="flex-1 border-2 rounded-xl px-2 py-1.5 font-black" />
                <button type="button" onClick={() => { if (!newAlarmTime || nightAlarmConfig.times.includes(newAlarmTime)) return; const next = { ...nightAlarmConfig, times: [...nightAlarmConfig.times, newAlarmTime].sort() }; setNightAlarmConfig(next); idbSetItem('night_alarm_config', next); }} className="px-3 bg-blue-600 text-white rounded-xl font-black">+추가</button>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1.5 font-black">
              <label className="flex items-center gap-1 bg-slate-50 border p-2 rounded-xl"><input type="checkbox" checked={nightAlarmConfig.sound} onChange={(e) => { const next = { ...nightAlarmConfig, sound: e.target.checked }; setNightAlarmConfig(next); idbSetItem('night_alarm_config', next); }} />알림음</label>
              <label className="flex items-center gap-1 bg-slate-50 border p-2 rounded-xl"><input type="checkbox" checked={nightAlarmConfig.vibrate} onChange={(e) => { const next = { ...nightAlarmConfig, vibrate: e.target.checked }; setNightAlarmConfig(next); idbSetItem('night_alarm_config', next); }} />진동</label>
              <label className="flex items-center gap-1 bg-slate-50 border p-2 rounded-xl"><input type="checkbox" checked={nightAlarmConfig.onRemoteNew} onChange={(e) => { const next = { ...nightAlarmConfig, onRemoteNew: e.target.checked }; setNightAlarmConfig(next); idbSetItem('night_alarm_config', next); }} />신규알림</label>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => { if (typeof Notification !== 'undefined') Notification.requestPermission(); playAlarmChime(nightAlarmConfig.sound, nightAlarmConfig.vibrate); setNightUnreadCount((c) => c + 1); showToast('🔔 알람 테스트 완료!'); }} className="flex-1 bg-amber-400 text-slate-950 font-black py-2.5 rounded-xl">🔔 알람 테스트</button>
              <button type="button" onClick={() => setShowAlarmModal(false)} className="flex-1 bg-slate-800 text-white font-black py-2.5 rounded-xl">닫기</button>
            </div>
          </div>
        </div>
      )}

    {/* 3) 김영덕 전용 코드 비밀번호 인증 모달 */}
      {showCodeAuthModal && (
        <div className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white text-slate-900 rounded-3xl p-5 shadow-2xl border-2 border-slate-800 space-y-3 text-xs">
            <div className="flex items-center justify-between bg-slate-900 text-yellow-300 px-4 py-2.5 rounded-xl font-black text-sm">
              <span className="flex items-center gap-1.5"><Lock className="w-4 h-4"/>김영덕 전용 코드 인증</span>
              <button type="button" onClick={() => setShowCodeAuthModal(false)}><X className="w-4 h-4"/></button>
            </div>
            <div>
              <label className="font-black block mb-1">관리자 성명</label>
              <input type="text" value={codeAuthForm.name} onChange={(e) => setCodeAuthForm((p) => ({ ...p, name: e.target.value }))} placeholder="김영덕" className="w-full border-2 border-slate-300 rounded-xl px-3 py-2 font-black" />
            </div>
            <div>
              <label className="font-black block mb-1">비밀번호 (초기값: 1234)</label>
              <input
                type="password"
                value={codeAuthForm.pw}
                onChange={(e) => setCodeAuthForm((p) => ({ ...p, pw: e.target.value }))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    if (codeAuthForm.name.trim() !== '김영덕') return showToast('⚠️ [김영덕] 관리자만 코드를 열람할 수 있습니다.');
                    if (codeAuthForm.pw !== codePassword) return showToast('⚠️ 비밀번호가 일치하지 않습니다.');
                    setUserName('김영덕');
                    setIsCodeUnlocked(true);
                    setShowCodeAuthModal(false);
                    showToast('🔓 김영덕 관리자 인증 완료!');
                    if (typeof pendingCodeAction === 'function') pendingCodeAction();
                  }
                }}
                placeholder="비밀번호 입력"
                className="w-full border-2 border-slate-300 rounded-xl px-3 py-2 font-black"
              />
            </div>
            <div className="flex gap-1.5">
              <button type="button" onClick={() => setShowCodeAuthModal(false)} className="px-3 bg-slate-200 font-black py-2.5 rounded-xl">취소</button>
              <button
                type="button"
                onClick={openChangePwModal}
                className="px-3 bg-amber-100 border border-amber-400 text-amber-900 font-black py-2.5 rounded-xl flex items-center gap-1"
              >
                <KeyRound className="w-3.5 h-3.5" />비번변경
              </button>
              <button
                type="button"
                onClick={() => {
                  if (codeAuthForm.name.trim() !== '김영덕') return showToast('⚠️ [김영덕] 관리자만 코드를 열람할 수 있습니다.');
                  if (codeAuthForm.pw !== codePassword) return showToast('⚠️ 비밀번호가 일치하지 않습니다.');
                  setUserName('김영덕');
                  setIsCodeUnlocked(true);
                  setShowCodeAuthModal(false);
                  showToast('🔓 김영덕 관리자 인증 완료!');
                  if (typeof pendingCodeAction === 'function') pendingCodeAction();
                }}
                className="flex-1 bg-blue-600 text-white font-black py-2.5 rounded-xl"
              >
                인증 및 열기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3-2) 코드 비밀번호 변경 모달 */}
      {showChangePwModal && (
        <div className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white text-slate-900 rounded-3xl p-5 shadow-2xl border-2 border-indigo-700 space-y-3 text-xs">
            <div className="flex items-center justify-between bg-indigo-700 text-white px-4 py-2.5 rounded-xl font-black text-sm">
              <span className="flex items-center gap-1.5"><KeyRound className="w-4 h-4 text-yellow-300" />코드 비밀번호 변경</span>
              <button type="button" onClick={() => setShowChangePwModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <div>
              <label className="font-black block mb-1">관리자 성명</label>
              <input
                type="text"
                value={changePwForm.name}
                onChange={(e) => setChangePwForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="김영덕"
                className="w-full border-2 border-slate-300 rounded-xl px-3 py-2 font-black"
              />
            </div>
            <div>
              <label className="font-black block mb-1">현재 비밀번호</label>
              <input
                type="password"
                value={changePwForm.currentPw}
                onChange={(e) => setChangePwForm((p) => ({ ...p, currentPw: e.target.value }))}
                placeholder="현재 비밀번호 입력 (초기값: 1234)"
                className="w-full border-2 border-slate-300 rounded-xl px-3 py-2 font-black"
              />
            </div>
            <div>
              <label className="font-black block mb-1">새 비밀번호 (4자리 이상)</label>
              <input
                type="password"
                value={changePwForm.newPw}
                onChange={(e) => setChangePwForm((p) => ({ ...p, newPw: e.target.value }))}
                placeholder="새 비밀번호 입력"
                className="w-full border-2 border-slate-300 rounded-xl px-3 py-2 font-black bg-amber-50"
              />
            </div>
            <div>
              <label className="font-black block mb-1">새 비밀번호 확인</label>
              <input
                type="password"
                value={changePwForm.confirmPw}
                onChange={(e) => setChangePwForm((p) => ({ ...p, confirmPw: e.target.value }))}
                onKeyDown={(e) => { if (e.key === 'Enter') handleSaveChangedPassword(); }}
                placeholder="새 비밀번호 다시 입력"
                className="w-full border-2 border-slate-300 rounded-xl px-3 py-2 font-black bg-amber-50"
              />
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowChangePwModal(false)} className="flex-1 bg-slate-200 font-black py-2.5 rounded-xl">취소</button>
              <button type="button" onClick={handleSaveChangedPassword} className="flex-[1.5] bg-indigo-600 hover:bg-indigo-500 text-white font-black py-2.5 rounded-xl shadow">
                비밀번호 변경 저장
              </button>
            </div>
          </div>
        </div>
      )}  

      {/* 4) 앱공유 QR 모달 */}
      {showAppShareModal && (
        <div className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white text-slate-900 rounded-3xl p-5 shadow-2xl border-2 border-emerald-600 space-y-3 text-xs">
            <div className="flex items-center justify-between bg-emerald-600 text-white px-4 py-2.5 rounded-xl font-black text-sm">
              <span className="flex items-center gap-1.5"><QrCode className="w-4 h-4" />시설관리 앱 공유 (홈화면 추가)</span>
              <button type="button" onClick={() => setShowAppShareModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="bg-slate-50 border rounded-2xl p-4 flex flex-col items-center">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(typeof window !== 'undefined' ? window.location.origin : WORKREQ_DIRECT_URL)}`}
                alt="앱 공유 QR"
                className="w-40 h-40 rounded-xl bg-white p-2 border shadow-sm"
              />
              <p className="mt-2.5 text-[11px] font-bold text-slate-700 text-center leading-relaxed">
                스마트폰에서 열기 → <b>공유(⬆️) → 홈 화면에 추가</b> 후<br />
                <b>[알림켬]</b>을 누르면 앱 아이콘 우측 상단에 빨간 숫자 배지가 표시됩니다.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  const appUrl = typeof window !== 'undefined' ? window.location.origin : WORKREQ_DIRECT_URL;
                  copyTextSafely(appUrl);
                  showToast('✅ 앱 접속 주소가 복사되었습니다!');
                }}
                className="flex-1 bg-blue-600 text-white font-black py-2.5 rounded-xl"
              >
                링크 복사
              </button>
              <button type="button" onClick={() => setShowAppShareModal(false)} className="flex-1 bg-slate-200 font-black py-2.5 rounded-xl">
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );

  // ============================================================================
  // 11. 전체 레이아웃 렌더링 (전체화면 앱 모드 vs 스튜디오 워크스페이스 모드)
  // ============================================================================
// ============================================================================
  // 11. 전체 레이아웃 렌더링 (결과표 미리보기 / 전체화면 앱 / 스튜디오 모드)
  // ============================================================================
  if (reportPreview.open) {
    return (
      <div className="min-h-screen bg-white text-slate-900 flex flex-col">
        <style>{`
          .bms-report-sheet { font-family: 'Malgun Gothic', -apple-system, sans-serif; color: #111; background: #fff; }
          .bms-report-sheet h2 { background: #1f497d; color: #fff; padding: 10px 14px; border-radius: 10px; text-align: center; margin: 0 0 12px; font-size: 16px; font-weight: 900; }
          .bms-report-sheet table { width: 100%; border-collapse: collapse; font-size: 11px; }
          .bms-report-sheet th, .bms-report-sheet td { border: 1px solid #333; padding: 5px 4px; text-align: center; vertical-align: middle; }
          .bms-report-sheet th { background: #e2e8f0; font-weight: 900; }
          .bms-report-sheet img { border-radius: 6px; object-fit: cover; display: inline-block; }
          @media print {
            .no-print { display: none !important; }
            body { margin: 0 !important; background: #fff !important; }
            .bms-report-sheet { padding: 0 !important; }
          }
        `}</style>

        {toastMsg && (
          <div className="no-print fixed bottom-5 left-1/2 -translate-x-1/2 z-[10000] bg-slate-900/95 text-yellow-300 font-black px-4 py-2.5 rounded-2xl shadow-2xl border border-yellow-400 text-xs max-w-[92vw] text-center">
            {toastMsg}
          </div>
        )}

        {/* 상단 고정 바: 좌측상단 X 닫기(이전화면 복귀) + 파일명 + PDF다운/인쇄 */}
        <div
          className="no-print sticky top-0 z-50 bg-slate-900 text-white px-3 pb-2.5 flex items-center justify-between gap-2 shadow-lg"
          style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
        >
          <button
            type="button"
            onClick={() => setReportPreview((p) => ({ ...p, open: false }))}
            className="w-9 h-9 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black flex items-center justify-center shadow shrink-0 active:scale-95"
            title="이전 화면으로 돌아가기"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex-1 min-w-0 px-1">
            <div className="text-[11px] font-black text-yellow-300 truncate">{reportPreview.filename}</div>
            <div className="text-[10px] text-slate-300 truncate">좌측 상단 [X]를 누르면 이전 화면으로 돌아갑니다</div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={isImageSaving || isPdfDownloading}
              onClick={runImageSave}
              className="px-2 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-black text-[11px] flex items-center gap-1 shadow"
              title="사진첩(갤러리)에 이미지로 저장"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{isImageSaving ? '생성중' : '사진저장'}</span>
            </button>
            <button
              type="button"
              disabled={isPdfDownloading}
              onClick={() => runPdfDownload(reportPreview.filename, true)}
              className="px-2 py-2 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-black text-[11px] flex items-center gap-1 shadow"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isPdfDownloading ? '생성중' : 'PDF다운'}</span>
            </button>
            <button
              type="button"
              onClick={runReportPrint}
              className="px-2 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-black text-[11px] flex items-center gap-1 shadow"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>인쇄</span>
            </button>
          </div>
        </div>

        {/* 출력/PDF 변환 대상 본문 */}
        <div className="flex-1 overflow-auto p-3 max-w-3xl w-full mx-auto">
          <div
            ref={reportSheetRef}
            className="bms-report-sheet"
            dangerouslySetInnerHTML={{ __html: reportPreview.htmlBody }}
          />
        </div>
      </div>
    );
  }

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
            <button
              type="button"
              onClick={() => {
                setNightUnreadCount(0);
                setShowAlarmModal(true);
              }}
              className="relative w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center font-black text-white shadow active:scale-95"
              title="시설관리 알람 확인 및 설정"
            >
              <span>FM</span>
              {nightAlarmConfig.enabled && nightUnreadCount > 0 && (
                <span className="absolute -top-2 -right-2 min-w-[20px] h-5 px-1 rounded-full bg-red-600 text-white text-[10px] font-black flex items-center justify-center border-2 border-slate-900 shadow-md">
                  {nightUnreadCount > 99 ? '99+' : nightUnreadCount}
                </span>
              )}
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-black text-sm sm:text-base text-white tracking-tight">시설관리 앱 스튜디오</h1>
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
                {branchName} · 담당자 {userName} · 스냅샷 {versionHistory.length}개 보관중
              </div>
            </div>
          </div>

          {/* 핵심 4개 탭: 미리보기 / 코드 / 내보내기 / 버전 히스토리 */}
          <nav className="flex items-center bg-slate-950 p-1 rounded-2xl border border-slate-800 gap-1">
            {[
              { id: 'preview', label: '미리보기', icon: Eye },
              { id: 'code', label: '코드', icon: Code },
              { id: 'export', label: '내보내기', icon: Download },
              { id: 'history', label: `버전(${versionHistory.length})`, icon: GitBranch }
            ].map((t) => {
              const Icon = t.icon;
              const active = studioTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    if (t.id === 'code') {
                      requireOwnerCodeAuth(() => setStudioTab('code'));
                    } else {
                      setStudioTab(t.id);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition ${
                    active ? 'bg-blue-600 text-white shadow' : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {t.id === 'code' ? (isCodeUnlocked ? <Unlock className="w-3.5 h-3.5 text-emerald-300"/> : <Lock className="w-3.5 h-3.5 text-amber-300"/>) : <Icon className="w-3.5 h-3.5"/>}
                  <span>{t.label}</span>
                </button>
              );
            })}
          </nav>

          {/* 우측 퀵 액션 */}
          <div className="flex items-center gap-1.5">
           <button
              type="button"
              onClick={() => { setNightUnreadCount(0); setShowAlarmModal(true); }}
              className="relative p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-yellow-300 border border-slate-700"
              title="야간보안 알람 설정"
            >
              <Bell className="w-4 h-4"/>
              {nightAlarmConfig.enabled && nightUnreadCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-black flex items-center justify-center">
                  {nightUnreadCount}
                </span>
              )}
            </button>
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
        {studioTab === 'preview' && (
          <div className="space-y-3">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-black text-slate-400 px-1">실행 모드:</span>
                <button
                  type="button"
                  onClick={() => setPreviewEngine('react')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-black ${previewEngine === 'react' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300'}`}
                >
                  실시간 React 앱 (1P~28P)
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewEngine('html')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-black ${previewEngine === 'html' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300'}`}
                >
                  내보내기 HTML 미리보기
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                {previewEngine === 'react' && (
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
                    { k: 'mobile', icon: Smartphone, title: '모바일' },
                    { k: 'tablet', icon: Tablet, title: '태블릿' },
                    { k: 'desktop', icon: Monitor, title: '데스크탑' }
                  ].map((d) => {
                    const DIcon = d.icon;
                    return (
                      <button
                        key={d.k}
                        type="button"
                        onClick={() => setPreviewDevice(d.k)}
                        title={d.title}
                        className={`p-1.5 rounded-md ${previewDevice === d.k ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}
                      >
                        <DIcon className="w-3.5 h-3.5" />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {previewEngine === 'react' ? (
              <div className="bg-slate-900/60 border border-slate-800 rounded-3xl min-h-[680px] flex items-start justify-center py-2">
                {renderFacilitiesAppPage()}
              </div>
            ) : (
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-3 flex justify-center">
                <iframe
                  title="HTML Preview"
                  srcDoc={customHtmlCode || generatedHtmlCode}
                  className={`bg-white rounded-2xl border-4 border-slate-700 h-[680px] transition-all ${
                    previewDevice === 'mobile' ? 'w-[390px]' : previewDevice === 'tablet' ? 'w-[680px]' : 'w-full'
                  }`}
                />
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 2: 코드 뷰어 및 편집기 ================= */}
       {studioTab === 'code' && (
          !isCodeUnlocked || userName.trim() !== '김영덕' ? (
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-10 text-center space-y-3">
              <Lock className="w-10 h-10 text-amber-400 mx-auto"/>
              <div className="text-base font-black text-white">관리자(김영덕) 전용 코드 영역</div>
              <p className="text-xs text-slate-400">소스코드는 담당자 [김영덕] 비밀번호 인증 후 열람할 수 있습니다.</p>
              <button type="button" onClick={() => requireOwnerCodeAuth(() => setStudioTab('code'))} className="px-5 py-2.5 bg-blue-600 text-white rounded-xl text-xs font-black">
                비밀번호 인증하기
              </button>
            </div>
          ) : (
          <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden flex flex-col">
            <div className="px-3 py-2 bg-emerald-950/60 border-b border-emerald-800/60 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-black text-emerald-300 flex items-center gap-1.5"><Unlock className="w-3.5 h-3.5"/>김영덕 인증됨 (코드 열람/편집 가능)</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={openChangePwModal}
                  className="px-2.5 py-1 bg-slate-800 border border-slate-600 hover:bg-slate-700 text-slate-200 rounded-lg font-black flex items-center gap-1"
                >
                  <KeyRound className="w-3 h-3" />비번변경
                </button>
                <button type="button" onClick={() => { setIsCodeUnlocked(false); setStudioTab('preview'); showToast('🔒 코드 영역이 잠겼습니다.'); }} className="px-2.5 py-1 bg-red-600 text-white rounded-lg font-black">잠그기</button>
              </div>
            </div>
            <div className="p-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-900/80">
              <div className="flex items-center gap-1.5">
                {[
                  { id: 'tsx', label: 'React TSX (.tsx)', icon: FileCode },
                  { id: 'html', label: '단독 HTML (.html)', icon: Code },
                  { id: 'json', label: '앱 데이터 (.json)', icon: FileText }
                ].map((fmt) => {
                  const FIcon = fmt.icon;
                  return (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => setCodeFormat(fmt.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 ${
                        codeFormat === fmt.id ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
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
                <button type="button" onClick={() => setCodeFontSize((s) => Math.max(10, s - 1))} className="px-2 py-1 bg-slate-800 rounded-lg text-xs font-black">A-</button>
                <button type="button" onClick={() => setCodeFontSize((s) => Math.min(18, s + 1))} className="px-2 py-1 bg-slate-800 rounded-lg text-xs font-black">A+</button>
                <button
                  type="button"
                  onClick={() => {
                    copyTextSafely(activeEditorValue);
                    showToast('✅ 현재 코드가 클립보드에 복사되었습니다!');
                  }}
                  className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg text-xs font-black flex items-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5" />복사
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsCodeDirty(false);
                    setCustomTsxCode(generatedTsxCode);
                    setCustomHtmlCode(generatedHtmlCode);
                    setCustomJsonCode(generatedJsonCode);
                    showToast('🔄 최신 앱 상태 기준으로 코드를 새로고침했습니다.');
                  }}
                  className="px-3 py-1.5 bg-slate-800 border border-slate-700 hover:bg-slate-700 rounded-lg text-xs font-black flex items-center gap-1"
                >
                  <RefreshCw className="w-3.5 h-3.5" />동기화
                </button>
                {codeFormat === 'json' && (
                  <button type="button" onClick={handleApplyEditedJson} className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-black">
                    앱에 즉시 반영
                  </button>
                )}
                {codeFormat === 'html' && (
                  <button
                    type="button"
                    onClick={() => {
                      setStudioTab('preview');
                      setPreviewEngine('html');
                    }}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-black"
                  >
                    HTML 미리보기 →
                  </button>
                )}
                <button type="button" onClick={openCreateVersionModal} className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-black flex items-center gap-1">
                  <GitBranch className="w-3.5 h-3.5" />버전 스냅샷
                </button>
              </div>
            </div>

            {codeSearch.trim() && (
              <div className="px-4 py-1.5 bg-blue-950/60 border-b border-slate-800 text-[11px] font-bold text-blue-300">
                검색어 "{codeSearch}" 일치 줄 수:{' '}
                {activeEditorValue.split('\n').filter((line) => line.toLowerCase().includes(codeSearch.toLowerCase())).length}줄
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
              <span>총 {activeEditorValue.split('\n').length}줄 · {activeEditorValue.length.toLocaleString()}자</span>
              <span>형식: {codeFormat.toUpperCase()} {isCodeDirty ? '(사용자 편집됨)' : '(앱 상태 자동동기화)'}</span>
            </div>
          </div>
          )
        )}

        {/* ================= TAB 3: 내보내기 & 백업/복원 ================= */}
        {studioTab === 'export' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* 1. React TSX 내보내기 */}
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 flex flex-col justify-between space-y-4">
                <div>
                  <div className="w-10 h-10 rounded-2xl bg-blue-500/20 text-blue-400 flex items-center justify-center mb-3">
                    <FileCode className="w-5 h-5" />
                  </div>
                  <h2 className="text-base font-black text-white">React 소스코드 (.tsx)</h2>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    현재 버전({APP_VERSION}) 및 지점 설정이 반영된 React TypeScript 소스 파일을 다운로드하거나 복사합니다.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      downloadTextFile(`facilities_app_${APP_VERSION}.tsx`, customTsxCode || generatedTsxCode, 'text/plain;charset=utf-8');
                      showToast('✅ .tsx 소스 파일 다운로드 완료!');
                    }}
                    className="flex-1 bg-blue-600 hover:bg-blue-500 text-white font-black py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />.tsx 다운로드
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      copyTextSafely(customTsxCode || generatedTsxCode);
                      showToast('✅ TSX 코드 복사 완료!');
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
                  <h2 className="text-base font-black text-white">단독 실행 웹앱 (.html)</h2>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    별도 서버 없이 핸드폰·PC 브라우저에서 바로 열 수 있는 올인원 시설관리 HTML 리포트 웹앱을 생성합니다.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      downloadTextFile(`시설관리_통합앱_${branchName}_${APP_VERSION}.html`, customHtmlCode || generatedHtmlCode, 'text/html;charset=utf-8');
                      showToast('✅ 단독 실행 HTML 웹앱 다운로드 완료!');
                    }}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-black py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />.html 다운로드
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const win = window.open('', '_blank');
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
                  <h2 className="text-base font-black text-white">전체 데이터 + 버전 백업 (.json)</h2>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    주차·보안·작업신청·환경개선·광열비 데이터와 버전 히스토리({versionHistory.length}개) 전체를 백업하거나 복원합니다.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const bundle = JSON.stringify(
                        {
                          meta: { version: APP_VERSION, branchName, userName, exportedAt: getNowDateTimeStr() },
                          parkingCars,
                          violations,
                          nightRecords,
                          workReqList,
                          envRecords,
                          utilityRows,
                          versionHistory
                        },
                        null,
                        2
                      );
                      downloadTextFile(`시설관리_전체백업_${branchName}_${getTodayIso()}.json`, bundle, 'application/json;charset=utf-8');
                      showToast('✅ 전체 백업 JSON 파일이 저장되었습니다!');
                    }}
                    className="flex-1 bg-purple-600 hover:bg-purple-500 text-white font-black py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />백업 저장
                  </button>
                  <label className="flex-1 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-black py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />백업 복원
                    <input type="file" accept=".json,application/json" className="hidden" onChange={(e) => handleImportBackupFile(e.target.files?.[0])} />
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
                    title: '주차적발 현황',
                    count: `${violations.length}건`,
                    fn: (m) =>
                      exportHtmlReport(
                        m,
                        `주차적발_${getTodayIso()}.html`,
                        `(${branchName}) 주차적발 현황`,
                        `<h2>(${branchName}) 주차적발 현황</h2><table><thead><tr><th>NO</th><th>층</th><th>차량번호</th><th>브랜드</th><th>일시</th></tr></thead><tbody>${violations.map((v, i) => `<tr><td>${i + 1}</td><td>${v.floor}</td><td>${v.plate}</td><td>${v.brand}</td><td>${v.date} ${v.time}</td></tr>`).join('')}</tbody></table>`
                      )
                  },
                  {
                    title: '야간보안 결과표',
                    count: `${nightRecords.length}건`,
                    fn: (m) =>
                      exportHtmlReport(
                        m,
                        `야간보안_${getTodayIso()}.html`,
                        `(${branchName}) 야간보안 결과표`,
                        `<h2>(${branchName}) 야간보안 점검 결과표</h2><table><thead><tr><th>NO</th><th>층</th><th>브랜드</th><th>발견</th><th>조치</th><th>시간</th></tr></thead><tbody>${nightRecords.map((r, i) => `<tr><td>${i + 1}</td><td>${r.floor}</td><td>${r.brandName}</td><td>${r.issue}</td><td>${r.resolution}</td><td>${r.date} ${r.time}</td></tr>`).join('')}</tbody></table>`
                      )
                  },
                  {
                    title: '작업신청서 목록',
                    count: `${workReqList.length}건`,
                    fn: (m) =>
                      exportHtmlReport(
                        m,
                        `작업신청서_${getTodayIso()}.html`,
                        `(${branchName}) 작업신청서 목록`,
                        `<h2>(${branchName}) 작업신청서 접수 현황</h2><table><thead><tr><th>NO</th><th>일자</th><th>층</th><th>브랜드</th><th>내용</th><th>업체</th></tr></thead><tbody>${workReqList.map((w, i) => `<tr><td>${i + 1}</td><td>${w.date}</td><td>${w.workFloor}</td><td>${w.brandName}</td><td>${w.workContent}</td><td>${w.companyName}</td></tr>`).join('')}</tbody></table>`
                      )
                  },
                  {
                    title: '환경개선 보고서',
                    count: `${envRecords.length}건`,
                    fn: (m) =>
                      exportHtmlReport(
                        m,
                        `환경개선_${getTodayIso()}.html`,
                        `(${branchName}) 환경개선 결과보고`,
                        `<h2>(${branchName}) 환경개선 결과보고</h2><table><thead><tr><th>NO</th><th>층/위치</th><th>AS-IS</th><th>TO-BE</th><th>상태</th></tr></thead><tbody>${envRecords.map((e, i) => `<tr><td>${i + 1}</td><td>${e.floor} ${e.location}</td><td>${e.problem}</td><td>${e.action || '-'}</td><td>${e.status}</td></tr>`).join('')}</tbody></table>`
                      )
                  },
                  {
                    title: '수도광열비 현황',
                    count: `${utilityRows.length}개월`,
                    fn: (m) =>
                      exportHtmlReport(
                        m,
                        `수도광열비_${getTodayIso()}.html`,
                        `(${branchName}) 수도광열비 현황`,
                        `<h2>(${branchName}) 월별 수도광열비 현황</h2><table><thead><tr><th>월</th><th>전기(당년)</th><th>수도(당년)</th><th>가스(당년)</th></tr></thead><tbody>${utilityRows.map((u) => `<tr><td>${u.month}</td><td>${formatComma(u.elecCurr)}</td><td>${formatComma(u.waterCurr)}</td><td>${formatComma(u.gasCurr)}</td></tr>`).join('')}</tbody></table>`
                      )
                  }
                ].map((card) => (
                  <div key={card.title} className="bg-slate-950 border border-slate-800 rounded-2xl p-3 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-black text-white">{card.title}</span>
                      <span className="text-[10px] font-black text-blue-400">{card.count}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button type="button" onClick={() => card.fn('download')} className="bg-emerald-600/90 hover:bg-emerald-500 text-white py-1.5 rounded-lg text-[11px] font-black flex items-center justify-center gap-1"><Download className="w-3 h-3" />HTML</button>
                      <button type="button" onClick={() => card.fn('print')} className="bg-sky-600/90 hover:bg-sky-500 text-white py-1.5 rounded-lg text-[11px] font-black flex items-center justify-center gap-1"><Printer className="w-3 h-3" />인쇄</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 4: 버전 히스토리 관리 ================= */}
        {studioTab === 'history' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* 좌측: 버전 타임라인 목록 */}
            <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-3xl p-4 flex flex-col space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-black text-white flex items-center gap-1.5">
                  <History className="w-4 h-4 text-yellow-400" />
                  버전 히스토리 ({versionHistory.length})
                </h2>
                <button type="button" onClick={openCreateVersionModal} className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black flex items-center gap-1">
                  <Plus className="w-3.5 h-3.5" />새 버전 저장
                </button>
              </div>

              <div className="flex gap-1.5">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input value={historySearch} onChange={(e) => setHistorySearch(e.target.value)} placeholder="버전·변경내용 검색..." className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-8 pr-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500" />
                </div>
                <select value={historyTagFilter} onChange={(e) => setHistoryTagFilter(e.target.value)} className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-200">
                  {['전체', '기능추가', '코드수정', '버그수정', '안정화', '백업', '자동백업'].map((tg) => (
                    <option key={tg} value={tg}>{tg}</option>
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
                        isActive ? 'bg-blue-950/50 border-blue-500 shadow-lg' : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="font-black text-sm text-white">{v.version}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">{v.tag}</span>
                          {isActive && <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300">현재 적용중</span>}
                        </div>
                        <span className="text-[10px] text-slate-400 font-semibold">{v.date}</span>
                      </div>
                      <div className="text-xs font-black text-slate-100 mt-1.5">{v.title}</div>
                      <div className="text-[11px] text-slate-400 mt-1 leading-relaxed">{v.details}</div>
                      <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-[10px] text-slate-500 font-bold">작성자: {v.author}</span>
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
                              downloadTextFile(`facilities_${v.version}.tsx`, v.codeTsx || '');
                              showToast(`✅ ${v.version} 소스코드 내보내기 완료!`);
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
                              <RotateCcw className="w-3 h-3" />복원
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
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300">+{diffResult.added} 추가</span>
                  <span className="px-2 py-0.5 rounded-md bg-red-500/20 text-red-300">-{diffResult.removed} 삭제</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-400 font-bold mb-1">기준 버전 (이전)</label>
                  <select value={diffBaseId} onChange={(e) => setDiffBaseId(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-black text-white">
                    {versionHistory.map((v) => <option key={v.id} value={v.id}>{v.version} ({v.date.slice(0, 10)})</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 font-bold mb-1">비교 버전 (대상)</label>
                  <select value={diffTargetId} onChange={(e) => setDiffTargetId(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-black text-white">
                    {versionHistory.map((v) => <option key={v.id} value={v.id}>{v.version} ({v.date.slice(0, 10)})</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 font-bold mb-1">비교 대상 파일</label>
                  <div className="grid grid-cols-2 gap-1 bg-slate-950 p-0.5 rounded-xl border border-slate-700">
                    <button type="button" onClick={() => setDiffCodeType('tsx')} className={`py-1 rounded-lg text-xs font-black ${diffCodeType === 'tsx' ? 'bg-blue-600 text-white' : 'text-slate-400'}`}>TSX</button>
                    <button type="button" onClick={() => setDiffCodeType('html')} className={`py-1 rounded-lg text-xs font-black ${diffCodeType === 'html' ? 'bg-blue-600 text-white' : 'text-slate-400'}`}>HTML</button>
                  </div>
                </div>
              </div>

              <div className="flex-1 bg-[#0b1120] border border-slate-800 rounded-2xl overflow-auto max-h-[520px] font-mono text-[11px]">
                {diffResult.rows.map((row, idx) => (
                  <div
                    key={idx}
                    className={`flex px-2.5 py-0.5 whitespace-pre ${
                      row.type === 'add'
                        ? 'bg-emerald-950/70 text-emerald-300'
                        : row.type === 'del'
                        ? 'bg-red-950/70 text-red-300'
                        : 'text-slate-400'
                    }`}
                  >
                    <span className="w-8 shrink-0 text-right pr-2 opacity-50 select-none">{row.lineA}</span>
                    <span className="w-8 shrink-0 text-right pr-2 opacity-50 select-none">{row.lineB}</span>
                    <span className="w-4 shrink-0 font-black select-none">{row.type === 'add' ? '+' : row.type === 'del' ? '-' : ' '}</span>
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
