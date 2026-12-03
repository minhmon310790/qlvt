// @ts-nocheck
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  Home, FileText, Users, Search, Plus, Eye, EyeOff, Edit, Trash2, KeyRound,
  FileDown, CheckCircle2, AlertCircle, Clock, CheckSquare, 
  ChevronLeft, FileDigit, ArrowDownToLine, 
  X, ShieldAlert, Printer, Filter, ArrowUpDown, FolderCheck,
  ShoppingBag, History, Calendar, ClipboardList, Bell, Send, Check, RotateCcw, RefreshCw, Paperclip,
  LogOut, Sparkles, Lock, UserCheck, Cloud, CloudOff, Download, Upload, ExternalLink, HardDrive
} from 'lucide-react';

// --- SUPABASE CLOUD SYNC ENGINE ---
const getSupabaseConfig = () => {
  const url = 'https://kuhnxhqgvaitrmdlsace.supabase.co';
  const key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt1aG54aHFndmFpdHJtZGxzYWNlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM3MzU0NzksImV4cCI6MjA5OTMxMTQ3OX0.6G6-mplkMyO1KntIbuLozIdPPKF-tkFISjLMC3S7jCI';
  return { url, key, enabled: true };
};

const SUPABASE_CFG = getSupabaseConfig();

const fetchCloudStore = async (storeKey) => {
  if (!SUPABASE_CFG.enabled) return { ok: false, reason: 'Chưa có cấu hình URL/Key' };
  try {
    const res = await fetch(
      `${SUPABASE_CFG.url}/rest/v1/app_store?key=eq.${encodeURIComponent(storeKey)}&select=value`,
      {
        headers: {
          apikey: SUPABASE_CFG.key,
          Authorization: `Bearer ${SUPABASE_CFG.key}`,
          Accept: 'application/json'
        }
      }
    );
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { ok: false, status: res.status, reason: errText || `HTTP ${res.status}` };
    }
    const rows = await res.json();
    return { ok: true, value: Array.isArray(rows) && rows.length > 0 ? rows[0].value : undefined };
  } catch (e) {
    return { ok: false, reason: e?.message || 'Lỗi kết nối mạng' };
  }
};

