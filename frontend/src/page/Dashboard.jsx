import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  LogOut,
  Clock,
  CheckCircle2,
  Search,
  Bell,
  Menu,
  X,
  History as HistoryIcon,
  CreditCard,
  User as UserIcon,
  MoreVertical,
  Banknote,
  Calendar,
  Layers,
  ShieldCheck,
  ChevronRight,
  AlertTriangle,
  Loader2,
  ArrowLeft,
  Building2,
  Users
} from 'lucide-react';

const Dashboard = () => {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('queue'); // 'queue' or 'history'
  const [searchQuery, setSearchQuery] = useState('');
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false); // Mobile drawer state (closed by default)
  const [isDesktopCollapsed, setIsDesktopCollapsed] = useState(false); // Desktop sidebar collapse
  const [toastMessage, setToastMessage] = useState('');
  const [selectedCenter, setSelectedCenter] = useState(null); // Drill-down state

  // Modal state
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [selectedLoan, setSelectedLoan] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [creditedIds, setCreditedIds] = useState(new Set());
  const [spinningLoanIds, setSpinningLoanIds] = useState(new Set());

  // Lightbox state
  const [lightboxImage, setLightboxImage] = useState(null);

  const navigate = useNavigate();
  const apiUrl = import.meta.env.VITE_API_URL || 'https://ojhxryeefkzhgwxwgsxj.supabase.co/functions/v1/disbursement-api';

  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    if (!savedUser) {
      navigate('/login');
    } else {
      const parsedUser = JSON.parse(savedUser);
      if (parsedUser.role?.toLowerCase() !== 'disbursement officer') {
        localStorage.removeItem('user');
        navigate('/login');
      } else {
        setUser(parsedUser);
      }
    }
  }, [navigate]);

  const fetchData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const endpoint = activeTab === 'queue' ? 'queue' : 'history';
      const res = await fetch(`${apiUrl}/api/${endpoint}?search=${encodeURIComponent(searchQuery)}`);
      const result = await res.json();
      if (Array.isArray(result)) {
        if (activeTab === 'queue') {
          // Never re-display loans that have already been credited in this session
          setData(result.filter(item => !creditedIds.has(item.id)));
        } else {
          setData(result);
        }
      } else {
        setData([]);
      }
    } catch (err) {
      console.error('Fetch error:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [activeTab, searchQuery, creditedIds, apiUrl]);

  useEffect(() => {
    if (user) fetchData();
  }, [fetchData, user]);

  // Auto-refresh every 10 seconds
  useEffect(() => {
    if (!user) return;
    const interval = setInterval(() => {
      fetchData(true);
    }, 10000);
    return () => clearInterval(interval);
  }, [user, fetchData]);

  // Reset drill-down when tab changes
  useEffect(() => {
    setSelectedCenter(null);
  }, [activeTab]);

  // Handle back button
  const handleBackToCenters = () => {
    setSelectedCenter(null);
  };

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(prev => (prev === msg ? '' : prev));
    }, 3000);
  }, []);

  const handleToggleSidebar = () => {
    if (window.innerWidth < 1024) {
      setIsSidebarOpen(prev => !prev);
    } else {
      setIsDesktopCollapsed(prev => !prev);
    }
  };

  const handleTabSelect = (tab) => {
    setActiveTab(tab);
    setIsSidebarOpen(false);
  };

  const handleLogout = useCallback(() => {
    localStorage.removeItem('user');
    navigate('/login');
  }, [navigate]);

  // Auto-logout logic for inactivity
  useEffect(() => {
    if (!user) return;

    let timeoutId;
    const INACTIVITY_LIMIT = 30 * 60 * 1000; // 30 minutes

    const resetTimer = () => {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        handleLogout();
      }, INACTIVITY_LIMIT);
    };

    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'];
    const handleActivity = () => resetTimer();

    events.forEach(event => document.addEventListener(event, handleActivity));
    resetTimer();

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      events.forEach(event => document.removeEventListener(event, handleActivity));
    };
  }, [user, handleLogout]);

  const openConfirmModal = (loan) => {
    setSelectedLoan(loan);
    setShowConfirmModal(true);
  };

  const handleCredit = async () => {
    if (!selectedLoan) return;
    const loanToCredit = selectedLoan;
    const loanId = loanToCredit.id;

    // 1. Close modal immediately so user doesn't wait
    setShowConfirmModal(false);

    // 2. Mark as spinning and add to permanent credited set
    setSpinningLoanIds(prev => new Set(prev).add(loanId));
    setCreditedIds(prev => new Set(prev).add(loanId));

    // 3. Allow user to see the spin animation for 400ms, then remove from view
    setTimeout(() => {
      setData(prevData => prevData.filter(item => item.id !== loanId));
      setSpinningLoanIds(prev => {
        const next = new Set(prev);
        next.delete(loanId);
        return next;
      });
    }, 450);

    // 4. Send credit update to server
    try {
      const res = await fetch(`${apiUrl}/api/credit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          loanId: loanId,
          staffId: user.staffId,
          amountSanctioned: loanToCredit.amount_sanctioned
        })
      });

      if (!res.ok) {
        const err = await res.json();
        alert(err.error || "Failed to mark as credited.");
        // Rollback on error
        setCreditedIds(prev => {
          const next = new Set(prev);
          next.delete(loanId);
          return next;
        });
        fetchData(true);
      } else {
        // Backend cache is flushed, perform silent background sync
        fetchData(true);
      }
    } catch (err) {
      console.error(err);
      alert("Network error. Please try again.");
      setCreditedIds(prev => {
        const next = new Set(prev);
        next.delete(loanId);
        return next;
      });
      fetchData(true);
    } finally {
      setSelectedLoan(null);
    }
  };

  // Group data by center for the overview
  const groupedCenters = data.reduce((acc, item) => {
    const centerId = item.center_id;
    if (!acc[centerId]) {
      acc[centerId] = {
        center_id: centerId,
        center_name: item.center_name,
        count: 0,
        total_amount: 0,
        members: []
      };
    }
    acc[centerId].count += 1;
    acc[centerId].total_amount += (item.amount_sanctioned || 0);
    acc[centerId].members.push(item);

    const itemDate = new Date(item.credited_at || item.created_at);
    if (!acc[centerId].latestDate || itemDate > acc[centerId].latestDate) {
      acc[centerId].latestDate = itemDate;
    }

    return acc;
  }, {});

  const centers = Object.values(groupedCenters).sort((a, b) => b.latestDate - a.latestDate);
  const filteredMembers = selectedCenter
    ? data.filter(item => item.center_id === selectedCenter)
    : [];

  if (!user) return null;

  return (
    <div className="min-h-dvh bg-[#0a0f1d] text-slate-300 flex overflow-hidden font-sans selection:bg-blue-500/30">
      {/* Mobile Sidebar Backdrop */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/65 backdrop-blur-sm lg:hidden transition-opacity"
          onClick={() => setIsSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 lg:static z-50 w-72 ${
          isDesktopCollapsed ? 'lg:w-20' : 'lg:w-72'
        } ${
          isSidebarOpen ? 'translate-x-0 shadow-2xl shadow-black/60' : '-translate-x-full lg:translate-x-0'
        } h-dvh lg:h-auto bg-slate-900/95 lg:bg-slate-900 backdrop-blur-xl border-r border-white/10 lg:border-white/5 flex flex-col transition-all duration-300 ease-in-out shrink-0`}
      >
        {/* Sidebar Header */}
        <div className={`p-5 sm:p-6 flex items-center justify-between gap-3 border-b border-white/5 ${isDesktopCollapsed ? 'lg:justify-center lg:px-3' : ''}`}>
          <div className="flex items-center gap-3 overflow-hidden whitespace-nowrap">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-emerald-500 rounded-xl flex items-center justify-center shrink-0 shadow-lg shadow-blue-500/20">
              <ShieldCheck className="text-white w-6 h-6" />
            </div>
            <div className={`${isDesktopCollapsed ? 'lg:hidden' : ''}`}>
              <span className="text-lg sm:text-xl font-bold text-white tracking-tight block leading-none">Disbursed</span>
              <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-widest mt-1 block">Officer Portal</span>
            </div>
          </div>

          <button
            onClick={() => setIsSidebarOpen(false)}
            className="lg:hidden p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* Mobile Officer Card inside Drawer */}
        <div className="lg:hidden mx-4 mt-4 p-3 rounded-2xl bg-slate-800/50 border border-white/5 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-500/15 border border-blue-500/20 flex items-center justify-center text-blue-400 shrink-0">
            <UserIcon size={17} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-white font-bold truncate">{user.name}</p>
            <p className="text-[10px] text-slate-400 font-mono truncate">{user.staffId}</p>
          </div>
          <span className="px-2 py-0.5 text-[9px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/20 rounded-full shrink-0">
            LIVE
          </span>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 sm:px-4 py-5 space-y-1.5 overflow-y-auto hide-scrollbar">
          <p className={`px-3 pb-1.5 text-[10px] font-black uppercase tracking-widest text-slate-500 ${isDesktopCollapsed ? 'lg:hidden' : ''}`}>
            Menu
          </p>
          <SidebarItem
            icon={Layers}
            label="Dashboard"
            active={activeTab === 'queue'}
            onClick={() => handleTabSelect('queue')}
            collapsed={isDesktopCollapsed}
            badge={activeTab === 'queue' && !loading ? data.length : null}
          />
          <SidebarItem
            icon={CheckCircle2}
            label="Verifications"
            active={activeTab === 'verifications'}
            onClick={() => {
              setIsSidebarOpen(false);
              showToast('Verifications module coming soon');
            }}
            collapsed={isDesktopCollapsed}
            badge="Soon"
          />
          <SidebarItem
            icon={HistoryIcon}
            label="Log History"
            active={activeTab === 'history'}
            onClick={() => handleTabSelect('history')}
            collapsed={isDesktopCollapsed}
          />
        </nav>

        {/* Footer Sign Out */}
        <div className="p-3 sm:p-4 mt-auto border-t border-white/5">
          <button
            onClick={handleLogout}
            title="Sign Out"
            className={`w-full flex items-center gap-3 p-3 rounded-xl text-red-400 hover:bg-red-500/10 active:bg-red-500/20 transition-colors whitespace-nowrap ${isDesktopCollapsed ? 'lg:justify-center' : ''}`}
          >
            <LogOut size={20} className="shrink-0" />
            <span className={`font-semibold text-sm ${isDesktopCollapsed ? 'lg:hidden' : ''}`}>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 relative overflow-y-auto overflow-x-hidden h-dvh bg-slate-950/20">
        {/* Header */}
        <header className="sticky top-0 z-30 bg-[#0a0f1d]/85 backdrop-blur-xl border-b border-white/5 px-4 sm:px-6 lg:px-8 py-3 sm:py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={handleToggleSidebar}
              className="p-2 hover:bg-white/5 active:bg-white/10 rounded-xl text-slate-300 border border-white/10 lg:border-transparent transition-colors shrink-0"
              aria-label="Toggle navigation"
            >
              <Menu size={20} />
            </button>
            <div className="min-w-0">
              <h1 className="text-white font-bold text-sm sm:text-lg leading-tight truncate">Officer Terminal</h1>
              <p className="text-[9px] sm:text-[10px] text-slate-500 uppercase tracking-widest font-bold truncate">Secure Environment</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 sm:py-1.5 bg-emerald-500/10 border border-emerald-500/20 rounded-full">
              <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className="text-[10px] sm:text-xs font-bold text-emerald-500 tracking-wider">LIVE</span>
            </div>
            <div className="hidden sm:flex items-center gap-3 px-3.5 py-2 bg-slate-900/50 rounded-xl border border-white/5">
              <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-blue-400">
                <UserIcon size={16} />
              </div>
              <div className="text-left">
                <p className="text-xs text-white font-bold leading-none">{user.name}</p>
                <p className="text-[10px] text-slate-500 mt-1">{user.staffId}</p>
              </div>
            </div>
            <button
              onClick={() => {
                fetchData(true);
                showToast('Synced latest records');
              }}
              title="Refresh data"
              className="p-2 text-slate-400 hover:text-white hover:bg-white/5 rounded-full relative transition-colors"
            >
              <Bell size={19} />
              <span className="absolute top-2 right-2 w-2 h-2 bg-emerald-500 rounded-full border-2 border-[#0a0f1d]"></span>
            </button>
          </div>
        </header>

        {/* Floating Toast */}
        {toastMessage && (
          <div className="fixed bottom-5 right-4 left-4 sm:left-auto sm:right-6 z-50 sm:max-w-xs bg-slate-900/95 backdrop-blur-md border border-blue-500/30 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2.5 animate-fade-in">
            <span className="w-2 h-2 rounded-full bg-blue-400 shrink-0"></span>
            <span className="truncate">{toastMessage}</span>
          </div>
        )}

        <div className="px-4 py-5 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-5 sm:space-y-7 animate-fade-in">
          {/* Welcome Section */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">System Workflow</h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">Manage sanctioned loans and verify financial credits in real-time.</p>
            </div>

            {/* Tabs */}
            <div className="w-full md:w-auto bg-slate-900/70 p-1 rounded-xl grid grid-cols-2 md:flex border border-white/10 shadow-inner">
              <button
                onClick={() => setActiveTab('queue')}
                className={`justify-center px-3 sm:px-5 py-2.5 sm:py-2 rounded-lg text-xs sm:text-sm font-bold transition-all flex items-center gap-1.5 sm:gap-2 whitespace-nowrap ${
                  activeTab === 'queue' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Clock size={15} className="shrink-0" />
                <span>Pending Queue</span>
              </button>
              <button
                onClick={() => setActiveTab('history')}
                className={`justify-center px-3 sm:px-5 py-2.5 sm:py-2 rounded-lg text-xs sm:text-sm font-bold transition-all flex items-center gap-1.5 sm:gap-2 whitespace-nowrap ${
                  activeTab === 'history' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <HistoryIcon size={15} className="shrink-0" />
                <span>Transaction Log</span>
              </button>
            </div>
          </div>

          {/* Stats Bar */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <StatCard label="Total in Queue" value={activeTab === 'queue' ? (loading ? '...' : data.length) : '—'} icon={Layers} color="text-blue-400" />
            <StatCard label="Direct Credits" value={activeTab === 'history' ? (loading ? '...' : data.length) : '—'} icon={Banknote} color="text-emerald-400" />
            <StatCard label="Active Centers" value={loading ? '...' : [...new Set(data.map(i => i.center_id))].length} icon={Building2} color="text-amber-400" />
            <StatCard label="System Status" value="ACTIVE" icon={ShieldCheck} color="text-emerald-400" isStatus={true} />
          </div>

          {/* Search Bar */}
          <div className="relative group">
            <Search className="absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-blue-400 transition-colors" size={18} />
            <input
              type="text"
              placeholder="Search Member, Center, or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-900/50 border border-white/10 rounded-xl sm:rounded-2xl py-3 sm:py-3.5 pl-10 sm:pl-12 pr-10 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all text-white placeholder:text-slate-500 backdrop-blur-sm shadow-xl"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                aria-label="Clear search"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {/* Content Area */}
          <div className="min-h-[320px]">
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5 lg:gap-6">
                {[1, 2, 3, 4, 5, 6].map(i => <LoadingCard key={i} />)}
              </div>
            ) : selectedCenter === null ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5 lg:gap-6 animate-fade-in">
                {centers.length === 0 ? (
                  <div className="col-span-full py-16 sm:py-20 px-4 bg-slate-900/40 rounded-2xl sm:rounded-3xl border border-dashed border-white/10 flex flex-col items-center justify-center text-center text-slate-500">
                    <Building2 size={44} className="mb-3 opacity-25" />
                    <p className="text-base sm:text-lg font-bold text-slate-300">No Centers Found</p>
                    <p className="text-xs sm:text-sm mt-1">Try searching for a different name or ID</p>
                  </div>
                ) : (
                  (() => {
                    let lastDate = null;
                    return centers.map((center) => {
                      const centerDate = new Date(center.latestDate).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric'
                      });
                      const showSeparator = centerDate !== lastDate;
                      lastDate = centerDate;

                      return (
                        <React.Fragment key={center.center_id}>
                          {showSeparator && (
                            <div className="col-span-full py-2 sm:py-3 mt-2 sm:mt-4 first:mt-0">
                              <div className="flex items-center gap-3 sm:gap-4">
                                <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-white/10 to-white/10"></div>
                                <div className="flex items-center gap-2 px-4 sm:px-6 py-1.5 sm:py-2 bg-slate-900/80 backdrop-blur-md border border-white/10 rounded-full shadow-lg">
                                  <Calendar size={13} className="text-blue-500" />
                                  <span className="text-[10px] font-black text-white uppercase tracking-[0.18em]">{centerDate}</span>
                                </div>
                                <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent via-white/10 to-white/10"></div>
                              </div>
                            </div>
                          )}
                          <CenterCard
                            center={center}
                            onClick={() => setSelectedCenter(center.center_id)}
                          />
                        </React.Fragment>
                      );
                    });
                  })()
                )}
              </div>
            ) : (
              <div className="space-y-4 sm:space-y-6 animate-fade-in">
                {/* Drill-down Header */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    onClick={handleBackToCenters}
                    className="flex items-center gap-2 text-slate-300 hover:text-white transition-all active:scale-95 group bg-slate-900/70 px-3 py-2 rounded-xl border border-white/10 hover:border-blue-500/40"
                  >
                    <ArrowLeft size={16} className="group-hover:-translate-x-0.5 transition-transform" />
                    <span className="text-xs sm:text-sm font-bold uppercase tracking-wider">Back to Centers</span>
                  </button>

                  <div className="flex items-center gap-2.5 px-3.5 py-2 bg-blue-600/10 rounded-xl border border-blue-500/20 max-w-full">
                    <Building2 size={15} className="text-blue-400 shrink-0" />
                    <span className="text-white font-bold text-xs sm:text-sm truncate">{groupedCenters[selectedCenter]?.center_name}</span>
                    <span className="text-slate-400 font-mono text-[11px] shrink-0">#{selectedCenter}</span>
                  </div>
                </div>

                {/* Mobile Member Cards (< md) */}
                <div className="md:hidden space-y-3">
                  {(() => {
                    let lastDate = null;
                    return filteredMembers.length === 0 ? (
                      <div className="glass-card rounded-2xl p-10 text-center">
                        <div className="flex flex-col items-center gap-3 opacity-40">
                          <Layers size={40} />
                          <p className="text-slate-400 text-sm font-medium italic">No members found in this center.</p>
                        </div>
                      </div>
                    ) : (
                      filteredMembers.map((item) => {
                        const rawDate = activeTab === 'queue' ? item.created_at : item.credited_at;
                        const itemDate = new Date(rawDate).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric'
                        });
                        const showSeparator = itemDate !== lastDate;
                        lastDate = itemDate;
                        const isSpinning = spinningLoanIds.has(item.id);

                        return (
                          <React.Fragment key={item.id}>
                            {showSeparator && (
                              <div className="py-2">
                                <div className="flex items-center gap-3">
                                  <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-white/10 to-white/10"></div>
                                  <div className="flex items-center gap-1.5 px-4 py-1.5 bg-slate-900/90 border border-white/10 rounded-full">
                                    <Calendar size={12} className="text-blue-500" />
                                    <span className="text-[10px] font-black text-white uppercase tracking-[0.15em]">{itemDate}</span>
                                  </div>
                                  <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent via-white/10 to-white/10"></div>
                                </div>
                              </div>
                            )}
                            <div className={`glass-card rounded-2xl p-4 transition-all duration-300 ${isSpinning ? 'opacity-40 scale-[0.98] bg-emerald-500/10 pointer-events-none' : ''}`}>
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-0">
                                  {item.passbook_image_url ? (
                                    <img
                                      src={item.passbook_image_url}
                                      alt="Passbook"
                                      className="w-12 h-12 rounded-xl object-cover cursor-zoom-in border border-white/10 shrink-0 shadow-md"
                                      onClick={() => setLightboxImage(item.passbook_image_url)}
                                    />
                                  ) : (
                                    <div className="w-12 h-12 rounded-xl bg-slate-800 flex items-center justify-center text-slate-500 border border-dashed border-slate-700 shrink-0">
                                      <CreditCard size={18} />
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <p className="text-white font-black text-sm uppercase tracking-tight leading-snug truncate">{item.member_name}</p>
                                    <p className="text-[10px] text-emerald-400 font-bold tracking-wider uppercase mt-0.5 truncate">
                                      LN: {item.members?.member_no || 'N/A'}
                                    </p>
                                  </div>
                                </div>

                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                                  activeTab === 'queue'
                                    ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                                    : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                }`}>
                                  {activeTab === 'queue' ? 'SANCTIONED' : 'CREDITED'}
                                </span>
                              </div>

                              <div className="flex items-center justify-between gap-2 pt-3 mt-3 border-t border-white/5">
                                <div className="flex items-center gap-1.5">
                                  <Banknote size={15} className="text-emerald-400 shrink-0" />
                                  <span className="text-white font-black text-base font-mono">₹{item.amount_sanctioned?.toLocaleString()}</span>
                                </div>
                                <p className="text-[10px] text-slate-400 text-right">
                                  {new Date(rawDate).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' })} | {new Date(rawDate).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
                                </p>
                              </div>

                              {activeTab === 'queue' && (
                                <div className="mt-3.5">
                                  {isSpinning ? (
                                    <div className="w-full py-2.5 flex items-center justify-center gap-2 text-xs font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                                      <Loader2 size={15} className="animate-spin text-emerald-400" /> Crediting...
                                    </div>
                                  ) : (
                                    <button
                                      onClick={() => openConfirmModal(item)}
                                      className="w-full btn-primary py-3 text-xs flex items-center justify-center gap-2"
                                    >
                                      Confirm Credit <ChevronRight size={15} />
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </React.Fragment>
                        );
                      })
                    );
                  })()}
                </div>

                {/* Desktop Table View (>= md) */}
                <div className="hidden md:block glass-card rounded-2xl overflow-hidden shadow-2xl">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="bg-slate-800/30 border-b border-white/5 font-bold text-slate-500 text-[10px] uppercase tracking-widest">
                          <th className="px-6 py-5">Member Information</th>
                          <th className="px-6 py-5">Sanctioned Amount</th>
                          <th className="px-6 py-5">Current Status</th>
                          <th className="px-6 py-5 text-right">Operation</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {(() => {
                          let lastDate = null;
                          return filteredMembers.length === 0 ? (
                            <EmptyRow message="No members found in this center." />
                          ) : (
                            filteredMembers.map((item) => {
                              const itemDate = new Date(activeTab === 'queue' ? item.created_at : item.credited_at).toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric'
                              });
                              const showSeparator = itemDate !== lastDate;
                              lastDate = itemDate;

                              return (
                                <React.Fragment key={item.id}>
                                  {showSeparator && (
                                    <tr>
                                      <td colSpan="4" className="px-6 py-6">
                                        <div className="flex items-center gap-4">
                                          <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-white/10 to-white/10"></div>
                                          <div className="flex items-center gap-2 px-6 py-2 bg-slate-900/80 backdrop-blur-md border border-white/10 rounded-full shadow-2xl">
                                            <Calendar size={14} className="text-blue-500" />
                                            <span className="text-[10px] font-black text-white uppercase tracking-[0.2em]">{itemDate}</span>
                                          </div>
                                          <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent via-white/10 to-white/10"></div>
                                        </div>
                                      </td>
                                    </tr>
                                  )}
                                  <tr className={`group transition-all duration-300 ${spinningLoanIds.has(item.id) ? 'opacity-40 scale-[0.98] bg-emerald-500/10 pointer-events-none' : 'hover:bg-white/5'}`}>
                                    <td className="px-6 py-4">
                                      <div className="flex items-center gap-4">
                                        {item.passbook_image_url ? (
                                          <img
                                            src={item.passbook_image_url}
                                            alt="Passbook"
                                            className="w-12 h-12 rounded-lg object-cover cursor-zoom-in border border-white/10 hover:border-blue-500/50 transition-all shadow-lg"
                                            onClick={() => setLightboxImage(item.passbook_image_url)}
                                          />
                                        ) : (
                                          <div className="w-12 h-12 rounded-lg bg-slate-800 flex items-center justify-center text-slate-600 border border-dashed border-slate-700">
                                            <CreditCard size={20} />
                                          </div>
                                        )}
                                        <div>
                                          <p className="text-white font-black text-base uppercase tracking-tight leading-none mb-1">{item.member_name}</p>
                                          <p className="text-[10px] text-emerald-500 font-bold tracking-widest uppercase">LN Number: {item.members?.member_no || 'N/A'}</p>
                                        </div>
                                      </div>
                                    </td>
                                    <td className="px-6 py-4">
                                      <div className="flex items-center gap-1.5">
                                        <Banknote size={14} className="text-emerald-500" />
                                        <span className="text-white font-black text-lg font-mono">₹{item.amount_sanctioned?.toLocaleString()}</span>
                                      </div>
                                    </td>
                                    <td className="px-6 py-4 text-xs font-bold">
                                      {activeTab === 'queue' ? (
                                        <div className="space-y-1">
                                          <span className="px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/20 shadow-sm animate-pulse-subtle">
                                            SANCTIONED
                                          </span>
                                          <p className="text-[10px] text-slate-500 font-normal ml-1">
                                            {new Date(item.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' })} | {new Date(item.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })}
                                          </p>
                                        </div>
                                      ) : (
                                        <div className="space-y-1">
                                          <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-sm">
                                            CREDITED
                                          </span>
                                          <p className="text-[10px] text-slate-500 font-normal ml-1">
                                            {new Date(item.credited_at).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' })} | {new Date(item.credited_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })}
                                          </p>
                                        </div>
                                      )}
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                      {activeTab === 'queue' ? (
                                        spinningLoanIds.has(item.id) ? (
                                          <span className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-xl shadow-lg">
                                            <Loader2 size={14} className="animate-spin text-emerald-400" /> Crediting...
                                          </span>
                                        ) : (
                                          <button
                                            onClick={() => openConfirmModal(item)}
                                            className="btn-primary px-4 py-2 text-xs inline-flex ml-auto items-center gap-2 group-hover:px-5 transition-all"
                                          >
                                            Confirm Credit <ChevronRight size={14} />
                                          </button>
                                        )
                                      ) : (
                                        <button className="p-2 hover:bg-white/5 rounded-lg text-slate-500 transition-colors">
                                          <MoreVertical size={18} />
                                        </button>
                                      )}
                                    </td>
                                  </tr>
                                </React.Fragment>
                              );
                            })
                          );
                        })()}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4">
          <div
            className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm transition-opacity"
            onClick={() => !isProcessing && setShowConfirmModal(false)}
          ></div>
          <div className="bg-slate-900 border border-white/10 rounded-2xl sm:rounded-3xl w-full max-w-md max-h-[90dvh] overflow-y-auto p-5 sm:p-7 shadow-2xl relative animate-fade-in">
            <button
              disabled={isProcessing}
              onClick={() => setShowConfirmModal(false)}
              className="absolute top-4 right-4 p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
              aria-label="Close modal"
            >
              <X size={18} />
            </button>

            <div className="flex flex-col items-center text-center">
              <div className="w-12 h-12 sm:w-14 sm:h-14 bg-amber-500/10 rounded-2xl flex items-center justify-center mb-4 text-amber-500 border border-amber-500/20">
                <AlertTriangle size={28} />
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-white mb-2">Confirm Financial Credit</h3>
              <p className="text-slate-400 text-xs sm:text-sm mb-5 leading-relaxed">
                You are about to authorize a credit of <span className="text-white font-bold">₹{selectedLoan?.amount_sanctioned?.toLocaleString()}</span> for <span className="text-white font-bold">{selectedLoan?.member_name}</span>.
              </p>

              {/* Passbook Preview in Modal */}
              <div className="w-full mb-5 relative group">
                <p className="text-[10px] text-slate-500 uppercase tracking-widest font-black mb-2 text-left ml-1">Member Passbook Verification</p>
                {selectedLoan?.passbook_image_url ? (
                  <div className="relative rounded-2xl overflow-hidden border border-white/10 aspect-video bg-slate-950">
                    <img
                      src={selectedLoan.passbook_image_url}
                      alt="Full Passbook"
                      className="w-full h-full object-contain cursor-zoom-in hover:scale-105 transition-transform duration-500"
                      onClick={() => setLightboxImage(selectedLoan.passbook_image_url)}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none"></div>
                    <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5 text-[10px] text-slate-200 font-bold bg-black/50 backdrop-blur-md px-2 py-1 rounded-md">
                      <CreditCard size={12} className="text-blue-400" /> Tap to Zoom Bank Details
                    </div>
                  </div>
                ) : (
                  <div className="w-full aspect-video rounded-2xl bg-slate-800/50 border border-dashed border-slate-700 flex flex-col items-center justify-center gap-2">
                    <AlertTriangle size={28} className="text-slate-600" />
                    <p className="text-xs text-slate-500 font-bold">PASSBOOK IMAGE MISSING</p>
                  </div>
                )}
              </div>

              <div className="w-full space-y-2.5">
                <button
                  disabled={isProcessing}
                  onClick={handleCredit}
                  className="w-full btn-primary py-3.5 text-sm flex items-center justify-center gap-2"
                >
                  {isProcessing ? <Loader2 className="animate-spin" /> : "Authorize & Mark Credited"}
                </button>
                <button
                  disabled={isProcessing}
                  onClick={() => setShowConfirmModal(false)}
                  className="w-full py-3 text-xs sm:text-sm font-semibold text-slate-400 hover:text-white transition-colors"
                >
                  Cancel Operation
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-[200] bg-black/95 backdrop-blur-xl flex items-center justify-center p-4 lg:p-12 animate-fade-in"
          onClick={() => setLightboxImage(null)}
        >
          <button
            className="absolute top-4 right-4 sm:top-8 sm:right-8 p-2.5 rounded-full bg-black/60 border border-white/10 text-white/80 hover:text-white transition-colors"
            onClick={() => setLightboxImage(null)}
            aria-label="Close image preview"
          >
            <X size={24} />
          </button>
          <img
            src={lightboxImage}
            alt="Full View"
            className="max-w-full max-h-full object-contain rounded-xl shadow-2xl animate-zoom-in"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};

function CenterCard({ center, onClick }) {
  return (
    <button
      onClick={onClick}
      className="glass-card w-full p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-white/5 group hover:border-blue-500/50 active:scale-[0.99] transition-all text-left flex flex-col h-full relative overflow-hidden"
    >
      {/* Decorative background element */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 rounded-full blur-3xl -mr-16 -mt-16 group-hover:bg-blue-500/10 transition-colors"></div>

      <div className="flex justify-between items-start mb-4 sm:mb-5 relative z-10 w-full">
        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-slate-800 flex items-center justify-center text-blue-400 group-hover:scale-105 group-hover:bg-blue-600 group-hover:text-white transition-all duration-300 shadow-lg shrink-0">
          <Building2 size={20} className="sm:w-6 sm:h-6" />
        </div>
        <div className="text-right">
          <p className="text-[9px] sm:text-[10px] text-slate-500 font-black tracking-widest uppercase mb-0.5 sm:mb-1">Center ID</p>
          <p className="text-xs font-mono text-white bg-white/5 px-2 py-0.5 sm:py-1 rounded-md border border-white/5">#{center.center_id}</p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 mb-2 relative z-10 w-full">
        <h3 className="text-base sm:text-xl font-black text-white uppercase tracking-tight group-hover:text-blue-400 transition-colors line-clamp-1">
          {center.center_name}
        </h3>
        <ChevronRight size={18} className="text-slate-500 group-hover:text-blue-400 group-hover:translate-x-0.5 transition-all shrink-0" />
      </div>

      <div className="mt-auto pt-4 sm:pt-5 border-t border-white/5 flex items-end justify-between gap-3 relative z-10 w-full">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400 shrink-0">
            <Users size={15} />
          </div>
          <div>
            <p className="text-[9px] sm:text-[10px] text-slate-500 font-extrabold uppercase leading-none">Members</p>
            <p className="text-sm font-black text-white mt-0.5">{center.count}</p>
          </div>
        </div>
        <div className="text-right">
          <div className="mb-1.5 sm:mb-2">
            <p className="text-[9px] sm:text-[10px] text-slate-500 font-extrabold uppercase leading-none mb-0.5">Latest Update</p>
            <p className="text-blue-400 font-bold text-[10px]">
              {new Date(center.latestDate).toLocaleDateString('en-IN')} | {new Date(center.latestDate).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
            </p>
          </div>
          <p className="text-[9px] sm:text-[10px] text-slate-500 font-extrabold uppercase leading-none mb-0.5">Total Limit</p>
          <p className="text-emerald-400 font-black text-base sm:text-lg font-mono leading-none">₹{center.total_amount?.toLocaleString()}</p>
        </div>
      </div>
    </button>
  );
}

function LoadingCard() {
  return (
    <div className="glass-card p-5 sm:p-6 rounded-2xl sm:rounded-3xl border border-white/5 animate-pulse overflow-hidden bg-slate-900/40">
      <div className="flex justify-between items-start mb-5">
        <div className="w-11 h-11 rounded-2xl bg-white/5"></div>
        <div className="w-16 h-4 bg-white/5 rounded-full"></div>
      </div>
      <div className="h-6 bg-white/5 rounded-full w-3/4 mb-6"></div>
      <div className="pt-5 border-t border-white/5 flex justify-between">
        <div className="w-20 h-8 bg-white/5 rounded-lg"></div>
        <div className="w-24 h-8 bg-white/5 rounded-lg"></div>
      </div>
    </div>
  );
}

const SidebarItem = ({ icon: Icon, label, active = false, collapsed = false, badge = null, onClick }) => (
  <button
    onClick={onClick}
    title={collapsed ? label : undefined}
    className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${
      collapsed ? 'lg:justify-center lg:px-2' : ''
    } ${
      active
        ? 'bg-blue-600/15 text-white shadow-sm ring-1 ring-blue-500/30'
        : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
    } whitespace-nowrap`}
  >
    <Icon size={20} className={`shrink-0 ${active ? 'text-blue-400' : ''}`} />
    <span className={`font-semibold text-sm ${collapsed ? 'lg:hidden' : ''}`}>{label}</span>
    {badge !== null && badge !== undefined && (
      <span
        className={`ml-auto px-2 py-0.5 text-[10px] font-bold rounded-full ${
          collapsed ? 'lg:hidden' : ''
        } ${
          active
            ? 'bg-blue-500/25 text-blue-300 border border-blue-500/30'
            : 'bg-white/5 text-slate-400 border border-white/10'
        }`}
      >
        {badge}
      </span>
    )}
    {badge === null && active && (
      <div className={`ml-auto w-1.5 h-1.5 rounded-full bg-blue-500 shadow-lg shadow-blue-500/50 ${collapsed ? 'lg:hidden' : ''}`}></div>
    )}
  </button>
);

const StatCard = ({ label, value, icon: Icon, color, isStatus = false }) => (
  <div className="glass-card p-3.5 sm:p-5 lg:p-6 rounded-xl sm:rounded-2xl border border-white/5 group hover:border-blue-500/30 transition-all">
    <div className="flex items-center sm:items-start justify-between gap-2 sm:gap-3">
      <div className={`p-2 sm:p-3 rounded-xl bg-slate-800/60 ${color} group-hover:scale-105 transition-transform shrink-0`}>
        <Icon size={18} className="sm:w-5 sm:h-5" />
      </div>
      <div className="text-right min-w-0">
        <p className="text-[9px] sm:text-[10px] text-slate-400 uppercase tracking-wider font-black leading-tight truncate">{label}</p>
        <p className={`text-lg sm:text-2xl font-black mt-1 sm:mt-1.5 tracking-tight ${color} flex items-center justify-end gap-1.5`}>
          {isStatus && <span className="w-2 h-2 rounded-full bg-current animate-pulse shrink-0"></span>}
          <span className="truncate">{value}</span>
        </p>
      </div>
    </div>
  </div>
);

const LoadingRows = () => (
  <>
    {[1, 2, 3].map((i) => (
      <tr key={i} className="animate-pulse">
        <td colSpan="4" className="px-6 py-6 font-mono text-center">
          <div className="h-4 bg-white/5 rounded-full w-3/4 mx-auto"></div>
        </td>
      </tr>
    ))}
  </>
);

const EmptyRow = ({ message }) => (
  <tr>
    <td colSpan="4" className="px-6 py-20 text-center">
      <div className="flex flex-col items-center gap-3 grayscale opacity-30">
        <Layers size={48} />
        <p className="text-slate-500 text-sm font-medium italic">{message}</p>
      </div>
    </td>
  </tr>
);

const LayoutDashboardIcon = ({ size }) => <LayoutDashboard size={size} />;

export default Dashboard;
