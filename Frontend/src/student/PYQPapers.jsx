import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import useBackButton from '../hooks/useBackButton';
import {
    ArrowLeft, ChevronDown, ChevronUp,
    Sliders, ChevronRight, FileText, Search,
    Loader2, X, Lock, FolderOpen
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import api from '../api/axios';

const STATUS_BAR_H = 28.5;

// MHT CET PYQ papers list (kept as-is, independent of student's selected class/batch)
const MHT_CET_PAPERS = [
    {
        year: "2025",
        papersCount: 16,
        items: [
            { id: "cet-2025-s1", title: "MHT CET 2025 (19 Apr Shift 1)", date: "19 Apr 2025", questions: 150, time: "180 mins" },
            { id: "cet-2025-s2", title: "MHT CET 2025 (19 Apr Shift 2)", date: "19 Apr 2025", questions: 150, time: "180 mins" },
            { id: "cet-2025-s3", title: "MHT CET 2025 (20 Apr Shift 1)", date: "20 Apr 2025", questions: 150, time: "180 mins" },
            { id: "cet-2025-s4", title: "MHT CET 2025 (20 Apr Shift 2)", date: "20 Apr 2025", questions: 150, time: "180 mins" },
            { id: "cet-2025-s5", title: "MHT CET 2025 (21 Apr Shift 1)", date: "21 Apr 2025", questions: 150, time: "180 mins" },
            { id: "cet-2025-s6", title: "MHT CET 2025 (21 Apr Shift 2)", date: "21 Apr 2025", questions: 150, time: "180 mins" },
            { id: "cet-2025-s7", title: "MHT CET 2025 (22 Apr Shift 1)", date: "22 Apr 2025", questions: 150, time: "180 mins" },
            { id: "cet-2025-s8", title: "MHT CET 2025 (22 Apr Shift 2)", date: "22 Apr 2025", questions: 150, time: "180 mins" },
        ]
    },
    {
        year: "2024",
        papersCount: 16,
        items: [
            { id: "cet-2024-s1", title: "MHT CET 2024 (16 May Shift 1)", date: "16 May 2024", questions: 150, time: "180 mins" },
            { id: "cet-2024-s2", title: "MHT CET 2024 (16 May Shift 2)", date: "16 May 2024", questions: 150, time: "180 mins" },
            { id: "cet-2024-s3", title: "MHT CET 2024 (17 May Shift 1)", date: "17 May 2024", questions: 150, time: "180 mins" },
            { id: "cet-2024-s4", title: "MHT CET 2024 (17 May Shift 2)", date: "17 May 2024", questions: 150, time: "180 mins" },
        ]
    },
    {
        year: "2023",
        papersCount: 10,
        items: [
            { id: "cet-2023-s1", title: "MHT CET 2023 (09 May Shift 1)", date: "09 May 2023", questions: 150, time: "180 mins" },
            { id: "cet-2023-s2", title: "MHT CET 2023 (09 May Shift 2)", date: "09 May 2023", questions: 150, time: "180 mins" },
        ]
    },
    {
        year: "2022",
        papersCount: 8,
        items: [
            { id: "cet-2022-s1", title: "MHT CET 2022 (05 Aug Shift 1)", date: "05 Aug 2022", questions: 150, time: "180 mins" },
            { id: "cet-2022-s2", title: "MHT CET 2022 (05 Aug Shift 2)", date: "05 Aug 2022", questions: 150, time: "180 mins" },
        ]
    },
    {
        year: "2021",
        papersCount: 10,
        items: [
            { id: "cet-2021-s1", title: "MHT CET 2021 (20 Sep Shift 1)", date: "20 Sep 2021", questions: 150, time: "180 mins" },
            { id: "cet-2021-s2", title: "MHT CET 2021 (20 Sep Shift 2)", date: "20 Sep 2021", questions: 150, time: "180 mins" },
        ]
    },
    {
        year: "2020",
        papersCount: 14,
        items: [
            { id: "cet-2020-s1", title: "MHT CET 2020 (12 Oct Shift 1)", date: "12 Oct 2020", questions: 150, time: "180 mins" },
            { id: "cet-2020-s2", title: "MHT CET 2020 (12 Oct Shift 2)", date: "12 Oct 2020", questions: 150, time: "180 mins" },
        ]
    }
];

const resolveFileUrl = (fileUrl) => {
    if (!fileUrl) return '';
    if (fileUrl.startsWith('http://') || fileUrl.startsWith('https://')) return fileUrl;
    const base =
        (typeof window !== 'undefined' && window.__API_URL__) ||
        api.defaults.baseURL ||
        import.meta.env.VITE_API_BASE_URL ||
        'http://localhost:5000/api';
    const cleanBase = base.replace(/\/api\/?$/, '').replace(/\/$/, '');
    const cleanPath = fileUrl.startsWith('/') ? fileUrl : `/${fileUrl}`;
    return `${cleanBase}${cleanPath}`;
};

export default function PYQPapers() {
    const navigate = useNavigate();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [activeExamTab, setActiveExamTab] = useState(() => {
        try {
            return sessionStorage.getItem('pyq_papers_active_tab') || 'MHT_CET';
        } catch {
            return 'MHT_CET';
        }
    });

    const [activeYearFilter, setActiveYearFilter] = useState("All");
    const [expandedYears, setExpandedYears] = useState({ "2025": true });
    const [expandedHscSections, setExpandedHscSections] = useState({});
    const [searchQuery, setSearchQuery] = useState("");
    const [sortByNewest, setSortByNewest] = useState(true);
    const [showFilters, setShowFilters] = useState(false);

    // HSC institute papers state
    const [hscSections, setHscSections] = useState([]);
    const [hscLoading, setHscLoading] = useState(true);
    const [hscError, setHscError] = useState("");

    const [toastMessage, setToastMessage] = useState("");

    const showToast = (msg) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(""), 2000);
    };

    const switchExamTab = (tab) => {
        if (tab === activeExamTab) return;
        setActiveExamTab(tab);
        try {
            sessionStorage.setItem('pyq_papers_active_tab', tab);
        } catch { /* ignore storage errors */ }
        setActiveYearFilter("All");
        setSearchQuery("");
        setShowFilters(false);
    };

    const fetchHscPapers = async () => {
        setHscLoading(true);
        setHscError("");
        try {
            const res = await api.get('/student/hsc-pyq-papers');
            const list = Array.isArray(res.data) ? res.data : [];
            setHscSections(list);
            if (list.length > 0) {
                setExpandedHscSections((prev) =>
                    Object.keys(prev).length > 0 ? prev : { [list[0]._id]: true }
                );
            }
        } catch (err) {
            setHscError(err.response?.data?.message || "Could not load HSC PYQ papers");
        } finally {
            setHscLoading(false);
        }
    };

    useEffect(() => {
        fetchHscPapers();
    }, []);

    const handleBack = () => {
        if (showFilters) {
            setShowFilters(false);
            return true;
        }
        if (window.history.state && window.history.state.idx > 0) {
            navigate(-1);
        } else {
            navigate('/student/library', { replace: true });
        }
        return true;
    };

    useBackButton(() => {
        if (showFilters) {
            setShowFilters(false);
            return true;
        }
        return false;
    }, showFilters);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (showFilters && !e.target.closest('.filter-container')) {
                setShowFilters(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [showFilters]);

    // Filter options & processed list depending on active toggle
    const yearOptions = useMemo(() => {
        if (activeExamTab === 'MHT_CET') {
            return ["All", ...MHT_CET_PAPERS.map((g) => g.year)];
        }
        return ["All", ...hscSections.map((s) => s.name)];
    }, [activeExamTab, hscSections]);

    const processedMhtData = useMemo(() => {
        const list = MHT_CET_PAPERS.map((group) => {
            const filteredItems = group.items.filter((item) =>
                item.title.toLowerCase().includes(searchQuery.toLowerCase())
            );
            return { ...group, filteredItems };
        }).filter((group) => {
            if (activeYearFilter !== "All" && group.year !== activeYearFilter) return false;
            return group.filteredItems.length > 0;
        });
        return sortByNewest ? list : [...list].reverse();
    }, [searchQuery, activeYearFilter, sortByNewest]);

    const processedHscData = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const list = hscSections
            .map((sec) => {
                const sectionMatches = sec.name.toLowerCase().includes(q);
                const filteredPapers = (sec.papers || []).filter(
                    (p) => !q || sectionMatches || p.title.toLowerCase().includes(q)
                );
                return { ...sec, filteredPapers };
            })
            .filter((sec) => {
                if (activeYearFilter !== "All" && sec.name !== activeYearFilter) return false;
                if (q) return sec.filteredPapers.length > 0;
                return true;
            });
        return sortByNewest ? list : [...list].reverse();
    }, [hscSections, searchQuery, activeYearFilter, sortByNewest]);

    const totalCount =
        activeExamTab === 'MHT_CET'
            ? processedMhtData.reduce((acc, curr) => acc + curr.filteredItems.length, 0)
            : processedHscData.reduce((acc, curr) => acc + curr.filteredPapers.length, 0);

    const toggleAccordion = (year) => {
        setExpandedYears((prev) => ({
            ...prev,
            [year]: !prev[year],
        }));
    };

    const toggleHscAccordion = (sectionId) => {
        setExpandedHscSections((prev) => ({
            ...prev,
            [sectionId]: !prev[sectionId],
        }));
    };

    const openHscPdf = (paper) => {
        if (!paper?.fileUrl) return;
        navigate('/student/library/pdf', {
            state: {
                pdfUrl: resolveFileUrl(paper.fileUrl),
                title: paper.title || 'HSC PYQ Paper',
                from: '/student/pyq/papers',
            },
        });
    };

    return (
        <div
            className="fixed inset-0 z-[600] flex flex-col transition-all duration-300"
            style={{
                background: isDark ? '#0E131F' : '#F8FAFF',
            }}
        >
            {/* Toast */}
            {toastMessage && (
                <div style={{
                    position: 'fixed',
                    bottom: 30,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    backgroundColor: '#10B981',
                    color: '#FFFFFF',
                    padding: '10px 20px',
                    borderRadius: 30,
                    fontSize: 12,
                    fontWeight: 700,
                    zIndex: 10000,
                    boxShadow: '0 10px 25px rgba(16,185,129,0.3)',
                    animation: 'fadeUp 0.2s ease-out'
                }}>
                    {toastMessage}
                </div>
            )}

            {/* Sticky Header */}
            <div
                className={`flex-shrink-0 sticky top-0 z-40 px-5 pb-4 flex flex-col gap-3.5 ${isDark ? 'bg-[#0E131F]' : 'bg-[#F8FAFF]'}`}
                style={{ paddingTop: STATUS_BAR_H + 8 }}
            >
                <div className="flex items-center gap-2">
                    <button
                        onClick={handleBack}
                        className={`w-10 h-10 -ml-2 flex items-center justify-center rounded-xl active:scale-95 transition-colors ${isDark ? 'text-white' : 'text-slate-800'}`}
                    >
                        <ArrowLeft size={24} />
                    </button>

                    <div>
                        <h1 className={`text-[17px] font-bold leading-tight ${isDark ? 'text-white' : 'text-slate-800'}`}>
                            PYQ Papers
                        </h1>
                        <p className={`text-[11px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                            Previous Year Question Papers
                        </p>
                    </div>
                </div>

                {/* Two Toggles: MHT CET PYQ Papers vs HSC PYQ Papers */}
                <div
                    className={`p-1 rounded-xl grid grid-cols-2 gap-1 border ${
                        isDark
                            ? 'bg-[#161C26] border-[#2A3441]'
                            : 'bg-slate-100 border-slate-200'
                    }`}
                >
                    <button
                        type="button"
                        onClick={() => switchExamTab('MHT_CET')}
                        className={`py-2.5 px-3 rounded-lg text-[12px] font-bold transition-all ${
                            activeExamTab === 'MHT_CET'
                                ? isDark
                                    ? 'bg-[#3B82F6] text-white shadow-sm'
                                    : 'bg-white text-slate-900 shadow-sm'
                                : isDark
                                    ? 'text-slate-400 hover:text-slate-200'
                                    : 'text-slate-500 hover:text-slate-800'
                        }`}
                    >
                        MHT CET PYQ Papers
                    </button>

                    <button
                        type="button"
                        onClick={() => switchExamTab('HSC')}
                        className={`py-2.5 px-3 rounded-lg text-[12px] font-bold transition-all ${
                            activeExamTab === 'HSC'
                                ? isDark
                                    ? 'bg-[#3B82F6] text-white shadow-sm'
                                    : 'bg-white text-slate-900 shadow-sm'
                                : isDark
                                    ? 'text-slate-400 hover:text-slate-200'
                                    : 'text-slate-500 hover:text-slate-800'
                        }`}
                    >
                        HSC PYQ Papers
                    </button>
                </div>

                {/* Horizontal Filter Row */}
                <div className="flex gap-2 items-center w-full filter-container">
                    <button
                        onClick={() => setShowFilters(!showFilters)}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '10px 14px',
                            borderRadius: 10,
                            border: isDark ? '1px solid #2A3441' : '1px solid #E2E8F0',
                            background: isDark ? '#161C26' : '#FFFFFF',
                            color: (showFilters || activeYearFilter !== 'All') ? '#3B82F6' : (isDark ? '#94A3B8' : '#64748B'),
                            cursor: 'pointer',
                            flexShrink: 0
                        }}
                    >
                        <div className="relative">
                            <Sliders size={18} />
                            {activeYearFilter !== "All" && (
                                <span className="absolute -top-1.5 -right-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white ring-2 ring-white dark:ring-[#161C26]">
                                    1
                                </span>
                            )}
                        </div>
                    </button>

                    {showFilters ? (
                        <div className="flex gap-2 items-center overflow-x-auto no-scrollbar flex-1" style={{ scrollbarWidth: 'none' }}>
                            {yearOptions.map((yr) => {
                                const isActive = activeYearFilter === yr;
                                return (
                                    <button
                                        key={yr}
                                        onClick={() => {
                                            setActiveYearFilter(yr);
                                            setShowFilters(false);
                                        }}
                                        style={{
                                            padding: '8px 16px',
                                            borderRadius: 10,
                                            border: isActive ? '1px solid #3B82F6' : (isDark ? '1px solid #2A3441' : '1px solid #E2E8F0'),
                                            background: isActive ? '#3B82F6' : (isDark ? '#161C26' : '#FFFFFF'),
                                            color: isActive ? '#FFFFFF' : (isDark ? '#E2E8F0' : '#64748B'),
                                            fontSize: 12,
                                            fontWeight: 750,
                                            cursor: 'pointer',
                                            flexShrink: 0,
                                            whiteSpace: 'nowrap',
                                            transition: 'all 0.15s ease'
                                        }}
                                    >
                                        {yr}
                                    </button>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="relative flex-1">
                            <Search
                                size={18}
                                className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}
                            />
                            <input
                                type="text"
                                placeholder={activeExamTab === 'MHT_CET' ? "Search MHT CET papers..." : "Search HSC papers or years..."}
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className={`w-full py-2.5 pl-10 pr-4 text-sm font-semibold rounded-xl border outline-none transition-all ${isDark
                                    ? 'bg-[#161C26] border-[#2A3441] text-white placeholder-slate-500 focus:border-blue-500'
                                    : 'bg-white border-slate-200 text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10'
                                    }`}
                            />
                            {searchQuery && (
                                <button
                                    onClick={() => setSearchQuery("")}
                                    className={`absolute right-3 top-1/2 -translate-y-1/2 p-0.5 rounded-full ${isDark ? 'text-slate-400 hover:bg-slate-800' : 'text-slate-400 hover:bg-slate-100'}`}
                                >
                                    <X size={14} />
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Sub-status Row */}
            <div className="px-5 py-2 flex items-center justify-between flex-shrink-0">
                <span style={{ fontSize: 11, fontWeight: 700, color: '#94A3B8' }}>
                    {activeExamTab === 'MHT_CET'
                        ? `Showing all PYQ mock (${totalCount})`
                        : `Showing HSC PYQ papers (${totalCount})`}
                </span>

                <button
                    onClick={() => setSortByNewest(!sortByNewest)}
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                        border: 'none',
                        background: 'transparent',
                        color: '#3B82F6',
                        fontSize: 11,
                        fontWeight: 800,
                        cursor: 'pointer'
                    }}
                >
                    <span>Sort</span>
                    <span style={{ fontSize: 13 }}>{sortByNewest ? "↓↑" : "↑↓"}</span>
                </button>
            </div>

            {/* Scrollable Container */}
            <div className="flex-1 overflow-y-auto pb-8 space-y-2.5 no-scrollbar">
                {activeExamTab === 'MHT_CET' ? (
                    processedMhtData.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '60px 20px' }}>
                            <FileText size={48} style={{ color: '#94A3B8', margin: '0 auto 16px', opacity: 0.5 }} />
                            <h3 style={{ fontSize: 15, fontWeight: 800, color: isDark ? '#FFFFFF' : '#334155', margin: 0 }}>
                                No papers found
                            </h3>
                            <p style={{ fontSize: 12, color: '#94A3B8', marginTop: 4 }}>
                                Try adjusting your search criteria or filter.
                            </p>
                        </div>
                    ) : (
                        processedMhtData.map((group) => {
                            const isOpen = !!expandedYears[group.year];
                            return (
                                <div
                                    key={group.year}
                                    style={{
                                        borderTop: isDark ? '1px solid rgba(255, 255, 255, 0.05)' : '1px solid #E2E8F0',
                                        borderBottom: isDark ? '1px solid rgba(255, 255, 255, 0.05)' : '1px solid #E2E8F0',
                                        background: isDark ? '#161C26' : '#FFFFFF',
                                        overflow: 'hidden'
                                    }}
                                >
                                    <button
                                        onClick={() => toggleAccordion(group.year)}
                                        style={{
                                            width: '100%',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            padding: '16px 20px',
                                            border: 'none',
                                            background: 'transparent',
                                            cursor: 'pointer',
                                            textAlign: 'left'
                                        }}
                                    >
                                        <span style={{
                                            fontSize: 13.5,
                                            fontWeight: 800,
                                            color: isDark ? '#E2E8F0' : '#334155'
                                        }}>
                                            MHT CET {group.year} Papers <span style={{ color: '#94A3B8', fontWeight: 600 }}>({group.filteredItems.length} Papers)</span>
                                        </span>
                                        {isOpen ? (
                                            <ChevronUp size={16} style={{ color: '#94A3B8' }} />
                                        ) : (
                                            <ChevronDown size={16} style={{ color: '#94A3B8' }} />
                                        )}
                                    </button>

                                    {isOpen && (
                                        <div style={{
                                            padding: '0 16px 16px',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: 10,
                                            borderTop: isDark ? '1px solid rgba(255, 255, 255, 0.05)' : '1px solid #F1F5F9'
                                        }}>
                                            {group.filteredItems.map((paper) => (
                                                <div
                                                    key={paper.id}
                                                    onClick={() => showToast("Coming Soon")}
                                                    style={{
                                                        display: 'flex',
                                                        flexDirection: 'column',
                                                        gap: 6,
                                                        padding: '14px 18px',
                                                        borderRadius: 12,
                                                        border: isDark ? '1px solid rgba(255,255,255,0.02)' : '1px solid #F1F5F9',
                                                        background: isDark ? '#1F2937' : '#F8FAFC',
                                                        cursor: 'pointer',
                                                        position: 'relative',
                                                        opacity: 0.8
                                                    }}
                                                >
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                                            <span style={{
                                                                fontSize: 13,
                                                                fontWeight: 750,
                                                                color: isDark ? '#FFFFFF' : '#334155'
                                                            }}>
                                                                {paper.title}
                                                            </span>
                                                            <span style={{
                                                                fontSize: 10,
                                                                fontWeight: 700,
                                                                color: '#F59E0B',
                                                                textTransform: 'uppercase',
                                                                letterSpacing: '0.05em'
                                                            }}>
                                                                Coming Soon
                                                            </span>
                                                        </div>

                                                        <Lock size={16} style={{ color: '#94A3B8' }} />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            );
                        })
                    )
                ) : hscLoading ? (
                    <div className="py-16 flex flex-col items-center justify-center gap-2">
                        <Loader2 size={28} className="animate-spin text-blue-500" />
                        <span style={{ fontSize: 12, fontWeight: 700, color: '#94A3B8' }}>
                            Loading HSC PYQ folders...
                        </span>
                    </div>
                ) : hscError ? (
                    <div style={{ textAlign: 'center', padding: '60px 20px' }}>
                        <FileText size={44} style={{ color: '#EF4444', margin: '0 auto 12px', opacity: 0.6 }} />
                        <h3 style={{ fontSize: 15, fontWeight: 800, color: isDark ? '#FFFFFF' : '#334155', margin: 0 }}>
                            Could not load HSC papers
                        </h3>
                        <p style={{ fontSize: 12, color: '#94A3B8', marginTop: 4 }}>{hscError}</p>
                        <button
                            onClick={fetchHscPapers}
                            className="mt-4 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
                        >
                            Retry
                        </button>
                    </div>
                ) : processedHscData.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '60px 20px' }}>
                        <FolderOpen size={48} style={{ color: '#94A3B8', margin: '0 auto 16px', opacity: 0.5 }} />
                        <h3 style={{ fontSize: 15, fontWeight: 800, color: isDark ? '#FFFFFF' : '#334155', margin: 0 }}>
                            {hscSections.length === 0 ? "No HSC PYQ papers uploaded yet" : "No matching HSC papers found"}
                        </h3>
                        <p style={{ fontSize: 12, color: '#94A3B8', marginTop: 4 }}>
                            {hscSections.length === 0
                                ? "Your institute hasn't added any HSC PYQ sections yet."
                                : "Try adjusting your search criteria or filter."}
                        </p>
                    </div>
                ) : (
                    processedHscData.map((section) => {
                        const isOpen = !!expandedHscSections[section._id] || !!searchQuery.trim();
                        return (
                            <div
                                key={section._id}
                                style={{
                                    borderTop: isDark ? '1px solid rgba(255, 255, 255, 0.05)' : '1px solid #E2E8F0',
                                    borderBottom: isDark ? '1px solid rgba(255, 255, 255, 0.05)' : '1px solid #E2E8F0',
                                    background: isDark ? '#161C26' : '#FFFFFF',
                                    overflow: 'hidden'
                                }}
                            >
                                {/* Folder / Year Section Header */}
                                <button
                                    onClick={() => toggleHscAccordion(section._id)}
                                    style={{
                                        width: '100%',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        padding: '16px 20px',
                                        border: 'none',
                                        background: 'transparent',
                                        cursor: 'pointer',
                                        textAlign: 'left'
                                    }}
                                >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <FolderOpen size={17} style={{ color: '#F59E0B', flexShrink: 0 }} />
                                        <span style={{
                                            fontSize: 13.5,
                                            fontWeight: 800,
                                            color: isDark ? '#E2E8F0' : '#334155'
                                        }}>
                                            {section.name}{' '}
                                            <span style={{ color: '#94A3B8', fontWeight: 600 }}>
                                                ({section.filteredPapers.length} {section.filteredPapers.length === 1 ? 'Paper' : 'Papers'})
                                            </span>
                                        </span>
                                    </div>
                                    {isOpen ? (
                                        <ChevronUp size={16} style={{ color: '#94A3B8', flexShrink: 0 }} />
                                    ) : (
                                        <ChevronDown size={16} style={{ color: '#94A3B8', flexShrink: 0 }} />
                                    )}
                                </button>

                                {/* Folder Contents (PDFs) */}
                                {isOpen && (
                                    <div style={{
                                        padding: '10px 16px 16px',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: 10,
                                        borderTop: isDark ? '1px solid rgba(255, 255, 255, 0.05)' : '1px solid #F1F5F9'
                                    }}>
                                        {section.filteredPapers.length === 0 ? (
                                            <p style={{
                                                fontSize: 12,
                                                color: '#94A3B8',
                                                textAlign: 'center',
                                                padding: '10px 0',
                                                margin: 0
                                            }}>
                                                No PDFs added in this section yet.
                                            </p>
                                        ) : (
                                            section.filteredPapers.map((paper) => (
                                                <button
                                                    key={paper._id}
                                                    type="button"
                                                    onClick={() => openHscPdf(paper)}
                                                    style={{
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'space-between',
                                                        gap: 12,
                                                        padding: '14px 16px',
                                                        borderRadius: 12,
                                                        border: isDark ? '1px solid rgba(255,255,255,0.06)' : '1px solid #E2E8F0',
                                                        background: isDark ? '#1F2937' : '#F8FAFC',
                                                        cursor: 'pointer',
                                                        textAlign: 'left',
                                                        width: '100%'
                                                    }}
                                                    className="active:scale-[0.99] transition-transform"
                                                >
                                                    <div className="flex items-center gap-3 min-w-0 flex-1">
                                                        <div
                                                            className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
                                                            style={{
                                                                background: isDark ? 'rgba(59,130,246,0.15)' : '#EFF6FF',
                                                                color: '#3B82F6'
                                                            }}
                                                        >
                                                            <FileText size={17} />
                                                        </div>
                                                        <div className="min-w-0 flex-1">
                                                            <p style={{
                                                                fontSize: 13,
                                                                fontWeight: 750,
                                                                color: isDark ? '#FFFFFF' : '#1E293B',
                                                                margin: 0
                                                            }} className="truncate">
                                                                {paper.title}
                                                            </p>
                                                            <p style={{
                                                                fontSize: 11,
                                                                fontWeight: 600,
                                                                color: '#94A3B8',
                                                                margin: '2px 0 0'
                                                            }}>
                                                                PDF{paper.fileSize ? ` • ${paper.fileSize}` : ''} • Tap to open
                                                            </p>
                                                        </div>
                                                    </div>

                                                    <ChevronRight size={17} style={{ color: '#3B82F6', flexShrink: 0 }} />
                                                </button>
                                            ))
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })
                )}
            </div>
        </div>
    );
}