const pushCloudStore = async (storeKey, value) => {
  if (!SUPABASE_CFG.enabled) return false;
  try {
    const res = await fetch(`${SUPABASE_CFG.url}/rest/v1/app_store?on_conflict=key`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_CFG.key,
        Authorization: `Bearer ${SUPABASE_CFG.key}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify([{ key: storeKey, value, updated_at: new Date().toISOString() }])
    });
    return res.ok;
  } catch (e) {
    return false;
  }
};

// --- GOOGLE DRIVE BACKUP ENGINE (VIA APPS SCRIPT WEB APP) ---
const pushGoogleDriveBackup = async (webhookUrl, fileName, payloadObj) => {
  const cleanUrl = (webhookUrl || '').trim();
  if (!cleanUrl) return { ok: false, reason: 'Chưa cấu hình URL Google Apps Script' };
  try {
    await fetch(cleanUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        fileName,
        content: JSON.stringify(payloadObj, null, 2)
      })
    });
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: e?.message || 'Lỗi kết nối Google Drive' };
  }
};

// --- UTILITIES ---
const getToday = () => new Date().toISOString().split('T')[0];

const normalizeDriveUrl = (url) => {
  const clean = (url || '').trim();
  if (!clean) return '';
  return /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
};

// Chuẩn hóa số hợp đồng luôn có hậu tố /HĐ-TCS-KH
const formatContractCode = (rawCode) => {
  const clean = (rawCode || '').trim();
  if (!clean) return '';
  if (/\/HĐ-TCS-KH$/i.test(clean)) {
    return clean.replace(/\/HĐ-TCS-KH$/i, '/HĐ-TCS-KH');
  }
  return `${clean}/HĐ-TCS-KH`;
};

// Tính toán chi tiết tiền hàng & thuế VAT (hỗ trợ 8%, 10%, 5%, 0% và Hỗn hợp 8% & 10%)
const getVatBreakdown = (item) => {
  const base = Number(item?.totalValue ?? item?.value ?? 0) || 0;
  const rateRaw = item?.vatRate !== undefined && item?.vatRate !== null ? String(item.vatRate) : '8';
  if (rateRaw === 'MIXED') {
    const v8 = Number(item?.vat8Amount) || 0;
    const v10 = Number(item?.vat10Amount) || 0;
    const totalVat = v8 + v10;
    return { base, rate: 'MIXED', vat8: v8, vat10: v10, totalVat, grandTotal: base + totalVat };
  }
  const rateNum = Number(rateRaw);
  const safeRate = Number.isFinite(rateNum) ? rateNum : 8;
  const storedVat = item?.vatAmount !== undefined && item?.vatAmount !== '' && item?.vatAmount !== null
    ? Number(item.vatAmount)
    : Math.round(base * safeRate / 100);
  return {
    base,
    rate: String(safeRate),
    vat8: safeRate === 8 ? storedVat : 0,
    vat10: safeRate === 10 ? storedVat : 0,
    totalVat: storedVat,
    grandTotal: base + storedVat
  };
};

const formatNumberPlain = (val) => {
  const num = Number(val) || 0;
  return Math.round(num).toLocaleString('vi-VN');
};

// Chuyển đổi số tiền VNĐ sang chữ tiếng Việt chuẩn hành chính
const numberToVietnameseWords = (number) => {
  const num = Math.round(Number(number) || 0);
  if (num === 0) return 'Không đồng';
  const digits = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  const units = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ', 'triệu tỷ'];

  const readGroup = (group, isFirst) => {
    const h = Math.floor(group / 100);
    const t = Math.floor((group % 100) / 10);
    const u = group % 10;
    let str = '';
    if (!isFirst || h > 0) {
      str += digits[h] + ' trăm';
      if (t === 0 && u > 0) str += ' linh';
    }
    if (t > 1) {
      str += (str ? ' ' : '') + digits[t] + ' mươi';
      if (u === 1) str += ' mốt';
      else if (u === 4) str += ' tư';
      else if (u === 5) str += ' lăm';
      else if (u > 0) str += ' ' + digits[u];
    } else if (t === 1) {
      str += (str ? ' ' : '') + 'mười';
      if (u === 1) str += ' một';
      else if (u === 5) str += ' lăm';
      else if (u > 0) str += ' ' + digits[u];
    } else if (u > 0) {
      str += (str ? ' ' : '') + digits[u];
    }
    return str.trim();
  };

  let temp = num;
  const groups = [];
  while (temp > 0) {
    groups.push(temp % 1000);
    temp = Math.floor(temp / 1000);
  }

  let result = '';
  for (let i = groups.length - 1; i >= 0; i--) {
    if (groups[i] > 0) {
      const part = readGroup(groups[i], i === groups.length - 1);
      result += (result ? ' ' : '') + part + (units[i] ? ' ' + units[i] : '');
    }
  }
  result = result.trim();
  return result.charAt(0).toUpperCase() + result.slice(1) + ' đồng';
};

const CaoSonLogo = ({ className = "w-8 h-8" }) => (
  <svg viewBox="0 0 200 200" className={`${className} shrink-0 select-none`} xmlns="http://www.w3.org/2000/svg">
    <defs>
      <clipPath id="inner-circle-clip">
        <circle cx="100" cy="100" r="66" />
      </clipPath>
      <path id="bottom-text-arc" d="M 22,102 A 78,78 0 0,0 178,102" />
    </defs>
    {/* Viền ngoài vàng & nền vòng tròn xanh dương */}
    <circle cx="100" cy="100" r="97" fill="#0022ff" stroke="#facc15" strokeWidth="4" />
    <circle cx="100" cy="100" r="92" fill="none" stroke="#facc15" strokeWidth="1.5" />

    {/* Ngôi sao vàng phía trên */}
    <polygon
      points="100,11 103.5,21.5 114.5,21.5 105.5,28 109,38.5 100,32 91,38.5 94.5,28 85.5,21.5 96.5,21.5"
      fill="#facc15"
    />

    {/* Vòng tròn trung tâm */}
    <g clipPath="url(#inner-circle-clip)">
      {/* Nửa trên: Mặt trời đỏ */}
      <rect x="30" y="30" width="140" height="72" fill="#ff0000" />
      {/* 2 tia vàng chia mặt trời */}
      <line x1="62" y1="38" x2="100" y2="102" stroke="#facc15" strokeWidth="2.2" />
      <line x1="138" y1="38" x2="100" y2="102" stroke="#facc15" strokeWidth="2.2" />

      {/* Nửa dưới: Nền xanh ngọc & các tầng bậc khai thác xanh dương */}
      <rect x="30" y="102" width="140" height="70" fill="#1ac6ff" />
      <rect x="32" y="102" width="136" height="15" fill="#0022ff" stroke="#facc15" strokeWidth="1.5" />
      <rect x="46" y="117" width="108" height="15" fill="#0022ff" stroke="#facc15" strokeWidth="1.5" />
      <rect x="60" y="132" width="80" height="15" fill="#0022ff" stroke="#facc15" strokeWidth="1.5" />
      <rect x="73" y="147" width="54" height="15" fill="#0022ff" stroke="#facc15" strokeWidth="1.5" />
      <rect x="85" y="162" width="30" height="10" fill="#0022ff" stroke="#facc15" strokeWidth="1.5" />

      {/* Chữ CS đỏ viền vàng ở trung tâm */}
      <text
        x="100"
        y="141"
        textAnchor="middle"
        fontFamily="Arial Black, Impact, sans-serif"
        fontWeight="900"
        fontSize="36"
        fill="#ff0000"
        stroke="#facc15"
        strokeWidth="2.2"
        paintOrder="stroke"
      >
        CS
      </text>
    </g>

    {/* Viền vàng quanh vòng tròn trung tâm */}
    <circle cx="100" cy="100" r="66" fill="none" stroke="#facc15" strokeWidth="2.5" />

    {/* Dòng chữ CÔNG TY THAN CAO SƠN uốn cong phía dưới */}
    <text
      fill="#facc15"
      fontFamily="Arial, sans-serif"
      fontWeight="900"
      fontSize="14.5"
      letterSpacing="0.8"
    >
      <textPath href="#bottom-text-arc" startOffset="50%" textAnchor="middle">
        CÔNG TY THAN CAO SƠN
      </textPath>
    </text>
  </svg>
);

const getVietnameseFullDate = () => {
  const now = new Date();
  const days = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const dayName = days[now.getDay()];
  const d = String(now.getDate()).padStart(2, '0');
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const y = now.getFullYear();
  return `${dayName}, ngày ${d}/${m}/${y}`;
};

const HUMOROUS_WISHES = [
  "Hôm nay trộm vía hợp đồng chạy mượt như đường cao tốc, chúc {names} chốt đơn không trượt phát nào, cuối tháng ting ting rủng rỉnh!",
  "Năng lượng hôm nay đạt 200%! Chúc {names} duyệt hồ sơ nhanh như chớp, vật tư về kho đúng hẹn, sếp khen nức nở!",
  "Cà phê đã pha, việc đã sẵn sàng! Chúc {names} một ngày làm việc vui vẻ, hiệu quả, hồ sơ quyết toán nhẹ tựa lông hồng!",
  "Dự báo thời tiết hôm nay: Nắng đẹp rạng ngời, rất hợp để {names} hoàn thành xuất sắc KPI và không bị ai giục deadline!",
  "Chúc {names} hôm nay mắt sáng như sao, soi đâu chuẩn đó, nhập kho vèo vèo, cả ngày cười tươi như hoa!",
  "Hôm nay là ngày may mắn của {names}: Mọi thủ tục đều thông suốt, đối tác dễ tính, đồng nghiệp yêu thương!",
  "Gửi vitamin vui vẻ tới {names}! Chúc hai đồng chí công việc trôi chảy, tinh thần phơi phới, hết giờ về đúng boong!"
];

const getDailyFunnyWish = (usersList) => {
  const activeUsers = (usersList || []).filter(u => u && u.fullName);
  if (activeUsers.length === 0) {
    return "Chúc cả team SMART VẬT TƯ một ngày làm việc tràn đầy năng lượng, vui vẻ và hiệu quả!";
  }
  const now = new Date();
  const daySeed = now.getFullYear() * 1000 + (now.getMonth() + 1) * 40 + now.getDate();
  const wishTemplate = HUMOROUS_WISHES[daySeed % HUMOROUS_WISHES.length];

  const firstIdx = daySeed % activeUsers.length;
  const picked = [activeUsers[firstIdx].fullName];
  if (activeUsers.length > 1 && daySeed % 3 !== 0) {
    const secondIdx = (daySeed * 7 + 3) % activeUsers.length;
    if (secondIdx !== firstIdx) {
      picked.push(activeUsers[secondIdx].fullName);
    }
  }
  return wishTemplate.replace('{names}', picked.join(' & '));
};

const formatDate = (dateStr) => {
  if (!dateStr) return '---';
  const clean = String(dateStr).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const [y, m, d] = clean.split('-');
    return `${d}/${m}/${y}`;
  }
  return clean;
};

const diffDays = (date1Str, date2Str) => {
  const d1 = new Date(date1Str);
  const d2 = new Date(date2Str);
  if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) return 0;
  d1.setHours(0, 0, 0, 0);
  d2.setHours(0, 0, 0, 0);
  return Math.floor((d1 - d2) / (1000 * 60 * 60 * 24));
};

// --- ORDER STAGE & VALIDATION ENGINE ---
const getNormalizedOrderRounds = (order) => {
  if (Array.isArray(order?.rounds) && order.rounds.length > 0) {
    return order.rounds.map((r, idx) => ({
      id: r.id || `round-${idx + 1}`,
      roundName: r.roundName || `Đợt ${idx + 1}`,
      itemsNote: r.itemsNote || '',
      invitationNumber: r.invitationNumber || '',
      invitationDate: r.invitationDate || '',
      openingDate: r.openingDate || '',
      supplierDecisionNumber: r.supplierDecisionNumber || '',
      supplierDecisionDate: r.supplierDecisionDate || '',
      contracts: Array.isArray(r.contracts) && r.contracts.length > 0
        ? r.contracts
        : (r.contractNumber || r.contractDate
            ? [{ id: `rc-${idx}-1`, partner: r.partner || '', contractNumber: r.contractNumber || '', contractDate: r.contractDate || '' }]
            : [])
    }));
  }
  const hasLegacyRoundData = !!(
    order?.invitationNumber ||
    order?.invitationDate ||
    order?.openingDate ||
    order?.supplierDecisionNumber ||
    order?.supplierDecisionDate ||
    order?.contractNumber ||
    order?.contractDate
  );
  if (hasLegacyRoundData) {
    return [{
      id: 'round-legacy-1',
      roundName: 'Đợt 1 (Lần 1)',
      itemsNote: '',
      invitationNumber: order.invitationNumber || '',
      invitationDate: order.invitationDate || '',
      openingDate: order.openingDate || '',
      supplierDecisionNumber: order.supplierDecisionNumber || '',
      supplierDecisionDate: order.supplierDecisionDate || '',
      contracts: (order.contractNumber || order.contractDate)
        ? [{ id: 'rc-legacy-1', partner: '', contractNumber: order.contractNumber || '', contractDate: order.contractDate || '' }]
        : []
    }];
  }
  return [];
};

const calculateOrderStage = (order) => {
  const rounds = getNormalizedOrderRounds(order);
  const allContracts = rounds.flatMap(r => r.contracts || []).filter(c => c.contractNumber || c.contractDate);
  const totalRounds = rounds.length;
  const suffix = totalRounds > 1 ? ` (${totalRounds} đợt)` : '';

  if (allContracts.length > 0) {
    const hasPendingRound = rounds.some(r => !(r.contracts || []).some(c => c.contractNumber || c.contractDate));
    if (hasPendingRound) {
      return {
        key: 'CONTRACTED',
        step: 7,
        label: `Đã ký ${allContracts.length} HĐ • Đang chào tiếp${suffix}`,
        color: 'bg-purple-50 text-purple-700 border-purple-200',
        icon: '🟣'
      };
    }
    return {
      key: 'CONTRACTED',
      step: 7,
      label: `Đã ký ${allContracts.length} Hợp đồng${suffix}`,
      color: 'bg-purple-50 text-purple-700 border-purple-200',
      icon: '🟣'
    };
  }
  if (rounds.some(r => r.supplierDecisionNumber || r.supplierDecisionDate)) {
    return { key: 'SUPPLIER_SELECTED', step: 6, label: `Đã có QĐ LC NCC${suffix}`, color: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: '🟢' };
  }
  if (rounds.some(r => r.openingDate)) {
    return { key: 'OPENED', step: 5, label: `Đã mở thầu/chào giá${suffix}`, color: 'bg-teal-50 text-teal-700 border-teal-200', icon: '🟢' };
  }
  if (rounds.some(r => r.invitationNumber || r.invitationDate)) {
    return { key: 'INVITED', step: 4, label: `Đã phát hành Thư mời${suffix}`, color: 'bg-blue-50 text-blue-700 border-blue-200', icon: '🔵' };
  }
  if (order.decisionNumber || order.decisionDate) {
    return { key: 'DECISION_MADE', step: 3, label: 'Đã có Quyết định', color: 'bg-indigo-50 text-indigo-700 border-indigo-200', icon: '🔵' };
  }
  if (order.estimateDate) {
    return { key: 'ESTIMATED', step: 2, label: 'Đã lập Dự toán', color: 'bg-amber-50 text-amber-700 border-amber-200', icon: '🟡' };
  }
  if (order.tmtkDate || order.tmtkExpiryDate) {
    return { key: 'TMTK', step: 1, label: 'Đang làm TMTK', color: 'bg-orange-50 text-orange-700 border-orange-200', icon: '🟠' };
  }
  return { key: 'NEW', step: 0, label: 'Mới tiếp nhận (CV/ĐH)', color: 'bg-slate-100 text-slate-700 border-slate-200', icon: '⚪' };
};

const validateOrderData = (data, allOrders) => {
  const errors = {};
  const trimDec = (data.decisionNumber || '').trim().toLowerCase();
  const rounds = getNormalizedOrderRounds(data);

  // 1. Kiểm tra trùng lặp Số Quyết định & Số Thư mời trên toàn hệ thống
  if (trimDec) {
    const dupDec = allOrders.find(o => o.id !== data.id && (o.decisionNumber || '').trim().toLowerCase() === trimDec);
    if (dupDec) {
      errors.decisionNumber = 'Số Quyết định này đã tồn tại ở đơn hàng khác!';
    }
  }

  const seenInvInCurrent = new Set();
  for (let i = 0; i < rounds.length; i++) {
    const r = rounds[i];
    const trimInv = (r.invitationNumber || '').trim().toLowerCase();
    if (trimInv) {
      if (seenInvInCurrent.has(trimInv)) {
        errors[`round_${i}_invitationNumber`] = 'Số Thư mời này bị trùng giữa các đợt trong cùng đơn hàng!';
      } else {
        seenInvInCurrent.add(trimInv);
        const dupInvOther = allOrders.find(o => {
          if (o.id === data.id) return false;
          const otherRounds = getNormalizedOrderRounds(o);
          return otherRounds.some(or => (or.invitationNumber || '').trim().toLowerCase() === trimInv);
        });
        if (dupInvOther) {
          errors[`round_${i}_invitationNumber`] = `Số Thư mời này đã tồn tại ở đơn hàng ${dupInvOther.orderNumber || 'khác'}!`;
        }
      }
    }
    if (r.invitationDate && data.decisionDate && diffDays(r.invitationDate, data.decisionDate) < 0) {
      errors[`round_${i}_invitationDate`] = 'Ngày Thư mời phải lớn hơn hoặc bằng Ngày Quyết định.';
    }
    if (r.openingDate && r.invitationDate && diffDays(r.openingDate, r.invitationDate) < 0) {
      errors[`round_${i}_openingDate`] = 'Ngày mở thầu phải lớn hơn hoặc bằng Ngày Thư mời.';
    }
  }

  // 2. Kiểm tra trình tự ngày tháng chung
  if (data.orderDate && data.cvDate && /^\d{4}-\d{2}-\d{2}$/.test(data.cvDate.trim()) && diffDays(data.orderDate, data.cvDate) < 0) {
    errors.orderDate = 'Ngày đơn hàng phải lớn hơn hoặc bằng Ngày CV.';
  }

  if (data.tmtkDate && data.orderDate && diffDays(data.tmtkDate, data.orderDate) < 0) {
    errors.tmtkDate = 'Ngày TMTK phải lớn hơn hoặc bằng Ngày đơn hàng.';
  }

  if (data.tmtkExpiryDate && data.tmtkDate && diffDays(data.tmtkExpiryDate, data.tmtkDate) < 2) {
    errors.tmtkExpiryDate = 'Ngày hết hạn TMTK phải sau Ngày TMTK ít nhất 2 ngày.';
  }

  if (data.estimateDate) {
    if (data.tmtkDate && diffDays(data.estimateDate, data.tmtkDate) < 2) {
      errors.estimateDate = 'Ngày Dự toán phải sau Ngày TMTK ít nhất 2 ngày.';
    } else if (data.tmtkExpiryDate && diffDays(data.estimateDate, data.tmtkExpiryDate) < 0) {
      errors.estimateDate = 'Ngày Dự toán phải lớn hơn hoặc bằng Ngày hết hạn TMTK.';
    }
  }

  if (data.decisionDate && data.estimateDate && diffDays(data.decisionDate, data.estimateDate) < 0) {
    errors.decisionDate = 'Ngày Quyết định phải lớn hơn hoặc bằng Ngày Dự toán.';
  }

  return errors;
};

// Tính giá trị & thời hạn hiệu lực của Hợp đồng sau khi cộng dồn Phụ lục hợp đồng
const getContractEffectiveMeta = (contract) => {
  const baseValue = Number(contract?.totalValue) || 0;
  const appendices = Array.isArray(contract?.appendices) ? contract.appendices : [];
  const totalAdjustValue = appendices.reduce((sum, ap) => sum + (Number(ap.valueAdjust) || 0), 0);
  const effectiveValue = Math.max(0, baseValue + totalAdjustValue);

  let effectiveExpiresAt = contract?.expiresAt || '';
  for (const ap of appendices) {
    if (ap.newExpiresAt && (!effectiveExpiresAt || ap.newExpiresAt > effectiveExpiresAt)) {
      effectiveExpiresAt = ap.newExpiresAt;
    }
  }
  return {
    baseValue,
    totalAdjustValue,
    effectiveValue,
    effectiveExpiresAt,
    appendicesCount: appendices.length
  };
};

// --- CORE STATUS ENGINE ---
const calculateStatus = (contract) => {
  const today = getToday();
  const { effectiveValue: totalValue, effectiveExpiresAt } = getContractEffectiveMeta(contract);
  const imports = [...(contract.imports || [])].sort((a, b) => new Date(a.date) - new Date(b.date));
  const totalImport = imports.reduce((sum, imp) => sum + Number(imp.value || 0), 0);

  // 1. Đã quyết toán (Ưu tiên 1)
  if (contract.settlement && contract.settlement.date) {
    return {
      key: 'SETTLED',
      label: 'Đã quyết toán',
      color: 'bg-purple-50 text-purple-700 border-purple-200',
      dot: 'bg-purple-500',
      icon: '🟣'
    };
  }

  // 2. Cần quyết toán (Đã nhập đủ 100% giá trị HĐ nhưng chưa giao hồ sơ quyết toán)
  if (totalValue > 0 && totalImport >= totalValue) {
    let acc = 0;
    let reachedDate = imports[imports.length - 1]?.date || contract.signedAt || today;
    for (const imp of imports) {
      acc += Number(imp.value || 0);
      if (acc >= totalValue) {
        reachedDate = imp.date;
        break;
      }
    }
    const overdueDays = Math.max(0, diffDays(today, reachedDate));
    return {
      key: 'NEED_SETTLEMENT',
      label: `Cần quyết toán (${overdueDays} ngày)`,
      color: 'bg-red-50 text-red-700 border-red-200',
      dot: 'bg-red-500',
      icon: '🔴'
    };
  }

  // 3. Quá hạn HĐ (tính theo ngày hết hạn hiệu lực sau phụ lục): phân tách "Chưa thực hiện" & "Cần thanh lý"
  if (effectiveExpiresAt && diffDays(today, effectiveExpiresAt) > 0) {
    const expiredDays = diffDays(today, effectiveExpiresAt);
    if (imports.length === 0) {
      return {
        key: 'NOT_EXECUTED',
        label: `Chưa thực hiện (quá ${expiredDays} ngày)`,
        color: 'bg-slate-100 text-slate-700 border-slate-300',
        dot: 'bg-slate-500',
        icon: '⚪'
      };
    }
    return {
      key: 'NEED_LIQUIDATION',
      label: `Cần thanh lý (quá ${expiredDays} ngày)`,
      color: 'bg-amber-50 text-amber-800 border-amber-300',
      dot: 'bg-amber-500',
      icon: '🟡'
    };
  }

  // 4. Sắp hết hạn (Còn <= 30 ngày đến hạn HĐ hiệu lực)
  if (effectiveExpiresAt) {
    const daysLeft = diffDays(effectiveExpiresAt, today);
    if (daysLeft >= 0 && daysLeft <= 30) {
      return {
        key: 'EXPIRING_SOON',
        label: `Sắp hết hạn (còn ${daysLeft} ngày)`,
        color: 'bg-orange-50 text-orange-700 border-orange-200',
        dot: 'bg-orange-500',
        icon: '🟠'
      };
    }
  }

  // 5. Đang thực hiện
  return {
    key: 'IN_PROGRESS',
    label: 'Đang thực hiện',
    color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500',
    icon: '🟢'
  };
};

// --- TASK STATUS ENGINE ---
const TASK_STATUS_META = {
  IN_PROGRESS: { label: 'Đang thực hiện', color: 'bg-blue-50 text-blue-700 border-blue-200', icon: '⚙️' },
  PENDING_APPROVAL: { label: 'Chờ duyệt', color: 'bg-amber-50 text-amber-800 border-amber-200', icon: '⏳' },
  REVISION_REQUESTED: { label: 'Yêu cầu làm lại', color: 'bg-orange-50 text-orange-700 border-orange-200', icon: '↩️' },
  APPROVED: { label: 'Đã duyệt', color: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: '✅' },
  OVERDUE: { label: 'Quá hạn', color: 'bg-red-50 text-red-700 border-red-200', icon: '🚨' },
  TRANSFERRED: { label: 'Đã chuyển giao', color: 'bg-slate-100 text-slate-600 border-slate-200', icon: '🔁' },
  COMPLETED: { label: 'Hoàn thành', color: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: '🏆' }
};

const getEffectiveSubtaskStatus = (subtask, dueDate) => {
  if (!subtask) return 'IN_PROGRESS';
  if (subtask.status === 'TRANSFERRED' || subtask.status === 'APPROVED') return subtask.status;
  const today = getToday();
  if (dueDate && diffDays(today, dueDate) > 0) {
    return 'OVERDUE';
  }
  if (subtask.status === 'NEW' || subtask.status === 'ACCEPTED' || !subtask.status) {
    return 'IN_PROGRESS';
  }
  return subtask.status;
};

const getEffectiveTaskStatus = (task) => {
  const activeSubtasks = (task.subtasks || []).filter(st => st.status !== 'TRANSFERRED');
  if (activeSubtasks.length === 0) return 'TRANSFERRED';
  const effectiveStatuses = activeSubtasks.map(st => getEffectiveSubtaskStatus(st, task.dueDate));
  if (effectiveStatuses.every(s => s === 'APPROVED')) return 'COMPLETED';
  if (effectiveStatuses.includes('OVERDUE')) return 'OVERDUE';
  if (effectiveStatuses.includes('PENDING_APPROVAL')) return 'PENDING_APPROVAL';
  if (effectiveStatuses.includes('REVISION_REQUESTED')) return 'REVISION_REQUESTED';
  return 'IN_PROGRESS';
};

// --- MAIN APPLICATION ---
export default function App() {
  // Load & Save Users to localStorage
  const [users, setUsers] = useState(() => {
    try {
      const saved = localStorage.getItem('qlhd_users_v1');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return [
      { id: 'admin-1', username: 'admin', password: '123', fullName: 'Quản trị viên Hệ thống', role: 'ADMIN' },
      { id: 'user-1', username: 'nhanvien1', password: '123', fullName: 'Nguyễn Văn A (Vật tư)', role: 'STAFF' }
    ];
  });

  // Authentication State (Require Login)
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const savedSession = localStorage.getItem('smart_vattu_session_v1');
      if (savedSession) return JSON.parse(savedSession);
    } catch (e) {}
    return null;
  });

  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [loginShowPass, setLoginShowPass] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [nowClock, setNowClock] = useState(() => new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }));

  // Cập nhật đồng hồ thời gian thực mỗi 15 giây
  useEffect(() => {
    const updateClock = () => {
      setNowClock(new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }));
    };
    const timer = setInterval(updateClock, 15000);
    return () => clearInterval(timer);
  }, []);

  // Đồng bộ tự động currentUser khi danh sách users thay đổi (đổi tên, phân quyền, đổi MK)
  useEffect(() => {
    if (!currentUser) return;
    const fresh = users.find(u => u.id === currentUser.id);
    if (fresh && (
      fresh.fullName !== currentUser.fullName ||
      fresh.role !== currentUser.role ||
      fresh.username !== currentUser.username ||
      fresh.password !== currentUser.password
    )) {
      setCurrentUser(fresh);
    }
  }, [users, currentUser]);

  const formatCurrency = (val) => {
    const num = Number(val) || 0;
    return num.toLocaleString('vi-VN') + ' ₫';
  };

  // Load & Save Contracts to localStorage
  const [contracts, setContracts] = useState(() => {
    try {
      const saved = localStorage.getItem('qlhd_contracts_v1');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return [];
  });

  // Load & Save Suppliers (Danh sách NCC) to localStorage
  const [suppliers, setSuppliers] = useState(() => {
    try {
      const saved = localStorage.getItem('qlhd_suppliers_v1');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return [];
  });

  // Load & Save Orders to localStorage
  const [orders, setOrders] = useState(() => {
    try {
      const saved = localStorage.getItem('qlhd_orders_v1');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return [];
  });

  // Load & Save Tasks & Notifications to localStorage
  const [tasks, setTasks] = useState(() => {
    try {
      const saved = localStorage.getItem('qlhd_tasks_v1');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return [];
  });

  const [notifications, setNotifications] = useState(() => {
    try {
      const saved = localStorage.getItem('qlhd_notifications_v1');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return [];
  });

  const [cloudReady, setCloudReady] = useState(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState(SUPABASE_CFG.enabled ? 'syncing' : 'offline');
  const [cloudErrorDetail, setCloudErrorDetail] = useState('');

  // Tải & đồng bộ dữ liệu từ Supabase khi khởi động và định kỳ mỗi 15 giây
  useEffect(() => {
    if (!SUPABASE_CFG.enabled) {
      setCloudReady(true);
      setCloudSyncStatus('offline');
      return;
    }

    let isMounted = true;
    const syncAllFromCloud = async (isInitial = false) => {
      try {
        const [rUsers, rContracts, rSuppliers, rOrders, rTasks, rNotifs] = await Promise.all([
          fetchCloudStore('qlhd_users_v1'),
          fetchCloudStore('qlhd_contracts_v1'),
          fetchCloudStore('qlhd_suppliers_v1'),
          fetchCloudStore('qlhd_orders_v1'),
          fetchCloudStore('qlhd_tasks_v1'),
          fetchCloudStore('qlhd_notifications_v1')
        ]);

        if (!isMounted) return;

        const results = [rUsers, rContracts, rSuppliers, rOrders, rTasks, rNotifs];
        const firstOk = results.find(r => r && r.ok);
        if (firstOk) {
          setCloudSyncStatus('connected');
          setCloudErrorDetail('');
        } else {
          const firstErr = results.find(r => r && !r.ok);
          setCloudSyncStatus('error');
          setCloudErrorDetail(
            firstErr?.status === 404 || (firstErr?.reason || '').includes('app_store')
              ? 'Chưa tạo bảng app_store (404) - Hãy chạy SQL tạo bảng trên Supabase'
              : firstErr?.status === 401 || firstErr?.status === 403
              ? `Sai khóa API hoặc bị chặn quyền RLS (${firstErr.status}): ${firstErr?.reason || ''}`
              : `Lỗi Supabase (${firstErr?.status || 'Network'}): ${firstErr?.reason || 'Không kết nối được'}`
          );
          return;
        }

        if (rUsers.ok) {
          if (Array.isArray(rUsers.value) && rUsers.value.length > 0) setUsers(rUsers.value);
          else if (isInitial && rUsers.value === undefined) pushCloudStore('qlhd_users_v1', users);
        }

        if (rContracts.ok) {
          if (Array.isArray(rContracts.value)) setContracts(rContracts.value);
          else if (isInitial && rContracts.value === undefined && contracts.length > 0) pushCloudStore('qlhd_contracts_v1', contracts);
        }

        if (rSuppliers.ok) {
          if (Array.isArray(rSuppliers.value)) setSuppliers(rSuppliers.value);
          else if (isInitial && rSuppliers.value === undefined && suppliers.length > 0) pushCloudStore('qlhd_suppliers_v1', suppliers);
        }

        if (rOrders.ok) {
          if (Array.isArray(rOrders.value)) setOrders(rOrders.value);
          else if (isInitial && rOrders.value === undefined && orders.length > 0) pushCloudStore('qlhd_orders_v1', orders);
        }

        if (rTasks.ok) {
          if (Array.isArray(rTasks.value)) setTasks(rTasks.value);
          else if (isInitial && rTasks.value === undefined && tasks.length > 0) pushCloudStore('qlhd_tasks_v1', tasks);
        }

        if (rNotifs.ok) {
          if (Array.isArray(rNotifs.value)) setNotifications(rNotifs.value);
          else if (isInitial && rNotifs.value === undefined && notifications.length > 0) pushCloudStore('qlhd_notifications_v1', notifications);
        }

        // Tự động chụp bản sao lưu hàng ngày lên Supabase Cloud (lưu giữ 14 ngày gần nhất)
        if (isInitial) {
          const todayKey = getToday();
          const finalUsers = (rUsers.ok && Array.isArray(rUsers.value) && rUsers.value.length > 0) ? rUsers.value : users;
          const finalContracts = (rContracts.ok && Array.isArray(rContracts.value)) ? rContracts.value : contracts;
          const finalSuppliers = (rSuppliers.ok && Array.isArray(rSuppliers.value)) ? rSuppliers.value : suppliers;
          const finalOrders = (rOrders.ok && Array.isArray(rOrders.value)) ? rOrders.value : orders;
          const finalTasks = (rTasks.ok && Array.isArray(rTasks.value)) ? rTasks.value : tasks;
          const finalNotifs = (rNotifs.ok && Array.isArray(rNotifs.value)) ? rNotifs.value : notifications;

          const snapRes = await fetchCloudStore('qlhd_auto_backups_v1');
          const existingSnaps = (snapRes.ok && Array.isArray(snapRes.value)) ? snapRes.value : [];
          const hasTodaySnap = existingSnaps.some(s => s.date === todayKey);

          if (!hasTodaySnap && (finalContracts.length > 0 || finalOrders.length > 0 || finalTasks.length > 0 || finalUsers.length > 0)) {
            const newSnap = {
              date: todayKey,
              createdAt: new Date().toLocaleString('vi-VN'),
              summary: `${finalContracts.length} HĐ • ${finalSuppliers.length} NCC • ${finalOrders.length} ĐH • ${finalTasks.length} Việc`,
              data: {
                users: finalUsers,
                contracts: finalContracts,
                suppliers: finalSuppliers,
                orders: finalOrders,
                tasks: finalTasks,
                notifications: finalNotifs
              }
            };
            const nextSnaps = [newSnap, ...existingSnaps].slice(0, 14);
            await pushCloudStore('qlhd_auto_backups_v1', nextSnaps);
          }
        }
      } finally {
        if (isMounted && isInitial) setCloudReady(true);
      }
    };

    syncAllFromCloud(true);
    const intervalId = setInterval(() => syncAllFromCloud(false), 15000);
    return () => {
      isMounted = false;
      clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    try { localStorage.setItem('qlhd_contracts_v1', JSON.stringify(contracts)); } catch (e) {}
    if (cloudReady && SUPABASE_CFG.enabled) {
      pushCloudStore('qlhd_contracts_v1', contracts).then(ok => { if (ok) setCloudSyncStatus('connected'); });
    }
  }, [contracts, cloudReady]);

  useEffect(() => {
    try { localStorage.setItem('qlhd_suppliers_v1', JSON.stringify(suppliers)); } catch (e) {}
    if (cloudReady && SUPABASE_CFG.enabled) {
      pushCloudStore('qlhd_suppliers_v1', suppliers).then(ok => { if (ok) setCloudSyncStatus('connected'); });
    }
  }, [suppliers, cloudReady]);

  useEffect(() => {
    try { localStorage.setItem('qlhd_orders_v1', JSON.stringify(orders)); } catch (e) {}
    if (cloudReady && SUPABASE_CFG.enabled) {
      pushCloudStore('qlhd_orders_v1', orders).then(ok => { if (ok) setCloudSyncStatus('connected'); });
    }
  }, [orders, cloudReady]);

  useEffect(() => {
    try { localStorage.setItem('qlhd_tasks_v1', JSON.stringify(tasks)); } catch (e) {}
    if (cloudReady && SUPABASE_CFG.enabled) {
      pushCloudStore('qlhd_tasks_v1', tasks).then(ok => { if (ok) setCloudSyncStatus('connected'); });
    }
  }, [tasks, cloudReady]);

  useEffect(() => {
    try { localStorage.setItem('qlhd_notifications_v1', JSON.stringify(notifications)); } catch (e) {}
    if (cloudReady && SUPABASE_CFG.enabled) {
      pushCloudStore('qlhd_notifications_v1', notifications);
    }
  }, [notifications, cloudReady]);

  // Navigation & Filtering State
  const [view, setView] = useState('dashboard');
  const [activeContractId, setActiveContractId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: 'signedAt', direction: 'desc' });
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Orders View State
  const [activeOrderId, setActiveOrderId] = useState(null);
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [orderStageFilter, setOrderStageFilter] = useState('ALL');
  const [orderDateFrom, setOrderDateFrom] = useState('');
  const [orderDateTo, setOrderDateTo] = useState('');
  const [orderSortConfig, setOrderSortConfig] = useState({ key: 'orderDate', direction: 'desc' });
  const [orderModal, setOrderModal] = useState({ open: false, data: null, errors: {} });

  // Tasks View State
  const [activeTaskId, setActiveTaskId] = useState(null);
  const [taskTab, setTaskTab] = useState('ALL');
  const [taskStatusFilter, setTaskStatusFilter] = useState('ALL');
  const [taskSearchQuery, setTaskSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [taskModal, setTaskModal] = useState({ open: false, data: null });
  const [subtaskUpdateModal, setSubtaskUpdateModal] = useState({ open: false, taskId: null, subtask: null });
  const [reviewModal, setReviewModal] = useState({ open: false, taskId: null, subtask: null, action: 'APPROVED', note: '' });
  const [transferModal, setTransferModal] = useState({ open: false, taskId: null, subtask: null, toUserId: '', reason: '' });

  // Modals & Toast State
  const [contractModal, setContractModal] = useState({ open: false, data: null });
  const [partnerDropdownOpen, setPartnerDropdownOpen] = useState(false);
  const [contractSubTab, setContractSubTab] = useState('CONTRACTS'); // CONTRACTS | SUPPLIERS
  const [supplierSearch, setSupplierSearch] = useState('');
  const [supplierModal, setSupplierModal] = useState({ open: false, data: null });
  const [appendixModal, setAppendixModal] = useState({ open: false, data: null });
  const [importModal, setImportModal] = useState({ open: false, data: null });
  const [settlementModal, setSettlementModal] = useState({ open: false, data: null });
  const [settlementPrintModal, setSettlementPrintModal] = useState({
    open: false,
    contract: null,
    docType: 'SETTLEMENT_CERT', // SETTLEMENT_CERT | CONTRACT_SUMMARY | PAYMENT_REQUEST
    includeAppendix: false,
    signerManager: 'Nguyễn Ánh Dương',
    signerCreator: '',
    progressComment: 'Nhà cung cấp giao hàng đảm bảo đúng tiến độ theo yêu cầu của Công ty.',
    selectedImportId: '',
    customInvoiceText: '',
    paymentAmount: '',
    paymentBankAccount: '',
    paymentBankName: '',
    paymentChiefAccountant: 'Lương Xuân Quang',
    paymentDirector: 'Phạm Quốc Việt',
    paymentDateText: `Ngày..... tháng ..... năm ${new Date().getFullYear()}`
  });
  const [userModal, setUserModal] = useState({ open: false, data: null });
  const [visiblePasswords, setVisiblePasswords] = useState({});
  const [modalShowPassword, setModalShowPassword] = useState(false);
  const [passwordModal, setPasswordModal] = useState({
    open: false,
    targetUser: null,
    oldPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [toast, setToast] = useState(null);

  // Danh sách đối tác tổng hợp từ Danh sách NCC + các hợp đồng đã có sẵn
  const existingPartners = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const s of suppliers) {
      const p = (s?.name || '').trim();
      if (!p) continue;
      const key = p.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(p);
      }
    }
    for (const c of contracts) {
      const p = (c?.partner || '').trim();
      if (!p) continue;
      const key = p.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(p);
      }
    }
    return list;
  }, [suppliers, contracts]);

  const filteredSuppliers = useMemo(() => {
    const q = supplierSearch.trim().toLowerCase();
    return suppliers.filter(s => {
      if (!q) return true;
      return (
        (s.name || '').toLowerCase().includes(q) ||
        (s.taxCode || '').toLowerCase().includes(q) ||
        (s.phone || '').toLowerCase().includes(q) ||
        (s.address || '').toLowerCase().includes(q)
      );
    });
  }, [suppliers, supplierSearch]);

  // Backup State & Ref (Chỉ dành cho ADMIN)
  const backupFileInputRef = useRef(null);
  const [backupModal, setBackupModal] = useState({ open: false, snapshots: [], loading: false });
  const [driveWebhookUrl, setDriveWebhookUrl] = useState(() => {
    try {
      return localStorage.getItem('smart_vattu_gdrive_webhook_v1') || '';
    } catch (e) {
      return '';
    }
  });
  const [drivePushing, setDrivePushing] = useState(false);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    try {
      localStorage.setItem('qlhd_users_v1', JSON.stringify(users));
    } catch (e) {}
    if (cloudReady && SUPABASE_CFG.enabled) {
      pushCloudStore('qlhd_users_v1', users).then(ok => setCloudSyncStatus(ok ? 'connected' : 'error'));
    }
  }, [users, cloudReady]);

  useEffect(() => {
    try {
      if (currentUser) {
        localStorage.setItem('smart_vattu_session_v1', JSON.stringify(currentUser));
      } else {
        localStorage.removeItem('smart_vattu_session_v1');
      }
    } catch (e) {}
  }, [currentUser]);

  // --- SAO LƯU & KHÔI PHỤC DỮ LIỆU THỦ CÔNG + TỰ ĐỘNG (CHỈ DÀNH CHO ADMIN) ---
  const handleManualBackup = () => {
    if (currentUser?.role !== 'ADMIN') return;
    const backupPayload = {
      app: 'SMART_VATTU_QLVTCS',
      version: '1.0',
      exportedAt: new Date().toISOString(),
      exportedBy: currentUser?.fullName || 'Admin',
      data: {
        users,
        contracts,
        suppliers,
        orders,
        tasks,
        notifications
      }
    };
    const jsonStr = JSON.stringify(backupPayload, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const now = new Date();
    const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}h${String(now.getMinutes()).padStart(2, '0')}`;
    const a = document.createElement('a');
    a.href = url;
    a.download = `SMART_VATTU_Backup_${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Đã tải file sao lưu dữ liệu (.json) về máy tính!');
  };

  const handleRestoreBackupFile = (e) => {
    if (currentUser?.role !== 'ADMIN') return;
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result || '{}');
        const d = parsed.data || parsed;
        if (!Array.isArray(d.users) && !Array.isArray(d.contracts) && !Array.isArray(d.orders) && !Array.isArray(d.tasks)) {
          showToast('File không đúng định dạng sao lưu của SMART VẬT TƯ!', 'error');
          return;
        }
        setConfirmDialog({
          title: 'Xác nhận khôi phục dữ liệu',
          message: `Bạn có chắc muốn khôi phục dữ liệu từ file "${file.name}"? Toàn bộ dữ liệu hiện tại sẽ được thay thế bằng bản sao lưu này và đồng bộ lên Supabase Cloud.`,
          onConfirm: () => {
            if (Array.isArray(d.users) && d.users.length > 0) setUsers(d.users);
            if (Array.isArray(d.contracts)) setContracts(d.contracts);
            if (Array.isArray(d.suppliers)) setSuppliers(d.suppliers);
            if (Array.isArray(d.orders)) setOrders(d.orders);
            if (Array.isArray(d.tasks)) setTasks(d.tasks);
            if (Array.isArray(d.notifications)) setNotifications(d.notifications);
            setConfirmDialog(null);
            setBackupModal({ open: false, snapshots: [], loading: false });
            showToast('Khôi phục dữ liệu thành công và đã đồng bộ lên Cloud!');
          }
        });
      } catch (err) {
        showToast('Không thể đọc file sao lưu (lỗi cú pháp JSON)!', 'error');
      }
    };
    reader.readAsText(file);
  };

  const openAutoBackupManager = async () => {
    if (currentUser?.role !== 'ADMIN') return;
    setBackupModal({ open: true, snapshots: [], loading: true });
    const res = await fetchCloudStore('qlhd_auto_backups_v1');
    const list = (res.ok && Array.isArray(res.value)) ? res.value : [];
    setBackupModal({ open: true, snapshots: list, loading: false });
  };

  const handleCreateSnapshotNow = async () => {
    if (currentUser?.role !== 'ADMIN') return;
    const todayKey = getToday();
    const res = await fetchCloudStore('qlhd_auto_backups_v1');
    const existing = (res.ok && Array.isArray(res.value)) ? res.value : [];
    const newSnap = {
      date: todayKey,
      createdAt: new Date().toLocaleString('vi-VN'),
      summary: `${contracts.length} HĐ • ${suppliers.length} NCC • ${orders.length} ĐH • ${tasks.length} Việc`,
      data: { users, contracts, suppliers, orders, tasks, notifications }
    };
    const filtered = existing.filter(s => s.date !== todayKey);
    const nextList = [newSnap, ...filtered].slice(0, 14);
    const ok = await pushCloudStore('qlhd_auto_backups_v1', nextList);
    if (ok) {
      setBackupModal({ open: true, snapshots: nextList, loading: false });
      showToast('Đã chụp bản sao lưu hôm nay lên Supabase Cloud!');
    } else {
      showToast('Lỗi khi lưu bản sao lưu lên Cloud!', 'error');
    }
  };

  const handleSaveDriveWebhook = (val) => {
    setDriveWebhookUrl(val);
    try {
      localStorage.setItem('smart_vattu_gdrive_webhook_v1', val);
    } catch (e) {}
  };

  const handlePushToGoogleDriveNow = async () => {
    if (currentUser?.role !== 'ADMIN') return;
    if (!driveWebhookUrl.trim()) {
      showToast('Vui lòng dán đường dẫn Google Apps Script Web App trước!', 'error');
      return;
    }
    setDrivePushing(true);
    const now = new Date();
    const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}h${String(now.getMinutes()).padStart(2, '0')}`;
    const fileName = `SMART_VATTU_DriveBackup_${stamp}.json`;
    const payload = {
      app: 'SMART_VATTU_QLVTCS',
      version: '1.0',
      exportedAt: now.toISOString(),
      exportedBy: currentUser?.fullName || 'Admin',
      data: { users, contracts, suppliers, orders, tasks, notifications }
    };
    const res = await pushGoogleDriveBackup(driveWebhookUrl, fileName, payload);
    setDrivePushing(false);
    if (res.ok) {
      try { localStorage.setItem('smart_vattu_last_gdrive_sync', getToday()); } catch (e) {}
      showToast(`Đã gửi bản sao lưu "${fileName}" lên Google Drive!`);
    } else {
      showToast(res.reason || 'Không thể gửi lên Google Drive!', 'error');
    }
  };

  // Tự động đẩy bản sao lưu lên Google Drive mỗi ngày nếu Admin đã gắn link Apps Script hợp lệ
  useEffect(() => {
    const cleanUrl = driveWebhookUrl.trim();
    if (currentUser?.role !== 'ADMIN' || !cloudReady || !cleanUrl.startsWith('https://script.google.com/')) return;
    try {
      const lastDriveSync = localStorage.getItem('smart_vattu_last_gdrive_sync');
      const today = getToday();
      if (lastDriveSync !== today && (contracts.length > 0 || orders.length > 0 || tasks.length > 0)) {
        localStorage.setItem('smart_vattu_last_gdrive_sync', today);
        pushGoogleDriveBackup(cleanUrl, `SMART_VATTU_AutoDrive_${today}.json`, {
          app: 'SMART_VATTU_QLVTCS',
          exportedAt: new Date().toISOString(),
          data: { users, contracts, suppliers, orders, tasks, notifications }
        });
      }
    } catch (e) {}
  }, [currentUser, cloudReady, driveWebhookUrl]);

  // Tự động tải file .json dự phòng về máy Admin định kỳ mỗi 7 ngày
  useEffect(() => {
    if (currentUser?.role !== 'ADMIN' || !cloudReady) return;
    try {
      const lastAutoDownload = localStorage.getItem('smart_vattu_last_auto_dl');
      const today = getToday();
      if (!lastAutoDownload || diffDays(today, lastAutoDownload) >= 7) {
        if (contracts.length > 0 || orders.length > 0 || tasks.length > 0) {
          localStorage.setItem('smart_vattu_last_auto_dl', today);
          handleManualBackup();
        }
      }
    } catch (e) {}
  }, [currentUser, cloudReady]);

  const handleLoginSubmit = (e) => {
    e.preventDefault();
    const uName = loginForm.username.trim().toLowerCase();
    const uPass = loginForm.password;
    const matched = users.find(u => u.username.toLowerCase() === uName && u.password === uPass);
    if (!matched) {
      setLoginError('Tên đăng nhập hoặc mật khẩu không chính xác!');
      return;
    }
    setLoginError('');
    setCurrentUser(matched);
    setLoginForm({ username: '', password: '' });
    showToast(`Chào mừng ${matched.fullName} đến với SMART VẬT TƯ!`);
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setView('dashboard');
    showToast('Đã đăng xuất khỏi hệ thống!', 'info');
  };

  // --- PUSH NOTIFICATION & SYSTEM NOTIFICATION ---
  const triggerNotification = (targetUserIds, title, body, taskId = null) => {
    const now = new Date().toLocaleString('vi-VN');
    const newItems = targetUserIds.map(uid => ({
      id: 'notif-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      userId: uid,
      title,
      body,
      taskId,
      read: false,
      createdAt: now
    }));
    setNotifications(prev => [...newItems, ...prev]);

    try {
      if ('Notification' in window) {
        if (Notification.permission === 'granted') {
          new Notification(`SMART VẬT TƯ: ${title}`, { body });
        } else if (Notification.permission !== 'denied') {
          Notification.requestPermission().then(perm => {
            if (perm === 'granted') {
              new Notification(`SMART VẬT TƯ: ${title}`, { body });
            }
          });
        }
      }
    } catch (e) {}
  };

  const myNotifications = useMemo(
    () => notifications.filter(n => n.userId === currentUser?.id),
    [notifications, currentUser]
  );
  const unreadNotifCount = useMemo(
    () => myNotifications.filter(n => !n.read).length,
    [myNotifications]
  );

  // --- TASK HANDLERS ---
  const handleCreateTask = (formData) => {
    if (!formData.assigneeIds || formData.assigneeIds.length === 0) {
      showToast('Vui lòng chọn ít nhất 1 nhân viên để giao việc!', 'error');
      return;
    }
    const nowStr = new Date().toLocaleString('vi-VN');
    const subtasks = formData.assigneeIds.map(uid => {
      const u = users.find(item => item.id === uid);
      return {
        id: 'st-' + Date.now() + '-' + uid,
        assigneeId: uid,
        assigneeName: u ? u.fullName : uid,
        status: 'IN_PROGRESS',
        completedDate: '',
        resultNote: '',
        fileName: '',
        driveUrl: '',
        reviewNote: '',
        updatedAt: nowStr
      };
    });

    const newTask = {
      id: 'task-' + Date.now(),
      title: formData.title,
      description: formData.description,
      startDate: formData.startDate,
      dueDate: formData.dueDate,
      createdBy: currentUser.id,
      createdByName: currentUser.fullName,
      createdAt: nowStr,
      subtasks,
      history: [
        {
          id: 'hist-' + Date.now(),
          at: nowStr,
          actor: currentUser.fullName,
          action: `Giao việc cho ${subtasks.map(s => s.assigneeName).join(', ')}`
        }
      ]
    };

    setTasks(prev => [newTask, ...prev]);
    triggerNotification(
      formData.assigneeIds,
      'Bạn có công việc mới được giao',
      `"${formData.title}" (Hạn hoàn thành: ${formatDate(formData.dueDate)})`,
      newTask.id
    );
    setTaskModal({ open: false, data: null });
    showToast('Đã giao việc và gửi thông báo tới nhân viên!');
  };

  const handleSaveSubtaskProgress = (taskId, subtaskData, submitForApproval = false) => {
    const nowStr = new Date().toLocaleString('vi-VN');
    const targetTask = tasks.find(t => t.id === taskId);
    const nextStatus = submitForApproval ? 'PENDING_APPROVAL' : 'IN_PROGRESS';
    const nextCompletedDate = subtaskData.completedDate || (submitForApproval ? getToday() : '');

    setTasks(prev => prev.map(t => {
      if (t.id !== taskId) return t;
      return {
        ...t,
        subtasks: t.subtasks.map(st => st.id === subtaskData.id ? {
          ...st,
          status: nextStatus,
          completedDate: nextCompletedDate,
          resultNote: subtaskData.resultNote,
          fileName: subtaskData.fileName,
          driveUrl: subtaskData.driveUrl || '',
          updatedAt: nowStr
        } : st),
        history: [
          {
            id: 'h-' + Date.now(),
            at: nowStr,
            actor: currentUser.fullName,
            action: submitForApproval
              ? `Gửi kết quả hoàn thành để chờ duyệt (Ngày hoàn thành: ${formatDate(nextCompletedDate)})`
              : `Cập nhật tiến độ thực hiện${nextCompletedDate ? ` (Ngày hoàn thành: ${formatDate(nextCompletedDate)})` : ''}`
          },
          ...t.history
        ]
      };
    }));

    if (submitForApproval && targetTask) {
      const adminIds = Array.from(new Set([targetTask.createdBy, ...users.filter(u => u.role === 'ADMIN').map(u => u.id)]));
      triggerNotification(
        adminIds,
        'Nhân viên gửi kết quả công việc',
        `${currentUser.fullName} đã gửi kết quả hoàn thành việc "${targetTask.title}"`,
        taskId
      );
      showToast('Đã gửi kết quả hoàn thành cho quản lý duyệt!');
    } else {
      showToast('Đã cập nhật nội dung công việc!');
    }
    setSubtaskUpdateModal({ open: false, taskId: null, subtask: null });
  };

  const handleReviewSubtask = () => {
    const { taskId, subtask, action, note } = reviewModal;
    if (!taskId || !subtask) return;
    const nowStr = new Date().toLocaleString('vi-VN');
    const targetTask = tasks.find(t => t.id === taskId);

    setTasks(prev => prev.map(t => {
      if (t.id !== taskId) return t;
      return {
        ...t,
        subtasks: t.subtasks.map(st => st.id === subtask.id ? {
          ...st,
          status: action,
          completedDate: action === 'APPROVED' ? (st.completedDate || getToday()) : st.completedDate,
          reviewNote: note,
          updatedAt: nowStr
        } : st),
        history: [
          {
            id: 'h-' + Date.now(),
            at: nowStr,
            actor: currentUser.fullName,
            action: action === 'APPROVED'
              ? `Đã duyệt kết quả của ${subtask.assigneeName}${note ? ` (${note})` : ''}`
              : `Yêu cầu ${subtask.assigneeName} làm lại${note ? `: ${note}` : ''}`
          },
          ...t.history
        ]
      };
    }));

    if (targetTask) {
      triggerNotification(
        [subtask.assigneeId],
        action === 'APPROVED' ? 'Công việc của bạn đã được duyệt' : 'Công việc được yêu cầu làm lại',
        `Công việc "${targetTask.title}": ${action === 'APPROVED' ? 'Quản lý đã phê duyệt hoàn thành.' : (note || 'Vui lòng kiểm tra và cập nhật lại.')}`,
        taskId
      );
    }
    setReviewModal({ open: false, taskId: null, subtask: null, action: 'APPROVED', note: '' });
    showToast(action === 'APPROVED' ? 'Đã phê duyệt hoàn thành!' : 'Đã gửi yêu cầu làm lại!');
  };

  const handleTransferSubtask = () => {
    const { taskId, subtask, toUserId, reason } = transferModal;
    if (!toUserId) {
      showToast('Vui lòng chọn nhân viên nhận chuyển giao!', 'error');
      return;
    }
    const targetUser = users.find(u => u.id === toUserId);
    const targetTask = tasks.find(t => t.id === taskId);
    const nowStr = new Date().toLocaleString('vi-VN');

    setTasks(prev => prev.map(t => {
      if (t.id !== taskId) return t;
      const updatedSubtasks = t.subtasks.map(st => st.id === subtask.id ? {
        ...st,
        status: 'TRANSFERRED',
        transferredToName: targetUser?.fullName || toUserId,
        transferReason: reason,
        updatedAt: nowStr
      } : st);

      const newSubtask = {
        id: 'st-' + Date.now() + '-' + toUserId,
        assigneeId: toUserId,
        assigneeName: targetUser?.fullName || toUserId,
        status: 'IN_PROGRESS',
        completedDate: '',
        resultNote: '',
        fileName: '',
        driveUrl: '',
        reviewNote: '',
        updatedAt: nowStr
      };

      return {
        ...t,
        subtasks: [...updatedSubtasks, newSubtask],
        history: [
          {
            id: 'h-' + Date.now(),
            at: nowStr,
            actor: currentUser.fullName,
            action: `Chuyển giao phần việc từ ${subtask.assigneeName} sang ${targetUser?.fullName}${reason ? ` (Lý do: ${reason})` : ''}`
          },
          ...t.history
        ]
      };
    }));

    if (targetTask) {
      triggerNotification(
        [toUserId],
        'Bạn nhận được công việc chuyển giao',
        `Công việc "${targetTask.title}" được chuyển giao cho bạn từ ${subtask.assigneeName}`,
        taskId
      );
    }
    setTransferModal({ open: false, taskId: null, subtask: null, toUserId: '', reason: '' });
    showToast(`Đã chuyển giao công việc cho ${targetUser?.fullName}!`);
  };

  // --- TASK METRICS & FILTERING ---
  const taskStats = useMemo(() => {
    const res = {
      ALL: tasks.length,
      IN_PROGRESS: 0,
      PENDING_APPROVAL: 0,
      REVISION_REQUESTED: 0,
      OVERDUE: 0,
      COMPLETED: 0
    };
    tasks.forEach(t => {
      const st = getEffectiveTaskStatus(t);
      if (st === 'IN_PROGRESS' || st === 'REVISION_REQUESTED') {
        res.IN_PROGRESS++;
        if (st === 'REVISION_REQUESTED') res.REVISION_REQUESTED++;
      } else if (res[st] !== undefined) {
        res[st]++;
      }
    });
    return res;
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    return tasks.filter(t => {
      if (currentUser?.role !== 'ADMIN' || taskTab === 'MY_TASKS') {
        const isAssigned = (t.subtasks || []).some(st => st.assigneeId === currentUser?.id);
        if (!isAssigned) return false;
      }
      const st = getEffectiveTaskStatus(t);
      if (taskStatusFilter !== 'ALL') {
        if (taskStatusFilter === 'IN_PROGRESS' && !['IN_PROGRESS', 'REVISION_REQUESTED'].includes(st)) return false;
        if (taskStatusFilter !== 'IN_PROGRESS' && st !== taskStatusFilter) return false;
      }
      const q = taskSearchQuery.toLowerCase().trim();
      if (q) {
        const matchTitle = t.title.toLowerCase().includes(q);
        const matchDesc = (t.description || '').toLowerCase().includes(q);
        const matchUser = (t.subtasks || []).some(s => s.assigneeName.toLowerCase().includes(q));
        if (!matchTitle && !matchDesc && !matchUser) return false;
      }
      return true;
    });
  }, [tasks, currentUser, taskTab, taskStatusFilter, taskSearchQuery]);

  const activeTask = useMemo(() => tasks.find(t => t.id === activeTaskId), [tasks, activeTaskId]);

  // --- COMPUTED METRICS ---
  const visibleContracts = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'ADMIN') return contracts;
    return contracts.filter(c => c.createdBy === currentUser.id);
  }, [contracts, currentUser]);

  const stats = useMemo(() => {
    const res = {
      ALL: visibleContracts.length,
      IN_PROGRESS: 0,
      NEED_SETTLEMENT: 0,
      NEED_LIQUIDATION: 0,
      NOT_EXECUTED: 0,
      EXPIRING_SOON: 0,
      SETTLED: 0
    };
    visibleContracts.forEach(c => {
      const st = calculateStatus(c).key;
      if (res[st] !== undefined) res[st]++;
    });
    return res;
  }, [visibleContracts]);

  const filteredContracts = useMemo(() => {
    let result = visibleContracts.filter(c => {
      const st = calculateStatus(c).key;
      const matchesStatus = statusFilter === 'ALL' || st === statusFilter;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch = !q || 
        c.code.toLowerCase().includes(q) || 
        c.name.toLowerCase().includes(q) || 
        c.partner.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });

    result.sort((a, b) => {
      let valA = a[sortConfig.key];
      let valB = b[sortConfig.key];
      if (sortConfig.key === 'totalValue') {
        valA = getContractEffectiveMeta(a).effectiveValue;
        valB = getContractEffectiveMeta(b).effectiveValue;
      }
      if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
      if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });

    return result;
  }, [visibleContracts, statusFilter, searchQuery, sortConfig]);

  const paginatedContracts = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredContracts.slice(start, start + itemsPerPage);
  }, [filteredContracts, currentPage]);

  const totalPages = Math.max(1, Math.ceil(filteredContracts.length / itemsPerPage));
  const activeContract = useMemo(() => visibleContracts.find(c => c.id === activeContractId), [visibleContracts, activeContractId]);

  // --- COMPUTED METRICS: ORDERS ---
  const visibleOrders = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'ADMIN') return orders;
    return orders.filter(o => o.createdBy === currentUser.id);
  }, [orders, currentUser]);

  const filteredOrders = useMemo(() => {
    let res = visibleOrders.filter(o => {
      const stage = calculateOrderStage(o).key;
      const matchStage = orderStageFilter === 'ALL' || stage === orderStageFilter;
      const q = orderSearchQuery.toLowerCase().trim();
      const orderRounds = getNormalizedOrderRounds(o);
      const matchInRounds = orderRounds.some(r =>
        (r.invitationNumber || '').toLowerCase().includes(q) ||
        (r.supplierDecisionNumber || '').toLowerCase().includes(q) ||
        (r.roundName || '').toLowerCase().includes(q) ||
        (r.contracts || []).some(c =>
          (c.contractNumber || '').toLowerCase().includes(q) ||
          (c.partner || '').toLowerCase().includes(q)
        )
      );
      const matchSearch = !q || 
        (o.orderNumber || '').toLowerCase().includes(q) ||
        (o.cvNumber || '').toLowerCase().includes(q) ||
        (o.decisionNumber || '').toLowerCase().includes(q) ||
        (o.invitationNumber || '').toLowerCase().includes(q) ||
        matchInRounds;
      const matchFrom = !orderDateFrom || (o.orderDate && o.orderDate >= orderDateFrom);
      const matchTo = !orderDateTo || (o.orderDate && o.orderDate <= orderDateTo);
      return matchStage && matchSearch && matchFrom && matchTo;
    });

    res.sort((a, b) => {
      const valA = a[orderSortConfig.key] || '';
      const valB = b[orderSortConfig.key] || '';
      if (valA < valB) return orderSortConfig.direction === 'asc' ? -1 : 1;
      if (valA > valB) return orderSortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });
    return res;
  }, [visibleOrders, orderStageFilter, orderSearchQuery, orderDateFrom, orderDateTo, orderSortConfig]);

  const activeOrder = useMemo(() => visibleOrders.find(o => o.id === activeOrderId), [visibleOrders, activeOrderId]);

  const canEditContract = (contract) => {
    if (!currentUser || !contract) return false;
    if (currentUser.role === 'ADMIN') return true;
    return contract.createdBy === currentUser.id;
  };

  const canEditOrder = (order) => {
    if (!currentUser || !order) return false;
    if (currentUser.role === 'ADMIN') return true;
    return order.createdBy === currentUser.id;
  };

  // --- CRUD HANDLERS: CONTRACT ---
  const handleSaveContract = (formData) => {
    const assignedUser = users.find(u => u.id === formData.assignedTo);
    const vb = getVatBreakdown(formData);
    const normalizedCode = formatContractCode(formData.code);
    const contractPayload = {
      ...formData,
      code: normalizedCode,
      manager: assignedUser ? assignedUser.fullName : (formData.manager || ''),
      vatRate: vb.rate,
      vatAmount: String(vb.totalVat),
      vat8Amount: vb.rate === 'MIXED' ? String(vb.vat8) : '',
      vat10Amount: vb.rate === 'MIXED' ? String(vb.vat10) : ''
    };

    if (formData.id) {
      setContracts(prev => prev.map(c => c.id === formData.id ? { ...c, ...contractPayload } : c));
      showToast('Cập nhật hợp đồng thành công!');
    } else {
      const newContract = {
        ...contractPayload,
        id: 'hd-' + Date.now(),
        createdBy: currentUser.id,
        orderId: formData.orderId || '',
        orderNumber: formData.orderNumber || '',
        appendices: [],
        imports: [],
        settlement: null
      };
      setContracts(prev => [newContract, ...prev]);
      showToast('Thêm hợp đồng mới thành công!');
    }

    // Tự động lưu đối tác mới vào Danh sách NCC nếu chưa có
    const cleanPartner = (formData.partner || '').trim();
    if (cleanPartner) {
      const exists = suppliers.some(s => (s.name || '').trim().toLowerCase() === cleanPartner.toLowerCase());
      if (!exists) {
        setSuppliers(prev => [
          {
            id: 'ncc-' + Date.now(),
            name: cleanPartner,
            taxCode: '',
            phone: '',
            bankAccount: '',
            bankName: '',
            address: '',
            note: ''
          },
          ...prev
        ]);
      }
    }

    setPartnerDropdownOpen(false);
    setContractModal({ open: false, data: null });
  };

  // --- CRUD HANDLERS: SUPPLIERS (DANH SÁCH NCC) ---
  const handleSaveSupplier = (formData) => {
    const cleanName = (formData.name || '').trim();
    if (!cleanName) {
      showToast('Vui lòng nhập tên nhà cung cấp / đối tác!', 'error');
      return;
    }
    const isDuplicate = suppliers.some(
      s => s.id !== formData.id && (s.name || '').trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (isDuplicate) {
      showToast('Nhà cung cấp này đã tồn tại trong danh sách NCC!', 'error');
      return;
    }

    const payload = {
      name: cleanName,
      taxCode: (formData.taxCode || '').trim(),
      phone: (formData.phone || '').trim(),
      bankAccount: (formData.bankAccount || '').trim(),
      bankName: (formData.bankName || '').trim(),
      address: (formData.address || '').trim(),
      note: (formData.note || '').trim()
    };

    if (formData.id) {
      const oldSupplier = suppliers.find(s => s.id === formData.id);
      const oldName = (oldSupplier?.name || '').trim();
      setSuppliers(prev => prev.map(s => (s.id === formData.id ? { ...s, ...payload } : s)));
      if (oldName && oldName.toLowerCase() !== cleanName.toLowerCase()) {
        setContracts(prev =>
          prev.map(c =>
            (c.partner || '').trim().toLowerCase() === oldName.toLowerCase()
              ? { ...c, partner: cleanName }
              : c
          )
        );
      }
      showToast('Cập nhật thông tin NCC thành công!');
    } else {
      setSuppliers(prev => [{ id: 'ncc-' + Date.now(), ...payload }, ...prev]);
      showToast('Đã thêm NCC mới vào danh sách!');
    }
    setSupplierModal({ open: false, data: null });
  };

  const handleDeleteSupplier = (supplier) => {
    setConfirmDialog({
      title: 'Xác nhận xóa Nhà cung cấp',
      message: `Bạn có chắc chắn muốn xóa "${supplier.name}" khỏi danh sách NCC? (Các hợp đồng cũ đã ký với đối tác này vẫn được giữ nguyên).`,
      onConfirm: () => {
        setSuppliers(prev => prev.filter(s => s.id !== supplier.id));
        setConfirmDialog(null);
        showToast('Đã xóa NCC khỏi danh sách!', 'info');
      }
    });
  };

  const handleImportPartnersFromContracts = () => {
    const existingKeys = new Set(suppliers.map(s => (s.name || '').trim().toLowerCase()));
    const newItems = [];
    for (const c of contracts) {
      const p = (c?.partner || '').trim();
      if (!p) continue;
      const key = p.toLowerCase();
      if (!existingKeys.has(key)) {
        existingKeys.add(key);
        newItems.push({
          id: 'ncc-' + Date.now() + '-' + newItems.length,
          name: p,
          taxCode: '',
          phone: '',
          bankAccount: '',
          bankName: '',
          address: '',
          note: 'Đồng bộ từ hợp đồng có sẵn'
        });
      }
    }
    if (newItems.length === 0) {
      showToast('Tất cả đối tác từ hợp đồng đều đã có trong danh sách NCC!', 'info');
      return;
    }
    setSuppliers(prev => [...newItems, ...prev]);
    showToast(`Đã đồng bộ thêm ${newItems.length} NCC từ danh sách hợp đồng!`);
  };

  const handleDeleteContract = (id) => {
    setConfirmDialog({
      title: 'Xác nhận xóa hợp đồng',
      message: 'Toàn bộ dữ liệu đợt nhập và hồ sơ quyết toán của hợp đồng này sẽ bị xóa vĩnh viễn. Bạn có chắc chắn?',
      onConfirm: () => {
        setContracts(prev => prev.filter(c => c.id !== id));
        if (activeContractId === id) setView('list');
        setConfirmDialog(null);
        showToast('Đã xóa hợp đồng!', 'info');
      }
    });
  };

  // --- CRUD HANDLERS: APPENDICES (PHỤ LỤC HỢP ĐỒNG) ---
  const handleSaveAppendix = (appendixData) => {
    const cleanNum = (appendixData.number || '').trim();
    if (!cleanNum) {
      showToast('Vui lòng nhập số phụ lục hợp đồng!', 'error');
      return;
    }
    setContracts(prev => prev.map(c => {
      if (c.id !== activeContractId) return c;
      const existingList = Array.isArray(c.appendices) ? c.appendices : [];
      const isDup = existingList.some(
        ap => ap.id !== appendixData.id && (ap.number || '').trim().toLowerCase() === cleanNum.toLowerCase()
      );
      if (isDup) {
        showToast('Số phụ lục này đã tồn tại trong hợp đồng!', 'error');
        return c;
      }
      const payload = {
        ...appendixData,
        number: cleanNum,
        valueAdjust: Number(appendixData.valueAdjust) || 0
      };
      const updated = appendixData.id
        ? existingList.map(ap => ap.id === appendixData.id ? payload : ap)
        : [...existingList, { ...payload, id: 'pl-' + Date.now() }];
      return { ...c, appendices: updated };
    }));
    setAppendixModal({ open: false, data: null });
    showToast(appendixData.id ? 'Đã cập nhật phụ lục hợp đồng!' : 'Đã thêm phụ lục hợp đồng!');
  };

  const handleDeleteAppendix = (appendixId) => {
    setConfirmDialog({
      title: 'Xóa phụ lục hợp đồng',
      message: 'Bạn có chắc chắn muốn xóa phụ lục này? Giá trị và thời hạn hiệu lực của hợp đồng sẽ được tính toán lại.',
      onConfirm: () => {
        setContracts(prev => prev.map(c => {
          if (c.id !== activeContractId) return c;
          return { ...c, appendices: (c.appendices || []).filter(ap => ap.id !== appendixId) };
        }));
        setConfirmDialog(null);
        showToast('Đã xóa phụ lục hợp đồng!', 'info');
      }
    });
  };

  // --- CRUD HANDLERS: IMPORTS (CHỐNG TRÙNG SỐ HÓA ĐƠN & CẢNH BÁO VƯỢT GIÁ TRỊ HĐ) ---
  const handleSaveImport = (importData) => {
    const cleanInvoice = (importData.invoiceNum || '').trim();
    if (!cleanInvoice) {
      showToast('Vui lòng nhập số hóa đơn!', 'error');
      return;
    }
    const targetContract = contracts.find(c => c.id === activeContractId);
    if (!targetContract) return;

    // 1. Kiểm tra trùng số hóa đơn trong cùng hợp đồng hoặc cùng nhà cung cấp
    const dupInSameContract = (targetContract.imports || []).find(
      imp => imp.id !== importData.id && (imp.invoiceNum || '').trim().toLowerCase() === cleanInvoice.toLowerCase()
    );
    if (dupInSameContract) {
      showToast(`Số hóa đơn "${cleanInvoice}" đã tồn tại ở đợt nhập ngày ${formatDate(dupInSameContract.date)} của hợp đồng này!`, 'error');
      return;
    }

    const samePartnerContracts = contracts.filter(
      c => c.id !== targetContract.id && (c.partner || '').trim().toLowerCase() === (targetContract.partner || '').trim().toLowerCase()
    );
    for (const otherC of samePartnerContracts) {
      const dupOther = (otherC.imports || []).find(
        imp => (imp.invoiceNum || '').trim().toLowerCase() === cleanInvoice.toLowerCase()
      );
      if (dupOther) {
        showToast(`Cảnh báo: Số hóa đơn "${cleanInvoice}" của đối tác này đã được nhập ở HĐ ${formatContractCode(otherC.code)}!`, 'error');
        return;
      }
    }

    // 2. Kiểm tra tổng giá trị nhập sau khi lưu có vượt quá Giá trị hợp đồng hiệu lực không
    const { effectiveValue } = getContractEffectiveMeta(targetContract);
    const otherImportsTotal = (targetContract.imports || [])
      .filter(imp => imp.id !== importData.id)
      .reduce((s, imp) => s + (Number(imp.value) || 0), 0);
    const nextTotalImport = otherImportsTotal + (Number(importData.value) || 0);

    const commitImport = () => {
      const vb = getVatBreakdown(importData);
      const impPayload = {
        ...importData,
        invoiceNum: cleanInvoice,
        vatRate: vb.rate,
        vatAmount: String(vb.totalVat),
        vat8Amount: vb.rate === 'MIXED' ? String(vb.vat8) : '',
        vat10Amount: vb.rate === 'MIXED' ? String(vb.vat10) : ''
      };
      setContracts(prev => prev.map(c => {
        if (c.id !== activeContractId) return c;
        const existingImports = c.imports || [];
        const updatedImports = impPayload.id
          ? existingImports.map(imp => imp.id === impPayload.id ? impPayload : imp)
          : [...existingImports, { ...impPayload, id: 'imp-' + Date.now() }];
        return { ...c, imports: updatedImports };
      }));
      setImportModal({ open: false, data: null });
      showToast(importData.id ? 'Đã cập nhật đợt nhập!' : 'Đã thêm đợt nhập vật tư!');
    };

    if (effectiveValue > 0 && nextTotalImport > effectiveValue) {
      const exceedAmount = nextTotalImport - effectiveValue;
      setConfirmDialog({
        title: '⚠️ Cảnh báo vượt giá trị Hợp đồng',
        message: `Tổng giá trị đã nhập (${formatCurrency(nextTotalImport)}) vượt quá giá trị hiệu lực của hợp đồng (${formatCurrency(effectiveValue)}) là ${formatCurrency(exceedAmount)}. Bạn có chắc chắn muốn lưu đợt nhập này không? (Nên lập Phụ lục điều chỉnh giá trị HĐ nếu phát sinh tăng).`,
        onConfirm: () => {
          setConfirmDialog(null);
          commitImport();
        }
      });
      return;
    }

    commitImport();
  };

  const handleDeleteImport = (importId) => {
    setConfirmDialog({
      title: 'Xóa đợt nhập vật tư',
      message: 'Bạn có chắc chắn muốn xóa đợt nhập này? Giá trị đã nhập và trạng thái hợp đồng sẽ được tính toán lại.',
      onConfirm: () => {
        setContracts(prev => prev.map(c => {
          if (c.id !== activeContractId) return c;
          return { ...c, imports: (c.imports || []).filter(imp => imp.id !== importId) };
        }));
        setConfirmDialog(null);
        showToast('Đã xóa đợt nhập!', 'info');
      }
    });
  };

  // --- CRUD HANDLERS: SETTLEMENT ---
  const handleSaveSettlement = (settlementData) => {
    setContracts(prev => prev.map(c => {
      if (c.id !== activeContractId) return c;
      return { ...c, settlement: { ...settlementData, id: settlementData.id || 'set-' + Date.now() } };
    }));
    setSettlementModal({ open: false, data: null });
    showToast('Đã lưu thông tin giao hồ sơ quyết toán!');
  };

  const handleDeleteSettlement = () => {
    setConfirmDialog({
      title: 'Hủy hồ sơ quyết toán',
      message: 'Xóa thông tin giao hồ sơ sẽ chuyển trạng thái hợp đồng về trạng thái cảnh báo tương ứng. Tiếp tục?',
      onConfirm: () => {
        setContracts(prev => prev.map(c => c.id === activeContractId ? { ...c, settlement: null } : c));
        setConfirmDialog(null);
        showToast('Đã xóa hồ sơ quyết toán!', 'info');
      }
    });
  };

  const handleOpenPrintContract = (contract, defaultDocType = null, targetImportId = null) => {
    const st = calculateStatus(contract);
    const isSettlementReady = st.key === 'NEED_SETTLEMENT' || st.key === 'SETTLED';
    const importsList = contract.imports || [];
    const hasAppendices = Array.isArray(contract.appendices) && contract.appendices.length > 0;
    const chosenImp = targetImportId
      ? importsList.find(i => i.id === targetImportId)
      : importsList[importsList.length - 1];
    const defaultAmount = chosenImp ? String(getVatBreakdown(chosenImp).grandTotal) : '0';
    const defaultCustomInvoiceText = importsList.length > 0
      ? importsList.map(i => `${i.invoiceNum || '---'} ngày ${formatDate(i.date)}`).join(', ')
      : '';
    const matchedSupplier = suppliers.find(
      s => (s.name || '').trim().toLowerCase() === (contract.partner || '').trim().toLowerCase()
    );

    setSettlementPrintModal({
      open: true,
      contract,
      docType: defaultDocType || (isSettlementReady ? 'SETTLEMENT_CERT' : 'CONTRACT_SUMMARY'),
      includeAppendix: hasAppendices,
      signerManager: 'Nguyễn Ánh Dương',
      signerCreator: currentUser?.fullName || '',
      progressComment: 'Nhà cung cấp giao hàng đảm bảo đúng tiến độ theo yêu cầu của Công ty.',
      selectedImportId: chosenImp?.id || 'CUSTOM',
      customInvoiceText: defaultCustomInvoiceText,
      paymentAmount: defaultAmount,
      paymentBankAccount: matchedSupplier?.bankAccount || '',
      paymentBankName: matchedSupplier?.bankName || '',
      paymentChiefAccountant: 'Lương Xuân Quang',
      paymentDirector: 'Phạm Quốc Việt',
      paymentDateText: `Ngày..... tháng ..... năm ${new Date().getFullYear()}`
    });
  };

  // --- EXPORT CSV (EXCEL) ---
  const handleExportExcel = () => {
    if (filteredContracts.length === 0) {
      showToast('Không có dữ liệu hợp đồng để xuất!', 'error');
      return;
    }
    const headers = ['STT', 'Số hợp đồng', 'Tên hợp đồng', 'Đối tác', 'Ngày ký', 'Ngày hết hạn hiệu lực', 'Giá trị HĐ hiệu lực', 'Đã nhập', 'Còn lại', 'Trạng thái'];
    const rows = filteredContracts.map((c, i) => {
      const effMeta = getContractEffectiveMeta(c);
      const totalImp = (c.imports || []).reduce((s, item) => s + Number(item.value || 0), 0);
      const rem = Math.max(0, effMeta.effectiveValue - totalImp);
      const st = calculateStatus(c).label;
      return [
        i + 1,
        `"${formatContractCode(c.code)}"`,
        `"${c.name.replace(/"/g, '""')}"`,
        `"${c.partner.replace(/"/g, '""')}"`,
        formatDate(c.signedAt),
        formatDate(effMeta.effectiveExpiresAt),
        effMeta.effectiveValue,
        totalImp,
        rem,
        `"${st}"`
      ].join(',');
    });
    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Danh_sach_hop_dong_${getToday()}.csv`;
    link.click();
    showToast('Đã xuất file Excel thành công!');
  };

  // --- USER MANAGEMENT ---
  const handleSaveUser = (userData) => {
    const trimmedUsername = (userData.username || '').trim();
    if (!trimmedUsername) {
      showToast('Vui lòng nhập tên đăng nhập!', 'error');
      return;
    }
    const isDuplicate = users.some(u => u.id !== userData.id && u.username.toLowerCase() === trimmedUsername.toLowerCase());
    if (isDuplicate) {
      showToast('Tên đăng nhập này đã tồn tại!', 'error');
      return;
    }
    if (!userData.password || !userData.password.trim()) {
      showToast('Vui lòng nhập mật khẩu cho tài khoản!', 'error');
      return;
    }

    if (userData.id) {
      setUsers(prev => prev.map(u => u.id === userData.id ? { ...u, ...userData, username: trimmedUsername } : u));
      if (currentUser?.id === userData.id) {
        setCurrentUser(prev => ({ ...prev, ...userData, username: trimmedUsername }));
      }
      showToast('Cập nhật tài khoản thành công!');
    } else {
      setUsers(prev => [...prev, { ...userData, username: trimmedUsername, id: 'user-' + Date.now() }]);
      showToast('Tạo tài khoản mới thành công!');
    }
    setUserModal({ open: false, data: null });
    setModalShowPassword(false);
  };

  const handleChangePassword = (e) => {
    e.preventDefault();
    const { targetUser, oldPassword, newPassword, confirmPassword } = passwordModal;
    if (!targetUser) return;

    const isSelfChange = targetUser.id === currentUser?.id;
    const isAdminResettingOther = currentUser?.role === 'ADMIN' && !isSelfChange;

    if (!isAdminResettingOther && oldPassword !== targetUser.password) {
      showToast('Mật khẩu hiện tại không chính xác!', 'error');
      return;
    }
    if (!newPassword || newPassword.trim().length < 3) {
      showToast('Mật khẩu mới phải có ít nhất 3 ký tự!', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('Xác nhận mật khẩu mới không khớp!', 'error');
      return;
    }

    setUsers(prev => prev.map(u => u.id === targetUser.id ? { ...u, password: newPassword.trim() } : u));
    if (isSelfChange) {
      setCurrentUser(prev => ({ ...prev, password: newPassword.trim() }));
    }
    setPasswordModal({ open: false, targetUser: null, oldPassword: '', newPassword: '', confirmPassword: '' });
    showToast(`Đã đổi mật khẩu cho tài khoản "${targetUser.username}" thành công!`);
  };

  const handleSort = (key) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  // --- BACKEND VALIDATION & CRUD HANDLERS: ORDERS ---
  const handleSaveOrder = (formData) => {
    const backendErrors = validateOrderData(formData, orders);
    if (Object.keys(backendErrors).length > 0) {
      setOrderModal(prev => ({ ...prev, errors: backendErrors }));
      showToast('Dữ liệu đơn hàng không hợp lệ, vui lòng kiểm tra lại các cảnh báo!', 'error');
      return;
    }

    const cleanedRounds = getNormalizedOrderRounds(formData).map((r, idx) => ({
      ...r,
      roundName: (r.roundName || '').trim() || `Đợt ${idx + 1} (Lần ${idx + 1})`,
      contracts: (r.contracts || [])
        .filter(c => (c.contractNumber || '').trim() || (c.contractDate || '').trim() || (c.partner || '').trim())
        .map(c => ({
          ...c,
          contractNumber: c.contractNumber ? formatContractCode(c.contractNumber) : ''
        }))
    }));

    const firstRound = cleanedRounds[0] || {};
    const allRoundContracts = cleanedRounds.flatMap(r => r.contracts || []);
    const firstContract = allRoundContracts[0] || {};

    const normalizedOrderData = {
      ...formData,
      rounds: cleanedRounds,
      // Đồng bộ ngược lại các trường phẳng để tương thích tìm kiếm/hiển thị cũ
      invitationNumber: cleanedRounds.map(r => r.invitationNumber).filter(Boolean).join(', '),
      invitationDate: firstRound.invitationDate || '',
      openingDate: firstRound.openingDate || '',
      supplierDecisionNumber: cleanedRounds.map(r => r.supplierDecisionNumber).filter(Boolean).join(', '),
      supplierDecisionDate: firstRound.supplierDecisionDate || '',
      contractDate: firstContract.contractDate || '',
      contractNumber: allRoundContracts.map(c => c.contractNumber).filter(Boolean).join(', ')
    };

    const nowStr = new Date().toLocaleString('vi-VN');
    const fieldLabels = {
      cvNumber: 'Số CV', cvDate: 'Ngày CV', deliveryDate: 'Ngày hết hạn giao hàng',
      orderNumber: 'Số đơn hàng', orderDate: 'Ngày đơn hàng', tmtkDate: 'Ngày TMTK',
      tmtkExpiryDate: 'Ngày hết hạn TMTK', estimateDate: 'Ngày Dự toán',
      decisionNumber: 'Số Quyết định', decisionDate: 'Ngày Quyết định',
      invitationNumber: 'Danh sách Số Thư mời', supplierDecisionNumber: 'Danh sách Số QĐ LC NCC',
      contractNumber: 'Danh sách Số Hợp đồng'
    };

    if (normalizedOrderData.id) {
      setOrders(prev => prev.map(existing => {
        if (existing.id !== normalizedOrderData.id) return existing;
        const changes = [];
        Object.keys(fieldLabels).forEach(key => {
          if ((existing[key] || '') !== (normalizedOrderData[key] || '')) {
            changes.push(`${fieldLabels[key]}: "${existing[key] || 'Trống'}" → "${normalizedOrderData[key] || 'Trống'}"`);
          }
        });
        const oldRoundsCount = getNormalizedOrderRounds(existing).length;
        if (oldRoundsCount !== cleanedRounds.length) {
          changes.push(`Số đợt chào giá: ${oldRoundsCount} đợt → ${cleanedRounds.length} đợt`);
        }
        const newHistoryEntry = {
          id: 'hist-' + Date.now(),
          timestamp: nowStr,
          userId: currentUser.id,
          userName: currentUser.fullName,
          action: 'Cập nhật thông tin',
          details: changes.length > 0 ? changes.join('; ') : 'Lưu thông tin (không có thay đổi trường dữ liệu)'
        };
        return {
          ...existing,
          ...normalizedOrderData,
          updatedAt: nowStr,
          history: [newHistoryEntry, ...(existing.history || [])]
        };
      }));
      showToast('Cập nhật tiến độ đơn hàng thành công!');
    } else {
      const newOrder = {
        ...normalizedOrderData,
        id: 'dh-' + Date.now(),
        createdBy: currentUser.id,
        createdByName: currentUser.fullName,
        createdAt: nowStr,
        updatedAt: nowStr,
        history: [{
          id: 'hist-' + Date.now(),
          timestamp: nowStr,
          userId: currentUser.id,
          userName: currentUser.fullName,
          action: 'Tạo mới đơn hàng',
          details: `Khởi tạo đơn hàng số ${normalizedOrderData.orderNumber || '(Chưa nhập số)'} (${cleanedRounds.length} đợt chào giá)`
        }]
      };
      setOrders(prev => [newOrder, ...prev]);
      showToast('Thêm đơn hàng mới thành công!');
    }
    setOrderModal({ open: false, data: null, errors: {} });
  };

  const handleDeleteOrder = (id) => {
    setConfirmDialog({
      title: 'Xác nhận xóa đơn hàng',
      message: 'Toàn bộ thông tin tiến độ và lịch sử cập nhật của đơn hàng này sẽ bị xóa. Bạn có chắc chắn?',
      onConfirm: () => {
        setOrders(prev => prev.filter(o => o.id !== id));
        if (activeOrderId === id) setView('orders');
        setConfirmDialog(null);
        showToast('Đã xóa đơn hàng!', 'info');
      }
    });
  };

  // Liên thông: Tạo Hợp đồng trực tiếp từ Đơn hàng (hỗ trợ chọn từng hợp đồng con của từng đợt)
  const handleCreateContractFromOrder = (order, specificContractItem = null, roundInfo = null) => {
    const targetCode = specificContractItem?.contractNumber
      ? formatContractCode(specificContractItem.contractNumber)
      : (order.contractNumber ? formatContractCode(order.contractNumber.split(',')[0]) : '');

    const existingLinked = contracts.find(
      c =>
        (targetCode && formatContractCode(c.code) === targetCode) ||
        (!specificContractItem && c.orderId === order.id)
    );
    if (existingLinked) {
      setActiveContractId(existingLinked.id);
      setView('detail');
      showToast(`Hợp đồng ${formatContractCode(existingLinked.code)} đã tồn tại trên hệ thống!`, 'info');
      return;
    }

    const roundLabel = roundInfo?.roundName ? ` - ${roundInfo.roundName}` : '';
    const itemDesc = roundInfo?.itemsNote ? ` (${roundInfo.itemsNote})` : '';

    setPartnerDropdownOpen(false);
    setContractModal({
      open: true,
      data: {
        code: targetCode,
        name: `Mua sắm vật tư theo đơn hàng ${order.orderNumber || ''}${roundLabel}`.trim(),
        partner: specificContractItem?.partner || '',
        signedAt: specificContractItem?.contractDate || order.contractDate || getToday(),
        expiresAt: order.deliveryDate || specificContractItem?.contractDate || order.contractDate || getToday(),
        totalValue: '',
        vatRate: '8',
        vatAmount: '',
        vat8Amount: '',
        vat10Amount: '',
        assignedTo: currentUser?.id || '',
        manager: currentUser?.fullName || '',
        note: `Tạo liên thông từ Đơn hàng số ${order.orderNumber || '---'}${roundLabel}${itemDesc}${order.cvNumber ? ` • CV: ${order.cvNumber}` : ''}`,
        fileName: '',
        driveUrl: '',
        orderId: order.id,
        orderNumber: order.orderNumber || ''
      }
    });
  };

  const openOrderFormModal = (orderData = null) => {
    const existingRounds = orderData ? getNormalizedOrderRounds(orderData) : [];
    const initialData = orderData
      ? {
          ...orderData,
          rounds: existingRounds.length > 0
            ? existingRounds
            : [{
                id: 'round-1',
                roundName: 'Đợt 1 (Lần 1)',
                itemsNote: '',
                invitationNumber: '',
                invitationDate: '',
                openingDate: '',
                supplierDecisionNumber: '',
                supplierDecisionDate: '',
                contracts: []
              }]
        }
      : {
          cvNumber: '',
          cvDate: '',
          deliveryDate: '',
          orderNumber: '',
          orderDate: getToday(),
          tmtkDate: '',
          tmtkExpiryDate: '',
          estimateDate: '',
          decisionNumber: '',
          decisionDate: '',
          rounds: [
            {
              id: 'round-1',
              roundName: 'Đợt 1 (Lần 1)',
              itemsNote: '',
              invitationNumber: '',
              invitationDate: '',
              openingDate: '',
              supplierDecisionNumber: '',
              supplierDecisionDate: '',
              contracts: []
            }
          ]
        };
    setOrderModal({
      open: true,
      data: { ...initialData },
      errors: validateOrderData(initialData, orders)
    });
  };

  const updateOrderField = (field, value) => {
    setOrderModal(prev => {
      const nextData = { ...prev.data, [field]: value };
      const nextErrors = validateOrderData(nextData, orders);
      return { ...prev, data: nextData, errors: nextErrors };
    });
  };

  const updateOrderRoundField = (roundIndex, field, value) => {
    setOrderModal(prev => {
      const rounds = [...(prev.data.rounds || [])];
      rounds[roundIndex] = { ...rounds[roundIndex], [field]: value };
      const nextData = { ...prev.data, rounds };
      const nextErrors = validateOrderData(nextData, orders);
      return { ...prev, data: nextData, errors: nextErrors };
    });
  };

  const addOrderRound = () => {
    setOrderModal(prev => {
      const rounds = [...(prev.data.rounds || [])];
      const nextNum = rounds.length + 1;
      rounds.push({
        id: 'round-' + Date.now(),
        roundName: `Đợt ${nextNum} (Chào lại lần ${nextNum})`,
        itemsNote: '',
        invitationNumber: '',
        invitationDate: '',
        openingDate: '',
        supplierDecisionNumber: '',
        supplierDecisionDate: '',
        contracts: []
      });
      const nextData = { ...prev.data, rounds };
      return { ...prev, data: nextData, errors: validateOrderData(nextData, orders) };
    });
  };

  const removeOrderRound = (roundIndex) => {
    setOrderModal(prev => {
      const rounds = (prev.data.rounds || []).filter((_, i) => i !== roundIndex);
      const nextData = { ...prev.data, rounds };
      return { ...prev, data: nextData, errors: validateOrderData(nextData, orders) };
    });
  };

  const addContractToOrderRound = (roundIndex) => {
    setOrderModal(prev => {
      const rounds = [...(prev.data.rounds || [])];
      const curContracts = [...(rounds[roundIndex].contracts || [])];
      curContracts.push({
        id: 'rc-' + Date.now() + '-' + curContracts.length,
        partner: '',
        contractNumber: '',
        contractDate: getToday()
      });
      rounds[roundIndex] = { ...rounds[roundIndex], contracts: curContracts };
      const nextData = { ...prev.data, rounds };
      return { ...prev, data: nextData, errors: validateOrderData(nextData, orders) };
    });
  };

  const updateContractInOrderRound = (roundIndex, contractIndex, field, value) => {
    setOrderModal(prev => {
      const rounds = [...(prev.data.rounds || [])];
      const curContracts = [...(rounds[roundIndex].contracts || [])];
      curContracts[contractIndex] = { ...curContracts[contractIndex], [field]: value };
      rounds[roundIndex] = { ...rounds[roundIndex], contracts: curContracts };
      const nextData = { ...prev.data, rounds };
      return { ...prev, data: nextData, errors: validateOrderData(nextData, orders) };
    });
  };

  const removeContractFromOrderRound = (roundIndex, contractIndex) => {
    setOrderModal(prev => {
      const rounds = [...(prev.data.rounds || [])];
      const curContracts = (rounds[roundIndex].contracts || []).filter((_, i) => i !== contractIndex);
      rounds[roundIndex] = { ...rounds[roundIndex], contracts: curContracts };
      const nextData = { ...prev.data, rounds };
      return { ...prev, data: nextData, errors: validateOrderData(nextData, orders) };
    });
  };

  const dailyFunnyWish = useMemo(() => getDailyFunnyWish(users), [users]);
  const vietnameseDateText = useMemo(() => getVietnameseFullDate(), []);

  // --- LOGIN SCREEN ---
  if (!currentUser) {
    return (
      <div
        className="min-h-screen w-full text-slate-800 flex flex-col items-center justify-end sm:justify-center p-4 relative overflow-hidden bg-slate-900 bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: `url('/caoson-bg.jpg'), url('https://caosoncoal.com.vn/wp-content/uploads/2021/05/banner-than-cao-son.jpg')`
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-b from-slate-900/15 via-slate-900/35 to-slate-950/65 pointer-events-none" />

        <div className="w-full max-w-md sm:mt-24 bg-white/90 backdrop-blur-md border border-white/80 rounded-3xl shadow-2xl p-6 sm:p-8 space-y-5 relative z-10">
          <div className="text-center space-y-2">
            <div className="w-16 h-16 mx-auto flex items-center justify-center drop-shadow-md">
              <CaoSonLogo className="w-16 h-16" />
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              {'SMART VẬT TƯ'}
            </h1>
            <p className="text-xs text-slate-600 font-semibold">
              {vietnameseDateText} • {nowClock}
            </p>
            <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50/90 border border-amber-300 text-[11px] text-amber-900 font-medium">
              <Sparkles size={13} className="text-amber-600 shrink-0" />
              <span>Chúc bạn một ngày làm việc vui vẻ, hiệu quả!</span>
            </div>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block text-slate-700 font-bold mb-1.5">Tên đăng nhập</label>
              <div className="relative">
                <UserCheck size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  required
                  type="text"
                  autoFocus
                  placeholder="Nhập tên tài khoản (VD: admin)"
                  value={loginForm.username}
                  onChange={(e) => { setLoginForm({ ...loginForm, username: e.target.value }); setLoginError(''); }}
                  className="w-full bg-white/95 border border-slate-300 rounded-xl pl-10 pr-3.5 py-2.5 text-slate-900 font-mono focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-700 font-bold mb-1.5">Mật khẩu</label>
              <div className="relative">
                <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  required
                  type={loginShowPass ? 'text' : 'password'}
                  placeholder="Nhập mật khẩu"
                  value={loginForm.password}
                  onChange={(e) => { setLoginForm({ ...loginForm, password: e.target.value }); setLoginError(''); }}
                  className="w-full bg-white/95 border border-slate-300 rounded-xl pl-10 pr-10 py-2.5 text-slate-900 font-mono focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setLoginShowPass(!loginShowPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                >
                  {loginShowPass ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {loginError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-300 text-red-700 text-[11px] text-center font-medium">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-blue-700 hover:bg-blue-600 text-white font-bold text-xs shadow-lg transition-all active:scale-[0.99]"
            >
              Đăng nhập hệ thống
            </button>
          </form>

          <div className="pt-3 border-t border-slate-200/80 text-center text-[11px] text-slate-600 font-medium">
            Công ty Cổ phần Than Cao Sơn - TKV • SMART VẬT TƯ
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-slate-200/80 text-slate-800 font-sans overflow-hidden select-none sm:select-auto">
      {/* STYLE IN ẤN KHỔ A4 CHO GIẤY XÁC NHẬN QUYẾT TOÁN */}
      <style>{`
        @page {
          size: ${settlementPrintModal.docType === 'PAYMENT_REQUEST' ? 'A5 landscape' : 'A4 portrait'};
          margin: ${settlementPrintModal.docType === 'PAYMENT_REQUEST' ? '8mm 10mm 8mm 12mm' : '18mm 12mm 18mm 15mm'};
        }
        @media print {
          body * {
            visibility: hidden !important;
          }
          #printable-settlement-area, #printable-settlement-area * {
            visibility: visible !important;
          }
          #printable-settlement-area {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: none !important;
            min-height: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            box-shadow: none !important;
            background: #ffffff !important;
          }
        }
      `}</style>

      {/* SIDEBAR */}
      <aside className="w-16 md:w-56 bg-slate-800 text-slate-200 border-r border-slate-700 flex flex-col justify-between shrink-0 transition-all shadow-md print:hidden">
        <div>
          <div className="h-14 flex items-center justify-center md:justify-start md:px-4 border-b border-slate-700/80 gap-2.5 bg-slate-900/40">
            <div className="w-9 h-9 flex items-center justify-center shrink-0 drop-shadow">
              <CaoSonLogo className="w-9 h-9" />
            </div>
            <div className="hidden md:block overflow-hidden">
              <span className="font-extrabold text-sm tracking-tight block truncate text-amber-300">
                SMART VẬT TƯ
              </span>
              <span className="text-[10px] text-slate-400 block truncate">Quản lý &amp; Điều hành</span>
            </div>
          </div>

          <nav className="p-2 space-y-1">
            <button
              onClick={() => setView('dashboard')}
              className={`w-full flex items-center justify-center md:justify-start gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                view === 'dashboard' ? 'bg-slate-700 text-white border border-slate-600 shadow-xs' : 'text-slate-300 hover:bg-slate-700/60 hover:text-white'
              }`}
            >
              <Home size={16} className="shrink-0 text-amber-400" />
              <span className="hidden md:inline truncate">Tổng quan</span>
            </button>

            <button
              onClick={() => setView('orders')}
              className={`w-full flex items-center justify-center md:justify-start gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                view === 'orders' || view === 'order_detail' ? 'bg-slate-700 text-white border border-slate-600 shadow-xs' : 'text-slate-300 hover:bg-slate-700/60 hover:text-white'
              }`}
            >
              <ShoppingBag size={16} className="shrink-0 text-sky-400" />
              <span className="hidden md:inline truncate">Đơn hàng ({visibleOrders.length})</span>
            </button>

            <button
              onClick={() => { setContractSubTab('CONTRACTS'); setView('list'); }}
              className={`w-full flex items-center justify-center md:justify-start gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                view === 'list' || view === 'detail' ? 'bg-slate-700 text-white border border-slate-600 shadow-xs' : 'text-slate-300 hover:bg-slate-700/60 hover:text-white'
              }`}
            >
              <FileText size={16} className="shrink-0 text-emerald-400" />
              <span className="hidden md:inline truncate">Hợp đồng ({visibleContracts.length})</span>
            </button>

            <button
              onClick={() => { setActiveTaskId(null); setView('tasks'); }}
              className={`w-full flex items-center justify-center md:justify-start gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                view === 'tasks' ? 'bg-slate-700 text-white border border-slate-600 shadow-xs' : 'text-slate-300 hover:bg-slate-700/60 hover:text-white'
              }`}
            >
              <ClipboardList size={16} className="shrink-0 text-amber-300" />
              <span className="hidden md:inline truncate">Giao việc ({tasks.length})</span>
            </button>

            {currentUser?.role === 'ADMIN' && (
              <button
                onClick={() => setView('users')}
                className={`w-full flex items-center justify-center md:justify-start gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                  view === 'users' ? 'bg-slate-700 text-white border border-slate-600 shadow-xs' : 'text-slate-300 hover:bg-slate-700/60 hover:text-white'
                }`}
              >
                <Users size={16} className="shrink-0 text-indigo-300" />
                <span className="hidden md:inline truncate">Tài khoản</span>
              </button>
            )}
          </nav>
        </div>

        {/* User Profile & Logout */}
        <div className="p-2 border-t border-slate-700 space-y-1.5 bg-slate-900/30">
          <div className="p-2 rounded-xl bg-slate-700/60 border border-slate-600/80 flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-full bg-amber-500 text-slate-900 flex items-center justify-center text-xs font-extrabold shrink-0">
              {currentUser?.username?.charAt(0).toUpperCase()}
            </div>
            <div className="hidden md:block overflow-hidden flex-1">
              <div className="text-xs font-bold text-slate-100 truncate">{currentUser?.fullName}</div>
              <div className="text-[10px] text-slate-300 truncate font-mono">
                @{currentUser?.username} • {currentUser?.role === 'ADMIN' ? 'Quản trị' : 'Nhân viên'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
            <button
              onClick={() => {
                const latestMe = users.find(u => u.id === currentUser?.id) || currentUser;
                setPasswordModal({
                  open: true,
                  targetUser: latestMe,
                  oldPassword: '',
                  newPassword: '',
                  confirmPassword: ''
                });
              }}
              className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 border border-slate-600 text-[11px] font-medium text-slate-200 transition-colors"
              title="Đổi mật khẩu cá nhân"
            >
              <KeyRound size={13} className="shrink-0 text-amber-400" />
              <span className="hidden md:inline truncate">Đổi MK</span>
            </button>

            <button
              onClick={handleLogout}
              className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl bg-red-900/40 hover:bg-red-800/60 border border-red-700/60 text-[11px] font-medium text-red-200 transition-colors"
              title="Đăng xuất tài khoản"
            >
              <LogOut size={13} className="shrink-0" />
              <span className="hidden md:inline truncate">Đăng xuất</span>
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* TOPBAR */}
        <header className="h-14 bg-slate-50 border-b border-slate-300 px-4 flex items-center justify-between shrink-0 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            {view !== 'dashboard' && (
              <>
                <h1 className="text-sm font-bold text-slate-800 truncate">
                  {view === 'list' && 'Danh sách Hợp đồng Mua sắm'}
                  {view === 'detail' && 'Chi tiết Hợp đồng'}
                  {view === 'orders' && 'Theo dõi Tiến độ Đơn hàng'}
                  {view === 'order_detail' && 'Chi tiết Tiến độ Đơn hàng'}
                  {view === 'tasks' && 'Quản lý Giao việc & Tiến độ'}
                  {view === 'users' && 'Phân quyền & Tài khoản'}
                </h1>
                <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-200/80 border border-slate-300 text-[11px] text-slate-700 font-medium shrink-0">
                  <Calendar size={12} className="text-slate-600" />
                  <span>{vietnameseDateText} • {nowClock}</span>
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Cụm nút Sao lưu Thủ công & Tự động (Chỉ hiển thị với tài khoản ADMIN) */}
            {currentUser?.role === 'ADMIN' && (
              <div className="flex items-center gap-1.5">
                <input
                  ref={backupFileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleRestoreBackupFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={handleManualBackup}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 transition-colors"
                  title="Tải file sao lưu toàn bộ dữ liệu (.json) về máy tính"
                >
                  <Download size={13} />
                  <span className="hidden md:inline">Sao lưu</span>
                </button>
                <button
                  type="button"
                  onClick={openAutoBackupManager}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 transition-colors"
                  title="Trung tâm tự động sao lưu 14 ngày & Khôi phục dữ liệu"
                >
                  <History size={13} />
                  <span className="hidden lg:inline">Sao lưu tự động</span>
                </button>
              </div>
            )}

            {/* Trạng thái đồng bộ đám mây Supabase */}
            <button
              type="button"
              onClick={() => {
                if (cloudSyncStatus === 'connected') {
                  showToast('Đã kết nối và đồng bộ dữ liệu trực tiếp với Supabase Cloud!');
                } else {
                  showToast(cloudErrorDetail || 'Chưa tạo bảng app_store trên Supabase', 'error');
                }
              }}
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer transition-colors ${
                cloudSyncStatus === 'connected'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                  : cloudSyncStatus === 'syncing'
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
              }`}
              title={
                cloudSyncStatus === 'connected'
                  ? 'Dữ liệu đang được đồng bộ trực tiếp với máy chủ đám mây Supabase'
                  : cloudErrorDetail || 'Bấm để xem chi tiết lỗi kết nối Supabase'
              }
            >
              {cloudSyncStatus === 'connected' ? <Cloud size={13} /> : <CloudOff size={13} />}
              <span>
                {cloudSyncStatus === 'connected'
                  ? 'Cloud Supabase'
                  : cloudSyncStatus === 'syncing'
                  ? 'Đang đồng bộ...'
                  : 'Lỗi nối Supabase (Bấm xem)'}
              </span>
            </button>

            {/* Chuông thông báo */}
            <div className="relative">
              <button
                onClick={() => setNotifOpen(!notifOpen)}
                className="relative p-2 rounded-xl bg-slate-200/80 hover:bg-slate-300/70 text-slate-700 border border-slate-300"
                title="Thông báo hệ thống"
              >
                <Bell size={16} />
                {unreadNotifCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadNotifCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-slate-50 border border-slate-300 rounded-2xl shadow-xl z-50 overflow-hidden">
                  <div className="px-3.5 py-2.5 border-b border-slate-200 flex items-center justify-between text-xs bg-slate-100">
                    <span className="font-bold text-slate-800">Thông báo ({unreadNotifCount} mới)</span>
                    {unreadNotifCount > 0 && (
                      <button
                        onClick={() => setNotifications(prev => prev.map(n => n.userId === currentUser?.id ? { ...n, read: true } : n))}
                        className="text-[11px] text-blue-700 font-medium hover:underline"
                      >
                        Đánh dấu đã đọc
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-200">
                    {myNotifications.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-500">Chưa có thông báo nào.</div>
                    ) : (
                      myNotifications.map(n => (
                        <div
                          key={n.id}
                          onClick={() => {
                            setNotifications(prev => prev.map(item => item.id === n.id ? { ...item, read: true } : item));
                            if (n.taskId) {
                              setView('tasks');
                              setActiveTaskId(n.taskId);
                            }
                            setNotifOpen(false);
                          }}
                          className={`p-3 text-xs cursor-pointer hover:bg-slate-100 ${!n.read ? 'bg-amber-50/70' : ''}`}
                        >
                          <div className="font-semibold text-slate-800">{n.title}</div>
                          <div className="text-[11px] text-slate-600 mt-0.5">{n.body}</div>
                          <div className="text-[10px] text-slate-400 mt-1">{n.createdAt}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {view === 'tasks' ? (
              <button
                onClick={() => setTaskModal({
                  open: true,
                  data: {
                    title: '',
                    description: '',
                    startDate: getToday(),
                    dueDate: getToday(),
                    assigneeIds: currentUser?.role === 'ADMIN' ? [] : [currentUser?.id].filter(Boolean)
                  }
                })}
                className="flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold px-3 py-2 rounded-xl shadow-sm transition-all active:scale-95"
              >
                <Plus size={15} />
                <span>{currentUser?.role === 'ADMIN' ? 'Giao việc' : 'Đặt nhắc nhở'}</span>
              </button>
            ) : (view === 'orders' || view === 'order_detail') ? (
              <button
                onClick={() => openOrderFormModal()}
                className="flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold px-3 py-2 rounded-xl shadow-sm transition-all active:scale-95"
              >
                <Plus size={15} />
                <span>Thêm đơn hàng</span>
              </button>
            ) : view !== 'dashboard' ? (
              view === 'list' && contractSubTab === 'SUPPLIERS' ? (
                <button
                  onClick={() =>
                    setSupplierModal({
                      open: true,
                      data: { name: '', taxCode: '', phone: '', bankAccount: '', bankName: '', address: '', note: '' }
                    })
                  }
                  className="flex items-center gap-1.5 bg-blue-700 hover:bg-blue-600 text-white text-xs font-semibold px-3 py-2 rounded-xl shadow-sm transition-all active:scale-95"
                >
                  <Plus size={15} />
                  <span>Thêm NCC</span>
                </button>
              ) : (
                <button
                  onClick={() => {
                    setPartnerDropdownOpen(false);
                    setContractModal({
                      open: true,
                      data: {
                        code: '',
                        name: '',
                        partner: '',
                        signedAt: getToday(),
                        expiresAt: getToday(),
                        totalValue: '',
                        vatRate: '8',
                        vatAmount: '',
                        vat8Amount: '',
                        vat10Amount: '',
                        assignedTo: currentUser?.id || '',
                        manager: currentUser?.fullName || '',
                        note: '',
                        fileName: '',
                        driveUrl: ''
                      }
                    });
                  }}
                  className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold px-3 py-2 rounded-xl shadow-sm transition-all active:scale-95"
                >
                  <Plus size={15} />
                  <span>Thêm hợp đồng</span>
                </button>
              )
            ) : null}
          </div>
        </header>

        {/* WORKSPACE */}
        <main className="flex-1 overflow-auto p-3 md:p-4">
          {/* BANNER CHÀO MỪNG, NGÀY THÁNG THỰC TẾ & LỜI CHÚC HÀI HƯỚC MỖI NGÀY */}
          <div className="max-w-7xl mx-auto mb-4 bg-slate-50 border border-slate-300 rounded-2xl p-3.5 sm:p-4 shadow-xs print:hidden">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-lg bg-slate-800 text-amber-300">
                    {'SMART VẬT TƯ'}
                  </span>
                  <span className="text-xs text-slate-600 font-semibold flex items-center gap-1">
                    <Calendar size={13} className="text-slate-700" />
                    {vietnameseDateText} ({nowClock})
                  </span>
                </div>
                <p className="text-xs sm:text-sm font-medium text-slate-700">
                  Xin chào <span className="text-slate-900 font-bold">{currentUser.fullName}</span>! Chúc bạn một ngày làm việc vui vẻ, tràn đầy năng lượng và hiệu quả!
                </p>
              </div>

              <div className="bg-amber-50/80 border border-amber-300/80 rounded-xl px-3.5 py-2.5 flex items-start gap-2.5 lg:max-w-xl">
                <Sparkles size={16} className="text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 block">
                    Góc vui vẻ hôm nay
                  </span>
                  <span className="text-slate-700 font-medium">{dailyFunnyWish}</span>
                </div>
              </div>
            </div>
          </div>

          {/* VIEW 1: DASHBOARD */}
          {view === 'dashboard' && (
            <div className="space-y-5 max-w-7xl mx-auto pb-6">
              {/* PHẦN 1: TỔNG QUAN HỢP ĐỒNG */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <FileText size={14} className="text-slate-700" />
                    <span>Tổng quan Hợp đồng Mua sắm</span>
                  </h2>
                  <button onClick={() => { setContractSubTab('CONTRACTS'); setStatusFilter('ALL'); setView('list'); }} className="text-xs font-semibold text-slate-700 hover:text-slate-900 hover:underline">
                    Vào danh sách hợp đồng →
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {[
                    { key: 'ALL', title: 'Tổng số hợp đồng', count: stats.ALL, color: 'text-slate-800', bg: 'bg-slate-200 border-slate-300', icon: FileText },
                    { key: 'IN_PROGRESS', title: 'Đang thực hiện', count: stats.IN_PROGRESS, color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200', icon: CheckCircle2 },
                    { key: 'NEED_SETTLEMENT', title: 'Cần quyết toán', count: stats.NEED_SETTLEMENT, color: 'text-red-700', bg: 'bg-red-50 border-red-200', icon: AlertCircle },
                    { key: 'NEED_LIQUIDATION', title: 'Cần thanh lý', count: stats.NEED_LIQUIDATION, color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200', icon: ShieldAlert },
                    { key: 'NOT_EXECUTED', title: 'Chưa thực hiện', count: stats.NOT_EXECUTED, color: 'text-slate-700', bg: 'bg-slate-100 border-slate-300', icon: FileDigit },
                    { key: 'EXPIRING_SOON', title: 'Sắp hết hạn', count: stats.EXPIRING_SOON, color: 'text-orange-700', bg: 'bg-orange-50 border-orange-200', icon: Clock },
                    { key: 'SETTLED', title: 'Đã quyết toán', count: stats.SETTLED, color: 'text-purple-700', bg: 'bg-purple-50 border-purple-200', icon: CheckSquare },
                  ].map((card) => {
                    const IconComp = card.icon;
                    return (
                      <div
                        key={card.key}
                        onClick={() => { setContractSubTab('CONTRACTS'); setStatusFilter(card.key); setCurrentPage(1); setView('list'); }}
                        className="bg-slate-50 hover:bg-white border border-slate-300 hover:border-slate-400 rounded-xl p-4 flex items-center justify-between cursor-pointer transition-all shadow-2xs group"
                      >
                        <div>
                          <p className="text-xs font-semibold text-slate-600 group-hover:text-slate-800">{card.title}</p>
                          <p className={`text-2xl font-extrabold mt-1 ${card.color}`}>{card.count}</p>
                        </div>
                        <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${card.bg} ${card.color}`}>
                          <IconComp size={19} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* PHẦN 2: BẢNG TỔNG QUAN GIAO VIỆC */}
              <div className="space-y-3 pt-3 border-t border-slate-300">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <ClipboardList size={14} className="text-emerald-700" />
                    <span>Tổng quan Quản lý Giao việc</span>
                  </h2>
                  <button onClick={() => { setTaskStatusFilter('ALL'); setActiveTaskId(null); setView('tasks'); }} className="text-xs font-semibold text-emerald-700 hover:underline">
                    Vào mục giao việc →
                  </button>
                </div>

                {/* 5 Thẻ thống kê trạng thái Giao việc */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {[
                    { key: 'ALL', label: 'Tổng công việc', count: taskStats.ALL, color: 'text-slate-800', bg: 'bg-slate-200 border-slate-300', icon: ClipboardList },
                    {
                      key: 'IN_PROGRESS',
                      label: 'Đang thực hiện',
                      count: taskStats.IN_PROGRESS,
                      subNote: taskStats.REVISION_REQUESTED > 0 ? `Gồm ${taskStats.REVISION_REQUESTED} yêu cầu làm lại` : null,
                      color: 'text-indigo-700',
                      bg: 'bg-indigo-50 border-indigo-200',
                      icon: Clock
                    },
                    { key: 'PENDING_APPROVAL', label: 'Cần duyệt', count: taskStats.PENDING_APPROVAL, color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200', icon: CheckSquare },
                    { key: 'COMPLETED', label: 'Hoàn thành', count: taskStats.COMPLETED, color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200', icon: CheckCircle2 },
                    { key: 'OVERDUE', label: 'Quá hạn', count: taskStats.OVERDUE, color: 'text-red-700', bg: 'bg-red-50 border-red-200', icon: AlertCircle },
                  ].map((card) => {
                    const IconComp = card.icon;
                    return (
                      <div
                        key={card.key}
                        onClick={() => { setTaskStatusFilter(card.key); setActiveTaskId(null); setView('tasks'); }}
                        className="bg-slate-50 hover:bg-white border border-slate-300 hover:border-slate-400 rounded-xl p-3.5 flex items-center justify-between cursor-pointer transition-all shadow-2xs group"
                      >
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-slate-600 group-hover:text-slate-800 truncate">{card.label}</p>
                          <p className={`text-xl font-extrabold mt-1 ${card.color}`}>{card.count}</p>
                          {card.subNote && (
                            <p className="text-[10px] font-semibold text-orange-700 mt-0.5 truncate" title={card.subNote}>
                              {card.subNote}
                            </p>
                          )}
                        </div>
                        <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${card.bg} ${card.color}`}>
                          <IconComp size={15} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* VIEW 2: CONTRACT LIST & SUPPLIERS SUB-TAB */}
          {view === 'list' && (
            <div className="flex flex-col h-full max-w-7xl mx-auto space-y-3">
              {/* Thanh chuyển tab chức năng phụ trong thẻ Hợp đồng */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex bg-slate-300/70 p-1 rounded-xl border border-slate-300">
                  <button
                    type="button"
                    onClick={() => setContractSubTab('CONTRACTS')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      contractSubTab === 'CONTRACTS'
                        ? 'bg-slate-800 text-white shadow-2xs'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    <FileText size={13} />
                    <span>Danh sách Hợp đồng ({visibleContracts.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setContractSubTab('SUPPLIERS')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      contractSubTab === 'SUPPLIERS'
                        ? 'bg-blue-700 text-white shadow-2xs'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    <Users size={13} />
                    <span>Danh sách NCC ({suppliers.length})</span>
                  </button>
                </div>
              </div>

              {contractSubTab === 'CONTRACTS' ? (
                <>
                  <div className="bg-slate-50 border border-slate-300 rounded-2xl p-3 flex flex-col md:flex-row gap-2.5 justify-between items-stretch md:items-center shadow-2xs">
                    <div className="flex flex-wrap items-center gap-2 flex-1">
                      <div className="relative flex-1 min-w-[200px] max-w-xs">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                          placeholder="Tìm số HĐ, tên HĐ, đối tác..."
                          className="w-full bg-white border border-slate-300 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-slate-600"
                        />
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Filter size={14} className="text-slate-500" />
                        <select
                          value={statusFilter}
                          onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
                          className="bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-slate-600"
                        >
                          <option value="ALL">Tất cả trạng thái ({stats.ALL})</option>
                          <option value="IN_PROGRESS">🟢 Đang thực hiện ({stats.IN_PROGRESS})</option>
                          <option value="NEED_SETTLEMENT">🔴 Cần quyết toán ({stats.NEED_SETTLEMENT})</option>
                          <option value="NEED_LIQUIDATION">🟡 Cần thanh lý ({stats.NEED_LIQUIDATION})</option>
                          <option value="NOT_EXECUTED">⚪ Chưa thực hiện ({stats.NOT_EXECUTED})</option>
                          <option value="EXPIRING_SOON">🟠 Sắp hết hạn ({stats.EXPIRING_SOON})</option>
                          <option value="SETTLED">🟣 Đã quyết toán ({stats.SETTLED})</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleExportExcel}
                        className="flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-semibold px-3 py-1.5 rounded-xl transition-colors"
                      >
                        <FileDown size={14} />
                        <span>Xuất Excel</span>
                      </button>
                    </div>
                  </div>

                  {/* Thanh tổng hợp số liệu theo danh sách đang lọc */}
                  {(() => {
                    const summaryTotalCount = filteredContracts.length;
                    const summaryTotalContractValue = filteredContracts.reduce(
                      (sum, c) => sum + getContractEffectiveMeta(c).effectiveValue,
                      0
                    );
                    const summaryTotalExecutedValue = filteredContracts.reduce(
                      (sum, c) =>
                        sum +
                        (c.imports || []).reduce((s, imp) => s + (Number(imp.value) || 0), 0),
                      0
                    );
                    return (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div className="bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 flex items-center justify-between shadow-2xs">
                          <span className="text-[11px] font-semibold text-slate-600">Tổng số hợp đồng:</span>
                          <span className="text-sm font-extrabold text-slate-900">{summaryTotalCount} hợp đồng</span>
                        </div>
                        <div className="bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 flex items-center justify-between shadow-2xs">
                          <span className="text-[11px] font-semibold text-slate-600">Tổng giá trị hợp đồng:</span>
                          <span className="text-sm font-extrabold text-blue-700">{formatCurrency(summaryTotalContractValue)}</span>
                        </div>
                        <div className="bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 flex items-center justify-between shadow-2xs">
                          <span className="text-[11px] font-semibold text-slate-600">Tổng giá trị thực hiện:</span>
                          <span className="text-sm font-extrabold text-emerald-700">{formatCurrency(summaryTotalExecutedValue)}</span>
                        </div>
                      </div>
                    );
                  })()}

                  <div className="bg-slate-50 border border-slate-300 rounded-2xl overflow-hidden flex-1 flex flex-col min-h-0 shadow-2xs">
                    <div className="overflow-y-auto flex-1">
                      <table className="w-full text-[12px] text-left table-fixed">
                        <thead className="text-[11px] text-slate-700 font-bold uppercase bg-slate-200/80 sticky top-0 z-10 border-b border-slate-300">
                          <tr>
                            <th className="px-3 py-2.5 w-11">STT</th>
                            <th className="px-3 py-2.5 w-36 cursor-pointer hover:text-slate-900" onClick={() => handleSort('code')}>
                              <div className="flex items-center gap-1">Số HĐ <ArrowUpDown size={11} /></div>
                            </th>
                            <th className="px-3 py-2.5 pr-3">Tên HĐ &amp; Đối tác</th>
                            <th className="px-3 py-2.5 w-40 cursor-pointer hover:text-slate-900" onClick={() => handleSort('totalValue')}>
                              <div className="flex items-center gap-1">Tiến độ nhập <ArrowUpDown size={11} /></div>
                            </th>
                            <th className="px-3 py-2.5 w-44">Trạng thái</th>
                            <th className="px-3 py-2.5 text-center w-14">Xem</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 bg-white/70">
                          {paginatedContracts.map((contract, index) => {
                            const effMeta = getContractEffectiveMeta(contract);
                            const totalImport = (contract.imports || []).reduce((sum, imp) => sum + Number(imp.value || 0), 0);
                            const remaining = Math.max(0, effMeta.effectiveValue - totalImport);
                            const status = calculateStatus(contract);
                            const percent = effMeta.effectiveValue > 0 ? Math.min(100, (totalImport / effMeta.effectiveValue) * 100) : 0;
                            const rowNumber = (currentPage - 1) * itemsPerPage + index + 1;
                            const displayCode = formatContractCode(contract.code);
                            const isOverValue = effMeta.effectiveValue > 0 && totalImport > effMeta.effectiveValue;

                            return (
                              <tr
                                key={contract.id}
                                onClick={() => { setActiveContractId(contract.id); setView('detail'); }}
                                className="hover:bg-slate-100/90 transition-colors cursor-pointer"
                              >
                                <td className="px-3 py-2.5 text-slate-500 truncate">{rowNumber}</td>
                                <td className="px-3 py-2.5 font-mono font-semibold text-blue-700 truncate" title={displayCode}>
                                  <div>{displayCode}</div>
                                  {effMeta.appendicesCount > 0 && (
                                    <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[9px] font-sans font-bold">
                                      +{effMeta.appendicesCount} Phụ lục
                                    </span>
                                  )}
                                </td>
                                <td className="px-3 py-2.5 pr-3 truncate">
                                  <div className="font-semibold text-slate-800 truncate" title={contract.name}>{contract.name}</div>
                                  <div className="text-[11px] text-slate-500 mt-0.5 truncate" title={contract.partner}>{contract.partner}</div>
                                </td>
                                <td className="px-3 py-2.5">
                                  <div className="flex justify-between items-end text-[10px] mb-1">
                                    <span className={`${isOverValue ? 'text-red-600' : 'text-emerald-700'} font-semibold truncate`} title={`Đã nhập: ${formatCurrency(totalImport)}`}>
                                      {formatCurrency(totalImport)}
                                    </span>
                                    <span className="text-slate-600 font-medium ml-1 truncate" title={`Tổng HĐ hiệu lực: ${formatCurrency(effMeta.effectiveValue)}`}>
                                      {formatCurrency(effMeta.effectiveValue)}
                                    </span>
                                  </div>
                                  <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full transition-all duration-500 ${isOverValue ? 'bg-red-600' : percent >= 100 ? 'bg-emerald-600' : 'bg-slate-700'}`}
                                      style={{ width: `${percent}%` }}
                                    />
                                  </div>
                                  <div className={`text-[10px] text-right font-medium mt-1 truncate ${isOverValue ? 'text-red-600 font-bold' : 'text-orange-700'}`}>
                                    {isOverValue ? `Vượt: ${formatCurrency(totalImport - effMeta.effectiveValue)}` : `Còn: ${formatCurrency(remaining)}`}
                                  </div>
                                </td>
                                <td className="px-3 py-2.5">
                                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border max-w-full ${status.color}`}>
                                    <span>{status.icon}</span>
                                    <span className="truncate">{status.label}</span>
                                  </span>
                                  <div className="text-[10px] text-slate-500 mt-1 truncate" title={`Ngày ký: ${formatDate(contract.signedAt)} • Hết hạn hiệu lực: ${formatDate(effMeta.effectiveExpiresAt)}`}>
                                    Ký: <span className="font-medium text-slate-700">{formatDate(contract.signedAt)}</span> • Hạn: <span className="font-medium text-slate-700">{formatDate(effMeta.effectiveExpiresAt)}</span>
                                  </div>
                                </td>
                                <td className="px-3 py-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                                  <button
                                    onClick={() => { setActiveContractId(contract.id); setView('detail'); }}
                                    className="text-slate-600 hover:text-slate-900 p-1.5 transition-colors bg-slate-100 rounded-lg border border-slate-300"
                                    title="Xem chi tiết"
                                  >
                                    <Eye size={14} />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                          {paginatedContracts.length === 0 && (
                            <tr>
                              <td colSpan={6} className="text-center py-12 text-slate-500 text-xs">
                                Không tìm thấy hợp đồng nào phù hợp với điều kiện lọc.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Pagination */}
                    <div className="px-4 py-2.5 bg-slate-100 border-t border-slate-300 flex items-center justify-between text-xs text-slate-600">
                      <span>Hiển thị {paginatedContracts.length} / {filteredContracts.length} hợp đồng</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          disabled={currentPage <= 1}
                          onClick={() => setCurrentPage(p => p - 1)}
                          className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 disabled:opacity-40 hover:bg-slate-100"
                        >
                          Trước
                        </button>
                        <span className="px-2 font-medium text-slate-700">Trang {currentPage}/{totalPages}</span>
                        <button
                          disabled={currentPage >= totalPages}
                          onClick={() => setCurrentPage(p => p + 1)}
                          className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 disabled:opacity-40 hover:bg-slate-100"
                        >
                          Sau
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* Thanh công cụ Danh sách NCC */}
                  <div className="bg-slate-50 border border-slate-300 rounded-2xl p-3 flex flex-col sm:flex-row gap-2.5 justify-between items-stretch sm:items-center shadow-2xs">
                    <div className="relative flex-1 max-w-sm">
                      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                      <input
                        type="text"
                        value={supplierSearch}
                        onChange={(e) => setSupplierSearch(e.target.value)}
                        placeholder="Tìm tên NCC, mã số thuế, SĐT, địa chỉ..."
                        className="w-full bg-white border border-slate-300 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-600"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleImportPartnersFromContracts}
                        className="flex items-center gap-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-semibold px-3 py-1.5 rounded-xl transition-colors"
                        title="Tự động lấy tên các đối tác đã có trong Hợp đồng vào danh sách NCC"
                      >
                        <RefreshCw size={13} className="text-blue-600" />
                        <span>Lấy từ Hợp đồng</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSupplierModal({
                            open: true,
                            data: { name: '', taxCode: '', phone: '', bankAccount: '', bankName: '', address: '', note: '' }
                          })
                        }
                        className="flex items-center gap-1.5 bg-blue-700 hover:bg-blue-600 text-white text-xs font-semibold px-3 py-1.5 rounded-xl transition-colors"
                      >
                        <Plus size={14} />
                        <span>Thêm NCC mới</span>
                      </button>
                    </div>
                  </div>

                  {/* Bảng Danh sách NCC */}
                  <div className="bg-slate-50 border border-slate-300 rounded-2xl overflow-hidden flex-1 flex flex-col min-h-0 shadow-2xs">
                    <div className="overflow-y-auto flex-1">
                      <table className="w-full text-[12px] text-left">
                        <thead className="text-[11px] text-slate-700 font-bold uppercase bg-slate-200/80 sticky top-0 z-10 border-b border-slate-300">
                          <tr>
                            <th className="px-3 py-2.5 w-11">STT</th>
                            <th className="px-3 py-2.5">Tên Nhà cung cấp / Đối tác</th>
                            <th className="px-3 py-2.5 w-28">Mã số thuế</th>
                            <th className="px-3 py-2.5 w-48">Tài khoản &amp; Ngân hàng</th>
                            <th className="px-3 py-2.5 w-28">Điện thoại</th>
                            <th className="px-3 py-2.5 hidden lg:table-cell">Địa chỉ / Ghi chú</th>
                            <th className="px-3 py-2.5 w-20 text-center">Số HĐ</th>
                            <th className="px-3 py-2.5 w-20 text-center">Thao tác</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 bg-white/80">
                          {filteredSuppliers.map((sup, idx) => {
                            const linkedCount = contracts.filter(
                              c => (c.partner || '').trim().toLowerCase() === (sup.name || '').trim().toLowerCase()
                            ).length;
                            return (
                              <tr key={sup.id} className="hover:bg-blue-50/50 transition-colors">
                                <td className="px-3 py-2.5 text-slate-500">{idx + 1}</td>
                                <td className="px-3 py-2.5 font-bold text-slate-800">{sup.name}</td>
                                <td className="px-3 py-2.5 font-mono text-slate-600">{sup.taxCode || '---'}</td>
                                <td className="px-3 py-2.5">
                                  <div className="font-mono font-semibold text-blue-700">{sup.bankAccount || '---'}</div>
                                  <div className="text-[11px] text-slate-500 mt-0.5">{sup.bankName || '---'}</div>
                                </td>
                                <td className="px-3 py-2.5 text-slate-600">{sup.phone || '---'}</td>
                                <td className="px-3 py-2.5 text-slate-600 hidden lg:table-cell">
                                  <div>{sup.address || '---'}</div>
                                  {sup.note && <div className="text-[11px] text-slate-400 mt-0.5">{sup.note}</div>}
                                </td>
                                <td className="px-3 py-2.5 text-center">
                                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                    {linkedCount} HĐ
                                  </span>
                                </td>
                                <td className="px-3 py-2.5 text-center">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setSupplierModal({ open: true, data: { ...sup } })}
                                      className="p-1.5 text-slate-500 hover:text-amber-600 bg-slate-50 rounded-lg border border-slate-200"
                                      title="Sửa thông tin NCC"
                                    >
                                      <Edit size={13} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteSupplier(sup)}
                                      className="p-1.5 text-slate-500 hover:text-red-600 bg-slate-50 rounded-lg border border-slate-200"
                                      title="Xóa NCC"
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                          {filteredSuppliers.length === 0 && (
                            <tr>
                              <td colSpan={8} className="text-center py-12 text-slate-500 text-xs">
                                Chưa có nhà cung cấp nào trong danh sách. Nhấn <strong>"+ Thêm NCC mới"</strong> hoặc <strong>"Lấy từ Hợp đồng"</strong> để bổ sung.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* VIEW 3: CONTRACT DETAIL */}
          {view === 'detail' && activeContract && (() => {
            const status = calculateStatus(activeContract);
            const effMeta = getContractEffectiveMeta(activeContract);
            const contractVat = getVatBreakdown(activeContract);
            const effectiveGrandTotal = contractVat.grandTotal + effMeta.totalAdjustValue;
            const totalImported = (activeContract.imports || []).reduce((s, item) => s + Number(item.value || 0), 0);
            const totalImportedVat = (activeContract.imports || []).reduce((s, item) => s + getVatBreakdown(item).totalVat, 0);
            const remainingValue = effMeta.effectiveValue - totalImported;
            const isOverContractValue = effMeta.effectiveValue > 0 && totalImported > effMeta.effectiveValue;
            const editable = canEditContract(activeContract);
            const displayCode = formatContractCode(activeContract.code);
            const linkedOrder = orders.find(
              o => o.id === activeContract.orderId || (o.contractNumber && formatContractCode(o.contractNumber) === displayCode)
            );

            return (
              <div className="max-w-5xl mx-auto space-y-4 pb-8">
                <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
                  <button
                    onClick={() => setView('list')}
                    className="flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 px-3 py-1.5 rounded-xl shadow-2xs"
                  >
                    <ChevronLeft size={15} /> Quay lại danh sách
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    {linkedOrder && (
                      <button
                        onClick={() => { setActiveOrderId(linkedOrder.id); setView('order_detail'); }}
                        className="flex items-center gap-1.5 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 px-3 py-1.5 rounded-xl shadow-2xs"
                        title="Mở tiến độ Đơn hàng gốc đã tạo ra hợp đồng này"
                      >
                        <ShoppingBag size={14} /> Đơn hàng gốc: {linkedOrder.orderNumber || 'Xem ĐH'}
                      </button>
                    )}
                    <button
                      onClick={() => handleOpenPrintContract(activeContract)}
                      className="flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl shadow-2xs"
                    >
                      <Printer size={14} className="text-blue-600" /> In hợp đồng
                    </button>
                    {editable && (
                      <>
                        <button
                          onClick={() => { setPartnerDropdownOpen(false); setContractModal({ open: true, data: activeContract }); }}
                          className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-3 py-1.5 rounded-xl"
                        >
                          <Edit size={14} /> Sửa HĐ
                        </button>
                        <button
                          onClick={() => handleDeleteContract(activeContract.id)}
                          className="flex items-center gap-1.5 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 px-3 py-1.5 rounded-xl"
                        >
                          <Trash2 size={14} /> Xóa HĐ
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Cảnh báo nếu tổng nhập vượt quá giá trị hiệu lực của hợp đồng */}
                {isOverContractValue && (
                  <div className="bg-red-50 border border-red-300 rounded-2xl p-3.5 flex items-start gap-2.5 text-xs text-red-800 shadow-2xs">
                    <AlertCircle size={17} className="text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="font-bold">Cảnh báo vượt giá trị hợp đồng:</strong> Tổng giá trị đã nhập ({formatCurrency(totalImported)}) đang vượt quá giá trị hiệu lực của hợp đồng ({formatCurrency(effMeta.effectiveValue)}) là <strong>{formatCurrency(totalImported - effMeta.effectiveValue)}</strong>. Vui lòng kiểm tra lại số liệu hóa đơn hoặc bổ sung Phụ lục điều chỉnh giá trị hợp đồng.
                    </div>
                  </div>
                )}

                {/* General Info Card */}
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-200 pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-0.5 rounded-lg">
                          {displayCode}
                        </span>
                        <span className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-semibold border ${status.color}`}>
                          <span>{status.icon}</span>
                          <span>{status.label}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
                          <Calendar size={12} className="text-slate-500" />
                          <span>Ngày HĐ: <strong>{formatDate(activeContract.signedAt)}</strong></span>
                        </span>
                      </div>
                      <h2 className="text-lg font-bold text-slate-900 mt-2">{activeContract.name}</h2>
                      <p className="text-xs text-slate-500 mt-1">Đối tác cung cấp: <strong className="text-slate-800">{activeContract.partner}</strong></p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <span className="text-slate-500 block">Ngày ký hợp đồng</span>
                      <span className="text-slate-800 font-semibold mt-0.5 block">{formatDate(activeContract.signedAt)}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Ngày hết hạn {effMeta.effectiveExpiresAt !== activeContract.expiresAt ? '(Sau phụ lục)' : ''}</span>
                      <span className="text-slate-800 font-semibold mt-0.5 block">
                        {formatDate(effMeta.effectiveExpiresAt)}
                        {effMeta.effectiveExpiresAt !== activeContract.expiresAt && (
                          <span className="text-[10px] text-indigo-600 block font-normal">Gốc: {formatDate(activeContract.expiresAt)}</span>
                        )}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Người lập hợp đồng</span>
                      <span className="text-emerald-700 font-semibold mt-0.5 block">
                        {users.find(u => u.id === activeContract.createdBy)?.fullName || activeContract.manager || '---'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">File hợp đồng</span>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span className="text-blue-600 font-semibold truncate">
                          {activeContract.fileName || (activeContract.driveUrl ? 'Hồ sơ Google Drive' : 'Chưa đính kèm')}
                        </span>
                        {activeContract.driveUrl && (
                          <a
                            href={normalizeDriveUrl(activeContract.driveUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[10px] font-bold shrink-0"
                            title="Mở file hợp đồng trên Google Drive"
                          >
                            <ExternalLink size={11} /> Mở Drive
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  {activeContract.note && (
                    <div className="text-xs bg-slate-50 p-3 rounded-xl border border-slate-200 text-slate-600">
                      <strong className="text-slate-800">Ghi chú:</strong> {activeContract.note}
                    </div>
                  )}

                  {/* Financial Summary */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                      <span className="text-[11px] font-medium text-slate-500 block">
                        Giá trị hợp đồng {effMeta.totalAdjustValue !== 0 ? 'hiệu lực (chưa VAT)' : '(chưa VAT)'}
                      </span>
                      <span className="text-base font-extrabold text-slate-900 mt-1 block">{formatCurrency(effMeta.effectiveValue)}</span>
                      {effMeta.totalAdjustValue !== 0 && (
                        <span className="text-[10px] text-indigo-700 font-semibold block">
                          HĐ gốc: {formatCurrency(effMeta.baseValue)} ({effMeta.totalAdjustValue > 0 ? '+' : ''}{formatCurrency(effMeta.totalAdjustValue)} PL)
                        </span>
                      )}
                      <span className="text-[11px] text-slate-500 mt-0.5 block">
                        VAT gốc: <strong>{formatCurrency(contractVat.totalVat)}</strong> • Có VAT: <strong>{formatCurrency(effectiveGrandTotal)}</strong>
                      </span>
                    </div>
                    <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-3.5">
                      <span className="text-[11px] font-medium text-emerald-700 block">Tổng giá trị đã nhập (chưa VAT)</span>
                      <span className={`text-base font-extrabold mt-1 block ${isOverContractValue ? 'text-red-600' : 'text-emerald-600'}`}>
                        {formatCurrency(totalImported)}
                      </span>
                      <span className="text-[11px] text-emerald-700/80 mt-0.5 block">
                        VAT đã nhập: <strong>{formatCurrency(totalImportedVat)}</strong> • Có VAT: <strong>{formatCurrency(totalImported + totalImportedVat)}</strong>
                      </span>
                    </div>
                    <div className="bg-orange-50/60 border border-orange-200 rounded-xl p-3.5">
                      <span className="text-[11px] font-medium text-orange-700 block">
                        {remainingValue < 0 ? 'Giá trị vượt hợp đồng (chưa VAT)' : 'Giá trị còn lại (chưa VAT)'}
                      </span>
                      <span className={`text-base font-extrabold mt-1 block ${remainingValue < 0 ? 'text-red-600' : 'text-orange-600'}`}>
                        {formatCurrency(Math.abs(remainingValue))}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Section: Phụ lục hợp đồng */}
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                      <FileDigit size={16} className="text-indigo-600" />
                      <span>Phụ lục Hợp đồng ({(activeContract.appendices || []).length})</span>
                    </h3>
                    {editable && (
                      <button
                        onClick={() => setAppendixModal({
                          open: true,
                          data: {
                            number: '',
                            signedAt: getToday(),
                            newExpiresAt: '',
                            valueAdjust: '',
                            content: '',
                            driveUrl: ''
                          }
                        })}
                        className="flex items-center gap-1 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold px-3 py-1.5 rounded-xl transition-colors print:hidden"
                      >
                        <Plus size={14} /> Thêm phụ lục
                      </button>
                    )}
                  </div>

                  {(activeContract.appendices || []).length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="text-[11px] text-slate-600 font-bold uppercase bg-slate-50 border-b border-slate-200">
                          <tr>
                            <th className="px-3 py-2.5 w-12">STT</th>
                            <th className="px-3 py-2.5">Số phụ lục</th>
                            <th className="px-3 py-2.5">Ngày ký PL</th>
                            <th className="px-3 py-2.5">Gia hạn đến ngày</th>
                            <th className="px-3 py-2.5">Điều chỉnh giá trị</th>
                            <th className="px-3 py-2.5">Nội dung / Tài liệu</th>
                            {editable && <th className="px-3 py-2.5 text-center print:hidden">Thao tác</th>}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {(activeContract.appendices || []).map((ap, idx) => {
                            const adj = Number(ap.valueAdjust) || 0;
                            return (
                              <tr key={ap.id} className="hover:bg-slate-50">
                                <td className="px-3 py-2.5 text-slate-500">{idx + 1}</td>
                                <td className="px-3 py-2.5 font-mono font-bold text-indigo-700">{ap.number}</td>
                                <td className="px-3 py-2.5 text-slate-800">{formatDate(ap.signedAt)}</td>
                                <td className="px-3 py-2.5 font-semibold text-slate-800">
                                  {ap.newExpiresAt ? formatDate(ap.newExpiresAt) : 'Không đổi'}
                                </td>
                                <td className={`px-3 py-2.5 font-bold ${adj > 0 ? 'text-emerald-600' : adj < 0 ? 'text-orange-600' : 'text-slate-500'}`}>
                                  {adj !== 0 ? `${adj > 0 ? '+' : ''}${formatCurrency(adj)}` : 'Không đổi'}
                                </td>
                                <td className="px-3 py-2.5 text-slate-600">
                                  <div>{ap.content || '---'}</div>
                                  {ap.driveUrl && (
                                    <a
                                      href={normalizeDriveUrl(ap.driveUrl)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[10px] font-bold"
                                    >
                                      <ExternalLink size={10} /> Mở Drive
                                    </a>
                                  )}
                                </td>
                                {editable && (
                                  <td className="px-3 py-2.5 text-center print:hidden">
                                    <div className="inline-flex gap-1">
                                      <button
                                        onClick={() => setAppendixModal({ open: true, data: { ...ap } })}
                                        className="p-1 text-slate-500 hover:text-amber-600"
                                      >
                                        <Edit size={13} />
                                      </button>
                                      <button
                                        onClick={() => handleDeleteAppendix(ap.id)}
                                        className="p-1 text-slate-500 hover:text-red-600"
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </div>
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="text-xs text-slate-400 py-3 text-center bg-slate-50 rounded-xl border border-slate-200">
                      Hợp đồng chưa phát sinh phụ lục gia hạn hoặc điều chỉnh giá trị.
                    </div>
                  )}
                </div>

                {/* Section: Đợt nhập vật tư */}
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                      <ArrowDownToLine size={16} className="text-blue-600" />
                      <span>Danh sách Đợt nhập vật tư ({(activeContract.imports || []).length})</span>
                    </h3>
                    {editable && (
                      <button
                        onClick={() => setImportModal({
                          open: true,
                          data: {
                            date: getToday(),
                            invoiceNum: '',
                            value: '',
                            vatRate: '8',
                            vatAmount: '',
                            vat8Amount: '',
                            vat10Amount: '',
                            fileName: '',
                            driveUrl: '',
                            note: ''
                          }
                        })}
                        className="flex items-center gap-1 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-3 py-1.5 rounded-xl transition-colors print:hidden"
                      >
                        <Plus size={14} /> Thêm đợt nhập
                      </button>
                    )}
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="text-[11px] text-slate-600 font-bold uppercase bg-slate-50 border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2.5 w-12">STT</th>
                          <th className="px-3 py-2.5">Ngày nhập</th>
                          <th className="px-3 py-2.5">Số hóa đơn</th>
                          <th className="px-3 py-2.5">Tiền hàng (chưa VAT)</th>
                          <th className="px-3 py-2.5">Thuế VAT</th>
                          <th className="px-3 py-2.5">File đính kèm</th>
                          <th className="px-3 py-2.5">Ghi chú</th>
                          {editable && <th className="px-3 py-2.5 text-center print:hidden">Thao tác</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(activeContract.imports || []).map((imp, idx) => {
                          const ivb = getVatBreakdown(imp);
                          return (
                            <tr key={imp.id} className="hover:bg-slate-50">
                              <td className="px-3 py-2.5 text-slate-500">{idx + 1}</td>
                              <td className="px-3 py-2.5 text-slate-800">{formatDate(imp.date)}</td>
                              <td className="px-3 py-2.5 font-mono font-semibold text-blue-600">{imp.invoiceNum}</td>
                              <td className="px-3 py-2.5 font-bold text-emerald-600">{formatCurrency(imp.value)}</td>
                              <td className="px-3 py-2.5 text-slate-700">
                                <div className="font-semibold">{formatCurrency(ivb.totalVat)}</div>
                                <div className="text-[10px] text-slate-400">
                                  {ivb.rate === 'MIXED' ? `8%: ${formatNumberPlain(ivb.vat8)} | 10%: ${formatNumberPlain(ivb.vat10)}` : `VAT ${ivb.rate}%`}
                                </div>
                              </td>
                              <td className="px-3 py-2.5 text-slate-600">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span>{imp.fileName || (imp.driveUrl ? 'Tài liệu Drive' : '---')}</span>
                                  {imp.driveUrl && (
                                    <a
                                      href={normalizeDriveUrl(imp.driveUrl)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[10px] font-bold"
                                    >
                                      <ExternalLink size={10} /> Mở Drive
                                    </a>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-2.5 text-slate-600">{imp.note || '---'}</td>
                              {editable && (
                                <td className="px-3 py-2.5 text-center print:hidden">
                                  <div className="inline-flex gap-1">
                                    <button
                                      onClick={() => setImportModal({ open: true, data: imp })}
                                      className="p-1 text-slate-500 hover:text-amber-600"
                                    >
                                      <Edit size={13} />
                                    </button>
                                    <button
                                      onClick={() => handleDeleteImport(imp.id)}
                                      className="p-1 text-slate-500 hover:text-red-600"
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  </div>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                        {(activeContract.imports || []).length === 0 && (
                          <tr>
                            <td colSpan={editable ? 8 : 7} className="text-center py-6 text-slate-400">
                              Chưa có đợt nhập vật tư nào được ghi nhận.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Section: Giao hồ sơ quyết toán */}
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                      <FolderCheck size={16} className="text-purple-600" />
                      <span>Thông tin Giao hồ sơ quyết toán</span>
                    </h3>
                    {editable && !activeContract.settlement && (
                      <button
                        onClick={() => setSettlementModal({
                          open: true,
                          data: { date: getToday(), fileName: '', driveUrl: '', note: '' }
                        })}
                        className="flex items-center gap-1 bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold px-3 py-1.5 rounded-xl transition-colors print:hidden"
                      >
                        <CheckSquare size={14} /> Giao hồ sơ quyết toán
                      </button>
                    )}
                  </div>

                  {activeContract.settlement ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="text-[11px] text-slate-600 font-bold uppercase bg-slate-50 border-b border-slate-200">
                          <tr>
                            <th className="px-3 py-2.5 w-12">STT</th>
                            <th className="px-3 py-2.5">Ngày giao hồ sơ</th>
                            <th className="px-3 py-2.5">File đính kèm</th>
                            <th className="px-3 py-2.5">Ghi chú</th>
                            {editable && <th className="px-3 py-2.5 text-center print:hidden">Thao tác</th>}
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td className="px-3 py-2.5 text-slate-500">1</td>
                            <td className="px-3 py-2.5 font-semibold text-purple-700">{formatDate(activeContract.settlement.date)}</td>
                            <td className="px-3 py-2.5 text-slate-700">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span>{activeContract.settlement.fileName || (activeContract.settlement.driveUrl ? 'Hồ sơ quyết toán Drive' : '---')}</span>
                                {activeContract.settlement.driveUrl && (
                                  <a
                                    href={normalizeDriveUrl(activeContract.settlement.driveUrl)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-[10px] font-bold"
                                  >
                                    <ExternalLink size={10} /> Mở Drive
                                  </a>
                                )}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-slate-600">{activeContract.settlement.note || '---'}</td>
                            {editable && (
                              <td className="px-3 py-2.5 text-center print:hidden">
                                <div className="inline-flex gap-1">
                                  <button
                                    onClick={() => setSettlementModal({ open: true, data: activeContract.settlement })}
                                    className="p-1 text-slate-500 hover:text-amber-600"
                                  >
                                    <Edit size={13} />
                                  </button>
                                  <button
                                    onClick={handleDeleteSettlement}
                                    className="p-1 text-slate-500 hover:text-red-600"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="text-xs text-slate-400 py-4 text-center bg-slate-50 rounded-xl border border-slate-200">
                      Hợp đồng chưa thực hiện giao hồ sơ quyết toán.
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* VIEW: ORDERS LIST */}
          {view === 'orders' && (
            <div className="flex flex-col h-full max-w-7xl mx-auto space-y-3">
              <div className="bg-white border border-slate-200 rounded-2xl p-3 flex flex-col lg:flex-row gap-2.5 justify-between items-stretch lg:items-center shadow-2xs">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <div className="relative flex-1 min-w-[200px] max-w-xs">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={orderSearchQuery}
                      onChange={(e) => setOrderSearchQuery(e.target.value)}
                      placeholder="Tìm số đơn hàng, số CV, số QĐ..."
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Filter size={14} className="text-slate-400" />
                    <select
                      value={orderStageFilter}
                      onChange={(e) => setOrderStageFilter(e.target.value)}
                      className="bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs text-slate-800 focus:bg-white focus:outline-none focus:border-blue-500"
                    >
                      <option value="ALL">Tất cả giai đoạn ({visibleOrders.length})</option>
                      <option value="NEW">⚪ Mới tiếp nhận (CV/ĐH)</option>
                      <option value="TMTK">🟠 Đang làm TMTK</option>
                      <option value="ESTIMATED">🟡 Đã lập Dự toán</option>
                      <option value="DECISION_MADE">🔵 Đã có Quyết định</option>
                      <option value="INVITED">🔵 Đã phát hành Thư mời</option>
                      <option value="OPENED">🟢 Đã mở thầu/chào giá</option>
                      <option value="SUPPLIER_SELECTED">🟢 Đã có QĐ LC NCC</option>
                      <option value="CONTRACTED">🟣 Đã ký Hợp đồng</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-slate-600">
                    <span>Từ:</span>
                    <input
                      type="date"
                      value={orderDateFrom}
                      onChange={(e) => setOrderDateFrom(e.target.value)}
                      className="bg-slate-50 border border-slate-300 rounded-xl px-2 py-1 text-xs text-slate-800"
                    />
                    <span>Đến:</span>
                    <input
                      type="date"
                      value={orderDateTo}
                      onChange={(e) => setOrderDateTo(e.target.value)}
                      className="bg-slate-50 border border-slate-300 rounded-xl px-2 py-1 text-xs text-slate-800"
                    />
                    {(orderDateFrom || orderDateTo || orderSearchQuery || orderStageFilter !== 'ALL') && (
                      <button
                        onClick={() => { setOrderDateFrom(''); setOrderDateTo(''); setOrderSearchQuery(''); setOrderStageFilter('ALL'); }}
                        className="text-[11px] font-medium text-rose-600 hover:underline px-1"
                      >
                        Xóa lọc
                      </button>
                    )}
                  </div>
                </div>

                <div className="text-[11px] text-slate-500 font-medium">
                  {currentUser?.role === 'ADMIN' ? 'Quyền Quản lý: Xem toàn bộ đơn hàng' : 'Quyền Nhân viên: Chỉ xem đơn hàng do bạn tạo'}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex-1 flex flex-col min-h-0 shadow-2xs">
                <div className="overflow-y-auto flex-1">
                  <table className="w-full text-[12px] text-left table-fixed">
                    <thead className="text-[11px] text-slate-600 font-bold uppercase bg-slate-50 sticky top-0 z-10 border-b border-slate-200">
                      <tr>
                        <th className="px-3 py-2.5 w-11">STT</th>
                        <th
                          className="px-3 py-2.5 w-32 cursor-pointer hover:text-blue-600"
                          onClick={() => setOrderSortConfig(p => ({ key: 'orderNumber', direction: p.key === 'orderNumber' && p.direction === 'asc' ? 'desc' : 'asc' }))}
                        >
                          <div className="flex items-center gap-1">Số Đơn Hàng <ArrowUpDown size={11} /></div>
                        </th>
                        <th
                          className="px-3 py-2.5 w-28 cursor-pointer hover:text-blue-600"
                          onClick={() => setOrderSortConfig(p => ({ key: 'orderDate', direction: p.key === 'orderDate' && p.direction === 'asc' ? 'desc' : 'asc' }))}
                        >
                          <div className="flex items-center gap-1">Ngày ĐH <ArrowUpDown size={11} /></div>
                        </th>
                        <th className="px-3 py-2.5">Thông tin văn bản &amp; Tiến độ</th>
                        <th className="px-3 py-2.5 w-44">Giai đoạn hiện tại</th>
                        <th className="px-3 py-2.5 w-28 hidden md:table-cell">Người tạo</th>
                        <th className="px-3 py-2.5 text-center w-20">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredOrders.map((order, idx) => {
                        const stage = calculateOrderStage(order);
                        const progressPct = Math.round((stage.step / 7) * 100);
                        const orderRounds = getNormalizedOrderRounds(order);
                        const invList = orderRounds.map(r => r.invitationNumber).filter(Boolean).join(', ') || order.invitationNumber || '---';
                        const hdList = orderRounds.flatMap(r => r.contracts || []).map(c => c.contractNumber).filter(Boolean).join(', ');
                        return (
                          <tr
                            key={order.id}
                            onClick={() => { setActiveOrderId(order.id); setView('order_detail'); }}
                            className="hover:bg-blue-50/40 transition-colors cursor-pointer"
                          >
                            <td className="px-3 py-2.5 text-slate-500">{idx + 1}</td>
                            <td className="px-3 py-2.5 font-mono font-bold text-blue-600 truncate" title={order.orderNumber}>
                              <div>{order.orderNumber || '---'}</div>
                              {orderRounds.length > 1 && (
                                <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[9px] font-sans font-bold">
                                  {orderRounds.length} đợt chào giá
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-slate-700">{formatDate(order.orderDate)}</td>
                            <td className="px-3 py-2.5 pr-3 truncate">
                              <div className="text-[11px] text-slate-600 truncate">
                                CV: <span className="font-mono font-semibold text-slate-800">{order.cvNumber || '---'}</span> • QĐ: <span className="font-mono font-semibold text-slate-800">{order.decisionNumber || '---'}</span> • Thư mời: <span className="font-mono font-semibold text-slate-800">{invList}</span>
                              </div>
                              {hdList && (
                                <div className="text-[10px] text-purple-700 font-mono font-semibold truncate mt-0.5">
                                  HĐ đã ký: {hdList}
                                </div>
                              )}
                              <div className="flex items-center gap-2 mt-1.5">
                                <div className="flex-1 bg-slate-200 rounded-full h-1.5 overflow-hidden">
                                  <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${progressPct}%` }} />
                                </div>
                                <span className="text-[10px] text-slate-500 font-mono font-semibold">{stage.step}/7 mốc</span>
                              </div>
                            </td>
                            <td className="px-3 py-2.5 truncate">
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${stage.color}`}>
                                <span>{stage.icon}</span>
                                <span className="truncate">{stage.label}</span>
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-[11px] text-slate-500 truncate hidden md:table-cell">
                              {order.createdByName || '---'}
                            </td>
                            <td className="px-3 py-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                              <div className="inline-flex items-center gap-1">
                                {canEditOrder(order) && (
                                  <button
                                    onClick={() => openOrderFormModal(order)}
                                    className="p-1.5 text-slate-500 hover:text-amber-600 bg-slate-50 rounded-lg border border-slate-200"
                                    title="Chỉnh sửa"
                                  >
                                    <Edit size={13} />
                                  </button>
                                )}
                                <button
                                  onClick={() => { setActiveOrderId(order.id); setView('order_detail'); }}
                                  className="p-1.5 text-slate-500 hover:text-blue-600 bg-slate-50 rounded-lg border border-slate-200"
                                  title="Xem chi tiết"
                                >
                                  <Eye size={13} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {filteredOrders.length === 0 && (
                        <tr>
                          <td colSpan={7} className="text-center py-12 text-slate-400 text-xs">
                            Chưa có đơn hàng nào hoặc không tìm thấy kết quả phù hợp. Nhấn "+ Thêm đơn hàng" để bắt đầu.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* VIEW: ORDER DETAIL */}
          {view === 'order_detail' && activeOrder && (() => {
            const stage = calculateOrderStage(activeOrder);
            const orderRounds = getNormalizedOrderRounds(activeOrder);
            const baseMilestones = [
              { title: '1. Công văn & Đơn hàng', done: !!(activeOrder.cvDate || activeOrder.orderDate), items: [`Số CV: ${activeOrder.cvNumber || '---'} (${formatDate(activeOrder.cvDate)})`, `Số ĐH: ${activeOrder.orderNumber || '---'} (${formatDate(activeOrder.orderDate)})`, `Ngày hết hạn giao hàng: ${formatDate(activeOrder.deliveryDate)}`] },
              { title: '2. Thư mời tham khảo (TMTK)', done: !!(activeOrder.tmtkDate || activeOrder.tmtkExpiryDate), items: [`Ngày TMTK: ${formatDate(activeOrder.tmtkDate)}`, `Hết hạn TMTK: ${formatDate(activeOrder.tmtkExpiryDate)}`] },
              { title: '3. Dự toán', done: !!activeOrder.estimateDate, items: [`Ngày Dự toán: ${formatDate(activeOrder.estimateDate)}`] },
              { title: '4. Quyết định phê duyệt', done: !!(activeOrder.decisionNumber || activeOrder.decisionDate), items: [`Số QĐ: ${activeOrder.decisionNumber || '---'}`, `Ngày QĐ: ${formatDate(activeOrder.decisionDate)}`] }
            ];

            return (
              <div className="max-w-5xl mx-auto space-y-4 pb-8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    onClick={() => setView('orders')}
                    className="flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 px-3 py-1.5 rounded-xl shadow-2xs"
                  >
                    <ChevronLeft size={15} /> Quay lại danh sách đơn hàng
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    {canEditOrder(activeOrder) && (
                      <>
                        <button
                          onClick={() => openOrderFormModal(activeOrder)}
                          className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-3 py-1.5 rounded-xl"
                        >
                          <Edit size={14} /> Chỉnh sửa / Thêm đợt chào giá
                        </button>
                        <button
                          onClick={() => handleDeleteOrder(activeOrder.id)}
                          className="flex items-center gap-1.5 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 px-3 py-1.5 rounded-xl"
                        >
                          <Trash2 size={14} /> Xóa đơn hàng
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-sm font-bold bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-0.5 rounded-lg">
                          ĐH: {activeOrder.orderNumber || 'Chưa có số'}
                        </span>
                        <span className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-semibold border ${stage.color}`}>
                          <span>{stage.icon}</span>
                          <span>{stage.label}</span>
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-2">
                        Người tạo: <strong className="text-slate-800">{activeOrder.createdByName}</strong> • Thời gian tạo: <span className="text-slate-700">{activeOrder.createdAt}</span> • Cập nhật lần cuối: <span className="text-slate-700">{activeOrder.updatedAt}</span>
                      </p>
                    </div>
                  </div>

                  {/* Giai đoạn chung 1 -> 4 */}
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-3 flex items-center gap-1.5">
                      <Calendar size={14} className="text-blue-600" /> Giai đoạn chuẩn bị chung (Mốc 1 → 4)
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {baseMilestones.map((m, i) => (
                        <div key={i} className={`p-3 rounded-xl border ${m.done ? 'bg-emerald-50/70 border-emerald-200' : 'bg-slate-50 border-slate-200'}`}>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className={`text-xs font-bold ${m.done ? 'text-emerald-700' : 'text-slate-500'}`}>{m.title}</span>
                            {m.done ? <CheckCircle2 size={14} className="text-emerald-600" /> : <Clock size={14} className="text-slate-400" />}
                          </div>
                          <ul className="space-y-1 text-[11px] text-slate-700">
                            {m.items.map((it, idx) => <li key={idx}>{it}</li>)}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Giai đoạn tách đợt chào giá & nhiều hợp đồng trúng thầu (Mốc 5 -> 7) */}
                  <div className="pt-2 border-t border-slate-200">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                        <FileText size={14} className="text-purple-600" /> Các đợt Chào giá, Lựa chọn NCC &amp; Hợp đồng ({orderRounds.length} đợt)
                      </h3>
                      {canEditOrder(activeOrder) && (
                        <button
                          onClick={() => openOrderFormModal(activeOrder)}
                          className="text-xs font-semibold text-blue-700 hover:underline"
                        >
                          + Thêm đợt chào lại / bổ sung HĐ
                        </button>
                      )}
                    </div>

                    {orderRounds.length === 0 ? (
                      <div className="text-xs text-slate-400 py-4 text-center bg-slate-50 rounded-xl border border-slate-200">
                        Chưa phát hành thư mời chào giá cho đơn hàng này.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {orderRounds.map((round, rIdx) => {
                          const rContracts = round.contracts || [];
                          return (
                            <div key={round.id || rIdx} className="p-4 rounded-2xl border border-blue-200 bg-blue-50/30 space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-200/70 pb-2">
                                <div>
                                  <span className="text-xs font-extrabold text-blue-900">{round.roundName || `Đợt ${rIdx + 1}`}</span>
                                  {round.itemsNote && (
                                    <span className="ml-2 text-[11px] text-slate-600 italic">({round.itemsNote})</span>
                                  )}
                                </div>
                                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white border border-blue-200 text-blue-700">
                                  {rContracts.length > 0 ? `Đã ký ${rContracts.length} Hợp đồng` : 'Đang xử lý chào giá'}
                                </span>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                                <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block font-semibold">5. Thư mời chào giá</span>
                                  <span className="font-mono font-bold text-slate-800">{round.invitationNumber || '---'}</span>
                                  <span className="text-[11px] text-slate-500 block">Ngày TM: {formatDate(round.invitationDate)}</span>
                                </div>
                                <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block font-semibold">Mở thầu / Chào giá</span>
                                  <span className="font-bold text-slate-800">{formatDate(round.openingDate)}</span>
                                </div>
                                <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block font-semibold">6. QĐ Lựa chọn NCC</span>
                                  <span className="font-mono font-bold text-emerald-700">{round.supplierDecisionNumber || '---'}</span>
                                  <span className="text-[11px] text-slate-500 block">Ngày QĐ: {formatDate(round.supplierDecisionDate)}</span>
                                </div>
                              </div>

                              {/* Danh sách các Hợp đồng của đợt này */}
                              <div className="space-y-1.5">
                                <div className="text-[11px] font-bold text-slate-700">
                                  7. Danh sách Hợp đồng trúng thầu của {round.roundName || `Đợt ${rIdx + 1}`} ({rContracts.length} HĐ):
                                </div>
                                {rContracts.length === 0 ? (
                                  <div className="text-[11px] text-slate-500 italic bg-white/80 px-3 py-2 rounded-xl border border-slate-200">
                                    Chưa có hợp đồng nào được ghi nhận ở đợt này.
                                  </div>
                                ) : (
                                  <div className="space-y-1.5">
                                    {rContracts.map((rc, cIdx) => {
                                      const formattedHd = rc.contractNumber ? formatContractCode(rc.contractNumber) : 'Chưa nhập số HĐ';
                                      const matchedSysContract = contracts.find(
                                        c => rc.contractNumber && formatContractCode(c.code) === formattedHd
                                      );
                                      return (
                                        <div key={rc.id || cIdx} className="bg-white p-2.5 rounded-xl border border-purple-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                                          <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                              <span className="font-mono font-bold text-purple-700">{formattedHd}</span>
                                              <span className="text-[11px] text-slate-500">• Ngày ký: <strong>{formatDate(rc.contractDate)}</strong></span>
                                            </div>
                                            {rc.partner && (
                                              <div className="text-[11px] text-slate-700 mt-0.5 truncate">
                                                NCC trúng thầu: <strong>{rc.partner}</strong>
                                              </div>
                                            )}
                                          </div>
                                          <div>
                                            {matchedSysContract ? (
                                              <button
                                                type="button"
                                                onClick={() => { setActiveContractId(matchedSysContract.id); setView('detail'); }}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-bold"
                                              >
                                                <Eye size={12} /> Mở Hợp đồng
                                              </button>
                                            ) : (
                                              <button
                                                type="button"
                                                onClick={() => handleCreateContractFromOrder(activeOrder, rc, round)}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-bold"
                                              >
                                                <Plus size={12} /> Tạo Hợp đồng này
                                              </button>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
                  <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-3">
                    <History size={16} className="text-blue-600" />
                    <span>Lịch sử cập nhật &amp; thay đổi thông tin đơn hàng</span>
                  </h3>
                  <div className="space-y-2 text-xs">
                    {(activeOrder.history || []).map((h) => (
                      <div key={h.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-blue-700">{h.userName}</span> — <span className="font-semibold text-slate-800">{h.action}</span>
                          <p className="text-[11px] text-slate-600 mt-1">{h.details}</p>
                        </div>
                        <span className="text-[11px] text-slate-400 shrink-0">{h.timestamp}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* VIEW 4: USER MANAGEMENT & PASSWORD VIEWER (ADMIN ONLY) */}
          {view === 'users' && currentUser?.role === 'ADMIN' && (
            <div className="max-w-5xl mx-auto bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-800">Danh sách Tài khoản &amp; Phân quyền</h2>
                  <p className="text-xs text-slate-500">Quản trị viên có thể xem toàn bộ mật khẩu, tạo tài khoản mới và cấp lại mật khẩu cho nhân viên.</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const allVisible = users.every(u => visiblePasswords[u.id]);
                      if (allVisible) {
                        setVisiblePasswords({});
                      } else {
                        const next = {};
                        users.forEach(u => { next[u.id] = true; });
                        setVisiblePasswords(next);
                      }
                    }}
                    className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 text-xs font-semibold px-3 py-1.5 rounded-xl"
                  >
                    {users.every(u => visiblePasswords[u.id]) ? <EyeOff size={14} /> : <Eye size={14} />}
                    <span>{users.every(u => visiblePasswords[u.id]) ? 'Ẩn tất cả MK' : 'Hiện tất cả MK'}</span>
                  </button>
                  <button
                    onClick={() => {
                      setModalShowPassword(false);
                      setUserModal({ open: true, data: { username: '', password: '', fullName: '', role: 'STAFF' } });
                    }}
                    className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-3 py-1.5 rounded-xl"
                  >
                    <Plus size={14} /> Thêm nhân viên
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="text-[11px] text-slate-600 font-bold uppercase bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Tên đăng nhập</th>
                      <th className="px-4 py-2.5">Mật khẩu</th>
                      <th className="px-4 py-2.5">Họ và tên</th>
                      <th className="px-4 py-2.5">Vai trò</th>
                      <th className="px-4 py-2.5">Số HĐ được giao</th>
                      <th className="px-4 py-2.5 text-center">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map(u => {
                      const assignedCount = contracts.filter(c => c.assignedTo === u.id).length;
                      const isPassVisible = !!visiblePasswords[u.id];
                      return (
                        <tr key={u.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-mono font-semibold text-blue-600">{u.username}</td>
                          <td className="px-4 py-3">
                            <div className="inline-flex items-center gap-2 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-lg">
                              <span className="font-mono font-semibold text-amber-700">
                                {isPassVisible ? (u.password || '---') : '••••••••'}
                              </span>
                              <button
                                onClick={() => setVisiblePasswords(prev => ({ ...prev, [u.id]: !prev[u.id] }))}
                                className="text-slate-400 hover:text-slate-700"
                                title={isPassVisible ? 'Ẩn mật khẩu' : 'Xem mật khẩu'}
                              >
                                {isPassVisible ? <EyeOff size={13} /> : <Eye size={13} />}
                              </button>
                            </div>
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-800">{u.fullName}</td>
                          <td className="px-4 py-3">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                              u.role === 'ADMIN' ? 'bg-purple-50 text-purple-700 border-purple-200' : 'bg-slate-100 text-slate-700 border-slate-200'
                            }`}>
                              {u.role === 'ADMIN' ? 'Quản trị viên (Admin)' : 'Nhân viên'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-slate-600">{assignedCount} hợp đồng</td>
                          <td className="px-4 py-3 text-center">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                onClick={() => setPasswordModal({
                                  open: true,
                                  targetUser: u,
                                  oldPassword: '',
                                  newPassword: '',
                                  confirmPassword: ''
                                })}
                                className="p-1.5 text-slate-500 hover:text-amber-600 bg-slate-50 rounded-lg border border-slate-200"
                                title="Đổi mật khẩu tài khoản này"
                              >
                                <KeyRound size={13} />
                              </button>
                              <button
                                onClick={() => {
                                  setModalShowPassword(false);
                                  setUserModal({ open: true, data: { ...u } });
                                }}
                                className="p-1.5 text-slate-500 hover:text-blue-600 bg-slate-50 rounded-lg border border-slate-200"
                                title="Sửa thông tin"
                              >
                                <Edit size={13} />
                              </button>
                              {u.username !== 'admin' && (
                                <button
                                  onClick={() => {
                                    setUsers(prev => prev.filter(item => item.id !== u.id));
                                    showToast('Đã xóa tài khoản!', 'info');
                                  }}
                                  className="p-1.5 text-slate-500 hover:text-red-600 bg-slate-50 rounded-lg border border-slate-200"
                                  title="Xóa tài khoản"
                                >
                                  <Trash2 size={13} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* VIEW 5: QUẢN LÝ GIAO VIỆC */}
          {view === 'tasks' && !activeTask && (
            <div className="max-w-7xl mx-auto space-y-3">
              <div className="bg-white border border-slate-200 rounded-2xl p-3 flex flex-col lg:flex-row gap-2.5 justify-between items-stretch lg:items-center shadow-2xs">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  {currentUser?.role === 'ADMIN' && (
                    <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
                      <button
                        onClick={() => setTaskTab('ALL')}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${taskTab === 'ALL' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'}`}
                      >
                        Tất cả việc đã giao
                      </button>
                      <button
                        onClick={() => setTaskTab('MY_TASKS')}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${taskTab === 'MY_TASKS' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'}`}
                      >
                        Công việc được giao cho tôi
                      </button>
                    </div>
                  )}

                  <div className="relative flex-1 min-w-[200px] max-w-xs">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={taskSearchQuery}
                      onChange={(e) => setTaskSearchQuery(e.target.value)}
                      placeholder="Tìm tiêu đề, nội dung, nhân viên..."
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Filter size={14} className="text-slate-400" />
                    <select
                      value={taskStatusFilter}
                      onChange={(e) => setTaskStatusFilter(e.target.value)}
                      className="bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs text-slate-800 focus:bg-white focus:outline-none focus:border-blue-500"
                    >
                      <option value="ALL">Tất cả trạng thái ({taskStats.ALL})</option>
                      <option value="IN_PROGRESS">⚙️ Đang thực hiện ({taskStats.IN_PROGRESS})</option>
                      <option value="PENDING_APPROVAL">⏳ Chờ duyệt ({taskStats.PENDING_APPROVAL})</option>
                      <option value="REVISION_REQUESTED">↩️ Yêu cầu làm lại ({taskStats.REVISION_REQUESTED})</option>
                      <option value="OVERDUE">🚨 Quá hạn ({taskStats.OVERDUE})</option>
                      <option value="COMPLETED">🏆 Hoàn thành ({taskStats.COMPLETED})</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="text-[11px] text-slate-600 font-bold uppercase bg-slate-50 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3 w-12">STT</th>
                        <th className="px-4 py-3">Tiêu đề công việc</th>
                        <th className="px-4 py-3">Nhân viên thực hiện</th>
                        <th className="px-4 py-3 w-36">Thời hạn</th>
                        <th className="px-4 py-3 w-36">Ngày hoàn thành</th>
                        <th className="px-4 py-3 w-40">Trạng thái</th>
                        <th className="px-4 py-3 text-center w-20">Chi tiết</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredTasks.map((task, idx) => {
                        const overallKey = getEffectiveTaskStatus(task);
                        const meta = TASK_STATUS_META[overallKey] || TASK_STATUS_META.IN_PROGRESS;
                        const activeSubs = (task.subtasks || []).filter(s => s.status !== 'TRANSFERRED');
                        const completedDates = activeSubs.map(s => s.completedDate).filter(Boolean).sort();
                        const latestCompletedDate = completedDates.length > 0 ? completedDates[completedDates.length - 1] : '';
                        const isOverdue = overallKey === 'OVERDUE';

                        return (
                          <tr
                            key={task.id}
                            onClick={() => setActiveTaskId(task.id)}
                            className="hover:bg-blue-50/40 transition-colors cursor-pointer"
                          >
                            <td className="px-4 py-3 text-slate-500">{idx + 1}</td>
                            <td className="px-4 py-3">
                              <div className="font-bold text-slate-800">{task.title}</div>
                              <div className="text-[11px] text-slate-500 truncate max-w-md mt-0.5">{task.description}</div>
                            </td>
                            <td className="px-4 py-3 text-slate-700 font-medium">
                              {activeSubs.map(s => s.assigneeName).join(', ') || '---'}
                            </td>
                            <td className="px-4 py-3">
                              <div className="text-[11px] text-slate-500">Từ: {formatDate(task.startDate)}</div>
                              <div className={`font-semibold ${isOverdue ? 'text-red-600' : 'text-slate-800'}`}>
                                Hạn: {formatDate(task.dueDate)}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-emerald-600 font-semibold">
                              {latestCompletedDate ? formatDate(latestCompletedDate) : '---'}
                            </td>
                            <td className="px-4 py-3">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${meta.color}`}>
                                <span>{meta.icon}</span>
                                <span>{meta.label}</span>
                              </span>
                            </td>
                            <td className="px-4 py-3 text-center" onClick={(e) => e.stopPropagation()}>
                              <button
                                onClick={() => setActiveTaskId(task.id)}
                                className="p-1.5 text-slate-500 hover:text-blue-600 bg-slate-50 rounded-lg border border-slate-200"
                                title="Mở chi tiết & xử lý"
                              >
                                <Eye size={14} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      {filteredTasks.length === 0 && (
                        <tr>
                          <td colSpan={7} className="text-center py-12 text-slate-400 text-xs">
                            Chưa có công việc nào phù hợp. Nhấn <strong>"+ {currentUser?.role === 'ADMIN' ? 'Giao việc' : 'Đặt nhắc nhở'}"</strong> ở góc trên bên phải để thêm việc mới.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* VIEW 5B: CHI TIẾT CÔNG VIỆC */}
          {view === 'tasks' && activeTask && (() => {
            const overallKey = getEffectiveTaskStatus(activeTask);
            const overallMeta = TASK_STATUS_META[overallKey] || TASK_STATUS_META.IN_PROGRESS;
            const isAdmin = currentUser?.role === 'ADMIN';

            return (
              <div className="max-w-5xl mx-auto space-y-4 pb-8">
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => setActiveTaskId(null)}
                    className="flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 px-3 py-1.5 rounded-xl shadow-2xs"
                  >
                    <ChevronLeft size={15} /> Quay lại danh sách giao việc
                  </button>

                  {isAdmin && (
                    <button
                      onClick={() => setConfirmDialog({
                        title: 'Xóa công việc',
                        message: 'Bạn có chắc chắn muốn xóa toàn bộ công việc và lịch sử xử lý này?',
                        onConfirm: () => {
                          setTasks(prev => prev.filter(t => t.id !== activeTask.id));
                          setActiveTaskId(null);
                          setConfirmDialog(null);
                          showToast('Đã xóa công việc!', 'info');
                        }
                      })}
                      className="flex items-center gap-1.5 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 px-3 py-1.5 rounded-xl"
                    >
                      <Trash2 size={14} /> Xóa công việc
                    </button>
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                    <div>
                      <span className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-semibold border ${overallMeta.color}`}>
                        <span>{overallMeta.icon}</span>
                        <span>Trạng thái tổng thể: {overallMeta.label}</span>
                      </span>
                      <h2 className="text-lg font-bold text-slate-900 mt-2">{activeTask.title}</h2>
                    </div>
                    <div className="text-xs text-slate-500 text-right">
                      <div>Người giao: <strong className="text-slate-800">{activeTask.createdByName}</strong></div>
                      <div className="mt-1">Thời hạn: <strong className="text-amber-700">{formatDate(activeTask.startDate)} → {formatDate(activeTask.dueDate)}</strong></div>
                    </div>
                  </div>
                  <div className="text-xs text-slate-700 bg-slate-50 p-3.5 rounded-xl border border-slate-200 leading-relaxed whitespace-pre-line">
                    {activeTask.description || 'Không có mô tả chi tiết.'}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-2xs">
                  <h3 className="text-sm font-bold text-slate-800">Phân công thực hiện &amp; Kết quả từng nhân viên</h3>
                  <div className="space-y-3">
                    {(activeTask.subtasks || []).map(st => {
                      const effKey = getEffectiveSubtaskStatus(st, activeTask.dueDate);
                      const stMeta = TASK_STATUS_META[effKey] || TASK_STATUS_META.IN_PROGRESS;
                      const isMySubtask = st.assigneeId === currentUser?.id;
                      const isTransferred = st.status === 'TRANSFERRED';

                      return (
                        <div key={st.id} className={`p-4 rounded-xl border ${isTransferred ? 'bg-slate-50 border-slate-200 opacity-70' : 'bg-slate-50/60 border-slate-200'}`}>
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-sm text-slate-900">{st.assigneeName}</span>
                                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${stMeta.color}`}>
                                  <span>{stMeta.icon}</span>
                                  <span>{stMeta.label}</span>
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 mt-1">
                                Ngày hoàn thành: <strong className="text-emerald-700">{st.completedDate ? formatDate(st.completedDate) : 'Chưa hoàn thành'}</strong> • Cập nhật lần cuối: {st.updatedAt}
                              </div>
                            </div>

                            {!isTransferred && isMySubtask && st.status !== 'APPROVED' && (
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  onClick={() => setSubtaskUpdateModal({
                                    open: true,
                                    taskId: activeTask.id,
                                    subtask: { ...st, completedDate: st.completedDate || getToday() }
                                  })}
                                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
                                >
                                  <Send size={13} /> Cập nhật / Gửi kết quả
                                </button>
                              </div>
                            )}

                            {!isTransferred && isAdmin && (
                              <div className="flex flex-wrap items-center gap-2">
                                {st.status !== 'APPROVED' && (
                                  <>
                                    <button
                                      onClick={() => setReviewModal({
                                        open: true,
                                        taskId: activeTask.id,
                                        subtask: st,
                                        action: 'APPROVED',
                                        note: ''
                                      })}
                                      className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                                    >
                                      <Check size={13} /> Duyệt
                                    </button>
                                    <button
                                      onClick={() => setReviewModal({
                                        open: true,
                                        taskId: activeTask.id,
                                        subtask: st,
                                        action: 'REVISION_REQUESTED',
                                        note: ''
                                      })}
                                      className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 text-xs font-semibold"
                                    >
                                      <RotateCcw size={13} /> Yêu cầu làm lại
                                    </button>
                                    <button
                                      onClick={() => setTransferModal({
                                        open: true,
                                        taskId: activeTask.id,
                                        subtask: st,
                                        toUserId: '',
                                        reason: ''
                                      })}
                                      className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-semibold"
                                    >
                                      <RefreshCw size={13} /> Chuyển giao
                                    </button>
                                  </>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Hiển thị kết quả báo cáo & đính kèm */}
                          {(st.resultNote || st.fileName || st.driveUrl || st.reviewNote || isTransferred) && (
                            <div className="mt-3 pt-2.5 border-t border-slate-200 space-y-1.5 text-xs">
                              {st.resultNote && (
                                <div className="text-slate-700"><strong className="text-slate-500">Báo cáo kết quả:</strong> {st.resultNote}</div>
                              )}
                              {(st.fileName || st.driveUrl) && (
                                <div className="text-blue-600 font-medium flex flex-wrap items-center gap-2">
                                  <span className="inline-flex items-center gap-1.5">
                                    <Paperclip size={13} /> <span>Tài liệu đính kèm: {st.fileName || 'Tài liệu Google Drive'}</span>
                                  </span>
                                  {st.driveUrl && (
                                    <a
                                      href={normalizeDriveUrl(st.driveUrl)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[10px] font-bold"
                                    >
                                      <ExternalLink size={10} /> Mở trên Google Drive
                                    </a>
                                  )}
                                </div>
                              )}
                              {st.reviewNote && (
                                <div className={st.status === 'APPROVED' ? 'text-emerald-700 font-medium' : 'text-orange-700 font-medium'}>
                                  <strong>Phản hồi của quản lý:</strong> {st.reviewNote}
                                </div>
                              )}
                              {isTransferred && (
                                <div className="text-slate-500 italic">
                                  Đã chuyển giao cho <strong>{st.transferredToName}</strong> {st.transferReason ? `— Lý do: ${st.transferReason}` : ''}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
                  <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-3">
                    <History size={16} className="text-blue-600" />
                    <span>Lịch sử xử lý &amp; Chuyển giao</span>
                  </h3>
                  <div className="space-y-2 text-xs">
                    {(activeTask.history || []).map(h => (
                      <div key={h.id} className="flex items-start justify-between gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                        <div>
                          <span className="font-bold text-blue-700">{h.actor}</span>: <span className="text-slate-700">{h.action}</span>
                        </div>
                        <span className="text-[11px] text-slate-400 shrink-0">{h.at}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })()}
        </main>
      </div>

      {/* MODAL IN HỢP ĐỒNG / GIẤY XÁC NHẬN QUYẾT TOÁN HỢP ĐỒNG (KHỔ A4) */}
      {settlementPrintModal.open && settlementPrintModal.contract && (() => {
        const c = settlementPrintModal.contract;
        const displayCode = formatContractCode(c.code);
        const effMeta = getContractEffectiveMeta(c);
        const cVat = getVatBreakdown(c);
        const contractGrandTotalWithAppendices = cVat.grandTotal + effMeta.totalAdjustValue;
        const importsList = c.imports || [];

        let execBase = 0;
        let execVat8 = 0;
        let execVat10 = 0;
        let execVatTotal = 0;

        importsList.forEach(imp => {
          const ivb = getVatBreakdown(imp);
          execBase += ivb.base;
          execVatTotal += ivb.totalVat;
          if (ivb.rate === 'MIXED') {
            execVat8 += ivb.vat8;
            execVat10 += ivb.vat10;
          } else if (ivb.rate === '8') {
            execVat8 += ivb.totalVat;
          } else if (ivb.rate === '10') {
            execVat10 += ivb.totalVat;
          }
        });

        const execGrandTotal = execBase + execVatTotal;
        const lastImportDate = importsList.length > 0
          ? importsList.map(i => i.date).filter(Boolean).sort().slice(-1)[0]
          : '';
        const isCustomInvoice = settlementPrintModal.selectedImportId === 'CUSTOM';
        const selectedImp = !isCustomInvoice
          ? (importsList.find(i => i.id === settlementPrintModal.selectedImportId) || importsList[importsList.length - 1] || null)
          : null;
        const effectivePayAmount = Number(settlementPrintModal.paymentAmount) || 0;

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex flex-col">
            <div className="bg-white border-b border-slate-200 px-4 md:px-6 py-3 space-y-2.5 shrink-0 print:hidden">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Printer size={16} className="text-blue-600" />
                  <span className="text-xs font-black text-slate-900">Xem trước bản in:</span>
                  <div className="inline-flex flex-wrap rounded-xl bg-slate-100 p-1 gap-1">
                    <button
                      type="button"
                      onClick={() => setSettlementPrintModal({ ...settlementPrintModal, docType: 'SETTLEMENT_CERT' })}
                      className={`px-3 py-1 rounded-lg text-xs font-bold ${
                        settlementPrintModal.docType === 'SETTLEMENT_CERT' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600'
                      }`}
                    >
                      Giấy xác nhận quyết toán HĐ
                    </button>
                    <button
                      type="button"
                      onClick={() => setSettlementPrintModal({ ...settlementPrintModal, docType: 'CONTRACT_SUMMARY' })}
                      className={`px-3 py-1 rounded-lg text-xs font-bold ${
                        settlementPrintModal.docType === 'CONTRACT_SUMMARY' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600'
                      }`}
                    >
                      Bảng kê thực hiện HĐ
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const isCustom = settlementPrintModal.selectedImportId === 'CUSTOM';
                        const imp = !isCustom
                          ? (importsList.find(i => i.id === settlementPrintModal.selectedImportId) || importsList[importsList.length - 1])
                          : null;
                        const amt = settlementPrintModal.paymentAmount !== ''
                          ? settlementPrintModal.paymentAmount
                          : (imp ? String(getVatBreakdown(imp).grandTotal) : '0');
                        setSettlementPrintModal({
                          ...settlementPrintModal,
                          docType: 'PAYMENT_REQUEST',
                          selectedImportId: isCustom ? 'CUSTOM' : (imp?.id || 'CUSTOM'),
                          paymentAmount: amt
                        });
                      }}
                      className={`px-3 py-1 rounded-lg text-xs font-bold ${
                        settlementPrintModal.docType === 'PAYMENT_REQUEST' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600'
                      }`}
                    >
                      Giấy đề nghị thanh toán
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md"
                  >
                    <Printer size={14} />{' '}
                    {settlementPrintModal.docType === 'PAYMENT_REQUEST'
                      ? 'In ngay (Khổ A5 Ngang)'
                      : 'In ngay (Khổ A4)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettlementPrintModal({ ...settlementPrintModal, open: false })}
                    className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {settlementPrintModal.docType === 'SETTLEMENT_CERT' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 pt-1 text-xs">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Phụ lục hợp đồng</label>
                    <select
                      value={settlementPrintModal.includeAppendix ? 'YES' : 'NO'}
                      onChange={(e) => setSettlementPrintModal({ ...settlementPrintModal, includeAppendix: e.target.value === 'YES' })}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-slate-800"
                    >
                      <option value="NO">Chỉ ghi căn cứ Hợp đồng</option>
                      <option value="YES">Có ghi "và phụ lục hợp đồng..."</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Ký Phòng Vật Tư</label>
                    <input
                      type="text"
                      value={settlementPrintModal.signerManager}
                      onChange={(e) => setSettlementPrintModal({ ...settlementPrintModal, signerManager: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-slate-800 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Người Lập</label>
                    <input
                      type="text"
                      value={settlementPrintModal.signerCreator}
                      onChange={(e) => setSettlementPrintModal({ ...settlementPrintModal, signerCreator: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-slate-800 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Đánh giá tiến độ giao hàng</label>
                    <input
                      type="text"
                      value={settlementPrintModal.progressComment}
                      onChange={(e) => setSettlementPrintModal({ ...settlementPrintModal, progressComment: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-slate-800"
                    />
                  </div>
                </div>
              )}

              {settlementPrintModal.docType === 'PAYMENT_REQUEST' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-1 text-xs">
                  <div className="lg:col-span-2">
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Chọn hóa đơn / đợt nhập *</label>
                    <select
                      value={isCustomInvoice ? 'CUSTOM' : (selectedImp?.id || 'CUSTOM')}
                      onChange={(e) => {
                        if (e.target.value === 'CUSTOM') {
                          const allText = importsList.map(i => `${i.invoiceNum || '---'} ngày ${formatDate(i.date)}`).join(' và ');
                          const totalAll = importsList.reduce((s, i) => s + getVatBreakdown(i).grandTotal, 0);
                          setSettlementPrintModal({
                            ...settlementPrintModal,
                            selectedImportId: 'CUSTOM',
                            customInvoiceText: settlementPrintModal.customInvoiceText || allText,
                            paymentAmount: totalAll > 0 ? String(totalAll) : settlementPrintModal.paymentAmount
                          });
                        } else {
                          const found = importsList.find(i => i.id === e.target.value);
                          setSettlementPrintModal({
                            ...settlementPrintModal,
                            selectedImportId: e.target.value,
                            paymentAmount: found ? String(getVatBreakdown(found).grandTotal) : '0'
                          });
                        }
                      }}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-slate-800 font-semibold"
                    >
                      {importsList.map((imp, idx) => (
                        <option key={imp.id} value={imp.id}>
                          Đợt {idx + 1}: HĐơn số {imp.invoiceNum || '---'} ({formatDate(imp.date)}) - {formatNumberPlain(getVatBreakdown(imp).grandTotal)} đ
                        </option>
                      ))}
                      <option value="CUSTOM">✏️ Tùy chọn (Nhập 2, 3 hóa đơn cùng lúc...)</option>
                    </select>
                  </div>

                  {isCustomInvoice && (
                    <div className="lg:col-span-2">
                      <label className="block text-[10px] font-bold text-amber-700 mb-0.5">Nhập các số hóa đơn &amp; ngày (tùy chọn)</label>
                      <input
                        type="text"
                        placeholder="VD: 222 ngày 30/11/2026 và 223 ngày 01/12/2026"
                        value={settlementPrintModal.customInvoiceText}
                        onChange={(e) => setSettlementPrintModal({ ...settlementPrintModal, customInvoiceText: e.target.value })}
                        className="w-full bg-amber-50/70 border border-amber-300 rounded-xl px-2.5 py-1.5 text-slate-900 font-semibold"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-[10px] font-bold text-blue-700 mb-0.5">Số tiền thanh toán (có thể sửa)</label>
                    <input
                      type="number"
                      min="0"
                      value={settlementPrintModal.paymentAmount}
                      onChange={(e) => setSettlementPrintModal({ ...settlementPrintModal, paymentAmount: e.target.value })}
                      className="w-full bg-blue-50/70 border border-blue-300 rounded-xl px-2.5 py-1.5 text-blue-900 font-mono font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Số TK thụ hưởng</label>
                    <input
                      type="text"
                      placeholder="VD: 8010201007595"
                      value={settlementPrintModal.paymentBankAccount}
                      onChange={(e) => setSettlementPrintModal({ ...settlementPrintModal, paymentBankAccount: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-slate-800 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Ngân hàng</label>
                    <input
                      type="text"
                      placeholder="VD: Agribank - Chi nhánh Cẩm Phả"
                      value={settlementPrintModal.paymentBankName}
                      onChange={(e) => setSettlementPrintModal({ ...settlementPrintModal, paymentBankName: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Người đề nghị</label>
                    <input
                      type="text"
                      value={settlementPrintModal.signerCreator}
                      onChange={(e) => setSettlementPrintModal({ ...settlementPrintModal, signerCreator: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-slate-800 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Phụ trách bộ phận</label>
                    <input
                      type="text"
                      value={settlementPrintModal.signerManager}
                      onChange={(e) => setSettlementPrintModal({ ...settlementPrintModal, signerManager: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-slate-800 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Kế toán trưởng</label>
                    <input
                      type="text"
                      value={settlementPrintModal.paymentChiefAccountant}
                      onChange={(e) => setSettlementPrintModal({ ...settlementPrintModal, paymentChiefAccountant: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-slate-800 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Giám đốc</label>
                    <input
                      type="text"
                      value={settlementPrintModal.paymentDirector}
                      onChange={(e) => setSettlementPrintModal({ ...settlementPrintModal, paymentDirector: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-slate-800 font-semibold"
                    />
                  </div>

                  <div className="lg:col-span-2">
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Dòng ngày tháng lập giấy đề nghị</label>
                    <input
                      type="text"
                      value={settlementPrintModal.paymentDateText}
                      onChange={(e) => setSettlementPrintModal({ ...settlementPrintModal, paymentDateText: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-slate-800"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4 md:p-8 flex justify-center">
              <div
                id="printable-settlement-area"
                style={{
                  fontFamily: '"Times New Roman", Times, serif',
                  lineHeight: settlementPrintModal.docType === 'PAYMENT_REQUEST' ? 1.25 : 1.4
                }}
                className={
                  settlementPrintModal.docType === 'PAYMENT_REQUEST'
                    ? 'w-full max-w-[210mm] min-h-[148mm] bg-white shadow-2xl pt-[8mm] pb-[8mm] pl-[12mm] pr-[10mm] text-black text-[11.5pt]'
                    : 'w-full max-w-[210mm] min-h-[297mm] bg-white shadow-2xl pt-[18mm] pb-[18mm] pl-[15mm] pr-[12mm] text-black text-[14pt]'
                }
              >
                {settlementPrintModal.docType === 'SETTLEMENT_CERT' ? (
                  <div>
                    {/* Tên loại văn bản & Trích yếu nội dung */}
                    <div className="text-center font-bold uppercase text-[15pt] tracking-wide">
                      XÁC NHẬN
                    </div>
                    <div className="text-center font-bold text-[14pt] mt-1 leading-snug">
                      Thực hiện hợp đồng số {displayCode} ngày {formatDate(c.signedAt)}
                      <br />
                      của {c.partner}
                    </div>
                    <div className="w-40 mx-auto border-b border-black mt-2 mb-5" />

                    {/* Phần căn cứ (thụt đầu dòng 1.27cm, căn đều hai bên) */}
                    <div className="space-y-1.5 text-justify">
                      <p style={{ textIndent: '1.27cm' }}>
                        {settlementPrintModal.includeAppendix
                          ? `Căn cứ Hợp đồng số ${displayCode} ngày ${formatDate(c.signedAt)} và phụ lục hợp đồng hai bên đã ký;`
                          : `Căn cứ Hợp đồng số ${displayCode} ngày ${formatDate(c.signedAt)} hai bên đã ký;`}
                      </p>
                      <p style={{ textIndent: '1.27cm' }}>
                        Căn cứ các thông báo giao hàng và biên bản kiểm nhập từng đợt giao hàng.
                      </p>
                      <p style={{ textIndent: '1.27cm' }}>
                        Phòng Vật tư xác nhận:
                      </p>
                    </div>

                    {/* Mục 1: Tiến độ giao hàng */}
                    <div className="mt-3.5 space-y-1 text-justify">
                      <p className="font-bold" style={{ textIndent: '1.27cm' }}>
                        1. Về thực hiện tiến độ giao hàng:
                      </p>
                      <p style={{ textIndent: '1.27cm' }}>
                        - Thời gian giao hàng theo hợp đồng{effMeta.effectiveExpiresAt !== c.expiresAt ? ' (và phụ lục)' : ''} đến hết ngày {formatDate(effMeta.effectiveExpiresAt)}.
                      </p>
                      <p style={{ textIndent: '1.27cm' }}>
                        - Thời gian giao hàng đợt cuối ngày {lastImportDate ? formatDate(lastImportDate) : '---'}.
                      </p>
                      <p style={{ textIndent: '1.27cm' }}>
                        - Tiến độ giao: {settlementPrintModal.progressComment}
                      </p>
                    </div>

                    {/* Mục 2: Giá trị thực hiện */}
                    <div className="mt-3.5 space-y-1">
                      <p className="font-bold" style={{ textIndent: '1.27cm' }}>
                        2. Về giá trị:
                      </p>

                      <div className="flex justify-between items-baseline" style={{ paddingLeft: '1.27cm' }}>
                        <span>- Giá trị ký hợp đồng:</span>
                        <span className="font-bold tabular-nums">{formatNumberPlain(contractGrandTotalWithAppendices)} đồng</span>
                      </div>
                      <p style={{ paddingLeft: '1.27cm' }}>Trong đó:</p>
                      <div className="flex justify-between items-baseline" style={{ paddingLeft: '1.8cm' }}>
                        <span>+ Giá trị tiền hàng:</span>
                        <span className="tabular-nums">{formatNumberPlain(effMeta.effectiveValue)} đồng</span>
                      </div>
                      {cVat.rate === 'MIXED' ? (
                        cVat.vat8 > 0 && cVat.vat10 > 0 ? (
                          <>
                            <div className="flex justify-between items-baseline" style={{ paddingLeft: '1.8cm' }}>
                              <span>+ Giá trị thuế VAT 8%:</span>
                              <span className="tabular-nums">{formatNumberPlain(cVat.vat8)} đồng</span>
                            </div>
                            <div className="flex justify-between items-baseline" style={{ paddingLeft: '1.8cm' }}>
                              <span>+ Giá trị thuế VAT 10%:</span>
                              <span className="tabular-nums">{formatNumberPlain(cVat.vat10)} đồng</span>
                            </div>
                          </>
                        ) : cVat.vat10 > 0 ? (
                          <div className="flex justify-between items-baseline" style={{ paddingLeft: '1.8cm' }}>
                            <span>+ Giá trị thuế VAT 10%:</span>
                            <span className="tabular-nums">{formatNumberPlain(cVat.vat10)} đồng</span>
                          </div>
                        ) : (
                          <div className="flex justify-between items-baseline" style={{ paddingLeft: '1.8cm' }}>
                            <span>+ Giá trị thuế VAT 8%:</span>
                            <span className="tabular-nums">{formatNumberPlain(cVat.vat8)} đồng</span>
                          </div>
                        )
                      ) : (
                        <div className="flex justify-between items-baseline" style={{ paddingLeft: '1.8cm' }}>
                          <span>+ Giá trị thuế VAT {cVat.rate}%:</span>
                          <span className="tabular-nums">{formatNumberPlain(cVat.totalVat)} đồng</span>
                        </div>
                      )}

                      <div className="flex justify-between items-baseline pt-1.5" style={{ paddingLeft: '1.27cm' }}>
                        <span>- Giá trị thực hiện hợp đồng:</span>
                        <span className="font-bold tabular-nums">{formatNumberPlain(execGrandTotal)} đồng</span>
                      </div>
                      <p style={{ paddingLeft: '1.27cm' }}>Trong đó:</p>
                      <div className="flex justify-between items-baseline" style={{ paddingLeft: '1.8cm' }}>
                        <span>+ Giá trị tiền hàng:</span>
                        <span className="tabular-nums">{formatNumberPlain(execBase)} đồng</span>
                      </div>

                      {execVat8 > 0 && execVat10 > 0 ? (
                        <>
                          <div className="flex justify-between items-baseline" style={{ paddingLeft: '1.8cm' }}>
                            <span>+ Giá trị thuế VAT 8%:</span>
                            <span className="tabular-nums">{formatNumberPlain(execVat8)} đồng</span>
                          </div>
                          <div className="flex justify-between items-baseline" style={{ paddingLeft: '1.8cm' }}>
                            <span>+ Giá trị thuế VAT 10%:</span>
                            <span className="tabular-nums">{formatNumberPlain(execVat10)} đồng</span>
                          </div>
                        </>
                      ) : execVat10 > 0 ? (
                        <div className="flex justify-between items-baseline" style={{ paddingLeft: '1.8cm' }}>
                          <span>+ Giá trị thuế VAT 10%:</span>
                          <span className="tabular-nums">{formatNumberPlain(execVat10)} đồng</span>
                        </div>
                      ) : execVat8 > 0 ? (
                        <div className="flex justify-between items-baseline" style={{ paddingLeft: '1.8cm' }}>
                          <span>+ Giá trị thuế VAT 8%:</span>
                          <span className="tabular-nums">{formatNumberPlain(execVat8)} đồng</span>
                        </div>
                      ) : (
                        <div className="flex justify-between items-baseline" style={{ paddingLeft: '1.8cm' }}>
                          <span>+ Giá trị thuế VAT:</span>
                          <span className="tabular-nums">{formatNumberPlain(execVatTotal)} đồng</span>
                        </div>
                      )}
                    </div>

                    {/* Khối chữ ký chuẩn thể thức văn bản */}
                    <div className="grid grid-cols-2 text-center mt-10 break-inside-avoid">
                      <div>
                        <div className="font-bold uppercase text-[13pt]">PHÒNG VẬT TƯ</div>
                        <div className="h-24"></div>
                        <div className="font-bold text-[14pt]">{settlementPrintModal.signerManager}</div>
                      </div>
                      <div>
                        <div className="font-bold uppercase text-[13pt]">NGƯỜI LẬP</div>
                        <div className="h-24"></div>
                        <div className="font-bold text-[14pt]">{settlementPrintModal.signerCreator}</div>
                      </div>
                    </div>
                  </div>
                ) : settlementPrintModal.docType === 'PAYMENT_REQUEST' ? (
                  <div className="text-[11.5pt] leading-[1.25]">
                    {/* Quốc hiệu / Đơn vị & Mẫu số 05 - TT (Khổ A5 in ngang) */}
                    <div className="flex justify-between items-start gap-2">
                      <div className="shrink-0">
                        <div className="font-bold uppercase text-[10.5pt] whitespace-nowrap">CÔNG TY CỔ PHẦN THAN CAO SƠN - TKV</div>
                        <div className="text-[10pt] whitespace-nowrap">Địa chỉ: Phường Cửa Ông - Thành Phố Quảng Ninh</div>
                      </div>
                      <div className="text-center shrink-0">
                        <div className="font-bold italic text-[10.5pt] whitespace-nowrap">Mẫu số: 05 - TT</div>
                        <div className="italic text-[8.5pt] leading-tight">
                          (Kèm theo Thông tư số 99/2025/TT-BTC
                          <br />
                          ngày 27 tháng 10 năm 2025 của Bộ trưởng Bộ Tài chính)
                        </div>
                      </div>
                    </div>

                    {/* Tiêu đề Giấy đề nghị thanh toán */}
                    <div className="text-center mt-2.5 mb-2">
                      <div className="font-bold uppercase text-[13.5pt] text-blue-800 print:text-blue-900 tracking-wide">
                        GIẤY ĐỀ NGHỊ THANH TOÁN
                      </div>
                      <div className="text-[11pt] mt-0.5">
                        {settlementPrintModal.paymentDateText}
                      </div>
                    </div>

                    {/* Nội dung chi tiết */}
                    <div className="space-y-1">
                      <div className="font-bold italic">
                        Kính gửi: Ông Giám đốc Công ty.
                      </div>
                      <div>
                        Họ và tên người đề nghị: {settlementPrintModal.signerCreator}
                      </div>
                      <div>
                        Bộ phận: Phòng Vật tư
                      </div>
                      <div className="text-justify">
                        Nội dung thanh toán: Thanh toán tiền mua vật tư theo hóa đơn số:{' '}
                        {isCustomInvoice ? (
                          <strong>{settlementPrintModal.customInvoiceText || '................................................'}</strong>
                        ) : (
                          <>
                            <strong>{selectedImp?.invoiceNum || '......'}</strong> ngày{' '}
                            <strong>{selectedImp?.date ? formatDate(selectedImp.date) : '..../..../2026'}</strong>
                          </>
                        )}{' '}
                        (hợp đồng số: {displayCode} ngày {formatDate(c.signedAt)}).
                      </div>
                      <div>
                        Số tiền: <strong>{formatNumberPlain(effectivePayAmount)} đ</strong>
                      </div>
                      <div>
                        Viết bằng chữ: <em>{numberToVietnameseWords(effectivePayAmount)}</em>
                      </div>
                      <div>
                        Đề nghị Ông Giám đốc cho thanh toán theo thông tin sau:
                      </div>

                      <div className="grid grid-cols-[115px_1fr] gap-y-0.5 pt-0.5">
                        <div>Tên công ty:</div>
                        <div className="font-semibold">{c.partner}</div>
                        <div>Số TK:</div>
                        <div>{settlementPrintModal.paymentBankAccount || '................................................'}</div>
                        <div>Ngân hàng:</div>
                        <div>{settlementPrintModal.paymentBankName || '................................................'}</div>
                      </div>
                    </div>

                    {/* 4 cột chữ ký theo Mẫu số 05 - TT */}
                    <div className="grid grid-cols-[1.35fr_1.05fr_0.9fr_0.7fr] text-center mt-8 mb-4 pb-4 gap-1 break-inside-avoid text-[11.5pt]">
                      <div>
                        <div className="font-bold whitespace-nowrap">Người đề nghị thanh toán</div>
                        <div className="h-24"></div>
                        <div className="font-bold italic">{settlementPrintModal.signerCreator}</div>
                      </div>
                      <div>
                        <div className="font-bold whitespace-nowrap">Phụ trách bộ phận</div>
                        <div className="h-24"></div>
                        <div className="font-bold italic">{settlementPrintModal.signerManager}</div>
                      </div>
                      <div>
                        <div className="font-bold whitespace-nowrap">Kế toán trưởng</div>
                        <div className="h-24"></div>
                        <div className="font-bold italic">{settlementPrintModal.paymentChiefAccountant}</div>
                      </div>
                      <div>
                        <div className="font-bold whitespace-nowrap">Giám đốc</div>
                        <div className="h-24"></div>
                        <div className="font-bold italic">{settlementPrintModal.paymentDirector}</div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4 text-[13pt]">
                    <div className="text-center">
                      <div className="font-bold uppercase">CÔNG TY CỔ PHẦN THAN CAO SƠN - TKV</div>
                      <div className="font-bold underline">PHÒNG VẬT TƯ</div>
                      <div className="font-bold text-[15pt] uppercase mt-4">BẢNG KÊ THỰC HIỆN HỢP ĐỒNG</div>
                    </div>

                    <div className="space-y-1.5 mt-4">
                      <div><strong>Số hợp đồng:</strong> {displayCode} (Ngày ký: {formatDate(c.signedAt)} — Hết hạn: {formatDate(c.expiresAt)})</div>
                      <div><strong>Nội dung hợp đồng:</strong> {c.name}</div>
                      <div><strong>Nhà cung cấp:</strong> {c.partner}</div>
                      <div><strong>Giá trị ký HĐ (có VAT):</strong> {formatNumberPlain(cVat.grandTotal)} đồng (Tiền hàng: {formatNumberPlain(cVat.base)} + VAT: {formatNumberPlain(cVat.totalVat)})</div>
                      <div><strong>Giá trị đã thực hiện (có VAT):</strong> {formatNumberPlain(execGrandTotal)} đồng</div>
                    </div>

                    <table className="w-full border-collapse border border-black text-[12pt] mt-4">
                      <thead>
                        <tr>
                          <th className="border border-black p-1.5">STT</th>
                          <th className="border border-black p-1.5">Ngày nhập</th>
                          <th className="border border-black p-1.5">Số hóa đơn</th>
                          <th className="border border-black p-1.5 text-right">Tiền hàng</th>
                          <th className="border border-black p-1.5 text-right">Thuế VAT</th>
                          <th className="border border-black p-1.5 text-right">Tổng cộng</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importsList.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="border border-black p-3 text-center italic">Chưa phát sinh đợt nhập hàng</td>
                          </tr>
                        ) : (
                          importsList.map((imp, idx) => {
                            const ivb = getVatBreakdown(imp);
                            return (
                              <tr key={imp.id}>
                                <td className="border border-black p-1.5 text-center">{idx + 1}</td>
                                <td className="border border-black p-1.5 text-center">{formatDate(imp.date)}</td>
                                <td className="border border-black p-1.5 text-center">{imp.invoiceNum}</td>
                                <td className="border border-black p-1.5 text-right">{formatNumberPlain(ivb.base)}</td>
                                <td className="border border-black p-1.5 text-right">{formatNumberPlain(ivb.totalVat)}</td>
                                <td className="border border-black p-1.5 text-right font-bold">{formatNumberPlain(ivb.grandTotal)}</td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL 5: GIAO VIỆC MỚI / TỰ ĐẶT NHẮC NHỞ */}
      {taskModal.open && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-bold text-slate-800">
                {currentUser?.role === 'ADMIN' ? 'Giao việc mới (hoặc tự đặt nhắc nhở)' : 'Tự tạo công việc / Đặt nhắc nhở cá nhân'}
              </h3>
              <button onClick={() => setTaskModal({ open: false, data: null })} className="text-slate-400 hover:text-slate-700"><X size={18} /></button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleCreateTask(taskModal.data);
              }}
              className="p-5 space-y-3 text-xs max-h-[85vh] overflow-y-auto"
            >
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Tiêu đề công việc *</label>
                <input
                  required
                  type="text"
                  placeholder="VD: Hoàn thiện hồ sơ thanh toán đợt 1 hợp đồng vật tư"
                  value={taskModal.data.title}
                  onChange={e => setTaskModal({ ...taskModal, data: { ...taskModal.data, title: e.target.value } })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Nội dung yêu cầu chi tiết *</label>
                <textarea
                  required
                  rows="3"
                  placeholder="Nhập nội dung công việc, yêu cầu chất lượng, đầu mục cần bàn giao..."
                  value={taskModal.data.description}
                  onChange={e => setTaskModal({ ...taskModal, data: { ...taskModal.data, description: e.target.value } })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Ngày bắt đầu *</label>
                  <input
                    required
                    type="date"
                    value={taskModal.data.startDate}
                    onChange={e => setTaskModal({ ...taskModal, data: { ...taskModal.data, startDate: e.target.value } })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Hạn hoàn thành *</label>
                  <input
                    required
                    type="date"
                    value={taskModal.data.dueDate}
                    onChange={e => setTaskModal({ ...taskModal, data: { ...taskModal.data, dueDate: e.target.value } })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-slate-700 font-semibold">
                    {currentUser?.role === 'ADMIN' ? 'Chọn người thực hiện (có thể chọn chính mình) *' : 'Người thực hiện (Tự đặt nhắc nhở cho bản thân) *'}
                  </label>
                  {currentUser?.role === 'ADMIN' && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!currentUser?.id) return;
                        const exists = taskModal.data.assigneeIds.includes(currentUser.id);
                        const nextIds = exists
                          ? taskModal.data.assigneeIds.filter(id => id !== currentUser.id)
                          : [...taskModal.data.assigneeIds, currentUser.id];
                        setTaskModal({ ...taskModal, data: { ...taskModal.data, assigneeIds: nextIds } });
                      }}
                      className="text-[11px] font-bold text-blue-700 hover:underline"
                    >
                      {taskModal.data.assigneeIds.includes(currentUser?.id) ? '✓ Đã chọn bản thân' : '+ Giao cho chính mình'}
                    </button>
                  )}
                </div>
                <div className="max-h-40 overflow-y-auto bg-slate-50 border border-slate-300 rounded-xl p-2 space-y-1.5">
                  {(currentUser?.role === 'ADMIN' ? users : users.filter(u => u.id === currentUser?.id)).map(u => {
                    const checked = taskModal.data.assigneeIds.includes(u.id);
                    return (
                      <label
                        key={u.id}
                        className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors ${
                          checked ? 'bg-blue-50 border border-blue-300' : 'hover:bg-white border border-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              if (currentUser?.role !== 'ADMIN') return;
                              const nextIds = checked
                                ? taskModal.data.assigneeIds.filter(id => id !== u.id)
                                : [...taskModal.data.assigneeIds, u.id];
                              setTaskModal({ ...taskModal, data: { ...taskModal.data, assigneeIds: nextIds } });
                            }}
                            className="rounded border-slate-300 text-blue-600 focus:ring-0"
                          />
                          <span className="text-slate-800 font-semibold">
                            {u.fullName} {u.id === currentUser?.id ? '(Tôi - Nhắc nhở)' : ''}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-500 font-mono">{u.username} ({u.role})</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setTaskModal({ open: false, data: null })} className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium">
                  Hủy
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold">
                  Giao việc &amp; Gửi thông báo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 6: NHÂN VIÊN CẬP NHẬT TIẾN ĐỘ */}
      {subtaskUpdateModal.open && subtaskUpdateModal.subtask && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-bold text-slate-800">Cập nhật &amp; Gửi kết quả công việc</h3>
              <button onClick={() => setSubtaskUpdateModal({ open: false, taskId: null, subtask: null })} className="text-slate-400 hover:text-slate-700"><X size={18} /></button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Ngày hoàn thành *</label>
                <input
                  type="date"
                  value={subtaskUpdateModal.subtask.completedDate || ''}
                  onChange={e => setSubtaskUpdateModal({
                    ...subtaskUpdateModal,
                    subtask: { ...subtaskUpdateModal.subtask, completedDate: e.target.value }
                  })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Nội dung báo cáo / Kết quả thực hiện *</label>
                <textarea
                  rows="3"
                  placeholder="Mô tả kết quả công việc đã thực hiện..."
                  value={subtaskUpdateModal.subtask.resultNote}
                  onChange={e => setSubtaskUpdateModal({
                    ...subtaskUpdateModal,
                    subtask: { ...subtaskUpdateModal.subtask, resultNote: e.target.value }
                  })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Đính kèm tài liệu kết quả</label>
                <input
                  type="file"
                  onChange={e => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setSubtaskUpdateModal({
                        ...subtaskUpdateModal,
                        subtask: { ...subtaskUpdateModal.subtask, fileName: file.name }
                      });
                    }
                  }}
                  className="w-full text-[11px] text-slate-600 file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:bg-slate-200 file:text-slate-800 file:font-medium"
                />
                {subtaskUpdateModal.subtask.fileName && (
                  <div className="text-[11px] text-blue-600 font-medium mt-1">Đã chọn: {subtaskUpdateModal.subtask.fileName}</div>
                )}
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Link tài liệu Google Drive (nếu có)</label>
                <input
                  type="url"
                  placeholder="https://drive.google.com/file/d/..."
                  value={subtaskUpdateModal.subtask.driveUrl || ''}
                  onChange={e => setSubtaskUpdateModal({
                    ...subtaskUpdateModal,
                    subtask: { ...subtaskUpdateModal.subtask, driveUrl: e.target.value }
                  })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => handleSaveSubtaskProgress(subtaskUpdateModal.taskId, subtaskUpdateModal.subtask, false)}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                >
                  Lưu cập nhật
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveSubtaskProgress(subtaskUpdateModal.taskId, subtaskUpdateModal.subtask, true)}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                >
                  Gửi kết quả hoàn thành (Chờ duyệt)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 7: QUẢN LÝ DUYỆT / YÊU CẦU LÀM LẠI */}
      {reviewModal.open && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-5 space-y-3 text-xs shadow-2xl">
            <h3 className="text-sm font-bold text-slate-900">
              {reviewModal.action === 'APPROVED' ? 'Phê duyệt hoàn thành công việc' : 'Yêu cầu nhân viên làm lại'}
            </h3>
            <p className="text-slate-600">
              Nhân viên: <strong className="text-slate-900">{reviewModal.subtask?.assigneeName}</strong>
            </p>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                {reviewModal.action === 'APPROVED' ? 'Nhận xét phê duyệt (tùy chọn)' : 'Lý do / Nội dung yêu cầu chỉnh sửa *'}
              </label>
              <textarea
                rows="3"
                value={reviewModal.note}
                onChange={e => setReviewModal({ ...reviewModal, note: e.target.value })}
                placeholder={reviewModal.action === 'APPROVED' ? 'VD: Hồ sơ đạt yêu cầu, đồng ý duyệt.' : 'Nhập nội dung cần bổ sung / sửa lại...'}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setReviewModal({ open: false, taskId: null, subtask: null, action: 'APPROVED', note: '' })} className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium">
                Hủy
              </button>
              <button
                onClick={handleReviewSubtask}
                className={`px-4 py-2 rounded-xl text-white font-semibold ${reviewModal.action === 'APPROVED' ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-orange-600 hover:bg-orange-500'}`}
              >
                {reviewModal.action === 'APPROVED' ? 'Xác nhận Duyệt' : 'Gửi yêu cầu làm lại'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 8: CHUYỂN GIAO CÔNG VIỆC */}
      {transferModal.open && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-5 space-y-3 text-xs shadow-2xl">
            <h3 className="text-sm font-bold text-slate-900">Chuyển giao công việc cho nhân viên khác</h3>
            <p className="text-slate-600">
              Đang chuyển phần việc của: <strong className="text-slate-900">{transferModal.subtask?.assigneeName}</strong>
            </p>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Chọn nhân viên nhận chuyển giao *</label>
              <select
                value={transferModal.toUserId}
                onChange={e => setTransferModal({ ...transferModal, toUserId: e.target.value })}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900"
              >
                <option value="">-- Chọn nhân viên --</option>
                {users.filter(u => u.id !== transferModal.subtask?.assigneeId).map(u => (
                  <option key={u.id} value={u.id}>{u.fullName} ({u.username})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Lý do chuyển giao</label>
              <input
                type="text"
                value={transferModal.reason}
                onChange={e => setTransferModal({ ...transferModal, reason: e.target.value })}
                placeholder="VD: Điều chuyển nhân sự phụ trách..."
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setTransferModal({ open: false, taskId: null, subtask: null, toUserId: '', reason: '' })} className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium">
                Hủy
              </button>
              <button onClick={handleTransferSubtask} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold">
                Xác nhận chuyển giao
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: THÊM / SỬA HỢP ĐỒNG (CÓ THUẾ VAT & GỢI Ý 2 ĐỐI TÁC) */}
      {contractModal.open && (() => {
        const d = contractModal.data;
        const vb = getVatBreakdown(d);
        const q = (d.partner || '').trim().toLowerCase();
        const partnerSuggestions = existingPartners
          .filter(p => !q || p.toLowerCase().includes(q))
          .slice(0, 2);

        return (
          <div
            onClick={() => setPartnerDropdownOpen(false)}
            className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl"
            >
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                <h3 className="text-sm font-bold text-slate-800">
                  {d?.id ? 'Chỉnh sửa Hợp đồng' : 'Thêm Hợp đồng Mới'}
                </h3>
                <button onClick={() => { setPartnerDropdownOpen(false); setContractModal({ open: false, data: null }); }} className="text-slate-400 hover:text-slate-700">
                  <X size={18} />
                </button>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSaveContract(d);
                }}
                className="p-5 space-y-3 text-xs max-h-[85vh] overflow-y-auto"
              >
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Số hợp đồng *</label>
                  <div className="flex items-center">
                    <input
                      required
                      type="text"
                      placeholder="VD: 125 (tự gắn /HĐ-TCS-KH)"
                      value={d.code}
                      onChange={e => setContractModal({ ...contractModal, data: { ...d, code: e.target.value } })}
                      className="w-full bg-slate-50 border border-slate-300 rounded-l-xl px-3 py-2 text-slate-900 font-mono focus:bg-white focus:border-blue-500 focus:outline-none"
                    />
                    {!/\/HĐ-TCS-KH$/i.test((d.code || '').trim()) && (
                      <span className="px-2.5 py-2 bg-slate-200 border border-l-0 border-slate-300 rounded-r-xl text-[11px] font-mono font-bold text-slate-700 shrink-0">
                        /HĐ-TCS-KH
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Tên hợp đồng *</label>
                  <input
                    required
                    type="text"
                    placeholder="VD: Mua sắm vật tư cơ điện quý IV"
                    value={d.name}
                    onChange={e => setContractModal({ ...contractModal, data: { ...d, name: e.target.value } })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="relative">
                  <label className="block text-slate-700 font-semibold mb-1">Đối tác *</label>
                  <input
                    required
                    type="text"
                    autoComplete="off"
                    placeholder="Gõ tên công ty / nhà cung cấp để tìm gợi ý..."
                    value={d.partner}
                    onFocus={() => setPartnerDropdownOpen(true)}
                    onChange={e => {
                      setContractModal({ ...contractModal, data: { ...d, partner: e.target.value } });
                      setPartnerDropdownOpen(true);
                    }}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                  />
                  {partnerDropdownOpen && partnerSuggestions.length > 0 && (
                    <div className="absolute left-0 right-0 mt-1 bg-white border border-slate-300 rounded-xl shadow-lg z-20 overflow-hidden divide-y divide-slate-100">
                      {partnerSuggestions.map((company) => (
                        <button
                          key={company}
                          type="button"
                          onClick={() => {
                            setContractModal({ ...contractModal, data: { ...d, partner: company } });
                            setPartnerDropdownOpen(false);
                          }}
                          className="w-full text-left px-3 py-2 text-xs text-slate-800 hover:bg-blue-50 hover:text-blue-700 font-medium flex items-center justify-between gap-2 transition-colors"
                        >
                          <span className="truncate">{company}</span>
                          <span className="text-[10px] font-semibold text-blue-600 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded shrink-0">
                            Đã có
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Ngày ký *</label>
                    <input
                      required
                      type="date"
                      value={d.signedAt}
                      onChange={e => setContractModal({ ...contractModal, data: { ...d, signedAt: e.target.value } })}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Ngày hết hạn *</label>
                    <input
                      required
                      type="date"
                      value={d.expiresAt}
                      onChange={e => setContractModal({ ...contractModal, data: { ...d, expiresAt: e.target.value } })}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-blue-50/50 border border-blue-200 space-y-2.5">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Tiền hàng (chưa VAT) (VNĐ) *</label>
                      <input
                        required
                        type="number"
                        min="0"
                        placeholder="0"
                        value={d.totalValue}
                        onChange={e => {
                          const val = e.target.value;
                          const rate = String(d.vatRate || '8');
                          const autoVat = rate !== 'MIXED' ? String(Math.round((Number(val) || 0) * Number(rate) / 100)) : d.vatAmount;
                          setContractModal({ ...contractModal, data: { ...d, totalValue: val, vatAmount: autoVat } });
                        }}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Thuế suất VAT HĐ</label>
                      <select
                        value={String(d.vatRate || '8')}
                        onChange={e => {
                          const newRate = e.target.value;
                          const base = Number(d.totalValue) || 0;
                          const autoVat = newRate !== 'MIXED' ? String(Math.round(base * Number(newRate) / 100)) : '';
                          setContractModal({ ...contractModal, data: { ...d, vatRate: newRate, vatAmount: autoVat } });
                        }}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-semibold focus:border-blue-500 focus:outline-none"
                      >
                        <option value="8">8%</option>
                        <option value="10">10%</option>
                        <option value="MIXED">Hỗn hợp (8% &amp; 10%)</option>
                        <option value="5">5%</option>
                        <option value="0">0% (Không VAT)</option>
                      </select>
                    </div>
                  </div>

                  {String(d.vatRate) === 'MIXED' ? (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-blue-800 font-semibold mb-1">Tiền thuế VAT 8% (VNĐ)</label>
                        <input
                          type="number"
                          min="0"
                          placeholder="0"
                          value={d.vat8Amount || ''}
                          onChange={e => setContractModal({ ...contractModal, data: { ...d, vat8Amount: e.target.value } })}
                          className="w-full bg-white border border-blue-300 rounded-xl px-3 py-2 text-slate-900 font-mono focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-indigo-800 font-semibold mb-1">Tiền thuế VAT 10% (VNĐ)</label>
                        <input
                          type="number"
                          min="0"
                          placeholder="0"
                          value={d.vat10Amount || ''}
                          onChange={e => setContractModal({ ...contractModal, data: { ...d, vat10Amount: e.target.value } })}
                          className="w-full bg-white border border-indigo-300 rounded-xl px-3 py-2 text-slate-900 font-mono focus:border-indigo-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Tiền thuế VAT (VNĐ)</label>
                      <input
                        type="number"
                        min="0"
                        placeholder="0"
                        value={d.vatAmount !== undefined ? d.vatAmount : String(vb.totalVat)}
                        onChange={e => setContractModal({ ...contractModal, data: { ...d, vatAmount: e.target.value } })}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[11px] font-bold text-blue-900 pt-0.5">
                    <span>Tổng giá trị hợp đồng (đã bao gồm VAT):</span>
                    <span>{formatCurrency(vb.grandTotal)}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">File hợp đồng (PDF/Word)</label>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx"
                    onChange={e => {
                      const file = e.target.files?.[0];
                      if (file) setContractModal({ ...contractModal, data: { ...d, fileName: file.name } });
                    }}
                    className="w-full text-[11px] text-slate-600 file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:bg-slate-200 file:text-slate-800 hover:file:bg-slate-300"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Link file hợp đồng trên Google Drive (PDF/Scan)</label>
                  <input
                    type="url"
                    placeholder="https://drive.google.com/file/d/..."
                    value={d.driveUrl || ''}
                    onChange={e => setContractModal({ ...contractModal, data: { ...d, driveUrl: e.target.value } })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Ghi chú</label>
                  <textarea
                    rows="2"
                    value={d.note}
                    onChange={e => setContractModal({ ...contractModal, data: { ...d, note: e.target.value } })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => { setPartnerDropdownOpen(false); setContractModal({ open: false, data: null }); }}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold"
                  >
                    Lưu hợp đồng
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* MODAL 2: THÊM / SỬA ĐỢT NHẬP VẬT TƯ (CÓ NÚT MAX & THUẾ VAT) */}
      {importModal.open && activeContract && (() => {
        const d = importModal.data;
        const ivb = getVatBreakdown(d);
        return (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                <h3 className="text-sm font-bold text-slate-800">
                  {d?.id ? 'Sửa Đợt nhập vật tư' : 'Thêm Đợt nhập vật tư'}
                </h3>
                <button onClick={() => setImportModal({ open: false, data: null })} className="text-slate-400 hover:text-slate-700">
                  <X size={18} />
                </button>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSaveImport(d);
                }}
                className="p-5 space-y-3 text-xs max-h-[85vh] overflow-y-auto"
              >
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Ngày nhập *</label>
                    <input
                      required
                      type="date"
                      value={d.date}
                      onChange={e => setImportModal({ ...importModal, data: { ...d, date: e.target.value } })}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Số hóa đơn *</label>
                    <input
                      required
                      type="text"
                      placeholder="VD: HD00123"
                      value={d.invoiceNum}
                      onChange={e => setImportModal({ ...importModal, data: { ...d, invoiceNum: e.target.value } })}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-2.5">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Tiền hàng chưa VAT (VNĐ) *</label>
                      <div className="relative flex items-center">
                        <input
                          required
                          type="number"
                          min="0"
                          placeholder="0"
                          value={d.value}
                          onChange={e => {
                            const val = e.target.value;
                            const rate = String(d.vatRate || '8');
                            const autoVat = rate !== 'MIXED' ? String(Math.round((Number(val) || 0) * Number(rate) / 100)) : d.vatAmount;
                            setImportModal({ ...importModal, data: { ...d, value: val, vatAmount: autoVat } });
                          }}
                          className="w-full bg-white border border-slate-300 rounded-xl pl-3 pr-14 py-2 text-slate-900 font-mono focus:border-blue-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const effVal = getContractEffectiveMeta(activeContract).effectiveValue;
                            const otherImp = (activeContract.imports || [])
                              .filter(imp => imp.id !== d.id)
                              .reduce((s, imp) => s + (Number(imp.value) || 0), 0);
                            const val = Math.max(0, effVal - otherImp);
                            const rate = String(d.vatRate || '8');
                            const autoVat = rate !== 'MIXED' ? String(Math.round((Number(val) || 0) * Number(rate) / 100)) : d.vatAmount;
                            setImportModal({ ...importModal, data: { ...d, value: String(val), vatAmount: autoVat } });
                          }}
                          className="absolute right-1.5 px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-[10px] font-bold tracking-wider transition-colors"
                          title="Điền giá trị còn lại của hợp đồng"
                        >
                          MAX
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Thuế suất VAT</label>
                      <select
                        value={String(d.vatRate || '8')}
                        onChange={e => {
                          const newRate = e.target.value;
                          const base = Number(d.value) || 0;
                          const autoVat = newRate !== 'MIXED' ? String(Math.round(base * Number(newRate) / 100)) : '';
                          setImportModal({ ...importModal, data: { ...d, vatRate: newRate, vatAmount: autoVat } });
                        }}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-semibold focus:border-blue-500 focus:outline-none"
                      >
                        <option value="8">8%</option>
                        <option value="10">10%</option>
                        <option value="MIXED">Hỗn hợp (8% &amp; 10%)</option>
                        <option value="5">5%</option>
                        <option value="0">0% (Không VAT)</option>
                      </select>
                    </div>
                  </div>

                  {String(d.vatRate) === 'MIXED' ? (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-blue-800 font-semibold mb-1">Tiền thuế VAT 8% (VNĐ)</label>
                        <input
                          type="number"
                          min="0"
                          placeholder="0"
                          value={d.vat8Amount || ''}
                          onChange={e => setImportModal({ ...importModal, data: { ...d, vat8Amount: e.target.value } })}
                          className="w-full bg-white border border-blue-300 rounded-xl px-3 py-2 text-slate-900 font-mono focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-indigo-800 font-semibold mb-1">Tiền thuế VAT 10% (VNĐ)</label>
                        <input
                          type="number"
                          min="0"
                          placeholder="0"
                          value={d.vat10Amount || ''}
                          onChange={e => setImportModal({ ...importModal, data: { ...d, vat10Amount: e.target.value } })}
                          className="w-full bg-white border border-indigo-300 rounded-xl px-3 py-2 text-slate-900 font-mono focus:border-indigo-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Tiền thuế VAT (VNĐ)</label>
                      <input
                        type="number"
                        min="0"
                        placeholder="0"
                        value={d.vatAmount !== undefined ? d.vatAmount : String(ivb.totalVat)}
                        onChange={e => setImportModal({ ...importModal, data: { ...d, vatAmount: e.target.value } })}
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[11px] font-bold text-emerald-900 pt-0.5">
                    <span>Tổng thanh toán đợt nhập (có VAT):</span>
                    <span>{formatCurrency(ivb.grandTotal)}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">File đính kèm (Hóa đơn / Biên bản)</label>
                  <input
                    type="file"
                    onChange={e => {
                      const file = e.target.files?.[0];
                      if (file) setImportModal({ ...importModal, data: { ...d, fileName: file.name } });
                    }}
                    className="w-full text-[11px] text-slate-600 file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:bg-slate-200 file:text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Link Google Drive (Hóa đơn / Biên bản)</label>
                  <input
                    type="url"
                    placeholder="https://drive.google.com/file/d/..."
                    value={d.driveUrl || ''}
                    onChange={e => setImportModal({ ...importModal, data: { ...d, driveUrl: e.target.value } })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Ghi chú</label>
                  <textarea
                    rows="2"
                    value={d.note}
                    onChange={e => setImportModal({ ...importModal, data: { ...d, note: e.target.value } })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setImportModal({ open: false, data: null })}
                    className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-medium"
                  >
                    Hủy
                  </button>
                  <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold">
                    Lưu đợt nhập
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* MODAL 3: GIAO HỒ SƠ QUYẾT TOÁN */}
      {settlementModal.open && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-bold text-slate-800">Giao hồ sơ quyết toán</h3>
              <button onClick={() => setSettlementModal({ open: false, data: null })} className="text-slate-400 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveSettlement(settlementModal.data);
              }}
              className="p-5 space-y-3 text-xs"
            >
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Ngày giao hồ sơ *</label>
                <input
                  required
                  type="date"
                  value={settlementModal.data.date}
                  onChange={e => setSettlementModal({ ...settlementModal, data: { ...settlementModal.data, date: e.target.value } })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-purple-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">File đính kèm (Biên bản quyết toán)</label>
                <input
                  type="file"
                  onChange={e => {
                    const file = e.target.files?.[0];
                    if (file) setSettlementModal({ ...settlementModal, data: { ...settlementModal.data, fileName: file.name } });
                  }}
                  className="w-full text-[11px] text-slate-600 file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:bg-slate-200 file:text-slate-800"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Link Google Drive (Biên bản quyết toán)</label>
                <input
                  type="url"
                  placeholder="https://drive.google.com/file/d/..."
                  value={settlementModal.data.driveUrl || ''}
                  onChange={e => setSettlementModal({ ...settlementModal, data: { ...settlementModal.data, driveUrl: e.target.value } })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-purple-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Ghi chú</label>
                <textarea
                  rows="2"
                  value={settlementModal.data.note}
                  onChange={e => setSettlementModal({ ...settlementModal, data: { ...settlementModal.data, note: e.target.value } })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-purple-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setSettlementModal({ open: false, data: null })}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-medium"
                >
                  Hủy
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold">
                  Xác nhận quyết toán
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: THÊM / SỬA TÀI KHOẢN */}
      {userModal.open && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-bold text-slate-800">
                {userModal.data?.id ? 'Cập nhật Tài khoản' : 'Tạo Tài khoản mới'}
              </h3>
              <button onClick={() => setUserModal({ open: false, data: null })} className="text-slate-400 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveUser(userModal.data);
              }}
              className="p-5 space-y-3 text-xs"
            >
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Tên đăng nhập *</label>
                <input
                  required
                  type="text"
                  placeholder="VD: nhanvien2"
                  value={userModal.data.username}
                  onChange={e => setUserModal({ ...userModal, data: { ...userModal.data, username: e.target.value } })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono focus:bg-white focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Mật khẩu *</label>
                <div className="relative">
                  <input
                    required
                    type={modalShowPassword ? 'text' : 'password'}
                    placeholder="Nhập mật khẩu đăng nhập"
                    value={userModal.data.password || ''}
                    onChange={e => setUserModal({ ...userModal, data: { ...userModal.data, password: e.target.value } })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-3 pr-9 py-2 text-slate-900 font-mono focus:bg-white focus:border-blue-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setModalShowPassword(!modalShowPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    title={modalShowPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {modalShowPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Họ và tên hiển thị *</label>
                <input
                  required
                  type="text"
                  placeholder="VD: Trần Thị B"
                  value={userModal.data.fullName}
                  onChange={e => setUserModal({ ...userModal, data: { ...userModal.data, fullName: e.target.value } })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Phân quyền</label>
                <select
                  value={userModal.data.role}
                  onChange={e => setUserModal({ ...userModal, data: { ...userModal.data, role: e.target.value } })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900"
                >
                  <option value="STAFF">Nhân viên (Chỉ xem HĐ mình tạo/giao)</option>
                  <option value="ADMIN">Quản trị viên (Toàn quyền hệ thống)</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => { setUserModal({ open: false, data: null }); setModalShowPassword(false); }}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-medium"
                >
                  Hủy
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold">
                  Lưu tài khoản
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL ĐỔI MẬT KHẨU */}
      {passwordModal.open && passwordModal.targetUser && (() => {
        const isSelf = passwordModal.targetUser.id === currentUser?.id;
        const isAdminReset = currentUser?.role === 'ADMIN' && !isSelf;
        return (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <KeyRound size={15} className="text-amber-600" />
                  <span>{isAdminReset ? 'Cấp lại mật khẩu nhân viên' : 'Đổi mật khẩu cá nhân'}</span>
                </h3>
                <button
                  onClick={() => setPasswordModal({ open: false, targetUser: null, oldPassword: '', newPassword: '', confirmPassword: '' })}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleChangePassword} className="p-5 space-y-3 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600">
                  Tài khoản: <strong className="text-blue-600 font-mono">{passwordModal.targetUser.username}</strong> ({passwordModal.targetUser.fullName})
                </div>

                {!isAdminReset && (
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Mật khẩu hiện tại *</label>
                    <input
                      required
                      type="password"
                      placeholder="Nhập mật khẩu hiện tại"
                      value={passwordModal.oldPassword}
                      onChange={e => setPasswordModal({ ...passwordModal, oldPassword: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono focus:bg-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Mật khẩu mới *</label>
                  <input
                    required
                    type="text"
                    placeholder="Nhập mật khẩu mới (tối thiểu 3 ký tự)"
                    value={passwordModal.newPassword}
                    onChange={e => setPasswordModal({ ...passwordModal, newPassword: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono focus:bg-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Xác nhận mật khẩu mới *</label>
                  <input
                    required
                    type="text"
                    placeholder="Nhập lại mật khẩu mới"
                    value={passwordModal.confirmPassword}
                    onChange={e => setPasswordModal({ ...passwordModal, confirmPassword: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono focus:bg-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setPasswordModal({ open: false, targetUser: null, oldPassword: '', newPassword: '', confirmPassword: '' })}
                    className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-medium"
                  >
                    Hủy
                  </button>
                  <button type="submit" className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold">
                    Cập nhật mật khẩu
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* MODAL ĐƠN HÀNG (HỖ TRỢ NHIỀU ĐỢT CHÀO GIÁ & NHIỀU HỢP ĐỒNG) */}
      {orderModal.open && orderModal.data && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-bold text-slate-800">
                {orderModal.data?.id ? 'Chỉnh sửa & Cập nhật Tiến độ Đơn hàng' : 'Thêm Đơn hàng Mới'}
              </h3>
              <button onClick={() => setOrderModal({ open: false, data: null, errors: {} })} className="text-slate-400 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveOrder(orderModal.data);
              }}
              className="p-5 space-y-4 text-xs max-h-[86vh] overflow-y-auto"
            >
              {/* PHẦN I: THÔNG TIN CHUNG CỦA ĐƠN HÀNG (MỐC 1 -> 4) */}
              <div className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200 space-y-3">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                  I. Thông tin chung của Đơn hàng (Dùng chung cho tất cả các đợt chào giá)
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">1. Số CV</label>
                    <input
                      type="text"
                      placeholder="Nhập số CV (có thể nhập nhiều số)"
                      value={orderModal.data.cvNumber}
                      onChange={e => updateOrderField('cvNumber', e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">2. Ngày CV (có thể gõ nhiều ngày)</label>
                    <input
                      type="text"
                      placeholder="VD: 10/11/2026, 15/11/2026"
                      value={orderModal.data.cvDate}
                      onChange={e => updateOrderField('cvDate', e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">3. Ngày hết hạn giao hàng</label>
                    <input
                      type="date"
                      value={orderModal.data.deliveryDate}
                      onChange={e => updateOrderField('deliveryDate', e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">4. Số đơn hàng *</label>
                    <input
                      required
                      type="text"
                      placeholder="VD: ĐH-2026-001"
                      value={orderModal.data.orderNumber}
                      onChange={e => updateOrderField('orderNumber', e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">5. Ngày đơn hàng *</label>
                    <input
                      required
                      type="date"
                      value={orderModal.data.orderDate}
                      onChange={e => updateOrderField('orderDate', e.target.value)}
                      className={`w-full bg-white border rounded-xl px-3 py-2 text-slate-900 focus:outline-none ${orderModal.errors.orderDate ? 'border-red-500' : 'border-slate-300 focus:border-blue-500'}`}
                    />
                    {orderModal.errors.orderDate && <p className="text-[11px] text-red-600 mt-1">{orderModal.errors.orderDate}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">6a. Ngày TMTK</label>
                    <input
                      type="date"
                      value={orderModal.data.tmtkDate}
                      onChange={e => updateOrderField('tmtkDate', e.target.value)}
                      className={`w-full bg-white border rounded-xl px-3 py-2 text-slate-900 focus:outline-none ${orderModal.errors.tmtkDate ? 'border-red-500' : 'border-slate-300 focus:border-blue-500'}`}
                    />
                    {orderModal.errors.tmtkDate && <p className="text-[11px] text-red-600 mt-1">{orderModal.errors.tmtkDate}</p>}
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">6b. Ngày hết hạn TMTK</label>
                    <input
                      type="date"
                      value={orderModal.data.tmtkExpiryDate}
                      onChange={e => updateOrderField('tmtkExpiryDate', e.target.value)}
                      className={`w-full bg-white border rounded-xl px-3 py-2 text-slate-900 focus:outline-none ${orderModal.errors.tmtkExpiryDate ? 'border-red-500' : 'border-slate-300 focus:border-blue-500'}`}
                    />
                    {orderModal.errors.tmtkExpiryDate && <p className="text-[11px] text-red-600 mt-1">{orderModal.errors.tmtkExpiryDate}</p>}
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">7. Ngày Dự toán</label>
                    <input
                      type="date"
                      value={orderModal.data.estimateDate}
                      onChange={e => updateOrderField('estimateDate', e.target.value)}
                      className={`w-full bg-white border rounded-xl px-3 py-2 text-slate-900 focus:outline-none ${orderModal.errors.estimateDate ? 'border-red-500' : 'border-slate-300 focus:border-blue-500'}`}
                    />
                    {orderModal.errors.estimateDate && <p className="text-[11px] text-red-600 mt-1">{orderModal.errors.estimateDate}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">8a. Số Quyết định phê duyệt</label>
                    <input
                      type="text"
                      placeholder="Nhập số Quyết định"
                      value={orderModal.data.decisionNumber}
                      onChange={e => updateOrderField('decisionNumber', e.target.value)}
                      className={`w-full bg-white border rounded-xl px-3 py-2 text-slate-900 font-mono focus:outline-none ${orderModal.errors.decisionNumber ? 'border-red-500' : 'border-slate-300 focus:border-blue-500'}`}
                    />
                    {orderModal.errors.decisionNumber && <p className="text-[11px] text-red-600 mt-1">{orderModal.errors.decisionNumber}</p>}
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">8b. Ngày Quyết định</label>
                    <input
                      type="date"
                      value={orderModal.data.decisionDate}
                      onChange={e => updateOrderField('decisionDate', e.target.value)}
                      className={`w-full bg-white border rounded-xl px-3 py-2 text-slate-900 focus:outline-none ${orderModal.errors.decisionDate ? 'border-red-500' : 'border-slate-300 focus:border-blue-500'}`}
                    />
                    {orderModal.errors.decisionDate && <p className="text-[11px] text-red-600 mt-1">{orderModal.errors.decisionDate}</p>}
                  </div>
                </div>
              </div>

              {/* PHẦN II: CÁC ĐỢT CHÀO GIÁ & HỢP ĐỒNG TRÚNG THẦU */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-blue-900 block">
                      II. Các đợt Thư mời chào giá &amp; Ký kết Hợp đồng ({(orderModal.data.rounds || []).length} đợt)
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Nếu đơn hàng phải chào lại lần 2 hoặc chia nhiều nhà cung cấp trúng thầu, hãy thêm đợt chào giá mới tại đây.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={addOrderRound}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-2xs"
                  >
                    <Plus size={14} /> Thêm đợt chào giá (Lần 2, 3...)
                  </button>
                </div>

                {(orderModal.data.rounds || []).map((round, rIdx) => (
                  <div key={round.id || rIdx} className="p-3.5 rounded-2xl border border-blue-200 bg-blue-50/40 space-y-3">
                    <div className="flex items-center justify-between gap-2 border-b border-blue-200/80 pb-2">
                      <span className="text-xs font-extrabold text-blue-800">
                        Đợt chào giá #{rIdx + 1}
                      </span>
                      {(orderModal.data.rounds || []).length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeOrderRound(rIdx)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:underline"
                        >
                          <Trash2 size={12} /> Xóa đợt này
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-slate-700 font-semibold mb-1">Tên đợt chào giá</label>
                        <input
                          type="text"
                          placeholder="VD: Đợt 1 (Lần 1) hoặc Đợt 2 (Chào lại mục còn thiếu)"
                          value={round.roundName}
                          onChange={e => updateOrderRoundField(rIdx, 'roundName', e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-semibold focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-700 font-semibold mb-1">Phạm vi mặt hàng của đợt này</label>
                        <input
                          type="text"
                          placeholder="VD: 15/20 mục vật tư cơ khí, hoặc 5 mục chào lại lần 2..."
                          value={round.itemsNote || ''}
                          onChange={e => updateOrderRoundField(rIdx, 'itemsNote', e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-slate-700 font-semibold mb-1">Số Thư mời</label>
                        <input
                          type="text"
                          placeholder="Nhập số Thư mời"
                          value={round.invitationNumber}
                          onChange={e => updateOrderRoundField(rIdx, 'invitationNumber', e.target.value)}
                          className={`w-full bg-white border rounded-xl px-3 py-2 text-slate-900 font-mono focus:outline-none ${orderModal.errors[`round_${rIdx}_invitationNumber`] ? 'border-red-500' : 'border-slate-300 focus:border-blue-500'}`}
                        />
                        {orderModal.errors[`round_${rIdx}_invitationNumber`] && (
                          <p className="text-[11px] text-red-600 mt-1">{orderModal.errors[`round_${rIdx}_invitationNumber`]}</p>
                        )}
                      </div>
                      <div>
                        <label className="block text-slate-700 font-semibold mb-1">Ngày Thư mời</label>
                        <input
                          type="date"
                          value={round.invitationDate}
                          onChange={e => updateOrderRoundField(rIdx, 'invitationDate', e.target.value)}
                          className={`w-full bg-white border rounded-xl px-3 py-2 text-slate-900 focus:outline-none ${orderModal.errors[`round_${rIdx}_invitationDate`] ? 'border-red-500' : 'border-slate-300 focus:border-blue-500'}`}
                        />
                        {orderModal.errors[`round_${rIdx}_invitationDate`] && (
                          <p className="text-[11px] text-red-600 mt-1">{orderModal.errors[`round_${rIdx}_invitationDate`]}</p>
                        )}
                      </div>
                      <div>
                        <label className="block text-slate-700 font-semibold mb-1">Ngày mở thầu / chào giá</label>
                        <input
                          type="date"
                          value={round.openingDate}
                          onChange={e => updateOrderRoundField(rIdx, 'openingDate', e.target.value)}
                          className={`w-full bg-white border rounded-xl px-3 py-2 text-slate-900 focus:outline-none ${orderModal.errors[`round_${rIdx}_openingDate`] ? 'border-red-500' : 'border-slate-300 focus:border-blue-500'}`}
                        />
                        {orderModal.errors[`round_${rIdx}_openingDate`] && (
                          <p className="text-[11px] text-red-600 mt-1">{orderModal.errors[`round_${rIdx}_openingDate`]}</p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-slate-700 font-semibold mb-1">Số QĐ LC NCC</label>
                        <input
                          type="text"
                          placeholder="Số QĐ lựa chọn nhà cung cấp"
                          value={round.supplierDecisionNumber}
                          onChange={e => updateOrderRoundField(rIdx, 'supplierDecisionNumber', e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-700 font-semibold mb-1">Ngày QĐ LC NCC</label>
                        <input
                          type="date"
                          value={round.supplierDecisionDate}
                          onChange={e => updateOrderRoundField(rIdx, 'supplierDecisionDate', e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Danh sách Hợp đồng trúng thầu của đợt này */}
                    <div className="p-3 rounded-xl bg-white border border-purple-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-purple-800">
                          Hợp đồng ký kết từ đợt này ({(round.contracts || []).length} HĐ)
                        </span>
                        <button
                          type="button"
                          onClick={() => addContractToOrderRound(rIdx)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-[11px] font-bold"
                        >
                          <Plus size={12} /> Thêm Hợp đồng / NCC trúng thầu
                        </button>
                      </div>

                      {(round.contracts || []).length === 0 ? (
                        <div className="text-[11px] text-slate-400 italic">
                          Chưa có hợp đồng nào. Bấm "+ Thêm Hợp đồng / NCC trúng thầu" khi đã có kết quả trúng thầu.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {(round.contracts || []).map((rc, cIdx) => (
                            <div key={rc.id || cIdx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end p-2 rounded-xl bg-purple-50/40 border border-purple-100">
                              <div className="sm:col-span-5">
                                <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Nhà cung cấp trúng thầu</label>
                                <input
                                  type="text"
                                  list={`order-ncc-list-${rIdx}-${cIdx}`}
                                  placeholder="Chọn hoặc gõ tên NCC..."
                                  value={rc.partner || ''}
                                  onChange={e => updateContractInOrderRound(rIdx, cIdx, 'partner', e.target.value)}
                                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                                />
                                <datalist id={`order-ncc-list-${rIdx}-${cIdx}`}>
                                  {existingPartners.map(p => <option key={p} value={p} />)}
                                </datalist>
                              </div>
                              <div className="sm:col-span-3">
                                <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Số Hợp đồng</label>
                                <input
                                  type="text"
                                  placeholder="VD: 125"
                                  value={rc.contractNumber || ''}
                                  onChange={e => updateContractInOrderRound(rIdx, cIdx, 'contractNumber', e.target.value)}
                                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-900"
                                />
                              </div>
                              <div className="sm:col-span-3">
                                <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Ngày Hợp đồng</label>
                                <input
                                  type="date"
                                  value={rc.contractDate || ''}
                                  onChange={e => updateContractInOrderRound(rIdx, cIdx, 'contractDate', e.target.value)}
                                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                                />
                              </div>
                              <div className="sm:col-span-1 flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => removeContractFromOrderRound(rIdx, cIdx)}
                                  className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                                  title="Xóa dòng hợp đồng này"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {Object.keys(orderModal.errors).length > 0 && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-[11px] font-medium">
                  Vui lòng sửa các lỗi cảnh báo màu đỏ phía trên trước khi lưu đơn hàng.
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setOrderModal({ open: false, data: null, errors: {} })}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={Object.keys(orderModal.errors).length > 0}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold"
                >
                  Lưu đơn hàng
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL QUẢN LÝ TỰ ĐỘNG SAO LƯU 14 NGÀY & KHÔI PHỤC (CHỈ ADMIN) */}
      {backupModal.open && currentUser?.role === 'ADMIN' && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <History size={16} className="text-amber-600" />
                <h3 className="text-sm font-bold text-slate-800">Trung tâm Sao lưu Tự động &amp; Khôi phục Dữ liệu</h3>
              </div>
              <button onClick={() => setBackupModal({ open: false, snapshots: [], loading: false })} className="text-slate-400 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs max-h-[82vh] overflow-y-auto">
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-amber-50/70 border border-amber-200">
                <div className="text-slate-700">
                  <strong className="text-amber-900 block">Cơ chế tự động sao lưu kép đang hoạt động:</strong>
                  <span className="text-[11px]">
                    • Tự động chụp bản sao mỗi ngày lên Supabase (lưu 14 ngày gần nhất).
                    <br />• Tự động tải file <code>.json</code> về máy Admin định kỳ 7 ngày/lần.
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={handleCreateSnapshotNow}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                  >
                    <Cloud size={13} /> Chụp bản lưu ngay
                  </button>
                  <button
                    type="button"
                    onClick={handleManualBackup}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold"
                  >
                    <Download size={13} /> Tải file về máy
                  </button>
                  <button
                    type="button"
                    onClick={() => backupFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-semibold"
                  >
                    <Upload size={13} /> Nạp từ file
                  </button>
                </div>
              </div>

              {/* KẾT NỐI ĐỒNG BỘ SAO LƯU TRỰC TIẾP LÊN GOOGLE DRIVE */}
              <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-bold text-blue-900">
                    <HardDrive size={14} className="text-blue-600" />
                    <span>Đồng bộ sao lưu trực tiếp lên Google Drive</span>
                  </div>
                  <button
                    type="button"
                    disabled={drivePushing}
                    onClick={handlePushToGoogleDriveNow}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold"
                  >
                    <HardDrive size={12} />
                    <span>{drivePushing ? 'Đang gửi...' : 'Đẩy lên Google Drive ngay'}</span>
                  </button>
                </div>
                <input
                  type="url"
                  placeholder="Dán URL Google Apps Script Web App (https://script.google.com/macros/s/.../exec)"
                  value={driveWebhookUrl}
                  onChange={(e) => handleSaveDriveWebhook(e.target.value)}
                  className="w-full bg-white border border-blue-200 rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-slate-800 focus:border-blue-500 focus:outline-none"
                />
                <p className="text-[10px] text-slate-600 leading-relaxed">
                  Khi đã dán URL Web App, hệ thống sẽ tự động gửi 1 bản sao lưu <code>.json</code> lên thư mục Google Drive của bạn mỗi ngày (và bất cứ khi nào bấm <strong>Đẩy lên Google Drive ngay</strong>).
                </p>
              </div>

              <div>
                <h4 className="font-bold text-slate-700 mb-2">
                  Các bản tự động sao lưu trên Supabase Cloud ({backupModal.snapshots.length}/14 ngày):
                </h4>
                {backupModal.loading ? (
                  <div className="py-8 text-center text-slate-500">Đang tải danh sách bản sao lưu từ Supabase...</div>
                ) : backupModal.snapshots.length === 0 ? (
                  <div className="py-8 text-center text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                    Chưa có bản sao lưu tự động nào trên Cloud. Hãy bấm <strong>"Chụp bản lưu ngay"</strong> ở trên.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                    {backupModal.snapshots.map(snap => (
                      <div key={snap.date} className="p-3 bg-white hover:bg-slate-50 flex items-center justify-between gap-3">
                        <div>
                          <div className="font-bold text-slate-800 flex items-center gap-2">
                            <span>Ngày {formatDate(snap.date)}</span>
                            <span className="text-[10px] font-normal px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {snap.summary}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">Thời điểm chụp: {snap.createdAt}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDialog({
                              title: `Khôi phục dữ liệu ngày ${formatDate(snap.date)}`,
                              message: `Toàn bộ dữ liệu hiện tại sẽ được khôi phục về đúng trạng thái lúc ${snap.createdAt} (${snap.summary}). Bạn có chắc chắn?`,
                              onConfirm: () => {
                                const d = snap.data || {};
                                if (Array.isArray(d.users) && d.users.length > 0) setUsers(d.users);
                                if (Array.isArray(d.contracts)) setContracts(d.contracts);
                                if (Array.isArray(d.suppliers)) setSuppliers(d.suppliers);
                                if (Array.isArray(d.orders)) setOrders(d.orders);
                                if (Array.isArray(d.tasks)) setTasks(d.tasks);
                                if (Array.isArray(d.notifications)) setNotifications(d.notifications);
                                setConfirmDialog(null);
                                setBackupModal({ open: false, snapshots: [], loading: false });
                                showToast(`Đã khôi phục thành công dữ liệu ngày ${formatDate(snap.date)}!`);
                              }
                            });
                          }}
                          className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-semibold shrink-0"
                        >
                          Khôi phục mốc này
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL THÊM / SỬA PHỤ LỤC HỢP ĐỒNG */}
      {appendixModal.open && appendixModal.data && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-bold text-slate-800">
                {appendixModal.data?.id ? 'Chỉnh sửa Phụ lục Hợp đồng' : 'Thêm Phụ lục Hợp đồng'}
              </h3>
              <button onClick={() => setAppendixModal({ open: false, data: null })} className="text-slate-400 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveAppendix(appendixModal.data);
              }}
              className="p-5 space-y-3 text-xs"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Số phụ lục *</label>
                  <input
                    required
                    type="text"
                    placeholder="VD: PL01/HĐ-TCS-KH"
                    value={appendixModal.data.number}
                    onChange={e => setAppendixModal({ ...appendixModal, data: { ...appendixModal.data, number: e.target.value } })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono focus:bg-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Ngày ký phụ lục *</label>
                  <input
                    required
                    type="date"
                    value={appendixModal.data.signedAt}
                    onChange={e => setAppendixModal({ ...appendixModal, data: { ...appendixModal.data, signedAt: e.target.value } })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Gia hạn đến ngày (nếu có)</label>
                  <input
                    type="date"
                    value={appendixModal.data.newExpiresAt || ''}
                    onChange={e => setAppendixModal({ ...appendixModal, data: { ...appendixModal.data, newExpiresAt: e.target.value } })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Điều chỉnh giá trị chưa VAT</label>
                  <input
                    type="number"
                    placeholder="VD: 5000000 hoặc -2000000"
                    value={appendixModal.data.valueAdjust}
                    onChange={e => setAppendixModal({ ...appendixModal, data: { ...appendixModal.data, valueAdjust: e.target.value } })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono focus:bg-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Nội dung phụ lục *</label>
                <textarea
                  required
                  rows="2"
                  placeholder="VD: Gia hạn thời gian giao hàng đến ngày... / Điều chỉnh bổ sung khối lượng..."
                  value={appendixModal.data.content}
                  onChange={e => setAppendixModal({ ...appendixModal, data: { ...appendixModal.data, content: e.target.value } })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Link Google Drive phụ lục (nếu có)</label>
                <input
                  type="url"
                  placeholder="https://drive.google.com/file/d/..."
                  value={appendixModal.data.driveUrl || ''}
                  onChange={e => setAppendixModal({ ...appendixModal, data: { ...appendixModal.data, driveUrl: e.target.value } })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setAppendixModal({ open: false, data: null })}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-medium"
                >
                  Hủy
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold">
                  Lưu phụ lục
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL THÊM / SỬA NHÀ CUNG CẤP (DANH SÁCH NCC) */}
      {supplierModal.open && supplierModal.data && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-bold text-slate-800">
                {supplierModal.data?.id ? 'Chỉnh sửa thông tin NCC' : 'Thêm Nhà cung cấp mới'}
              </h3>
              <button onClick={() => setSupplierModal({ open: false, data: null })} className="text-slate-400 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveSupplier(supplierModal.data);
              }}
              className="p-5 space-y-3 text-xs"
            >
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Tên Nhà cung cấp / Đối tác *</label>
                <input
                  required
                  type="text"
                  placeholder="VD: Công ty CP Thương mại phát triển Vinh Quang"
                  value={supplierModal.data.name}
                  onChange={e => setSupplierModal({ ...supplierModal, data: { ...supplierModal.data, name: e.target.value } })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Mã số thuế</label>
                  <input
                    type="text"
                    placeholder="VD: 5701234567"
                    value={supplierModal.data.taxCode || ''}
                    onChange={e => setSupplierModal({ ...supplierModal, data: { ...supplierModal.data, taxCode: e.target.value } })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono focus:bg-white focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Số điện thoại</label>
                  <input
                    type="text"
                    placeholder="VD: 0912345678"
                    value={supplierModal.data.phone || ''}
                    onChange={e => setSupplierModal({ ...supplierModal, data: { ...supplierModal.data, phone: e.target.value } })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono focus:bg-white focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Số tài khoản ngân hàng</label>
                  <input
                    type="text"
                    placeholder="VD: 8010201007595"
                    value={supplierModal.data.bankAccount || ''}
                    onChange={e => setSupplierModal({ ...supplierModal, data: { ...supplierModal.data, bankAccount: e.target.value } })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-mono focus:bg-white focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Ngân hàng mở TK</label>
                  <input
                    type="text"
                    placeholder="VD: Agribank - Chi nhánh Cẩm Phả"
                    value={supplierModal.data.bankName || ''}
                    onChange={e => setSupplierModal({ ...supplierModal, data: { ...supplierModal.data, bankName: e.target.value } })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Địa chỉ</label>
                <input
                  type="text"
                  placeholder="Địa chỉ trụ sở nhà cung cấp"
                  value={supplierModal.data.address}
                  onChange={e => setSupplierModal({ ...supplierModal, data: { ...supplierModal.data, address: e.target.value } })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Ghi chú</label>
                <textarea
                  rows="2"
                  placeholder="Ngành hàng cung cấp, người liên hệ..."
                  value={supplierModal.data.note}
                  onChange={e => setSupplierModal({ ...supplierModal, data: { ...supplierModal.data, note: e.target.value } })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setSupplierModal({ open: false, data: null })}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold"
                >
                  Lưu NCC
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DIALOG */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-2xl">
            <h3 className="text-sm font-bold text-slate-900">{confirmDialog.title}</h3>
            <p className="text-xs text-slate-600 leading-relaxed">{confirmDialog.message}</p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmDialog(null)}
                className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs text-slate-700 font-medium"
              >
                Hủy
              </button>
              <button
                onClick={confirmDialog.onConfirm}
                className="px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs text-white font-semibold"
              >
                Xác nhận
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOAST NOTIFICATION */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 bg-white border border-slate-200 text-slate-800 font-medium px-4 py-2.5 rounded-xl shadow-xl text-xs animate-bounce">
          <span className={`w-2.5 h-2.5 rounded-full ${toast.type === 'error' ? 'bg-red-500' : toast.type === 'info' ? 'bg-blue-500' : 'bg-emerald-500'}`} />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}