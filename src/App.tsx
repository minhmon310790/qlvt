// @ts-nocheck
import React, { useState, useMemo, useEffect } from 'react';
import { 
  Home, FileText, Users, Search, Plus, Eye, EyeOff, Edit, Trash2, KeyRound,
  FileDown, CheckCircle2, AlertCircle, Clock, CheckSquare, 
  ChevronLeft, FileDigit, ArrowDownToLine, 
  X, ShieldAlert, Printer, Filter, ArrowUpDown, FolderCheck,
  ShoppingBag, History, Calendar, ClipboardList, Bell, Send, Check, RotateCcw, RefreshCw, Paperclip,
  LogOut, Sparkles, Lock, UserCheck
} from 'lucide-react';

// --- UTILITIES ---
const getToday = () => new Date().toISOString().split('T')[0];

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
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
};

const diffDays = (date1Str, date2Str) => {
  const d1 = new Date(date1Str);
  const d2 = new Date(date2Str);
  d1.setHours(0, 0, 0, 0);
  d2.setHours(0, 0, 0, 0);
  return Math.floor((d1 - d2) / (1000 * 60 * 60 * 24));
};

// --- ORDER STAGE & VALIDATION ENGINE ---
const calculateOrderStage = (order) => {
  if (order.contractNumber || order.contractDate) {
    return { key: 'CONTRACTED', step: 7, label: 'Đã ký Hợp đồng', color: 'bg-purple-500/15 text-purple-400 border-purple-500/30', icon: '🟣' };
  }
  if (order.supplierDecisionNumber || order.supplierDecisionDate) {
    return { key: 'SUPPLIER_SELECTED', step: 6, label: 'Đã có QĐ LC NCC', color: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30', icon: '🟢' };
  }
  if (order.openingDate) {
    return { key: 'OPENED', step: 5, label: 'Đã mở thầu/chào giá', color: 'bg-teal-500/15 text-teal-400 border-teal-500/30', icon: '🟢' };
  }
  if (order.invitationNumber || order.invitationDate) {
    return { key: 'INVITED', step: 4, label: 'Đã phát hành Thư mời', color: 'bg-blue-500/15 text-blue-400 border-blue-500/30', icon: '🔵' };
  }
  if (order.decisionNumber || order.decisionDate) {
    return { key: 'DECISION_MADE', step: 3, label: 'Đã có Quyết định', color: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30', icon: '🔵' };
  }
  if (order.estimateDate) {
    return { key: 'ESTIMATED', step: 2, label: 'Đã lập Dự toán', color: 'bg-amber-500/15 text-amber-400 border-amber-500/30', icon: '🟡' };
  }
  if (order.tmtkDate || order.tmtkExpiryDate) {
    return { key: 'TMTK', step: 1, label: 'Đang làm TMTK', color: 'bg-orange-500/15 text-orange-400 border-orange-500/30', icon: '🟠' };
  }
  return { key: 'NEW', step: 0, label: 'Mới tiếp nhận (CV/ĐH)', color: 'bg-slate-500/15 text-slate-300 border-slate-500/30', icon: '⚪' };
};

const validateOrderData = (data, allOrders) => {
  const errors = {};
  const trimDec = (data.decisionNumber || '').trim().toLowerCase();
  const trimInv = (data.invitationNumber || '').trim().toLowerCase();

  // 1. Kiểm tra trùng lặp Số Quyết định & Số Thư mời trên toàn hệ thống
  if (trimDec) {
    const dupDec = allOrders.find(o => o.id !== data.id && (o.decisionNumber || '').trim().toLowerCase() === trimDec);
    if (dupDec) {
      errors.decisionNumber = 'Số Quyết định này đã tồn tại ở đơn hàng khác!';
    }
  }

  if (trimInv) {
    const dupInv = allOrders.find(o => o.id !== data.id && (o.invitationNumber || '').trim().toLowerCase() === trimInv);
    if (dupInv) {
      errors.invitationNumber = 'Số Thư mời này đã tồn tại ở đơn hàng khác!';
    }
  }

  // 2. Kiểm tra trình tự ngày tháng (so sánh ngày lịch, không tính giờ phút)
  // Ngày Thư mời >= Ngày Quyết định >= Ngày Dự toán >= Ngày hết hạn TMTK > Ngày TMTK ít nhất 2 ngày >= Ngày đơn hàng >= Ngày CV
  if (data.orderDate && data.cvDate && diffDays(data.orderDate, data.cvDate) < 0) {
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

  if (data.invitationDate && data.decisionDate && diffDays(data.invitationDate, data.decisionDate) < 0) {
    errors.invitationDate = 'Ngày Thư mời phải lớn hơn hoặc bằng Ngày Quyết định.';
  }

  return errors;
};

// --- CORE STATUS ENGINE ---
const calculateStatus = (contract) => {
  const today = getToday();
  const totalValue = Number(contract.totalValue) || 0;
  const imports = [...(contract.imports || [])].sort((a, b) => new Date(a.date) - new Date(b.date));
  const totalImport = imports.reduce((sum, imp) => sum + Number(imp.value || 0), 0);

  // 1. Đã quyết toán (Ưu tiên 1)
  if (contract.settlement && contract.settlement.date) {
    return {
      key: 'SETTLED',
      label: 'Đã quyết toán',
      color: 'bg-purple-500/15 text-purple-400 border-purple-500/30',
      dot: 'bg-purple-400',
      icon: '🟣'
    };
  }

  // 2. Cần quyết toán (Ưu tiên 2: Nhập >= 100% giá trị HĐ & chưa giao hồ sơ)
  if (totalValue > 0 && totalImport >= totalValue) {
    let runningTotal = 0;
    let dateReached100 = today;
    for (const imp of imports) {
      runningTotal += Number(imp.value || 0);
      if (runningTotal >= totalValue) {
        dateReached100 = imp.date;
        break;
      }
    }
    const delayDays = Math.max(0, diffDays(today, dateReached100));
    return {
      key: 'NEED_SETTLEMENT',
      label: `Cần quyết toán (${delayDays} ngày)`,
      color: 'bg-red-500/15 text-red-400 border-red-500/30',
      dot: 'bg-red-400',
      icon: '🔴'
    };
  }

  // 3. Cần thanh lý (Ưu tiên 3: Nhập < 100% giá trị HĐ, quá hạn & chưa giao hồ sơ)
  if (contract.expiresAt && diffDays(today, contract.expiresAt) > 0) {
    const overdueDays = diffDays(today, contract.expiresAt);
    return {
      key: 'NEED_LIQUIDATION',
      label: `Cần thanh lý (${overdueDays} ngày)`,
      color: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30',
      dot: 'bg-yellow-400',
      icon: '🟡'
    };
  }

  // 4. Sắp hết hạn (Ưu tiên 4: Còn <= 30 ngày đến hạn & chưa giao hồ sơ)
  if (contract.expiresAt) {
    const daysLeft = diffDays(contract.expiresAt, today);
    if (daysLeft >= 0 && daysLeft <= 30) {
      return {
        key: 'EXPIRING_SOON',
        label: `Sắp hết hạn (còn ${daysLeft} ngày)`,
        color: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
        dot: 'bg-orange-400',
        icon: '🟠'
      };
    }
  }

  // 5. Đang thực hiện (Mặc định)
  return {
    key: 'IN_PROGRESS',
    label: 'Đang thực hiện',
    color: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    dot: 'bg-emerald-400',
    icon: '🟢'
  };
};

// --- TASK STATUS ENGINE ---
const TASK_STATUS_META = {
  NEW: { label: 'Mới giao', color: 'bg-sky-500/15 text-sky-400 border-sky-500/30', icon: '🆕' },
  ACCEPTED: { label: 'Đã nhận', color: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30', icon: '📥' },
  IN_PROGRESS: { label: 'Đang thực hiện', color: 'bg-blue-500/15 text-blue-400 border-blue-500/30', icon: '⚙️' },
  PENDING_APPROVAL: { label: 'Chờ duyệt', color: 'bg-amber-500/15 text-amber-400 border-amber-500/30', icon: '⏳' },
  REVISION_REQUESTED: { label: 'Yêu cầu làm lại', color: 'bg-orange-500/15 text-orange-400 border-orange-500/30', icon: '↩️' },
  APPROVED: { label: 'Đã duyệt', color: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30', icon: '✅' },
  OVERDUE: { label: 'Quá hạn', color: 'bg-red-500/15 text-red-400 border-red-500/30', icon: '🚨' },
  TRANSFERRED: { label: 'Đã chuyển giao', color: 'bg-slate-500/15 text-slate-400 border-slate-500/30', icon: '🔁' },
  COMPLETED: { label: 'Hoàn thành', color: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30', icon: '🏆' }
};

const getEffectiveSubtaskStatus = (subtask, dueDate) => {
  if (!subtask) return 'NEW';
  if (subtask.status === 'TRANSFERRED' || subtask.status === 'APPROVED') return subtask.status;
  const today = getToday();
  if (dueDate && diffDays(today, dueDate) > 0) {
    return 'OVERDUE';
  }
  return subtask.status || 'NEW';
};

const getEffectiveTaskStatus = (task) => {
  const activeSubtasks = (task.subtasks || []).filter(st => st.status !== 'TRANSFERRED');
  if (activeSubtasks.length === 0) return 'TRANSFERRED';
  const effectiveStatuses = activeSubtasks.map(st => getEffectiveSubtaskStatus(st, task.dueDate));
  if (effectiveStatuses.every(s => s === 'APPROVED')) return 'COMPLETED';
  if (effectiveStatuses.includes('OVERDUE')) return 'OVERDUE';
  if (effectiveStatuses.includes('PENDING_APPROVAL')) return 'PENDING_APPROVAL';
  if (effectiveStatuses.includes('REVISION_REQUESTED')) return 'REVISION_REQUESTED';
  if (effectiveStatuses.includes('IN_PROGRESS')) return 'IN_PROGRESS';
  if (effectiveStatuses.includes('ACCEPTED')) return 'ACCEPTED';
  return 'NEW';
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

  useEffect(() => {
    try { localStorage.setItem('qlhd_contracts_v1', JSON.stringify(contracts)); } catch (e) {}
  }, [contracts]);

  useEffect(() => {
    try { localStorage.setItem('qlhd_orders_v1', JSON.stringify(orders)); } catch (e) {}
  }, [orders]);

  useEffect(() => {
    try { localStorage.setItem('qlhd_tasks_v1', JSON.stringify(tasks)); } catch (e) {}
  }, [tasks]);

  useEffect(() => {
    try { localStorage.setItem('qlhd_notifications_v1', JSON.stringify(notifications)); } catch (e) {}
  }, [notifications]);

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
  const [importModal, setImportModal] = useState({ open: false, data: null });
  const [settlementModal, setSettlementModal] = useState({ open: false, data: null });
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

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    try {
      localStorage.setItem('qlhd_users_v1', JSON.stringify(users));
    } catch (e) {}
  }, [users]);

  useEffect(() => {
    try {
      if (currentUser) {
        localStorage.setItem('smart_vattu_session_v1', JSON.stringify(currentUser));
      } else {
        localStorage.removeItem('smart_vattu_session_v1');
      }
    } catch (e) {}
  }, [currentUser]);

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

    // Browser Push Notification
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
        status: 'NEW',
        completedDate: '',
        resultNote: '',
        fileName: '',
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

  const handleAcceptSubtask = (taskId, subtaskId) => {
    const nowStr = new Date().toLocaleString('vi-VN');
    setTasks(prev => prev.map(t => {
      if (t.id !== taskId) return t;
      return {
        ...t,
        subtasks: t.subtasks.map(st => st.id === subtaskId ? { ...st, status: 'ACCEPTED', updatedAt: nowStr } : st),
        history: [{ id: 'h-' + Date.now(), at: nowStr, actor: currentUser.fullName, action: 'Đã tiếp nhận công việc' }, ...t.history]
      };
    }));
    showToast('Đã tiếp nhận công việc!');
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
        status: 'NEW',
        completedDate: '',
        resultNote: '',
        fileName: '',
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
      NEW: 0,
      IN_PROGRESS: 0,
      PENDING_APPROVAL: 0,
      REVISION_REQUESTED: 0,
      OVERDUE: 0,
      COMPLETED: 0
    };
    tasks.forEach(t => {
      const st = getEffectiveTaskStatus(t);
      if (st === 'NEW' || st === 'ACCEPTED') res.NEW++;
      else if (res[st] !== undefined) res[st]++;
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
        if (taskStatusFilter === 'NEW' && !['NEW', 'ACCEPTED'].includes(st)) return false;
        if (taskStatusFilter !== 'NEW' && st !== taskStatusFilter) return false;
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
  const stats = useMemo(() => {
    const res = {
      ALL: contracts.length,
      IN_PROGRESS: 0,
      NEED_SETTLEMENT: 0,
      NEED_LIQUIDATION: 0,
      EXPIRING_SOON: 0,
      SETTLED: 0
    };
    contracts.forEach(c => {
      const st = calculateStatus(c).key;
      if (res[st] !== undefined) res[st]++;
    });
    return res;
  }, [contracts]);

  const filteredContracts = useMemo(() => {
    let result = contracts.filter(c => {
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
        valA = Number(valA) || 0;
        valB = Number(valB) || 0;
      }
      if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
      if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });

    return result;
  }, [contracts, statusFilter, searchQuery, sortConfig]);

  const paginatedContracts = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredContracts.slice(start, start + itemsPerPage);
  }, [filteredContracts, currentPage]);

  const totalPages = Math.max(1, Math.ceil(filteredContracts.length / itemsPerPage));
  const activeContract = useMemo(() => contracts.find(c => c.id === activeContractId), [contracts, activeContractId]);

  // --- COMPUTED METRICS: ORDERS (PHÂN QUYỀN & LỌC) ---
  const visibleOrders = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'ADMIN') return orders;
    // Tài khoản nhân viên chỉ được xem dữ liệu của mình tạo
    return orders.filter(o => o.createdBy === currentUser.id);
  }, [orders, currentUser]);

  const filteredOrders = useMemo(() => {
    let res = visibleOrders.filter(o => {
      const stage = calculateOrderStage(o).key;
      const matchStage = orderStageFilter === 'ALL' || stage === orderStageFilter;
      const q = orderSearchQuery.toLowerCase().trim();
      const matchSearch = !q || 
        (o.orderNumber || '').toLowerCase().includes(q) ||
        (o.cvNumber || '').toLowerCase().includes(q) ||
        (o.decisionNumber || '').toLowerCase().includes(q) ||
        (o.invitationNumber || '').toLowerCase().includes(q);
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

  // Permission Checker
  const canEditContract = (contract) => {
    if (!currentUser || !contract) return false;
    if (currentUser.role === 'ADMIN') return true;
    return contract.createdBy === currentUser.id || contract.assignedTo === currentUser.id;
  };

  // --- CRUD HANDLERS: CONTRACT ---
  const handleSaveContract = (formData) => {
    const assignedUser = users.find(u => u.id === formData.assignedTo);
    const contractPayload = {
      ...formData,
      manager: assignedUser ? assignedUser.fullName : (formData.manager || '')
    };

    if (formData.id) {
      setContracts(prev => prev.map(c => c.id === formData.id ? { ...c, ...contractPayload } : c));
      showToast('Cập nhật hợp đồng thành công!');
    } else {
      const newContract = {
        ...contractPayload,
        id: 'hd-' + Date.now(),
        createdBy: currentUser.id,
        imports: [],
        settlement: null
      };
      setContracts(prev => [newContract, ...prev]);
      showToast('Thêm hợp đồng mới thành công!');
    }
    setContractModal({ open: false, data: null });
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

  // --- CRUD HANDLERS: IMPORTS ---
  const handleSaveImport = (importData) => {
    setContracts(prev => prev.map(c => {
      if (c.id !== activeContractId) return c;
      const existingImports = c.imports || [];
      let updatedImports;
      if (importData.id) {
        updatedImports = existingImports.map(imp => imp.id === importData.id ? importData : imp);
      } else {
        updatedImports = [...existingImports, { ...importData, id: 'imp-' + Date.now() }];
      }
      return { ...c, imports: updatedImports };
    }));
    setImportModal({ open: false, data: null });
    showToast(importData.id ? 'Đã cập nhật đợt nhập!' : 'Đã thêm đợt nhập vật tư!');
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

  // --- EXPORT CSV (EXCEL) ---
  const handleExportExcel = () => {
    if (filteredContracts.length === 0) {
      showToast('Không có dữ liệu hợp đồng để xuất!', 'error');
      return;
    }
    const headers = ['STT', 'Số hợp đồng', 'Tên hợp đồng', 'Đối tác', 'Ngày ký', 'Ngày hết hạn', 'Giá trị HĐ', 'Đã nhập', 'Còn lại', 'Trạng thái'];
    const rows = filteredContracts.map((c, i) => {
      const totalImp = (c.imports || []).reduce((s, item) => s + Number(item.value || 0), 0);
      const rem = Math.max(0, Number(c.totalValue || 0) - totalImp);
      const st = calculateStatus(c).label;
      return [
        i + 1,
        `"${c.code}"`,
        `"${c.name.replace(/"/g, '""')}"`,
        `"${c.partner.replace(/"/g, '""')}"`,
        formatDate(c.signedAt),
        formatDate(c.expiresAt),
        c.totalValue,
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
    // Kiểm tra lại toàn bộ điều kiện trùng lặp và trình tự ngày tháng ở Backend trước khi lưu
    const backendErrors = validateOrderData(formData, orders);
    if (Object.keys(backendErrors).length > 0) {
      setOrderModal(prev => ({ ...prev, errors: backendErrors }));
      showToast('Dữ liệu đơn hàng không hợp lệ, vui lòng kiểm tra lại các cảnh báo!', 'error');
      return;
    }

    const nowStr = new Date().toLocaleString('vi-VN');
    const fieldLabels = {
      cvNumber: 'Số CV', cvDate: 'Ngày CV', deliveryDate: 'Ngày hết hạn giao hàng',
      orderNumber: 'Số đơn hàng', orderDate: 'Ngày đơn hàng', tmtkDate: 'Ngày TMTK',
      tmtkExpiryDate: 'Ngày hết hạn TMTK', estimateDate: 'Ngày Dự toán',
      decisionNumber: 'Số Quyết định', decisionDate: 'Ngày Quyết định',
      invitationNumber: 'Số Thư mời', invitationDate: 'Ngày Thư mời',
      openingDate: 'Ngày mở', supplierDecisionNumber: 'Số QĐ LC NCC',
      supplierDecisionDate: 'Ngày QĐ LC NCC', contractDate: 'Ngày Hợp đồng',
      contractNumber: 'Số Hợp đồng'
    };

    if (formData.id) {
      setOrders(prev => prev.map(existing => {
        if (existing.id !== formData.id) return existing;
        const changes = [];
        Object.keys(fieldLabels).forEach(key => {
          if ((existing[key] || '') !== (formData[key] || '')) {
            changes.push(`${fieldLabels[key]}: "${existing[key] || 'Trống'}" → "${formData[key] || 'Trống'}"`);
          }
        });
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
          ...formData,
          updatedAt: nowStr,
          history: [newHistoryEntry, ...(existing.history || [])]
        };
      }));
      showToast('Cập nhật tiến độ đơn hàng thành công!');
    } else {
      const newOrder = {
        ...formData,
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
          details: `Khởi tạo đơn hàng số ${formData.orderNumber || '(Chưa nhập số)'}`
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

  const openOrderFormModal = (orderData = null) => {
    const initialData = orderData || {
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
      invitationNumber: '',
      invitationDate: '',
      openingDate: '',
      supplierDecisionNumber: '',
      supplierDecisionDate: '',
      contractDate: '',
      contractNumber: ''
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

  const dailyFunnyWish = useMemo(() => getDailyFunnyWish(users), [users]);
  const vietnameseDateText = useMemo(() => getVietnameseFullDate(), []);

  // --- LOGIN SCREEN ---
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 relative overflow-hidden">
        {/* Ambient Glow Background */}
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-blue-600/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-emerald-600/15 rounded-full blur-3xl pointer-events-none" />

        <div className="w-full max-w-md bg-slate-900/90 backdrop-blur-xl border border-slate-800 rounded-3xl shadow-2xl p-6 sm:p-8 space-y-6 relative z-10">
          <div className="text-center space-y-2">
            <div className="w-16 h-16 mx-auto flex items-center justify-center drop-shadow-[0_4px_12px_rgba(37,99,235,0.4)]">
              <CaoSonLogo className="w-16 h-16" />
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight bg-gradient-to-r from-blue-400 via-sky-300 to-emerald-400 bg-clip-text text-transparent">
              SMART VẬT TƯ
            </h1>
            <p className="text-xs text-slate-400">
              {vietnameseDateText} • {nowClock}
            </p>
            <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-300">
              <Sparkles size={13} className="text-amber-400 shrink-0" />
              <span>Chúc bạn một ngày làm việc vui vẻ, hiệu quả!</span>
            </div>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block text-slate-300 font-medium mb-1.5">Tên đăng nhập</label>
              <div className="relative">
                <UserCheck size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  required
                  type="text"
                  autoFocus
                  placeholder="Nhập tên tài khoản (VD: admin)"
                  value={loginForm.username}
                  onChange={(e) => { setLoginForm({ ...loginForm, username: e.target.value }); setLoginError(''); }}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-3.5 py-2.5 text-slate-100 font-mono focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1.5">Mật khẩu</label>
              <div className="relative">
                <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  required
                  type={loginShowPass ? 'text' : 'password'}
                  placeholder="Nhập mật khẩu"
                  value={loginForm.password}
                  onChange={(e) => { setLoginForm({ ...loginForm, password: e.target.value }); setLoginError(''); }}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-10 py-2.5 text-slate-100 font-mono focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setLoginShowPass(!loginShowPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                >
                  {loginShowPass ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {loginError && (
              <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-[11px] text-center">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold text-xs shadow-lg shadow-blue-600/25 transition-all active:scale-[0.99]"
            >
              Đăng nhập hệ thống
            </button>
          </form>

          <div className="pt-3 border-t border-slate-800/80 text-center text-[11px] text-slate-500">
            Hệ thống Quản lý Đơn hàng, Hợp đồng &amp; Giao việc Vật tư
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 font-sans overflow-hidden select-none sm:select-auto">
      {/* SIDEBAR THU GỌN */}
      <aside className="w-16 md:w-56 bg-slate-900/95 border-r border-slate-800 flex flex-col justify-between shrink-0 transition-all print:hidden">
        <div>
          <div className="h-14 flex items-center justify-center md:justify-start md:px-4 border-b border-slate-800 gap-2.5 bg-gradient-to-r from-blue-950/40 to-transparent">
            <div className="w-9 h-9 flex items-center justify-center shrink-0 drop-shadow">
              <CaoSonLogo className="w-9 h-9" />
            </div>
            <div className="hidden md:block overflow-hidden">
              <span className="font-extrabold text-sm tracking-tight block truncate bg-gradient-to-r from-blue-300 to-emerald-300 bg-clip-text text-transparent">
                SMART VẬT TƯ
              </span>
              <span className="text-[10px] text-slate-500 block truncate">Quản lý &amp; Điều hành</span>
            </div>
          </div>

          <nav className="p-2 space-y-1">
            <button
              onClick={() => setView('dashboard')}
              className={`w-full flex items-center justify-center md:justify-start gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors ${
                view === 'dashboard' ? 'bg-blue-600/15 text-blue-400 border border-blue-500/25' : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
              }`}
            >
              <Home size={16} className="shrink-0" />
              <span className="hidden md:inline truncate">Tổng quan</span>
            </button>

            <button
              onClick={() => setView('orders')}
              className={`w-full flex items-center justify-center md:justify-start gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors ${
                view === 'orders' || view === 'order_detail' ? 'bg-blue-600/15 text-blue-400 border border-blue-500/25' : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
              }`}
            >
              <ShoppingBag size={16} className="shrink-0" />
              <span className="hidden md:inline truncate">Đơn hàng ({visibleOrders.length})</span>
            </button>

            <button
              onClick={() => setView('list')}
              className={`w-full flex items-center justify-center md:justify-start gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors ${
                view === 'list' || view === 'detail' ? 'bg-blue-600/15 text-blue-400 border border-blue-500/25' : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
              }`}
            >
              <FileText size={16} className="shrink-0" />
              <span className="hidden md:inline truncate">Hợp đồng ({contracts.length})</span>
            </button>

            <button
              onClick={() => { setActiveTaskId(null); setView('tasks'); }}
              className={`w-full flex items-center justify-center md:justify-start gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors ${
                view === 'tasks' ? 'bg-blue-600/15 text-blue-400 border border-blue-500/25' : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
              }`}
            >
              <ClipboardList size={16} className="shrink-0" />
              <span className="hidden md:inline truncate">Giao việc ({tasks.length})</span>
            </button>

            {currentUser?.role === 'ADMIN' && (
              <button
                onClick={() => setView('users')}
                className={`w-full flex items-center justify-center md:justify-start gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors ${
                  view === 'users' ? 'bg-blue-600/15 text-blue-400 border border-blue-500/25' : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                }`}
              >
                <Users size={16} className="shrink-0" />
                <span className="hidden md:inline truncate">Tài khoản</span>
              </button>
            )}
          </nav>
        </div>

        {/* User Profile & Logout */}
        <div className="p-2 border-t border-slate-800 space-y-1.5">
          <div className="p-2 rounded-xl bg-slate-800/50 border border-slate-700/50 flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-emerald-500/30 to-blue-500/30 text-emerald-300 border border-emerald-500/30 flex items-center justify-center text-xs font-bold shrink-0">
              {currentUser?.username?.charAt(0).toUpperCase()}
            </div>
            <div className="hidden md:block overflow-hidden flex-1">
              <div className="text-xs font-semibold text-slate-200 truncate">{currentUser?.fullName}</div>
              <div className="text-[10px] text-slate-400 truncate font-mono">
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
              className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 text-[11px] text-slate-300 hover:text-amber-400 transition-colors"
              title="Đổi mật khẩu cá nhân"
            >
              <KeyRound size={13} className="shrink-0 text-amber-400" />
              <span className="hidden md:inline truncate">Đổi MK</span>
            </button>

            <button
              onClick={handleLogout}
              className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-[11px] text-red-400 transition-colors"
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
        <header className="h-14 bg-slate-900/80 backdrop-blur-md border-b border-slate-800 px-4 flex items-center justify-between shrink-0 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-sm font-semibold text-slate-100 truncate">
              {view === 'dashboard' && 'Bảng điều khiển Tổng quan'}
              {view === 'list' && 'Danh sách Hợp đồng Mua sắm'}
              {view === 'detail' && 'Chi tiết Hợp đồng'}
              {view === 'orders' && 'Theo dõi Tiến độ Đơn hàng'}
              {view === 'order_detail' && 'Chi tiết Tiến độ Đơn hàng'}
              {view === 'tasks' && 'Quản lý Giao việc & Tiến độ'}
              {view === 'users' && 'Phân quyền & Tài khoản'}
            </h1>
            <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-800/80 border border-slate-700/60 text-[11px] text-slate-300 shrink-0">
              <Calendar size={12} className="text-blue-400" />
              <span>{vietnameseDateText} • {nowClock}</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Chuông thông báo */}
            <div className="relative">
              <button
                onClick={() => setNotifOpen(!notifOpen)}
                className="relative p-2 rounded-xl bg-slate-800/70 hover:bg-slate-800 text-slate-300 border border-slate-700/60"
                title="Thông báo hệ thống"
              >
                <Bell size={16} />
                {unreadNotifCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadNotifCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl z-50 overflow-hidden">
                  <div className="px-3.5 py-2.5 border-b border-slate-800 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-200">Thông báo ({unreadNotifCount} mới)</span>
                    {unreadNotifCount > 0 && (
                      <button
                        onClick={() => setNotifications(prev => prev.map(n => n.userId === currentUser?.id ? { ...n, read: true } : n))}
                        className="text-[11px] text-blue-400 hover:underline"
                      >
                        Đánh dấu đã đọc
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/70">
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
                          className={`p-3 text-xs cursor-pointer hover:bg-slate-800/60 ${!n.read ? 'bg-blue-500/5' : ''}`}
                        >
                          <div className="font-semibold text-slate-200">{n.title}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{n.body}</div>
                          <div className="text-[10px] text-slate-500 mt-1">{n.createdAt}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {view === 'tasks' ? (
              currentUser?.role === 'ADMIN' && (
                <button
                  onClick={() => setTaskModal({
                    open: true,
                    data: { title: '', description: '', startDate: getToday(), dueDate: getToday(), assigneeIds: [] }
                  })}
                  className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium px-3 py-2 rounded-xl shadow-lg shadow-emerald-600/20 transition-all active:scale-95"
                >
                  <Plus size={15} />
                  <span>Giao việc</span>
                </button>
              )
            ) : (view === 'orders' || view === 'order_detail') ? (
              <button
                onClick={() => openOrderFormModal()}
                className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium px-3 py-2 rounded-xl shadow-lg shadow-emerald-600/20 transition-all active:scale-95"
              >
                <Plus size={15} />
                <span>Thêm đơn hàng</span>
              </button>
            ) : view !== 'dashboard' ? (
              <button
                onClick={() => setContractModal({
                  open: true,
                  data: {
                    code: '',
                    name: '',
                    partner: '',
                    signedAt: getToday(),
                    expiresAt: getToday(),
                    totalValue: '',
                    assignedTo: currentUser?.id || '',
                    manager: currentUser?.fullName || '',
                    note: '',
                    fileName: ''
                  }
                })}
                className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium px-3 py-2 rounded-xl shadow-lg shadow-blue-600/20 transition-all active:scale-95"
              >
                <Plus size={15} />
                <span>Thêm hợp đồng</span>
              </button>
            ) : null}
          </div>
        </header>

        {/* WORKSPACE */}
        <main className="flex-1 overflow-auto p-3 md:p-4">
          {/* BANNER CHÀO MỪNG, NGÀY THÁNG THỰC TẾ & LỜI CHÚC HÀI HƯỚC MỖI NGÀY */}
          <div className="max-w-7xl mx-auto mb-4 bg-gradient-to-r from-blue-950/70 via-slate-900 to-emerald-950/60 border border-blue-500/25 rounded-2xl p-3.5 sm:p-4 shadow-lg print:hidden">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-extrabold tracking-wide px-2.5 py-0.5 rounded-lg bg-blue-600/20 text-blue-300 border border-blue-500/30">
                    SMART VẬT TƯ
                  </span>
                  <span className="text-xs text-slate-300 font-medium flex items-center gap-1">
                    <Calendar size={13} className="text-emerald-400" />
                    {vietnameseDateText} ({nowClock})
                  </span>
                </div>
                <p className="text-xs sm:text-sm font-medium text-slate-100">
                  Xin chào <span className="text-blue-300 font-semibold">{currentUser.fullName}</span>! Chúc bạn một ngày làm việc vui vẻ, tràn đầy năng lượng và hiệu quả!
                </p>
              </div>

              <div className="bg-slate-950/70 border border-amber-500/25 rounded-xl px-3.5 py-2.5 flex items-start gap-2.5 lg:max-w-xl">
                <Sparkles size={16} className="text-amber-400 shrink-0 mt-0.5 animate-pulse" />
                <div className="text-xs leading-relaxed">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block">
                    Góc vui vẻ hôm nay
                  </span>
                  <span className="text-slate-200">{dailyFunnyWish}</span>
                </div>
              </div>
            </div>
          </div>

          {/* VIEW 1: DASHBOARD (6 THẺ THỐNG KÊ HỢP ĐỒNG & TỔNG QUAN GIAO VIỆC) */}
          {view === 'dashboard' && (
            <div className="space-y-5 max-w-7xl mx-auto pb-6">
              {/* PHẦN 1: TỔNG QUAN HỢP ĐỒNG */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <FileText size={14} className="text-blue-400" />
                    <span>Tổng quan Hợp đồng Mua sắm</span>
                  </h2>
                  <button onClick={() => { setStatusFilter('ALL'); setView('list'); }} className="text-xs text-blue-400 hover:underline">
                    Vào danh sách hợp đồng →
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {[
                    { key: 'ALL', title: 'Tổng số hợp đồng', count: stats.ALL, color: 'text-blue-400', bg: 'bg-blue-500/10 border-blue-500/20', icon: FileText },
                    { key: 'IN_PROGRESS', title: 'Đang thực hiện', count: stats.IN_PROGRESS, color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20', icon: CheckCircle2 },
                    { key: 'NEED_SETTLEMENT', title: 'Cần quyết toán', count: stats.NEED_SETTLEMENT, color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/20', icon: AlertCircle },
                    { key: 'NEED_LIQUIDATION', title: 'Cần thanh lý', count: stats.NEED_LIQUIDATION, color: 'text-yellow-400', bg: 'bg-yellow-500/10 border-yellow-500/20', icon: ShieldAlert },
                    { key: 'EXPIRING_SOON', title: 'Sắp hết hạn', count: stats.EXPIRING_SOON, color: 'text-orange-400', bg: 'bg-orange-500/10 border-orange-500/20', icon: Clock },
                    { key: 'SETTLED', title: 'Đã quyết toán', count: stats.SETTLED, color: 'text-purple-400', bg: 'bg-purple-500/10 border-purple-500/20', icon: CheckSquare },
                  ].map((card) => {
                    const IconComp = card.icon;
                    return (
                      <div
                        key={card.key}
                        onClick={() => { setStatusFilter(card.key); setCurrentPage(1); setView('list'); }}
                        className="bg-slate-900 hover:bg-slate-800/80 border border-slate-800 hover:border-slate-700 rounded-xl p-3.5 flex items-center justify-between cursor-pointer transition-all group"
                      >
                        <div>
                          <p className="text-xs font-medium text-slate-400 group-hover:text-slate-300">{card.title}</p>
                          <p className={`text-xl font-bold mt-1 ${card.color}`}>{card.count}</p>
                        </div>
                        <div className={`w-9 h-9 rounded-xl border flex items-center justify-center ${card.bg} ${card.color}`}>
                          <IconComp size={18} />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Quick Preview of Urgent Contracts */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Hợp đồng cần lưu ý gần đây</h3>
                    <button onClick={() => setView('list')} className="text-xs text-blue-400 hover:underline">Xem tất cả →</button>
                  </div>
                  <div className="space-y-2">
                    {contracts
                      .filter(c => ['NEED_SETTLEMENT', 'NEED_LIQUIDATION', 'EXPIRING_SOON'].includes(calculateStatus(c).key))
                      .slice(0, 5)
                      .map(c => {
                        const st = calculateStatus(c);
                        return (
                          <div
                            key={c.id}
                            onClick={() => { setActiveContractId(c.id); setView('detail'); }}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-slate-950/60 hover:bg-slate-800/60 border border-slate-800/80 cursor-pointer transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs text-blue-400 font-medium">{c.code}</span>
                                <span className="text-xs font-medium text-slate-200 truncate">{c.name}</span>
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5">{c.partner} • Giá trị: {formatCurrency(c.totalValue)}</div>
                            </div>
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border shrink-0 self-start sm:self-center ${st.color}`}>
                              <span>{st.icon}</span>
                              <span>{st.label}</span>
                            </span>
                          </div>
                        );
                      })}
                    {contracts.filter(c => ['NEED_SETTLEMENT', 'NEED_LIQUIDATION', 'EXPIRING_SOON'].includes(calculateStatus(c).key)).length === 0 && (
                      <div className="text-center py-6 text-xs text-slate-500">
                        Hiện chưa có hợp đồng nào quá hạn, cần quyết toán hoặc cần thanh lý.
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* PHẦN 2: BẢNG TỔNG QUAN GIAO VIỆC */}
              <div className="space-y-3 pt-2 border-t border-slate-800/80">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <ClipboardList size={14} className="text-emerald-400" />
                    <span>Tổng quan Quản lý Giao việc</span>
                  </h2>
                  <button onClick={() => { setTaskStatusFilter('ALL'); setActiveTaskId(null); setView('tasks'); }} className="text-xs text-emerald-400 hover:underline">
                    Vào mục giao việc →
                  </button>
                </div>

                {/* 6 Thẻ thống kê trạng thái Giao việc */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {[
                    { key: 'ALL', label: 'Tổng công việc', count: taskStats.ALL, color: 'text-blue-400', bg: 'bg-blue-500/10 border-blue-500/20', icon: ClipboardList },
                    { key: 'NEW', label: 'Mới giao / Đã nhận', count: taskStats.NEW, color: 'text-sky-400', bg: 'bg-sky-500/10 border-sky-500/20', icon: Bell },
                    { key: 'IN_PROGRESS', label: 'Đang thực hiện', count: taskStats.IN_PROGRESS, color: 'text-indigo-400', bg: 'bg-indigo-500/10 border-indigo-500/20', icon: Clock },
                    { key: 'PENDING_APPROVAL', label: 'Chờ duyệt', count: taskStats.PENDING_APPROVAL, color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/20', icon: CheckSquare },
                    { key: 'OVERDUE', label: 'Quá hạn', count: taskStats.OVERDUE, color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/20', icon: AlertCircle },
                    { key: 'COMPLETED', label: 'Đã hoàn thành', count: taskStats.COMPLETED, color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20', icon: CheckCircle2 },
                  ].map((card) => {
                    const IconComp = card.icon;
                    return (
                      <div
                        key={card.key}
                        onClick={() => { setTaskStatusFilter(card.key); setActiveTaskId(null); setView('tasks'); }}
                        className="bg-slate-900 hover:bg-slate-800/80 border border-slate-800 hover:border-slate-700 rounded-xl p-3 flex items-center justify-between cursor-pointer transition-all group"
                      >
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-slate-400 group-hover:text-slate-300 truncate">{card.label}</p>
                          <p className={`text-lg font-bold mt-1 ${card.color}`}>{card.count}</p>
                        </div>
                        <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${card.bg} ${card.color}`}>
                          <IconComp size={15} />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Bảng danh sách công việc tóm tắt trên Tổng quan */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Danh sách công việc đang theo dõi</h3>
                    <button onClick={() => { setActiveTaskId(null); setView('tasks'); }} className="text-xs text-emerald-400 hover:underline">Xem tất cả →</button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="text-[11px] text-slate-400 uppercase bg-slate-950/80 border-b border-slate-800">
                        <tr>
                          <th className="px-4 py-2.5 w-12">STT</th>
                          <th className="px-4 py-2.5">Tiêu đề công việc</th>
                          <th className="px-4 py-2.5">Nhân viên thực hiện</th>
                          <th className="px-4 py-2.5 w-32">Hạn hoàn thành</th>
                          <th className="px-4 py-2.5 w-32">Ngày hoàn thành</th>
                          <th className="px-4 py-2.5 w-36">Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {tasks.slice(0, 5).map((task, idx) => {
                          const overallKey = getEffectiveTaskStatus(task);
                          const meta = TASK_STATUS_META[overallKey] || TASK_STATUS_META.NEW;
                          const activeSubs = (task.subtasks || []).filter(s => s.status !== 'TRANSFERRED');
                          const completedDates = activeSubs.map(s => s.completedDate).filter(Boolean).sort();
                          const latestCompletedDate = completedDates.length > 0 ? completedDates[completedDates.length - 1] : '';
                          const isOverdue = overallKey === 'OVERDUE';

                          return (
                            <tr
                              key={task.id}
                              onClick={() => { setActiveTaskId(task.id); setView('tasks'); }}
                              className="hover:bg-slate-800/50 transition-colors cursor-pointer"
                            >
                              <td className="px-4 py-2.5 text-slate-500">{idx + 1}</td>
                              <td className="px-4 py-2.5 font-medium text-slate-200 max-w-xs truncate">{task.title}</td>
                              <td className="px-4 py-2.5 text-slate-300 truncate max-w-[200px]">
                                {activeSubs.map(s => s.assigneeName).join(', ') || '---'}
                              </td>
                              <td className="px-4 py-2.5">
                                <span className={isOverdue ? 'text-red-400 font-semibold' : 'text-slate-300'}>
                                  {formatDate(task.dueDate)}
                                </span>
                              </td>
                              <td className="px-4 py-2.5 text-emerald-400 font-medium">
                                {latestCompletedDate ? formatDate(latestCompletedDate) : '---'}
                              </td>
                              <td className="px-4 py-2.5">
                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${meta.color}`}>
                                  <span>{meta.icon}</span>
                                  <span>{meta.label}</span>
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                        {tasks.length === 0 && (
                          <tr>
                            <td colSpan={6} className="text-center py-6 text-slate-500 text-xs">
                              Chưa có công việc nào được giao trong hệ thống.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* VIEW 2: CONTRACT LIST (GỌN GÀNG, KHÔNG CUỘN NGANG, CÓ PROGRESS BAR) */}
          {view === 'list' && (
            <div className="flex flex-col h-full max-w-7xl mx-auto space-y-3">
              {/* Filter & Search Bar */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 flex flex-col md:flex-row gap-2.5 justify-between items-stretch md:items-center">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <div className="relative flex-1 min-w-[200px] max-w-xs">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                      placeholder="Tìm số HĐ, tên HĐ, đối tác..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Filter size={14} className="text-slate-500" />
                    <select
                      value={statusFilter}
                      onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
                      className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                    >
                      <option value="ALL">Tất cả trạng thái ({stats.ALL})</option>
                      <option value="IN_PROGRESS">🟢 Đang thực hiện ({stats.IN_PROGRESS})</option>
                      <option value="NEED_SETTLEMENT">🔴 Cần quyết toán ({stats.NEED_SETTLEMENT})</option>
                      <option value="NEED_LIQUIDATION">🟡 Cần thanh lý ({stats.NEED_LIQUIDATION})</option>
                      <option value="EXPIRING_SOON">🟠 Sắp hết hạn ({stats.EXPIRING_SOON})</option>
                      <option value="SETTLED">🟣 Đã quyết toán ({stats.SETTLED})</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleExportExcel}
                    className="flex items-center gap-1.5 bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-400 border border-emerald-500/30 text-xs font-medium px-3 py-1.5 rounded-xl transition-colors"
                  >
                    <FileDown size={14} />
                    <span>Xuất Excel</span>
                  </button>
                </div>
              </div>

              {/* Compact Fixed Table */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden flex-1 flex flex-col min-h-0">
                <div className="overflow-y-auto flex-1">
                  <table className="w-full text-[12px] text-left table-fixed">
                    <thead className="text-[11px] text-slate-400 uppercase bg-slate-950/90 sticky top-0 z-10 border-b border-slate-800">
                      <tr>
                        <th className="px-3 py-2.5 font-medium w-11">STT</th>
                        <th className="px-3 py-2.5 font-medium w-28 cursor-pointer hover:text-slate-200" onClick={() => handleSort('code')}>
                          <div className="flex items-center gap-1">Số HĐ <ArrowUpDown size={11} /></div>
                        </th>
                        <th className="px-3 py-2.5 font-medium pr-3">Tên HĐ & Đối tác</th>
                        <th className="px-3 py-2.5 font-medium w-40 cursor-pointer hover:text-slate-200" onClick={() => handleSort('totalValue')}>
                          <div className="flex items-center gap-1">Tiến độ nhập <ArrowUpDown size={11} /></div>
                        </th>
                        <th className="px-3 py-2.5 font-medium w-44">Trạng thái</th>
                        <th className="px-3 py-2.5 font-medium text-center w-14">Xem</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {paginatedContracts.map((contract, index) => {
                        const totalImport = (contract.imports || []).reduce((sum, imp) => sum + Number(imp.value || 0), 0);
                        const remaining = Math.max(0, Number(contract.totalValue || 0) - totalImport);
                        const status = calculateStatus(contract);
                        const percent = Number(contract.totalValue) > 0 ? Math.min(100, (totalImport / Number(contract.totalValue)) * 100) : 0;
                        const rowNumber = (currentPage - 1) * itemsPerPage + index + 1;

                        return (
                          <tr
                            key={contract.id}
                            onClick={() => { setActiveContractId(contract.id); setView('detail'); }}
                            className="hover:bg-slate-800/50 transition-colors cursor-pointer"
                          >
                            <td className="px-3 py-2.5 text-slate-500 truncate">{rowNumber}</td>
                            <td className="px-3 py-2.5 font-mono text-blue-400 truncate" title={contract.code}>{contract.code}</td>
                            <td className="px-3 py-2.5 pr-3 truncate">
                              <div className="font-medium text-slate-200 truncate" title={contract.name}>{contract.name}</div>
                              <div className="text-[11px] text-slate-500 mt-0.5 truncate" title={contract.partner}>{contract.partner}</div>
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="flex justify-between items-end text-[10px] mb-1">
                                <span className="text-emerald-400 font-medium truncate" title={`Đã nhập: ${formatCurrency(totalImport)}`}>
                                  {formatCurrency(totalImport)}
                                </span>
                                <span className="text-slate-400 font-medium ml-1 truncate" title={`Tổng HĐ: ${formatCurrency(contract.totalValue)}`}>
                                  {formatCurrency(contract.totalValue)}
                                </span>
                              </div>
                              <div className="w-full bg-slate-800 rounded-full h-1 overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${percent >= 100 ? 'bg-emerald-500' : 'bg-blue-500'}`}
                                  style={{ width: `${percent}%` }}
                                />
                              </div>
                              <div className="text-[10px] text-right text-orange-400/90 mt-1 truncate">
                                Còn: {formatCurrency(remaining)}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 truncate">
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${status.color}`}>
                                <span>{status.icon}</span>
                                <span className="truncate">{status.label}</span>
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                              <button
                                onClick={() => { setActiveContractId(contract.id); setView('detail'); }}
                                className="text-slate-400 hover:text-blue-400 p-1.5 transition-colors bg-slate-950 rounded-lg border border-slate-800 hover:border-blue-500/40"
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
                <div className="px-4 py-2.5 bg-slate-950/60 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                  <span>Hiển thị {paginatedContracts.length} / {filteredContracts.length} hợp đồng</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      disabled={currentPage <= 1}
                      onClick={() => setCurrentPage(p => p - 1)}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 disabled:opacity-40 hover:bg-slate-800"
                    >
                      Trước
                    </button>
                    <span className="px-2 text-slate-300">Trang {currentPage}/{totalPages}</span>
                    <button
                      disabled={currentPage >= totalPages}
                      onClick={() => setCurrentPage(p => p + 1)}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 disabled:opacity-40 hover:bg-slate-800"
                    >
                      Sau
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* VIEW 3: CONTRACT DETAIL */}
          {view === 'detail' && activeContract && (() => {
            const status = calculateStatus(activeContract);
            const totalImported = (activeContract.imports || []).reduce((s, item) => s + Number(item.value || 0), 0);
            const remainingValue = Number(activeContract.totalValue || 0) - totalImported;
            const editable = canEditContract(activeContract);

            return (
              <div className="max-w-5xl mx-auto space-y-4 pb-8">
                {/* Action Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
                  <button
                    onClick={() => setView('list')}
                    className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-xl"
                  >
                    <ChevronLeft size={15} /> Quay lại danh sách
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => window.print()}
                      className="flex items-center gap-1.5 text-xs text-slate-300 bg-slate-900 hover:bg-slate-800 border border-slate-800 px-3 py-1.5 rounded-xl"
                    >
                      <Printer size={14} /> In hợp đồng
                    </button>
                    {editable && (
                      <>
                        <button
                          onClick={() => setContractModal({ open: true, data: activeContract })}
                          className="flex items-center gap-1.5 text-xs text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 px-3 py-1.5 rounded-xl"
                        >
                          <Edit size={14} /> Sửa HĐ
                        </button>
                        <button
                          onClick={() => handleDeleteContract(activeContract.id)}
                          className="flex items-center gap-1.5 text-xs text-red-400 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 px-3 py-1.5 rounded-xl"
                        >
                          <Trash2 size={14} /> Xóa HĐ
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* General Info Card */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-800 pb-4">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-xs bg-blue-500/15 text-blue-400 border border-blue-500/30 px-2.5 py-0.5 rounded-lg">
                          {activeContract.code}
                        </span>
                        <span className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-medium border ${status.color}`}>
                          <span>{status.icon}</span>
                          <span>{status.label}</span>
                        </span>
                      </div>
                      <h2 className="text-lg font-bold text-slate-100 mt-2">{activeContract.name}</h2>
                      <p className="text-xs text-slate-400 mt-1">Đối tác cung cấp: <strong className="text-slate-200">{activeContract.partner}</strong></p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <span className="text-slate-500 block">Ngày ký hợp đồng</span>
                      <span className="text-slate-200 font-medium mt-0.5 block">{formatDate(activeContract.signedAt)}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Ngày hết hạn</span>
                      <span className="text-slate-200 font-medium mt-0.5 block">{formatDate(activeContract.expiresAt)}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Nhân viên được giao việc</span>
                      <span className="text-emerald-400 font-medium mt-0.5 block">
                        {users.find(u => u.id === activeContract.assignedTo)?.fullName || activeContract.manager || 'Chưa giao việc'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">File hợp đồng</span>
                      <span className="text-blue-400 font-medium mt-0.5 block truncate">
                        {activeContract.fileName || 'Chưa đính kèm'}
                      </span>
                    </div>
                  </div>

                  {activeContract.note && (
                    <div className="text-xs bg-slate-950/60 p-3 rounded-xl border border-slate-800/80 text-slate-400">
                      <strong className="text-slate-300">Ghi chú:</strong> {activeContract.note}
                    </div>
                  )}

                  {/* Financial Summary */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                    <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5">
                      <span className="text-[11px] text-slate-400 block">Tổng giá trị hợp đồng</span>
                      <span className="text-base font-bold text-slate-100 mt-1 block">{formatCurrency(activeContract.totalValue)}</span>
                    </div>
                    <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5">
                      <span className="text-[11px] text-slate-400 block">Tổng giá trị đã nhập</span>
                      <span className="text-base font-bold text-emerald-400 mt-1 block">{formatCurrency(totalImported)}</span>
                    </div>
                    <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5">
                      <span className="text-[11px] text-slate-400 block">Giá trị còn lại</span>
                      <span className={`text-base font-bold mt-1 block ${remainingValue < 0 ? 'text-red-400' : 'text-orange-400'}`}>
                        {formatCurrency(remainingValue)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Section: Đợt nhập vật tư */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                      <ArrowDownToLine size={16} className="text-blue-400" />
                      <span>Danh sách Đợt nhập vật tư ({(activeContract.imports || []).length})</span>
                    </h3>
                    {editable && (
                      <button
                        onClick={() => setImportModal({
                          open: true,
                          data: { date: getToday(), invoiceNum: '', value: '', fileName: '', note: '' }
                        })}
                        className="flex items-center gap-1 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium px-3 py-1.5 rounded-xl transition-colors print:hidden"
                      >
                        <Plus size={14} /> Thêm đợt nhập
                      </button>
                    )}
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="text-[11px] text-slate-400 uppercase bg-slate-950 border-b border-slate-800">
                        <tr>
                          <th className="px-3 py-2.5 w-12">STT</th>
                          <th className="px-3 py-2.5">Ngày nhập</th>
                          <th className="px-3 py-2.5">Số hóa đơn</th>
                          <th className="px-3 py-2.5">Giá trị nhập</th>
                          <th className="px-3 py-2.5">File đính kèm</th>
                          <th className="px-3 py-2.5">Ghi chú</th>
                          {editable && <th className="px-3 py-2.5 text-center print:hidden">Thao tác</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {(activeContract.imports || []).map((imp, idx) => (
                          <tr key={imp.id} className="hover:bg-slate-800/30">
                            <td className="px-3 py-2.5 text-slate-500">{idx + 1}</td>
                            <td className="px-3 py-2.5 text-slate-200">{formatDate(imp.date)}</td>
                            <td className="px-3 py-2.5 font-mono text-blue-400">{imp.invoiceNum}</td>
                            <td className="px-3 py-2.5 font-semibold text-emerald-400">{formatCurrency(imp.value)}</td>
                            <td className="px-3 py-2.5 text-slate-400">{imp.fileName || '---'}</td>
                            <td className="px-3 py-2.5 text-slate-400">{imp.note || '---'}</td>
                            {editable && (
                              <td className="px-3 py-2.5 text-center print:hidden">
                                <div className="inline-flex gap-1">
                                  <button
                                    onClick={() => setImportModal({ open: true, data: imp })}
                                    className="p-1 text-slate-400 hover:text-amber-400"
                                  >
                                    <Edit size={13} />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteImport(imp.id)}
                                    className="p-1 text-slate-400 hover:text-red-400"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                        ))}
                        {(activeContract.imports || []).length === 0 && (
                          <tr>
                            <td colSpan={editable ? 7 : 6} className="text-center py-6 text-slate-500">
                              Chưa có đợt nhập vật tư nào được ghi nhận.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Section: Giao hồ sơ quyết toán */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                      <FolderCheck size={16} className="text-purple-400" />
                      <span>Thông tin Giao hồ sơ quyết toán</span>
                    </h3>
                    {editable && !activeContract.settlement && (
                      <button
                        onClick={() => setSettlementModal({
                          open: true,
                          data: { date: getToday(), fileName: '', note: '' }
                        })}
                        className="flex items-center gap-1 bg-purple-600 hover:bg-purple-500 text-white text-xs font-medium px-3 py-1.5 rounded-xl transition-colors print:hidden"
                      >
                        <CheckSquare size={14} /> Giao hồ sơ quyết toán
                      </button>
                    )}
                  </div>

                  {activeContract.settlement ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="text-[11px] text-slate-400 uppercase bg-slate-950 border-b border-slate-800">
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
                            <td className="px-3 py-2.5 font-medium text-purple-400">{formatDate(activeContract.settlement.date)}</td>
                            <td className="px-3 py-2.5 text-slate-300">{activeContract.settlement.fileName || '---'}</td>
                            <td className="px-3 py-2.5 text-slate-400">{activeContract.settlement.note || '---'}</td>
                            {editable && (
                              <td className="px-3 py-2.5 text-center print:hidden">
                                <div className="inline-flex gap-1">
                                  <button
                                    onClick={() => setSettlementModal({ open: true, data: activeContract.settlement })}
                                    className="p-1 text-slate-400 hover:text-amber-400"
                                  >
                                    <Edit size={13} />
                                  </button>
                                  <button
                                    onClick={handleDeleteSettlement}
                                    className="p-1 text-slate-400 hover:text-red-400"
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
                    <div className="text-xs text-slate-500 py-4 text-center bg-slate-950/50 rounded-xl border border-slate-800/60">
                      Hợp đồng chưa thực hiện giao hồ sơ quyết toán.
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* VIEW: ORDERS LIST (THEO DÕI TIẾN ĐỘ ĐƠN HÀNG) */}
          {view === 'orders' && (
            <div className="flex flex-col h-full max-w-7xl mx-auto space-y-3">
              {/* Filter & Search Bar */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 flex flex-col lg:flex-row gap-2.5 justify-between items-stretch lg:items-center">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <div className="relative flex-1 min-w-[200px] max-w-xs">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      value={orderSearchQuery}
                      onChange={(e) => setOrderSearchQuery(e.target.value)}
                      placeholder="Tìm số đơn hàng, số CV, số QĐ..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Filter size={14} className="text-slate-500" />
                    <select
                      value={orderStageFilter}
                      onChange={(e) => setOrderStageFilter(e.target.value)}
                      className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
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

                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <span>Từ:</span>
                    <input
                      type="date"
                      value={orderDateFrom}
                      onChange={(e) => setOrderDateFrom(e.target.value)}
                      className="bg-slate-950 border border-slate-800 rounded-xl px-2 py-1 text-xs text-slate-200"
                    />
                    <span>Đến:</span>
                    <input
                      type="date"
                      value={orderDateTo}
                      onChange={(e) => setOrderDateTo(e.target.value)}
                      className="bg-slate-950 border border-slate-800 rounded-xl px-2 py-1 text-xs text-slate-200"
                    />
                    {(orderDateFrom || orderDateTo || orderSearchQuery || orderStageFilter !== 'ALL') && (
                      <button
                        onClick={() => { setOrderDateFrom(''); setOrderDateTo(''); setOrderSearchQuery(''); setOrderStageFilter('ALL'); }}
                        className="text-[11px] text-rose-400 hover:underline px-1"
                      >
                        Xóa lọc
                      </button>
                    )}
                  </div>
                </div>

                <div className="text-[11px] text-slate-400">
                  {currentUser?.role === 'ADMIN' ? 'Quyền Quản lý: Xem toàn bộ đơn hàng' : 'Quyền Nhân viên: Chỉ xem đơn hàng do bạn tạo'}
                </div>
              </div>

              {/* Orders Table */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden flex-1 flex flex-col min-h-0">
                <div className="overflow-y-auto flex-1">
                  <table className="w-full text-[12px] text-left table-fixed">
                    <thead className="text-[11px] text-slate-400 uppercase bg-slate-950/90 sticky top-0 z-10 border-b border-slate-800">
                      <tr>
                        <th className="px-3 py-2.5 font-medium w-11">STT</th>
                        <th
                          className="px-3 py-2.5 font-medium w-32 cursor-pointer hover:text-slate-200"
                          onClick={() => setOrderSortConfig(p => ({ key: 'orderNumber', direction: p.key === 'orderNumber' && p.direction === 'asc' ? 'desc' : 'asc' }))}
                        >
                          <div className="flex items-center gap-1">Số Đơn Hàng <ArrowUpDown size={11} /></div>
                        </th>
                        <th
                          className="px-3 py-2.5 font-medium w-28 cursor-pointer hover:text-slate-200"
                          onClick={() => setOrderSortConfig(p => ({ key: 'orderDate', direction: p.key === 'orderDate' && p.direction === 'asc' ? 'desc' : 'asc' }))}
                        >
                          <div className="flex items-center gap-1">Ngày ĐH <ArrowUpDown size={11} /></div>
                        </th>
                        <th className="px-3 py-2.5 font-medium">Thông tin văn bản & Tiến độ</th>
                        <th className="px-3 py-2.5 font-medium w-44">Giai đoạn hiện tại</th>
                        <th className="px-3 py-2.5 font-medium w-28 hidden md:table-cell">Người tạo</th>
                        <th className="px-3 py-2.5 font-medium text-center w-20">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {filteredOrders.map((order, idx) => {
                        const stage = calculateOrderStage(order);
                        const progressPct = Math.round((stage.step / 7) * 100);
                        return (
                          <tr
                            key={order.id}
                            onClick={() => { setActiveOrderId(order.id); setView('order_detail'); }}
                            className="hover:bg-slate-800/50 transition-colors cursor-pointer"
                          >
                            <td className="px-3 py-2.5 text-slate-500">{idx + 1}</td>
                            <td className="px-3 py-2.5 font-mono font-semibold text-blue-400 truncate" title={order.orderNumber}>
                              {order.orderNumber || '---'}
                            </td>
                            <td className="px-3 py-2.5 text-slate-300">{formatDate(order.orderDate)}</td>
                            <td className="px-3 py-2.5 pr-3 truncate">
                              <div className="text-[11px] text-slate-300 truncate">
                                CV: <span className="font-mono text-slate-200">{order.cvNumber || '---'}</span> • QĐ: <span className="font-mono text-slate-200">{order.decisionNumber || '---'}</span> • Thư mời: <span className="font-mono text-slate-200">{order.invitationNumber || '---'}</span>
                              </div>
                              <div className="flex items-center gap-2 mt-1.5">
                                <div className="flex-1 bg-slate-800 rounded-full h-1.5 overflow-hidden">
                                  <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${progressPct}%` }} />
                                </div>
                                <span className="text-[10px] text-slate-400 font-mono">{stage.step}/7 mốc</span>
                              </div>
                            </td>
                            <td className="px-3 py-2.5 truncate">
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${stage.color}`}>
                                <span>{stage.icon}</span>
                                <span className="truncate">{stage.label}</span>
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-[11px] text-slate-400 truncate hidden md:table-cell">
                              {order.createdByName || '---'}
                            </td>
                            <td className="px-3 py-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                              <div className="inline-flex items-center gap-1">
                                <button
                                  onClick={() => openOrderFormModal(order)}
                                  className="p-1.5 text-slate-400 hover:text-amber-400 bg-slate-950 rounded-lg border border-slate-800"
                                  title="Chỉnh sửa"
                                >
                                  <Edit size={13} />
                                </button>
                                <button
                                  onClick={() => { setActiveOrderId(order.id); setView('order_detail'); }}
                                  className="p-1.5 text-slate-400 hover:text-blue-400 bg-slate-950 rounded-lg border border-slate-800"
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
                          <td colSpan={7} className="text-center py-12 text-slate-500 text-xs">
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

          {/* VIEW: ORDER DETAIL (CHI TIẾT TIẾN ĐỘ ĐƠN HÀNG & LỊCH SỬ) */}
          {view === 'order_detail' && activeOrder && (() => {
            const stage = calculateOrderStage(activeOrder);
            const milestones = [
              { title: '1. Công văn & Đơn hàng', done: !!(activeOrder.cvDate || activeOrder.orderDate), items: [`Số CV: ${activeOrder.cvNumber || '---'} (${formatDate(activeOrder.cvDate)})`, `Số ĐH: ${activeOrder.orderNumber || '---'} (${formatDate(activeOrder.orderDate)})`, `Ngày hết hạn giao hàng: ${formatDate(activeOrder.deliveryDate)}`] },
              { title: '2. Thư mời tham khảo (TMTK)', done: !!(activeOrder.tmtkDate || activeOrder.tmtkExpiryDate), items: [`Ngày TMTK: ${formatDate(activeOrder.tmtkDate)}`, `Hết hạn TMTK: ${formatDate(activeOrder.tmtkExpiryDate)}`] },
              { title: '3. Dự toán', done: !!activeOrder.estimateDate, items: [`Ngày Dự toán: ${formatDate(activeOrder.estimateDate)}`] },
              { title: '4. Quyết định phê duyệt', done: !!(activeOrder.decisionNumber || activeOrder.decisionDate), items: [`Số QĐ: ${activeOrder.decisionNumber || '---'}`, `Ngày QĐ: ${formatDate(activeOrder.decisionDate)}`] },
              { title: '5. Thư mời & Mở thầu', done: !!(activeOrder.invitationNumber || activeOrder.invitationDate || activeOrder.openingDate), items: [`Số Thư mời: ${activeOrder.invitationNumber || '---'} (${formatDate(activeOrder.invitationDate)})`, `Ngày mở: ${formatDate(activeOrder.openingDate)}`] },
              { title: '6. QĐ Lựa chọn Nhà cung cấp', done: !!(activeOrder.supplierDecisionNumber || activeOrder.supplierDecisionDate), items: [`Số QĐ LC NCC: ${activeOrder.supplierDecisionNumber || '---'}`, `Ngày QĐ LC NCC: ${formatDate(activeOrder.supplierDecisionDate)}`] },
              { title: '7. Ký kết Hợp đồng', done: !!(activeOrder.contractNumber || activeOrder.contractDate), items: [`Số Hợp đồng: ${activeOrder.contractNumber || '---'}`, `Ngày Hợp đồng: ${formatDate(activeOrder.contractDate)}`] },
            ];

            return (
              <div className="max-w-5xl mx-auto space-y-4 pb-8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    onClick={() => setView('orders')}
                    className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-xl"
                  >
                    <ChevronLeft size={15} /> Quay lại danh sách đơn hàng
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openOrderFormModal(activeOrder)}
                      className="flex items-center gap-1.5 text-xs text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 px-3 py-1.5 rounded-xl"
                    >
                      <Edit size={14} /> Chỉnh sửa / Cập nhật tiến độ
                    </button>
                    <button
                      onClick={() => handleDeleteOrder(activeOrder.id)}
                      className="flex items-center gap-1.5 text-xs text-red-400 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 px-3 py-1.5 rounded-xl"
                    >
                      <Trash2 size={14} /> Xóa đơn hàng
                    </button>
                  </div>
                </div>

                {/* Order Header Summary */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-sm font-bold bg-blue-500/15 text-blue-400 border border-blue-500/30 px-2.5 py-0.5 rounded-lg">
                          ĐH: {activeOrder.orderNumber || 'Chưa có số'}
                        </span>
                        <span className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-medium border ${stage.color}`}>
                          <span>{stage.icon}</span>
                          <span>{stage.label}</span>
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-2">
                        Người tạo: <strong className="text-slate-200">{activeOrder.createdByName}</strong> • Thời gian tạo: <span className="text-slate-300">{activeOrder.createdAt}</span> • Cập nhật lần cuối: <span className="text-slate-300">{activeOrder.updatedAt}</span>
                      </p>
                    </div>
                  </div>

                  {/* Timeline Milestones */}
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
                      <Calendar size={14} className="text-blue-400" /> Tiến độ 7 mốc thời gian thực hiện
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {milestones.map((m, i) => (
                        <div key={i} className={`p-3 rounded-xl border ${m.done ? 'bg-emerald-950/20 border-emerald-500/30' : 'bg-slate-950/60 border-slate-800/80'}`}>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className={`text-xs font-semibold ${m.done ? 'text-emerald-400' : 'text-slate-400'}`}>{m.title}</span>
                            {m.done ? <CheckCircle2 size={14} className="text-emerald-400" /> : <Clock size={14} className="text-slate-600" />}
                          </div>
                          <ul className="space-y-1 text-[11px] text-slate-300">
                            {m.items.map((it, idx) => <li key={idx}>{it}</li>)}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Order Change History */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                  <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2 mb-3">
                    <History size={16} className="text-blue-400" />
                    <span>Lịch sử cập nhật & thay đổi thông tin đơn hàng</span>
                  </h3>
                  <div className="space-y-2 text-xs">
                    {(activeOrder.history || []).map((h) => (
                      <div key={h.id} className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <span className="font-semibold text-blue-400">{h.userName}</span> — <span className="font-medium text-slate-200">{h.action}</span>
                          <p className="text-[11px] text-slate-400 mt-1">{h.details}</p>
                        </div>
                        <span className="text-[11px] text-slate-500 shrink-0">{h.timestamp}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* VIEW 4: USER MANAGEMENT & PASSWORD VIEWER (ADMIN ONLY) */}
          {view === 'users' && currentUser?.role === 'ADMIN' && (
            <div className="max-w-5xl mx-auto bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">Danh sách Tài khoản & Phân quyền</h2>
                  <p className="text-xs text-slate-400">Quản trị viên có thể xem toàn bộ mật khẩu, tạo tài khoản mới và cấp lại mật khẩu cho nhân viên.</p>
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
                    className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium px-3 py-1.5 rounded-xl"
                  >
                    {users.every(u => visiblePasswords[u.id]) ? <EyeOff size={14} /> : <Eye size={14} />}
                    <span>{users.every(u => visiblePasswords[u.id]) ? 'Ẩn tất cả MK' : 'Hiện tất cả MK'}</span>
                  </button>
                  <button
                    onClick={() => {
                      setModalShowPassword(false);
                      setUserModal({ open: true, data: { username: '', password: '', fullName: '', role: 'STAFF' } });
                    }}
                    className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium px-3 py-1.5 rounded-xl"
                  >
                    <Plus size={14} /> Thêm nhân viên
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="text-[11px] text-slate-400 uppercase bg-slate-950 border-b border-slate-800">
                    <tr>
                      <th className="px-4 py-2.5">Tên đăng nhập</th>
                      <th className="px-4 py-2.5">Mật khẩu</th>
                      <th className="px-4 py-2.5">Họ và tên</th>
                      <th className="px-4 py-2.5">Vai trò</th>
                      <th className="px-4 py-2.5">Số HĐ được giao</th>
                      <th className="px-4 py-2.5 text-center">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {users.map(u => {
                      const assignedCount = contracts.filter(c => c.assignedTo === u.id).length;
                      const isPassVisible = !!visiblePasswords[u.id];
                      return (
                        <tr key={u.id} className="hover:bg-slate-800/30">
                          <td className="px-4 py-3 font-mono text-blue-400">{u.username}</td>
                          <td className="px-4 py-3">
                            <div className="inline-flex items-center gap-2 bg-slate-950 border border-slate-800 px-2.5 py-1 rounded-lg">
                              <span className="font-mono text-amber-300">
                                {isPassVisible ? (u.password || '---') : '••••••••'}
                              </span>
                              <button
                                onClick={() => setVisiblePasswords(prev => ({ ...prev, [u.id]: !prev[u.id] }))}
                                className="text-slate-400 hover:text-slate-200"
                                title={isPassVisible ? 'Ẩn mật khẩu' : 'Xem mật khẩu'}
                              >
                                {isPassVisible ? <EyeOff size={13} /> : <Eye size={13} />}
                              </button>
                            </div>
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-200">{u.fullName}</td>
                          <td className="px-4 py-3">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                              u.role === 'ADMIN' ? 'bg-purple-500/15 text-purple-400 border-purple-500/30' : 'bg-slate-800 text-slate-300 border-slate-700'
                            }`}>
                              {u.role === 'ADMIN' ? 'Quản trị viên (Admin)' : 'Nhân viên'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-slate-300">{assignedCount} hợp đồng</td>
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
                                className="p-1.5 text-slate-400 hover:text-amber-400 bg-slate-950 rounded-lg border border-slate-800"
                                title="Đổi mật khẩu tài khoản này"
                              >
                                <KeyRound size={13} />
                              </button>
                              <button
                                onClick={() => {
                                  setModalShowPassword(false);
                                  setUserModal({ open: true, data: { ...u } });
                                }}
                                className="p-1.5 text-slate-400 hover:text-blue-400 bg-slate-950 rounded-lg border border-slate-800"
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
                                  className="p-1.5 text-slate-400 hover:text-red-400 bg-slate-950 rounded-lg border border-slate-800"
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

          {/* VIEW 5: QUẢN LÝ GIAO VIỆC (DANH SÁCH & THỐNG KÊ) */}
          {view === 'tasks' && !activeTask && (
            <div className="max-w-7xl mx-auto space-y-3">
              {/* Filter & Search Bar */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 flex flex-col lg:flex-row gap-2.5 justify-between items-stretch lg:items-center">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  {currentUser?.role === 'ADMIN' && (
                    <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800">
                      <button
                        onClick={() => setTaskTab('ALL')}
                        className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${taskTab === 'ALL' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
                      >
                        Tất cả việc đã giao
                      </button>
                      <button
                        onClick={() => setTaskTab('MY_TASKS')}
                        className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${taskTab === 'MY_TASKS' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
                      >
                        Công việc được giao cho tôi
                      </button>
                    </div>
                  )}

                  <div className="relative flex-1 min-w-[200px] max-w-xs">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      value={taskSearchQuery}
                      onChange={(e) => setTaskSearchQuery(e.target.value)}
                      placeholder="Tìm tiêu đề, nội dung, nhân viên..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Filter size={14} className="text-slate-500" />
                    <select
                      value={taskStatusFilter}
                      onChange={(e) => setTaskStatusFilter(e.target.value)}
                      className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                    >
                      <option value="ALL">Tất cả trạng thái ({taskStats.ALL})</option>
                      <option value="NEW">🆕 Mới giao / Đã nhận ({taskStats.NEW})</option>
                      <option value="IN_PROGRESS">⚙️ Đang thực hiện ({taskStats.IN_PROGRESS})</option>
                      <option value="PENDING_APPROVAL">⏳ Chờ duyệt ({taskStats.PENDING_APPROVAL})</option>
                      <option value="REVISION_REQUESTED">↩️ Yêu cầu làm lại ({taskStats.REVISION_REQUESTED})</option>
                      <option value="OVERDUE">🚨 Quá hạn ({taskStats.OVERDUE})</option>
                      <option value="COMPLETED">🏆 Hoàn thành ({taskStats.COMPLETED})</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Tasks Table */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="text-[11px] text-slate-400 uppercase bg-slate-950 border-b border-slate-800">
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
                    <tbody className="divide-y divide-slate-800/70">
                      {filteredTasks.map((task, idx) => {
                        const overallKey = getEffectiveTaskStatus(task);
                        const meta = TASK_STATUS_META[overallKey] || TASK_STATUS_META.NEW;
                        const activeSubs = (task.subtasks || []).filter(s => s.status !== 'TRANSFERRED');
                        const completedDates = activeSubs.map(s => s.completedDate).filter(Boolean).sort();
                        const latestCompletedDate = completedDates.length > 0 ? completedDates[completedDates.length - 1] : '';
                        const isOverdue = overallKey === 'OVERDUE';

                        return (
                          <tr
                            key={task.id}
                            onClick={() => setActiveTaskId(task.id)}
                            className="hover:bg-slate-800/50 transition-colors cursor-pointer"
                          >
                            <td className="px-4 py-3 text-slate-500">{idx + 1}</td>
                            <td className="px-4 py-3">
                              <div className="font-semibold text-slate-100">{task.title}</div>
                              <div className="text-[11px] text-slate-500 truncate max-w-md mt-0.5">{task.description}</div>
                            </td>
                            <td className="px-4 py-3 text-slate-300">
                              {activeSubs.map(s => s.assigneeName).join(', ') || '---'}
                            </td>
                            <td className="px-4 py-3">
                              <div className="text-[11px] text-slate-400">Từ: {formatDate(task.startDate)}</div>
                              <div className={`font-medium ${isOverdue ? 'text-red-400' : 'text-slate-200'}`}>
                                Hạn: {formatDate(task.dueDate)}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-emerald-400 font-medium">
                              {latestCompletedDate ? formatDate(latestCompletedDate) : '---'}
                            </td>
                            <td className="px-4 py-3">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${meta.color}`}>
                                <span>{meta.icon}</span>
                                <span>{meta.label}</span>
                              </span>
                            </td>
                            <td className="px-4 py-3 text-center" onClick={(e) => e.stopPropagation()}>
                              <button
                                onClick={() => setActiveTaskId(task.id)}
                                className="p-1.5 text-slate-400 hover:text-blue-400 bg-slate-950 rounded-lg border border-slate-800"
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
                          <td colSpan={7} className="text-center py-12 text-slate-500 text-xs">
                            Chưa có công việc nào phù hợp. {currentUser?.role === 'ADMIN' ? 'Nhấn "+ Giao việc" ở góc trên bên phải để giao việc mới.' : ''}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* VIEW 5B: CHI TIẾT CÔNG VIỆC, CẬP NHẬT KẾT QUẢ, PHÊ DUYỆT & CHUYỂN GIAO */}
          {view === 'tasks' && activeTask && (() => {
            const overallKey = getEffectiveTaskStatus(activeTask);
            const overallMeta = TASK_STATUS_META[overallKey] || TASK_STATUS_META.NEW;
            const isAdmin = currentUser?.role === 'ADMIN';

            return (
              <div className="max-w-5xl mx-auto space-y-4 pb-8">
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => setActiveTaskId(null)}
                    className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-xl"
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
                      className="flex items-center gap-1.5 text-xs text-red-400 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 px-3 py-1.5 rounded-xl"
                    >
                      <Trash2 size={14} /> Xóa công việc
                    </button>
                  )}
                </div>

                {/* Thông tin chung công việc */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                    <div>
                      <span className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-medium border ${overallMeta.color}`}>
                        <span>{overallMeta.icon}</span>
                        <span>Trạng thái tổng thể: {overallMeta.label}</span>
                      </span>
                      <h2 className="text-lg font-bold text-slate-100 mt-2">{activeTask.title}</h2>
                    </div>
                    <div className="text-xs text-slate-400 text-right">
                      <div>Người giao: <strong className="text-slate-200">{activeTask.createdByName}</strong></div>
                      <div className="mt-1">Thời hạn: <strong className="text-amber-400">{formatDate(activeTask.startDate)} → {formatDate(activeTask.dueDate)}</strong></div>
                    </div>
                  </div>
                  <div className="text-xs text-slate-300 bg-slate-950/60 p-3.5 rounded-xl border border-slate-800 leading-relaxed whitespace-pre-line">
                    {activeTask.description || 'Không có mô tả chi tiết.'}
                  </div>
                </div>

                {/* Danh sách nhiệm vụ cá nhân theo từng nhân viên */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-slate-100">Phân công thực hiện & Kết quả từng nhân viên</h3>
                  <div className="space-y-3">
                    {(activeTask.subtasks || []).map(st => {
                      const effKey = getEffectiveSubtaskStatus(st, activeTask.dueDate);
                      const stMeta = TASK_STATUS_META[effKey] || TASK_STATUS_META.NEW;
                      const isMySubtask = st.assigneeId === currentUser?.id;
                      const isTransferred = st.status === 'TRANSFERRED';

                      return (
                        <div key={st.id} className={`p-4 rounded-xl border ${isTransferred ? 'bg-slate-950/40 border-slate-800/60 opacity-70' : 'bg-slate-950 border-slate-800'}`}>
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-sm text-slate-100">{st.assigneeName}</span>
                                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${stMeta.color}`}>
                                  <span>{stMeta.icon}</span>
                                  <span>{stMeta.label}</span>
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 mt-1">
                                Ngày hoàn thành: <strong className="text-emerald-400">{st.completedDate ? formatDate(st.completedDate) : 'Chưa hoàn thành'}</strong> • Cập nhật lần cuối: {st.updatedAt}
                              </div>
                            </div>

                            {/* Hành động dành cho Nhân viên được giao */}
                            {!isTransferred && isMySubtask && st.status !== 'APPROVED' && (
                              <div className="flex flex-wrap items-center gap-2">
                                {st.status === 'NEW' && (
                                  <button
                                    onClick={() => handleAcceptSubtask(activeTask.id, st.id)}
                                    className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium"
                                  >
                                    Nhận việc
                                  </button>
                                )}
                                <button
                                  onClick={() => setSubtaskUpdateModal({
                                    open: true,
                                    taskId: activeTask.id,
                                    subtask: { ...st, completedDate: st.completedDate || getToday() }
                                  })}
                                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium"
                                >
                                  <Send size={13} /> Cập nhật / Gửi kết quả
                                </button>
                              </div>
                            )}

                            {/* Hành động dành cho Quản lý (Admin): Duyệt / Yêu cầu làm lại / Chuyển giao */}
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
                                      className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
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
                                      className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-orange-600/20 hover:bg-orange-600/30 text-orange-400 border border-orange-500/30 text-xs font-medium"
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
                                      className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium"
                                    >
                                      <RefreshCw size={13} /> Chuyển giao
                                    </button>
                                  </>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Hiển thị kết quả báo cáo & đính kèm */}
                          {(st.resultNote || st.fileName || st.reviewNote || isTransferred) && (
                            <div className="mt-3 pt-2.5 border-t border-slate-800/80 space-y-1.5 text-xs">
                              {st.resultNote && (
                                <div className="text-slate-300"><strong className="text-slate-400">Báo cáo kết quả:</strong> {st.resultNote}</div>
                              )}
                              {st.fileName && (
                                <div className="text-blue-400 flex items-center gap-1.5">
                                  <Paperclip size={13} /> <span>Tài liệu đính kèm: {st.fileName}</span>
                                </div>
                              )}
                              {st.reviewNote && (
                                <div className={st.status === 'APPROVED' ? 'text-emerald-400' : 'text-orange-400'}>
                                  <strong>Phản hồi của quản lý:</strong> {st.reviewNote}
                                </div>
                              )}
                              {isTransferred && (
                                <div className="text-slate-400 italic">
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

                {/* Lịch sử xử lý & Chuyển giao */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                  <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2 mb-3">
                    <History size={16} className="text-blue-400" />
                    <span>Lịch sử xử lý & Chuyển giao</span>
                  </h3>
                  <div className="space-y-2 text-xs">
                    {(activeTask.history || []).map(h => (
                      <div key={h.id} className="flex items-start justify-between gap-3 p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/60">
                        <div>
                          <span className="font-semibold text-blue-400">{h.actor}</span>: <span className="text-slate-300">{h.action}</span>
                        </div>
                        <span className="text-[11px] text-slate-500 shrink-0">{h.at}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })()}
        </main>
      </div>

      {/* MODAL 5: GIAO VIỆC MỚI (CHO PHÉP CHỌN MỘT HOẶC NHIỀU NHÂN VIÊN) */}
      {taskModal.open && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100">Giao việc mới cho nhân viên</h3>
              <button onClick={() => setTaskModal({ open: false, data: null })} className="text-slate-400 hover:text-slate-200"><X size={18} /></button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleCreateTask(taskModal.data);
              }}
              className="p-5 space-y-3 text-xs max-h-[85vh] overflow-y-auto"
            >
              <div>
                <label className="block text-slate-400 mb-1">Tiêu đề công việc *</label>
                <input
                  required
                  type="text"
                  placeholder="VD: Hoàn thiện hồ sơ thanh toán đợt 1 hợp đồng vật tư"
                  value={taskModal.data.title}
                  onChange={e => setTaskModal({ ...taskModal, data: { ...taskModal.data, title: e.target.value } })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Nội dung yêu cầu chi tiết *</label>
                <textarea
                  required
                  rows="3"
                  placeholder="Nhập nội dung công việc, yêu cầu chất lượng, đầu mục cần bàn giao..."
                  value={taskModal.data.description}
                  onChange={e => setTaskModal({ ...taskModal, data: { ...taskModal.data, description: e.target.value } })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Ngày bắt đầu *</label>
                  <input
                    required
                    type="date"
                    value={taskModal.data.startDate}
                    onChange={e => setTaskModal({ ...taskModal, data: { ...taskModal.data, startDate: e.target.value } })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Hạn hoàn thành *</label>
                  <input
                    required
                    type="date"
                    value={taskModal.data.dueDate}
                    onChange={e => setTaskModal({ ...taskModal, data: { ...taskModal.data, dueDate: e.target.value } })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1.5">Chọn một hoặc nhiều nhân viên thực hiện *</label>
                <div className="max-h-40 overflow-y-auto bg-slate-950 border border-slate-800 rounded-xl p-2 space-y-1.5">
                  {users.map(u => {
                    const checked = taskModal.data.assigneeIds.includes(u.id);
                    return (
                      <label
                        key={u.id}
                        className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors ${
                          checked ? 'bg-blue-600/20 border border-blue-500/40' : 'hover:bg-slate-900 border border-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              const nextIds = checked
                                ? taskModal.data.assigneeIds.filter(id => id !== u.id)
                                : [...taskModal.data.assigneeIds, u.id];
                              setTaskModal({ ...taskModal, data: { ...taskModal.data, assigneeIds: nextIds } });
                            }}
                            className="rounded border-slate-700 text-blue-600 focus:ring-0"
                          />
                          <span className="text-slate-200 font-medium">{u.fullName}</span>
                        </div>
                        <span className="text-[10px] text-slate-500 font-mono">{u.username} ({u.role})</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button type="button" onClick={() => setTaskModal({ open: false, data: null })} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300">
                  Hủy
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium">
                  Giao việc & Gửi thông báo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 6: NHÂN VIÊN CẬP NHẬT TIẾN ĐỘ & GỬI KẾT QUẢ */}
      {subtaskUpdateModal.open && subtaskUpdateModal.subtask && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100">Cập nhật & Gửi kết quả công việc</h3>
              <button onClick={() => setSubtaskUpdateModal({ open: false, taskId: null, subtask: null })} className="text-slate-400 hover:text-slate-200"><X size={18} /></button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Ngày hoàn thành *</label>
                <input
                  type="date"
                  value={subtaskUpdateModal.subtask.completedDate || ''}
                  onChange={e => setSubtaskUpdateModal({
                    ...subtaskUpdateModal,
                    subtask: { ...subtaskUpdateModal.subtask, completedDate: e.target.value }
                  })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Nội dung báo cáo / Kết quả thực hiện *</label>
                <textarea
                  rows="3"
                  placeholder="Mô tả kết quả công việc đã thực hiện..."
                  value={subtaskUpdateModal.subtask.resultNote}
                  onChange={e => setSubtaskUpdateModal({
                    ...subtaskUpdateModal,
                    subtask: { ...subtaskUpdateModal.subtask, resultNote: e.target.value }
                  })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Đính kèm tài liệu kết quả</label>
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
                  className="w-full text-[11px] text-slate-400 file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:bg-slate-800 file:text-slate-200"
                />
                {subtaskUpdateModal.subtask.fileName && (
                  <div className="text-[11px] text-blue-400 mt-1">Đã chọn: {subtaskUpdateModal.subtask.fileName}</div>
                )}
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => handleSaveSubtaskProgress(subtaskUpdateModal.taskId, subtaskUpdateModal.subtask, false)}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium"
                >
                  Lưu cập nhật
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveSubtaskProgress(subtaskUpdateModal.taskId, subtaskUpdateModal.subtask, true)}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium"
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
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-5 space-y-3 text-xs shadow-2xl">
            <h3 className="text-sm font-bold text-slate-100">
              {reviewModal.action === 'APPROVED' ? 'Phê duyệt hoàn thành công việc' : 'Yêu cầu nhân viên làm lại'}
            </h3>
            <p className="text-slate-400">
              Nhân viên: <strong className="text-slate-200">{reviewModal.subtask?.assigneeName}</strong>
            </p>
            <div>
              <label className="block text-slate-400 mb-1">
                {reviewModal.action === 'APPROVED' ? 'Nhận xét phê duyệt (tùy chọn)' : 'Lý do / Nội dung yêu cầu chỉnh sửa *'}
              </label>
              <textarea
                rows="3"
                value={reviewModal.note}
                onChange={e => setReviewModal({ ...reviewModal, note: e.target.value })}
                placeholder={reviewModal.action === 'APPROVED' ? 'VD: Hồ sơ đạt yêu cầu, đồng ý duyệt.' : 'Nhập nội dung cần bổ sung / sửa lại...'}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setReviewModal({ open: false, taskId: null, subtask: null, action: 'APPROVED', note: '' })} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300">
                Hủy
              </button>
              <button
                onClick={handleReviewSubtask}
                className={`px-4 py-2 rounded-xl text-white font-medium ${reviewModal.action === 'APPROVED' ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-orange-600 hover:bg-orange-500'}`}
              >
                {reviewModal.action === 'APPROVED' ? 'Xác nhận Duyệt' : 'Gửi yêu cầu làm lại'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 8: CHUYỂN GIAO CÔNG VIỆC */}
      {transferModal.open && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-5 space-y-3 text-xs shadow-2xl">
            <h3 className="text-sm font-bold text-slate-100">Chuyển giao công việc cho nhân viên khác</h3>
            <p className="text-slate-400">
              Đang chuyển phần việc của: <strong className="text-slate-200">{transferModal.subtask?.assigneeName}</strong>
            </p>
            <div>
              <label className="block text-slate-400 mb-1">Chọn nhân viên nhận chuyển giao *</label>
              <select
                value={transferModal.toUserId}
                onChange={e => setTransferModal({ ...transferModal, toUserId: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
              >
                <option value="">-- Chọn nhân viên --</option>
                {users.filter(u => u.id !== transferModal.subtask?.assigneeId).map(u => (
                  <option key={u.id} value={u.id}>{u.fullName} ({u.username})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Lý do chuyển giao</label>
              <input
                type="text"
                value={transferModal.reason}
                onChange={e => setTransferModal({ ...transferModal, reason: e.target.value })}
                placeholder="VD: Điều chuyển nhân sự phụ trách..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setTransferModal({ open: false, taskId: null, subtask: null, toUserId: '', reason: '' })} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300">
                Hủy
              </button>
              <button onClick={handleTransferSubtask} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium">
                Xác nhận chuyển giao
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: THÊM / SỬA HỢP ĐỒNG */}
      {contractModal.open && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100">
                {contractModal.data?.id ? 'Chỉnh sửa Hợp đồng' : 'Thêm Hợp đồng Mới'}
              </h3>
              <button onClick={() => setContractModal({ open: false, data: null })} className="text-slate-400 hover:text-slate-200">
                <X size={18} />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveContract(contractModal.data);
              }}
              className="p-5 space-y-3 text-xs max-h-[85vh] overflow-y-auto"
            >
              <div>
                <label className="block text-slate-400 mb-1">Số hợp đồng *</label>
                <input
                  required
                  type="text"
                  placeholder="VD: 125/2026/HĐMB-VT"
                  value={contractModal.data.code}
                  onChange={e => setContractModal({ ...contractModal, data: { ...contractModal.data, code: e.target.value } })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Tên hợp đồng *</label>
                <input
                  required
                  type="text"
                  placeholder="VD: Mua sắm vật tư cơ điện quý IV"
                  value={contractModal.data.name}
                  onChange={e => setContractModal({ ...contractModal, data: { ...contractModal.data, name: e.target.value } })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Đối tác *</label>
                <input
                  required
                  type="text"
                  placeholder="Tên công ty / nhà cung cấp"
                  value={contractModal.data.partner}
                  onChange={e => setContractModal({ ...contractModal, data: { ...contractModal.data, partner: e.target.value } })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Ngày ký *</label>
                  <input
                    required
                    type="date"
                    value={contractModal.data.signedAt}
                    onChange={e => setContractModal({ ...contractModal, data: { ...contractModal.data, signedAt: e.target.value } })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Ngày hết hạn *</label>
                  <input
                    required
                    type="date"
                    value={contractModal.data.expiresAt}
                    onChange={e => setContractModal({ ...contractModal, data: { ...contractModal.data, expiresAt: e.target.value } })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Tổng giá trị (chưa VAT) (VNĐ) *</label>
                <input
                  required
                  type="number"
                  min="0"
                  placeholder="0"
                  value={contractModal.data.totalValue}
                  onChange={e => setContractModal({ ...contractModal, data: { ...contractModal.data, totalValue: e.target.value } })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 font-mono focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Giao việc cho nhân viên</label>
                  <select
                    value={contractModal.data.assignedTo || ''}
                    onChange={e => {
                      const selectedUser = users.find(u => u.id === e.target.value);
                      setContractModal({
                        ...contractModal,
                        data: {
                          ...contractModal.data,
                          assignedTo: e.target.value,
                          manager: selectedUser ? selectedUser.fullName : ''
                        }
                      });
                    }}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
                  >
                    <option value="">-- Chưa giao việc --</option>
                    {users.map(u => (
                      <option key={u.id} value={u.id}>{u.fullName} ({u.username})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">File hợp đồng (PDF/Word)</label>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx"
                    onChange={e => {
                      const file = e.target.files?.[0];
                      if (file) setContractModal({ ...contractModal, data: { ...contractModal.data, fileName: file.name } });
                    }}
                    className="w-full text-[11px] text-slate-400 file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:bg-slate-800 file:text-slate-200 hover:file:bg-slate-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Ghi chú</label>
                <textarea
                  rows="2"
                  value={contractModal.data.note}
                  onChange={e => setContractModal({ ...contractModal, data: { ...contractModal.data, note: e.target.value } })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setContractModal({ open: false, data: null })}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium"
                >
                  Lưu hợp đồng
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: THÊM / SỬA ĐỢT NHẬP VẬT TƯ (CÓ NÚT MAX) */}
      {importModal.open && activeContract && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100">
                {importModal.data?.id ? 'Sửa Đợt nhập vật tư' : 'Thêm Đợt nhập vật tư'}
              </h3>
              <button onClick={() => setImportModal({ open: false, data: null })} className="text-slate-400 hover:text-slate-200">
                <X size={18} />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveImport(importModal.data);
              }}
              className="p-5 space-y-3 text-xs"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Ngày nhập *</label>
                  <input
                    required
                    type="date"
                    value={importModal.data.date}
                    onChange={e => setImportModal({ ...importModal, data: { ...importModal.data, date: e.target.value } })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Số hóa đơn *</label>
                  <input
                    required
                    type="text"
                    placeholder="VD: HD00123"
                    value={importModal.data.invoiceNum}
                    onChange={e => setImportModal({ ...importModal, data: { ...importModal.data, invoiceNum: e.target.value } })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Giá trị nhập (VNĐ) *</label>
                <div className="relative flex items-center">
                  <input
                    required
                    type="number"
                    min="0"
                    placeholder="0"
                    value={importModal.data.value}
                    onChange={e => setImportModal({ ...importModal, data: { ...importModal.data, value: e.target.value } })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-3 pr-16 py-2 text-slate-100 font-mono focus:border-blue-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setImportModal({ ...importModal, data: { ...importModal.data, value: activeContract.totalValue } })}
                    className="absolute right-1.5 px-2.5 py-1 bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 border border-blue-500/30 rounded-lg text-[10px] font-bold tracking-wider transition-colors"
                    title="Điền toàn bộ giá trị hợp đồng"
                  >
                    MAX
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">File đính kèm (Hóa đơn / Biên bản)</label>
                <input
                  type="file"
                  onChange={e => {
                    const file = e.target.files?.[0];
                    if (file) setImportModal({ ...importModal, data: { ...importModal.data, fileName: file.name } });
                  }}
                  className="w-full text-[11px] text-slate-400 file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:bg-slate-800 file:text-slate-200"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Ghi chú</label>
                <textarea
                  rows="2"
                  value={importModal.data.note}
                  onChange={e => setImportModal({ ...importModal, data: { ...importModal.data, note: e.target.value } })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setImportModal({ open: false, data: null })}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300"
                >
                  Hủy
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium">
                  Lưu đợt nhập
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: GIAO HỒ SƠ QUYẾT TOÁN */}
      {settlementModal.open && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100">Giao hồ sơ quyết toán</h3>
              <button onClick={() => setSettlementModal({ open: false, data: null })} className="text-slate-400 hover:text-slate-200">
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
                <label className="block text-slate-400 mb-1">Ngày giao hồ sơ *</label>
                <input
                  required
                  type="date"
                  value={settlementModal.data.date}
                  onChange={e => setSettlementModal({ ...settlementModal, data: { ...settlementModal.data, date: e.target.value } })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-purple-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">File đính kèm (Biên bản quyết toán)</label>
                <input
                  type="file"
                  onChange={e => {
                    const file = e.target.files?.[0];
                    if (file) setSettlementModal({ ...settlementModal, data: { ...settlementModal.data, fileName: file.name } });
                  }}
                  className="w-full text-[11px] text-slate-400 file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:bg-slate-800 file:text-slate-200"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Ghi chú</label>
                <textarea
                  rows="2"
                  value={settlementModal.data.note}
                  onChange={e => setSettlementModal({ ...settlementModal, data: { ...settlementModal.data, note: e.target.value } })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-purple-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setSettlementModal({ open: false, data: null })}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300"
                >
                  Hủy
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-medium">
                  Xác nhận quyết toán
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: THÊM / SỬA TÀI KHOẢN */}
      {userModal.open && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100">
                {userModal.data?.id ? 'Cập nhật Tài khoản' : 'Tạo Tài khoản mới'}
              </h3>
              <button onClick={() => setUserModal({ open: false, data: null })} className="text-slate-400 hover:text-slate-200">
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
                <label className="block text-slate-400 mb-1">Tên đăng nhập *</label>
                <input
                  required
                  type="text"
                  placeholder="VD: nhanvien2"
                  value={userModal.data.username}
                  onChange={e => setUserModal({ ...userModal, data: { ...userModal.data, username: e.target.value } })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 font-mono focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Mật khẩu *</label>
                <div className="relative">
                  <input
                    required
                    type={modalShowPassword ? 'text' : 'password'}
                    placeholder="Nhập mật khẩu đăng nhập"
                    value={userModal.data.password || ''}
                    onChange={e => setUserModal({ ...userModal, data: { ...userModal.data, password: e.target.value } })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-3 pr-9 py-2 text-slate-100 font-mono focus:border-blue-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setModalShowPassword(!modalShowPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                    title={modalShowPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {modalShowPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Họ và tên *</label>
                <input
                  required
                  type="text"
                  placeholder="VD: Trần Thị B (Phòng Vật tư)"
                  value={userModal.data.fullName}
                  onChange={e => setUserModal({ ...userModal, data: { ...userModal.data, fullName: e.target.value } })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Vai trò phân quyền</label>
                <select
                  value={userModal.data.role}
                  onChange={e => setUserModal({ ...userModal, data: { ...userModal.data, role: e.target.value } })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
                >
                  <option value="STAFF">Nhân viên (Chỉ sửa HĐ được giao / tự tạo)</option>
                  <option value="ADMIN">Quản trị viên (Toàn quyền)</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button type="button" onClick={() => setUserModal({ open: false, data: null })} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300">
                  Hủy
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium">
                  Lưu tài khoản
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL ĐỔI MẬT KHẨU (DÙNG CHUNG CHO CÁ NHÂN & ADMIN CẤP LẠI MK) */}
      {passwordModal.open && passwordModal.targetUser && (() => {
        const isSelfChange = passwordModal.targetUser.id === currentUser?.id;
        const isAdminResettingOther = currentUser?.role === 'ADMIN' && !isSelfChange;

        return (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl">
              <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                  <KeyRound size={15} className="text-amber-400" />
                  <span>{isAdminResettingOther ? 'Đổi mật khẩu nhân viên' : 'Đổi mật khẩu cá nhân'}</span>
                </h3>
                <button
                  onClick={() => setPasswordModal({ open: false, targetUser: null, oldPassword: '', newPassword: '', confirmPassword: '' })}
                  className="text-slate-400 hover:text-slate-200"
                >
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleChangePassword} className="p-5 space-y-3 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-300">
                  Tài khoản: <strong className="text-blue-400 font-mono">{passwordModal.targetUser.username}</strong> ({passwordModal.targetUser.fullName})
                </div>

                {!isAdminResettingOther && (
                  <div>
                    <label className="block text-slate-400 mb-1">Mật khẩu hiện tại *</label>
                    <input
                      required
                      type="password"
                      placeholder="Nhập mật khẩu hiện tại"
                      value={passwordModal.oldPassword}
                      onChange={e => setPasswordModal({ ...passwordModal, oldPassword: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 font-mono focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-slate-400 mb-1">Mật khẩu mới *</label>
                  <input
                    required
                    type="password"
                    placeholder="Nhập mật khẩu mới (tối thiểu 3 ký tự)"
                    value={passwordModal.newPassword}
                    onChange={e => setPasswordModal({ ...passwordModal, newPassword: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 font-mono focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">Xác nhận mật khẩu mới *</label>
                  <input
                    required
                    type="password"
                    placeholder="Nhập lại mật khẩu mới"
                    value={passwordModal.confirmPassword}
                    onChange={e => setPasswordModal({ ...passwordModal, confirmPassword: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 font-mono focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setPasswordModal({ open: false, targetUser: null, oldPassword: '', newPassword: '', confirmPassword: '' })}
                    className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300"
                  >
                    Hủy
                  </button>
                  <button type="submit" className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-medium">
                    Xác nhận đổi mật khẩu
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* MODAL ĐƠN HÀNG: THÊM / SỬA ĐƠN HÀNG (15 TRƯỜNG + KIỂM SOÁT TRÙNG LẶP & TRÌNH TỰ NGÀY) */}
      {orderModal.open && orderModal.data && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100">
                {orderModal.data?.id ? 'Chỉnh sửa & Cập nhật Tiến độ Đơn hàng' : 'Thêm Đơn hàng Mới'}
              </h3>
              <button onClick={() => setOrderModal({ open: false, data: null, errors: {} })} className="text-slate-400 hover:text-slate-200">
                <X size={18} />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveOrder(orderModal.data);
              }}
              className="p-5 space-y-4 text-xs max-h-[85vh] overflow-y-auto"
            >
              {/* Nhóm 1: Công văn & Đơn hàng */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">1. Số CV</label>
                  <input
                    type="text"
                    placeholder="Nhập số CV"
                    value={orderModal.data.cvNumber}
                    onChange={e => updateOrderField('cvNumber', e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 font-mono focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">2. Ngày CV</label>
                  <input
                    type="date"
                    value={orderModal.data.cvDate}
                    onChange={e => updateOrderField('cvDate', e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">3. Ngày hết hạn giao hàng</label>
                  <input
                    type="date"
                    value={orderModal.data.deliveryDate}
                    onChange={e => updateOrderField('deliveryDate', e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">4. Số đơn hàng *</label>
                  <input
                    required
                    type="text"
                    placeholder="VD: ĐH-2026-001"
                    value={orderModal.data.orderNumber}
                    onChange={e => updateOrderField('orderNumber', e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 font-mono focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">5. Ngày đơn hàng *</label>
                  <input
                    required
                    type="date"
                    value={orderModal.data.orderDate}
                    onChange={e => updateOrderField('orderDate', e.target.value)}
                    className={`w-full bg-slate-950 border rounded-xl px-3 py-2 text-slate-100 focus:outline-none ${orderModal.errors.orderDate ? 'border-red-500' : 'border-slate-800 focus:border-blue-500'}`}
                  />
                  {orderModal.errors.orderDate && <p className="text-[11px] text-red-400 mt-1">{orderModal.errors.orderDate}</p>}
                </div>
              </div>

              {/* Nhóm 2: TMTK (Thư mời tham khảo) & Dự toán */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-800/70">
                <div>
                  <label className="block text-slate-400 mb-1">6a. Ngày TMTK (Thư mời tham khảo)</label>
                  <input
                    type="date"
                    value={orderModal.data.tmtkDate}
                    onChange={e => updateOrderField('tmtkDate', e.target.value)}
                    className={`w-full bg-slate-950 border rounded-xl px-3 py-2 text-slate-100 focus:outline-none ${orderModal.errors.tmtkDate ? 'border-red-500' : 'border-slate-800 focus:border-blue-500'}`}
                  />
                  {orderModal.errors.tmtkDate && <p className="text-[11px] text-red-400 mt-1">{orderModal.errors.tmtkDate}</p>}
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">6b. Ngày hết hạn TMTK</label>
                  <input
                    type="date"
                    value={orderModal.data.tmtkExpiryDate}
                    onChange={e => updateOrderField('tmtkExpiryDate', e.target.value)}
                    className={`w-full bg-slate-950 border rounded-xl px-3 py-2 text-slate-100 focus:outline-none ${orderModal.errors.tmtkExpiryDate ? 'border-red-500' : 'border-slate-800 focus:border-blue-500'}`}
                  />
                  {orderModal.errors.tmtkExpiryDate && <p className="text-[11px] text-red-400 mt-1">{orderModal.errors.tmtkExpiryDate}</p>}
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">7. Ngày Dự toán</label>
                  <input
                    type="date"
                    value={orderModal.data.estimateDate}
                    onChange={e => updateOrderField('estimateDate', e.target.value)}
                    className={`w-full bg-slate-950 border rounded-xl px-3 py-2 text-slate-100 focus:outline-none ${orderModal.errors.estimateDate ? 'border-red-500' : 'border-slate-800 focus:border-blue-500'}`}
                  />
                  {orderModal.errors.estimateDate && <p className="text-[11px] text-red-400 mt-1">{orderModal.errors.estimateDate}</p>}
                </div>
              </div>

              {/* Nhóm 3: Quyết định & Thư mời (Kiểm soát trùng lặp UNIQUE) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-800/70">
                <div>
                  <label className="block text-slate-400 mb-1">Số Quyết định (Không trùng lặp)</label>
                  <input
                    type="text"
                    placeholder="Nhập số Quyết định"
                    value={orderModal.data.decisionNumber}
                    onChange={e => updateOrderField('decisionNumber', e.target.value)}
                    className={`w-full bg-slate-950 border rounded-xl px-3 py-2 text-slate-100 font-mono focus:outline-none ${orderModal.errors.decisionNumber ? 'border-red-500' : 'border-slate-800 focus:border-blue-500'}`}
                  />
                  {orderModal.errors.decisionNumber && <p className="text-[11px] text-red-400 mt-1">{orderModal.errors.decisionNumber}</p>}
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">8. Ngày Quyết định</label>
                  <input
                    type="date"
                    value={orderModal.data.decisionDate}
                    onChange={e => updateOrderField('decisionDate', e.target.value)}
                    className={`w-full bg-slate-950 border rounded-xl px-3 py-2 text-slate-100 focus:outline-none ${orderModal.errors.decisionDate ? 'border-red-500' : 'border-slate-800 focus:border-blue-500'}`}
                  />
                  {orderModal.errors.decisionDate && <p className="text-[11px] text-red-400 mt-1">{orderModal.errors.decisionDate}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">9. Số Thư mời (Không trùng lặp)</label>
                  <input
                    type="text"
                    placeholder="Nhập số Thư mời"
                    value={orderModal.data.invitationNumber}
                    onChange={e => updateOrderField('invitationNumber', e.target.value)}
                    className={`w-full bg-slate-950 border rounded-xl px-3 py-2 text-slate-100 font-mono focus:outline-none ${orderModal.errors.invitationNumber ? 'border-red-500' : 'border-slate-800 focus:border-blue-500'}`}
                  />
                  {orderModal.errors.invitationNumber && <p className="text-[11px] text-red-400 mt-1">{orderModal.errors.invitationNumber}</p>}
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">10. Ngày Thư mời</label>
                  <input
                    type="date"
                    value={orderModal.data.invitationDate}
                    onChange={e => updateOrderField('invitationDate', e.target.value)}
                    className={`w-full bg-slate-950 border rounded-xl px-3 py-2 text-slate-100 focus:outline-none ${orderModal.errors.invitationDate ? 'border-red-500' : 'border-slate-800 focus:border-blue-500'}`}
                  />
                  {orderModal.errors.invitationDate && <p className="text-[11px] text-red-400 mt-1">{orderModal.errors.invitationDate}</p>}
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">11. Ngày mở</label>
                  <input
                    type="date"
                    value={orderModal.data.openingDate}
                    onChange={e => updateOrderField('openingDate', e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Nhóm 4: QĐ LC NCC & Hợp đồng */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-800/70">
                <div>
                  <label className="block text-slate-400 mb-1">12. Số QĐ LC NCC</label>
                  <input
                    type="text"
                    placeholder="Số QĐ lựa chọn nhà cung cấp"
                    value={orderModal.data.supplierDecisionNumber}
                    onChange={e => updateOrderField('supplierDecisionNumber', e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 font-mono focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">13. Ngày QĐ LC NCC</label>
                  <input
                    type="date"
                    value={orderModal.data.supplierDecisionDate}
                    onChange={e => updateOrderField('supplierDecisionDate', e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">14. Ngày Hợp đồng</label>
                  <input
                    type="date"
                    value={orderModal.data.contractDate}
                    onChange={e => updateOrderField('contractDate', e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">15. Số Hợp đồng</label>
                  <input
                    type="text"
                    placeholder="Nhập số hợp đồng"
                    value={orderModal.data.contractNumber}
                    onChange={e => updateOrderField('contractNumber', e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 font-mono focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {Object.keys(orderModal.errors).length > 0 && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-[11px]">
                  Vui lòng sửa các lỗi cảnh báo màu đỏ phía trên trước khi lưu đơn hàng.
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setOrderModal({ open: false, data: null, errors: {} })}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={Object.keys(orderModal.errors).length > 0}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium"
                >
                  Lưu đơn hàng
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DIALOG */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-2xl">
            <h3 className="text-sm font-bold text-slate-100">{confirmDialog.title}</h3>
            <p className="text-xs text-slate-400 leading-relaxed">{confirmDialog.message}</p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmDialog(null)}
                className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
              >
                Hủy
              </button>
              <button
                onClick={confirmDialog.onConfirm}
                className="px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs text-white font-medium"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOAST NOTIFICATION */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 bg-slate-900 border border-slate-700 text-slate-100 px-4 py-2.5 rounded-xl shadow-2xl text-xs animate-bounce">
          <span className={`w-2 h-2 rounded-full ${toast.type === 'error' ? 'bg-red-500' : toast.type === 'info' ? 'bg-blue-400' : 'bg-emerald-400'}`} />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}