// @ts-nocheck
import React, { useState, useMemo, useEffect } from 'react';
import { 
  Home, FileText, Users, Search, Plus, Eye, Edit, Trash2, 
  FileDown, CheckCircle2, AlertCircle, Clock, CheckSquare, 
  ChevronLeft, FileDigit, ArrowDownToLine, 
  X, ShieldAlert, Printer, Filter, ArrowUpDown, FolderCheck
} from 'lucide-react';

// --- UTILITIES ---
const getToday = () => new Date().toISOString().split('T')[0];

const formatCurrency = (amount) => {
  if (amount === undefined || amount === null || isNaN(amount)) return '0 ₫';
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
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

// --- MAIN APPLICATION ---
export default function App() {
  // Auto-login as Admin
  const [currentUser, setCurrentUser] = useState({
    id: 'admin-1',
    username: 'admin',
    fullName: 'Quản trị viên Hệ thống',
    role: 'ADMIN'
  });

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

  useEffect(() => {
    try {
      localStorage.setItem('qlhd_users_v1', JSON.stringify(users));
    } catch (e) {}
  }, [users]);

  // Load & Save Contracts to localStorage (Tự động lưu trên trình duyệt, không bao giờ lỗi Failed to fetch)
  const [contracts, setContracts] = useState(() => {
    try {
      const saved = localStorage.getItem('qlhd_contracts_v1');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem('qlhd_contracts_v1', JSON.stringify(contracts));
    } catch (e) {}
  }, [contracts]);

  // Navigation & Filter States
  const [view, setView] = useState('dashboard'); // 'dashboard' | 'list' | 'detail' | 'users'
  const [activeContractId, setActiveContractId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: 'signedAt', direction: 'desc' });
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Modals & Notifications
  const [toast, setToast] = useState(null);
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [contractModal, setContractModal] = useState({ open: false, data: null });
  const [importModal, setImportModal] = useState({ open: false, data: null });
  const [settlementModal, setSettlementModal] = useState({ open: false, data: null });
  const [userModal, setUserModal] = useState({ open: false, data: null });

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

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

  // Permission Checker
  const canEditContract = (contract) => {
    if (!currentUser || !contract) return false;
    if (currentUser.role === 'ADMIN') return true;
    return contract.createdBy === currentUser.id;
  };

  // --- CRUD HANDLERS: CONTRACT ---
  const handleSaveContract = (formData) => {
    if (formData.id) {
      setContracts(prev => prev.map(c => c.id === formData.id ? { ...c, ...formData } : c));
      showToast('Cập nhật hợp đồng thành công!');
    } else {
      const newContract = {
        ...formData,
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
    if (userData.id) {
      setUsers(prev => prev.map(u => u.id === userData.id ? { ...u, ...userData } : u));
      showToast('Cập nhật tài khoản thành công!');
    } else {
      setUsers(prev => [...prev, { ...userData, id: 'user-' + Date.now() }]);
      showToast('Tạo tài khoản mới thành công!');
    }
    setUserModal({ open: false, data: null });
  };

  const handleSort = (key) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 font-sans overflow-hidden select-none sm:select-auto">
      {/* SIDEBAR THU GỌN */}
      <aside className="w-16 md:w-52 bg-slate-900 border-r border-slate-800 flex flex-col justify-between shrink-0 transition-all print:hidden">
        <div>
          <div className="h-14 flex items-center justify-center md:justify-start md:px-4 border-b border-slate-800 gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-600 flex items-center justify-center text-white font-bold shadow-lg shadow-blue-500/20 shrink-0">
              <FileDigit size={18} />
            </div>
            <span className="font-bold text-sm tracking-tight hidden md:block truncate">QL Hợp Đồng</span>
          </div>

          <nav className="p-2 space-y-1 mt-2">
            <button
              onClick={() => { setView('dashboard'); setStatusFilter('ALL'); }}
              className={`w-full flex items-center justify-center md:justify-start gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                view === 'dashboard' ? 'bg-blue-600/15 text-blue-400 border border-blue-500/20' : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
              }`}
              title="Tổng quan"
            >
              <Home size={18} className="shrink-0" />
              <span className="hidden md:block">Tổng quan</span>
            </button>

            <button
              onClick={() => { setView('list'); setStatusFilter('ALL'); }}
              className={`w-full flex items-center justify-center md:justify-start gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                view === 'list' || view === 'detail' ? 'bg-blue-600/15 text-blue-400 border border-blue-500/20' : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
              }`}
              title="Danh sách hợp đồng"
            >
              <FileText size={18} className="shrink-0" />
              <span className="hidden md:block">Hợp đồng ({contracts.length})</span>
            </button>

            {currentUser?.role === 'ADMIN' && (
              <button
                onClick={() => setView('users')}
                className={`w-full flex items-center justify-center md:justify-start gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                  view === 'users' ? 'bg-blue-600/15 text-blue-400 border border-blue-500/20' : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                }`}
                title="Quản lý tài khoản"
              >
                <Users size={18} className="shrink-0" />
                <span className="hidden md:block">Tài khoản</span>
              </button>
            )}
          </nav>
        </div>

        {/* User Switcher / Profile */}
        <div className="p-2 border-t border-slate-800">
          <div className="p-2 rounded-xl bg-slate-800/50 border border-slate-700/50 flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center text-xs font-bold shrink-0">
              {currentUser?.username?.charAt(0).toUpperCase()}
            </div>
            <div className="hidden md:block overflow-hidden flex-1">
              <div className="text-xs font-medium text-slate-200 truncate">{currentUser?.fullName}</div>
              <select
                value={currentUser?.id}
                onChange={(e) => {
                  const found = users.find(u => u.id === e.target.value);
                  if (found) {
                    setCurrentUser(found);
                    showToast(`Đã chuyển sang tài khoản: ${found.fullName}`);
                  }
                }}
                className="mt-0.5 w-full bg-slate-900 text-[10px] text-slate-400 border border-slate-700 rounded px-1 py-0.5 focus:outline-none"
              >
                {users.map(u => (
                  <option key={u.id} value={u.id}>{u.username} ({u.role})</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* TOPBAR */}
        <header className="h-14 bg-slate-900/80 backdrop-blur-md border-b border-slate-800 px-4 flex items-center justify-between shrink-0 print:hidden">
          <div className="flex items-center gap-3">
            <h1 className="text-sm font-semibold text-slate-100">
              {view === 'dashboard' && 'Bảng điều khiển Tổng quan'}
              {view === 'list' && 'Danh sách Hợp đồng Mua sắm'}
              {view === 'detail' && 'Chi tiết Hợp đồng'}
              {view === 'users' && 'Phân quyền & Tài khoản'}
            </h1>
          </div>

          <div className="flex items-center gap-2">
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
          </div>
        </header>

        {/* WORKSPACE */}
        <main className="flex-1 overflow-auto p-3 md:p-4">
          {/* VIEW 1: DASHBOARD (6 THẺ THỐNG KÊ NHỎ GỌN) */}
          {view === 'dashboard' && (
            <div className="space-y-4 max-w-7xl mx-auto">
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
                        <p className="text-xs text-slate-400 font-medium group-hover:text-slate-300">{card.title}</p>
                        <p className={`text-xl font-bold mt-1 ${card.color}`}>{card.count}</p>
                      </div>
                      <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${card.bg} ${card.color}`}>
                        <IconComp size={20} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Quick Preview Recent Contracts */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Hợp đồng cần lưu ý gần đây</h2>
                  <button onClick={() => setView('list')} className="text-xs text-blue-400 hover:underline">Xem tất cả →</button>
                </div>
                {contracts.length === 0 ? (
                  <div className="text-center py-10 text-slate-500 text-xs">
                    Chưa có dữ liệu hợp đồng. Hãy nhấn <strong className="text-blue-400">+ Thêm hợp đồng</strong> để bắt đầu.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {contracts.slice(0, 5).map(c => {
                      const st = calculateStatus(c);
                      return (
                        <div
                          key={c.id}
                          onClick={() => { setActiveContractId(c.id); setView('detail'); }}
                          className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/60 hover:bg-slate-800/60 border border-slate-800/80 cursor-pointer transition-colors"
                        >
                          <div className="min-w-0 pr-3">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs text-blue-400">{c.code}</span>
                              <span className="text-xs font-medium text-slate-200 truncate">{c.name}</span>
                            </div>
                            <p className="text-[11px] text-slate-500 truncate mt-0.5">{c.partner} • Giá trị: {formatCurrency(c.totalValue)}</p>
                          </div>
                          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border shrink-0 ${st.color}`}>
                            <span>{st.icon}</span>
                            <span>{st.label}</span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* VIEW 2: CONTRACT LIST (GỌN GÀNG, KHÔNG CUỘN NGANG, CÓ PROGRESS BAR) */}
          {view === 'list' && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl flex flex-col h-full overflow-hidden">
              {/* Filter & Search Bar */}
              <div className="p-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                  <div className="relative flex-1 max-w-xs">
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

                <button
                  onClick={handleExportExcel}
                  className="flex items-center gap-1.5 bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-400 border border-emerald-500/30 text-xs font-medium px-3 py-1.5 rounded-xl transition-colors"
                >
                  <FileDown size={14} />
                  <span>Xuất Excel</span>
                </button>
              </div>

              {/* Compact Fixed Table */}
              <div className="overflow-y-auto flex-1">
                <table className="w-full text-[12px] text-left table-fixed">
                  <thead className="text-[11px] text-slate-400 uppercase bg-slate-950/90 sticky top-0 z-10 border-b border-slate-800">
                    <tr>
                      <th className="px-2.5 py-2.5 font-medium w-10 text-center">STT</th>
                      <th onClick={() => handleSort('code')} className="px-2.5 py-2.5 font-medium w-28 cursor-pointer hover:text-slate-200">
                        <div className="flex items-center gap-1">Số HĐ <ArrowUpDown size={11} /></div>
                      </th>
                      <th onClick={() => handleSort('name')} className="px-2.5 py-2.5 font-medium cursor-pointer hover:text-slate-200">
                        <div className="flex items-center gap-1">Tên HĐ & Đối tác <ArrowUpDown size={11} /></div>
                      </th>
                      <th onClick={() => handleSort('totalValue')} className="px-2.5 py-2.5 font-medium w-40 cursor-pointer hover:text-slate-200">
                        <div className="flex items-center gap-1">Tiến độ nhập <ArrowUpDown size={11} /></div>
                      </th>
                      <th className="px-2.5 py-2.5 font-medium w-44">Trạng thái</th>
                      <th className="px-2.5 py-2.5 font-medium text-center w-24">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {paginatedContracts.map((contract, index) => {
                      const totalImport = (contract.imports || []).reduce((sum, imp) => sum + Number(imp.value || 0), 0);
                      const remaining = Math.max(0, Number(contract.totalValue || 0) - totalImport);
                      const status = calculateStatus(contract);
                      const percent = Number(contract.totalValue) > 0 ? Math.min(100, (totalImport / Number(contract.totalValue)) * 100) : 0;
                      const editable = canEditContract(contract);

                      return (
                        <tr key={contract.id} className="hover:bg-slate-800/40 transition-colors">
                          <td className="px-2.5 py-2 text-slate-500 text-center">
                            {(currentPage - 1) * itemsPerPage + index + 1}
                          </td>
                          <td className="px-2.5 py-2 font-mono text-blue-400 truncate" title={contract.code}>
                            {contract.code}
                          </td>
                          <td className="px-2.5 py-2 pr-3 truncate">
                            <div
                              onClick={() => { setActiveContractId(contract.id); setView('detail'); }}
                              className="font-medium text-slate-200 hover:text-blue-400 cursor-pointer truncate"
                              title={contract.name}
                            >
                              {contract.name}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate mt-0.5" title={contract.partner}>
                              {contract.partner}
                            </div>
                          </td>
                          <td className="px-2.5 py-2">
                            <div className="flex justify-between items-center text-[10px] mb-1">
                              <span className="text-emerald-400 font-medium truncate" title={`Đã nhập: ${formatCurrency(totalImport)}`}>
                                {formatCurrency(totalImport)}
                              </span>
                              <span className="text-slate-400 ml-1 truncate" title={`Giá trị HĐ: ${formatCurrency(contract.totalValue)}`}>
                                {formatCurrency(contract.totalValue)}
                              </span>
                            </div>
                            <div className="w-full bg-slate-800 rounded-full h-1 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${percent >= 100 ? 'bg-emerald-500' : 'bg-blue-500'}`}
                                style={{ width: `${percent}%` }}
                              />
                            </div>
                            <div className="text-[10px] text-right text-slate-500 mt-0.5 truncate">
                              Còn lại: {formatCurrency(remaining)}
                            </div>
                          </td>
                          <td className="px-2.5 py-2 truncate">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${status.color}`}>
                              <span>{status.icon}</span>
                              <span className="truncate">{status.label}</span>
                            </span>
                          </td>
                          <td className="px-2.5 py-2 text-center">
                            <div className="inline-flex items-center gap-1">
                              <button
                                onClick={() => { setActiveContractId(contract.id); setView('detail'); }}
                                className="p-1.5 text-slate-400 hover:text-blue-400 bg-slate-950 hover:bg-slate-800 rounded-lg border border-slate-800 transition-colors"
                                title="Xem chi tiết"
                              >
                                <Eye size={13} />
                              </button>
                              {editable && (
                                <>
                                  <button
                                    onClick={() => setContractModal({ open: true, data: contract })}
                                    className="p-1.5 text-slate-400 hover:text-amber-400 bg-slate-950 hover:bg-slate-800 rounded-lg border border-slate-800 transition-colors"
                                    title="Chỉnh sửa"
                                  >
                                    <Edit size={13} />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteContract(contract.id)}
                                    className="p-1.5 text-slate-400 hover:text-red-400 bg-slate-950 hover:bg-slate-800 rounded-lg border border-slate-800 transition-colors"
                                    title="Xóa"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {paginatedContracts.length === 0 && (
                      <tr>
                        <td colSpan="6" className="text-center py-12 text-slate-500 text-xs">
                          Không tìm thấy hợp đồng nào phù hợp.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="px-3 py-2 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400 shrink-0 bg-slate-950/50">
                <span>Hiển thị {paginatedContracts.length} / {filteredContracts.length} hợp đồng</span>
                <div className="flex items-center gap-1">
                  <button
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 disabled:opacity-40 hover:bg-slate-800"
                  >
                    Trước
                  </button>
                  <span className="px-2">Trang {currentPage} / {totalPages}</span>
                  <button
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 disabled:opacity-40 hover:bg-slate-800"
                  >
                    Sau
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* VIEW 3: CONTRACT DETAIL */}
          {view === 'detail' && activeContract && (() => {
            const status = calculateStatus(activeContract);
            const totalImported = (activeContract.imports || []).reduce((s, i) => s + Number(i.value || 0), 0);
            const remainingValue = Number(activeContract.totalValue || 0) - totalImported;
            const editable = canEditContract(activeContract);

            return (
              <div className="max-w-5xl mx-auto space-y-4 pb-8">
                {/* Action Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
                  <button
                    onClick={() => setView('list')}
                    className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-800"
                  >
                    <ChevronLeft size={15} /> Quay lại danh sách
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => window.print()}
                      className="flex items-center gap-1.5 text-xs text-slate-300 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-800"
                    >
                      <Printer size={14} /> In / Xuất PDF
                    </button>
                    {editable && (
                      <>
                        <button
                          onClick={() => setContractModal({ open: true, data: activeContract })}
                          className="flex items-center gap-1.5 text-xs text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 px-3 py-1.5 rounded-xl border border-amber-500/30"
                        >
                          <Edit size={14} /> Sửa HĐ
                        </button>
                        <button
                          onClick={() => handleDeleteContract(activeContract.id)}
                          className="flex items-center gap-1.5 text-xs text-red-400 bg-red-500/10 hover:bg-red-500/20 px-3 py-1.5 rounded-xl border border-red-500/30"
                        >
                          <Trash2 size={14} /> Xóa
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Main Info Card */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-xs px-2.5 py-0.5 rounded-md bg-blue-500/15 text-blue-400 border border-blue-500/30">
                          {activeContract.code}
                        </span>
                        <span className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-medium border ${status.color}`}>
                          <span>{status.icon}</span>
                          <span>{status.label}</span>
                        </span>
                      </div>
                      <h2 className="text-lg font-bold text-slate-100 mt-2">{activeContract.name}</h2>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                    <div>
                      <span className="text-slate-500 block">Đối tác cung cấp</span>
                      <span className="text-slate-200 font-medium mt-0.5 block">{activeContract.partner}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Ngày ký / Ngày hết hạn</span>
                      <span className="text-slate-200 font-medium mt-0.5 block">
                        {formatDate(activeContract.signedAt)} → {formatDate(activeContract.expiresAt)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Người phụ trách</span>
                      <span className="text-slate-200 font-medium mt-0.5 block">{activeContract.manager || '---'}</span>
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

          {/* VIEW 4: USER MANAGEMENT (ADMIN ONLY) */}
          {view === 'users' && currentUser?.role === 'ADMIN' && (
            <div className="max-w-4xl mx-auto bg-slate-900 border border-slate-800 rounded-2xl p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">Quản lý Tài khoản & Phân quyền</h2>
                  <p className="text-xs text-slate-400 mt-0.5">Tài khoản phụ (STAFF) chỉ được chỉnh sửa/xóa các hợp đồng do chính họ tạo.</p>
                </div>
                <button
                  onClick={() => setUserModal({ open: true, data: { username: '', password: '123', fullName: '', role: 'STAFF' } })}
                  className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium px-3 py-2 rounded-xl"
                >
                  <Plus size={14} /> Thêm tài khoản
                </button>
              </div>

              <table className="w-full text-xs text-left">
                <thead className="text-[11px] text-slate-400 uppercase bg-slate-950 border-b border-slate-800">
                  <tr>
                    <th className="px-3 py-2.5">Tên đăng nhập</th>
                    <th className="px-3 py-2.5">Họ và tên</th>
                    <th className="px-3 py-2.5">Vai trò</th>
                    <th className="px-3 py-2.5 text-center">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {users.map(u => (
                    <tr key={u.id}>
                      <td className="px-3 py-2.5 font-mono text-blue-400">{u.username}</td>
                      <td className="px-3 py-2.5 text-slate-200">{u.fullName}</td>
                      <td className="px-3 py-2.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                          u.role === 'ADMIN' ? 'bg-purple-500/15 text-purple-400 border border-purple-500/30' : 'bg-slate-800 text-slate-300'
                        }`}>
                          {u.role === 'ADMIN' ? 'Quản trị viên (Admin)' : 'Nhân viên (Tài khoản phụ)'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <button
                          onClick={() => setUserModal({ open: true, data: u })}
                          className="p-1.5 text-slate-400 hover:text-amber-400"
                        >
                          <Edit size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </main>
      </div>

      {/* MODAL 1: THÊM / SỬA HỢP ĐỒNG (ĐÚNG THỨ TỰ TRƯỜNG YÊU CẦU) */}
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
                  <label className="block text-slate-400 mb-1">Người phụ trách</label>
                  <input
                    type="text"
                    value={contractModal.data.manager}
                    onChange={e => setContractModal({ ...contractModal, data: { ...contractModal.data, manager: e.target.value } })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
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
                  value={userModal.data.username}
                  onChange={e => setUserModal({ ...userModal, data: { ...userModal.data, username: e.target.value } })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Họ và tên *</label>
                <input
                  required
                  type="text"
                  value={userModal.data.fullName}
                  onChange={e => setUserModal({ ...userModal, data: { ...userModal.data, fullName: e.target.value } })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Vai trò phân quyền</label>
                <select
                  value={userModal.data.role}
                  onChange={e => setUserModal({ ...userModal, data: { ...userModal.data, role: e.target.value } })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100"
                >
                  <option value="STAFF">Nhân viên (Chỉ sửa HĐ tự tạo)</option>
                  <option value="ADMIN">Quản trị viên (Toàn quyền)</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button type="button" onClick={() => setUserModal({ open: false, data: null })} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300">
                  Hủy
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-medium">
                  Lưu tài khoản
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DIALOG (KHÔNG DÙNG WINDOW.CONFIRM) */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-sm p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-slate-100">{confirmDialog.title}</h3>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">{confirmDialog.message}</p>
            <div className="flex justify-end gap-2 mt-5">
              <button
                onClick={() => setConfirmDialog(null)}
                className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
              >
                Hủy bỏ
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