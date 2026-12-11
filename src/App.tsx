// Facilities Management App (v11.3.23)
// 지점: 인천점 | 담당자: 김영덕 | Firebase: bms-check-list
// 데이터 현황: 등록차량 6대 / 적발 0건 / 야간보안 5건 / 작업신청 1건 / 환경개선 1건
import React, { useState } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import { getFirestore, doc, setDoc, collection } from 'firebase/firestore';

export const APP_CONFIG = {
  version: 'v11.3.23',
  branchName: '인천점',
  defaultManager: '김영덕',
  appId: 'bms-incheon-app',
  workReqDirectUrl: 'https://bms-manage.vercel.app/?form=workreq#workreq',
  firebaseProjectId: 'bms-check-list',
  generatedAt: '2026-12-11 10:55'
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
  { p: 21, name: '수광비 종류' },
  { p: 22, name: '수광비 자료등록 (전기)' },
  { p: 23, name: '수광비 자료등록 (냉온수기)' },
  { p: 24, name: '수광비 자료등록 (가스)' },
  { p: 25, name: '수광비 자료등록 (상하수도)' },
  { p: 26, name: '수광비 분석 (1)' },
  { p: 27, name: '수광비 분석 (2)' }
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
              className={`p-2 rounded-xl text-left text-[11px] font-black border ${
                page === item.p ? 'bg-[#2952ff] text-white border-[#2952ff]' : 'bg-slate-50 text-slate-800 border-slate-200'
              }`}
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
