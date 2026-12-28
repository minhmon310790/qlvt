// @ts-nocheck
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  Home, FileText, Users, Search, Plus, Eye, EyeOff, Edit, Trash2, KeyRound,
  FileDown, CheckCircle2, AlertCircle, Clock, CheckSquare, 
  ChevronLeft, FileDigit, ArrowDownToLine, 
  X, ShieldAlert, Printer, Filter, ArrowUpDown, FolderCheck,
  ShoppingBag, History, Calendar, ClipboardList, Bell, Send, Check, RotateCcw, RefreshCw, Paperclip,
  LogOut, Sparkles, Lock, UserCheck, Cloud, CloudOff, Download, Upload, ExternalLink, HardDrive,
  Minimize2, Maximize2, ChevronRight, MessageCircle, Copy
} from 'lucide-react';

// --- SUPABASE CLOUD SYNC ENGINE ---
const getSupabaseConfig = () => {
  const url = 'https://kuhnxhqgvaitrmdlsace.supabase.co';
  const key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt1aG54aHFndmFpdHJtZGxzYWNlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM3MzU0NzksImV4cCI6MjA5OTMxMTQ3OX0.6G6-mplkMyO1KntIbuLozIdPPKF-tkFISjLMC3S7jCI';
  return { url, key, enabled: true };
};

const SUPABASE_CFG = getSupabaseConfig();

// --- GỌI MÁY CHỦ SUPABASE (chỉ qua các hàm sv_* đã được kiểm soát quyền) ---
const rpcCall = async (fn, args = {}) => {
  let res;
  try {
    res = await fetch(`${SUPABASE_CFG.url}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_CFG.key,
        Authorization: `Bearer ${SUPABASE_CFG.key}`,
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(args)
    });
  } catch (e) {
    throw new Error('NETWORK');
  }
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch (e) { body = text; }
  if (!res.ok) {
    const msg = (body && typeof body === 'object' && body.message) ? body.message : `HTTP_${res.status}`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return body;
};

const ERROR_MESSAGES = {
  NETWORK: 'Mất kết nối mạng hoặc máy chủ',
  BAD_LOGIN: 'Tên đăng nhập hoặc mật khẩu không chính xác!',
  TOO_MANY_ATTEMPTS: 'Sai mật khẩu quá nhiều lần. Vui lòng thử lại sau 15 phút.',
  AUTH_REQUIRED: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.',
  ADMIN_ONLY: 'Chỉ Quản trị viên được làm thao tác này.',
  ZALO_NOT_SET: 'Quản trị viên chưa cài Zalo bot.',
  USERNAME_TAKEN: 'Tên đăng nhập này đã tồn tại!',
  USERNAME_REQUIRED: 'Vui lòng nhập tên đăng nhập!',
  PASSWORD_TOO_SHORT: 'Mật khẩu phải có ít nhất 6 ký tự.',
  BAD_OLD_PASSWORD: 'Mật khẩu hiện tại không chính xác!',
  LAST_ADMIN: 'Phải còn ít nhất 1 tài khoản Quản trị viên.',
  CANNOT_DELETE_SELF: 'Không thể xoá chính tài khoản đang đăng nhập.',
  USER_NOT_FOUND: 'Không tìm thấy tài khoản.',
  EMPTY_BACKUP: 'File sao lưu không có dữ liệu.',
  NOT_IN_TRASH: 'Mục này không còn trong thùng rác.',
  BAD_SECRET: 'Mã bí mật sao lưu không đúng.',
  BAD_INPUT: 'Dữ liệu gửi lên không hợp lệ.',
  HTTP_404: 'Máy chủ chưa được cài đặt (chưa chạy file SQL nâng cấp trên Supabase).'
};
const errText = (e) => ERROR_MESSAGES[e?.message] || e?.message || 'Lỗi kết nối máy chủ';

// So sánh dữ liệu không phụ thuộc thứ tự các trường
const stableStringify = (v) => {
  if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
  if (Array.isArray(v)) return '[' + v.map(x => (x === undefined ? 'null' : stableStringify(x))).join(',') + ']';
  return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + stableStringify(v[k])).join(',') + '}';
};

// --- GOOGLE DRIVE (QUA GOOGLE APPS SCRIPT CỦA PHÒNG) ---
const callDriveScript = async (url, payload) => {
  let res;
  try {
    res = await fetch(url, { method: 'POST', body: JSON.stringify(payload), redirect: 'follow' });
  } catch (e) {
    throw new Error('Không kết nối được Google Drive (kiểm tra mạng hoặc link Apps Script).');
  }
  const text = await res.text();
  let body;
  try { body = JSON.parse(text); } catch (e) {
    throw new Error('Google Drive trả về dữ liệu lạ. Kiểm tra link Apps Script (đuôi /exec, quyền truy cập "Bất kỳ ai").');
  }
  if (!body || !body.ok) throw new Error((body && body.error) || 'Lỗi Google Drive');
  return body;
};

// --- UTILITIES ---
// Lấy ngày hôm nay theo giờ máy (giờ Việt Nam), tránh lệch ngày do toISOString dùng giờ UTC
const pad2 = (n) => String(n).padStart(2, '0');
const getToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};

// Chuyển Date -> chuỗi "YYYY-MM-DDTHH:mm" theo giờ máy (dùng cho ô datetime-local)
const toLocalDateTimeInput = (d) => {
  if (!d || Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};

// Hiển thị "08:00 ngày 15/12/2026"
const formatDateTime = (str) => {
  if (!str) return '---';
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return String(str);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())} ngày ${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
};

// Cộng thêm 1 chu kỳ lặp cho mốc nhắc nhở
const addRepeatInterval = (date, repeat) => {
  const next = new Date(date.getTime());
  if (repeat === 'DAILY') next.setDate(next.getDate() + 1);
  else if (repeat === 'WEEKLY') next.setDate(next.getDate() + 7);
  else if (repeat === 'MONTHLY') next.setMonth(next.getMonth() + 1);
  else if (repeat === 'WORKDAYS') {
    do { next.setDate(next.getDate() + 1); } while (next.getDay() === 0 || next.getDay() === 6);
  }
  return next;
};

const REMIND_REPEAT_LABELS = {
  NONE: 'Không lặp lại',
  DAILY: 'Hằng ngày',
  WORKDAYS: 'Các ngày làm việc (T2–T6)',
  WEEKLY: 'Hằng tuần',
  MONTHLY: 'Hằng tháng'
};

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

// Ngày viết trong văn bản: "02 tháng 7 năm 2026" (ngày dưới 10 và tháng 1, 2 thêm số 0)
const longDateText = (value) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
  if (!m) return '..... tháng ..... năm ........';
  return `${m[3]} tháng ${Number(m[2]) < 3 ? m[2] : Number(m[2])} năm ${m[1]}`;
};
const slashDateText = (value) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
  return m ? `${m[3]}/${Number(m[2]) < 3 ? m[2] : Number(m[2])}/${m[1]}` : '..../..../........';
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

// Chuẩn hóa số văn bản để so trùng: bỏ khoảng trắng, không phân biệt hoa/thường, Đ = D
// VD: "784 / CV", "784/cv" và "784/CV" được coi là cùng một số
const normalizeDocNo = (s) =>
  String(s || '').normalize('NFC').trim().toLowerCase().replace(/\s+/g, '').replace(/đ/g, 'd');

// Ô có thể nhập nhiều số (VD Số CV: "827/CV, 836/CV") -> tách thành từng số
const splitDocNos = (s) => String(s || '').split(/[,;\n]+/).map(x => x.trim()).filter(Boolean);

// Chuẩn hóa số hợp đồng (tự thêm đuôi /HĐ-TCS-KH như khi lưu) để so trùng
const normalizeContractNo = (s) => {
  const n = normalizeDocNo(s);
  if (!n) return '';
  return /\/hd-tcs-kh$/.test(n) ? n : `${n}/hd-tcs-kh`;
};

// ===== SỐ VĂN BẢN ĐÁNH LẠI TỪ ĐẦU MỖI NĂM: chỉ coi là trùng khi cùng số VÀ cùng năm =====
// Năm lấy theo ngày của chính văn bản; chưa ghi ngày thì theo ngày gần nhất trong đơn hàng (giống máy chủ)
const docYear = (...dates) => {
  const d = dates.map(x => String(x || '').trim()).find(x => /^(19|20)\d\d-\d\d-\d\d/.test(x));
  return d ? d.slice(0, 4) : String(new Date().getFullYear());
};
const yearKey = (year, no) => (no ? `${year}:${no}` : '');
const cvYear = (o) => docYear(o.cvDate, o.orderDate);
const decisionYear = (o) => docYear(o.decisionDate, o.orderDate);
const invitationYear = (o, r) => docYear(r.invitationDate, o.decisionDate, o.orderDate);
const supplierDecisionYear = (o, r) => docYear(r.supplierDecisionDate, o.decisionDate, o.orderDate);
const orderContractYear = (o, r, rc) => docYear(rc.contractDate, r.supplierDecisionDate, o.decisionDate, o.orderDate);
const cvKeysOf = (o) => splitDocNos(o.cvNumber).map(x => yearKey(cvYear(o), normalizeDocNo(x)));
const decisionKeyOf = (o) => yearKey(decisionYear(o), normalizeDocNo(o.decisionNumber));
const invitationKeyOf = (o, r) => yearKey(invitationYear(o, r), normalizeDocNo(r.invitationNumber));
const supplierDecisionKeyOf = (o, r) => yearKey(supplierDecisionYear(o, r), normalizeDocNo(r.supplierDecisionNumber));
const orderContractKeyOf = (o, r, rc) => yearKey(orderContractYear(o, r, rc), normalizeContractNo(rc.contractNumber));
const contractKeyOf = (c) => yearKey(docYear(c.signedAt), normalizeContractNo(c.code));
// Tìm hợp đồng bên mục Hợp đồng ứng với số HĐ ghi trong đơn hàng
const findOrderContract = (contracts, o, r, rc) => {
  const no = normalizeContractNo(rc.contractNumber);
  if (!no) return undefined;
  const same = contracts.filter(c => normalizeContractNo(c.code) === no);
  return same.find(c => c.orderId === o.id)
    || same.find(c => contractKeyOf(c) === orderContractKeyOf(o, r, rc))
    || (same.length === 1 && !rc.contractDate ? same[0] : undefined);
};

const orderLabel = (o) => `đơn hàng ${o?.orderNumber || '(chưa có số)'}`;

// ===== ĐỐI SOÁT VỚI PHẦN MỀM CÔNG TY (Báo cáo tổng hợp mua sắm vật tư phụ tùng - số 13) =====
// File chỉ được đọc ngay trên máy người dùng, không gửi lên máy chủ. So theo tiền chưa VAT, khớp từng đồng.

// Đọc file .xlsx (thực chất là file zip chứa XML) không cần thư viện ngoài
const readXlsxRows = async (file) => {
  const buf = new Uint8Array(await file.arrayBuffer());
  const dv = new DataView(buf.buffer);
  if (buf.length < 22 || dv.getUint32(0, true) !== 0x04034b50) throw new Error('File không phải dạng .xlsx. Mở file bằng Excel, chọn Lưu dưới dạng "Excel Workbook (.xlsx)" rồi thử lại.');
  if (typeof DecompressionStream === 'undefined') throw new Error('Trình duyệt này quá cũ, không đọc được file Excel. Cập nhật trình duyệt hoặc dùng Chrome / Edge trên máy tính.');
  let e = buf.length - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('File Excel bị hỏng, xuất lại từ phần mềm rồi thử lại.');
  const entries = {};
  let p = dv.getUint32(e + 16, true);
  const count = dv.getUint16(e + 10, true);
  const td = new TextDecoder('utf-8');
  for (let i = 0; i < count && dv.getUint32(p, true) === 0x02014b50; i++) {
    const nameLen = dv.getUint16(p + 28, true);
    entries[td.decode(buf.subarray(p + 46, p + 46 + nameLen))] = {
      method: dv.getUint16(p + 10, true), size: dv.getUint32(p + 20, true), offset: dv.getUint32(p + 42, true)
    };
    p += 46 + nameLen + dv.getUint16(p + 30, true) + dv.getUint16(p + 32, true);
  }
  const readXml = async (name) => {
    const en = entries[name];
    if (!en) return null;
    const start = en.offset + 30 + dv.getUint16(en.offset + 26, true) + dv.getUint16(en.offset + 28, true);
    const raw = buf.slice(start, start + en.size);
    const text = en.method === 0
      ? td.decode(raw)
      : await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    return new DOMParser().parseFromString(text, 'application/xml');
  };
  const byTag = (node, tag) => Array.from(node.getElementsByTagNameNS('*', tag));
  const joinText = (node) => byTag(node, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');
  const sst = await readXml('xl/sharedStrings.xml');
  const shared = sst ? byTag(sst, 'si').map(joinText) : [];
  const sheetNames = Object.keys(entries).filter(n => /^xl\/worksheets\/[^/]+\.xml$/.test(n)).sort();
  const sheets = [];
  for (const name of sheetNames) {
    const xml = await readXml(name);
    const rows = [];
    byTag(xml, 'row').forEach(r => {
      const cells = {};
      byTag(r, 'c').forEach(c => {
        const col = (c.getAttribute('r') || '').replace(/\d+/g, '');
        const type = c.getAttribute('t');
        const v = byTag(c, 'v')[0];
        let val = null;
        if (type === 'inlineStr') val = joinText(c);
        else if (v && type === 's') val = shared[Number(v.textContent)];
        else if (v && (type === 'str' || type === 'd')) val = v.textContent;
        else if (v && type !== 'e' && type !== 'b') val = Number(v.textContent);
        if (val !== null && val !== undefined && val !== '') cells[col] = val;
      });
      rows.push(cells);
    });
    sheets.push(rows);
  }
  return sheets;
};

const reconText = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/đ/g, 'd').replace(/[^a-z0-9]/g, '');

const reconDate = (v) => {
  if (typeof v === 'number' && v > 20000 && v < 80000) return new Date(Math.round((Math.floor(v) - 25569) * 86400000)).toISOString().slice(0, 10);
  const s = String(v ?? '').trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
};

// Số tiền: trả về NaN nếu ô có chữ không đọc được (không âm thầm coi là 0)
const reconMoney = (v) => {
  if (v === undefined || v === null || v === '') return 0;
  if (typeof v === 'number') return v;
  const s = String(v).trim();
  if (/^-?\d{1,3}([.,]\d{3})+$/.test(s)) return Number(s.replace(/[.,]/g, ''));
  return /^-?\d+$/.test(s) ? Number(s) : NaN;
};

// "3692.2026", "3692/HĐ-TCS-KH", "3692/2026/HĐ-TCS-KH" -> "3692"
const reconContractKey = (code) => normalizeContractNo(code).replace(/\/hd-tcs-kh$/, '').replace(/[./-]20\d\d$/, '').replace(/^0+(?=\d)/, '');

const reconPeriod = (texts) => {
  const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  const p2 = (n) => String(n).padStart(2, '0');
  for (const t of texts) {
    const s = String(t);
    const d = s.match(/\d{1,2}\/\d{1,2}\/\d{4}/g);
    if (d && d.length >= 2) return { from: reconDate(d[0]), to: reconDate(d[1]), label: s.trim() };
    const n = reconText(s);
    let m = /^canam(20\d\d)$/.exec(n);
    if (m) return { from: `${m[1]}-01-01`, to: `${m[1]}-12-31`, label: s.trim() };
    m = /^thang(\d{1,2})(?:nam)?(20\d\d)$/.exec(n);
    if (m && +m[1] >= 1 && +m[1] <= 12) return { from: `${m[2]}-${p2(m[1])}-01`, to: `${m[2]}-${p2(m[1])}-${lastDay(+m[2], +m[1])}`, label: s.trim() };
    m = /^quy(iv|i{1,3}|[1-4])(?:nam)?(20\d\d)$/.exec(n);
    if (m) {
      const q = { i: 1, ii: 2, iii: 3, iv: 4 }[m[1]] || Number(m[1]);
      return { from: `${m[2]}-${p2(q * 3 - 2)}-01`, to: `${m[2]}-${p2(q * 3)}-${lastDay(+m[2], q * 3)}`, label: s.trim() };
    }
  }
  return null;
};

const parseReport13 = (sheets) => {
  let rows = null, head = -1, col = null;
  for (const rs of sheets) {
    head = rs.findIndex(r => {
      const names = Object.values(r).map(reconText);
      return names.includes('sohdong') && names.includes('giatrithuchientrongky');
    });
    if (head >= 0) { rows = rs; break; }
  }
  if (!rows) throw new Error('Không thấy cột "Số h.đồng" và "Giá trị thực hiện trong kỳ". Chọn đúng file xuất từ Báo cáo tổng hợp mua sắm vật tư phụ tùng (số 13).');
  const find = (key) => Object.keys(rows[head]).find(c => reconText(rows[head][c]) === key);
  col = { no: find('sohdong'), date: find('ngayky'), done: find('giatrithuchientrongky'), goods: find('hanghoadactinhchuyeu') };

  const items = [];
  let total = null, partner = '';
  for (const r of rows.slice(head + 1)) {
    const first = reconText(r.A), no = String(r[col.no] ?? '').trim();
    if (first === 'tongcong' || reconText(no) === 'tongso') {
      if (r[col.done] !== undefined) total = reconMoney(r[col.done]);
      if (first === 'tongcong') break;
      continue;
    }
    if (!no) continue;
    const signedAt = reconDate(r[col.date]);
    const isContract = /^\d/.test(no) && (signedAt || (r[col.goods] !== undefined && r[col.date] === undefined));
    if (!isContract) {
      partner = typeof r[col.date] === 'string' && r[col.date].trim() ? r[col.date].trim() : no;
      continue;
    }
    const amount = reconMoney(r[col.done]);
    if (Number.isNaN(amount)) throw new Error(`Không đọc được số tiền của HĐ ${no} trong file ("${r[col.done]}").`);
    const key = reconContractKey(no);
    const same = items.find(x => x.key === key && x.signedAt === signedAt && x.partner === partner);
    if (same) same.amount += amount;
    else items.push({ no, key, signedAt, partner, amount });
  }
  if (items.length === 0) throw new Error('File không có hợp đồng nào.');
  const sum = items.reduce((s, x) => s + x.amount, 0);
  return { items, sum, total, period: reconPeriod(rows.slice(0, head).flatMap(r => Object.values(r))) };
};

// So từng hợp đồng. Trả về danh sách đã xếp: cần xem trước, khớp sau.
const reconcileReport = ({ items, contracts, ownerId, from, to, others = [] }) => {
  const cents = (n) => Math.round((Number(n) || 0) * 100);
  const isMine = (c) => c.createdBy === ownerId || c.assignedTo === ownerId;
  const measure = (c) => {
    const inPeriod = [], outPeriod = [], noDate = [];
    (c.imports || []).forEach(i => {
      const d = String(i.date || '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) noDate.push(i);
      else if (d >= from && d <= to) inPeriod.push(i);
      else outPeriod.push(i);
    });
    return { inPeriod, outPeriod, noDate, web: inPeriod.reduce((s, i) => s + (Number(i.value) || 0), 0) };
  };
  const byKey = {};
  contracts.forEach(c => { const k = reconContractKey(c.code); if (k) (byKey[k] = byKey[k] || []).push(c); });
  const used = new Set(), match = new Map();
  const year = (d) => String(d || '').slice(0, 4);
  // Số HĐ đánh lại từ đầu mỗi năm: ghép đúng năm ký; chỉ khi một bên chưa ghi ngày ký mới ghép theo số
  [true, false].forEach(needYear => items.forEach((it, i) => {
    if (match.has(i)) return;
    const c = (byKey[it.key] || []).filter(x => !used.has(x.id) && (needYear ? it.signedAt && year(x.signedAt) === year(it.signedAt) : !it.signedAt || !x.signedAt))
      .sort((a, b) => Number(isMine(b)) - Number(isMine(a)))[0];
    if (c) { used.add(c.id); match.set(i, c); }
  }));
  const out = items.map((it, i) => {
    const c = match.get(i);
    const base = { id: `f${i}`, no: it.no, partner: it.partner, file: it.amount, contract: c || null };
    if (!c && others.includes(i)) return { ...base, status: 'other' }; // máy chủ báo: có trên web nhưng của người khác
    if (!c) return { ...base, status: 'missing', sameNo: (byKey[it.key] || []).find(x => !used.has(x.id) && isMine(x)) || null, fileSigned: it.signedAt };
    if (!isMine(c)) return { ...base, status: 'other' };
    const m = measure(c);
    const diff = (cents(m.web) - cents(it.amount)) / 100;
    return { ...base, ...m, diff, status: diff === 0 ? 'ok' : 'diff' };
  });
  contracts.forEach(c => {
    if (used.has(c.id) || !isMine(c) || c.isSale) return;
    const m = measure(c);
    if (m.inPeriod.length === 0) return;
    out.push({ id: `w${c.id}`, no: c.code, partner: c.partner, file: null, contract: c, ...m, status: 'webOnly' });
  });
  const rank = { diff: 0, missing: 1, webOnly: 2, other: 3, ok: 4 };
  return out.sort((a, b) => rank[a.status] - rank[b.status] || Math.abs(b.diff || 0) - Math.abs(a.diff || 0));
};

// ====== ĐỌC HỢP ĐỒNG / HOÁ ĐƠN TỪ FILE PDF ======
// Đọc ngay trên máy người dùng: file không gửi cho bên thứ ba. Trình duyệt chỉ tải bộ đọc (thư viện mã nguồn mở) về máy.
const OWN_TAX_CODE = '5702053837'; // Công ty CP Than Cao Sơn - TKV
// Mã số thuế in sẵn trên hoá đơn nhưng không phải bên mua / bên bán: Tập đoàn TKV, các hãng phần mềm hoá đơn
const IGNORED_TAX_CODES = ['5700100256', '0101243150', '0104128565', '0105987432', '0101300842', '0106026495', '0101360697'];
const PDF_LIB = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/legacy/build/';
const OCR_LIB = 'https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/';
const OCR_CORE = 'https://cdn.jsdelivr.net/npm/tesseract.js-core@6.1.2';
const OCR_LANG = 'https://cdn.jsdelivr.net/npm/@tesseract.js-data/vie@1.0.0/4.0.0_best_int';
const PDF_MAX_OCR_PAGES = 10;

// Bỏ dấu nhưng giữ nguyên độ dài chuỗi, để vị trí tìm được dùng lại trên chuỗi gốc
const pdfFold = (s) => Array.from(String(s || '')).map(ch => {
  if ('đĐðÐ'.includes(ch)) return 'd';
  const base = ch.normalize('NFD')[0].toLowerCase();
  return base.length === ch.length ? base : ch;
}).join('');

// Bộ nhận dạng chữ hay nuốt dấu cách ("Sốtàikhoản"): tách lại các cụm từ cần tìm
const PDF_PHRASES = ['so tai khoan', 'ma so thue', 'ngan hang', 'dia chi', 'dien thoai', 'ben mua', 'ben ban', 'cong ty', 'hop dong', 'thoi gian', 'thoi han', 'giao hang',
  'thuc hien', 'den het ngay', 'het ngay', 'gia hop dong', 'chua bao gom', 'da bao gom', 'bao gom thue', 'cong tien hang', 'tien thue', 'hom nay', 'can cu', 'cao son', 'tong cong', 'tien thanh toan', 'ten don vi', 'nguoi mua hang'];
const pdfUnglue = (text) => PDF_PHRASES.reduce((t, phrase) => {
  const words = phrase.split(' ');
  const re = new RegExp(words.join('( ?)'), 'g');
  const f = pdfFold(t);
  let out = '', last = 0, m;
  while ((m = re.exec(f))) {
    if (!m.slice(1).some(g => g === '')) continue;
    let at = m.index;
    out += t.slice(last, at);
    words.forEach((w, i) => { out += (i ? ' ' : '') + t.slice(at, at + w.length); at += w.length + (m[i + 1] || '').length; });
    if (/[a-z]/.test(f[at] || '')) out += ' ';
    last = at;
  }
  return out + t.slice(last);
}, text);

// Mã số thuế Việt Nam có số kiểm tra ở cuối: đọc nhầm 1 chữ số là phát hiện được
const isTaxCode = (s) => {
  if (!/^\d{10}$/.test(s)) return false;
  const sum = [31, 29, 23, 19, 17, 13, 7, 5, 3].reduce((t, w, i) => t + w * Number(s[i]), 0);
  return 10 - (sum % 11) === Number(s[9]);
};

const pdfAmounts = (s) => {
  const out = [];
  const re = /\d{1,3}(?:[.,]\d{3})+(?![\d])|\d{4,}/g;
  let m;
  while ((m = re.exec(s))) { const n = Number(m[0].replace(/[.,]/g, '')); if (n >= 1000 && n < 1e13) out.push(n); }
  return out;
};

const pdfDate = (d, m, y) => {
  const dd = Number(d), mm = Number(m), yy = Number(y);
  const t = new Date(Date.UTC(yy, mm - 1, dd));
  if (t.getUTCFullYear() !== yy || t.getUTCMonth() !== mm - 1 || t.getUTCDate() !== dd) return '';
  return `${yy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
};

const pdfLongDate = (f) => {
  const re = /ngay\s*(?:\([a-z]+\))?\s*:?\s*(\d{1,2})\s*thang\s*(?:\([a-z]+\))?\s*(\d{1,2})\s*nam\s*(?:\([a-z]+\))?\s*(20\d\d)/g;
  let m;
  while ((m = re.exec(f))) { const d = pdfDate(m[1], m[2], m[3]); if (d) return d; }
  return '';
};

// Tìm bộ ba tiền hàng + thuế = tổng, thuế đúng 5/8/10% tiền hàng. Chỉ nhận số tiền khi ba số khớp nhau.
const pdfMoney = (text, f) => {
  const near = (labels) => {
    for (const re of labels) {
      const g = new RegExp(re, 'g');
      let m;
      while ((m = g.exec(f))) {
        const tail = text.slice(m.index + m[0].length);
        const line = pdfAmounts(tail.split('\n')[0]);
        if (line.length) return line[line.length - 1];
        const next = pdfAmounts(tail.split('\n').slice(1, 2).join(''));
        if (next.length) return next[next.length - 1];
      }
    }
    return null;
  };
  const fits = (n, v, t) => n > 0 && Math.abs(n + v - t) <= 1;
  const rateOf = (n, v) => ['8', '10', '5'].find(r => Math.abs(n * Number(r) / 100 - v) <= Math.max(5, n * 0.000001)) || null;
  let net = near(['gia hop dong chua (?:bao gom )?thue', 'cong tien hang', 'tong tien (?:hang )?(?:chua|truoc) (?:co )?thue', 'thanh tien (?:chua|truoc) (?:co )?thue', 'chua (?:bao gom|co) thue']);
  let vat = near(['tien thue gtgt', 'tong tien thue', 'tien thue', 'thue gtgt', 'thue vat']);
  let total = near(['tong (?:cong )?(?:so )?tien thanh toan', 'tong cong thanh toan', 'gia hop dong da (?:bao gom )?thue', 'da (?:bao gom|co) thue', 'tong cong', 'tong thanh toan']);
  let ok = net && vat && total && fits(net, vat, total);
  let rate = ok ? rateOf(net, vat) : null;
  if (!ok || !rate) {
    const all = Array.from(new Set(pdfAmounts(text))).filter(n => n < 1e12).sort((a, b) => b - a).slice(0, 400);
    const has = new Set(all);
    let best = null;
    for (const t of all) {
      for (const r of [8, 10, 5]) {
        const guess = Math.round(t / (1 + r / 100));
        for (let k = -3; k <= 3 && !best; k++) {
          const n = guess + k;
          if (has.has(n) && has.has(t - n) && Math.abs(n * r / 100 - (t - n)) <= 5) best = { net: n, vat: t - n, total: t, rate: String(r) };
        }
        if (best) break;
      }
      if (best) break;
    }
    if (best && (!ok || best.total === total)) return { ...best, checked: true };
  }
  if (ok && rate) return { net, vat, total, rate, checked: true };
  // Hoá đơn có cả hàng 8% lẫn 10%: tách ngược từ tổng thuế
  if (ok && /8\s*%/.test(f) && /10\s*%/.test(f) && vat > net * 0.08 && vat < net * 0.1) {
    const vat8 = Math.round((net * 0.1 - vat) / 0.02 * 0.08);
    return { net, vat, total, rate: 'MIXED', vat8, vat10: vat - vat8, checked: false, mixed: true };
  }
  if (ok) return { net, vat, total, rate: null, checked: false };
  if (net && total && net === total && /khong chiu thue|kct|thue suat[^\n]{0,30}\b0\s*%/.test(f)) return { net, vat: 0, total, rate: '0', checked: true };
  return { net: net || null, vat: null, total: total || null, rate: null, checked: false };
};

const PDF_COMPANY = /(?:tong cong ty|cong ty|chi nhanh|doanh nghiep|ho kinh doanh|hop tac xa|xi nghiep|cua hang|nha may|trung tam|vien )/;

const pdfCleanName = (s) => String(s || '').replace(/\((?:sau day|goi)[^)]*\)?/i, '').replace(/\(\s*sau\s+đây.*$/i, '')
  .replace(/\s*\([^)]*(?:bên|gọi)[^)]*\)?.*$/i, '')
  .replace(/^[\s:.\-–_|]+|[\s:.,;\-–_|]+$/g, '').replace(/\s+/g, ' ').trim();

// Đọc tên, MST, tài khoản của một bên trong đoạn chữ của bên đó
const pdfParty = (seg) => {
  const lines = seg.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const folded = lines.map(pdfFold);
  let taxCode = '';
  for (const m of seg.matchAll(/(?<!\d)(\d{10})(-\d{3})?(?!\d)/g)) {
    if (isTaxCode(m[1]) && m[1] !== OWN_TAX_CODE && !IGNORED_TAX_CODES.includes(m[1])) {
      // số điện thoại 10 số cũng có thể trùng quy tắc: ưu tiên số đứng sau chữ "Mã số thuế"
      const labelled = /(?:ma so thue|mst|tax code)[^\d]{0,40}$/.test(pdfFold(seg.slice(Math.max(0, m.index - 60), m.index)));
      if (labelled) { taxCode = m[1] + (m[2] || ''); break; }
      if (!taxCode && !/(?:dien thoai|tel|fax|phone|tai khoan)[^\d]{0,20}$/.test(pdfFold(seg.slice(Math.max(0, m.index - 40), m.index)))) taxCode = m[1] + (m[2] || '');
    }
  }
  let name = '';
  for (let i = 0; i < lines.length && !name; i++) {
    const m = PDF_COMPANY.exec(folded[i]);
    if (!m || /^(?:dia chi|so tai khoan|ngan hang)/.test(folded[i])) continue;
    const before = folded[i].slice(0, m.index).trim();
    if (before && !/[:.)]$/.test(before)) continue;
    let raw = lines[i].slice(m.index).split(/\s{3,}|\s(?=M[ãa] s[ốo] thu[ếe]|MST\b)/)[0];
    const next = lines[i + 1];
    const upper = (x) => x === x.toLocaleUpperCase('vi');
    if (next && !/[:\d]/.test(next) && upper(raw) && upper(next) && next.length < 80 && !/\(/.test(raw)) raw += ' ' + next;
    if (pdfFold(raw).includes('cao son')) continue;
    name = pdfCleanName(raw);
  }
  const banks = [];
  lines.forEach((l, i) => {
    const inBank = /tai khoan|stk|bank account/.test(folded[i]) || (/ngan hang/.test(folded[i]) && /\d{6}/.test(l.replace(/ /g, '')));
    if (!inBank) return;
    const start = Math.max(0, folded[i].search(/tai khoan|stk/));
    const m = /\d(?:[ .]?\d){5,18}/.exec(l.slice(start));
    if (!m) return;
    const account = m[0].replace(/\D/g, '');
    if (account === taxCode.slice(0, 10) || account === OWN_TAX_CODE) return;
    let bank = l.slice(start + m.index + m[0].length).split(/M[ãa] s[ốo] thu[ếe]/)[0];
    const nf = folded[i + 1] || '';
    if (!/[a-z]{3}/.test(pdfFold(bank)) && /ngan hang|^tai /.test(nf)) bank = lines[i + 1].split(/M[ãa] s[ốo] thu[ếe]/)[0];
    else if (/(?:cn|chi nhanh|-|–)\s*$/.test(pdfFold(bank)) && nf && !nf.includes(':')) bank += ' ' + lines[i + 1];
    bank = pdfCleanName(bank).replace(/^(?:tại|mở tại)\s+/i, '');
    for (let k = 0; k < 2; k++) bank = bank.replace(/^ng[âa]n h[àa]ng\s*:?\s*/i, '');
    if (!banks.some(b => b.account === account)) banks.push({ account, bank });
  });
  let address = '';
  const ai = folded.findIndex(x => /^dia chi/.test(x));
  if (ai >= 0) {
    address = lines[ai].replace(/^[^:]{0,25}:/, '').replace(/^Địa chỉ\s*/i, '').split(/\s*Điện thoại/i)[0];
    if (lines[ai + 1] && !/:|tai khoan|dien thoai|ma so|\d{8}/.test(folded[ai + 1])) address += ' ' + lines[ai + 1];
    address = pdfCleanName(address);
  }
  const phoneLine = folded.findIndex(x => /dien thoai/.test(x));
  const pm = phoneLine >= 0 ? /0\d(?:[ .]?\d){7,9}/.exec(lines[phoneLine].slice(folded[phoneLine].search(/dien thoai/))) : null;
  return { name, taxCode, banks, address, phone: pm ? pm[0] : '' };
};

const pdfContractRefs = (text) => {
  const f = pdfFold(text);
  const out = [];
  for (const m of f.matchAll(/(\d[\d.]{0,7})\s*\/\s*(?:20\d\d\s*\/\s*)?hd\s*-\s*tcs/g)) {
    const no = m[1].replace(/\.+$/, '');
    const d = /^[^\n]{0,20}\s*ngay\s*(\d{1,2})[/.-](\d{1,2})[/.-](20\d\d)/.exec(f.slice(m.index + m[0].length, m.index + m[0].length + 60));
    if (!out.some(x => x.no === no)) out.push({ no, date: d ? pdfDate(d[1], d[2], d[3]) : '' });
  }
  if (out.length === 0) {
    for (const m of f.matchAll(/(?:hop dong|\bhd)\s*(?:kinh te\s*)?so\s*:?\s*(\d{1,6})(?!\d)/g)) if (!out.some(x => x.no === m[1])) out.push({ no: m[1], date: '' });
  }
  return out;
};

const pdfKind = (text) => {
  const f = pdfFold(text);
  if (/hoa don/.test(f) && /ky hieu|serial/.test(f) && /\b[1-7]\s?[ck]\s?\d{2}\s?[tdlmnbghx][a-z0-9]{2}\b/.test(f)) return 'invoice';
  if (/hop dong/.test(f.slice(0, 1500)) && /ben (?:mua|ban|a|b)\b/.test(f)) return 'contract';
  return 'unknown';
};

const parseInvoiceText = (raw) => {
  // Bỏ dòng cuối trang của hãng phần mềm hoá đơn
  const text = raw.split('\n').filter(l => !/don vi cung cap (?:hoa don|giai phap|dich vu)|phat hanh boi|cung cap boi|phan mem|tra cuu/.test(pdfFold(l))).join('\n');
  const f = pdfFold(text);
  const serial = (/\b([1-7]\s?[ck]\s?\d{2}\s?[tdlmnbghx][a-z0-9]{2})\b/.exec(f) || [])[1] || '';
  const noRe = /(?:^|[^a-z])so\s*(?:\((?:no|number)\.?\))?\s*[.:]\s*(\d{1,8})(?![\d/]|\s*\/)/g;
  const nos = Array.from(f.matchAll(noRe)).map(m => m[1]);
  const invoiceNum = nos.find(n => n.length === 8) || nos[0] || '';
  // Hoá đơn luôn in bên bán ở trên, bên mua ở dưới
  const buyerAt = f.search(/ho (?:va )?ten nguoi mua|ho ten khach hang|nguoi mua hang|ten nguoi mua|don vi mua|ten don vi|\(buyer\)/);
  const tableAt = f.slice(Math.max(0, buyerAt)).search(/\bstt\b|ten hang hoa/);
  const cut = buyerAt < 0 ? f.length : buyerAt;
  const end = tableAt < 0 ? f.length : Math.max(0, buyerAt) + tableAt;
  // Có mẫu in tiêu đề (tên bên bán) bên dưới phần người mua: khi đó chỉ dựa vào thứ tự mã số thuế
  const sellerSeg = text.slice(0, cut), buyerSeg = text.slice(cut, end);
  const ownSeller = sellerSeg.replace(/ /g, '').includes(OWN_TAX_CODE), ownBuyer = buyerSeg.replace(/ /g, '').includes(OWN_TAX_CODE);
  let direction = '';
  if (ownBuyer && !ownSeller) direction = 'buy';
  else if (ownSeller && !ownBuyer) direction = 'sell';
  else if (/cao son/.test(pdfFold(buyerSeg)) && !/cong ty[^\n]*cao son/.test(pdfFold(sellerSeg))) direction = 'buy';
  else if (/cong ty[^\n]*cao son/.test(pdfFold(sellerSeg)) && !/cao son/.test(pdfFold(buyerSeg))) direction = 'sell';
  const party = pdfParty(direction === 'sell' ? buyerSeg : sellerSeg);
  return {
    kind: 'invoice', direction, party, invoiceNum, serial: serial.replace(/\s/g, '').toUpperCase(),
    date: pdfLongDate(f), money: pdfMoney(text, f), refs: pdfContractRefs(text)
  };
};

const parseContractText = (text) => {
  const f = pdfFold(text);
  const headEnd = (() => { const i = f.search(/can cu|hom nay|ben mua|ben ban/); return i > 100 ? i : 1500; })();
  const head = f.slice(0, headEnd);
  const noM = /so\s*[:.]?\s*(\d[\d.]{0,7})\s*\/\s*(?:20\d\d\s*\/)?\s*h/.exec(head) || /(\d{1,6})\s*\/\s*(?:20\d\d\s*\/)?\s*hd\s*-?\s*tcs/.exec(head);
  const code = noM ? noM[1].replace(/\.+$/, '') : '';
  let signedAt = pdfLongDate(f.slice(0, 4000));
  if (!signedAt) { const m = /hom nay[^\n]{0,40}ngay\s*(\d{1,2})[/.-](\d{1,2})[/.-](20\d\d)/.exec(f); if (m) signedAt = pdfDate(m[1], m[2], m[3]); }

  // Hai bên ký hợp đồng
  const heads = Array.from(f.matchAll(/(?:^|\n)[^a-z\n]{0,6}(?:dai dien\s+)?(ben (?:mua|ban|a|b))\b([^\n]{0,120})/g))
    .map(m => ({ at: m.index, role: m[1], line: m[0] })).filter(h => /cong ty|doanh nghiep|ho kinh doanh|hop tac xa|chi nhanh|xi nghiep|cua hang|ben ban|ben mua|[:(]/.test(h.line)).slice(0, 2);
  let direction = '', party = { name: '', taxCode: '', banks: [], address: '', phone: '' };
  if (heads.length === 2) {
    const stop = f.slice(heads[1].at + 10).search(/hai ben (?:thong nhat|thoa thuan|cung|dong y)|(?:sau khi|cung nhau)|\n[^a-z\n]{0,4}d[il1]eu\s*[1l]\b/);
    const segs = [text.slice(heads[0].at, heads[1].at), text.slice(heads[1].at, stop < 0 ? heads[1].at + 1500 : heads[1].at + 10 + stop)];
    const isOwn = (s) => s.replace(/[ .]/g, '').includes(OWN_TAX_CODE) || /cao son/.test(pdfFold(s).split('\n').filter(Boolean).slice(0, 2).join(' '));
    const own = isOwn(segs[0]) ? 0 : isOwn(segs[1]) ? 1 : -1;
    if (own >= 0) {
      const line = heads[own].line + ' ' + (/ben (?:mua|ban)/.exec(pdfFold(segs[own])) || [''])[0];
      if (/ben mua/.test(line)) direction = 'buy';
      else if (/ben ban/.test(line)) direction = 'sell';
      else if (/ben mua/.test(pdfFold(segs[1 - own]))) direction = 'sell';
      else if (/ben ban/.test(pdfFold(segs[1 - own]))) direction = 'buy';
      party = pdfParty(segs[1 - own]);
    }
  }

  // Hạn giao hàng = ngày hết hạn hợp đồng
  let expiresAt = '', expiresHow = '';
  const inTime = f.matchAll(/(?:thoi (?:gian|han)|tien do)\s*(?:va dia diem\s*)?(?:giao(?: nhan)?(?: hang)?|thuc hien|cung cap|hoan thanh)/g);
  for (const m of inTime) {
    const seg = f.slice(m.index, m.index + 420);
    const d = /(?:den|truoc|cham nhat|het)\s+(?:het\s+)?(?:la\s+)?(?:ngay\s*)?(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(20\d\d)/.exec(seg)
      || /(?:den|truoc|cham nhat|het)\s+(?:het\s+)?(?:la\s+)?ngay\s*(\d{1,2})\s*thang\s*(\d{1,2})\s*nam\s*(20\d\d)/.exec(seg);
    if (d && pdfDate(d[1], d[2], d[3])) { expiresAt = pdfDate(d[1], d[2], d[3]); expiresHow = 'date'; break; }
    const n = /(?:trong vong|trong|la)\s*(\d{1,3})\s*(?:\([^)]*\)\s*)?ngay\s*,?\s*(?:ke\s*)?tu\s*(?:khi\s*)?ngay\s*(?:ky|hop dong|hai ben ky)/.exec(seg);
    if (n && signedAt && !expiresAt) {
      const t = new Date(signedAt + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + Number(n[1]));
      expiresAt = t.toISOString().slice(0, 10); expiresHow = 'days';
    }
  }
  if (signedAt && expiresAt && expiresAt < signedAt) { expiresAt = ''; expiresHow = ''; }
  return { kind: 'contract', direction, party, code, signedAt, expiresAt, expiresHow, money: pdfMoney(text, f) };
};

const parsePdfText = (raw) => {
  const text = pdfUnglue(raw);
  const kind = pdfKind(text);
  if (kind === 'invoice') return parseInvoiceText(text);
  if (kind === 'contract') return parseContractText(text);
  return { kind: 'unknown' };
};

// Xếp chữ của trang PDF thành từng dòng như nhìn thấy trên giấy
const pdfItemsToText = (items) => {
  const its = items.filter(i => i.str && i.str.trim()).map(i => ({ s: i.str, x: i.transform[4], y: i.transform[5], w: i.width, h: Math.abs(i.transform[3]) || i.height || 10 }));
  its.sort((a, b) => b.y - a.y || a.x - b.x);
  const rows = [];
  its.forEach(i => {
    const r = rows.find(q => Math.abs(q.y - i.y) < Math.min(q.h, i.h) * 0.4);
    if (r) r.list.push(i); else rows.push({ y: i.y, h: i.h, list: [i] });
  });
  return rows.map(r => {
    r.list.sort((a, b) => a.x - b.x);
    let out = '', end = null;
    r.list.forEach(i => {
      const gap = end === null ? 0 : i.x - end;
      out += (gap > i.h * 1.5 ? '    ' : gap > i.h * 0.12 ? ' ' : '') + i.s;
      end = i.x + i.w;
    });
    return out;
  }).join('\n').normalize('NFC');
};

let pdfLibPromise = null;
const loadPdfLib = () => {
  if (!pdfLibPromise) {
    const url = PDF_LIB + 'pdf.min.mjs';
    pdfLibPromise = import(/* @vite-ignore */ url).then(lib => { lib.GlobalWorkerOptions.workerSrc = PDF_LIB + 'pdf.worker.min.mjs'; return lib; });
    pdfLibPromise.catch(() => { pdfLibPromise = null; });
  }
  return pdfLibPromise;
};

const loadOcrLib = () => new Promise((resolve, reject) => {
  const w = window as any;
  if (w.Tesseract) { resolve(w.Tesseract); return; }
  const s = document.createElement('script');
  s.src = OCR_LIB + 'tesseract.min.js';
  s.crossOrigin = 'anonymous';
  s.onload = () => resolve(w.Tesseract);
  s.onerror = () => { s.remove(); reject(new Error('NETWORK')); };
  document.head.appendChild(s);
});

const contractIsComplete = (r) => r.kind === 'contract' && r.code && r.signedAt && r.expiresAt && r.party.name && r.party.taxCode && r.money.checked;

// Đọc file PDF. onStep(chữ báo tiến độ); isCancelled() để dừng giữa chừng.
const readPdfDocument = async (file, onStep = (_s) => {}, isCancelled = () => false) => {
  onStep('Đang mở file...');
  let lib;
  try { lib = await loadPdfLib(); } catch (e) { throw new Error('Không tải được bộ đọc PDF. Kiểm tra mạng rồi thử lại, hoặc nhập tay.'); }
  let doc;
  try { doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise; }
  catch (e) { throw new Error(e?.name === 'PasswordException' ? 'File PDF có mật khẩu nên không đọc được.' : 'File PDF bị lỗi, không mở được.'); }
  let worker = null;
  try {
    let text = '';
    const pages = Math.min(doc.numPages, 30);
    for (let n = 1; n <= pages; n++) text += pdfItemsToText((await (await doc.getPage(n)).getTextContent()).items) + '\n';
    let result = parsePdfText(text);
    if (result.kind !== 'unknown') return { ...result, scanned: false, pages: doc.numPages };

    // File scan (hoặc chữ dùng phông cũ không đọc được): nhận dạng chữ từ hình
    onStep('File scan, đang tải bộ nhận dạng chữ...');
    try {
      const T = await loadOcrLib() as any;
      worker = await T.createWorker('vie', 1, { workerPath: OCR_LIB + 'worker.min.js', corePath: OCR_CORE, langPath: OCR_LANG });
      await worker.setParameters({ tessedit_pageseg_mode: '6', user_defined_dpi: '200' });
    } catch (e) { throw new Error('Không tải được bộ nhận dạng chữ. Kiểm tra mạng rồi thử lại, hoặc nhập tay.'); }
    const max = Math.min(doc.numPages, PDF_MAX_OCR_PAGES);
    text = '';
    for (let n = 1; n <= max; n++) {
      if (isCancelled()) throw new Error('CANCELLED');
      onStep(`File scan, đang đọc trang ${n}/${max}...`);
      const page = await doc.getPage(n);
      const viewport = page.getViewport({ scale: 200 / 72 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width); canvas.height = Math.round(viewport.height);
      await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
      text += (await worker.recognize(canvas)).data.text.normalize('NFC') + '\n';
      canvas.width = 0; canvas.height = 0;
      result = parsePdfText(text);
      if (contractIsComplete(result) || (result.kind === 'invoice' && result.money.checked && result.party.taxCode)) break;
    }
    return { ...result, scanned: true, pages: doc.numPages };
  } finally {
    if (worker) worker.terminate().catch(() => {});
    doc.destroy();
  }
};

// ====== CÀI WEB NHƯ ỨNG DỤNG TRÊN ĐIỆN THOẠI ======
// Khai báo ứng dụng ngay tại đây nên không phải sửa index.html. Các file biểu tượng nằm trong thư mục public.
const setupInstallableApp = () => {
  if (typeof document === 'undefined') return;
  const add = (tag, find, attrs) => {
    let el = document.head.querySelector(find);
    if (!el) { el = document.createElement(tag); document.head.appendChild(el); }
    Object.keys(attrs).forEach(k => el.setAttribute(k, attrs[k]));
  };
  add('link', 'link[rel="manifest"]', { rel: 'manifest', href: '/manifest.webmanifest' });
  add('link', 'link[rel="apple-touch-icon"]', { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' });
  [['theme-color', '#1e293b'], ['mobile-web-app-capable', 'yes'], ['apple-mobile-web-app-capable', 'yes'],
    ['apple-mobile-web-app-title', 'SMART VẬT TƯ'], ['apple-mobile-web-app-status-bar-style', 'default']]
    .forEach(([name, content]) => add('meta', `meta[name="${name}"]`, { name, content }));
};
setupInstallableApp();

// ====== PHÂN QUYỀN TỪNG NGƯỜI ======
// order / contract / task: 'none' = không thấy, 'view' = xem toàn bộ (không sửa), 'edit' = xem & sửa phần của mình
// weeklyWrite: viết báo cáo giao ban; weeklyView: xem tổng hợp giao ban cả phòng; directive: ghi chỉ đạo
// (Quyết toán, thanh lý nằm trong quyền Hợp đồng.) Máy chủ kiểm tra lại toàn bộ khi đọc và ghi.
const DEFAULT_PERMS = { order: 'edit', contract: 'edit', task: 'edit', weeklyWrite: true, weeklyView: false, directive: false };
const ADMIN_PERMS = { order: 'edit', contract: 'edit', task: 'edit', weeklyWrite: true, weeklyView: true, directive: true };
const PERM_LEVEL_LABELS = { none: 'Không thấy', view: 'Chỉ xem', edit: 'Xem & sửa' };
const PERM_AREAS = [
  { key: 'order', label: 'Đơn hàng' },
  { key: 'contract', label: 'Hợp đồng (gồm quyết toán, thanh lý)' },
  { key: 'task', label: 'Giao việc' }
];
const userPerms = (u) => (!u ? { order: 'none', contract: 'none', task: 'none', weeklyWrite: false, weeklyView: false, directive: false }
  : u.role === 'ADMIN' ? ADMIN_PERMS : { ...DEFAULT_PERMS, ...(u.perms || {}) });
const permsSummary = (u) => {
  if (u.role === 'ADMIN') return 'Toàn quyền';
  const p = userPerms(u);
  const parts = PERM_AREAS.filter(a => p[a.key] !== 'none').map(a => `${a.label.split(' (')[0]}: ${p[a.key] === 'edit' ? 'sửa' : 'xem'}`);
  const wk = [p.weeklyWrite && 'viết BC', p.weeklyView && 'xem tổng hợp', p.directive && 'chỉ đạo'].filter(Boolean);
  if (wk.length) parts.push(`Giao ban: ${wk.join(', ')}`);
  return parts.join(' • ') || 'Không có quyền nào';
};

// ===== LỊCH HẠN: TÍNH CÁC MỐC CẦN LÀM (dùng chung cho web và Google Apps Script gửi Zalo) =====
// Chỉ gồm việc CHƯA XONG: hợp đồng (hết hạn, hạn giao hồ sơ quyết toán, hạn thanh lý) và giao việc.
// Quyết toán / thanh lý phải làm trong tối đa 10 ngày (kể từ ngày nhập đủ giá trị / ngày hết hạn hợp đồng).
var AGENDA_SETTLE_DAYS = 10;
var AGENDA_LIQUIDATE_DAYS = 10;
var AGENDA_SOON_DAYS = 3;

function agendaAddDays(dateStr, n) {
  var p = String(dateStr).slice(0, 10).split('-').map(Number);
  var d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
  return d.toISOString().slice(0, 10);
}
function agendaDiff(a, b) {
  var pa = String(a).slice(0, 10).split('-').map(Number);
  var pb = String(b).slice(0, 10).split('-').map(Number);
  return Math.round((Date.UTC(pa[0], pa[1] - 1, pa[2]) - Date.UTC(pb[0], pb[1] - 1, pb[2])) / 86400000);
}
function agendaValidDate(s) {
  return /^\d{4}-\d{2}-\d{2}/.test(String(s || ''));
}

// opts: { contracts, tasks, users, userId, scope: 'mine' | 'all', perms, today: 'YYYY-MM-DD', fmtCode(code) }
function svAgendaItems(opts) {
  var out = [];
  var today = opts.today;
  var perms = opts.perms || {};
  var uid = opts.userId;
  var all = opts.scope === 'all';
  var fmt = opts.fmtCode || function (c) { return c || ''; };
  var nameOf = {};
  (opts.users || []).forEach(function (u) { nameOf[u.id] = u.fullName || u.username || ''; });

  if (perms.contract && perms.contract !== 'none') {
    (opts.contracts || []).forEach(function (c) {
      if (!c || (c.settlement && c.settlement.date)) return;
      var owners = [c.assignedTo, c.createdBy].filter(Boolean);
      if (!all && owners.indexOf(uid) < 0) return;
      var appendices = Array.isArray(c.appendices) ? c.appendices : [];
      var value = Math.max(0, (Number(c.totalValue) || 0) + appendices.reduce(function (s, ap) { return s + (Number(ap.valueAdjust) || 0); }, 0));
      var expires = c.expiresAt || '';
      appendices.forEach(function (ap) { if (ap.newExpiresAt && (!expires || ap.newExpiresAt > expires)) expires = ap.newExpiresAt; });
      var imports = (c.imports || []).filter(function (i) { return agendaValidDate(i.date); })
        .sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
      var total = imports.reduce(function (s, i) { return s + (Number(i.value) || 0); }, 0);
      var code = fmt(c.code);
      var who = nameOf[c.assignedTo] || nameOf[c.createdBy] || '';
      var base = { type: 'contract', refId: c.id, owner: who };
      if (value > 0 && total >= value) {
        var acc = 0, reached = imports.length ? imports[imports.length - 1].date : '';
        for (var k = 0; k < imports.length; k++) {
          acc += Number(imports[k].value) || 0;
          if (acc >= value) { reached = imports[k].date; break; }
        }
        if (!agendaValidDate(reached)) return;
        out.push(Object.assign({}, base, { key: 'settle:' + c.id, kind: 'settle', date: agendaAddDays(reached, AGENDA_SETTLE_DAYS),
          title: 'Hạn giao hồ sơ quyết toán HĐ ' + code, note: 'Nhập đủ giá trị ngày ' + reached.slice(8, 10) + '/' + reached.slice(5, 7) }));
      } else if (agendaValidDate(expires)) {
        if (agendaDiff(today, expires) <= 0) {
          out.push(Object.assign({}, base, { key: 'expire:' + c.id, kind: 'expire', date: expires.slice(0, 10),
            title: 'HĐ ' + code + ' hết hạn', note: imports.length ? 'Chưa nhập đủ giá trị' : 'Chưa nhập hàng' }));
        } else {
          out.push(Object.assign({}, base, { key: 'liquidate:' + c.id, kind: 'liquidate', date: agendaAddDays(expires, AGENDA_LIQUIDATE_DAYS),
            title: 'Hạn thanh lý HĐ ' + code, note: 'Hết hạn ngày ' + expires.slice(8, 10) + '/' + expires.slice(5, 7) }));
        }
      }
    });
  }

  if (perms.task && perms.task !== 'none') {
    (opts.tasks || []).forEach(function (t) {
      if (!t || !agendaValidDate(t.dueDate)) return;
      var pending = (t.subtasks || []).filter(function (st) {
        return st && st.status !== 'TRANSFERRED' && st.status !== 'APPROVED' && st.status !== 'PENDING_APPROVAL';
      });
      if (!all) pending = pending.filter(function (st) { return st.assigneeId === uid; });
      if (!pending.length) return;
      var names = pending.map(function (st) { return nameOf[st.assigneeId] || ''; }).filter(Boolean);
      out.push({ type: 'task', kind: 'task', key: 'task:' + t.id, refId: t.id, date: t.dueDate.slice(0, 10),
        title: t.title || 'Công việc', note: '', owner: names.join(', ') });
    });
  }

  out.forEach(function (it) {
    var d = agendaDiff(it.date, today);
    it.daysLeft = d;
    it.bucket = d < 0 ? 'overdue' : d === 0 ? 'today' : d <= AGENDA_SOON_DAYS ? 'soon' : 'later';
  });
  out.sort(function (a, b) { return a.date === b.date ? a.title.localeCompare(b.title) : a.date.localeCompare(b.date); });
  return out;
}

// ====== CẤP SỐ TỰ ĐỘNG: SỐ QĐ PHÊ DUYỆT & SỐ THƯ MỜI CHÀO GIÁ ======
// Phòng tự cấp riêng, mỗi năm đếm lại từ 1. Năm của số lấy theo ngày QĐ / ngày Thư mời.
// Số được cấp trên máy chủ (khoá dòng) nên 2 người bấm cùng lúc không bao giờ trùng.
const DOC_SERIES = {
  QD: { label: 'Quyết định phê duyệt', short: 'Số QĐ', suffix: 'QĐ-TCS-VT' },
  TM: { label: 'Thư mời chào giá', short: 'Số TM', suffix: 'TM-TCS-VT' }
};
const formatSeriesNo = (type, n) => `${n}/${DOC_SERIES[type].suffix}`;
// Đọc phần số từ "1410/QĐ-TCS-VT" (chấp nhận gõ khác hoa/thường, có dấu cách). Không đúng mẫu -> null
const parseSeriesNo = (type, value) => {
  const m = normalizeDocNo(value).match(/^0*(\d+)\/(.+)$/);
  if (!m || m[2] !== normalizeDocNo(DOC_SERIES[type].suffix)) return null;
  return parseInt(m[1], 10);
};
const yearOfDate = (dateStr) => {
  const y = parseInt(String(dateStr || '').slice(0, 4), 10);
  return Number.isFinite(y) && y > 1900 ? y : new Date().getFullYear();
};
// Liệt kê mọi số QĐ / TM đã dùng trong các đơn hàng
const collectSeriesEntries = (type, allOrders) => {
  const out = [];
  (allOrders || []).forEach(o => {
    if (type === 'QD') {
      const n = parseSeriesNo('QD', o.decisionNumber);
      if (n !== null) {
        const date = o.decisionDate || o.orderDate || '';
        out.push({ n, year: yearOfDate(date), date, raw: o.decisionNumber, orderId: o.id, orderNumber: o.orderNumber, createdByName: o.createdByName || '' });
      }
    } else {
      getNormalizedOrderRounds(o).forEach(r => {
        const n = parseSeriesNo('TM', r.invitationNumber);
        if (n !== null) {
          const date = r.invitationDate || o.decisionDate || o.orderDate || '';
          out.push({ n, year: yearOfDate(date), date, raw: r.invitationNumber, orderId: o.id, orderNumber: o.orderNumber, roundName: r.name || '', createdByName: o.createdByName || '' });
        }
      });
    }
  });
  return out;
};

const validateOrderData = (data, allOrders, allContracts = []) => {
  const errors = {};
  const trimDec = decisionKeyOf(data);
  const rounds = getNormalizedOrderRounds(data);
  const otherOrders = (allOrders || []).filter(o => o.id !== data.id);

  // 0. Kiểm tra trùng Số CV trên toàn hệ thống (ô này có thể nhập nhiều số, kiểm tra từng số)
  const cvList = splitDocNos(data.cvNumber);
  const seenCv = new Set();
  for (const cv of cvList) {
    const key = yearKey(cvYear(data), normalizeDocNo(cv));
    if (seenCv.has(key)) {
      errors.cvNumber = `Số CV "${cv}" bị nhập lặp lại 2 lần trong đơn hàng này!`;
      break;
    }
    seenCv.add(key);
    const dupCv = otherOrders.find(o => cvKeysOf(o).includes(key));
    if (dupCv) {
      errors.cvNumber = `Số CV "${cv}" năm ${cvYear(data)} đã có ở ${orderLabel(dupCv)}!`;
      break;
    }
  }

  // 1. Kiểm tra trùng lặp Số Quyết định & Số Thư mời trên toàn hệ thống
  if (trimDec) {
    const dupDec = otherOrders.find(o => decisionKeyOf(o) === trimDec);
    if (dupDec) {
      errors.decisionNumber = `Số Quyết định này của năm ${decisionYear(data)} đã tồn tại ở ${orderLabel(dupDec)}!`;
    }
  }

  const seenInvInCurrent = new Set();
  const seenSdInCurrent = new Set();
  const seenHdInCurrent = new Set();
  for (let i = 0; i < rounds.length; i++) {
    const r = rounds[i];
    const trimInv = invitationKeyOf(data, r);
    if (trimInv) {
      if (seenInvInCurrent.has(trimInv)) {
        errors[`round_${i}_invitationNumber`] = 'Số Thư mời này bị trùng giữa các đợt trong cùng đơn hàng!';
      } else {
        seenInvInCurrent.add(trimInv);
        const dupInvOther = otherOrders.find(o =>
          getNormalizedOrderRounds(o).some(or => invitationKeyOf(o, or) === trimInv)
        );
        if (dupInvOther) {
          errors[`round_${i}_invitationNumber`] = `Số Thư mời này của năm ${invitationYear(data, r)} đã tồn tại ở ${orderLabel(dupInvOther)}!`;
        }
      }
    }

    // Số QĐ lựa chọn nhà cung cấp
    const trimSd = supplierDecisionKeyOf(data, r);
    if (trimSd) {
      if (seenSdInCurrent.has(trimSd)) {
        errors[`round_${i}_supplierDecisionNumber`] = 'Số QĐ LC NCC này bị trùng giữa các đợt trong cùng đơn hàng!';
      } else {
        seenSdInCurrent.add(trimSd);
        const dupSd = otherOrders.find(o =>
          getNormalizedOrderRounds(o).some(or => supplierDecisionKeyOf(o, or) === trimSd)
        );
        if (dupSd) {
          errors[`round_${i}_supplierDecisionNumber`] = `Số QĐ LC NCC này của năm ${supplierDecisionYear(data, r)} đã tồn tại ở ${orderLabel(dupSd)}!`;
        }
      }
    }

    // Số Hợp đồng ký từ đợt này
    (r.contracts || []).forEach((rc, j) => {
      if (!(rc.contractNumber || '').trim()) return;
      const hdKey = orderContractKeyOf(data, r, rc);
      const hdYear = orderContractYear(data, r, rc);
      const errKey = `round_${i}_contract_${j}_contractNumber`;
      if (seenHdInCurrent.has(hdKey)) {
        errors[errKey] = 'Số hợp đồng này bị nhập lặp lại trong cùng đơn hàng!';
        return;
      }
      seenHdInCurrent.add(hdKey);
      const dupInOrder = otherOrders.find(o =>
        getNormalizedOrderRounds(o).some(or => (or.contracts || []).some(c => orderContractKeyOf(o, or, c) === hdKey))
      );
      if (dupInOrder) {
        errors[errKey] = `Số HĐ ${formatContractCode(rc.contractNumber)} năm ${hdYear} đã có ở ${orderLabel(dupInOrder)}!`;
        return;
      }
      // Hợp đồng đã tạo trong mục Hợp đồng nhưng gắn với đơn hàng khác
      const dupContract = (allContracts || []).find(c =>
        c.orderId && c.orderId !== data.id && contractKeyOf(c) === hdKey
      );
      if (dupContract) {
        errors[errKey] = `Số HĐ ${formatContractCode(rc.contractNumber)} năm ${hdYear} đã được tạo cho ${dupContract.orderNumber ? `đơn hàng ${dupContract.orderNumber}` : 'đơn hàng khác'}!`;
      }
    });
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

// Số tiền các đợt nhập đang vượt giá trị hợp đồng cộng phụ lục (chưa VAT). 0 = không vượt
const contractOverAmount = (c) => {
  const imported = (Array.isArray(c?.imports) ? c.imports : []).reduce((s, i) => s + (Number(i.value) || 0), 0);
  return Math.max(0, imported - getContractEffectiveMeta(c).effectiveValue);
};
// Lần sửa này có làm vượt (hoặc vượt thêm) không. HĐ cũ lỡ vượt sẵn vẫn sửa được thông tin khác
const overAfterChange = (next, prev) => {
  const over = contractOverAmount(next);
  return over > (prev ? contractOverAmount(prev) : 0) ? over : 0;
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

// Việc tự giao: người tạo cũng là người thực hiện duy nhất (tự nhắc nhở cho chính mình)
const isSelfTask = (task) => {
  if (!task) return false;
  if (task.selfAssigned) return true;
  const subs = (task.subtasks || []).filter(st => st.status !== 'TRANSFERRED');
  return subs.length === 1 && subs[0].assigneeId === task.createdBy && (task.subtasks || []).length === 1;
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


// ===== HỒ SƠ SCAN CỦA ĐƠN HÀNG: các mục giấy tờ, "step" = từ bước nào thì cần có =====
const ORDER_DOC_SLOTS = [
  { key: 'phieuCV', label: 'Phiếu đề nghị (CV)', short: 'PhieuCV', step: 0 },
  { key: 'donHang', label: 'Đơn hàng', short: 'DonHang', step: 0 },
  { key: 'tmtk', label: 'Thư mời tham khảo (TMTK)', short: 'TMTK', step: 1 },
  { key: 'baoGia', label: 'Báo giá nhà cung cấp', short: 'BaoGia', step: 2 },
  { key: 'duToan', label: 'Dự toán', short: 'DuToan', step: 2 },
  { key: 'qdPheDuyet', label: 'QĐ phê duyệt', short: 'QD', step: 3 },
  { key: 'tmcg', label: 'Thư mời chào giá', short: 'TMCG', step: 4 },
  { key: 'qdLcNcc', label: 'QĐ lựa chọn NCC', short: 'QDLCNCC', step: 6 },
  { key: 'hopDong', label: 'Hợp đồng', short: 'HopDong', step: 7 },
  { key: 'bbGiaoNhan', label: 'Biên bản giao nhận', short: 'BBGiaoNhan', step: 8 },
  { key: 'quyetToan', label: 'Hồ sơ quyết toán', short: 'QuyetToan', step: 9 }
];

const ORDER_PROGRESS_LABELS = ['TMTK', 'Dự toán', 'QĐ', 'Thư mời', 'Mở thầu', 'QĐ LC NCC', 'Hợp đồng', 'Giao hàng', 'Quyết toán'];

const ORDER_NEXT_STEP = {
  NEW: 'Lập thư mời tham khảo (TMTK)',
  TMTK: 'Tổng hợp báo giá, lập dự toán',
  ESTIMATED: 'Trình duyệt Quyết định phê duyệt',
  DECISION_MADE: 'Phát hành Thư mời chào giá',
  INVITED: 'Mở thầu / chào giá',
  OPENED: 'Ra QĐ lựa chọn nhà cung cấp',
  SUPPLIER_SELECTED: 'Ký hợp đồng',
  CONTRACTED: 'Theo dõi giao hàng'
};

const safeFileName = (s) => String(s || '').replace(/[\\/:*?"<>|#%&{}$!'@+`=]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 80);

const AUDIT_FIELD_LABELS = {
  orderNumber: 'Số đơn hàng', cvNumber: 'Số CV', cvDate: 'Ngày CV', orderDate: 'Ngày đơn hàng', deliveryDate: 'Hạn giao hàng',
  tmtkDate: 'Ngày TMTK', tmtkExpiryDate: 'Hết hạn TMTK', estimateDate: 'Ngày dự toán', decisionNumber: 'Số QĐ',
  decisionDate: 'Ngày QĐ', rounds: 'Đợt chào giá / hợp đồng', docs: 'Hồ sơ scan', code: 'Số HĐ', name: 'Tên',
  partner: 'Nhà cung cấp', totalValue: 'Giá trị', vatRate: 'Thuế VAT', signedAt: 'Ngày ký', expiresAt: 'Ngày hết hạn',
  imports: 'Đợt nhập hàng', settlement: 'Quyết toán', liquidationCert: 'Giấy xác nhận hàng thanh lý', vehicleOrder: 'Lệnh cho xe ra/vào', appendices: 'Phụ lục', assignedTo: 'Người phụ trách',
  title: 'Tiêu đề', description: 'Nội dung', dueDate: 'Hạn hoàn thành', startDate: 'Ngày bắt đầu',
  subtasks: 'Người thực hiện / tiến độ', remindAt: 'Giờ nhắc', note: 'Ghi chú', driveUrl: 'Link file', fileName: 'Tên file',
  phone: 'Điện thoại', email: 'Email', address: 'Địa chỉ', taxCode: 'Mã số thuế'
};
const AUDIT_SKIP_FIELDS = ['history', 'updatedAt', 'createdAt'];
const AUDIT_ACTION_LABELS = { create: 'Tạo mới', update: 'Sửa', delete: 'Xoá (vào thùng rác)', restore: 'Khôi phục', take: 'Lấy số', set_last: 'Chốt số cuối', password: 'Đổi mật khẩu', import: 'Khôi phục từ file sao lưu', migrate: 'Chuyển dữ liệu' };
const AUDIT_KIND_LABELS = { order: 'Đơn hàng', contract: 'Hợp đồng', supplier: 'NCC', task: 'Công việc', user: 'Tài khoản', number: 'Cấp số', system: 'Hệ thống' };

const recordLabel = (kind, d) => {
  if (!d) return '';
  if (kind === 'order') return `Đơn hàng ${d.orderNumber || '(chưa có số)'}${d.cvNumber ? ' • CV ' + d.cvNumber : ''}`;
  if (kind === 'contract') return `Hợp đồng ${formatContractCode(d.code) || ''}${d.partner ? ' • ' + d.partner : ''}`;
  if (kind === 'supplier') return `NCC ${d.name || d.companyName || ''}`;
  if (kind === 'task') return `Công việc: ${d.title || ''}`;
  return d.title || d.name || d.id || '';
};

const auditValueText = (v) => {
  if (v === null || v === undefined || v === '') return '(trống)';
  if (typeof v === 'object') return Array.isArray(v) ? `${v.length} mục` : '(nhiều thông tin)';
  const t = String(v);
  return t.length > 60 ? t.slice(0, 60) + '…' : t;
};

const auditChanges = (before, after) => {
  if (!before || !after) return [];
  const keys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)])).filter(k => !AUDIT_SKIP_FIELDS.includes(k));
  return keys
    .filter(k => stableStringify(before[k]) !== stableStringify(after[k]))
    .map(k => ({ field: AUDIT_FIELD_LABELS[k] || k, from: auditValueText(before[k]), to: auditValueText(after[k]) }));
};

// --- MAIN APPLICATION ---
export default function App() {
  // ===================================================================
  // PHIÊN ĐĂNG NHẬP — máy chủ cấp "phiên" (token). Mật khẩu KHÔNG còn lưu trong trình duyệt.
  // ===================================================================
  const SESSION_KEY = 'smart_vattu_session_v2';
  const [session, setSession] = useState(() => {
    try {
      const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      if (s && s.token && s.user) return s;
    } catch (e) {}
    return null;
  });
  const currentUser = session?.user || null;
  const myPerms = userPerms(currentUser);
  const canSeeDashboard = myPerms.order !== 'none' || myPerms.contract !== 'none';
  const canSeeWeekly = myPerms.weeklyWrite || myPerms.weeklyView || myPerms.directive;
  const canUseTrash = myPerms.order === 'edit' || myPerms.contract === 'edit' || myPerms.task === 'edit';
  // Màn hình có được mở với quyền hiện tại không (người xem giao ban được mở chi tiết đơn / hợp đồng để xem)
  const isViewAllowed = (v) => {
    if (!currentUser) return true;
    switch (v) {
      case 'dashboard': return canSeeDashboard;
      case 'orders': return myPerms.order !== 'none';
      case 'order_detail': return myPerms.order !== 'none' || myPerms.weeklyView;
      case 'list': return myPerms.contract !== 'none';
      case 'detail': return myPerms.contract !== 'none' || myPerms.weeklyView;
      case 'reconcile': return myPerms.contract !== 'none';
      case 'tasks': return myPerms.task !== 'none';
      case 'weekly': return canSeeWeekly;
      case 'trash': return canUseTrash;
      case 'users': return currentUser.role === 'ADMIN';
      default: return true;
    }
  };
  const firstAllowedView = () => ['dashboard', 'orders', 'list', 'tasks', 'weekly'].find(isViewAllowed) || 'weekly';

  // Xoá các dữ liệu cũ của phiên bản trước còn lưu trong trình duyệt (có cả mật khẩu dạng chữ thường)
  useEffect(() => {
    try {
      ['qlhd_users_v1', 'smart_vattu_session_v1', 'qlhd_contracts_v1', 'qlhd_suppliers_v1', 'qlhd_orders_v1',
        'qlhd_tasks_v1', 'qlhd_notifications_v1', 'smart_vattu_gdrive_webhook_v1'].forEach(k => localStorage.removeItem(k));
    } catch (e) {}
  }, []);

  useEffect(() => {
    try {
      if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) {}
  }, [session]);

  const [users, setUsers] = useState([]);
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [loginShowPass, setLoginShowPass] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [nowClock, setNowClock] = useState(() => new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }));

  // Cập nhật đồng hồ thời gian thực mỗi 15 giây
  useEffect(() => {
    const updateClock = () => {
      setNowClock(new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }));
    };
    const timer = setInterval(updateClock, 15000);
    return () => clearInterval(timer);
  }, []);

  const formatCurrency = (val) => {
    const num = Number(val) || 0;
    return num.toLocaleString('vi-VN') + ' ₫';
  };

  // Dữ liệu chỉ nằm trong bộ nhớ khi đang mở web (không lưu lại trên máy dùng chung)
  const [contracts, setContracts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [weeklyReports, setWeeklyReports] = useState([]);
  const [appConfig, setAppConfig] = useState({ driveScriptUrl: '' });
  const [weekKey, setWeekKey] = useState('');

  const [cloudReady, setCloudReady] = useState(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState('syncing');
  const [cloudErrorDetail, setCloudErrorDetail] = useState('');

  // ===================================================================
  // ĐỒNG BỘ THEO TỪNG DÒNG: chỉ gửi đúng mục vừa thêm/sửa/xoá, không ghi đè cả danh sách
  // ===================================================================
  const KINDS = ['contract', 'supplier', 'order', 'task', 'notification', 'weekly_report'];
  const settersByKind = {
    contract: setContracts, supplier: setSuppliers, order: setOrders,
    task: setTasks, notification: setNotifications, weekly_report: setWeeklyReports
  };
  const stateRef = useRef({});
  stateRef.current = {
    contract: contracts, supplier: suppliers, order: orders,
    task: tasks, notification: notifications, weekly_report: weeklyReports
  };
  // Bản đã khớp với máy chủ của từng mục (để biết mục nào vừa đổi)
  const syncedRef = useRef(null);
  if (!syncedRef.current) syncedRef.current = Object.fromEntries(KINDS.map(k => [k, new Map()]));
  const sinceRef = useRef(null);
  const tokenRef = useRef(null);
  tokenRef.current = session?.token || null;
  const cloudReadyRef = useRef(false);
  const pushTimerRef = useRef(null);
  const pushingRef = useRef(false);
  const pushAgainRef = useRef(false);
  const pullingRef = useRef(null);

  const resetSyncState = () => {
    KINDS.forEach(k => { syncedRef.current[k] = new Map(); });
    sinceRef.current = null;
  };

  const clearAllData = () => {
    resetSyncState();
    KINDS.forEach(k => { stateRef.current[k] = []; settersByKind[k]([]); });
    setUsers([]);
  };

  const handleSessionExpired = () => {
    cloudReadyRef.current = false;
    setSession(null);
    clearAllData();
    setLoginError('Phiên đăng nhập đã hết hạn hoặc tài khoản đã đổi mật khẩu. Vui lòng đăng nhập lại.');
  };

  const applyServerRecords = (records, full) => {
    const byKind = Object.fromEntries(KINDS.map(k => [k, []]));
    (records || []).forEach(r => { if (byKind[r.kind]) byKind[r.kind].push(r); });
    const merged = {};
    KINDS.forEach(kind => {
      const synced = syncedRef.current[kind];
      const current = stateRef.current[kind] || [];
      const recs = byKind[kind];
      if (full) {
        const arr = [];
        recs.forEach(r => {
          if (r.deleted || !r.data) return;
          synced.set(r.id, stableStringify(r.data));
          arr.push(r.data);
        });
        stateRef.current[kind] = arr;
        settersByKind[kind](arr);
        merged[kind] = arr;
        return;
      }
      if (recs.length === 0) { merged[kind] = current; return; }
      const arr = [...current];
      const idx = new Map(arr.map((it, i) => [it?.id, i]));
      const newOnes = [];
      let changed = false;
      recs.forEach(r => {
        const localIdx = idx.get(r.id);
        const local = localIdx !== undefined ? arr[localIdx] : undefined;
        const syncedStr = synced.get(r.id);
        // Mục đang sửa dở trên máy này (chưa gửi xong) thì giữ nguyên bản trên máy
        const localDirty = local !== undefined ? stableStringify(local) !== syncedStr : syncedStr !== undefined;
        if (localDirty) return;
        if (r.deleted || !r.data) {
          synced.delete(r.id);
          if (localIdx !== undefined) { arr[localIdx] = null; changed = true; }
          return;
        }
        const s = stableStringify(r.data);
        if (s === syncedStr) return;
        synced.set(r.id, s);
        if (localIdx !== undefined) arr[localIdx] = r.data;
        else newOnes.push(r.data);
        changed = true;
      });
      if (!changed) { merged[kind] = current; return; }
      const next = [...newOnes, ...arr.filter(Boolean)];
      stateRef.current[kind] = next;
      settersByKind[kind](next);
      merged[kind] = next;
    });
    return merged;
  };

  // Tải các thay đổi mới nhất từ máy chủ (full = tải lại toàn bộ)
  const pullNow = async (full = false) => {
    if (!tokenRef.current) return null;
    if (pullingRef.current) return pullingRef.current;
    const job = (async () => {
      try {
        const res = await rpcCall('sv_pull', { p_token: tokenRef.current, p_since: full ? null : sinceRef.current });
        if (full) resetSyncState();
        const merged = applyServerRecords(res.records, full);
        sinceRef.current = res.serverTime;
        setUsers(Array.isArray(res.users) ? res.users : []);
        setAppConfig(res.config || {});
        setWeekKey(res.weekKey || '');
        if (res.me) {
          setSession(prev => (prev && stableStringify(prev.user) !== stableStringify(res.me)) ? { ...prev, user: res.me } : prev);
          // Admin vừa đổi quyền của mình -> tải lại toàn bộ cho đúng phần được xem
          const newPerms = stableStringify(res.me.perms || null);
          if (!full && permsRef.current !== null && permsRef.current !== newPerms) setTimeout(() => pullNow(true).catch(() => {}), 0);
          permsRef.current = newPerms;
        }
        setCloudSyncStatus('connected');
        setCloudErrorDetail('');
        return merged;
      } catch (e) {
        if (e.message === 'AUTH_REQUIRED') handleSessionExpired();
        else { setCloudSyncStatus('error'); setCloudErrorDetail(errText(e)); }
        throw e;
      } finally {
        pullingRef.current = null;
      }
    })();
    pullingRef.current = job;
    return job;
  };

  const revertLocal = (kind, id) => {
    const s = syncedRef.current[kind].get(id);
    settersByKind[kind](prev => {
      const exists = prev.some(it => it?.id === id);
      let next;
      if (s === undefined) next = prev.filter(it => it?.id !== id);
      else if (exists) next = prev.map(it => (it?.id === id ? JSON.parse(s) : it));
      else next = [JSON.parse(s), ...prev];
      stateRef.current[kind] = next;
      return next;
    });
  };

  // Gửi các mục vừa thay đổi lên máy chủ
  const flushPush = async () => {
    if (!tokenRef.current || !cloudReadyRef.current) return;
    if (pushingRef.current) { pushAgainRef.current = true; return; }
    const changes = [];
    const pendingStr = {};
    KINDS.forEach(kind => {
      const synced = syncedRef.current[kind];
      const arr = stateRef.current[kind] || [];
      const seen = new Set();
      arr.forEach(it => {
        if (!it || !it.id) return;
        seen.add(it.id);
        const s = stableStringify(it);
        if (synced.get(it.id) !== s) {
          changes.push({ kind, id: it.id, op: 'upsert', data: it });
          pendingStr[`${kind}|${it.id}`] = s;
        }
      });
      synced.forEach((_, id) => { if (!seen.has(id)) changes.push({ kind, id, op: 'delete' }); });
    });
    if (changes.length === 0) return;
    pushingRef.current = true;
    setCloudSyncStatus('syncing');
    try {
      const res = await rpcCall('sv_push', { p_token: tokenRef.current, p_changes: changes });
      const errors = [];
      (res.results || []).forEach(r => {
        const synced = syncedRef.current[r.kind];
        if (!synced) return;
        const ch = changes.find(c => c.kind === r.kind && c.id === r.id);
        if (r.ok) {
          if (ch?.op === 'delete') synced.delete(r.id);
          else synced.set(r.id, pendingStr[`${r.kind}|${r.id}`]);
        } else {
          errors.push(r.message || 'Lỗi lưu dữ liệu');
          revertLocal(r.kind, r.id);
        }
      });
      setCloudSyncStatus('connected');
      setCloudErrorDetail('');
      if (errors.length > 0) {
        showToast(`Không lưu được: ${errors[0]}${errors.length > 1 ? ` (và ${errors.length - 1} lỗi khác)` : ''}`, 'error');
      }
    } catch (e) {
      if (e.message === 'AUTH_REQUIRED') handleSessionExpired();
      else {
        // Mất mạng: giữ nguyên thay đổi trên máy, tự gửi lại ở lần đồng bộ sau
        setCloudSyncStatus('error');
        setCloudErrorDetail(`${errText(e)} — thay đổi sẽ tự gửi lại khi có mạng.`);
      }
    } finally {
      pushingRef.current = false;
      if (pushAgainRef.current) { pushAgainRef.current = false; schedulePush(); }
    }
  };

  const schedulePush = () => {
    if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
    pushTimerRef.current = setTimeout(() => { pushTimerRef.current = null; flushPush(); }, 400);
  };

  // Mỗi khi dữ liệu trên máy thay đổi -> gửi phần thay đổi
  useEffect(() => {
    if (cloudReady) schedulePush();
  }, [contracts, suppliers, orders, tasks, notifications, weeklyReports, cloudReady]);

  // Đăng nhập xong: tải toàn bộ dữ liệu, sau đó cứ 15 giây lấy phần thay đổi
  useEffect(() => {
    cloudReadyRef.current = false;
    setCloudReady(false);
    if (!session?.token) return;
    let alive = true;
    const initialLoad = () => pullNow(true).then(() => {
      if (!alive) return;
      cloudReadyRef.current = true;
      setCloudReady(true);
    }).catch(() => {});
    setCloudSyncStatus('syncing');
    initialLoad();
    const timer = setInterval(() => {
      if (!cloudReadyRef.current) { initialLoad(); return; }
      pullNow(false).catch(() => {});
      flushPush();
    }, 15000);
    const onFocus = () => { if (cloudReadyRef.current) pullNow(false).catch(() => {}); };
    window.addEventListener('focus', onFocus);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [session?.token]);

  // Cảnh báo khi đóng tab lúc còn thay đổi chưa gửi
  useEffect(() => {
    const onBeforeUnload = (e) => {
      if (pushTimerRef.current || pushingRef.current || fileUploadsRef.current.length > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  // Navigation & Filtering State
  const [view, setView] = useState('dashboard');
  const permsRef = useRef(null);
  // Không có quyền xem màn hình hiện tại (VD tài khoản chỉ xem giao ban) -> chuyển sang màn hình được phép
  useEffect(() => {
    if (currentUser && !isViewAllowed(view)) setView(firstAllowedView());
  }, [view, currentUser]);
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
  const [pdfPicker, setPdfPicker] = useState({ open: false, file: null, step: '', error: '', result: null, contractId: '' });
  const pdfJobRef = useRef(0); // đổi số là lượt đọc PDF cũ tự bỏ
  const [fileUploads, setFileUploads] = useState([]); // file chờ đưa lên Drive (chỉ nằm trong máy, không lưu trên web)
  const fileUploadsRef = useRef([]);
  fileUploadsRef.current = fileUploads;
  const [settlementModal, setSettlementModal] = useState({ open: false, data: null });
  const [settlementPrintModal, setSettlementPrintModal] = useState({
    open: false,
    contract: null,
    docType: 'SETTLEMENT_CERT', // SETTLEMENT_CERT | LIQUIDATION_CERT | CONTRACT_SUMMARY | PAYMENT_REQUEST | VEHICLE_ORDER
    includeAppendix: false,
    veh: null, // các ô của Lệnh cho xe ra/vào, mỗi hợp đồng nhớ lệnh gần nhất
    liq: null, // các ô của giấy Xác nhận hàng thanh lý, lưu theo từng hợp đồng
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
  const [backupModal, setBackupModal] = useState({ open: false, loading: false, settings: null, urlInput: '', secretVisible: false });
  const [registryModal, setRegistryModal] = useState({ open: false, type: 'QD', year: new Date().getFullYear(), loading: false, info: null, baselineInput: '' });
  const numberingBusyRef = useRef(false);
  // Hộp cấp số: hiện số gần nhất + ngày của nó, chọn ngày cho số mới rồi mới cấp
  const [numberModal, setNumberModal] = useState({ open: false, type: 'QD', label: '', date: '', loadedYear: null, loading: false, latest: null, currentValue: '', busy: false, error: '' });
  const numberApplyRef = useRef({ applyNumber: null, applyDate: null });
  // ===== LỊCH HẠN & ZALO =====
  const [agendaMode, setAgendaMode] = useState('min'); // 'open' = bảng việc hôm nay, 'min' = nút ở góc, 'max' = lịch tháng
  const [agendaScope, setAgendaScope] = useState('mine');
  const [agendaMonth, setAgendaMonth] = useState(() => getToday().slice(0, 7));
  const [agendaDay, setAgendaDay] = useState(() => getToday());
  const [snoozed, setSnoozed] = useState({});
  const emptyReconcile = { data: null, fileName: '', from: '', to: '', ownerId: '', busy: false, error: '', showOk: false, openId: null };
  const [reconcile, setReconcile] = useState(emptyReconcile);
  useEffect(() => { setReconcile(emptyReconcile); }, [currentUser?.id]);
  const reconcileOwner = (currentUser?.role === 'ADMIN' && reconcile.ownerId) || currentUser?.id;
  const reconcileRows = useMemo(() => {
    if (!reconcile.data || !reconcile.from || !reconcile.to) return [];
    return reconcileReport({ items: reconcile.data.items, contracts, ownerId: reconcileOwner, from: reconcile.from, to: reconcile.to, others: reconcile.data.others });
  }, [reconcile.data, reconcile.from, reconcile.to, reconcileOwner, contracts]);
  const handleReconcileFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setReconcile(prev => ({ ...prev, busy: true, error: '' }));
    try {
      const data: any = parseReport13(await readXlsxRows(file));
      try {
        data.others = await rpcCall('sv_contracts_exist', { p_token: tokenRef.current, p_items: data.items.map(x => ({ key: x.key, year: String(x.signedAt || '').slice(0, 4) })) });
      } catch (e) { data.others = []; }
      await pullNow(false).catch(() => showToast('Chưa tải được dữ liệu mới nhất, đang so với dữ liệu có sẵn trên máy.', 'info'));
      const y = todayStr.slice(0, 4);
      setReconcile(prev => ({
        ...prev, busy: false, data, fileName: file.name, openId: null, showOk: false,
        from: data.period?.from || `${y}-01-01`, to: data.period?.to || `${y}-12-31`
      }));
    } catch (err) {
      setReconcile(prev => ({ ...prev, busy: false, data: null, error: err?.message || 'Không đọc được file này.' }));
    }
  };
  const [zaloModal, setZaloModal] = useState({ open: false, loading: false, info: null, admin: null, tokenInput: '', linkInput: '', busy: false });
  const agendaShownRef = useRef('');
  const todayStr = getToday();
  const canSeeAgenda = myPerms.contract !== 'none' || myPerms.task !== 'none';
  const canAgendaAll = currentUser?.role === 'ADMIN' || myPerms.contract === 'view' || myPerms.task === 'view';
  const effAgendaScope = canAgendaAll ? agendaScope : 'mine';

  const agendaItems = useMemo(() => {
    if (!currentUser) return [];
    return svAgendaItems({
      contracts, tasks, users, userId: currentUser.id, scope: effAgendaScope,
      perms: userPerms(currentUser), today: todayStr, fmtCode: formatContractCode
    });
  }, [contracts, tasks, users, currentUser, effAgendaScope, todayStr]);

  // Hoãn sang mai: lưu trên máy này, chỉ có hiệu lực trong ngày hôm nay
  const snoozeKey = currentUser ? `smart_vattu_snooze_${currentUser.id}` : '';
  useEffect(() => {
    if (!snoozeKey) { setSnoozed({}); return; }
    try { setSnoozed(JSON.parse(localStorage.getItem(snoozeKey) || '{}') || {}); } catch (e) { setSnoozed({}); }
  }, [snoozeKey]);
  const isSnoozed = (it) => snoozed[it.key] === todayStr;
  const snoozeItem = (it, on = true) => {
    setSnoozed(prev => {
      const next = {};
      Object.keys(prev).forEach(k => { if (prev[k] === todayStr) next[k] = prev[k]; });
      if (on) next[it.key] = todayStr; else delete next[it.key];
      try { localStorage.setItem(snoozeKey, JSON.stringify(next)); } catch (e) {}
      return next;
    });
    if (on) showToast('Đã hoãn sang mai — sáng mai sẽ nhắc lại.', 'info');
  };

  const agendaActive = agendaItems.filter(it => it.bucket !== 'later' && !isSnoozed(it));
  const agendaOverdue = agendaActive.filter(it => it.bucket === 'overdue');
  const agendaToday = agendaActive.filter(it => it.bucket === 'today');
  const agendaSoon = agendaActive.filter(it => it.bucket === 'soon');
  const agendaSnoozedCount = agendaItems.filter(it => it.bucket !== 'later' && isSnoozed(it)).length;

  // Tự bật bảng "Việc cần làm" ở lần mở web đầu tiên trong ngày (trên máy này), nếu có việc
  useEffect(() => {
    if (!currentUser || !cloudReady || !canSeeAgenda) return;
    const key = `smart_vattu_agenda_shown_${currentUser.id}`;
    if (agendaShownRef.current === key + todayStr) return;
    agendaShownRef.current = key + todayStr;
    let last = '';
    try { last = localStorage.getItem(key) || ''; } catch (e) {}
    if (last === todayStr) return;
    try { localStorage.setItem(key, todayStr); } catch (e) {}
    if (agendaActive.length > 0) setAgendaMode('open');
  }, [currentUser?.id, cloudReady, todayStr, agendaActive.length > 0]);

  useEffect(() => {
    if (agendaMode === 'min') return;
    const onKey = (e) => { if (e.key === 'Escape') setAgendaMode('min'); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [agendaMode]);

  const openAgendaItem = (it) => {
    setAgendaMode('min');
    resetAllFilters();
    if (it.type === 'contract') { setActiveContractId(it.refId); setView('detail'); }
    else { setActiveTaskId(it.refId); setView('tasks'); }
  };

  const agendaDueText = (it) => {
    const d = `${it.date.slice(8, 10)}/${it.date.slice(5, 7)}`;
    if (it.daysLeft < 0) return `Quá ${-it.daysLeft} ngày (hạn ${d})`;
    if (it.daysLeft === 0) return `Đến hạn hôm nay (${d})`;
    return `Còn ${it.daysLeft} ngày (hạn ${d})`;
  };

  // --- ZALO ---
  const loadZalo = async (silent = false) => {
    if (!silent) setZaloModal(prev => ({ ...prev, loading: true }));
    try {
      const info = await rpcCall('sv_zalo_my', { p_token: tokenRef.current });
      let admin = null;
      if (currentUser?.role === 'ADMIN') admin = await rpcCall('sv_zalo_admin_list', { p_token: tokenRef.current });
      setZaloModal(prev => ({
        ...prev, loading: false, info, admin: admin || prev.admin,
        adminOpen: prev.adminOpen === undefined ? !info.enabled : prev.adminOpen,
        linkInput: prev.linkInput || (admin && admin.botLink) || ''
      }));
    } catch (e) {
      setZaloModal(prev => ({ ...prev, loading: false }));
      if (!silent) showToast(errText(e), 'error');
    }
  };
  const openZaloModal = () => {
    setZaloModal({ open: true, loading: true, info: null, admin: null, tokenInput: '', linkInput: '', busy: false, adminOpen: undefined });
    loadZalo();
  };
  useEffect(() => {
    if (!zaloModal.open || !zaloModal.info?.code || zaloModal.info?.linked) return;
    const t = setInterval(() => loadZalo(true), 10000);
    return () => clearInterval(t);
  }, [zaloModal.open, zaloModal.info?.code, zaloModal.info?.linked]);

  const handleZaloNewCode = async () => {
    setZaloModal(prev => ({ ...prev, busy: true }));
    try {
      const info = await rpcCall('sv_zalo_new_code', { p_token: tokenRef.current });
      setZaloModal(prev => ({ ...prev, busy: false, info }));
    } catch (e) {
      setZaloModal(prev => ({ ...prev, busy: false }));
      showToast(errText(e), 'error');
    }
  };
  const handleZaloUnlink = async (userId = null) => {
    try {
      await rpcCall('sv_zalo_unlink', { p_token: tokenRef.current, p_user_id: userId });
      showToast('Đã ngắt kết nối Zalo.', 'info');
      loadZalo(true);
    } catch (e) { showToast(errText(e), 'error'); }
  };
  const handleZaloTest = async () => {
    const url = appConfig?.driveScriptUrl;
    if (!url) { showToast('Admin chưa kết nối Google Apps Script (mục Sao lưu & Khôi phục).', 'error'); return; }
    setZaloModal(prev => ({ ...prev, busy: true }));
    try {
      await callDriveScript(url, { action: 'zaloTest', token: tokenRef.current });
      showToast('Đã gửi tin thử — mở Zalo xem nhé!');
    } catch (e) {
      showToast(`Gửi thử thất bại: ${errText(e)}`, 'error');
    } finally {
      setZaloModal(prev => ({ ...prev, busy: false }));
    }
  };
  const handleZaloSaveSetting = async (key, value) => {
    const v = String(value || '').trim();
    if (key === 'zalo_bot_link' && v && !/^https:\/\//.test(v)) { showToast('Link bot phải bắt đầu bằng https://', 'error'); return; }
    try {
      await rpcCall('sv_settings_set', { p_token: tokenRef.current, p_key: key, p_value: v });
      showToast(key === 'zalo_bot_token' ? (v ? 'Đã lưu mã bot (token).' : 'Đã xoá mã bot — tắt thông báo Zalo.') : 'Đã lưu link bot.');
      if (key === 'zalo_bot_token') setZaloModal(prev => ({ ...prev, tokenInput: '' }));
      await pullNow(false).catch(() => {});
      loadZalo(true);
    } catch (e) { showToast(errText(e), 'error'); }
  };

  const [drivePushing, setDrivePushing] = useState(false);

  const [trashFilter, setTrashFilter] = useState('ALL');
  const [trashState, setTrashState] = useState({ loading: false, items: [] });
  const [auditModal, setAuditModal] = useState({ open: false, title: '', kind: null, id: null, loading: false, items: [] });
  const [docUploading, setDocUploading] = useState({});
  const [docsOpenId, setDocsOpenId] = useState(null);
  const [weeklyDraft, setWeeklyDraft] = useState(null);
  const [weeklyFilter, setWeeklyFilter] = useState('ALL');
  const [directiveEdit, setDirectiveEdit] = useState({ key: null, text: '' });

  // ===================================================================
  // ĐIỀU HƯỚNG GIỐNG WEBSITE THÔNG THƯỜNG: nút Back của trình duyệt/điện thoại lùi về màn hình trước
  // ===================================================================
  const resetAllFilters = () => {
    setStatusFilter('ALL');
    setSearchQuery('');
    setCurrentPage(1);
    setOrderSearchQuery('');
    setOrderStageFilter('ALL');
    setOrderDateFrom('');
    setOrderDateTo('');
    setTaskStatusFilter('ALL');
    setTaskSearchQuery('');
    setTaskTab('ALL');
    setSupplierSearch('');
    setTrashFilter('ALL');
  };

  const closeAllOverlays = () => {
    pdfJobRef.current++;
    setPdfPicker(prev => (prev.open ? { open: false, file: null, step: '', error: '', result: null, contractId: '' } : prev));
    setNotifOpen(false);
    setConfirmDialog(null);
    setOrderModal(prev => (prev.open ? { open: false, data: null, errors: {} } : prev));
    setContractModal(prev => (prev.open ? { open: false, data: null } : prev));
    setTaskModal(prev => (prev.open ? { open: false, data: null } : prev));
    setSubtaskUpdateModal(prev => (prev.open ? { open: false, taskId: null, subtask: null } : prev));
    setReviewModal(prev => (prev.open ? { ...prev, open: false } : prev));
    setTransferModal(prev => (prev.open ? { ...prev, open: false } : prev));
    setSupplierModal(prev => (prev.open ? { open: false, data: null } : prev));
    setAppendixModal(prev => (prev.open ? { open: false, data: null } : prev));
    setImportModal(prev => (prev.open ? { open: false, data: null } : prev));
    setSettlementModal(prev => (prev.open ? { open: false, data: null } : prev));
    setUserModal(prev => (prev.open ? { open: false, data: null } : prev));
    setRegistryModal(prev => (prev.open ? { ...prev, open: false } : prev));
    setBackupModal(prev => (prev.open ? { ...prev, open: false } : prev));
    setAuditModal(prev => (prev.open ? { ...prev, open: false } : prev));
  };

  const navRef = useRef(null);
  const popNavRef = useRef(false);
  const navDepthRef = useRef(0);

  useEffect(() => {
    const st = { __sv: true, view, c: activeContractId || null, o: activeOrderId || null, t: activeTaskId || null };
    navRef.current = st;
    if (popNavRef.current) { popNavRef.current = false; return; }
    const cur = window.history.state;
    if (cur && cur.__sv && cur.view === st.view && cur.c === st.c && cur.o === st.o && cur.t === st.t) return;
    if (!cur || !cur.__sv) { window.history.replaceState(st, ''); return; }
    window.history.pushState(st, '');
    navDepthRef.current += 1;
  }, [view, activeContractId, activeOrderId, activeTaskId]);

  useEffect(() => {
    const onPop = (e) => {
      const s = e.state;
      if (!s || !s.__sv) return;
      navDepthRef.current = Math.max(0, navDepthRef.current - 1);
      closeAllOverlays();
      resetAllFilters();
      const cur = navRef.current || {};
      if (cur.view === s.view && cur.c === s.c && cur.o === s.o && cur.t === s.t) return;
      popNavRef.current = true;
      setView(s.view);
      setActiveContractId(s.c);
      setActiveOrderId(s.o);
      setActiveTaskId(s.t);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Nút "Quay lại" trong web: lùi 1 bước như nút Back; nếu không có bước trước thì về danh sách
  const goBack = (fallbackView) => {
    if (navDepthRef.current > 0 && window.history.state?.__sv) {
      window.history.back();
      return;
    }
    resetAllFilters();
    setActiveContractId(null);
    setActiveOrderId(null);
    setActiveTaskId(null);
    setView(fallbackView);
  };

  // Bấm mục ở menu: luôn xoá sạch tìm kiếm / bộ lọc
  const goMenu = (nextView) => {
    resetAllFilters();
    setActiveContractId(null);
    setActiveOrderId(null);
    setActiveTaskId(null);
    if (nextView === 'list') setContractSubTab('CONTRACTS');
    setView(nextView);
  };

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3200);
  };

  // --- SAO LƯU & KHÔI PHỤC DỮ LIỆU (CHỈ ADMIN) ---
  const downloadJsonFile = (obj, fileName) => {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleManualBackup = async (silent = false) => {
    if (currentUser?.role !== 'ADMIN') return;
    try {
      const payload = await rpcCall('sv_export', { p_token: tokenRef.current });
      const now = new Date();
      const stamp = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}_${pad2(now.getHours())}h${pad2(now.getMinutes())}`;
      downloadJsonFile(payload, `SMART_VATTU_Backup_${stamp}.json`);
      try { localStorage.setItem('smart_vattu_last_auto_dl', getToday()); } catch (e) {}
      if (!silent) showToast('Đã tải file sao lưu toàn bộ dữ liệu (.json) về máy tính!');
    } catch (e) {
      showToast(`Không tải được bản sao lưu: ${errText(e)}`, 'error');
    }
  };

  const handleRestoreBackupFile = (e) => {
    if (currentUser?.role !== 'ADMIN') return;
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      let parsed;
      try {
        parsed = JSON.parse(ev.target?.result || '{}');
      } catch (err) {
        showToast('Không thể đọc file sao lưu (lỗi cú pháp JSON)!', 'error');
        return;
      }
      const looksValid = parsed && (Array.isArray(parsed.records) || parsed.data || Array.isArray(parsed.orders) || Array.isArray(parsed.contracts));
      if (!looksValid) {
        showToast('File không đúng định dạng sao lưu của SMART VẬT TƯ!', 'error');
        return;
      }
      setConfirmDialog({
        title: 'Xác nhận khôi phục dữ liệu',
        message: `Khôi phục dữ liệu từ file "${file.name}"? Toàn bộ đơn hàng, hợp đồng, NCC, công việc hiện tại sẽ được chuyển vào Thùng rác (vẫn lấy lại được trong 30 ngày) và thay bằng dữ liệu trong file.`,
        onConfirm: async () => {
          setConfirmDialog(null);
          try {
            await flushPush();
            const res = await rpcCall('sv_import', { p_token: tokenRef.current, p_payload: parsed });
            await pullNow(true);
            setBackupModal(prev => ({ ...prev, open: false }));
            const w = (res.warnings || []).length;
            showToast(`Đã khôi phục ${res.records} mục từ file sao lưu${w ? ` (có ${w} số bị trùng, xem Nhật ký)` : ''}!`);
          } catch (err) {
            showToast(`Khôi phục thất bại: ${errText(err)}`, 'error');
          }
        }
      });
    };
    reader.readAsText(file);
  };

  const openAutoBackupManager = async () => {
    if (currentUser?.role !== 'ADMIN') return;
    setBackupModal({ open: true, loading: true, settings: null, urlInput: '', secretVisible: false });
    try {
      const st = await rpcCall('sv_settings_get', { p_token: tokenRef.current });
      setBackupModal({ open: true, loading: false, settings: st, urlInput: st.driveScriptUrl || '', secretVisible: false });
    } catch (e) {
      setBackupModal({ open: true, loading: false, settings: null, urlInput: '', secretVisible: false });
      showToast(errText(e), 'error');
    }
  };

  const handleSaveDriveScriptUrl = async () => {
    const url = (backupModal.urlInput || '').trim();
    if (url && !/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(url)) {
      showToast('Link chưa đúng. Link Apps Script phải có dạng https://script.google.com/macros/s/.../exec', 'error');
      return;
    }
    try {
      await rpcCall('sv_settings_set', { p_token: tokenRef.current, p_key: 'drive_script_url', p_value: url });
      if (url) await callDriveScript(url, { action: 'ping', token: tokenRef.current });
      await pullNow(false);
      setBackupModal(prev => ({ ...prev, settings: { ...(prev.settings || {}), driveScriptUrl: url } }));
      showToast(url ? 'Đã kết nối Google Drive thành công!' : 'Đã gỡ kết nối Google Drive.');
    } catch (e) {
      showToast(`Đã lưu link nhưng chưa kết nối được Google Drive: ${errText(e)}`, 'error');
    }
  };

  const handleDriveBackupNow = async () => {
    if (currentUser?.role !== 'ADMIN') return;
    const url = appConfig.driveScriptUrl;
    if (!url) {
      showToast('Chưa kết nối Google Drive. Dán link Apps Script trước.', 'error');
      return;
    }
    setDrivePushing(true);
    try {
      const res = await callDriveScript(url, { action: 'backupNow', token: tokenRef.current });
      showToast(`Đã lưu bản sao lưu "${res.fileName || ''}" lên Google Drive!`);
      const st = await rpcCall('sv_settings_get', { p_token: tokenRef.current });
      setBackupModal(prev => ({ ...prev, settings: st }));
    } catch (e) {
      showToast(`Sao lưu lên Drive thất bại: ${errText(e)}`, 'error');
    } finally {
      setDrivePushing(false);
    }
  };

  // Tự động tải file .json dự phòng về máy Admin định kỳ mỗi 7 ngày — CHỈ trên máy tính, không làm trên điện thoại / máy tính bảng
  useEffect(() => {
    if (currentUser?.role !== 'ADMIN' || !cloudReady) return;
    const ua = navigator.userAgent || '';
    const isPhoneOrTablet = /Android|iPhone|iPad|iPod|Mobile|Zalo|FBAN|FBAV/i.test(ua)
      || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    if (isPhoneOrTablet) return;
    try {
      const lastAutoDownload = localStorage.getItem('smart_vattu_last_auto_dl');
      const today = getToday();
      if (!lastAutoDownload || diffDays(today, lastAutoDownload) >= 7) {
        if (contracts.length > 0 || orders.length > 0 || tasks.length > 0) {
          handleManualBackup(true).then(() => showToast('Đã tự tải bản sao lưu định kỳ 7 ngày về máy.', 'info'));
        }
      }
    } catch (e) {}
  }, [currentUser?.id, cloudReady]);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (loginBusy) return;
    const uName = loginForm.username.trim();
    if (!uName || !loginForm.password) {
      setLoginError('Vui lòng nhập tên đăng nhập và mật khẩu!');
      return;
    }
    setLoginBusy(true);
    setLoginError('');
    try {
      const res = await rpcCall('sv_login', { p_username: uName, p_password: loginForm.password });
      if (res.error) throw new Error(res.error);
      clearAllData();
      setSession({ token: res.token, user: res.user });
      setLoginForm({ username: '', password: '' });
      showToast(`Chào mừng ${res.user.fullName} đến với SMART VẬT TƯ!`);
    } catch (err) {
      setLoginError(errText(err));
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    pdfJobRef.current++;
    setFileUploads([]);
    const token = session?.token;
    try { await flushPush(); } catch (e) {}
    cloudReadyRef.current = false;
    setSession(null);
    clearAllData();
    setView('dashboard');
    if (token) rpcCall('sv_logout', { p_token: token }).catch(() => {});
    showToast('Đã đăng xuất khỏi hệ thống!', 'info');
  };

  // --- PUSH NOTIFICATION & SYSTEM NOTIFICATION ---
  const triggerNotification = (targetUserIds, title, body, taskId = null, options = {}) => {
    const now = new Date().toLocaleString('vi-VN');
    const newItems = targetUserIds.map(uid => ({
      id: 'notif-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      userId: uid,
      title,
      body,
      taskId,
      reminderKey: options.reminderKey || '',
      read: false,
      createdAt: now
    }));
    setNotifications(prev => [...newItems, ...prev]);

    // Chỉ bật thông báo trình duyệt khi người nhận là chính người đang đăng nhập trên máy này
    if (!targetUserIds.includes(currentUser?.id)) return;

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
  const requestBrowserNotifyPermission = () => {
    try {
      if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
      }
    } catch (e) {}
  };

  const handleSaveTask = (formData) => {
    if (formData.startDate && formData.dueDate && diffDays(formData.dueDate, formData.startDate) < 0) {
      showToast('Hạn hoàn thành phải sau hoặc bằng ngày bắt đầu!', 'error');
      return;
    }
    const remindAt = (formData.remindAt || '').trim();
    const remindRepeat = remindAt ? (formData.remindRepeat || 'NONE') : 'NONE';
    if (remindAt && Number.isNaN(new Date(remindAt).getTime())) {
      showToast('Thời điểm nhắc nhở không hợp lệ!', 'error');
      return;
    }

    // Sửa công việc đã có (chỉ sửa nội dung, thời hạn, nhắc nhở — không đổi người thực hiện)
    if (formData.id) {
      const nowStr = new Date().toLocaleString('vi-VN');
      setTasks(prev => prev.map(t => {
        if (t.id !== formData.id) return t;
        const changes = [];
        if (t.title !== formData.title) changes.push('tiêu đề');
        if ((t.description || '') !== (formData.description || '')) changes.push('nội dung');
        if (t.startDate !== formData.startDate || t.dueDate !== formData.dueDate) changes.push(`thời hạn → ${formatDate(formData.dueDate)}`);
        if ((t.remindAt || '') !== remindAt || (t.remindRepeat || 'NONE') !== remindRepeat) {
          changes.push(remindAt ? `nhắc nhở → ${formatDateTime(remindAt)} (${REMIND_REPEAT_LABELS[remindRepeat]})` : 'bỏ nhắc nhở');
        }
        return {
          ...t,
          title: formData.title,
          description: formData.description,
          startDate: formData.startDate,
          dueDate: formData.dueDate,
          remindAt,
          remindRepeat,
          history: [
            {
              id: 'h-' + Date.now(),
              at: nowStr,
              actor: currentUser.fullName,
              action: `Sửa công việc${changes.length ? `: ${changes.join(', ')}` : ''}`
            },
            ...(t.history || [])
          ]
        };
      }));
      if (remindAt) requestBrowserNotifyPermission();
      setTaskModal({ open: false, data: null });
      showToast('Đã cập nhật công việc!');
      return;
    }

    if (!formData.assigneeIds || formData.assigneeIds.length === 0) {
      showToast('Vui lòng chọn ít nhất 1 nhân viên để giao việc!', 'error');
      return;
    }
    const isSelf = formData.assigneeIds.length === 1 && formData.assigneeIds[0] === currentUser.id;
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
      selfAssigned: isSelf,
      remindAt,
      remindRepeat,
      subtasks,
      history: [
        {
          id: 'hist-' + Date.now(),
          at: nowStr,
          actor: currentUser.fullName,
          action: isSelf
            ? `Tự đặt công việc / nhắc nhở cho bản thân${remindAt ? ` (nhắc lúc ${formatDateTime(remindAt)}${remindRepeat !== 'NONE' ? `, ${REMIND_REPEAT_LABELS[remindRepeat].toLowerCase()}` : ''})` : ''}`
            : `Giao việc cho ${subtasks.map(s => s.assigneeName).join(', ')}`
        }
      ]
    };

    setTasks(prev => [newTask, ...prev]);
    // Chỉ gửi thông báo "việc mới được giao" cho người khác, không tự báo cho chính mình
    const otherAssignees = formData.assigneeIds.filter(uid => uid !== currentUser.id);
    if (otherAssignees.length > 0) {
      triggerNotification(
        otherAssignees,
        'Bạn có công việc mới được giao',
        `"${formData.title}" (Hạn hoàn thành: ${formatDate(formData.dueDate)})`,
        newTask.id
      );
    }
    if (remindAt) requestBrowserNotifyPermission();
    setTaskModal({ open: false, data: null });
    showToast(isSelf
      ? (remindAt ? `Đã tạo việc cá nhân, sẽ nhắc lúc ${formatDateTime(remindAt)}!` : 'Đã tạo việc cá nhân!')
      : 'Đã giao việc và gửi thông báo tới nhân viên!');
  };

  // Mở form tạo việc mới (nhân viên: mặc định tự giao cho mình)
  const openNewTaskModal = (forSelf = false) => {
    const isAdmin = currentUser?.role === 'ADMIN';
    setTaskModal({
      open: true,
      data: {
        title: '',
        description: '',
        startDate: getToday(),
        dueDate: getToday(),
        remindAt: '',
        remindRepeat: 'NONE',
        assigneeIds: (!isAdmin || forSelf) ? [currentUser?.id].filter(Boolean) : []
      }
    });
  };

  const openEditTaskModal = (task) => {
    setTaskModal({
      open: true,
      data: {
        id: task.id,
        title: task.title || '',
        description: task.description || '',
        startDate: task.startDate || getToday(),
        dueDate: task.dueDate || getToday(),
        remindAt: task.remindAt || '',
        remindRepeat: task.remindRepeat || 'NONE',
        assigneeIds: (task.subtasks || []).filter(s => s.status !== 'TRANSFERRED').map(s => s.assigneeId)
      }
    });
  };

  // Quyền sửa/xóa: Admin sửa/xóa mọi việc; nhân viên sửa/xóa việc do chính mình tạo
  const canManageTask = (task) => {
    if (!task || !currentUser) return false;
    if (currentUser.role !== 'ADMIN' && userPerms(currentUser).task !== 'edit') return false;
    return currentUser.role === 'ADMIN' || task.createdBy === currentUser.id;
  };

  const handleDeleteTask = (task) => {
    if (!canManageTask(task)) return;
    setConfirmDialog({
      title: 'Xóa công việc',
      message: `Xoá công việc "${task.title}"? Công việc sẽ vào Thùng rác và lấy lại được trong 30 ngày.`,
      onConfirm: () => {
        setTasks(prev => prev.filter(t => t.id !== task.id));
        setActiveTaskId(null);
        setConfirmDialog(null);
        showToast('Đã xóa công việc!', 'info');
      }
    });
  };

  // Mở lại việc cá nhân đã đánh dấu hoàn thành
  const handleReopenSelfTask = (taskId, subtask) => {
    const nowStr = new Date().toLocaleString('vi-VN');
    setTasks(prev => prev.map(t => {
      if (t.id !== taskId) return t;
      return {
        ...t,
        subtasks: t.subtasks.map(st => st.id === subtask.id ? { ...st, status: 'IN_PROGRESS', completedDate: '', updatedAt: nowStr } : st),
        history: [{ id: 'h-' + Date.now(), at: nowStr, actor: currentUser.fullName, action: 'Mở lại công việc cá nhân' }, ...(t.history || [])]
      };
    }));
    showToast('Đã mở lại công việc!', 'info');
  };

  const handleSaveSubtaskProgress = (taskId, subtaskData, submitForApproval = false) => {
    const nowStr = new Date().toLocaleString('vi-VN');
    const targetTask = tasks.find(t => t.id === taskId);
    // Việc tự giao: tự xác nhận hoàn thành, không cần chờ quản lý duyệt
    const selfTask = isSelfTask(targetTask);
    const nextStatus = submitForApproval ? (selfTask ? 'APPROVED' : 'PENDING_APPROVAL') : 'IN_PROGRESS';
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
              ? (selfTask
                  ? `Tự xác nhận hoàn thành (Ngày hoàn thành: ${formatDate(nextCompletedDate)})`
                  : `Gửi kết quả hoàn thành để chờ duyệt (Ngày hoàn thành: ${formatDate(nextCompletedDate)})`)
              : `Cập nhật tiến độ thực hiện${nextCompletedDate ? ` (Ngày hoàn thành: ${formatDate(nextCompletedDate)})` : ''}`
          },
          ...t.history
        ]
      };
    }));

    if (submitForApproval && selfTask) {
      showToast('Đã đánh dấu hoàn thành công việc cá nhân!');
    } else if (submitForApproval && targetTask) {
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
  // Admin thấy tất cả; nhân viên chỉ thấy việc mình được giao hoặc tự tạo
  const visibleTasks = useMemo(() => {
    if (!currentUser) return [];
    const tp = userPerms(currentUser).task;
    if (tp === 'none') return [];
    if (currentUser.role === 'ADMIN' || tp === 'view') return tasks;
    return tasks.filter(t =>
      t.createdBy === currentUser.id ||
      (t.subtasks || []).some(st => st.assigneeId === currentUser.id)
    );
  }, [tasks, currentUser]);

  // Danh sách việc của tôi còn đang mở, sắp xếp theo mốc nhắc / hạn gần nhất (hiển thị ở Tổng quan)
  const myUpcomingTasks = useMemo(() => {
    if (!currentUser) return [];
    return tasks
      .filter(t => (t.subtasks || []).some(st =>
        st.assigneeId === currentUser.id && st.status !== 'TRANSFERRED' && st.status !== 'APPROVED'
      ))
      .map(t => {
        const remindTs = t.remindAt ? new Date(t.remindAt).getTime() : NaN;
        const dueTs = t.dueDate ? new Date(t.dueDate + 'T23:59').getTime() : NaN;
        const sortTs = Math.min(Number.isNaN(remindTs) ? Infinity : remindTs, Number.isNaN(dueTs) ? Infinity : dueTs);
        return { task: t, sortTs };
      })
      .sort((a, b) => a.sortTs - b.sortTs)
      .map(x => x.task);
  }, [tasks, currentUser]);

  // --- BỘ MÁY NHẮC NHỞ TỰ ĐỘNG ---
  // Kiểm tra mỗi 30 giây: (1) đến giờ nhắc do người dùng đặt, (2) còn 1 ngày / đúng ngày hạn hoàn thành.
  // Chỉ chạy khi web đang mở trên trình duyệt. Mỗi mốc chỉ nhắc 1 lần (đánh dấu bằng reminderKey).
  const tasksRef = useRef(tasks);
  const notificationsRef = useRef(notifications);
  useEffect(() => { tasksRef.current = tasks; }, [tasks]);
  useEffect(() => { notificationsRef.current = notifications; }, [notifications]);

  useEffect(() => {
    if (!currentUser || !cloudReady) return;
    const FIRED_KEY = 'smart_vattu_fired_reminders_v1';

    const checkReminders = () => {
      const now = new Date();
      const today = getToday();
      let firedLocal = {};
      try { firedLocal = JSON.parse(localStorage.getItem(FIRED_KEY) || '{}') || {}; } catch (e) {}
      const existingKeys = new Set(
        (notificationsRef.current || [])
          .filter(n => n.userId === currentUser.id && n.reminderKey)
          .map(n => n.reminderKey)
      );
      const toFire = [];
      const taskPatches = {};

      (tasksRef.current || []).forEach(t => {
        const mySub = (t.subtasks || []).find(st => st.assigneeId === currentUser.id && st.status !== 'TRANSFERRED');
        if (!mySub || mySub.status === 'APPROVED') return;

        // (1) Mốc nhắc do người dùng tự đặt
        if (t.remindAt) {
          const at = new Date(t.remindAt);
          if (!Number.isNaN(at.getTime()) && at <= now) {
            const key = `${t.id}|remind|${t.remindAt}|${currentUser.id}`;
            if (!existingKeys.has(key) && !firedLocal[key]) {
              firedLocal[key] = Date.now();
              toFire.push({
                key,
                taskId: t.id,
                title: '⏰ Nhắc việc',
                body: `"${t.title}" — Hạn hoàn thành: ${formatDate(t.dueDate)}`
              });
            }
            // Nhắc lặp lại: dời mốc nhắc sang chu kỳ kế tiếp
            if (t.remindRepeat && t.remindRepeat !== 'NONE') {
              let next = at;
              let guard = 0;
              while (next <= now && guard < 500) { next = addRepeatInterval(next, t.remindRepeat); guard++; }
              taskPatches[t.id] = { remindAt: toLocalDateTimeInput(next) };
            }
          }
        }

        // (2) Nhắc theo hạn hoàn thành: trước 1 ngày và đúng ngày hạn
        if (t.dueDate) {
          const left = diffDays(t.dueDate, today);
          if (left === 0 || left === 1) {
            const key = `${t.id}|due|${today}|${currentUser.id}`;
            if (!existingKeys.has(key) && !firedLocal[key]) {
              firedLocal[key] = Date.now();
              toFire.push({
                key,
                taskId: t.id,
                title: left === 0 ? '🚨 Hôm nay là hạn hoàn thành' : '📅 Ngày mai đến hạn',
                body: `"${t.title}" — Hạn: ${formatDate(t.dueDate)}`
              });
            }
          }
        }
      });

      // Dọn các mốc đã nhắc quá 60 ngày để localStorage không phình to
      const cutoff = Date.now() - 60 * 24 * 3600 * 1000;
      Object.keys(firedLocal).forEach(k => { if (firedLocal[k] < cutoff) delete firedLocal[k]; });
      try { localStorage.setItem(FIRED_KEY, JSON.stringify(firedLocal)); } catch (e) {}

      toFire.forEach(f => triggerNotification([currentUser.id], f.title, f.body, f.taskId, { reminderKey: f.key }));
      if (toFire.length > 0) {
        showToast(toFire.length === 1 ? `${toFire[0].title}: ${toFire[0].body}` : `Bạn có ${toFire.length} nhắc nhở công việc mới!`, 'info');
      }
      if (Object.keys(taskPatches).length > 0) {
        setTasks(prev => prev.map(t => taskPatches[t.id] ? { ...t, ...taskPatches[t.id] } : t));
      }
    };

    checkReminders();
    const timer = setInterval(checkReminders, 30000);
    return () => clearInterval(timer);
  }, [currentUser?.id, cloudReady]);

  const taskStats = useMemo(() => {
    const res = {
      ALL: visibleTasks.length,
      IN_PROGRESS: 0,
      PENDING_APPROVAL: 0,
      REVISION_REQUESTED: 0,
      OVERDUE: 0,
      COMPLETED: 0
    };
    visibleTasks.forEach(t => {
      const st = getEffectiveTaskStatus(t);
      if (st === 'IN_PROGRESS' || st === 'REVISION_REQUESTED') {
        res.IN_PROGRESS++;
        if (st === 'REVISION_REQUESTED') res.REVISION_REQUESTED++;
      } else if (res[st] !== undefined) {
        res[st]++;
      }
    });
    return res;
  }, [visibleTasks]);

  const selfTaskCount = useMemo(
    () => visibleTasks.filter(t => isSelfTask(t) && t.createdBy === currentUser?.id).length,
    [visibleTasks, currentUser]
  );

  const filteredTasks = useMemo(() => {
    return visibleTasks.filter(t => {
      if (taskTab === 'MY_TASKS') {
        // Việc người khác giao cho tôi (không tính việc tự đặt)
        const isAssigned = (t.subtasks || []).some(st => st.assigneeId === currentUser?.id);
        if (!isAssigned || isSelfTask(t)) return false;
      } else if (taskTab === 'SELF') {
        if (!(isSelfTask(t) && t.createdBy === currentUser?.id)) return false;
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
  }, [visibleTasks, currentUser, taskTab, taskStatusFilter, taskSearchQuery]);

  const activeTask = useMemo(() => visibleTasks.find(t => t.id === activeTaskId), [visibleTasks, activeTaskId]);

  // --- COMPUTED METRICS ---
  const visibleContracts = useMemo(() => {
    if (!currentUser) return [];
    const p = userPerms(currentUser);
    if (currentUser.role === 'ADMIN' || p.contract === 'view' || p.weeklyView) return contracts;
    if (p.contract === 'none') return [];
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
        c.partner.toLowerCase().includes(q) ||
        (c.isSale && q === 'bán ra');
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
    const p = userPerms(currentUser);
    if (currentUser.role === 'ADMIN' || p.order === 'view' || p.weeklyView) return orders;
    if (p.order === 'none') return [];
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
    if (userPerms(currentUser).contract !== 'edit') return false;
    return contract.createdBy === currentUser.id;
  };

  const canEditOrder = (order) => {
    if (!currentUser || !order) return false;
    if (currentUser.role === 'ADMIN') return true;
    if (userPerms(currentUser).order !== 'edit') return false;
    return order.createdBy === currentUser.id;
  };

  // --- CẤP SỐ TỰ ĐỘNG (QĐ PHÊ DUYỆT & THƯ MỜI CHÀO GIÁ) — cấp trên máy chủ, không bao giờ trùng ---
  const loadNumberLatest = async (type, year) => {
    setNumberModal(prev => ({ ...prev, loading: true, error: '', loadedYear: year }));
    try {
      await pullNow(false).catch(() => {});
      const info = await rpcCall('sv_number_info', { p_token: tokenRef.current, p_series: type, p_year: year });
      setNumberModal(prev => {
        if (prev.loadedYear !== year) return prev;
        const latest = info.latest || null;
        // Mặc định ngày của số mới = ngày của số gần nhất (người dùng chưa tự chọn ngày)
        const date = prev.dateTouched ? prev.date : ((latest && latest.date) || prev.fallbackDate || getToday());
        return { ...prev, loading: false, latest, date };
      });
    } catch (e) {
      setNumberModal(prev => ({ ...prev, loading: false, error: errText(e) }));
    }
  };

  // opts: { label, date, currentValue, applyNumber(text), applyDate(date) }
  const openTakeNumber = (type, opts) => {
    const fallbackDate = opts.date || getToday();
    const year = yearOfDate(fallbackDate);
    numberApplyRef.current = { applyNumber: opts.applyNumber, applyDate: opts.applyDate };
    setNumberModal({ open: true, type, label: opts.label || DOC_SERIES[type].short, date: '', fallbackDate, dateTouched: false, loadedYear: year, loading: true, latest: null, currentValue: opts.currentValue || '', busy: false, error: '' });
    loadNumberLatest(type, year);
  };

  const changeNumberDate = (date) => {
    setNumberModal(prev => ({ ...prev, date, dateTouched: true }));
    if (!date) return;
    const year = yearOfDate(date);
    if (year !== numberModal.loadedYear) loadNumberLatest(numberModal.type, year);
  };

  const confirmTakeNumber = async () => {
    const { type, date } = numberModal;
    if (!date) { setNumberModal(prev => ({ ...prev, error: 'Chọn ngày cho số mới trước đã.' })); return; }
    if (numberingBusyRef.current) return;
    numberingBusyRef.current = true;
    setNumberModal(prev => ({ ...prev, busy: true, error: '' }));
    try {
      const res = await rpcCall('sv_number_next', { p_token: tokenRef.current, p_series: type, p_date: date });
      const { applyNumber, applyDate } = numberApplyRef.current;
      if (applyNumber) applyNumber(res.text);
      if (applyDate) applyDate(date);
      setNumberModal(prev => ({ ...prev, open: false, busy: false }));
      showToast(`Đã cấp số ${res.n} ngày ${formatDate(date)}. Nhớ bấm Lưu đơn hàng.`);
    } catch (e) {
      setNumberModal(prev => ({ ...prev, busy: false, error: `Không cấp được số: ${errText(e)}` }));
    } finally {
      numberingBusyRef.current = false;
    }
  };

  const loadRegistryInfo = async (type, year) => {
    setRegistryModal(prev => ({ ...prev, type, year, loading: true }));
    try {
      await pullNow(false).catch(() => {});
      const info = await rpcCall('sv_number_info', { p_token: tokenRef.current, p_series: type, p_year: year });
      setRegistryModal(prev => ({ ...prev, type, year, loading: false, info, baselineInput: String(info.lastNo || ''), baselineDate: info.lastDate || '' }));
    } catch (e) {
      setRegistryModal(prev => ({ ...prev, loading: false }));
      showToast(errText(e), 'error');
    }
  };

  const openNumberRegistry = (type = 'QD') => {
    const year = new Date().getFullYear();
    setRegistryModal({ open: true, type, year, loading: true, info: null, baselineInput: '' });
    loadRegistryInfo(type, year);
  };

  const handleSaveBaseline = async () => {
    if (currentUser?.role !== 'ADMIN') return;
    const { type, year, baselineInput, baselineDate } = registryModal;
    const val = parseInt(String(baselineInput).trim() || '0', 10);
    if (!Number.isFinite(val) || val < 0) { showToast('Số chốt không hợp lệ!', 'error'); return; }
    if (baselineDate && yearOfDate(baselineDate) !== Number(year)) { showToast(`Ngày của số chốt phải nằm trong năm ${year}!`, 'error'); return; }
    try {
      await rpcCall('sv_number_set_last', { p_token: tokenRef.current, p_series: type, p_year: year, p_last: val, p_date: baselineDate || null });
      showToast(`Đã chốt: ${DOC_SERIES[type].label} năm ${year} — số tiếp theo sẽ là ${val + 1} (nếu chưa có số lớn hơn).`);
      loadRegistryInfo(type, year);
    } catch (e) {
      showToast(errText(e), 'error');
    }
  };

  // --- KIỂM TRA TRÙNG TRÊN DỮ LIỆU MỚI NHẤT CỦA TOÀN HỆ THỐNG ---
  // Lấy thay đổi mới nhất từ máy chủ ngay lúc bấm Lưu. Máy chủ cũng tự chặn trùng lần nữa khi ghi.
  const savingRef = useRef(false);
  const fetchLatestForDupCheck = async () => {
    try {
      const merged = await pullNow(false);
      return {
        orders: merged?.order || stateRef.current.order,
        contracts: merged?.contract || stateRef.current.contract,
        freshOrders: false,
        freshContracts: false
      };
    } catch (e) {
      showToast('Không tải được dữ liệu mới nhất — đang kiểm tra trùng trên dữ liệu đã có trong máy.', 'info');
      return { orders, contracts, freshOrders: false, freshContracts: false };
    }
  };

  // Máy nhân viên chỉ có dữ liệu của mình, nên số trùng với người khác phải hỏi máy chủ.
  // Mất mạng thì bỏ qua: máy chủ vẫn chặn trùng khi ghi.
  const askServerDup = async (kind, id, data) => {
    try {
      const list = await rpcCall('sv_check_keys', { p_token: tokenRef.current, p_kind: kind, p_id: id || '', p_data: data });
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  };
  // Đưa báo trùng của máy chủ về đúng ô trên form đơn hàng
  const orderDupErrors = (data, list) => {
    const errors: any = {};
    const rounds = getNormalizedOrderRounds(data);
    list.forEach(m => {
      if (m.keyType === 'CV') errors.cvNumber = m.message;
      else if (m.keyType === 'QD') errors.decisionNumber = m.message;
      else rounds.forEach((r, i) => {
        if (m.keyType === 'TM' && normalizeDocNo(r.invitationNumber) === normalizeDocNo(m.raw)) errors[`round_${i}_invitationNumber`] = m.message;
        if (m.keyType === 'QDLC' && normalizeDocNo(r.supplierDecisionNumber) === normalizeDocNo(m.raw)) errors[`round_${i}_supplierDecisionNumber`] = m.message;
        if (m.keyType === 'HDO') (r.contracts || []).forEach((rc, j) => {
          if (normalizeContractNo(rc.contractNumber) === normalizeContractNo(m.raw)) errors[`round_${i}_contract_${j}_contractNumber`] = m.message;
        });
      });
    });
    return errors;
  };
  // Báo trùng ngay khi đang gõ (ngừng gõ 0,6 giây thì hỏi máy chủ)
  const orderDupKey = orderModal.open && orderModal.data ? stableStringify([orderModal.data.id, orderModal.data.cvNumber, orderModal.data.cvDate, orderModal.data.orderDate,
    orderModal.data.decisionNumber, orderModal.data.decisionDate, getNormalizedOrderRounds(orderModal.data)]) : '';
  useEffect(() => {
    if (!orderDupKey) return;
    let alive = true;
    const data = orderModal.data;
    const timer = setTimeout(async () => {
      const errors = orderDupErrors(data, await askServerDup('order', data.id, data));
      if (alive && Object.keys(errors).length > 0) setOrderModal(prev => (prev.open ? { ...prev, errors: { ...errors, ...prev.errors } } : prev));
    }, 600);
    return () => { alive = false; clearTimeout(timer); };
  }, [orderDupKey]);
  const contractDupKey = contractModal.open && (contractModal.data?.code || '').trim() ? stableStringify([contractModal.data.id, contractModal.data.code, contractModal.data.signedAt, contractModal.data.orderId]) : '';
  useEffect(() => {
    if (!contractDupKey) return;
    let alive = true;
    const { id, code, signedAt, orderId, partner } = contractModal.data;
    const timer = setTimeout(async () => {
      const list = await askServerDup('contract', id, { code, signedAt, orderId, partner });
      if (alive && list.length > 0) setContractModal(prev => (prev.open && !prev.codeError ? { ...prev, codeError: list[0].message } : prev));
    }, 600);
    return () => { alive = false; clearTimeout(timer); };
  }, [contractDupKey]);

  // --- CRUD HANDLERS: CONTRACT ---
  const handleSaveContract = async (formData, extra = {}) => {
    if (savingRef.current) return;
    savingRef.current = true;
    try {
      const latest = await fetchLatestForDupCheck();
      const checkCode = formatContractCode(formData.code);
      const codeKey = contractKeyOf(formData);
      const codeYear = docYear(formData.signedAt);
      if (codeKey) {
        const dupContract = latest.contracts.find(c => c.id !== formData.id && contractKeyOf(c) === codeKey);
        if (dupContract) {
          const msg = `Số hợp đồng ${checkCode} ký năm ${codeYear} đã tồn tại trên hệ thống${dupContract.partner ? ` (NCC: ${dupContract.partner})` : ''}! Không thể lưu trùng.`;
          setContractModal(prev => ({ ...prev, codeError: msg }));
          showToast(msg, 'error');
          return;
        }
        if (formData.orderId) {
          const dupOrder = latest.orders.find(o =>
            o.id !== formData.orderId &&
            getNormalizedOrderRounds(o).some(r => (r.contracts || []).some(c => orderContractKeyOf(o, r, c) === codeKey))
          );
          if (dupOrder) {
            const msg = `Số hợp đồng ${checkCode} năm ${codeYear} đã được ghi ở ${orderLabel(dupOrder)}! Không thể lưu trùng.`;
            setContractModal(prev => ({ ...prev, codeError: msg }));
            showToast(msg, 'error');
            return;
          }
        }
      }
      if (codeKey) {
        const [dup] = await askServerDup('contract', formData.id, { code: formData.code, signedAt: formData.signedAt, orderId: formData.orderId, partner: formData.partner });
        if (dup) {
          setContractModal(prev => ({ ...prev, codeError: dup.message }));
          showToast(`${dup.message} Không thể lưu trùng.`, 'error');
          return;
        }
      }
      // Form này không sửa đợt nhập, phụ lục, quyết toán: bỏ ra để không ghi đè bản cũ lên phần người khác vừa nhập
      const cur = formData.id ? latest.contracts.find(c => c.id === formData.id) : null;
      const { imports: _i, appendices: _a, settlement: _s, ...formOnly } = formData;
      const payload = cur ? formOnly : formData;
      const over = cur ? overAfterChange({ ...cur, ...payload }, cur) : 0;
      if (over > 0) {
        showToast(`Không lưu được: giá trị hợp đồng cộng phụ lục thấp hơn số đã nhập ${formatCurrency(over)}.`, 'error');
        return;
      }
      // Lấy dữ liệu mới nhất làm nền rồi mới thêm/sửa, tránh ghi đè mất hợp đồng người khác vừa tạo
      if (latest.freshContracts) setContracts(latest.contracts);
      saveContractCore(payload, extra);
    } finally {
      savingRef.current = false;
    }
  };

  const saveContractCore = (formData, extra = {}) => {
    const contractId = formData.id || 'hd-' + Date.now();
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
        id: contractId,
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

    // Tự động lưu đối tác mới vào Danh sách NCC nếu chưa có (kèm MST, tài khoản đọc từ PDF nếu được chọn)
    savePartnerInfo(formData.partner, extra.partnerInfo, formData.isSale);
    if (extra.file) uploadLinkedFile({ file: extra.file, contractId, code: normalizedCode, partner: formData.partner, signedAt: formData.signedAt });

    setPartnerDropdownOpen(false);
    setContractModal({ open: false, data: null });
  };

  // --- THÊM HỢP ĐỒNG / ĐỢT NHẬP TỪ FILE PDF, FILE GỐC CẤT TRÊN GOOGLE DRIVE ---
  const invoiceKey = (v) => String(v || '').trim().toLowerCase().replace(/^0+(?=\d)/, '');
  const sameInvoice = (a, b) => {
    if (!invoiceKey(a.invoiceNum) || invoiceKey(a.invoiceNum) !== invoiceKey(b.invoiceNum)) return false;
    // Cùng số nhưng khác ký hiệu là hai hoá đơn khác nhau (mỗi năm một ký hiệu)
    return !(a.invoiceSerial && b.invoiceSerial && a.invoiceSerial !== b.invoiceSerial);
  };

  const findSupplierOf = (party) => {
    const tax = (party?.taxCode || '').replace(/\D/g, '');
    const key = reconText(party?.name);
    return (tax && suppliers.find(x => (x.taxCode || '').replace(/\D/g, '') === tax))
      || (key && suppliers.find(x => reconText(x.name) === key)) || null;
  };

  // Thông tin đối tác đọc được mà danh sách NCC chưa có
  const partnerInfoFrom = (party) => {
    if (!party || !(party.taxCode || party.banks.length)) return null;
    const sup = findSupplierOf(party);
    const saved = (sup?.bankAccount || '').replace(/\D/g, '');
    const bankDiffers = !!saved && party.banks.length > 0 && !party.banks.some(b => b.account === saved);
    const adds = !sup || !sup.taxCode || (!saved && party.banks.length > 0) || !sup.address || (!sup.phone && party.phone);
    if (!adds && !bankDiffers) return null;
    return { ...party, on: true, bankIdx: party.banks.length > 1 ? -1 : 0, isNew: !sup, needBank: !saved && party.banks.length > 0, adds, bankDiffers, savedAccount: sup?.bankAccount || '' };
  };

  // Thêm đối tác mới, hoặc điền các ô còn trống của đối tác đã có. Không bao giờ ghi đè thông tin cũ.
  const savePartnerInfo = (partnerName, info, isSale) => {
    const name = (partnerName || '').trim();
    if (!name) return;
    const use = info && info.on ? info : null;
    const bank = use && use.needBank ? use.banks[use.bankIdx] : null;
    const read = {
      taxCode: use?.taxCode || '', phone: use?.phone || '', address: use?.address || '',
      bankAccount: bank?.account || '', bankName: bank?.bank || ''
    };
    const now = Date.now();
    setSuppliers(prev => {
      const cur = prev.find(x => (x.name || '').trim().toLowerCase() === name.toLowerCase());
      if (!cur) return [{ id: 'ncc-' + now, name, note: isSale ? 'Người mua hàng (hợp đồng bán ra)' : '', ...read }, ...prev];
      if (!use) return prev;
      const oldTax = (cur.taxCode || '').replace(/\D/g, '');
      if (oldTax && read.taxCode && oldTax !== read.taxCode.replace(/\D/g, '')) return prev; // khác mã số thuế: là công ty khác
      const fill = {};
      ['taxCode', 'phone', 'address'].forEach(k => { if (!cur[k] && read[k]) fill[k] = read[k]; });
      if (!cur.bankAccount && read.bankAccount) { fill.bankAccount = read.bankAccount; if (read.bankName) fill.bankName = read.bankName; }
      if (Object.keys(fill).length === 0) return prev;
      return prev.map(x => (x.id === cur.id ? { ...x, ...fill } : x));
    });
  };

  // Đưa file gốc lên Drive sau khi đã lưu. Web chỉ giữ đường link; lỗi thì giữ file trong máy để thử lại.
  const uploadLinkedFile = async (job) => {
    const key = job.key || `up-${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    const item = { ...job, key, status: 'uploading', error: '' };
    setFileUploads(prev => [...prev.filter(x => x.key !== key), item]);
    try {
      const url = appConfig.driveScriptUrl;
      if (!url) throw new Error('Chưa kết nối Google Drive.');
      const payload = await fileToUploadPayload(job.file);
      const no = safeFileName(formatContractCode(job.code));
      const ext = (/\.[a-z0-9]{1,5}$/i.exec(payload.name) || ['.pdf'])[0];
      const res = await callDriveScript(url, {
        action: 'upload', area: 'contract', token: tokenRef.current,
        folder: `${String(job.signedAt || getToday()).slice(0, 4)}/${no}_${safeFileName(job.partner).slice(0, 50).trim()}`,
        fileName: job.importId ? `${no}_HoaDon_${safeFileName(job.invoiceNum)}${ext}` : `${no}_HopDong${ext}`,
        mimeType: payload.mimeType, data: payload.data
      });
      const link = { fileName: res.name || payload.name, driveUrl: res.url };
      setContracts(prev => prev.map(c => {
        if (c.id !== job.contractId) return c;
        if (!job.importId) return { ...c, ...link };
        return { ...c, imports: (c.imports || []).map(i => (i.id === job.importId ? { ...i, ...link } : i)) };
      }));
      setFileUploads(prev => prev.filter(x => x.key !== key));
      if (res.private === true) showToast('Đã lưu file gốc lên Google Drive.');
      else showToast('File đã lên Drive nhưng Apps Script còn là bản cũ: ai có link vẫn xem được. Báo Admin cập nhật.', 'info');
    } catch (e) {
      setFileUploads(prev => prev.map(x => (x.key === key ? { ...x, status: 'error', error: errText(e) } : x)));
    }
  };

  const vnd0 = (n) => `${formatNumberPlain(n)} đ`;
  const moneyFields = (money, field) => {
    const out: any = {};
    if (!money || !money.net) return out;
    out[field] = String(money.net);
    if (money.rate) out.vatRate = money.rate;
    if (money.vat !== null) out.vatAmount = String(money.vat);
    if (money.rate === 'MIXED') { out.vat8Amount = String(money.vat8); out.vat10Amount = String(money.vat10); }
    return out;
  };

  // Ghép kết quả đọc hợp đồng vào form. Ô nào không đọc được thì để trống, không đoán.
  const applyContractRead = (data, r) => {
    const missing = [], warnings = [];
    const sup = findSupplierOf(r.party);
    const next = { ...data, isSale: r.direction ? r.direction === 'sell' : !!data.isSale };
    if (r.code) {
      if (data.code && reconContractKey(data.code) !== reconContractKey(r.code)) warnings.push(`Số hợp đồng trong file là ${r.code}, khác số đang có trên form. Web giữ số trên form, anh/chị kiểm tra lại.`);
      else if (!data.code) next.code = r.code;
    } else if (!data.code) missing.push('số hợp đồng');
    if (r.party.name) next.partner = sup ? sup.name : r.party.name; else if (!data.partner) missing.push('đối tác');
    next.signedAt = r.signedAt || (data.orderId ? data.signedAt : ''); if (!next.signedAt) missing.push('ngày ký');
    next.expiresAt = r.expiresAt || (data.orderId ? data.expiresAt : ''); if (!r.expiresAt) missing.push('hạn giao hàng');
    if (r.money.net) Object.assign(next, moneyFields(r.money, 'totalValue')); else missing.push('giá trị');
    if (!data.name) missing.push('tên hợp đồng (tự gõ)');
    if (r.expiresHow === 'days') warnings.push('Ngày hết hạn tính từ ngày ký cộng số ngày ghi trong hợp đồng.');
    if (r.money.net && !r.money.checked) warnings.push('Tiền hàng, thuế và tổng chưa tự kiểm tra được. Xem lại số tiền.');
    if (!r.direction) warnings.push('Không rõ Cao Sơn là bên mua hay bên bán. Kiểm tra ô "Loại hợp đồng".');
    return { data: next, partnerInfo: partnerInfoFrom(r.party), read: { ok: !!r.money.checked, scanned: r.scanned, missing, warnings, money: r.money } };
  };

  const applyInvoiceRead = (contract, data, r) => {
    const missing = [], warnings = [];
    const next = { ...data, invoiceSerial: r.serial || '' };
    if (r.invoiceNum) next.invoiceNum = r.invoiceNum; else missing.push('số hoá đơn');
    next.date = r.date || ''; if (!r.date) missing.push('ngày');
    if (r.money.net) Object.assign(next, moneyFields(r.money, 'value')); else missing.push('tiền hàng');
    const dup = r.invoiceNum && (contract.imports || []).find(i => sameInvoice(i, next));
    if (dup) warnings.push(`Hoá đơn này đã nhập ở đợt ngày ${formatDate(dup.date)}, không cần nhập lại.`);
    const key = reconContractKey(contract.code);
    if (r.refs.length > 0 && !r.refs.some(x => reconContractKey(x.no) === key)) warnings.push(`Hoá đơn ghi hợp đồng số ${r.refs.map(x => x.no).join(', ')}, không phải hợp đồng đang mở.`);
    if (r.refs.length > 1) warnings.push(`Hoá đơn nhắc tới ${r.refs.length} hợp đồng (${r.refs.map(x => x.no).join(', ')}). Kiểm tra tiền của từng hợp đồng.`);
    const sup = findSupplierOf(r.party);
    const samePartner = reconText(r.party.name) === reconText(contract.partner) || (sup && reconText(sup.name) === reconText(contract.partner));
    if (r.party.name && !samePartner) warnings.push(`Hoá đơn của "${r.party.name}", khác đối tác của hợp đồng này.`);
    if (r.direction === 'sell' && !contract.isSale) warnings.push('Đây là hoá đơn Cao Sơn bán ra, nhưng hợp đồng đang ghi là mua vào. Bấm "Sửa HĐ" để đổi loại hợp đồng.');
    if (r.direction === 'buy' && contract.isSale) warnings.push('Đây là hoá đơn mua vào, nhưng hợp đồng đang ghi là bán ra.');
    if (!r.direction) warnings.push('Không rõ Cao Sơn là bên mua hay bên bán trên hoá đơn này.');
    if (r.money.net && r.money.mixed) warnings.push('Hoá đơn có cả thuế 8% và 10%. Web tách tiền thuế theo cách tính ngược, xem lại hai ô thuế.');
    else if (r.money.net && !r.money.checked) warnings.push('Tiền hàng, thuế và tổng chưa tự kiểm tra được. Xem lại số tiền.');
    return { data: next, partnerInfo: samePartner ? partnerInfoFrom(r.party) : null, read: { ok: !!r.money.checked, scanned: r.scanned, missing, warnings, money: r.money } };
  };

  const fileTooBig = (file) => {
    if (file.size <= 30 * 1024 * 1024) return false;
    showToast(`File "${file.name}" lớn hơn 30 MB. Hãy scan đen trắng 150–200 dpi để file nhẹ hơn.`, 'error');
    return true;
  };

  // Chọn file ngay trong form hợp đồng / đợt nhập
  const handlePickFormFile = async (kind, file) => {
    if (!file || fileTooBig(file)) return;
    const setModal = kind === 'contract' ? setContractModal : setImportModal;
    const modal = kind === 'contract' ? contractModal : importModal;
    const job = ++pdfJobRef.current;
    const alive = (fn) => { if (pdfJobRef.current === job) setModal(prev => (prev.open ? fn(prev) : prev)); };
    const canRead = !modal.data?.id && (/\.pdf$/i.test(file.name) || file.type === 'application/pdf');
    setModal(prev => ({ ...prev, file, reading: canRead ? 'Đang mở file...' : '', read: null, readError: '', partnerInfo: null }));
    if (!canRead) return;
    try {
      const r = await readPdfDocument(file, step => alive(prev => ({ ...prev, reading: step })), () => pdfJobRef.current !== job);
      if (r.kind !== kind) {
        const got = r.kind === 'invoice' ? 'File này là hoá đơn, không phải hợp đồng.' : r.kind === 'contract' ? 'File này là hợp đồng, không phải hoá đơn.' : `Không nhận ra đây là ${kind === 'contract' ? 'hợp đồng' : 'hoá đơn'}.`;
        alive(prev => ({ ...prev, reading: '', readError: `${got} Anh/chị vẫn có thể nhập tay, file vẫn được đính kèm.` }));
        return;
      }
      alive(prev => ({ ...prev, reading: '', codeError: '', ...(kind === 'contract' ? applyContractRead(prev.data, r) : applyInvoiceRead(activeContract, prev.data, r)) }));
    } catch (e) {
      alive(prev => ({ ...prev, reading: '', readError: e?.message || 'Không đọc được file.' }));
    }
  };

  const blankContractForm = () => ({
    code: '', name: '', partner: '', signedAt: getToday(), expiresAt: getToday(), totalValue: '', vatRate: '8', vatAmount: '', vat8Amount: '', vat10Amount: '',
    assignedTo: currentUser?.id || '', manager: currentUser?.fullName || '', note: '', fileName: '', driveUrl: ''
  });
  const blankImportForm = () => ({
    date: getToday(), invoiceNum: '', value: '', vatRate: '8', vatAmount: '', vat8Amount: '', vat10Amount: '', fileName: '', driveUrl: '', note: ''
  });
  const closePdfPicker = () => { pdfJobRef.current++; setPdfPicker({ open: false, file: null, step: '', error: '', result: null, contractId: '' }); };

  const openImportFromPdf = (contract, r, file) => {
    closePdfPicker();
    setActiveContractId(contract.id);
    setView('detail');
    setImportModal({ open: true, file, ...applyInvoiceRead(contract, blankImportForm(), r) });
  };

  // Hợp đồng ghi trên hoá đơn: đúng số, và đúng năm ký nếu hoá đơn có ghi ngày
  const contractsOfInvoice = (r) => visibleContracts.filter(c => canEditContract(c) && r.refs.some(x =>
    reconContractKey(x.no) === reconContractKey(c.code) && (!x.date || !c.signedAt || docYear(c.signedAt) === docYear(x.date))));

  // Nút "Từ PDF": tự nhận ra hợp đồng hay hoá đơn rồi mở đúng form
  const handlePickPdf = async (file) => {
    if (!file || fileTooBig(file)) return;
    const job = ++pdfJobRef.current;
    const alive = () => pdfJobRef.current === job;
    setPdfPicker({ open: true, file, step: 'Đang mở file...', error: '', result: null, contractId: '' });
    try {
      const r = await readPdfDocument(file, step => { if (alive()) setPdfPicker(prev => ({ ...prev, step })); }, () => !alive());
      if (!alive()) return;
      if (r.kind === 'contract') {
        const exists = r.code && contracts.find(c => reconContractKey(c.code) === reconContractKey(r.code) && (!r.signedAt || docYear(c.signedAt) === docYear(r.signedAt)));
        if (exists) { setPdfPicker(prev => ({ ...prev, step: '', result: r, exists })); return; }
        closePdfPicker();
        setContractModal({ open: true, file, ...applyContractRead(blankContractForm(), r) });
        return;
      }
      if (r.kind === 'invoice') {
        const found = contractsOfInvoice(r);
        if (found.length === 1 && r.refs.length === 1) { openImportFromPdf(found[0], r, file); return; }
      }
      setPdfPicker(prev => ({ ...prev, step: '', result: r, contractId: '' }));
    } catch (e) {
      if (alive()) setPdfPicker(prev => ({ ...prev, step: '', error: e?.message || 'Không đọc được file.' }));
    }
  };

  const renderReadResult = (m) => (
    <>
      {m.reading && <p className="flex items-center gap-2 text-blue-700 font-semibold"><RefreshCw size={13} className="animate-spin shrink-0" />{m.reading}</p>}
      {m.readError && <p className="text-red-600 font-semibold">{m.readError}</p>}
      {m.read && (
        <div className="space-y-1">
          {m.read.ok && <p className="text-emerald-700 font-semibold">Đã điền từ file. Số tiền khớp: {vnd0(m.read.money.net)} + thuế {vnd0(m.read.money.vat)} = {vnd0(m.read.money.total)}</p>}
          {m.read.missing.length > 0 && <p className="text-red-600 font-semibold">Chưa có trong file, cần nhập: {m.read.missing.join(', ')}.</p>}
          {m.read.warnings.map((w, i) => <p key={i} className="text-amber-700 font-semibold">{w}</p>)}
          {m.read.scanned && <p className="text-slate-600">File scan nên có thể đọc nhầm chữ, số. So lại với bản giấy trước khi lưu.</p>}
        </div>
      )}
    </>
  );

  const renderPdfBox = (kind, m) => {
    const editing = !!m.data?.id;
    return (
      <div className="p-3 rounded-xl bg-slate-50 border border-slate-300 space-y-2">
        <label className="block text-slate-700 font-semibold">
          {kind === 'contract' ? 'File hợp đồng' : 'File hoá đơn'}{editing ? (m.data.driveUrl ? ' (chọn để thay file trên Drive)' : '') : ' (chọn PDF để tự điền)'}
        </label>
        <input
          type="file"
          accept={kind === 'contract' ? '.pdf,.doc,.docx' : '.pdf,image/*'}
          disabled={!!m.reading}
          onChange={e => { const f = e.target.files?.[0]; if (f) handlePickFormFile(kind, f); }}
          className="w-full text-[11px] text-slate-600 file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:bg-slate-200 file:text-slate-800 hover:file:bg-slate-300"
        />
        {m.file && <p className="text-slate-600"><span className="break-all">{m.file.name}</span>: lưu lên Google Drive khi bấm Lưu, web chỉ giữ link.</p>}
        {renderReadResult(m)}
      </div>
    );
  };

  const renderPartnerInfo = (m, setModal) => {
    const p = m.partnerInfo;
    if (!p) return null;
    const set = (patch) => setModal(prev => ({ ...prev, partnerInfo: { ...prev.partnerInfo, ...patch } }));
    return (
      <div className="p-3 rounded-xl bg-slate-50 border border-slate-300 space-y-2">
        {p.adds && (
          <>
            <label className="flex items-start gap-2 text-slate-800 font-semibold cursor-pointer">
              <input type="checkbox" checked={p.on} onChange={e => set({ on: e.target.checked })} className="mt-0.5" />
              <span>{p.isNew ? 'Lưu thông tin đối tác mới vào Danh sách NCC' : 'Điền thêm các ô còn trống của đối tác trong Danh sách NCC'}</span>
            </label>
            <div className="text-slate-700 space-y-0.5 pl-6">
              {p.taxCode && <p>Mã số thuế: <strong>{p.taxCode}</strong></p>}
              {p.phone && <p>Điện thoại: {p.phone}</p>}
              {p.address && <p>Địa chỉ: {p.address}</p>}
              {p.needBank && p.banks.length === 1 && <p>Tài khoản: <strong>{p.banks[0].account}</strong> {p.banks[0].bank}</p>}
            </div>
            {p.needBank && p.banks.length > 1 && (
              <div className="pl-6 space-y-1">
                <p className="text-slate-800 font-semibold">Có {p.banks.length} số tài khoản, chọn số dùng để thanh toán:</p>
                {[...p.banks, null].map((b, i) => (
                  <label key={i} className="flex items-start gap-2 cursor-pointer text-slate-700">
                    <input type="radio" name="pdf-bank" checked={b ? p.bankIdx === i : p.bankIdx < 0} onChange={() => set({ bankIdx: b ? i : -1 })} className="mt-0.5" />
                    <span>{b ? <><strong>{b.account}</strong> {b.bank}</> : 'Chưa lưu số tài khoản'}</span>
                  </label>
                ))}
              </div>
            )}
          </>
        )}
        {p.bankDiffers && (
          <p className="text-red-600 font-semibold">
            Số tài khoản trong file ({p.banks.map(b => b.account).join(', ')}) khác số đang lưu ({p.savedAccount}). Web giữ số cũ. Gọi hỏi lại đối tác trước khi đổi.
          </p>
        )}
      </div>
    );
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
      message: 'Hợp đồng (kèm các đợt nhập, hồ sơ quyết toán) sẽ được chuyển vào Thùng rác và lấy lại được trong 30 ngày. Bạn có chắc chắn?',
      onConfirm: () => {
        setContracts(prev => prev.filter(c => c.id !== id));
        if (activeContractId === id) setView('list');
        setConfirmDialog(null);
        showToast('Đã xóa hợp đồng!', 'info');
      }
    });
  };

  // --- CRUD HANDLERS: APPENDICES (PHỤ LỤC HỢP ĐỒNG) ---
  const handleSaveAppendix = async (appendixData) => {
    const cleanNum = (appendixData.number || '').trim();
    if (!cleanNum) {
      showToast('Vui lòng nhập số phụ lục hợp đồng!', 'error');
      return;
    }
    if (savingRef.current) return;
    savingRef.current = true;
    try {
      const cur = (await fetchLatestForDupCheck()).contracts.find(c => c.id === activeContractId);
      if (!cur) return;
      const existingList = Array.isArray(cur.appendices) ? cur.appendices : [];
      if (existingList.some(ap => ap.id !== appendixData.id && (ap.number || '').trim().toLowerCase() === cleanNum.toLowerCase())) {
        showToast('Số phụ lục này đã tồn tại trong hợp đồng!', 'error');
        return;
      }
      const payload = { ...appendixData, number: cleanNum, valueAdjust: Number(appendixData.valueAdjust) || 0 };
      const appendices = appendixData.id
        ? existingList.map(ap => (ap.id === appendixData.id ? payload : ap))
        : [...existingList, { ...payload, id: 'pl-' + Date.now() }];
      const over = overAfterChange({ ...cur, appendices }, cur);
      if (over > 0) {
        showToast(`Không lưu được: phụ lục này làm giá trị hợp đồng thấp hơn số đã nhập ${formatCurrency(over)}.`, 'error');
        return;
      }
      setContracts(prev => prev.map(c => (c.id === activeContractId ? { ...c, appendices } : c)));
    } finally {
      savingRef.current = false;
    }
    setAppendixModal({ open: false, data: null });
    showToast(appendixData.id ? 'Đã cập nhật phụ lục hợp đồng!' : 'Đã thêm phụ lục hợp đồng!');
  };

  const handleDeleteAppendix = (appendixId) => {
    const cur = contracts.find(c => c.id === activeContractId);
    const over = cur ? overAfterChange({ ...cur, appendices: (cur.appendices || []).filter(ap => ap.id !== appendixId) }, cur) : 0;
    if (over > 0) {
      showToast(`Không xoá được: bỏ phụ lục này thì số đã nhập vượt giá trị hợp đồng ${formatCurrency(over)}.`, 'error');
      return;
    }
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

  // --- CRUD HANDLERS: IMPORTS (CHỐNG TRÙNG SỐ HÓA ĐƠN & CHẶN VƯỢT GIÁ TRỊ HĐ) ---
  const handleSaveImport = async (importData, extra = {}) => {
    const cleanInvoice = (importData.invoiceNum || '').trim();
    if (!cleanInvoice) {
      showToast('Vui lòng nhập số hóa đơn!', 'error');
      return;
    }
    if (savingRef.current) return;
    savingRef.current = true;
    // Lấy dữ liệu mới nhất trước khi kiểm tra, phòng khi người khác vừa nhập vào cùng hợp đồng
    try { await saveImportChecked(importData, extra, cleanInvoice); } finally { savingRef.current = false; }
  };

  const saveImportChecked = async (importData, extra, cleanInvoice) => {
    const latestContracts = (await fetchLatestForDupCheck()).contracts;
    const targetContract = latestContracts.find(c => c.id === activeContractId);
    if (!targetContract) return;

    // 1. Kiểm tra trùng số hóa đơn trong cùng hợp đồng hoặc cùng nhà cung cấp
    const dupInSameContract = (targetContract.imports || []).find(
      imp => imp.id !== importData.id && sameInvoice(imp, importData)
    );
    if (dupInSameContract) {
      showToast(`Số hóa đơn "${cleanInvoice}" đã tồn tại ở đợt nhập ngày ${formatDate(dupInSameContract.date)} của hợp đồng này!`, 'error');
      return;
    }

    const samePartnerContracts = latestContracts.filter(
      c => c.id !== targetContract.id && (c.partner || '').trim().toLowerCase() === (targetContract.partner || '').trim().toLowerCase()
    );
    for (const otherC of samePartnerContracts) {
      const dupOther = (otherC.imports || []).find(
        imp => sameInvoice(imp, importData)
      );
      if (dupOther) {
        showToast(`Cảnh báo: Số hóa đơn "${cleanInvoice}" của đối tác này đã được nhập ở HĐ ${formatContractCode(otherC.code)}!`, 'error');
        return;
      }
    }

    // Hợp đồng của người khác không có trên máy này: hỏi máy chủ. Mất mạng thì bỏ qua như trước
    try {
      const used = await rpcCall('sv_invoice_used', {
        p_token: tokenRef.current, p_contract_id: targetContract.id, p_partner: targetContract.partner || '', p_num: cleanInvoice, p_serial: importData.invoiceSerial || ''
      });
      if (used?.code) {
        showToast(`Cảnh báo: Số hóa đơn "${cleanInvoice}" của đối tác này đã được nhập ở HĐ ${formatContractCode(used.code)}!`, 'error');
        return;
      }
    } catch (e) { /* bỏ qua */ }

    // 2. Chặn nhập vượt giá trị hợp đồng cộng phụ lục (chưa VAT)
    const otherImports = (targetContract.imports || []).filter(imp => imp.id !== importData.id);
    const over = overAfterChange({ ...targetContract, imports: [...otherImports, importData] }, targetContract);
    if (over > 0) {
      showToast(`Không lưu được: vượt giá trị hợp đồng cộng phụ lục ${formatCurrency(over)}.`, 'error');
      return;
    }

    const commitImport = () => {
      const importId = importData.id || 'imp-' + Date.now();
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
          : [...existingImports, { ...impPayload, id: importId }];
        return { ...c, imports: updatedImports };
      }));
      setImportModal({ open: false, data: null });
      showToast(importData.id ? 'Đã cập nhật đợt nhập!' : 'Đã thêm đợt nhập vật tư!');
      if (extra.partnerInfo) savePartnerInfo(targetContract.partner, extra.partnerInfo, targetContract.isSale);
      if (extra.file) uploadLinkedFile({
        file: extra.file, contractId: targetContract.id, importId, code: targetContract.code,
        partner: targetContract.partner, signedAt: targetContract.signedAt, invoiceNum: cleanInvoice
      });
    };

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

  // Các ô người dùng điền trên giấy Xác nhận hàng thanh lý: lấy bản đã lưu, chưa có thì lấy mặc định
  const liquidationFields = (contract) => {
    const saved = contract?.liquidationCert || {};
    return {
      adjustDate: saved.adjustDate || '',
      vat10Items: saved.vat10Items || '',
      progressComment: saved.progressComment ?? 'Nhà cung cấp giao hàng đảm bảo đúng tiến độ theo yêu cầu của Công ty.',
      signerManager: saved.signerManager ?? 'Nguyễn Ánh Dương',
      signerCreator: saved.signerCreator ?? (currentUser?.fullName || '')
    };
  };
  const isLiquidationSaved = (contract, liq) => !!contract?.liquidationCert && stableStringify(liquidationFields(contract)) === stableStringify(liq);
  const saveLiquidationCert = (contract, liq) => {
    if (!canEditContract(contract) || isLiquidationSaved(contract, liq)) return false;
    setContracts(prev => prev.map(c => (c.id === contract.id ? { ...c, liquidationCert: { ...liq } } : c)));
    return true;
  };

  // Lệnh cho xe ra/vào: lấy lệnh gần nhất đã lưu của hợp đồng, chưa có thì lấy mặc định
  const vehicleFields = (contract) => ({
    orderNo: '', orderDate: getToday(), safetyNo: '', safetyDate: '',
    driver: '', idNumber: '', idDate: '', idPlace: 'Cục trưởng cục cảnh sát quản lý hành chính về trật tự xã hội',
    plate: '', goods: (contract?.name || '').replace(/^(?:mua sắm|cung cấp|mua)\s+/i, ''), place: 'Giao tại kho vật tư Công ty cổ phần than Cao Sơn - TKV',
    timeFrom: '07h30', timeTo: '16h', deliveryDate: getToday(),
    receivers: '- PGĐ sx; PGĐ An toàn\n- Các phòng KB, AT;\n- Lưu: VT, VTưM2.', signTitle: 'KT.GIÁM ĐỐC\nPHÓ GIÁM ĐỐC', signer: '',
    ...(contract?.vehicleOrder || {})
  });
  const isVehicleSaved = (contract, veh) => !!contract?.vehicleOrder && stableStringify(vehicleFields(contract)) === stableStringify(veh);
  const saveVehicleOrder = (contract, veh) => {
    if (!canEditContract(contract) || isVehicleSaved(contract, veh)) return false;
    setContracts(prev => prev.map(c => (c.id === contract.id ? { ...c, vehicleOrder: { ...veh } } : c)));
    return true;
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
      liq: liquidationFields(contract),
      veh: vehicleFields(contract),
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

  // ===================================================================
  // THÙNG RÁC (30 NGÀY) & NHẬT KÝ THAY ĐỔI
  // ===================================================================
  const loadTrash = async () => {
    setTrashState({ loading: true, items: [] });
    try {
      const items = await rpcCall('sv_trash_list', { p_token: tokenRef.current });
      setTrashState({ loading: false, items: Array.isArray(items) ? items : [] });
    } catch (e) {
      setTrashState({ loading: false, items: [] });
      showToast(errText(e), 'error');
    }
  };

  useEffect(() => {
    if (view === 'trash' && cloudReady) loadTrash();
  }, [view, cloudReady]);

  const handleRestoreFromTrash = async (item) => {
    try {
      await flushPush();
      await rpcCall('sv_restore', { p_token: tokenRef.current, p_kind: item.kind, p_id: item.id });
      await pullNow(false);
      showToast(`Đã khôi phục: ${recordLabel(item.kind, item.data)}`);
      loadTrash();
    } catch (e) {
      showToast(errText(e), 'error');
    }
  };

  const openAuditModal = async (kind, id, title) => {
    setAuditModal({ open: true, title, kind, id, loading: true, items: [] });
    try {
      const items = await rpcCall('sv_audit_list', { p_token: tokenRef.current, p_kind: kind, p_id: id, p_limit: id ? 100 : 300 });
      setAuditModal(prev => ({ ...prev, loading: false, items: Array.isArray(items) ? items : [] }));
    } catch (e) {
      setAuditModal(prev => ({ ...prev, loading: false }));
      showToast(errText(e), 'error');
    }
  };

  // ===================================================================
  // HỒ SƠ SCAN CỦA ĐƠN HÀNG (LƯU TRÊN GOOGLE DRIVE CỦA PHÒNG)
  // ===================================================================
  const getOrderOverallStep = (order) => {
    const base = calculateOrderStage(order).step;
    const linked = contracts.filter(c => c.orderId === order.id);
    if (linked.length > 0 && linked.every(c => c.settlement && c.settlement.date)) return 9;
    if (linked.some(c => (c.imports || []).length > 0)) return 8;
    return base;
  };

  const getMissingOrderDocs = (order) => {
    const step = getOrderOverallStep(order);
    return ORDER_DOC_SLOTS.filter(sl => sl.step <= step && !((order.docs || {})[sl.key] || []).length);
  };

  const fileToUploadPayload = async (file) => {
    const isImage = /^image\/(jpeg|jpg|png|webp)$/i.test(file.type || '');
    if (isImage && typeof createImageBitmap === 'function') {
      try {
        const bmp = await createImageBitmap(file);
        const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(bmp.width * scale);
        canvas.height = Math.round(bmp.height * scale);
        canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.75);
        return {
          data: dataUrl.split(',')[1],
          mimeType: 'image/jpeg',
          name: file.name.replace(/\.[^.]+$/, '') + '.jpg',
          size: Math.round(dataUrl.length * 0.75)
        };
      } catch (e) { /* ảnh lạ: gửi nguyên bản */ }
    }
    const dataUrl = await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = reject;
      r.readAsDataURL(file);
    });
    return { data: String(dataUrl).split(',')[1], mimeType: file.type || 'application/octet-stream', name: file.name, size: file.size };
  };

  const handleUploadOrderDocs = async (order, slot, fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    const url = appConfig.driveScriptUrl;
    if (!url) {
      showToast('Chưa kết nối Google Drive. Admin vào "Sao lưu & Khôi phục" để dán link Apps Script.', 'error');
      return;
    }
    const tooBig = files.find(f => f.size > 30 * 1024 * 1024);
    if (tooBig) {
      showToast(`File "${tooBig.name}" lớn hơn 30 MB. Hãy scan đen trắng 150–200 dpi để file nhẹ hơn.`, 'error');
      return;
    }
    const key = `${order.id}|${slot.key}`;
    setDocUploading(prev => ({ ...prev, [key]: true }));
    try {
      const year = String(order.orderDate || getToday()).slice(0, 4);
      const firstCv = splitDocNos(order.cvNumber)[0] || '';
      const folder = `${year}/${safeFileName(order.orderNumber || 'chua-co-so')}VT${firstCv ? '_' + safeFileName(firstCv) : ''}`;
      const added = [];
      for (const f of files) {
        const payload = await fileToUploadPayload(f);
        const fileName = `${safeFileName(order.orderNumber || 'DH')}_${slot.short}_${safeFileName(payload.name)}`;
        const res = await callDriveScript(url, {
          action: 'upload', token: tokenRef.current, folder, fileName, mimeType: payload.mimeType, data: payload.data
        });
        added.push({
          id: res.id, name: res.name || fileName, url: res.url, size: payload.size,
          uploadedAt: new Date().toISOString(), uploadedBy: currentUser.fullName
        });
      }
      setOrders(prev => prev.map(o => {
        if (o.id !== order.id) return o;
        const docs = { ...(o.docs || {}) };
        docs[slot.key] = [...(docs[slot.key] || []), ...added];
        return { ...o, docs, updatedAt: new Date().toLocaleString('vi-VN') };
      }));
      showToast(`Đã tải ${added.length} file lên Drive (${slot.label}).`);
    } catch (e) {
      showToast(`Tải file thất bại: ${errText(e)}`, 'error');
    } finally {
      setDocUploading(prev => { const n = { ...prev }; delete n[key]; return n; });
    }
  };

  const handleRemoveOrderDoc = (order, slot, doc) => {
    setConfirmDialog({
      title: 'Gỡ file khỏi hồ sơ',
      message: `Gỡ file "${doc.name}" khỏi mục "${slot.label}" của đơn hàng ${order.orderNumber || ''}? File vẫn còn nguyên trên Google Drive.`,
      onConfirm: () => {
        setOrders(prev => prev.map(o => {
          if (o.id !== order.id) return o;
          const docs = { ...(o.docs || {}) };
          docs[slot.key] = (docs[slot.key] || []).filter(d => d.id !== doc.id || d.url !== doc.url);
          return { ...o, docs };
        }));
        setConfirmDialog(null);
        showToast('Đã gỡ file khỏi hồ sơ.', 'info');
      }
    });
  };

  // ===================================================================
  // BÁO CÁO GIAO BAN TUẦN (xoá trắng lúc 13h00 thứ Năm hằng tuần)
  // ===================================================================
  const getOrderContractsInfo = (order) => {
    const linked = contracts.filter(c => c.orderId === order.id);
    const info = linked.map(c => {
      const meta = getContractEffectiveMeta(c);
      const imported = (c.imports || []).reduce((sum, imp) => sum + Number(imp.value || 0), 0);
      const pct = meta.effectiveValue > 0 ? Math.min(100, Math.round(imported * 100 / meta.effectiveValue)) : 0;
      const st = calculateStatus(c);
      return {
        id: c.id, code: formatContractCode(c.code), partner: c.partner || '', pct,
        statusKey: st.key, statusLabel: st.label, settled: !!(c.settlement && c.settlement.date),
        fileUrl: c.driveUrl ? normalizeDriveUrl(c.driveUrl) : ''
      };
    });
    // Hợp đồng mới ghi trong đơn hàng, chưa tạo bên mục Hợp đồng
    getNormalizedOrderRounds(order).forEach(r => (r.contracts || []).forEach(rc => {
      if (!rc.contractNumber) return;
      const code = formatContractCode(rc.contractNumber);
      if (info.some(x => normalizeContractNo(x.code) === normalizeContractNo(code))) return;
      info.push({ id: rc.id || code, code, partner: rc.partner || '', pct: 0, statusKey: 'NEW', statusLabel: 'Chưa nhập hàng', settled: false, fileUrl: '' });
    }));
    return info;
  };

  const orderNeedsAttention = (order) => {
    const info = getOrderContractsInfo(order);
    if (info.some(c => c.statusKey === 'NEED_LIQUIDATION' || c.statusKey === 'NOT_EXECUTED')) return true;
    const linked = contracts.filter(c => c.orderId === order.id);
    if (linked.some(c => {
      const st = calculateStatus(c);
      const m = /\((\d+) ngày\)/.exec(st.label || '');
      return st.key === 'NEED_SETTLEMENT' && m && Number(m[1]) > 10;
    })) return true;
    if (order.deliveryDate && diffDays(getToday(), order.deliveryDate) > 0 && getOrderOverallStep(order) < 8) return true;
    return false;
  };

  const suggestKetQua = (order) => {
    const since = (() => { const d = new Date(); d.setDate(d.getDate() - 7); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; })();
    const ev = [];
    const add = (date, text) => { if (date && date >= since && date <= getToday()) ev.push([date, text]); };
    add(order.orderDate, 'Tiếp nhận đơn hàng');
    add(order.tmtkDate, 'Phát hành TMTK');
    add(order.estimateDate, 'Lập dự toán');
    add(order.decisionDate, `Có QĐ ${order.decisionNumber || ''}`.trim());
    getNormalizedOrderRounds(order).forEach(r => {
      add(r.invitationDate, `Phát hành TM ${r.invitationNumber || ''}`.trim());
      add(r.openingDate, 'Mở thầu / chào giá');
      add(r.supplierDecisionDate, `Có QĐ LC NCC ${r.supplierDecisionNumber || ''}`.trim());
      (r.contracts || []).forEach(rc => add(rc.contractDate, `Ký HĐ ${rc.contractNumber || ''}${rc.partner ? ' với ' + rc.partner : ''}`));
    });
    contracts.filter(c => c.orderId === order.id).forEach(c => {
      (c.imports || []).forEach(imp => add(imp.date, `Nhập hàng HĐ ${c.code}: ${formatNumberPlain(imp.value)} đ`));
      if (c.settlement && c.settlement.date) add(c.settlement.date, `Giao hồ sơ quyết toán HĐ ${c.code}`);
    });
    ev.sort((a, b) => a[0].localeCompare(b[0]));
    if (ev.length === 0) return `Đang ở bước: ${calculateOrderStage(order).label}`;
    return ev.map(([d, t]) => `${formatDate(d).slice(0, 5)}: ${t}`).join('; ');
  };

  const suggestKeHoach = (order) => {
    const st = calculateOrderStage(order);
    const step = getOrderOverallStep(order);
    if (step >= 9) return 'Hoàn thành, theo dõi thanh lý hợp đồng';
    if (step === 8) return 'Theo dõi giao hàng, làm hồ sơ quyết toán';
    if (st.key === 'INVITED') {
      const r = getNormalizedOrderRounds(order).find(x => x.openingDate && x.openingDate >= getToday());
      if (r) return `Mở thầu / chào giá ngày ${formatDate(r.openingDate)}`;
    }
    return ORDER_NEXT_STEP[st.key] || 'Theo dõi tiến độ';
  };

  const myReportId = currentUser && weekKey ? `${weekKey}|${currentUser.id}` : '';
  const weekReports = useMemo(
    () => weeklyReports.filter(r => r && r.weekKey === weekKey && r.type !== 'directives'),
    [weeklyReports, weekKey]
  );
  const weekDirectives = useMemo(() => {
    const map = {};
    weeklyReports.filter(r => r && r.weekKey === weekKey && r.type === 'directives').forEach(r => { map[r.userId] = r; });
    return map;
  }, [weeklyReports, weekKey]);
  const myReport = weekReports.find(r => r.id === myReportId) || null;

  // Bỏ báo cáo của tuần cũ khỏi máy khi sang tuần mới (máy chủ cũng tự xoá)
  useEffect(() => {
    if (!weekKey) return;
    if (weeklyReports.some(r => r && r.weekKey !== weekKey)) {
      setWeeklyReports(prev => prev.filter(r => r && r.weekKey === weekKey));
    }
  }, [weekKey, weeklyReports]);

  // Bản nháp báo cáo của tôi (chỉ lưu khi bấm Gửi / Cập nhật)
  useEffect(() => {
    if (view !== 'weekly' || !weekKey) return;
    if (!weeklyDraft || weeklyDraft.weekKey !== weekKey || weeklyDraft.reportId !== myReportId) {
      setWeeklyDraft({
        weekKey,
        reportId: myReportId,
        items: (myReport?.items || []).map(it => ({ ...it }))
      });
    }
  }, [view, weekKey, myReportId, myReport]);

  const toggleWeeklyOrder = (order) => {
    setWeeklyDraft(prev => {
      const items = prev?.items || [];
      if (items.some(it => it.orderId === order.id)) {
        return { ...prev, items: items.filter(it => it.orderId !== order.id) };
      }
      return {
        ...prev,
        items: [...items, {
          orderId: order.id,
          orderNumber: order.orderNumber || '',
          ketQua: suggestKetQua(order),
          keHoach: suggestKeHoach(order),
          vuongMac: ''
        }]
      };
    });
  };

  const updateWeeklyItem = (orderId, field, value) => {
    setWeeklyDraft(prev => ({ ...prev, items: (prev?.items || []).map(it => (it.orderId === orderId ? { ...it, [field]: value } : it)) }));
  };

  const handleSaveWeeklyReport = () => {
    if (!currentUser || !weekKey || !weeklyDraft) return;
    const nowIso = new Date().toISOString();
    const record = {
      id: myReportId,
      weekKey,
      userId: currentUser.id,
      userName: currentUser.fullName,
      items: weeklyDraft.items.map(it => {
        const o = orders.find(x => x.id === it.orderId);
        return {
          orderId: it.orderId,
          orderNumber: o?.orderNumber || it.orderNumber || '',
          ketQua: it.ketQua || '',
          keHoach: it.keHoach || '',
          vuongMac: it.vuongMac || ''
        };
      }),
      submittedAt: myReport?.submittedAt || nowIso,
      updatedAt: nowIso
    };
    setWeeklyReports(prev => {
      const exists = prev.some(r => r.id === record.id);
      return exists ? prev.map(r => (r.id === record.id ? record : r)) : [record, ...prev];
    });
    showToast(myReport ? 'Đã cập nhật báo cáo giao ban!' : 'Đã gửi báo cáo giao ban cho Trưởng phòng!');
  };

  const handleSaveDirective = (report, item, text) => {
    const clean = (text || '').trim();
    const dirId = `${weekKey}|${report.userId}|chidao`;
    const nowIso = new Date().toISOString();
    setWeeklyReports(prev => {
      const existing = prev.find(r => r.id === dirId);
      const directives = { ...(existing?.directives || {}) };
      if (clean) directives[item.orderId] = { text: clean, by: currentUser.fullName, at: nowIso };
      else delete directives[item.orderId];
      const rec = { id: dirId, type: 'directives', weekKey, userId: report.userId, directives, updatedAt: nowIso };
      return existing ? prev.map(r => (r.id === dirId ? rec : r)) : [rec, ...prev];
    });
    if (clean) {
      triggerNotification([report.userId], 'Chỉ đạo giao ban', `ĐH ${item.orderNumber || ''}: ${clean}`);
    }
    setDirectiveEdit({ key: null, text: '' });
    showToast(clean ? 'Đã gửi chỉ đạo cho nhân viên!' : 'Đã xoá chỉ đạo.', 'info');
  };

  // --- USER MANAGEMENT (qua máy chủ, mật khẩu được mã hoá) ---
  const handleSaveUser = async (userData) => {
    const trimmedUsername = (userData.username || '').trim();
    if (!trimmedUsername) {
      showToast('Vui lòng nhập tên đăng nhập!', 'error');
      return;
    }
    const pwd = (userData.password || '').trim();
    if (!userData.id && pwd.length < 6) {
      showToast('Mật khẩu phải có ít nhất 6 ký tự!', 'error');
      return;
    }
    if (userData.id && pwd && pwd.length < 6) {
      showToast('Mật khẩu mới phải có ít nhất 6 ký tự (hoặc để trống nếu không đổi)!', 'error');
      return;
    }
    try {
      await rpcCall('sv_user_save', {
        p_token: tokenRef.current,
        p_user: { id: userData.id || null, username: trimmedUsername, fullName: userData.fullName || '', role: userData.role || 'STAFF', password: pwd, perms: { ...DEFAULT_PERMS, ...(userData.perms || {}) } }
      });
      await pullNow(false);
      showToast(userData.id ? 'Cập nhật tài khoản thành công!' : 'Tạo tài khoản mới thành công!');
      setUserModal({ open: false, data: null });
      setModalShowPassword(false);
    } catch (e) {
      showToast(errText(e), 'error');
    }
  };

  const handleDeleteUser = (u) => {
    setConfirmDialog({
      title: 'Xoá tài khoản',
      message: `Xoá tài khoản "${u.username}" (${u.fullName})? Người này sẽ không đăng nhập được nữa. Dữ liệu họ đã nhập vẫn được giữ nguyên.`,
      onConfirm: async () => {
        setConfirmDialog(null);
        try {
          await rpcCall('sv_user_delete', { p_token: tokenRef.current, p_id: u.id });
          await pullNow(false);
          showToast('Đã xoá tài khoản!', 'info');
        } catch (e) {
          showToast(errText(e), 'error');
        }
      }
    });
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    const { targetUser, oldPassword, newPassword, confirmPassword } = passwordModal;
    if (!targetUser) return;
    const isSelfChange = targetUser.id === currentUser?.id;
    if (!newPassword || newPassword.trim().length < 6) {
      showToast('Mật khẩu mới phải có ít nhất 6 ký tự!', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('Xác nhận mật khẩu mới không khớp!', 'error');
      return;
    }
    try {
      await rpcCall('sv_change_password', {
        p_token: tokenRef.current,
        p_target: targetUser.id,
        p_old: isSelfChange ? oldPassword : null,
        p_new: newPassword.trim()
      });
      setPasswordModal({ open: false, targetUser: null, oldPassword: '', newPassword: '', confirmPassword: '' });
      showToast(`Đã đổi mật khẩu cho tài khoản "${targetUser.username}" thành công!`);
    } catch (err) {
      showToast(errText(err), 'error');
    }
  };

  const handleSort = (key) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  // --- BACKEND VALIDATION & CRUD HANDLERS: ORDERS ---
  const handleSaveOrder = async (formData) => {
    if (savingRef.current) return;
    savingRef.current = true;
    try {
      const latest = await fetchLatestForDupCheck();
      let backendErrors = validateOrderData(formData, latest.orders, latest.contracts);
      if (Object.keys(backendErrors).length === 0) backendErrors = orderDupErrors(formData, await askServerDup('order', formData.id, formData));
      if (Object.keys(backendErrors).length > 0) {
        setOrderModal(prev => ({ ...prev, errors: backendErrors }));
        const firstMsg = Object.values(backendErrors)[0];
        showToast(`Không lưu được: ${firstMsg}`, 'error');
        return;
      }
      // Lấy dữ liệu mới nhất làm nền rồi mới thêm/sửa, tránh ghi đè mất đơn hàng người khác vừa tạo
      if (latest.freshOrders) setOrders(latest.orders);
      if (latest.freshContracts) setContracts(latest.contracts);
      saveOrderCore(formData);
    } finally {
      savingRef.current = false;
    }
  };

  const saveOrderCore = (formData) => {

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
      message: 'Đơn hàng sẽ được chuyển vào Thùng rác (lấy lại được trong 30 ngày). Bạn có chắc chắn?',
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

    const srcItem = specificContractItem || { contractNumber: targetCode, contractDate: order.contractDate };
    const srcRound = getNormalizedOrderRounds(order).find(r => (r.contracts || []).some(rc => rc === specificContractItem || (rc.id && rc.id === specificContractItem?.id))) || {};
    const existingLinked = findOrderContract(contracts, order, srcRound, srcItem)
      || (!specificContractItem ? contracts.find(c => c.orderId === order.id) : undefined);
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
      errors: validateOrderData(initialData, orders, contracts)
    });
  };

  const updateOrderField = (field, value) => {
    setOrderModal(prev => {
      const nextData = { ...prev.data, [field]: value };
      const nextErrors = validateOrderData(nextData, orders, contracts);
      return { ...prev, data: nextData, errors: nextErrors };
    });
  };

  const updateOrderRoundField = (roundIndex, field, value) => {
    setOrderModal(prev => {
      const rounds = [...(prev.data.rounds || [])];
      rounds[roundIndex] = { ...rounds[roundIndex], [field]: value };
      const nextData = { ...prev.data, rounds };
      const nextErrors = validateOrderData(nextData, orders, contracts);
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
      return { ...prev, data: nextData, errors: validateOrderData(nextData, orders, contracts) };
    });
  };

  const removeOrderRound = (roundIndex) => {
    setOrderModal(prev => {
      const rounds = (prev.data.rounds || []).filter((_, i) => i !== roundIndex);
      const nextData = { ...prev.data, rounds };
      return { ...prev, data: nextData, errors: validateOrderData(nextData, orders, contracts) };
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
      return { ...prev, data: nextData, errors: validateOrderData(nextData, orders, contracts) };
    });
  };

  const updateContractInOrderRound = (roundIndex, contractIndex, field, value) => {
    setOrderModal(prev => {
      const rounds = [...(prev.data.rounds || [])];
      const curContracts = [...(rounds[roundIndex].contracts || [])];
      curContracts[contractIndex] = { ...curContracts[contractIndex], [field]: value };
      rounds[roundIndex] = { ...rounds[roundIndex], contracts: curContracts };
      const nextData = { ...prev.data, rounds };
      return { ...prev, data: nextData, errors: validateOrderData(nextData, orders, contracts) };
    });
  };

  const removeContractFromOrderRound = (roundIndex, contractIndex) => {
    setOrderModal(prev => {
      const rounds = [...(prev.data.rounds || [])];
      const curContracts = (rounds[roundIndex].contracts || []).filter((_, i) => i !== contractIndex);
      rounds[roundIndex] = { ...rounds[roundIndex], contracts: curContracts };
      const nextData = { ...prev.data, rounds };
      return { ...prev, data: nextData, errors: validateOrderData(nextData, orders, contracts) };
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
              disabled={loginBusy}
              className="w-full py-2.5 rounded-xl bg-blue-700 hover:bg-blue-600 disabled:opacity-60 text-white font-bold text-xs shadow-lg transition-all active:scale-[0.99]"
            >
              {loginBusy ? 'Đang đăng nhập...' : 'Đăng nhập hệ thống'}
            </button>
          </form>

          <div className="pt-3 border-t border-slate-200/80 text-center text-[11px] text-slate-600 font-medium">
            Công ty Cổ phần Than Cao Sơn - TKV • SMART VẬT TƯ
          </div>
        </div>
      </div>
    );
  }

  // Màn hình chờ trong lúc tải dữ liệu lần đầu sau khi đăng nhập
  if (!cloudReady) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6 font-sans">
        <div className="bg-white border border-slate-200 rounded-2xl shadow-xl p-6 w-full max-w-sm text-center space-y-3 text-sm">
          <div className="text-base font-bold text-slate-800">SMART VẬT TƯ</div>
          {cloudSyncStatus === 'error' ? (
            <>
              <div className="text-red-600 text-xs">Không tải được dữ liệu: {cloudErrorDetail}</div>
              <div className="flex justify-center gap-2">
                <button onClick={() => window.location.reload()} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">Thử lại</button>
                <button onClick={handleLogout} className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold">Đăng xuất</button>
              </div>
            </>
          ) : (
            <div className="text-slate-500 text-xs">Đang tải dữ liệu, vui lòng chờ...</div>
          )}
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
          margin: ${settlementPrintModal.docType === 'PAYMENT_REQUEST' ? '8mm 10mm 8mm 12mm' : settlementPrintModal.docType === 'VEHICLE_ORDER' ? '20mm 14mm 20mm 22mm' : settlementPrintModal.docType === 'LIQUIDATION_CERT' ? '20mm 20mm 20mm 30mm' : '18mm 12mm 18mm 15mm'};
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
            {canSeeDashboard && (
            <button
              onClick={() => goMenu('dashboard')}
              className={`w-full flex items-center justify-center md:justify-start gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                view === 'dashboard' ? 'bg-slate-700 text-white border border-slate-600 shadow-xs' : 'text-slate-300 hover:bg-slate-700/60 hover:text-white'
              }`}
            >
              <Home size={16} className="shrink-0 text-amber-400" />
              <span className="hidden md:inline truncate">Tổng quan</span>
            </button>
            )}

            {myPerms.order !== 'none' && (
            <button
              onClick={() => goMenu('orders')}
              className={`w-full flex items-center justify-center md:justify-start gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                view === 'orders' || view === 'order_detail' ? 'bg-slate-700 text-white border border-slate-600 shadow-xs' : 'text-slate-300 hover:bg-slate-700/60 hover:text-white'
              }`}
            >
              <ShoppingBag size={16} className="shrink-0 text-sky-400" />
              <span className="hidden md:inline truncate">Đơn hàng ({visibleOrders.length})</span>
            </button>
            )}

            {myPerms.contract !== 'none' && (
            <button
              onClick={() => goMenu('list')}
              className={`w-full flex items-center justify-center md:justify-start gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                view === 'list' || view === 'detail' ? 'bg-slate-700 text-white border border-slate-600 shadow-xs' : 'text-slate-300 hover:bg-slate-700/60 hover:text-white'
              }`}
            >
              <FileText size={16} className="shrink-0 text-emerald-400" />
              <span className="hidden md:inline truncate">Hợp đồng ({visibleContracts.length})</span>
            </button>
            )}

            {myPerms.contract !== 'none' && (
            <button
              onClick={() => goMenu('reconcile')}
              className={`w-full flex items-center justify-center md:justify-start gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                view === 'reconcile' ? 'bg-slate-700 text-white border border-slate-600 shadow-xs' : 'text-slate-300 hover:bg-slate-700/60 hover:text-white'
              }`}
              title="Đối soát với phần mềm công ty"
            >
              <FolderCheck size={16} className="shrink-0 text-lime-300" />
              <span className="hidden md:inline truncate">Đối soát</span>
            </button>
            )}

            {myPerms.task !== 'none' && (
            <button
              onClick={() => goMenu('tasks')}
              className={`w-full flex items-center justify-center md:justify-start gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                view === 'tasks' ? 'bg-slate-700 text-white border border-slate-600 shadow-xs' : 'text-slate-300 hover:bg-slate-700/60 hover:text-white'
              }`}
            >
              <ClipboardList size={16} className="shrink-0 text-amber-300" />
              <span className="hidden md:inline truncate">
                {currentUser?.role === 'ADMIN' ? 'Giao việc' : 'Công việc'} ({visibleTasks.length})
              </span>
            </button>
            )}

            {canSeeWeekly && (
            <button
              onClick={() => goMenu('weekly')}
              className={`w-full flex items-center justify-center md:justify-start gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                view === 'weekly' ? 'bg-slate-700 text-white border border-slate-600 shadow-xs' : 'text-slate-300 hover:bg-slate-700/60 hover:text-white'
              }`}
            >
              <CheckSquare size={16} className="shrink-0 text-teal-300" />
              <span className="hidden md:inline truncate">Giao ban tuần</span>
            </button>
            )}

            {canUseTrash && (
            <button
              onClick={() => goMenu('trash')}
              className={`w-full flex items-center justify-center md:justify-start gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                view === 'trash' ? 'bg-slate-700 text-white border border-slate-600 shadow-xs' : 'text-slate-300 hover:bg-slate-700/60 hover:text-white'
              }`}
            >
              <Trash2 size={16} className="shrink-0 text-rose-300" />
              <span className="hidden md:inline truncate">Thùng rác</span>
            </button>
            )}

            {currentUser?.role === 'ADMIN' && (
              <button
                onClick={() => goMenu('users')}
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

          <button
            onClick={openZaloModal}
            className="w-full mb-1.5 flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 border border-slate-600 text-[11px] font-medium text-slate-200 transition-colors"
            title="Nhận thông báo qua Zalo"
          >
            <MessageCircle size={13} className="shrink-0 text-sky-300" />
            <span className="hidden md:inline truncate">Thông báo Zalo</span>
          </button>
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
                  {view === 'weekly' && 'Báo cáo Giao ban tuần'}
                  {view === 'trash' && 'Thùng rác (giữ 30 ngày)'}
                  {view === 'reconcile' && 'Đối soát với phần mềm công ty'}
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
                  onClick={() => handleManualBackup(false)}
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
                  title="Sao lưu, khôi phục, thùng rác và nhật ký thay đổi"
                >
                  <History size={13} />
                  <span className="hidden lg:inline">Sao lưu &amp; Khôi phục</span>
                </button>
              </div>
            )}

            {/* Trạng thái đồng bộ đám mây Supabase */}
            <button
              type="button"
              onClick={() => {
                if (cloudSyncStatus === 'connected') {
                  showToast('Đã lưu: mọi thay đổi đã được gửi lên máy chủ.');
                } else if (cloudSyncStatus === 'syncing') {
                  showToast('Đang gửi thay đổi lên máy chủ...', 'info');
                } else {
                  showToast(cloudErrorDetail || 'Mất kết nối máy chủ', 'error');
                  pullNow(false).catch(() => {});
                  flushPush();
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
                  ? 'Đã lưu'
                  : cloudSyncStatus === 'syncing'
                  ? 'Đang lưu...'
                  : 'Chưa lưu được (bấm thử lại)'}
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
                          <div className="text-[10px] text-slate-500 mt-1">{n.createdAt}{n.senderName ? ` • Người gửi: ${n.senderName}` : ''}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {view === 'tasks' ? (
              <div className="flex items-center gap-1.5">
                {myPerms.task === 'edit' && <button
                  onClick={() => openNewTaskModal(true)}
                  className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-slate-900 text-xs font-semibold px-3 py-2 rounded-xl shadow-sm transition-all active:scale-95"
                  title="Tự giao việc / đặt nhắc nhở cho chính mình"
                >
                  <Bell size={15} />
                  <span className="hidden sm:inline">Tự nhắc việc</span>
                </button>}
                {currentUser?.role === 'ADMIN' && myPerms.task === 'edit' && (
                  <button
                    onClick={() => openNewTaskModal(false)}
                    className="flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold px-3 py-2 rounded-xl shadow-sm transition-all active:scale-95"
                  >
                    <Plus size={15} />
                    <span>Giao việc</span>
                  </button>
                )}
              </div>
            ) : (view === 'orders' || view === 'order_detail') ? (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => openNumberRegistry('QD')}
                  className="flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-semibold px-3 py-2 rounded-xl shadow-sm transition-all active:scale-95"
                  title="Sổ đăng ký số Quyết định & Thư mời chào giá"
                >
                  <ClipboardList size={15} />
                  <span className="hidden sm:inline">Sổ đăng ký số</span>
                </button>
                {myPerms.order === 'edit' && <button
                  onClick={() => openOrderFormModal()}
                  className="flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold px-3 py-2 rounded-xl shadow-sm transition-all active:scale-95"
                >
                  <Plus size={15} />
                  <span>Thêm đơn hàng</span>
                </button>}
              </div>
            ) : (view !== 'dashboard' && view !== 'weekly' && view !== 'trash' && view !== 'users' && view !== 'reconcile' && myPerms.contract === 'edit') ? (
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
                <div className="flex items-center gap-2">
                <button
                  onClick={() => { pdfJobRef.current++; setPdfPicker({ open: true, file: null, step: '', error: '', result: null, contractId: '' }); }}
                  className="flex items-center gap-1.5 bg-blue-700 hover:bg-blue-600 text-white text-xs font-semibold px-3 py-2 rounded-xl shadow-sm transition-all active:scale-95"
                  title="Thêm hợp đồng hoặc đợt nhập từ file PDF"
                >
                  <Upload size={15} />
                  <span className="whitespace-nowrap">Từ PDF</span>
                </button>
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
                  <span className="whitespace-nowrap">Thêm<span className="hidden sm:inline"> hợp đồng</span></span>
                </button>
                </div>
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

                {/* Việc của tôi & nhắc nhở sắp tới */}
                <div className="bg-amber-50/60 border border-amber-200 rounded-2xl p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                      <Bell size={14} className="text-amber-600" />
                      <span>Việc của tôi &amp; nhắc nhở sắp tới ({myUpcomingTasks.length})</span>
                    </div>
                    <button
                      onClick={() => openNewTaskModal(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-900 text-[11px] font-bold"
                    >
                      <Plus size={12} /> Tự nhắc việc
                    </button>
                  </div>
                  {myUpcomingTasks.length === 0 ? (
                    <div className="text-[11px] text-slate-500 italic">
                      Bạn chưa có việc nào đang mở. Bấm <strong>"Tự nhắc việc"</strong> để tự đặt việc và giờ nhắc cho mình.
                    </div>
                  ) : (
                    <div className="divide-y divide-amber-200/70 bg-white rounded-xl border border-amber-200 overflow-hidden">
                      {myUpcomingTasks.slice(0, 6).map(t => {
                        const k = getEffectiveTaskStatus(t);
                        const m = TASK_STATUS_META[k] || TASK_STATUS_META.IN_PROGRESS;
                        const daysLeft = t.dueDate ? diffDays(t.dueDate, getToday()) : null;
                        return (
                          <div
                            key={t.id}
                            onClick={() => { setTaskStatusFilter('ALL'); setActiveTaskId(t.id); setView('tasks'); }}
                            className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs cursor-pointer hover:bg-amber-50"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="font-semibold text-slate-800 truncate flex items-center gap-1.5">
                                {isSelfTask(t) && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[9px] font-bold shrink-0">Tự đặt</span>
                                )}
                                <span className="truncate">{t.title}</span>
                              </div>
                              <div className="text-[10px] text-slate-500 mt-0.5">
                                {t.remindAt ? <>⏰ Nhắc: <strong className="text-slate-700">{formatDateTime(t.remindAt)}</strong> • </> : null}
                                Hạn: <strong className={daysLeft !== null && daysLeft < 0 ? 'text-red-600' : 'text-slate-700'}>{formatDate(t.dueDate)}</strong>
                                {daysLeft !== null && (daysLeft < 0 ? ` (quá ${-daysLeft} ngày)` : daysLeft === 0 ? ' (hôm nay)' : ` (còn ${daysLeft} ngày)`)}
                              </div>
                            </div>
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${m.color}`}>
                              <span>{m.icon}</span><span>{m.label}</span>
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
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
                                  {contract.isSale && <span className="inline-block mt-0.5 mr-1 px-1.5 py-0.2 rounded bg-orange-50 text-orange-700 border border-orange-200 text-[9px] font-sans font-bold">Bán ra</span>}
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
                                  {(myPerms.order === 'edit' || myPerms.contract === 'edit') && <div className="inline-flex items-center gap-1.5">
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
                                  </div>}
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
            const linkedOrder = orders.find(o => o.id === activeContract.orderId)
              || orders.find(o => getNormalizedOrderRounds(o).some(r => (r.contracts || []).some(rc => orderContractKeyOf(o, r, rc) === contractKeyOf(activeContract))));

            return (
              <div className="max-w-5xl mx-auto space-y-4 pb-8">
                <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
                  <button
                    onClick={() => goBack('list')}
                    className="flex items-center gap-1.5 text-sm font-bold text-white bg-blue-600 hover:bg-blue-500 active:scale-95 px-4 py-2.5 rounded-xl shadow-md transition-all"
                  >
                    <ChevronLeft size={20} /> Quay lại danh sách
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
                      onClick={() => openAuditModal('contract', activeContract.id, `Hợp đồng ${formatContractCode(activeContract.code)}`)}
                      className="flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl shadow-2xs"
                    >
                      <History size={14} className="text-slate-600" /> Lịch sử sửa đổi
                    </button>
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
                        {activeContract.isSale && <span className="px-2.5 py-0.5 rounded-lg text-xs font-bold bg-orange-50 text-orange-700 border border-orange-200">Bán ra</span>}
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
                          <Calendar size={12} className="text-slate-500" />
                          <span>Ngày HĐ: <strong>{formatDate(activeContract.signedAt)}</strong></span>
                        </span>
                      </div>
                      <h2 className="text-lg font-bold text-slate-900 mt-2">{activeContract.name}</h2>
                      <p className="text-xs text-slate-500 mt-1">{activeContract.isSale ? 'Người mua' : 'Đối tác cung cấp'}: <strong className="text-slate-800">{activeContract.partner}</strong></p>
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
                              <tr key={ap.id || idx} className="hover:bg-slate-50">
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
                            <tr key={imp.id || idx} className="hover:bg-slate-50">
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
                    onClick={() => goBack('orders')}
                    className="flex items-center gap-1.5 text-sm font-bold text-white bg-blue-600 hover:bg-blue-500 active:scale-95 px-4 py-2.5 rounded-xl shadow-md transition-all"
                  >
                    <ChevronLeft size={20} /> Quay lại danh sách đơn hàng
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => openAuditModal('order', activeOrder.id, `Đơn hàng ${activeOrder.orderNumber || ''}`)}
                      className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 px-3 py-1.5 rounded-xl"
                    >
                      <History size={14} /> Lịch sử sửa đổi
                    </button>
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

                {/* HỒ SƠ SCAN CỦA ĐƠN HÀNG (GOOGLE DRIVE) */}
                {(() => {
                  const missing = getMissingOrderDocs(activeOrder);
                  const step = getOrderOverallStep(activeOrder);
                  const editable = canEditOrder(activeOrder);
                  const docs = activeOrder.docs || {};
                  const doneCount = ORDER_DOC_SLOTS.filter(sl => (docs[sl.key] || []).length > 0).length;
                  return (
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-2xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <FolderCheck size={16} className="text-emerald-600" />
                          <h3 className="text-sm font-bold text-slate-800">Hồ sơ scan ({doneCount}/{ORDER_DOC_SLOTS.length})</h3>
                        </div>
                        <div className="flex items-center gap-2">
                          {!appConfig.driveScriptUrl && (
                            <span className="text-[11px] text-amber-700 font-semibold">Chưa kết nối Google Drive</span>
                          )}
                          <button
                            onClick={() => setDocsOpenId(docsOpenId === activeOrder.id ? null : activeOrder.id)}
                            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
                          >
                            {docsOpenId === activeOrder.id ? 'Thu gọn ▴' : 'Xem / tải hồ sơ ▾'}
                          </button>
                        </div>
                      </div>
                      {missing.length > 0 ? (
                        <div className="text-[11px] px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
                          Còn thiếu: <strong>{missing.map(m => m.label).join(', ')}</strong>
                        </div>
                      ) : (
                        <div className="text-[11px] px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                          Đã đủ hồ sơ đến bước hiện tại.
                        </div>
                      )}
                      {docsOpenId === activeOrder.id && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {ORDER_DOC_SLOTS.map(sl => {
                          const files = docs[sl.key] || [];
                          const upKey = `${activeOrder.id}|${sl.key}`;
                          const uploading = !!docUploading[upKey];
                          const expected = sl.step <= step;
                          return (
                            <div key={sl.key} className={`p-2.5 rounded-xl border text-xs ${files.length ? 'border-emerald-200 bg-emerald-50/40' : expected ? 'border-amber-200 bg-amber-50/40' : 'border-slate-200 bg-slate-50/60'}`}>
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                                  {files.length ? <CheckCircle2 size={14} className="text-emerald-600" /> : <span className={`w-3.5 h-3.5 rounded-full border-2 ${expected ? 'border-amber-500' : 'border-slate-300'}`} />}
                                  {sl.label}
                                </span>
                                {editable && (
                                  <label className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${uploading ? 'bg-slate-200 text-slate-500' : 'bg-blue-600 hover:bg-blue-500 text-white'}`}>
                                    <Upload size={12} /> {uploading ? 'Đang tải...' : 'Tải lên'}
                                    <input
                                      type="file"
                                      multiple
                                      accept=".pdf,image/*"
                                      disabled={uploading}
                                      className="hidden"
                                      onChange={e => { const fl = e.target.files; handleUploadOrderDocs(activeOrder, sl, fl); e.target.value = ''; }}
                                    />
                                  </label>
                                )}
                              </div>
                              {files.length > 0 && (
                                <ul className="mt-1.5 space-y-1">
                                  {files.map(f => (
                                    <li key={f.id || f.url} className="flex items-center gap-1.5 text-[11px]">
                                      <a href={f.url} target="_blank" rel="noreferrer" className="text-blue-700 hover:underline truncate flex-1" title={`${f.uploadedBy || ''} • ${f.uploadedAt ? new Date(f.uploadedAt).toLocaleString('vi-VN') : ''}`}>
                                        {f.name}
                                      </a>
                                      {editable && (
                                        <button onClick={() => handleRemoveOrderDoc(activeOrder, sl, f)} className="text-slate-400 hover:text-red-600" title="Gỡ khỏi hồ sơ">
                                          <X size={12} />
                                        </button>
                                      )}
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      )}
                    </div>
                  );
                })()}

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
                                      const matchedSysContract = findOrderContract(contracts, activeOrder, round, rc);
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
                  <p className="text-xs text-slate-500">Mật khẩu được mã hoá trên máy chủ — không ai xem được, kể cả Quản trị viên. Quản trị viên có thể tạo tài khoản và đặt lại mật khẩu cho nhân viên.</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setModalShowPassword(false);
                      setUserModal({ open: true, data: { username: '', password: '', fullName: '', role: 'STAFF', perms: { ...DEFAULT_PERMS } } });
                    }}
                    className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-3 py-1.5 rounded-xl"
                  >
                    <Plus size={14} /> Thêm tài khoản
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="text-[11px] text-slate-600 font-bold uppercase bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Tên đăng nhập</th>
                      <th className="px-4 py-2.5">Họ và tên</th>
                      <th className="px-4 py-2.5">Vai trò &amp; quyền</th>
                      <th className="px-4 py-2.5">Số HĐ được giao</th>
                      <th className="px-4 py-2.5 text-center">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map(u => {
                      const assignedCount = contracts.filter(c => c.assignedTo === u.id).length;
                      return (
                        <tr key={u.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-mono font-semibold text-blue-600">{u.username}</td>
                          <td className="px-4 py-3 font-semibold text-slate-800">{u.fullName}</td>
                          <td className="px-4 py-3">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                              u.role === 'ADMIN' ? 'bg-purple-50 text-purple-700 border-purple-200' : 'bg-slate-100 text-slate-700 border-slate-200'
                            }`}>
                              {u.role === 'ADMIN' ? 'Quản trị viên (Admin)' : 'Người dùng'}
                            </span>
                            {u.role !== 'ADMIN' && <div className="text-[10px] text-slate-500 mt-1 max-w-[260px]">{permsSummary(u)}</div>}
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
                                  setUserModal({ open: true, data: { ...u, password: '', perms: { ...DEFAULT_PERMS, ...(u.role === 'ADMIN' ? {} : (u.perms || {})) } } });
                                }}
                                className="p-1.5 text-slate-500 hover:text-blue-600 bg-slate-50 rounded-lg border border-slate-200"
                                title="Sửa thông tin"
                              >
                                <Edit size={13} />
                              </button>
                              {u.id !== currentUser?.id && (
                                <button
                                  onClick={() => handleDeleteUser(u)}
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

          {/* VIEW: THÙNG RÁC */}
          {/* ===== ĐỐI SOÁT VỚI PHẦN MỀM CÔNG TY ===== */}
          {view === 'reconcile' && (() => {
            const isAdmin = currentUser?.role === 'ADMIN';
            const canSeeOthers = isAdmin || myPerms.contract === 'view';
            const data = reconcile.data;
            const badPeriod = !reconcile.from || !reconcile.to || reconcile.from > reconcile.to;
            const count = (s) => reconcileRows.filter(r => r.status === s).length;
            const nOk = count('ok');
            const needLook = reconcileRows.length - nOk;
            const shown = reconcileRows.filter(r => r.status !== 'ok' || reconcile.showOk);
            const vnd = (n) => (Number(n) || 0).toLocaleString('vi-VN') + ' đ';
            const BADGE = {
              ok: ['Khớp', 'bg-emerald-100 text-emerald-800'],
              missing: ['Chưa có trên web', 'bg-red-100 text-red-700'],
              webOnly: ['Chỉ có trên web', 'bg-violet-100 text-violet-800'],
              other: ['Đang do người khác phụ trách', 'bg-slate-200 text-slate-700']
            };
            const ownerName = (c) => users.find(u => u.id === (c.assignedTo || c.createdBy))?.fullName || c.manager || 'người khác';
            return (
              <div className="max-w-4xl mx-auto space-y-3">
                <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-3">
                  <div>
                    <h2 className="text-sm font-bold text-slate-800">Đối soát với phần mềm công ty</h2>
                    <p className="text-xs text-slate-500">Chọn file Excel xuất từ Báo cáo tổng hợp mua sắm (số 13). Web so cột "Giá trị thực hiện trong kỳ" với tổng các đợt nhập trong kỳ, tính chưa VAT, khớp từng đồng. File chỉ đọc trên máy này, không lưu lên web.</p>
                  </div>
                  <div className="flex flex-wrap items-end gap-2 text-xs">
                    {isAdmin && (
                      <label className="block">
                        <span className="block font-semibold text-slate-700 mb-1">Hợp đồng của</span>
                        <select value={reconcileOwner} onChange={e => setReconcile(prev => ({ ...prev, ownerId: e.target.value }))} className="bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900">
                          {users.map(u => <option key={u.id} value={u.id}>{u.fullName || u.username}</option>)}
                        </select>
                      </label>
                    )}
                    <label className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold cursor-pointer ${reconcile.busy ? 'opacity-60 pointer-events-none' : ''}`}>
                      <Upload size={14} /> {reconcile.busy ? 'Đang đọc…' : data ? 'Chọn file khác' : 'Chọn file Excel'}
                      <input type="file" accept=".xlsx" className="hidden" onChange={handleReconcileFile} />
                    </label>
                  </div>
                  {reconcile.error && <p className="text-xs font-semibold text-red-600">{reconcile.error}</p>}
                  {data && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2.5 text-xs text-slate-700 space-y-2">
                      <div className="break-words"><strong>{reconcile.fileName}</strong>: {data.items.length} hợp đồng, tổng {vnd(data.sum)}</div>
                      {data.total !== null && data.total !== data.sum && (
                        <div className="font-semibold text-red-600">Cộng các dòng không bằng dòng Tổng cộng trong file ({vnd(data.total)}). File có thể bị thiếu dòng, nên xuất lại.</div>
                      )}
                      <div className="flex flex-wrap items-center gap-2">
                        <span>Kỳ báo cáo từ</span>
                        <input type="date" aria-label="Từ ngày" value={reconcile.from} onChange={e => setReconcile(prev => ({ ...prev, from: e.target.value }))} className="bg-white border border-slate-300 rounded-lg px-2 py-1" />
                        <span>đến</span>
                        <input type="date" aria-label="Đến ngày" value={reconcile.to} onChange={e => setReconcile(prev => ({ ...prev, to: e.target.value }))} className="bg-white border border-slate-300 rounded-lg px-2 py-1" />
                      </div>
                      {!data.period && <div className="font-semibold text-amber-700">Không đọc được kỳ báo cáo trong file. Kiểm tra lại hai ngày ở trên cho đúng kỳ.</div>}
                      {badPeriod && <div className="font-semibold text-red-600">Kỳ báo cáo chưa đúng: ngày bắt đầu phải trước ngày kết thúc.</div>}
                    </div>
                  )}
                </div>

                {data && !badPeriod && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-white border border-slate-200 rounded-2xl p-3 shadow-2xs">
                        <div className="text-xs text-slate-500">Cần xem</div>
                        <div className={`text-2xl font-bold ${needLook ? 'text-red-600' : 'text-slate-800'}`}>{needLook}</div>
                        <div className="text-[11px] text-slate-500">{[[count('diff'), 'lệch'], [count('missing'), 'chưa có trên web'], [count('webOnly'), 'chỉ có trên web'], [count('other'), 'của người khác']].filter(x => x[0]).map(x => x.join(' ')).join(' • ') || 'Không có'}</div>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-2xl p-3 shadow-2xs">
                        <div className="text-xs text-slate-500">Khớp từng đồng</div>
                        <div className="text-2xl font-bold text-emerald-700">{nOk}</div>
                        <div className="text-[11px] text-slate-500">trên {data.items.length} hợp đồng trong file</div>
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-2xl shadow-2xs overflow-hidden">
                      {shown.length === 0 && <div className="p-6 text-center text-sm text-emerald-700 font-semibold">Tất cả hợp đồng đều khớp.</div>}
                      {shown.map(r => {
                        const open = reconcile.openId === r.id;
                        const [label, cls] = r.status === 'diff'
                          ? [`Web ${r.diff < 0 ? 'thiếu' : 'thừa'} ${vnd(Math.abs(r.diff))}`, 'bg-amber-100 text-amber-900']
                          : BADGE[r.status];
                        const canOpen = r.contract && (r.status !== 'other' || canSeeOthers);
                        return (
                          <div key={r.id} className="border-t border-slate-100 first:border-t-0">
                            <button type="button" aria-expanded={open} onClick={() => setReconcile(prev => ({ ...prev, openId: open ? null : r.id }))} className="w-full text-left px-4 py-3 hover:bg-slate-50">
                              <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                                <span className="font-mono font-bold text-sm text-slate-900">HĐ {r.no}</span>
                                <span className={`px-2 py-0.5 rounded-lg text-[11px] font-bold ${cls}`}>{label}</span>
                              </span>
                              <span className="block text-xs text-slate-500 mt-0.5">{r.partner}</span>
                              <span className="block text-xs text-slate-700 mt-0.5">
                                {r.file !== null && <>Phần mềm: {vnd(r.file)}</>}
                                {r.web !== undefined && <>{r.file !== null ? ' • ' : ''}Web: {vnd(r.web)}</>}
                              </span>
                            </button>
                            {open && (
                              <div className="px-4 pb-4 text-xs text-slate-700 space-y-1.5">
                                {r.status === 'missing' && <p>Không tìm thấy số hợp đồng này trên web. Kiểm tra số hợp đồng gõ trên web, hoặc thêm hợp đồng và các đợt nhập.</p>}
                                {r.status === 'webOnly' && <p>Web có đợt nhập trong kỳ nhưng file của phần mềm không có hợp đồng này.</p>}
                                {r.status === 'other' && <p>Số hợp đồng này có trên web nhưng không do {isAdmin ? 'người đang chọn' : 'bạn'} tạo hay phụ trách{canSeeOthers && r.contract ? ` (đang là ${ownerName(r.contract)})` : ''}, nên web chưa so.</p>}
                                {r.sameNo && <p className="font-semibold text-amber-700">Web có HĐ cùng số nhưng ký ngày {formatDate(r.sameNo.signedAt)}, còn phần mềm ghi {formatDate(r.fileSigned)}. Nếu là cùng một hợp đồng thì sửa lại ngày ký trên web.</p>}
                                {r.inPeriod && (
                                  <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                                    {r.inPeriod.map((i, n) => (
                                      <div key={i.id || n} className="flex justify-between gap-3 px-3 py-1.5"><span>{formatDate(i.date)} • hoá đơn {i.invoiceNum || '---'}</span><span className="font-mono shrink-0">{vnd(i.value)}</span></div>
                                    ))}
                                    {r.outPeriod.map((i, n) => (
                                      <div key={`o${i.id || n}`} className="flex justify-between gap-3 px-3 py-1.5 text-slate-500"><span>{formatDate(i.date)} • hoá đơn {i.invoiceNum || '---'}</span><span className="shrink-0">ngoài kỳ, không tính</span></div>
                                    ))}
                                    {r.noDate.map((i, n) => (
                                      <div key={`n${i.id || n}`} className="flex justify-between gap-3 px-3 py-1.5 text-amber-700"><span>Hoá đơn {i.invoiceNum || '---'}</span><span className="shrink-0">chưa ghi ngày, không tính</span></div>
                                    ))}
                                    <div className="flex justify-between gap-3 px-3 py-1.5 font-bold"><span>Tổng trong kỳ trên web (chưa VAT)</span><span className="font-mono shrink-0">{vnd(r.web)}</span></div>
                                  </div>
                                )}
                                {canOpen && (
                                  <button type="button" onClick={() => { setActiveContractId(r.contract.id); setView('detail'); }} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-50 font-semibold text-blue-700">
                                    <ExternalLink size={13} /> Mở hợp đồng
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                      {nOk > 0 && (
                        <button type="button" onClick={() => setReconcile(prev => ({ ...prev, showOk: !prev.showOk }))} className="w-full px-4 py-2.5 border-t border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700">
                          {reconcile.showOk ? 'Ẩn các hợp đồng khớp' : `Hiện cả ${nOk} hợp đồng khớp`}
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })()}

          {view === 'trash' && (() => {
            const kinds = [
              { key: 'ALL', label: 'Tất cả' }, { key: 'order', label: 'Đơn hàng' }, { key: 'contract', label: 'Hợp đồng' },
              { key: 'supplier', label: 'NCC' }, { key: 'task', label: 'Công việc' }
            ];
            const items = trashState.items.filter(it => trashFilter === 'ALL' || it.kind === trashFilter);
            return (
              <div className="max-w-4xl mx-auto space-y-3">
                <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-slate-800">Thùng rác</h2>
                      <p className="text-xs text-slate-500">Mục bị xoá được giữ 30 ngày, sau đó tự xoá hẳn. Bấm "Khôi phục" để lấy lại.</p>
                    </div>
                    <button onClick={loadTrash} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700">
                      <RefreshCw size={13} /> Tải lại
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {kinds.map(k => (
                      <button
                        key={k.key}
                        onClick={() => setTrashFilter(k.key)}
                        className={`px-3 py-1 rounded-full text-xs font-semibold border ${trashFilter === k.key ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-300'}`}
                      >
                        {k.label} ({k.key === 'ALL' ? trashState.items.length : trashState.items.filter(it => it.kind === k.key).length})
                      </button>
                    ))}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl shadow-2xs divide-y divide-slate-100">
                  {trashState.loading ? (
                    <div className="p-8 text-center text-xs text-slate-500">Đang tải...</div>
                  ) : items.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500 italic">Thùng rác trống.</div>
                  ) : items.map(it => {
                    const daysLeft = Math.max(0, Math.ceil((new Date(it.purgeAt).getTime() - Date.now()) / 86400000));
                    return (
                      <div key={`${it.kind}|${it.id}`} className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-800 truncate">{recordLabel(it.kind, it.data)}</div>
                          <div className="text-[11px] text-slate-500">
                            Xoá bởi <strong>{it.deletedBy || '---'}</strong> lúc {new Date(it.deletedAt).toLocaleString('vi-VN')} • tự xoá hẳn sau <strong className={daysLeft <= 3 ? 'text-red-600' : ''}>{daysLeft} ngày</strong>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button onClick={() => openAuditModal(it.kind, it.id, recordLabel(it.kind, it.data))} className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 font-semibold text-slate-700">
                            Lịch sử
                          </button>
                          <button onClick={() => handleRestoreFromTrash(it)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold">
                            <RotateCcw size={13} /> Khôi phục
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* VIEW: BÁO CÁO GIAO BAN TUẦN */}
          {view === 'weekly' && (() => {
            const isAdmin = myPerms.weeklyView || myPerms.directive;
            const canDirect = myPerms.directive;
            const weekStart = weekKey ? new Date(weekKey + 'T13:00:00') : null;
            const weekEnd = weekStart ? new Date(weekStart.getTime() + 7 * 86400000) : null;
            const fmtD = (d) => d ? `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}` : '';
            const myOrders = orders
              .filter(o => o.createdBy === currentUser?.id)
              .filter(o => !orderSearchQuery.trim() || `${o.orderNumber} ${o.cvNumber} ${o.decisionNumber}`.toLowerCase().includes(orderSearchQuery.trim().toLowerCase()))
              .sort((a, b) => String(b.orderDate || '').localeCompare(String(a.orderDate || '')));
            const draftItems = weeklyDraft?.items || [];
            const draftDirty = stableStringify(draftItems.map(({ orderId, ketQua, keHoach, vuongMac }) => ({ orderId, ketQua, keHoach, vuongMac }))) !==
              stableStringify((myReport?.items || []).map(({ orderId, ketQua, keHoach, vuongMac }) => ({ orderId, ketQua, keHoach, vuongMac })));
            const myDirectives = weekDirectives[currentUser?.id]?.directives || {};

            const renderProgress = (order) => {
              const step = getOrderOverallStep(order);
              return (
                <div>
                  <div className="flex gap-0.5 mt-1.5">
                    {ORDER_PROGRESS_LABELS.map((lb, i) => (
                      <div key={lb} title={lb} className={`flex-1 h-1.5 rounded ${i + 1 <= step ? 'bg-emerald-500' : i + 1 === step + 1 ? 'bg-blue-500' : 'bg-slate-200'}`} />
                    ))}
                  </div>
                  <div className="text-[11px] mt-1 text-slate-600">
                    Đang ở: <strong className="text-slate-800">{step >= 9 ? 'Đã quyết toán' : ORDER_PROGRESS_LABELS[Math.min(step, 8)]}</strong> ({Math.min(step + 1, 9)}/9)
                  </div>
                </div>
              );
            };

            const renderContracts = (order) => {
              const info = getOrderContractsInfo(order);
              if (info.length === 0) return null;
              return (
                <div className="mt-2 space-y-1">
                  {info.map(c => (
                    <div key={c.id} className="text-[11px] px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-x-2">
                      <span className="font-mono font-semibold">{c.code}</span>
                      {c.partner && <span className="text-slate-600">• {c.partner}</span>}
                      <span className="text-slate-600">• đã giao {c.pct}%</span>
                      <span className={c.settled ? 'text-purple-700 font-semibold' : 'text-slate-600'}>• {c.settled ? 'đã quyết toán' : c.statusLabel}</span>
                      {c.fileUrl && <a href={c.fileUrl} target="_blank" rel="noreferrer" className="text-blue-700 font-semibold underline ml-auto">File HĐ</a>}
                    </div>
                  ))}
                </div>
              );
            };

            const docsCount = (order) => {
              const total = Object.values(order.docs || {}).reduce((n, arr) => n + (arr || []).length, 0);
              return total;
            };

            // ===== PHẦN TRƯỞNG PHÒNG: TỔNG HỢP CẢ PHÒNG =====
            const summary = (() => {
              if (!isAdmin) return null;
              const staff = users.filter(u => u.role !== 'ADMIN' && userPerms(u).weeklyWrite);
              const reports = weekReports.filter(r => (r.items || []).length > 0);
              const submittedStaff = staff.filter(u => reports.some(r => r.userId === u.id));
              const allItems = reports.flatMap(r => (r.items || []).map(it => ({ r, it, order: orders.find(o => o.id === it.orderId) })));
              const issueCount = allItems.filter(x => (x.it.vuongMac || '').trim()).length;
              const attentionCount = allItems.filter(x => x.order && orderNeedsAttention(x.order)).length;
              const people = [...reports].sort((a, b) => (a.userName || '').localeCompare(b.userName || ''));
              return (
                <div className="space-y-3">
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-base font-bold text-slate-800">Giao ban tuần {fmtD(weekStart)} – {fmtD(weekEnd)}</h2>
                        <p className="text-[11px] text-slate-500">Báo cáo tự xoá lúc 13h00 thứ Năm {weekEnd ? formatDate(`${weekEnd.getFullYear()}-${pad2(weekEnd.getMonth() + 1)}-${pad2(weekEnd.getDate())}`) : ''}.</p>
                      </div>
                      <button onClick={() => window.print()} className="print:hidden p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700" title="In báo cáo">
                        <Printer size={16} />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div className="rounded-xl bg-slate-100 p-2.5"><div className="text-[11px] text-slate-500">Đã nộp</div><div className="text-lg font-bold text-slate-800">{submittedStaff.length}/{staff.length} người</div></div>
                      <div className="rounded-xl bg-slate-100 p-2.5"><div className="text-[11px] text-slate-500">Đơn báo cáo</div><div className="text-lg font-bold text-slate-800">{allItems.length} đơn</div></div>
                      <div className="rounded-xl bg-red-50 p-2.5"><div className="text-[11px] text-red-700">Có vướng mắc</div><div className="text-lg font-bold text-red-700">{issueCount} đơn</div></div>
                      <div className="rounded-xl bg-amber-50 p-2.5"><div className="text-[11px] text-amber-800">Cần chú ý</div><div className="text-lg font-bold text-amber-800">{attentionCount} đơn</div></div>
                    </div>
                    {staff.length > submittedStaff.length && (
                      <div className="text-[11px] text-slate-600">
                        Chưa nộp: {staff.filter(u => !submittedStaff.includes(u)).map(u => u.fullName).join(', ')}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-1.5 print:hidden">
                      {[{ k: 'ALL', l: 'Tất cả' }, { k: 'ISSUE', l: 'Có vướng mắc' }, { k: 'ATTENTION', l: 'Cần chú ý' }].map(f => (
                        <button key={f.k} onClick={() => setWeeklyFilter(f.k)} className={`px-3 py-1 rounded-full text-xs font-semibold border ${weeklyFilter === f.k ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-300'}`}>
                          {f.l}
                        </button>
                      ))}
                    </div>
                  </div>

                  {people.length === 0 && (
                    <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center text-xs text-slate-500 italic">Chưa có ai nộp báo cáo tuần này.</div>
                  )}

                  {people.map(rep => {
                    const dirs = weekDirectives[rep.userId]?.directives || {};
                    const list = (rep.items || [])
                      .map(it => ({ it, order: orders.find(o => o.id === it.orderId) }))
                      .map(x => ({ ...x, issue: !!(x.it.vuongMac || '').trim(), attention: !!(x.order && orderNeedsAttention(x.order)) }))
                      .filter(x => weeklyFilter === 'ALL' || (weeklyFilter === 'ISSUE' ? x.issue : x.attention))
                      .sort((a, b) => (b.issue - a.issue) || (b.attention - a.attention));
                    if (list.length === 0) return null;
                    return (
                      <div key={rep.id} className="space-y-2">
                        <div className="text-[11px] text-slate-600 px-1">
                          <strong className="text-slate-800">{rep.userName}</strong> • {(rep.items || []).length} đơn • gửi {new Date(rep.submittedAt).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', weekday: 'short', day: '2-digit', month: '2-digit' })}
                          {rep.updatedAt && rep.updatedAt !== rep.submittedAt && <> • <span className="text-blue-700">đã sửa lúc {new Date(rep.updatedAt).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', weekday: 'short', day: '2-digit', month: '2-digit' })}</span></>}
                        </div>
                        {list.map(({ it, order, issue, attention }) => {
                          const dkey = `${rep.id}|${it.orderId}`;
                          const dir = dirs[it.orderId];
                          return (
                            <div key={dkey} className="bg-white border border-slate-200 rounded-2xl p-3 shadow-2xs text-xs break-inside-avoid">
                              <div className="flex items-start justify-between gap-2">
                                <button
                                  onClick={() => { if (order) { setActiveOrderId(order.id); setView('order_detail'); } }}
                                  className="text-left font-bold text-slate-800 hover:text-blue-700"
                                >
                                  ĐH {order?.orderNumber || it.orderNumber || '(đã xoá)'}{order?.cvNumber ? ` • ${order.cvNumber}` : ''}
                                </button>
                                {issue ? (
                                  <span className="shrink-0 px-2 py-0.5 rounded-lg bg-red-50 text-red-700 text-[10px] font-bold border border-red-200">Vướng mắc</span>
                                ) : attention ? (
                                  <span className="shrink-0 px-2 py-0.5 rounded-lg bg-amber-50 text-amber-800 text-[10px] font-bold border border-amber-200">Cần chú ý</span>
                                ) : (
                                  <span className="shrink-0 px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200">Đúng tiến độ</span>
                                )}
                              </div>
                              {order && renderProgress(order)}
                              <div className="mt-2 space-y-0.5 text-[12px]">
                                <div><span className="text-slate-500">Tuần qua:</span> {it.ketQua || '---'}</div>
                                <div><span className="text-slate-500">Tuần này:</span> {it.keHoach || '---'}</div>
                              </div>
                              {issue && <div className="mt-1.5 px-2 py-1.5 rounded-lg bg-red-50 text-red-700 text-[12px]">{it.vuongMac}</div>}
                              {order && renderContracts(order)}
                              {dir && directiveEdit.key !== dkey && (
                                <div className="mt-2 px-2 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-[12px] text-blue-900">
                                  <strong>Chỉ đạo:</strong> {dir.text}
                                </div>
                              )}
                              {directiveEdit.key === dkey ? (
                                <div className="mt-2 space-y-1.5 print:hidden">
                                  <textarea
                                    rows={2}
                                    autoFocus
                                    value={directiveEdit.text}
                                    onChange={e => setDirectiveEdit({ key: dkey, text: e.target.value })}
                                    placeholder="Ý kiến chỉ đạo cho đơn hàng này..."
                                    className="w-full border border-slate-300 rounded-lg px-2 py-1.5 text-[12px]"
                                  />
                                  <div className="flex justify-end gap-1.5">
                                    <button onClick={() => setDirectiveEdit({ key: null, text: '' })} className="px-3 py-1.5 rounded-lg bg-slate-100 font-semibold">Huỷ</button>
                                    <button onClick={() => handleSaveDirective(rep, it, directiveEdit.text)} className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold">Gửi chỉ đạo</button>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex gap-1.5 mt-2 print:hidden">
                                  {order && (
                                    <button onClick={() => { setActiveOrderId(order.id); setView('order_detail'); }} className="flex-1 inline-flex items-center justify-center gap-1 h-8 rounded-lg border border-slate-300 font-semibold text-slate-700">
                                      <FileText size={13} /> Hồ sơ ĐH ({docsCount(order)})
                                    </button>
                                  )}
                                  {canDirect && <button onClick={() => setDirectiveEdit({ key: dkey, text: dir?.text || '' })} className="flex-1 inline-flex items-center justify-center gap-1 h-8 rounded-lg border border-slate-300 font-semibold text-slate-700">
                                    <Send size={13} /> {dir ? 'Sửa chỉ đạo' : 'Chỉ đạo'}
                                  </button>}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              );
            })();

            // ===== PHẦN NHÂN VIÊN: LẬP BÁO CÁO CỦA TÔI =====
            const editor = (
              <div className="space-y-3 print:hidden">
                <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-slate-800">Báo cáo của tôi — tuần {fmtD(weekStart)} – {fmtD(weekEnd)}</h2>
                      <p className="text-[11px] text-slate-500">
                        {myReport
                          ? <>Đã gửi lúc {new Date(myReport.submittedAt).toLocaleString('vi-VN')}{myReport.updatedAt !== myReport.submittedAt ? `, sửa lần cuối ${new Date(myReport.updatedAt).toLocaleString('vi-VN')}` : ''}. Sửa thoải mái đến 13h00 thứ Năm.</>
                          : 'Tích các đơn hàng muốn báo cáo, kiểm tra nội dung rồi bấm Gửi. Báo cáo tự xoá lúc 13h00 thứ Năm.'}
                      </p>
                    </div>
                    <button
                      onClick={handleSaveWeeklyReport}
                      disabled={!draftDirty && !!myReport}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold"
                    >
                      <Send size={14} /> {myReport ? (draftDirty ? 'Cập nhật báo cáo' : 'Đã gửi') : 'Gửi báo cáo'}
                    </button>
                  </div>
                  {draftDirty && myReport && <div className="text-[11px] text-amber-700 font-semibold">Có thay đổi chưa gửi — bấm "Cập nhật báo cáo".</div>}
                </div>

                {draftItems.map(it => {
                  const order = orders.find(o => o.id === it.orderId);
                  const dir = myDirectives[it.orderId];
                  return (
                    <div key={it.orderId} className="bg-white border border-emerald-200 rounded-2xl p-3 shadow-2xs text-xs space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-bold text-slate-800">ĐH {order?.orderNumber || it.orderNumber}{order?.cvNumber ? ` • ${order.cvNumber}` : ''}</div>
                        <button onClick={() => order && toggleWeeklyOrder(order)} className="text-[11px] text-red-600 font-semibold">Bỏ khỏi báo cáo</button>
                      </div>
                      {order && renderProgress(order)}
                      {order && renderContracts(order)}
                      {dir && <div className="px-2 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-[12px] text-blue-900"><strong>Chỉ đạo của {dir.by}:</strong> {dir.text}</div>}
                      <label className="block">
                        <span className="text-[11px] font-semibold text-slate-600">Kết quả tuần qua</span>
                        <textarea rows={2} value={it.ketQua} onChange={e => updateWeeklyItem(it.orderId, 'ketQua', e.target.value)} className="w-full border border-slate-300 rounded-lg px-2 py-1.5 text-[12px]" />
                      </label>
                      <label className="block">
                        <span className="text-[11px] font-semibold text-slate-600">Kế hoạch tuần này</span>
                        <textarea rows={2} value={it.keHoach} onChange={e => updateWeeklyItem(it.orderId, 'keHoach', e.target.value)} className="w-full border border-slate-300 rounded-lg px-2 py-1.5 text-[12px]" />
                      </label>
                      <label className="block">
                        <span className="text-[11px] font-semibold text-red-700">Vướng mắc, đề xuất (để trống nếu không có)</span>
                        <textarea rows={2} value={it.vuongMac} onChange={e => updateWeeklyItem(it.orderId, 'vuongMac', e.target.value)} className="w-full border border-red-200 rounded-lg px-2 py-1.5 text-[12px]" />
                      </label>
                    </div>
                  );
                })}

                <div className="bg-white border border-slate-200 rounded-2xl p-3 shadow-2xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-slate-800">Đơn hàng của tôi ({myOrders.length}) — tích để đưa vào báo cáo</div>
                    <input
                      type="text"
                      value={orderSearchQuery}
                      onChange={e => setOrderSearchQuery(e.target.value)}
                      placeholder="Tìm số ĐH, số CV..."
                      className="border border-slate-300 rounded-lg px-2 py-1 text-xs w-40"
                    />
                  </div>
                  <div className="divide-y divide-slate-100 max-h-[50vh] overflow-y-auto">
                    {myOrders.length === 0 && <div className="py-4 text-center text-xs text-slate-500 italic">Bạn chưa có đơn hàng nào.</div>}
                    {myOrders.map(o => {
                      const checked = draftItems.some(it => it.orderId === o.id);
                      const st = calculateOrderStage(o);
                      return (
                        <label key={o.id} className={`flex items-center gap-2.5 py-2 px-1 cursor-pointer text-xs ${checked ? 'bg-emerald-50/60' : ''}`}>
                          <input type="checkbox" checked={checked} onChange={() => toggleWeeklyOrder(o)} className="w-4 h-4 accent-emerald-600" />
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-slate-800">ĐH {o.orderNumber || '---'}{o.cvNumber ? ` • ${o.cvNumber}` : ''}</div>
                            <div className="text-[11px] text-slate-500 truncate">{st.label}</div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            );

            return (
              <div className="max-w-3xl mx-auto space-y-4 pb-10">
                {isAdmin && summary}
                {isAdmin && myPerms.weeklyWrite && <div className="pt-2 text-xs font-bold text-slate-500 uppercase tracking-wide print:hidden">Báo cáo của riêng tôi</div>}
                {myPerms.weeklyWrite && editor}
              </div>
            );
          })()}

          {/* VIEW 5: QUẢN LÝ GIAO VIỆC */}
          {view === 'tasks' && !activeTask && (
            <div className="max-w-7xl mx-auto space-y-3">
              <div className="bg-white border border-slate-200 rounded-2xl p-3 flex flex-col lg:flex-row gap-2.5 justify-between items-stretch lg:items-center shadow-2xs">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <div className="flex flex-wrap bg-slate-100 p-1 rounded-xl border border-slate-200">
                    <button
                      onClick={() => setTaskTab('ALL')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${taskTab === 'ALL' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'}`}
                    >
                      {currentUser?.role === 'ADMIN' ? 'Tất cả công việc' : 'Tất cả việc của tôi'}
                    </button>
                    <button
                      onClick={() => setTaskTab('MY_TASKS')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${taskTab === 'MY_TASKS' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'}`}
                    >
                      Được giao cho tôi
                    </button>
                    <button
                      onClick={() => setTaskTab('SELF')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${taskTab === 'SELF' ? 'bg-amber-500 text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'}`}
                    >
                      Tôi tự đặt ({selfTaskCount})
                    </button>
                  </div>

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
                              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                                {isSelfTask(task) && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[9px] font-bold shrink-0">Tự đặt</span>
                                )}
                                <span>{task.title}</span>
                              </div>
                              <div className="text-[11px] text-slate-500 truncate max-w-md mt-0.5">{task.description}</div>
                              {task.remindAt && overallKey !== 'COMPLETED' && (
                                <div className="text-[10px] text-amber-700 font-semibold mt-0.5">
                                  ⏰ Nhắc: {formatDateTime(task.remindAt)}
                                  {task.remindRepeat && task.remindRepeat !== 'NONE' ? ` • ${REMIND_REPEAT_LABELS[task.remindRepeat]}` : ''}
                                </div>
                              )}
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
                            Chưa có công việc nào phù hợp. Nhấn <strong>"Tự nhắc việc"</strong>{currentUser?.role === 'ADMIN' ? <> hoặc <strong>"+ Giao việc"</strong></> : null} ở góc trên bên phải để thêm việc mới.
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
            const selfTask = isSelfTask(activeTask);
            const manageable = canManageTask(activeTask);

            return (
              <div className="max-w-5xl mx-auto space-y-4 pb-8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    onClick={() => goBack('tasks')}
                    className="flex items-center gap-1.5 text-sm font-bold text-white bg-blue-600 hover:bg-blue-500 active:scale-95 px-4 py-2.5 rounded-xl shadow-md transition-all"
                  >
                    <ChevronLeft size={20} /> Quay lại danh sách công việc
                  </button>

                  {manageable && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => openEditTaskModal(activeTask)}
                        className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-3 py-1.5 rounded-xl"
                      >
                        <Edit size={14} /> Sửa / Đặt lại nhắc nhở
                      </button>
                      <button
                        onClick={() => handleDeleteTask(activeTask)}
                        className="flex items-center gap-1.5 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 px-3 py-1.5 rounded-xl"
                      >
                        <Trash2 size={14} /> Xóa công việc
                      </button>
                    </div>
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                    <div>
                      <span className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-semibold border ${overallMeta.color}`}>
                        <span>{overallMeta.icon}</span>
                        <span>Trạng thái tổng thể: {overallMeta.label}</span>
                      </span>
                      {selfTask && (
                        <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                          Việc cá nhân tự đặt
                        </span>
                      )}
                      <h2 className="text-lg font-bold text-slate-900 mt-2">{activeTask.title}</h2>
                    </div>
                    <div className="text-xs text-slate-500 text-right">
                      <div>{selfTask ? 'Người tạo' : 'Người giao'}: <strong className="text-slate-800">{activeTask.createdByName}</strong></div>
                      <div className="mt-1">Thời hạn: <strong className="text-amber-700">{formatDate(activeTask.startDate)} → {formatDate(activeTask.dueDate)}</strong></div>
                      <div className="mt-1">
                        Nhắc nhở:{' '}
                        {activeTask.remindAt ? (
                          <strong className="text-blue-700">
                            ⏰ {formatDateTime(activeTask.remindAt)}
                            {activeTask.remindRepeat && activeTask.remindRepeat !== 'NONE' ? ` (${REMIND_REPEAT_LABELS[activeTask.remindRepeat]})` : ''}
                          </strong>
                        ) : (
                          <span className="italic">Chỉ nhắc theo hạn (trước 1 ngày &amp; đúng ngày hạn)</span>
                        )}
                      </div>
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
                      const baseMeta = TASK_STATUS_META[effKey] || TASK_STATUS_META.IN_PROGRESS;
                      const stMeta = selfTask && effKey === 'APPROVED' ? { ...baseMeta, label: 'Đã hoàn thành' } : baseMeta;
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
                                {selfTask && (
                                  <button
                                    onClick={() => handleSaveSubtaskProgress(activeTask.id, { ...st, completedDate: getToday() }, true)}
                                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                                  >
                                    <Check size={13} /> Đánh dấu hoàn thành
                                  </button>
                                )}
                                <button
                                  onClick={() => setSubtaskUpdateModal({
                                    open: true,
                                    taskId: activeTask.id,
                                    subtask: { ...st, completedDate: st.completedDate || getToday() }
                                  })}
                                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
                                >
                                  <Send size={13} /> {selfTask ? 'Ghi chú kết quả' : 'Cập nhật / Gửi kết quả'}
                                </button>
                              </div>
                            )}

                            {!isTransferred && selfTask && isMySubtask && st.status === 'APPROVED' && (
                              <button
                                onClick={() => handleReopenSelfTask(activeTask.id, st)}
                                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-semibold"
                              >
                                <RotateCcw size={13} /> Mở lại
                              </button>
                            )}

                            {!isTransferred && isAdmin && !selfTask && (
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
        const liq = settlementPrintModal.liq || liquidationFields(c);
        const setLiq = (patch) => setSettlementPrintModal(prev => ({ ...prev, liq: { ...liq, ...patch } }));
        const liqContract = contracts.find(x => x.id === c.id) || c; // bản mới nhất, để biết đã lưu chưa
        const isLiq = settlementPrintModal.docType === 'LIQUIDATION_CERT';
        const veh = settlementPrintModal.veh || vehicleFields(c);
        const setVeh = (patch) => setSettlementPrintModal(prev => ({ ...prev, veh: { ...veh, ...patch } }));
        const isVeh = settlementPrintModal.docType === 'VEHICLE_ORDER';
        const formSaved = isLiq ? isLiquidationSaved(liqContract, liq) : isVeh ? isVehicleSaved(liqContract, veh) : false;
        const saveForm = () => (isLiq ? saveLiquidationCert(liqContract, liq) : isVeh ? saveVehicleOrder(liqContract, veh) : false);
        const dots = '....................';
        const vehInput = (label, key, extra = {}) => (
          <label className="block">
            <span className="block text-[11px] font-bold text-slate-600 mb-0.5">{label}</span>
            <input
              type="text"
              {...extra}
              value={veh[key]}
              onChange={(e) => setVeh({ [key]: e.target.value })}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-slate-800"
            />
          </label>
        );
        const vehArea = (label, key) => (
          <label className="block">
            <span className="block text-[11px] font-bold text-slate-600 mb-0.5">{label}</span>
            <textarea
              rows={3}
              value={veh[key]}
              onChange={(e) => setVeh({ [key]: e.target.value })}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-slate-800"
            />
          </label>
        );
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
                      onClick={() => setSettlementPrintModal({ ...settlementPrintModal, docType: 'LIQUIDATION_CERT' })}
                      className={`px-3 py-1 rounded-lg text-xs font-bold ${
                        settlementPrintModal.docType === 'LIQUIDATION_CERT' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600'
                      }`}
                    >
                      Xác nhận hàng thanh lý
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
                    <button
                      type="button"
                      onClick={() => setSettlementPrintModal({ ...settlementPrintModal, docType: 'VEHICLE_ORDER' })}
                      className={`px-3 py-1 rounded-lg text-xs font-bold ${
                        settlementPrintModal.docType === 'VEHICLE_ORDER' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600'
                      }`}
                    >
                      Lệnh cho xe ra/vào
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {(isLiq || isVeh) && canEditContract(liqContract) && (
                    <button
                      type="button"
                      disabled={formSaved}
                      onClick={() => { if (saveForm()) showToast(isLiq ? 'Đã lưu giấy xác nhận.' : 'Đã lưu lệnh cho xe.'); }}
                      className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-100 disabled:text-slate-600 text-white text-xs font-bold"
                    >
                      {formSaved ? 'Đã lưu' : 'Lưu'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => { saveForm(); window.print(); }}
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

              {settlementPrintModal.docType === 'LIQUIDATION_CERT' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-1 text-xs">
                  <label className="block">
                    <span className="block text-[11px] font-bold text-slate-600 mb-0.5">Ngày làm việc với bên B</span>
                    <input
                      type="date"
                      value={liq.adjustDate}
                      onChange={(e) => setLiq({ adjustDate: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-slate-800"
                    />
                  </label>
                  {execVat10 > 0 && (
                  <label className="block">
                    <span className="block text-[11px] font-bold text-slate-600 mb-0.5">Mục hàng chịu thuế 10%</span>
                    <input
                      type="text"
                      placeholder="VD: 8; 24"
                      value={liq.vat10Items}
                      onChange={(e) => setLiq({ vat10Items: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-slate-800"
                    />
                  </label>
                  )}
                  <label className="block">
                    <span className="block text-[11px] font-bold text-slate-600 mb-0.5">Tiến độ giao</span>
                    <input
                      type="text"
                      value={liq.progressComment}
                      onChange={(e) => setLiq({ progressComment: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-slate-800"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[11px] font-bold text-slate-600 mb-0.5">Ký Phòng Vật Tư</span>
                    <input
                      type="text"
                      value={liq.signerManager}
                      onChange={(e) => setLiq({ signerManager: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-slate-800"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[11px] font-bold text-slate-600 mb-0.5">Người Lập</span>
                    <input
                      type="text"
                      value={liq.signerCreator}
                      onChange={(e) => setLiq({ signerCreator: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-slate-800"
                    />
                  </label>
                  {importsList.length === 0 && <p className="sm:col-span-2 lg:col-span-5 text-red-600 font-semibold">Hợp đồng chưa có đợt nhập nào nên giá trị thực hiện đang bằng 0.</p>}
                </div>
              )}

              {isVeh && (
                <div className="pt-1 text-xs space-y-2.5 max-h-[42vh] overflow-y-auto">
                  {veh.deliveryDate && veh.deliveryDate < getToday() && (
                    <p className="text-red-600 font-semibold">Lệnh đang ghi ngày giao {formatDate(veh.deliveryDate)}, đã qua. Chuyến mới thì sửa lại ngày.</p>
                  )}
                  <div className="grid grid-cols-2 lg:grid-cols-6 gap-2.5">
                    {vehInput('Số lệnh', 'orderNo', { placeholder: 'Để trống để ghi tay' })}
                    {vehInput('Ngày ký lệnh', 'orderDate', { type: 'date' })}
                    {vehInput('Ngày giao hàng', 'deliveryDate', { type: 'date' })}
                    {vehInput('Từ giờ', 'timeFrom')}
                    {vehInput('Đến giờ', 'timeTo')}
                    {vehInput('Số xe', 'plate', { placeholder: 'VD: 14C-20614' })}
                    {vehInput('Người giao hàng', 'driver')}
                    {vehInput('Số CCCD', 'idNumber', { inputMode: 'numeric' })}
                    {vehInput('Ngày cấp CCCD', 'idDate', { type: 'date' })}
                    {vehInput('Hàng hóa', 'goods')}
                    {vehInput('Số QĐ huấn luyện an toàn', 'safetyNo', { placeholder: 'VD: 12022' })}
                    {vehInput('Ngày QĐ an toàn', 'safetyDate', { type: 'date' })}
                  </div>
                  <details>
                    <summary className="cursor-pointer font-semibold text-blue-700">Sửa nơi cấp CCCD, địa điểm, nơi nhận, người ký</summary>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2">
                      {vehInput('Nơi cấp CCCD', 'idPlace')}
                      {vehInput('Địa điểm', 'place')}
                      {vehInput('Tên người ký', 'signer', { placeholder: 'Để trống nếu không in tên' })}
                      {vehArea('Nơi nhận', 'receivers')}
                      {vehArea('Chức danh người ký', 'signTitle')}
                    </div>
                  </details>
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
                    : isVeh
                    ? 'w-full max-w-[210mm] min-h-[297mm] bg-white shadow-2xl py-[20mm] pl-[22mm] pr-[14mm] text-black text-[13pt]'
                    : isLiq
                    ? 'w-full max-w-[210mm] min-h-[297mm] bg-white shadow-2xl p-[20mm] pl-[30mm] text-black text-[13pt]'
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
                ) : settlementPrintModal.docType === 'LIQUIDATION_CERT' ? (
                  <div style={{ lineHeight: 1.5 }}>
                    <div className="text-center font-bold text-[14pt]">XÁC NHẬN</div>
                    <div className="text-center">Thực hiện hợp đồng số {displayCode} ngày {longDateText(c.signedAt)}</div>
                    <div className="text-center">{c.partner}</div>

                    <div className="mt-5 text-justify">
                      <p className="italic" style={{ textIndent: '1.27cm' }}>Căn cứ Hợp đồng số {displayCode} ngày {longDateText(c.signedAt)} hai bên đã ký.</p>
                      <p className="italic" style={{ textIndent: '1.27cm' }}>Căn cứ các Thông báo giao hàng và biên bản kiểm nhập từng đợt giao hàng.</p>
                      <p style={{ textIndent: '1.27cm' }}>Phòng Vật tư xác nhận:</p>
                      <p style={{ textIndent: '1.27cm' }}>1. Về thực hiện tiến độ giao hàng:</p>
                      <p style={{ textIndent: '1.27cm' }}>- Thời gian giao hàng theo hợp đồng{effMeta.effectiveExpiresAt !== c.expiresAt ? ' (và phụ lục)' : ''} đến hết ngày {formatDate(effMeta.effectiveExpiresAt)}.</p>
                      <p style={{ textIndent: '1.27cm' }}>- Thời gian giao hàng đợt cuối: ngày {longDateText(lastImportDate)}.</p>
                      <p style={{ textIndent: '1.27cm' }}>
                        - Ngày {slashDateText(liq.adjustDate)} Công ty làm việc với bên B v/v điều chỉnh giảm số lượng và giá trị hợp đồng, hai bên đã thống nhất với giá trị hợp đồng sau điều chỉnh: {formatNumberPlain(execGrandTotal)} đồng (đã bao gồm VAT)
                      </p>
                      <p style={{ textIndent: '1.27cm' }}>- Tiến độ giao: <em>{liq.progressComment}</em></p>
                      <p style={{ textIndent: '1.27cm' }}>2. Về giá trị thực hiện:</p>
                      <div className="flex justify-between items-baseline gap-3" style={{ paddingLeft: '1.27cm' }}>
                        <span>- Giá trị sau điều chỉnh hợp đồng (Đã bao gồm VAT):</span>
                        <span className="tabular-nums whitespace-nowrap">{formatNumberPlain(execGrandTotal)} (đồng)</span>
                      </div>
                      <div className="flex justify-between items-baseline gap-3" style={{ paddingLeft: '1.27cm' }}>
                        <span>- Giá trị Thực hiện hợp đồng (Đã bao gồm VAT):</span>
                        <span className="tabular-nums whitespace-nowrap">{formatNumberPlain(execGrandTotal)} (đồng)</span>
                      </div>
                      <p style={{ paddingLeft: '1.27cm' }}>Trong đó:</p>
                      <div className="flex justify-between items-baseline gap-3" style={{ paddingLeft: '1.7cm' }}>
                        <span>+ Giá trị hàng hóa:</span>
                        <span className="tabular-nums whitespace-nowrap">{formatNumberPlain(execBase)} (đồng)</span>
                      </div>
                      {execVat8 > 0 && (
                      <div className="flex justify-between items-baseline gap-3" style={{ paddingLeft: '1.7cm' }}>
                        <span>+ Giá trị thuế VAT 8%:</span>
                        <span className="tabular-nums whitespace-nowrap">{formatNumberPlain(execVat8)} (đồng)</span>
                      </div>
                      )}
                      {execVat10 > 0 && (
                      <div className="flex justify-between items-baseline gap-3" style={{ paddingLeft: '1.7cm' }}>
                        <span>+ Giá trị thuế VAT 10%{liq.vat10Items.trim() ? ` (Mục ${liq.vat10Items.trim()})` : ''}:</span>
                        <span className="tabular-nums whitespace-nowrap">{formatNumberPlain(execVat10)} (đồng)</span>
                      </div>
                      )}
                      {execVatTotal - execVat8 - execVat10 > 0 && (
                      <div className="flex justify-between items-baseline gap-3" style={{ paddingLeft: '1.7cm' }}>
                        <span>+ Giá trị thuế VAT{execVat8 + execVat10 > 0 ? ' khác' : ''}:</span>
                        <span className="tabular-nums whitespace-nowrap">{formatNumberPlain(execVatTotal - execVat8 - execVat10)} (đồng)</span>
                      </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 text-center mt-8 break-inside-avoid">
                      <div>
                        <div className="font-bold">Phòng Vật Tư</div>
                        <div className="h-24"></div>
                        <div className="italic">{liq.signerManager}</div>
                      </div>
                      <div>
                        <div className="font-bold">Người Lập</div>
                        <div className="h-24"></div>
                        <div className="italic">{liq.signerCreator}</div>
                      </div>
                    </div>
                  </div>
                ) : settlementPrintModal.docType === 'VEHICLE_ORDER' ? (
                  <div style={{ lineHeight: 1.45 }}>
                    <div className="flex justify-between items-start text-center text-[11pt] leading-snug gap-2">
                      <div className="whitespace-nowrap">
                        <div>TẬP ĐOÀN CÔNG NGHIỆP</div>
                        <div>THAN - KHOÁNG SẢN VIỆT NAM</div>
                        <div className="font-bold">CÔNG TY CỔ PHẦN THAN CAO SƠN - TKV</div>
                        <div className="w-28 mx-auto border-b border-black mt-0.5" />
                        <div className="mt-2 text-[12pt]">Số: {veh.orderNo.trim() || '............'}/L-TCS-VT</div>
                      </div>
                      <div className="whitespace-nowrap">
                        <div className="font-bold">CỘNG HOÀ XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
                        <div className="font-bold text-[12pt]">Độc lập - Tự do - Hạnh phúc</div>
                        <div className="w-36 mx-auto border-b border-black mt-0.5" />
                        <div className="italic mt-4 text-[12.5pt]">Cửa Ông, ngày {longDateText(veh.orderDate)}</div>
                      </div>
                    </div>

                    <div className="text-center font-bold mt-8 mb-5">LỆNH CHO XE RA/VÀO CÔNG TY</div>

                    <div className="text-justify pl-[8mm] pr-[6mm]">
                      <p style={{ textIndent: '1.27cm' }}>- Căn cứ hợp đồng số: {displayCode.replace(/\/HĐ-TCS-KH$/i, '')} ngày {slashDateText(c.signedAt)} đã ký giữa Công ty cổ phần than Cao Sơn với {c.partner}.</p>
                      <p style={{ textIndent: '1.27cm' }}>- Căn cứ giấy giới thiệu của {c.partner}.</p>
                      <p style={{ textIndent: '1.27cm' }}>- Căn cứ Quyết định số: {veh.safetyNo.trim() ? (veh.safetyNo.includes('/') ? veh.safetyNo.trim() : `${veh.safetyNo.trim()}/QĐ-TCS-KTAT`) : '............/QĐ-TCS-KTAT'} ngày {slashDateText(veh.safetyDate)} V/v công nhận kết quả huấn luyện an toàn của Công ty cổ phần than Cao Sơn - TKV.</p>
                      <p style={{ textIndent: '1.27cm' }}>Giám đốc Công ty cho phép cán bộ, thiết bị của {c.partner} được ra vào giao hàng hóa cụ thể:</p>
                      <p style={{ textIndent: '1.27cm' }}>1. Tên người giao hàng: {veh.driver.trim() || dots}; Căn cước công dân: {veh.idNumber.trim() || dots} ngày {slashDateText(veh.idDate)} {veh.idPlace.trim()}.</p>
                      <p style={{ textIndent: '1.27cm' }}>2. Thiết bị vận chuyển: Số xe {veh.plate.trim() || dots};</p>
                      <p style={{ textIndent: '1.27cm' }}>3. Hàng hóa: Giao {veh.goods.trim() || dots} (có hóa đơn kèm theo).</p>
                      <p style={{ textIndent: '1.27cm' }}>4. Địa điểm: {veh.place.trim() || dots}</p>
                      <p style={{ textIndent: '1.27cm' }}>5. Thời gian: Từ {veh.timeFrom.trim() || '......'} đến {veh.timeTo.trim() || '......'} ngày {longDateText(veh.deliveryDate)}.</p>
                      <p style={{ textIndent: '1.27cm' }}>Yêu cầu Nhà cung cấp cho xe ra vào khai trường thực hiện nghiêm theo các quy định của Công ty.</p>
                      <p style={{ textIndent: '1.27cm' }}>Tổ chức thực hiện: Các phòng ĐKSX, KB, AT, VT căn cứ thực hiện theo quy định ./.</p>
                    </div>

                    <div className="grid grid-cols-2 mt-6 pl-[8mm] pr-[6mm] break-inside-avoid">
                      <div className="text-[11pt] leading-snug">
                        <div className="font-bold italic">Nơi nhận</div>
                        <div className="whitespace-pre-line">{veh.receivers}</div>
                      </div>
                      <div className="text-center">
                        <div className="font-bold whitespace-pre-line">{veh.signTitle}</div>
                        <div className="h-24"></div>
                        <div className="font-bold">{veh.signer}</div>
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
                      <div><strong>{c.isSale ? 'Người mua' : 'Nhà cung cấp'}:</strong> {c.partner}</div>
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
                {taskModal.data.id
                  ? 'Sửa công việc / Đặt lại nhắc nhở'
                  : (taskModal.data.assigneeIds.length === 1 && taskModal.data.assigneeIds[0] === currentUser?.id)
                    ? 'Tự giao việc / Đặt nhắc nhở cho bản thân'
                    : 'Giao việc mới'}
              </h3>
              <button onClick={() => setTaskModal({ open: false, data: null })} className="text-slate-400 hover:text-slate-700"><X size={18} /></button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveTask(taskModal.data);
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
                <label className="block text-slate-700 font-semibold mb-1">Nội dung chi tiết</label>
                <textarea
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

              {/* NHẮC NHỞ */}
              {(() => {
                const d = taskModal.data;
                const setD = (patch) => setTaskModal({ ...taskModal, data: { ...d, ...patch } });
                const at = (dateStr, hh, mm = 0) => {
                  if (!dateStr) return '';
                  const [y, mo, da] = dateStr.split('-').map(Number);
                  return toLocalDateTimeInput(new Date(y, mo - 1, da, hh, mm));
                };
                const tomorrow = (() => { const x = new Date(); x.setDate(x.getDate() + 1); return toLocalDateTimeInput(new Date(x.getFullYear(), x.getMonth(), x.getDate(), 8, 0)); })();
                const dayBeforeDue = (() => {
                  if (!d.dueDate) return '';
                  const [y, mo, da] = d.dueDate.split('-').map(Number);
                  return toLocalDateTimeInput(new Date(y, mo - 1, da - 1, 8, 0));
                })();
                const presets = [
                  { label: 'Sau 1 giờ', value: toLocalDateTimeInput(new Date(Date.now() + 3600 * 1000)) },
                  { label: '8h sáng mai', value: tomorrow },
                  { label: '8h trước hạn 1 ngày', value: dayBeforeDue },
                  { label: '8h ngày hạn', value: at(d.dueDate, 8) }
                ].filter(p => p.value);
                return (
                  <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                    <div className="flex items-center gap-1.5 font-bold text-amber-900">
                      <Bell size={13} className="text-amber-600" />
                      <span>Nhắc nhở (không bắt buộc)</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {presets.map(p => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => setD({ remindAt: p.value })}
                          className={`px-2 py-1 rounded-lg text-[11px] font-semibold border ${d.remindAt === p.value ? 'bg-amber-500 text-slate-900 border-amber-500' : 'bg-white text-amber-800 border-amber-300 hover:bg-amber-100'}`}
                        >
                          {p.label}
                        </button>
                      ))}
                      {d.remindAt && (
                        <button
                          type="button"
                          onClick={() => setD({ remindAt: '', remindRepeat: 'NONE' })}
                          className="px-2 py-1 rounded-lg text-[11px] font-semibold border bg-white text-red-600 border-red-200 hover:bg-red-50"
                        >
                          Bỏ nhắc
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] text-slate-700 font-semibold mb-0.5">Nhắc lúc</label>
                        <input
                          type="datetime-local"
                          value={d.remindAt || ''}
                          onChange={e => setD({ remindAt: e.target.value })}
                          className="w-full bg-white border border-amber-300 rounded-lg px-2 py-1.5 text-slate-900 focus:border-amber-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-700 font-semibold mb-0.5">Lặp lại</label>
                        <select
                          disabled={!d.remindAt}
                          value={d.remindRepeat || 'NONE'}
                          onChange={e => setD({ remindRepeat: e.target.value })}
                          className="w-full bg-white border border-amber-300 rounded-lg px-2 py-1.5 text-slate-900 disabled:opacity-50"
                        >
                          {Object.entries(REMIND_REPEAT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                        </select>
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-600 leading-relaxed">
                      Ngoài giờ nhắc trên, hệ thống tự nhắc <strong>trước hạn 1 ngày</strong> và <strong>đúng ngày hạn</strong>. Thông báo hiện ở chuông 🔔 và trên màn hình máy tính khi web SMART VẬT TƯ đang mở.
                    </p>
                  </div>
                );
              })()}

              {!taskModal.data.id && (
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
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setTaskModal({ open: false, data: null })} className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium">
                  Hủy
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold">
                  {taskModal.data.id
                    ? 'Lưu thay đổi'
                    : (taskModal.data.assigneeIds.length === 1 && taskModal.data.assigneeIds[0] === currentUser?.id)
                      ? 'Lưu việc & Đặt nhắc nhở'
                      : 'Giao việc & Gửi thông báo'}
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
                  {isSelfTask(tasks.find(t => t.id === subtaskUpdateModal.taskId))
                    ? 'Lưu & Đánh dấu hoàn thành'
                    : 'Gửi kết quả hoàn thành (Chờ duyệt)'}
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

      {/* FILE CHỜ ĐƯA LÊN GOOGLE DRIVE */}
      {currentUser && fileUploads.length > 0 && (
        <div className="fixed bottom-4 left-4 z-40 w-72 max-w-[calc(100vw-2rem)] bg-white border border-slate-300 rounded-xl shadow-lg p-3 space-y-2 text-xs print:hidden">
          {fileUploads.map(u => (
            <div key={u.key} className="space-y-1">
              <p className="font-semibold text-slate-800 break-all">{u.file.name}</p>
              {u.status === 'uploading' ? (
                <p className="flex items-center gap-2 text-blue-700"><RefreshCw size={12} className="animate-spin shrink-0" />Đang lưu lên Google Drive, đừng đóng web.</p>
              ) : (
                <>
                  <p className="text-red-600">Chưa lên được Drive: {u.error} Dữ liệu trên web đã lưu.</p>
                  <div className="flex gap-2">
                    <button onClick={() => uploadLinkedFile(u)} className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold">Thử lại</button>
                    <button onClick={() => setFileUploads(prev => prev.filter(x => x.key !== u.key))} className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-semibold">Bỏ file này</button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}

      {/* THÊM TỪ FILE PDF: TỰ NHẬN HỢP ĐỒNG HAY HOÁ ĐƠN */}
      {pdfPicker.open && (() => {
        const r = pdfPicker.result;
        const own = r?.kind === 'invoice' ? visibleContracts.filter(canEditContract) : [];
        const exact = r?.kind === 'invoice' ? contractsOfInvoice(r) : [];
        const sup = r?.kind === 'invoice' ? findSupplierOf(r.party) : null;
        const names = r?.kind === 'invoice' ? [reconText(r.party.name), reconText(sup?.name)].filter(Boolean) : [];
        const samePartner = own.filter(c => !exact.includes(c) && names.includes(reconText(c.partner)))
          .sort((a, b) => String(b.signedAt || '').localeCompare(String(a.signedAt || '')));
        const options = [...exact, ...samePartner];
        const exists = r?.kind === 'contract' ? pdfPicker.exists : null;
        return (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                <h3 className="text-sm font-bold text-slate-800">Thêm từ file PDF</h3>
                <button onClick={closePdfPicker} className="text-slate-400 hover:text-slate-700"><X size={18} /></button>
              </div>
              <div className="p-5 space-y-3 text-xs max-h-[80vh] overflow-y-auto">
                <p className="text-slate-700">Chọn hợp đồng hoặc hoá đơn. Web đọc rồi điền sẵn, anh/chị xem lại mới lưu.</p>
                <input
                  type="file"
                  accept=".pdf"
                  disabled={!!pdfPicker.step}
                  onChange={e => { const f = e.target.files?.[0]; if (f) handlePickPdf(f); }}
                  className="w-full text-xs text-slate-600 file:mr-2 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white file:font-semibold"
                />
                {pdfPicker.step && <p className="flex items-center gap-2 text-blue-700 font-semibold"><RefreshCw size={13} className="animate-spin shrink-0" />{pdfPicker.step}</p>}
                {pdfPicker.error && <p className="text-red-600 font-semibold">{pdfPicker.error}</p>}

                {exists && (
                  <div className="space-y-2">
                    <p className="text-slate-800 font-semibold">Hợp đồng {formatContractCode(exists.code)} đã có trên web{exists.partner ? ` (${exists.partner})` : ''}.</p>
                    <div className="flex flex-wrap gap-2">
                      {visibleContracts.some(c => c.id === exists.id) && (
                        <button onClick={() => { closePdfPicker(); setActiveContractId(exists.id); setView('detail'); }} className="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold">Mở hợp đồng</button>
                      )}
                      {canEditContract(exists) && (
                        <button
                          onClick={() => {
                            const file = pdfPicker.file;
                            closePdfPicker(); setActiveContractId(exists.id); setView('detail');
                            uploadLinkedFile({ file, contractId: exists.id, code: exists.code, partner: exists.partner, signedAt: exists.signedAt });
                          }}
                          className="px-3 py-2 rounded-xl bg-blue-600 text-white font-semibold"
                        >
                          {exists.driveUrl ? 'Thay file trên Drive bằng file này' : 'Lưu file này vào hợp đồng đó'}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {r?.kind === 'invoice' && (
                  <div className="space-y-2">
                    <p className="text-slate-800">
                      Hoá đơn <strong>{r.invoiceNum || '(chưa đọc được số)'}</strong>{r.date ? ` ngày ${formatDate(r.date)}` : ''}, {r.party.name || 'chưa đọc được đối tác'}{r.money.net ? `, tiền hàng ${vnd0(r.money.net)}` : ''}.
                    </p>
                    {exact.length === 0 && (
                      <p className="text-amber-700 font-semibold">
                        {r.refs.length > 0 ? `Hợp đồng số ${r.refs.map(x => x.no).join(', ')} ghi trên hoá đơn chưa có trong danh sách của anh/chị.` : 'Hoá đơn không ghi số hợp đồng.'}
                      </p>
                    )}
                    <label className="block text-slate-700 font-semibold">Thêm vào hợp đồng</label>
                    <select
                      value={pdfPicker.contractId}
                      onChange={e => setPdfPicker({ ...pdfPicker, contractId: e.target.value })}
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900"
                    >
                      <option value="">-- Chọn hợp đồng --</option>
                      {options.length > 0 && (
                        <optgroup label="Đúng số hoặc đúng đối tác">
                          {options.map(c => <option key={c.id} value={c.id}>{formatContractCode(c.code)} - {c.name}</option>)}
                        </optgroup>
                      )}
                      <optgroup label="Hợp đồng khác">
                        {own.filter(c => !options.includes(c)).map(c => <option key={c.id} value={c.id}>{formatContractCode(c.code)} - {c.partner}</option>)}
                      </optgroup>
                    </select>
                    <div className="flex justify-end">
                      <button
                        disabled={!pdfPicker.contractId}
                        onClick={() => { const c = own.find(x => x.id === pdfPicker.contractId); if (c) openImportFromPdf(c, r, pdfPicker.file); }}
                        className="px-4 py-2 rounded-xl bg-blue-600 disabled:opacity-50 text-white font-semibold"
                      >
                        Tiếp tục
                      </button>
                    </div>
                  </div>
                )}

                {pdfPicker.file && !pdfPicker.step && (pdfPicker.error || r?.kind === 'unknown') && (
                  <div className="space-y-2">
                    {r?.kind === 'unknown' && <p className="text-amber-700 font-semibold">Web không nhận ra đây là hợp đồng hay hoá đơn.</p>}
                    <button
                      onClick={() => { const file = pdfPicker.file; closePdfPicker(); setContractModal({ open: true, data: blankContractForm(), file }); }}
                      className="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold"
                    >
                      Đính kèm file và tự nhập hợp đồng
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL 1: THÊM / SỬA HỢP ĐỒNG (CÓ THUẾ VAT & GỢI Ý 2 ĐỐI TÁC) */}
      {contractModal.open && (() => {
        const d = contractModal.data;
        const liveContractDup = (d?.code || '').trim()
          ? contracts.find(c => c.id !== d.id && contractKeyOf(c) === contractKeyOf(d))
          : null;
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
                <button onClick={() => { pdfJobRef.current++; setPartnerDropdownOpen(false); setContractModal({ open: false, data: null }); }} className="text-slate-400 hover:text-slate-700">
                  <X size={18} />
                </button>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSaveContract(d, { file: contractModal.file, partnerInfo: contractModal.partnerInfo });
                }}
                className="p-5 space-y-3 text-xs max-h-[85vh] overflow-y-auto"
              >
                {renderPdfBox('contract', contractModal)}

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Số hợp đồng *</label>
                  <div className="flex items-center">
                    <input
                      required
                      type="text"
                      placeholder="VD: 125 (tự gắn /HĐ-TCS-KH)"
                      value={d.code}
                      onChange={e => setContractModal({ ...contractModal, codeError: '', data: { ...d, code: e.target.value } })}
                      className={`w-full bg-slate-50 border rounded-l-xl px-3 py-2 text-slate-900 font-mono focus:bg-white focus:outline-none ${(contractModal.codeError || liveContractDup) ? 'border-red-500' : 'border-slate-300 focus:border-blue-500'}`}
                    />
                    {!/\/HĐ-TCS-KH$/i.test((d.code || '').trim()) && (
                      <span className="px-2.5 py-2 bg-slate-200 border border-l-0 border-slate-300 rounded-r-xl text-[11px] font-mono font-bold text-slate-700 shrink-0">
                        /HĐ-TCS-KH
                      </span>
                    )}
                  </div>
                  {(contractModal.codeError || liveContractDup) && (
                    <p className="text-[11px] text-red-600 mt-1">
                      {contractModal.codeError || `Số hợp đồng ${formatContractCode(d.code)} ký năm ${docYear(d.signedAt)} đã tồn tại${liveContractDup.partner ? ` (NCC: ${liveContractDup.partner})` : ''}!`}
                    </p>
                  )}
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

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Loại hợp đồng</label>
                  <select
                    value={d.isSale ? 'sale' : 'buy'}
                    onChange={e => setContractModal({ ...contractModal, data: { ...d, isSale: e.target.value === 'sale' } })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                  >
                    <option value="buy">Mua vào</option>
                    <option value="sale">Bán ra (phế liệu...)</option>
                  </select>
                </div>

                <div className="relative">
                  <label className="block text-slate-700 font-semibold mb-1">{d.isSale ? 'Người mua *' : 'Đối tác *'}</label>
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
                      onChange={e => setContractModal({ ...contractModal, codeError: '', data: { ...d, signedAt: e.target.value } })}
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

                {renderPartnerInfo(contractModal, setContractModal)}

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
                    onClick={() => { pdfJobRef.current++; setPartnerDropdownOpen(false); setContractModal({ open: false, data: null }); }}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={!!contractModal.reading}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold"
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
                  <span className="block text-[11px] font-medium text-slate-500 mt-0.5">HĐ {formatContractCode(activeContract.code)} • {activeContract.partner}</span>
                </h3>
                <button onClick={() => { pdfJobRef.current++; setImportModal({ open: false, data: null }); }} className="text-slate-400 hover:text-slate-700">
                  <X size={18} />
                </button>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSaveImport(d, { file: importModal.file, partnerInfo: importModal.partnerInfo });
                }}
                className="p-5 space-y-3 text-xs max-h-[85vh] overflow-y-auto"
              >
                {renderPdfBox('invoice', importModal)}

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

                  {(() => {
                    const other = (activeContract?.imports || []).filter(imp => imp.id !== d.id);
                    const over = activeContract ? overAfterChange({ ...activeContract, imports: [...other, d] }, activeContract) : 0;
                    if (!over) return null;
                    return (
                      <p className="text-red-600 font-semibold">
                        {getContractEffectiveMeta(activeContract).effectiveValue > 0
                          ? `Vượt giá trị hợp đồng cộng phụ lục ${formatCurrency(over)}. Kiểm tra lại số tiền, hoặc thêm phụ lục tăng giá trị trước.`
                          : 'Hợp đồng này chưa có giá trị. Bấm "Sửa HĐ" nhập giá trị trước rồi mới thêm đợt nhập.'}
                      </p>
                    );
                  })()}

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

                {renderPartnerInfo(importModal, setImportModal)}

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
                    onClick={() => { pdfJobRef.current++; setImportModal({ open: false, data: null }); }}
                    className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-medium"
                  >
                    Hủy
                  </button>
                  <button type="submit" disabled={!!importModal.reading} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold">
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
                <label className="block text-slate-700 font-semibold mb-1">
                  {userModal.data?.id ? 'Mật khẩu mới (để trống nếu không đổi)' : 'Mật khẩu * (ít nhất 6 ký tự)'}
                </label>
                <div className="relative">
                  <input
                    required={!userModal.data?.id}
                    minLength={userModal.data?.id ? undefined : 6}
                    type={modalShowPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder={userModal.data?.id ? 'Để trống = giữ mật khẩu cũ' : 'Nhập mật khẩu đăng nhập'}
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
                <label className="block text-slate-700 font-semibold mb-1">Loại tài khoản</label>
                <select
                  value={userModal.data.role}
                  onChange={e => setUserModal({ ...userModal, data: { ...userModal.data, role: e.target.value } })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900"
                >
                  <option value="STAFF">Người dùng (quyền theo bảng bên dưới)</option>
                  <option value="ADMIN">Quản trị viên (Toàn quyền hệ thống)</option>
                </select>
              </div>
              {userModal.data.role !== 'ADMIN' && (() => {
                const up = { ...DEFAULT_PERMS, ...(userModal.data.perms || {}) };
                const setP = (k, v) => setUserModal(prev => ({ ...prev, data: { ...prev.data, perms: { ...DEFAULT_PERMS, ...(prev.data.perms || {}), [k]: v } } }));
                return (
                  <div className="rounded-xl border border-slate-200 overflow-hidden">
                    <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 font-semibold text-slate-700">Quyền của tài khoản này</div>
                    <table className="w-full text-[11px]">
                      <thead>
                        <tr className="text-slate-500">
                          <th className="text-left font-semibold px-3 py-1.5">Mục</th>
                          {['none', 'view', 'edit'].map(l => <th key={l} className="font-semibold px-1 py-1.5 text-center">{PERM_LEVEL_LABELS[l]}</th>)}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {PERM_AREAS.map(a => (
                          <tr key={a.key}>
                            <td className="px-3 py-1.5 text-slate-800">{a.label}</td>
                            {['none', 'view', 'edit'].map(l => (
                              <td key={l} className="text-center px-1">
                                <input type="radio" name={`perm_${a.key}`} checked={up[a.key] === l} onChange={() => setP(a.key, l)} className="w-4 h-4 accent-blue-600" />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div className="px-3 py-2 border-t border-slate-200 space-y-1.5">
                      <div className="font-semibold text-slate-700">Giao ban tuần</div>
                      <label className="flex items-center gap-2"><input type="checkbox" checked={!!up.weeklyWrite} onChange={e => setP('weeklyWrite', e.target.checked)} className="w-4 h-4 accent-blue-600" /> Viết báo cáo giao ban của mình</label>
                      <label className="flex items-center gap-2"><input type="checkbox" checked={!!up.weeklyView} onChange={e => setP('weeklyView', e.target.checked)} className="w-4 h-4 accent-blue-600" /> Xem tổng hợp giao ban cả phòng (mở được chi tiết đơn, hợp đồng để xem)</label>
                      <label className="flex items-center gap-2"><input type="checkbox" checked={!!up.directive} onChange={e => setP('directive', e.target.checked)} className="w-4 h-4 accent-blue-600" /> Được ghi ý kiến chỉ đạo</label>
                    </div>
                    <p className="px-3 py-2 bg-slate-50 border-t border-slate-200 text-[10px] text-slate-500">
                      "Chỉ xem": thấy toàn bộ của cả phòng nhưng không sửa được. "Xem &amp; sửa": làm việc như nhân viên hiện nay (thấy và sửa phần mình tạo).
                    </p>
                  </div>
                );
              })()}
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
                    placeholder="Nhập mật khẩu mới (tối thiểu 6 ký tự)"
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
                      className={`w-full bg-white border rounded-xl px-3 py-2 text-slate-900 font-mono focus:outline-none ${orderModal.errors.cvNumber ? 'border-red-500' : 'border-slate-300 focus:border-blue-500'}`}
                    />
                    {orderModal.errors.cvNumber && <p className="text-[11px] text-red-600 mt-1">{orderModal.errors.cvNumber}</p>}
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
                    <div className="flex items-stretch">
                      <input
                        type="text"
                        placeholder="VD: 1410/QĐ-TCS-VT — hoặc bấm Cấp số"
                        value={orderModal.data.decisionNumber}
                        onChange={e => updateOrderField('decisionNumber', e.target.value)}
                        className={`w-full bg-white border rounded-l-xl px-3 py-2 text-slate-900 font-mono focus:outline-none ${orderModal.errors.decisionNumber ? 'border-red-500' : 'border-slate-300 focus:border-blue-500'}`}
                      />
                      <button
                        type="button"
                        onClick={() => openTakeNumber('QD', {
                          label: 'Số Quyết định phê duyệt',
                          date: orderModal.data.decisionDate,
                          currentValue: orderModal.data.decisionNumber,
                          applyNumber: (v) => updateOrderField('decisionNumber', v),
                          applyDate: (d) => updateOrderField('decisionDate', d)
                        })}
                        title="Cấp số Quyết định tiếp theo — xem số gần nhất và ngày của nó"
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 rounded-r-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold border border-emerald-600"
                      >
                        <FileDigit size={13} /> Cấp số
                      </button>
                    </div>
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
                        <label className="block text-slate-700 font-semibold mb-1">Số Thư mời chào giá</label>
                        <div className="flex items-stretch">
                          <input
                            type="text"
                            placeholder="VD: 111/TM-TCS-VT"
                            value={round.invitationNumber}
                            onChange={e => updateOrderRoundField(rIdx, 'invitationNumber', e.target.value)}
                            className={`w-full bg-white border rounded-l-xl px-3 py-2 text-slate-900 font-mono focus:outline-none ${orderModal.errors[`round_${rIdx}_invitationNumber`] ? 'border-red-500' : 'border-slate-300 focus:border-blue-500'}`}
                          />
                          <button
                            type="button"
                            onClick={() => openTakeNumber('TM', {
                              label: `Số Thư mời chào giá${round.name ? ' — ' + round.name : ''}`,
                              date: round.invitationDate,
                              currentValue: round.invitationNumber,
                              applyNumber: (v) => updateOrderRoundField(rIdx, 'invitationNumber', v),
                              applyDate: (d) => updateOrderRoundField(rIdx, 'invitationDate', d)
                            })}
                            title="Cấp số Thư mời tiếp theo — xem số gần nhất và ngày của nó"
                            className="shrink-0 inline-flex items-center gap-1 px-2.5 rounded-r-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold border border-emerald-600"
                          >
                            <FileDigit size={13} /> Cấp số
                          </button>
                        </div>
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
                          className={`w-full bg-white border rounded-xl px-3 py-2 text-slate-900 font-mono focus:outline-none ${orderModal.errors[`round_${rIdx}_supplierDecisionNumber`] ? 'border-red-500' : 'border-slate-300 focus:border-blue-500'}`}
                        />
                        {orderModal.errors[`round_${rIdx}_supplierDecisionNumber`] && (
                          <p className="text-[11px] text-red-600 mt-1">{orderModal.errors[`round_${rIdx}_supplierDecisionNumber`]}</p>
                        )}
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
                                  className={`w-full bg-white border rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-900 ${orderModal.errors[`round_${rIdx}_contract_${cIdx}_contractNumber`] ? 'border-red-500' : 'border-slate-300'}`}
                                />
                                {orderModal.errors[`round_${rIdx}_contract_${cIdx}_contractNumber`] && (
                                  <p className="text-[10px] text-red-600 mt-0.5">{orderModal.errors[`round_${rIdx}_contract_${cIdx}_contractNumber`]}</p>
                                )}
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

      {/* MODAL SỔ ĐĂNG KÝ SỐ QĐ PHÊ DUYỆT & THƯ MỜI CHÀO GIÁ */}
      {/* HỘP CẤP SỐ: số gần nhất + ngày của nó */}
      {numberModal.open && (() => {
        const { type, label, date, latest, loading, busy, error, currentValue, loadedYear } = numberModal;
        const latestN = latest ? Number(latest.n) : 0;
        const previewN = latestN + 1;
        const earlier = latest?.date && date && diffDays(date, latest.date) < 0;
        const sourceText = !latest ? '' : latest.source === 'order'
          ? `dùng ở đơn hàng ${latest.orderNumber || '(chưa có số)'}`
          : latest.source === 'taken'
            ? `${latest.userName || ''} đã bấm cấp, có thể chưa lưu vào đơn`
            : 'số Admin chốt trong Sổ đăng ký số';
        return (
          <div className="fixed inset-0 z-[60] bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => !busy && setNumberModal(prev => ({ ...prev, open: false }))}>
            <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden text-sm" onClick={e => e.stopPropagation()}>
              <div className="px-5 py-3 border-b border-slate-200 flex items-center gap-2 bg-emerald-50">
                <FileDigit size={18} className="text-emerald-700" />
                <h3 className="font-bold text-slate-900 flex-1">Cấp {label}</h3>
                <button onClick={() => !busy && setNumberModal(prev => ({ ...prev, open: false }))} className="p-1 rounded-lg hover:bg-emerald-100 text-slate-500"><X size={18} /></button>
              </div>
              <div className="p-5 space-y-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                  <div className="text-[11px] uppercase tracking-wide text-slate-500 font-semibold mb-1">Số gần nhất năm {loadedYear}</div>
                  {loading ? (
                    <div className="text-slate-500 flex items-center gap-2"><RefreshCw size={14} className="animate-spin" /> Đang lấy số mới nhất trên máy chủ…</div>
                  ) : latest ? (
                    <>
                      <div className="flex items-baseline gap-2 flex-wrap">
                        <span className="font-mono font-bold text-2xl text-slate-900">{latestN}</span>
                        <span className="text-slate-700">ngày <strong>{latest.date ? formatDate(latest.date) : 'chưa ghi ngày'}</strong></span>
                      </div>
                      <div className="text-[12px] text-slate-500 mt-0.5">{sourceText}</div>
                    </>
                  ) : (
                    <div className="text-slate-600">Chưa có số nào trong năm {loadedYear}. Số đầu tiên sẽ là <strong className="font-mono">1</strong>.</div>
                  )}
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Ngày của số mới</label>
                  <input
                    type="date"
                    value={date}
                    onChange={e => changeNumberDate(e.target.value)}
                    className={`w-full bg-white border rounded-xl px-3 py-2 text-slate-900 focus:outline-none ${earlier ? 'border-amber-400' : 'border-slate-300 focus:border-emerald-500'}`}
                  />
                  {earlier && (
                    <p className="text-[12px] text-amber-700 mt-1.5 flex items-start gap-1">
                      <AlertCircle size={14} className="shrink-0 mt-0.5" />
                      Ngày này sớm hơn ngày của số gần nhất ({formatDate(latest.date)}). Số cấp sau nên có ngày bằng hoặc sau ngày đó — kiểm tra lại trước khi cấp.
                    </p>
                  )}
                  <p className="text-[11px] text-slate-500 mt-1">Mặc định lấy ngày của số gần nhất. Ngày này sẽ tự điền vào ô ngày của văn bản; mỗi năm đánh số lại từ 1.</p>
                </div>

                {!loading && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-emerald-900">
                    Số sẽ cấp: <strong className="font-mono text-lg">{previewN}</strong>
                    <span className="text-[11px] text-emerald-700 block">Nếu có người vừa lấy số trước thì máy chủ sẽ tự đẩy lên số kế tiếp.</span>
                  </div>
                )}
                {currentValue && String(currentValue).trim() && (
                  <p className="text-[12px] text-slate-600">Ô này đang có số <span className="font-mono font-semibold">{parseSeriesNo(type, currentValue) ?? currentValue}</span> — cấp số mới sẽ thay số đó.</p>
                )}
                {error && <p className="text-[12px] text-red-600 font-semibold">{error}</p>}
              </div>
              <div className="px-5 py-3 border-t border-slate-200 flex justify-end gap-2 bg-slate-50">
                <button onClick={() => setNumberModal(prev => ({ ...prev, open: false }))} disabled={busy} className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 font-semibold text-slate-700">Huỷ</button>
                <button onClick={confirmTakeNumber} disabled={busy || loading || !date} className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold inline-flex items-center gap-1.5">
                  <FileDigit size={15} /> {busy ? 'Đang cấp…' : earlier ? 'Vẫn cấp số' : 'Cấp số'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {registryModal.open && (() => {
        const { type, year, info } = registryModal;
        const entries = (info?.book?.entries || collectSeriesEntries(type, orders).filter(e => e.year === Number(year))).slice().sort((a, b) => a.n - b.n);
        const lastNo = Number(info?.lastNo || 0);
        const maxUsed = Math.max(Number(info?.maxUsed || 0), ...entries.map(e => e.n), 0);
        const takenMap = new Map();
        (info?.taken || []).forEach(t => {
          const n = parseSeriesNo(type, t.number);
          if (n !== null && yearOfDate(String(year)) === Number(year)) takenMap.set(n, t);
        });
        const countByN = {};
        entries.forEach(e => { countByN[e.n] = (countByN[e.n] || 0) + 1; });
        const firstN = Math.min(...[...entries.map(e => e.n), ...takenMap.keys()].filter(Boolean), Infinity);
        const maxN = Math.max(maxUsed, ...takenMap.keys(), 0);
        const rows = [];
        let prevDate = '';
        if (Number.isFinite(firstN)) {
          for (let n = firstN; n <= maxN; n++) {
            const list = entries.filter(e => e.n === n);
            if (list.length > 0) {
              list.forEach(e => {
                const outOfOrder = prevDate && e.date && diffDays(e.date, prevDate) < 0;
                rows.push({ kind: 'used', n, e, dup: countByN[n] > 1, outOfOrder });
                if (e.date) prevDate = e.date;
              });
            } else if (takenMap.has(n)) {
              rows.push({ kind: 'taken', n, t: takenMap.get(n) });
            } else {
              rows.push({ kind: 'gap', n });
            }
          }
        }
        const nextNo = Math.max(lastNo, maxUsed) + 1;
        const gapCount = rows.filter(r => r.kind === 'gap').length;
        const takenUnused = rows.filter(r => r.kind === 'taken').length;
        const years = Array.from(new Set([new Date().getFullYear(), ...(info?.book?.years || collectSeriesEntries(type, orders).map(e => e.year))])).sort((a, b) => b - a);

        const exportCsv = () => {
          const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
          const lines = [['STT', 'Số', 'Ngày', 'Đơn hàng', 'Đợt', 'Người tạo', 'Ghi chú'].map(esc).join(',')];
          rows.forEach((r, i) => {
            if (r.kind === 'used') lines.push([i + 1, r.e.raw, formatDate(r.e.date), r.e.orderNumber, r.e.roundName || '', r.e.createdByName, [r.dup ? 'Trùng số' : '', r.outOfOrder ? 'Ngày sớm hơn số trước' : ''].filter(Boolean).join('; ')].map(esc).join(','));
            else if (r.kind === 'taken') lines.push([i + 1, formatSeriesNo(type, r.n), r.t.date ? formatDate(r.t.date) : '', '', '', r.t.userName, 'Đã cấp, chưa có đơn hàng dùng'].map(esc).join(','));
            else lines.push([i + 1, formatSeriesNo(type, r.n), '', '', '', '', 'Số bỏ trống'].map(esc).join(','));
          });
          const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `So_dang_ky_${type}_${year}.csv`;
          document.body.appendChild(a); a.click(); document.body.removeChild(a);
          URL.revokeObjectURL(url);
        };

        return (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden text-xs">
              <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2"><ClipboardList size={16} /> Sổ đăng ký số</h3>
                <button onClick={() => setRegistryModal(prev => ({ ...prev, open: false }))} className="text-slate-400 hover:text-slate-700"><X size={18} /></button>
              </div>

              <div className="px-5 py-3 border-b border-slate-200 flex flex-wrap items-center gap-2">
                <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
                  {['QD', 'TM'].map(t => (
                    <button
                      key={t}
                      onClick={() => loadRegistryInfo(t, year)}
                      className={`px-3 py-1 rounded-lg font-semibold ${type === t ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'}`}
                    >
                      {DOC_SERIES[t].label}
                    </button>
                  ))}
                </div>
                <select
                  value={year}
                  onChange={e => loadRegistryInfo(type, Number(e.target.value))}
                  className="bg-white border border-slate-300 rounded-lg px-2 py-1.5 font-semibold"
                >
                  {years.map(y => <option key={y} value={y}>Năm {y}</option>)}
                </select>
                <div className="ml-auto flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                    Số tiếp theo: <span className="font-mono">{formatSeriesNo(type, nextNo)}</span>
                  </span>
                  <button onClick={exportCsv} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 font-semibold">
                    <Download size={13} /> Xuất Excel
                  </button>
                </div>
              </div>

              <div className="px-5 py-2.5 border-b border-slate-200 bg-amber-50/60 flex flex-wrap items-center gap-2">
                <span className="text-slate-700">Số cuối cùng đã cấp năm {year}:</span>
                {currentUser?.role === 'ADMIN' ? (
                  <>
                    <input
                      type="number"
                      min="0"
                      value={registryModal.baselineInput}
                      onChange={e => setRegistryModal(prev => ({ ...prev, baselineInput: e.target.value }))}
                      placeholder={type === 'QD' ? 'VD: 1409' : 'VD: 110'}
                      className="w-24 bg-white border border-amber-300 rounded-lg px-2 py-1 font-mono"
                    />
                    <span className="text-slate-700">ngày</span>
                    <input
                      type="date"
                      value={registryModal.baselineDate || ''}
                      onChange={e => setRegistryModal(prev => ({ ...prev, baselineDate: e.target.value }))}
                      className="bg-white border border-amber-300 rounded-lg px-2 py-1"
                    />
                    <button onClick={handleSaveBaseline} className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-900 font-bold">Lưu</button>
                  </>
                ) : (
                  <strong className="font-mono">{lastNo || 'chưa có'}{lastNo && info?.lastDate ? ` (ngày ${formatDate(info.lastDate)})` : ''}</strong>
                )}
                <span className="text-[10px] text-slate-500 w-full">
                  Lần đầu dùng: Admin nhập số cuối đã cấp tay trước đó và ngày của số đó (VD đã cấp đến {type === 'QD' ? '1409' : '110'} thì nhập {type === 'QD' ? '1409' : '110'}, web cấp tiếp từ {type === 'QD' ? '1410' : '111'}).
                </span>
              </div>

              <div className="flex-1 overflow-auto">
                {registryModal.loading ? (
                  <div className="p-8 text-center text-slate-500">Đang tải dữ liệu mới nhất...</div>
                ) : rows.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 italic">Chưa có số nào trong năm {year}.</div>
                ) : (
                  <table className="w-full text-left">
                    <thead className="bg-slate-100 text-slate-600 sticky top-0">
                      <tr>
                        <th className="px-3 py-2">Số</th>
                        <th className="px-3 py-2">Ngày</th>
                        <th className="px-3 py-2">Đơn hàng</th>
                        <th className="px-3 py-2">Người tạo</th>
                        <th className="px-3 py-2">Ghi chú</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rows.map((r, i) => r.kind === 'used' ? (
                        <tr key={i} className={r.dup ? 'bg-red-50' : r.outOfOrder ? 'bg-amber-50' : ''}>
                          <td className="px-3 py-1.5 font-mono font-semibold">{r.e.raw}</td>
                          <td className="px-3 py-1.5">{formatDate(r.e.date)}</td>
                          <td className="px-3 py-1.5">
                            {visibleOrders.some(o => o.id === r.e.orderId) ? <button
                              onClick={() => { setRegistryModal(prev => ({ ...prev, open: false })); setActiveOrderId(r.e.orderId); setView('order_detail'); }}
                              className="text-blue-700 hover:underline font-semibold"
                            >
                              {r.e.orderNumber || '---'}
                            </button> : <span className="font-semibold">{r.e.orderNumber || '---'}</span>}
                            {r.e.roundName ? <span className="text-slate-500"> • {r.e.roundName}</span> : null}
                          </td>
                          <td className="px-3 py-1.5">{r.e.createdByName}</td>
                          <td className="px-3 py-1.5">
                            {r.dup && <span className="text-red-600 font-semibold">Trùng số! </span>}
                            {r.outOfOrder && <span className="text-amber-700 font-semibold">Ngày sớm hơn số trước</span>}
                          </td>
                        </tr>
                      ) : r.kind === 'taken' ? (
                        <tr key={i} className="bg-blue-50/60">
                          <td className="px-3 py-1.5 font-mono text-blue-700">{formatSeriesNo(type, r.n)}</td>
                          <td className="px-3 py-1.5">{r.t.date ? formatDate(r.t.date) : ''}</td>
                          <td className="px-3 py-1.5" colSpan={2}>{r.t.userName} đã lấy số lúc {new Date(r.t.at).toLocaleString('vi-VN')}</td>
                          <td className="px-3 py-1.5 text-blue-700">Đã cấp, chưa có đơn hàng dùng</td>
                        </tr>
                      ) : (
                        <tr key={i} className="bg-slate-50">
                          <td className="px-3 py-1.5 font-mono text-slate-400">{formatSeriesNo(type, r.n)}</td>
                          <td className="px-3 py-1.5 text-slate-400 italic" colSpan={3}>Không có đơn hàng nào dùng số này</td>
                          <td className="px-3 py-1.5 text-slate-500 font-semibold">Số bỏ trống</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
              <div className="px-5 py-2 border-t border-slate-200 text-[11px] text-slate-600 bg-slate-50">
                Đã dùng <strong>{entries.length}</strong> số
                {takenUnused > 0 ? <> • <span className="text-blue-700">{takenUnused} số đã cấp chưa dùng</span></> : null}
                {gapCount > 0 ? <> • <span className="text-slate-700 font-semibold">{gapCount} số bỏ trống</span></> : null}
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL NHẬT KÝ THAY ĐỔI */}
      {auditModal.open && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden shadow-2xl text-xs">
            <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2 min-w-0">
                <History size={16} className="text-slate-600 shrink-0" />
                <h3 className="text-sm font-bold text-slate-800 truncate">Lịch sử sửa đổi — {auditModal.title}</h3>
              </div>
              <button onClick={() => setAuditModal(prev => ({ ...prev, open: false }))} className="text-slate-400 hover:text-slate-700"><X size={18} /></button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {auditModal.loading ? (
                <div className="p-8 text-center text-slate-500">Đang tải...</div>
              ) : auditModal.items.length === 0 ? (
                <div className="p-8 text-center text-slate-500 italic">Chưa có ghi nhận thay đổi nào (nhật ký bắt đầu từ khi nâng cấp hệ thống).</div>
              ) : auditModal.items.map(a => {
                const changes = a.action === 'update' ? auditChanges(a.before, a.after) : [];
                return (
                  <div key={a.id} className="px-5 py-2.5 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
                      <span className="font-semibold text-slate-800">{new Date(a.at).toLocaleString('vi-VN')}</span>
                      <span>• {a.userName || 'Hệ thống'}</span>
                      <span className={`px-1.5 py-0.5 rounded font-semibold ${a.action === 'delete' ? 'bg-red-50 text-red-700' : a.action === 'create' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-700'}`}>
                        {AUDIT_ACTION_LABELS[a.action] || a.action}
                      </span>
                      {!auditModal.id && <span>• {AUDIT_KIND_LABELS[a.kind] || a.kind}: {recordLabel(a.kind, a.after || a.before) || a.after?.number || a.recordId}</span>}
                    </div>
                    {changes.length > 0 && (
                      <ul className="pl-4 list-disc text-[11px] text-slate-700 space-y-0.5">
                        {changes.slice(0, 12).map((c, i) => (
                          <li key={i}><strong>{c.field}</strong>: {c.from} → {c.to}</li>
                        ))}
                        {changes.length > 12 && <li>… và {changes.length - 12} thay đổi khác</li>}
                      </ul>
                    )}
                    {a.action === 'take' && <div className="text-[11px] text-slate-700">Số: <strong className="font-mono">{a.after?.number}</strong></div>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MODAL SAO LƯU & KHÔI PHỤC (CHỈ ADMIN) */}
      {backupModal.open && currentUser?.role === 'ADMIN' && (() => {
        const st = backupModal.settings || {};
        const lastDrive = st.lastDriveBackup ? new Date(st.lastDriveBackup) : null;
        const lastDriveHours = lastDrive ? Math.round((Date.now() - lastDrive.getTime()) / 3600000) : null;
        let lastDl = '';
        try { lastDl = localStorage.getItem('smart_vattu_last_auto_dl') || ''; } catch (e) {}
        return (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                <div className="flex items-center gap-2">
                  <History size={16} className="text-amber-600" />
                  <h3 className="text-sm font-bold text-slate-800">Sao lưu &amp; Khôi phục dữ liệu</h3>
                </div>
                <button onClick={() => setBackupModal(prev => ({ ...prev, open: false }))} className="text-slate-400 hover:text-slate-700">
                  <X size={18} />
                </button>
              </div>

              <div className="p-5 space-y-4 text-xs max-h-[82vh] overflow-y-auto">
                {backupModal.loading ? (
                  <div className="p-6 text-center text-slate-500">Đang tải thông tin...</div>
                ) : (
                  <>
                    {/* 3 nơi lưu dữ liệu */}
                    <div className="space-y-2">
                      <div className="font-bold text-slate-800">Dữ liệu đang được giữ ở 3 nơi</div>
                      <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/60 flex items-start gap-2">
                        <Cloud size={15} className="text-emerald-600 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-semibold text-emerald-900">1. Máy chủ Supabase</div>
                          <div className="text-[11px] text-slate-600">Dữ liệu chính. Xoá nhầm thì vào <strong>Thùng rác</strong> lấy lại trong 30 ngày.</div>
                        </div>
                      </div>
                      <div className={`p-3 rounded-xl border flex items-start gap-2 ${st.driveScriptUrl ? (lastDriveHours !== null && lastDriveHours <= 30 ? 'border-emerald-200 bg-emerald-50/60' : 'border-amber-300 bg-amber-50') : 'border-red-200 bg-red-50'}`}>
                        <HardDrive size={15} className="text-blue-600 shrink-0 mt-0.5" />
                        <div className="flex-1">
                          <div className="font-semibold text-slate-800">2. Google Drive — tự sao lưu lúc 18h mỗi ngày</div>
                          <div className="text-[11px] text-slate-600">
                            {!st.driveScriptUrl
                              ? 'Chưa kết nối. Làm theo Hướng dẫn cài đặt Google Drive, rồi dán link Apps Script vào ô bên dưới.'
                              : lastDrive
                                ? <>Lần gần nhất: <strong>{lastDrive.toLocaleString('vi-VN')}</strong>{lastDriveHours > 30 ? ' — đã hơn 1 ngày chưa sao lưu, kiểm tra lại Apps Script!' : ''}</>
                                : 'Đã kết nối, chưa có bản sao lưu nào. Bấm "Sao lưu lên Drive ngay" để thử.'}
                          </div>
                        </div>
                      </div>
                      <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-start gap-2">
                        <Download size={15} className="text-slate-600 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-semibold text-slate-800">3. Máy tính của Admin — tự tải 7 ngày/lần</div>
                          <div className="text-[11px] text-slate-600">Lần tải gần nhất trên máy này: <strong>{lastDl ? formatDate(lastDl) : 'chưa có'}</strong>. Nên chép thêm ra USB hoặc ổ khác.</div>
                        </div>
                      </div>
                    </div>

                    {/* Nút thao tác */}
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => handleManualBackup(false)} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold">
                        <Download size={14} /> Tải bản sao lưu về máy
                      </button>
                      <button type="button" disabled={drivePushing || !st.driveScriptUrl} onClick={handleDriveBackupNow} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold">
                        <HardDrive size={14} /> {drivePushing ? 'Đang gửi...' : 'Sao lưu lên Drive ngay'}
                      </button>
                      <button type="button" onClick={() => backupFileInputRef.current?.click()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-semibold">
                        <Upload size={14} /> Khôi phục từ file
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => { setBackupModal(prev => ({ ...prev, open: false })); goMenu('trash'); }} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold">
                        <Trash2 size={13} /> Mở Thùng rác
                      </button>
                      <button type="button" onClick={() => { setBackupModal(prev => ({ ...prev, open: false })); openAuditModal(null, null, 'Nhật ký toàn hệ thống'); }} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold">
                        <History size={13} /> Nhật ký thay đổi
                      </button>
                    </div>

                    {/* Kết nối Google Drive */}
                    <div className="p-3 rounded-xl border border-blue-200 bg-blue-50/40 space-y-2">
                      <div className="font-bold text-blue-900">Kết nối Google Drive (Apps Script)</div>
                      <div className="flex gap-2">
                        <input
                          type="url"
                          placeholder="https://script.google.com/macros/s/.../exec"
                          value={backupModal.urlInput}
                          onChange={e => setBackupModal(prev => ({ ...prev, urlInput: e.target.value }))}
                          className="flex-1 bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-mono text-[11px]"
                        />
                        <button type="button" onClick={handleSaveDriveScriptUrl} className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold">Lưu &amp; thử</button>
                      </div>
                      <div className="text-[11px] text-slate-600">
                        Mã bí mật sao lưu (dán vào dòng <code>BACKUP_SECRET</code> trong Apps Script):
                        <div className="flex items-center gap-2 mt-1">
                          <code className="flex-1 bg-white border border-slate-200 rounded px-2 py-1 font-mono break-all">
                            {backupModal.secretVisible ? (st.backupSecret || '---') : '••••••••••••••••••••'}
                          </code>
                          <button type="button" onClick={() => setBackupModal(prev => ({ ...prev, secretVisible: !prev.secretVisible }))} className="text-slate-500 hover:text-slate-800" title="Hiện / ẩn">
                            {backupModal.secretVisible ? <EyeOff size={14} /> : <Eye size={14} />}
                          </button>
                          <button
                            type="button"
                            onClick={() => { try { navigator.clipboard.writeText(st.backupSecret || ''); showToast('Đã chép mã bí mật!'); } catch (e) {} }}
                            className="px-2 py-1 rounded bg-white border border-slate-300 hover:bg-slate-50 font-semibold"
                          >
                            Chép
                          </button>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })()}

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

      {/* ===== LỊCH HẠN: BẢNG VIỆC CẦN LÀM / NÚT GÓC / LỊCH THÁNG ===== */}
      {currentUser && canSeeAgenda && (() => {
        const tagOf = (it) => it.type === 'contract'
          ? <span className="shrink-0 mt-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-violet-100 text-violet-800">Hợp đồng</span>
          : <span className="shrink-0 mt-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800">Việc</span>;
        const row = (it, withSnooze = true) => {
          const sn = isSnoozed(it);
          return (
            <div key={it.key} className={`flex items-start gap-2 px-4 py-2.5 border-t border-slate-100 ${sn ? 'opacity-60' : 'hover:bg-slate-50'}`}>
              <button type="button" onClick={() => openAgendaItem(it)} className="flex-1 min-w-0 text-left flex items-start gap-2">
                {tagOf(it)}
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold text-slate-800 leading-snug">{it.title}</span>
                  <span className={`block text-[11px] ${it.daysLeft < 0 ? 'text-red-600 font-semibold' : 'text-slate-500'}`}>
                    {agendaDueText(it)}
                    {it.note ? <span className="text-slate-500 font-normal"> • {it.note}</span> : null}
                    {effAgendaScope === 'all' && it.owner ? <span className="text-slate-500 font-normal"> • {it.owner}</span> : null}
                  </span>
                </span>
              </button>
              {withSnooze && it.daysLeft <= AGENDA_SOON_DAYS && (
                <button
                  type="button"
                  onClick={() => snoozeItem(it, !sn)}
                  className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-300 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                  title={sn ? 'Bỏ hoãn' : 'Hoãn sang mai (ẩn hôm nay, sáng mai nhắc lại)'}
                >
                  <Clock size={12} /> {sn ? 'Bỏ hoãn' : 'Mai'}
                </button>
              )}
            </div>
          );
        };
        const section = (title, list, cls) => list.length > 0 && (
          <div>
            <div className={`px-4 pt-3 pb-1.5 text-[11px] font-bold uppercase tracking-wide ${cls}`}>{title} · {list.length}</div>
            {list.map(it => row(it))}
          </div>
        );
        const scopeToggle = canAgendaAll && (
          <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden text-[11px] font-semibold">
            {[['mine', 'Của tôi'], ['all', 'Cả phòng']].map(([k, l]) => (
              <button key={k} type="button" onClick={() => setAgendaScope(k)} className={`px-2.5 py-1 ${effAgendaScope === k ? 'bg-slate-800 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}>{l}</button>
            ))}
          </div>
        );
        const weekday = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'][new Date(todayStr + 'T12:00:00').getDay()];

        if (agendaMode === 'min') {
          return (
            <button
              type="button"
              onClick={() => setAgendaMode('open')}
              className="fixed bottom-4 right-4 z-30 print:hidden flex items-center gap-2 bg-white border border-slate-300 shadow-lg rounded-full pl-3 pr-4 py-2 hover:bg-slate-50 active:scale-95 transition-all"
              title="Mở bảng việc cần làm"
            >
              <Calendar size={18} className="text-blue-600" />
              <span className="text-left leading-tight">
                <span className="block text-[12px] font-bold text-slate-800">{agendaToday.length} hôm nay</span>
                {agendaOverdue.length > 0
                  ? <span className="block text-[11px] font-semibold text-red-600">{agendaOverdue.length} quá hạn</span>
                  : <span className="block text-[11px] text-slate-500">{agendaSoon.length} sắp tới</span>}
              </span>
            </button>
          );
        }

        if (agendaMode === 'open') {
          return (
            <div className="fixed inset-0 z-40 bg-slate-900/30 flex items-end sm:items-center justify-center sm:p-6 print:hidden" onClick={() => setAgendaMode('min')}>
              <div className="bg-white w-full sm:max-w-xl max-h-[88vh] rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
                <div className="px-4 py-3 border-b border-slate-200 flex items-center gap-2">
                  <Calendar size={20} className="text-blue-600 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="text-base font-bold text-slate-900">Việc cần làm</div>
                    <div className="text-[11px] text-slate-500">{weekday}, {formatDate(todayStr)}</div>
                  </div>
                  {scopeToggle}
                  <button type="button" onClick={() => setAgendaMode('max')} className="p-2 rounded-lg hover:bg-slate-100 text-slate-600" title="Phóng to: xem lịch tháng"><Maximize2 size={18} /></button>
                  <button type="button" onClick={() => setAgendaMode('min')} className="p-2 rounded-lg hover:bg-slate-100 text-slate-600" title="Thu nhỏ vào góc"><Minimize2 size={18} /></button>
                </div>
                <div className="flex-1 overflow-y-auto pb-2">
                  {agendaActive.length === 0 ? (
                    <div className="px-4 py-10 text-center text-sm text-slate-500">
                      <CheckCircle2 size={28} className="mx-auto mb-2 text-emerald-500" />
                      Không có việc nào quá hạn, đến hạn hay sắp đến hạn.
                    </div>
                  ) : (
                    <>
                      {section('Đã quá hạn', agendaOverdue, 'text-red-600')}
                      {section('Hôm nay', agendaToday, 'text-slate-700')}
                      {section(`${AGENDA_SOON_DAYS} ngày tới`, agendaSoon, 'text-slate-500')}
                    </>
                  )}
                  {agendaSnoozedCount > 0 && (
                    <div className="px-4 pt-3 text-[11px] text-slate-500 flex items-center gap-2">
                      <Clock size={12} /> Đã hoãn sang mai: {agendaSnoozedCount} mục.
                      <button type="button" onClick={() => setAgendaMode('max')} className="text-blue-700 font-semibold hover:underline">Xem trên lịch</button>
                    </div>
                  )}
                </div>
                <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-[11px] text-slate-500">
                  <span>Bấm vào một mục để mở. Lịch chỉ hiện việc chưa xong.</span>
                  <button type="button" onClick={() => setAgendaMode('min')} className="px-3 py-1.5 rounded-lg bg-slate-800 text-white font-semibold">Đóng</button>
                </div>
              </div>
            </div>
          );
        }

        // ---- PHÓNG TO: LỊCH THÁNG ----
        const [yy, mm] = agendaMonth.split('-').map(Number);
        const first = new Date(yy, mm - 1, 1);
        const lead = (first.getDay() + 6) % 7; // tuần bắt đầu từ thứ Hai
        const daysInMonth = new Date(yy, mm, 0).getDate();
        const byDate = {};
        agendaItems.forEach(it => { (byDate[it.date] = byDate[it.date] || []).push(it); });
        const cells = [];
        for (let i = 0; i < lead; i++) cells.push(null);
        for (let d = 1; d <= daysInMonth; d++) cells.push(`${agendaMonth}-${pad2(d)}`);
        while (cells.length % 7) cells.push(null);
        const shiftMonth = (n) => {
          const dt = new Date(yy, mm - 1 + n, 1);
          setAgendaMonth(`${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}`);
        };
        const dayList = byDate[agendaDay] || [];
        const showOverdue = agendaDay === todayStr ? agendaItems.filter(it => it.bucket === 'overdue') : [];
        const chipCls = (it) => it.daysLeft < 0 ? 'bg-red-100 text-red-700' : it.type === 'contract' ? 'bg-violet-100 text-violet-800' : 'bg-amber-100 text-amber-800';
        const dotCls = (it) => it.daysLeft < 0 ? 'bg-red-500' : it.type === 'contract' ? 'bg-violet-500' : 'bg-amber-500';
        return (
          <div className="fixed inset-0 z-40 bg-slate-900/30 sm:p-4 print:hidden" onClick={() => setAgendaMode('min')}>
            <div className="bg-white w-full h-full sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
              <div className="px-2 sm:px-4 py-2.5 border-b border-slate-200 flex items-center gap-1 sm:gap-2">
                <Calendar size={20} className="hidden sm:block text-blue-600 shrink-0" />
                <button type="button" onClick={() => shiftMonth(-1)} className="p-1.5 rounded-lg hover:bg-slate-100" title="Tháng trước"><ChevronLeft size={18} /></button>
                <div className="text-sm sm:text-base font-bold text-slate-900 sm:min-w-[120px] text-center whitespace-nowrap">Tháng {mm}/{yy}</div>
                <button type="button" onClick={() => shiftMonth(1)} className="p-1.5 rounded-lg hover:bg-slate-100" title="Tháng sau"><ChevronRight size={18} /></button>
                <button type="button" onClick={() => { setAgendaMonth(todayStr.slice(0, 7)); setAgendaDay(todayStr); }} className="px-2 py-1 rounded-lg border border-slate-300 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap">Hôm nay</button>
                <div className="flex-1" />
                {scopeToggle}
                <button type="button" onClick={() => setAgendaMode('open')} className="p-2 rounded-lg hover:bg-slate-100 text-slate-600" title="Thu về bảng việc hôm nay"><Minimize2 size={18} /></button>
                <button type="button" onClick={() => setAgendaMode('min')} className="p-2 rounded-lg hover:bg-slate-100 text-slate-600" title="Thu nhỏ vào góc"><X size={18} /></button>
              </div>
              <div className="flex-1 overflow-y-auto lg:overflow-hidden lg:grid lg:grid-cols-[minmax(0,1fr)_340px]">
                <div className="p-2 sm:p-3 lg:overflow-y-auto">
                  <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-500 mb-1">
                    {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(w => <div key={w}>{w}</div>)}
                  </div>
                  <div className="grid grid-cols-7 gap-1">
                    {cells.map((ds, i) => {
                      if (!ds) return <div key={i} />;
                      const list = byDate[ds] || [];
                      const isToday = ds === todayStr;
                      const isSel = ds === agendaDay;
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setAgendaDay(ds)}
                          className={`min-h-[56px] sm:min-h-[92px] rounded-lg border p-1 text-left align-top flex flex-col ${isSel ? 'border-blue-500 ring-2 ring-blue-200' : 'border-slate-200 hover:border-slate-400'} ${isToday ? 'bg-blue-50' : 'bg-white'}`}
                        >
                          <span className={`text-[11px] font-bold ${isToday ? 'text-blue-700' : 'text-slate-600'}`}>{Number(ds.slice(8, 10))}</span>
                          <span className="hidden sm:flex flex-col gap-0.5 mt-0.5 w-full">
                            {list.slice(0, 3).map(it => (
                              <span key={it.key} className={`block truncate rounded px-1 text-[10px] font-semibold ${chipCls(it)}`}>{it.title}</span>
                            ))}
                            {list.length > 3 && <span className="text-[10px] text-slate-500">+{list.length - 3} mục</span>}
                          </span>
                          <span className="flex sm:hidden flex-wrap gap-0.5 mt-1">
                            {list.slice(0, 4).map(it => <span key={it.key} className={`w-1.5 h-1.5 rounded-full ${dotCls(it)}`} />)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap gap-3 px-1 pt-2 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-violet-500" /> Hợp đồng</span>
                    <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Việc</span>
                    <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-red-500" /> Quá hạn</span>
                  </div>
                </div>
                <div className="border-t lg:border-t-0 lg:border-l border-slate-200 lg:overflow-y-auto pb-4">
                  <div className="px-4 pt-3 pb-1 text-sm font-bold text-slate-800">{agendaDay === todayStr ? 'Hôm nay' : formatDate(agendaDay)}</div>
                  {showOverdue.length > 0 && (
                    <div>
                      <div className="px-4 pt-2 pb-1 text-[11px] font-bold uppercase tracking-wide text-red-600">Đã quá hạn · {showOverdue.length}</div>
                      {showOverdue.map(it => row(it))}
                    </div>
                  )}
                  {dayList.filter(it => it.bucket !== 'overdue' || agendaDay !== todayStr).length === 0 && showOverdue.length === 0 ? (
                    <div className="px-4 py-6 text-[12px] text-slate-500">Không có việc nào đến hạn ngày này.</div>
                  ) : (
                    dayList.filter(it => agendaDay !== todayStr || it.bucket !== 'overdue').map(it => row(it))
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ===== HỘP KẾT NỐI ZALO ===== */}
      {zaloModal.open && (() => {
        const info = zaloModal.info;
        const adm = zaloModal.admin;
        const isAdmin = currentUser?.role === 'ADMIN';
        const linkedIds = new Set((adm?.links || []).map(l => l.userId));
        return (
          <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" onClick={() => setZaloModal(prev => ({ ...prev, open: false }))}>
            <div className="bg-white w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl shadow-2xl text-sm" onClick={e => e.stopPropagation()}>
              <div className="px-5 py-3 border-b border-slate-200 flex items-center gap-2 bg-sky-50 sticky top-0">
                <MessageCircle size={18} className="text-sky-700" />
                <h3 className="font-bold text-slate-900 flex-1">Nhận thông báo qua Zalo</h3>
                <button onClick={() => setZaloModal(prev => ({ ...prev, open: false }))} className="p-1 rounded-lg hover:bg-sky-100 text-slate-500"><X size={18} /></button>
              </div>
              <div className="p-5 space-y-4">
                {zaloModal.loading && !info ? (
                  <div className="text-slate-500 flex items-center gap-2"><RefreshCw size={14} className="animate-spin" /> Đang tải…</div>
                ) : !info?.enabled ? (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-amber-900 text-[13px]">
                    Quản trị viên chưa cài Zalo bot cho phòng.{isAdmin ? ' Làm theo phần "Cài đặt bot" bên dưới.' : ''}
                  </div>
                ) : info.linked ? (
                  <div className="space-y-3">
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-emerald-900 text-[13px] flex items-start gap-2">
                      <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
                      <span>Đã kết nối với Zalo <strong>{info.displayName || ''}</strong>{info.linkedAt ? ` từ ${new Date(info.linkedAt).toLocaleDateString('vi-VN')}` : ''}.</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button onClick={handleZaloTest} disabled={zaloModal.busy} className="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white font-semibold inline-flex items-center gap-1.5"><Send size={14} /> Gửi tin thử</button>
                      <button onClick={() => handleZaloUnlink()} className="px-3 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 font-semibold text-slate-700">Ngắt kết nối</button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex gap-3">
                      <span className="shrink-0 w-6 h-6 rounded-full bg-sky-600 text-white text-xs font-bold flex items-center justify-center">1</span>
                      <div className="flex-1">
                        <div className="font-semibold text-slate-800">Mở bot SMART VẬT TƯ trên Zalo</div>
                        {info.botLink
                          ? <a href={info.botLink} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-semibold text-[13px]"><ExternalLink size={14} /> Mở Zalo bot</a>
                          : <div className="text-[12px] text-slate-500 mt-1">Hỏi Quản trị viên tên bot, tìm trên Zalo rồi bấm Quan tâm.</div>}
                      </div>
                    </div>
                    <div className="flex gap-3">
                      <span className="shrink-0 w-6 h-6 rounded-full bg-sky-600 text-white text-xs font-bold flex items-center justify-center">2</span>
                      <div className="flex-1">
                        <div className="font-semibold text-slate-800">Nhắn mã 6 số này cho bot</div>
                        {info.code ? (
                          <div className="mt-1.5 flex items-center gap-2">
                            <span className="font-mono text-2xl font-bold tracking-[0.3em] text-slate-900 bg-slate-100 rounded-xl px-3 py-1">{info.code}</span>
                            <button onClick={() => { try { navigator.clipboard.writeText(info.code); showToast('Đã chép mã.'); } catch (e) {} }} className="p-2 rounded-lg border border-slate-300 hover:bg-slate-50" title="Chép mã"><Copy size={14} /></button>
                          </div>
                        ) : (
                          <button onClick={handleZaloNewCode} disabled={zaloModal.busy} className="mt-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white font-semibold text-[13px]">Lấy mã</button>
                        )}
                        {info.code && (
                          <div className="text-[12px] text-slate-500 mt-1.5 flex items-center gap-1.5">
                            <RefreshCw size={12} className="animate-spin" /> Đang chờ bot xác nhận (trong vòng 5 phút). Mã hết hạn sau 30 phút.
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-[12px] text-slate-600 space-y-1">
                  <div className="font-semibold text-slate-700">Bạn sẽ nhận được:</div>
                  <div>• 7h30 sáng: việc và hợp đồng của mình đã quá hạn, đến hạn hôm nay, sắp đến hạn trong {AGENDA_SOON_DAYS} ngày (không có gì thì không gửi).</div>
                  <div>• Trong vòng 5 phút: khi được giao việc, khi có chỉ đạo giao ban và các thông báo khác trên web.</div>
                  <div>• Tin chỉ ghi số hợp đồng, tên việc và ngày hạn — không ghi giá trị.</div>
                </div>

                {isAdmin && (
                  <details className="rounded-xl border border-slate-200" open={!!zaloModal.adminOpen} onToggle={e => { const o = e.currentTarget.open; setZaloModal(prev => (prev.adminOpen === o ? prev : { ...prev, adminOpen: o })); }}>
                    <summary className="px-4 py-2.5 font-semibold text-slate-800 cursor-pointer">Cài đặt bot (Quản trị viên)</summary>
                    <div className="px-4 pb-4 space-y-3 text-[13px]">
                      <ol className="list-decimal pl-5 text-[12px] text-slate-600 space-y-0.5">
                        <li>Trên điện thoại, mở Zalo, tìm OA <strong>Zalo Bot Manager</strong>, chọn tạo bot. Zalo gửi <strong>Bot Token</strong> qua tin nhắn.</li>
                        <li>Dán Bot Token vào ô dưới, bấm Lưu. Dán link chia sẻ bot (dạng https://zalo.me/…) để mọi người mở nhanh.</li>
                        <li>Trong Google Apps Script: cập nhật mã mới, chạy lại hàm <strong>caiDat</strong> và triển khai phiên bản mới.</li>
                      </ol>
                      <div>
                        <label className="block text-slate-700 font-semibold mb-1">Bot Token {adm?.tokenSet ? <span className="text-emerald-700 font-normal">(đã lưu — nhập lại để thay)</span> : null}</label>
                        <div className="flex gap-2">
                          <input type="password" autoComplete="off" value={zaloModal.tokenInput} onChange={e => setZaloModal(prev => ({ ...prev, tokenInput: e.target.value }))} placeholder="Dán Bot Token" className="flex-1 bg-white border border-slate-300 rounded-xl px-3 py-2 font-mono" />
                          <button onClick={() => handleZaloSaveSetting('zalo_bot_token', zaloModal.tokenInput)} disabled={!zaloModal.tokenInput.trim()} className="px-3 py-2 rounded-xl bg-slate-800 disabled:opacity-40 text-white font-semibold">Lưu</button>
                        </div>
                        {adm?.tokenSet && <button onClick={() => handleZaloSaveSetting('zalo_bot_token', '')} className="mt-1 text-[11px] text-red-600 hover:underline">Xoá token (tắt thông báo Zalo)</button>}
                      </div>
                      <div>
                        <label className="block text-slate-700 font-semibold mb-1">Link bot</label>
                        <div className="flex gap-2">
                          <input type="url" value={zaloModal.linkInput} onChange={e => setZaloModal(prev => ({ ...prev, linkInput: e.target.value }))} placeholder="https://zalo.me/..." className="flex-1 bg-white border border-slate-300 rounded-xl px-3 py-2" />
                          <button onClick={() => handleZaloSaveSetting('zalo_bot_link', zaloModal.linkInput)} className="px-3 py-2 rounded-xl bg-slate-800 text-white font-semibold">Lưu</button>
                        </div>
                      </div>
                      {!appConfig?.driveScriptUrl && (
                        <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[12px] text-amber-900">Chưa kết nối Google Apps Script (mục Sao lưu &amp; Khôi phục). Zalo chỉ chạy được sau khi kết nối.</div>
                      )}
                      <div>
                        <div className="font-semibold text-slate-700 mb-1">Ai đã kết nối</div>
                        <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                          {users.map(u => (
                            <div key={u.id} className="px-3 py-2 flex items-center gap-2 text-[12px]">
                              <span className="flex-1 text-slate-800">{u.fullName}</span>
                              {linkedIds.has(u.id) ? (
                                <>
                                  <span className="text-emerald-700 font-semibold">Đã kết nối</span>
                                  {u.id !== currentUser?.id && <button onClick={() => handleZaloUnlink(u.id)} className="text-red-600 hover:underline">Ngắt</button>}
                                </>
                              ) : <span className="text-slate-400">Chưa</span>}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </details>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* TOAST NOTIFICATION */}
      {toast && (
        <div className={`fixed ${currentUser && canSeeAgenda && agendaMode === 'min' ? 'bottom-20' : 'bottom-4'} right-4 z-50 flex items-center gap-2 bg-white border border-slate-200 text-slate-800 font-medium px-4 py-2.5 rounded-xl shadow-xl text-xs animate-bounce`}>
          <span className={`w-2.5 h-2.5 rounded-full ${toast.type === 'error' ? 'bg-red-500' : toast.type === 'info' ? 'bg-blue-500' : 'bg-emerald-500'}`} />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}