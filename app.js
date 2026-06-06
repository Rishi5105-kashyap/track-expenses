const { useState, useEffect, useRef, useMemo } = React;

const generateId = () => Math.random().toString(36).substr(2, 9);
const getTodayDate = () => new Date().toISOString().split('T')[0];

const currencies = ['₹', '$', '€', '£'];
const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const expenseCategories = ['Housing', 'Food', 'Utilities', 'Transportation', 'Entertainment', 'Healthcare', 'Shopping', 'Personal', 'Other'];
const incomeCategories = ['Salary', 'Freelance', 'Investments', 'Gift', 'Refund', 'Other'];

const generateDefaultTabs = () => {
    return monthNames.map(month => ({
        id: generateId(),
        name: month,
        defaultCurrency: '₹',
        rows: []
    }));
};

const formatNumber = (num, curr) => {
    const locale = curr === '₹' ? 'en-IN' : curr === '€' ? 'de-DE' : 'en-US';
    return new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(num);
};

const loadInitialData = () => {
    const saved = localStorage.getItem('trackExpensesData');
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            if (parsed.length > 0 && typeof parsed[0].year === 'string' && !parsed[0].tabs) {
                const grouped = {};
                parsed.forEach(tab => {
                    const y = tab.year || '2026';
                    if (!grouped[y]) grouped[y] = { id: generateId(), year: y, tabs: [] };
                    grouped[y].tabs.push({ ...tab, defaultCurrency: tab.defaultCurrency || '₹' });
                });
                return Object.values(grouped).sort((a, b) => b.year.localeCompare(a.year));
            }
            return parsed.map(y => ({
                ...y,
                tabs: y.tabs.map(t => ({
                    ...t,
                    rows: t.rows.map(r => ({ ...r, date: r.date || getTodayDate(), category: r.category || 'Other' }))
                }))
            }));
        } catch(e) { console.error("Could not parse saved data", e); }
    }
    const initialYear = new Date().getFullYear().toString();
    return [{ id: generateId(), year: initialYear, tabs: generateDefaultTabs() }];
};

function App() {
    const [isLoading, setIsLoading] = useState(true);
    const [data, setData] = useState(loadInitialData);
    const [activeYearId, setActiveYearId] = useState(data[0]?.id);
    
    const activeYearObj = data.find(y => y.id === activeYearId) || data[0];
    const [activeTabId, setActiveTabId] = useState(activeYearObj.tabs[0]?.id);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [showYearlySummary, setShowYearlySummary] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    
    const [isDarkMode, setIsDarkMode] = useState(() => {
        const savedTheme = localStorage.getItem('trackExpensesTheme');
        return savedTheme === 'dark';
    });

    const dragItem = useRef(null);
    const dragOverItem = useRef(null);
    const [dragOverIndex, setDragOverIndex] = useState(null);

    useEffect(() => {
        const timer = setTimeout(() => setIsLoading(false), 1500); 
        return () => clearTimeout(timer);
    }, []);

    useEffect(() => {
        if (!isLoading) {
            localStorage.setItem('trackExpensesData', JSON.stringify(data));
            localStorage.setItem('trackExpensesTheme', isDarkMode ? 'dark' : 'light');
            if (isDarkMode) document.documentElement.classList.add('dark');
            else document.documentElement.classList.remove('dark');
        }
    }, [data, isDarkMode, isLoading]);

    useEffect(() => {
        const currentYear = data.find(y => y.id === activeYearId);
        if (currentYear && !currentYear.tabs.find(t => t.id === activeTabId)) {
            setActiveTabId(currentYear.tabs[0]?.id);
        }
        setSearchQuery(""); 
    }, [activeYearId, activeTabId, data]);

    const activeTabObj = activeYearObj.tabs.find(t => t.id === activeTabId) || activeYearObj.tabs[0];

    const filteredRows = useMemo(() => {
        if (!searchQuery.trim()) return activeTabObj.rows;
        const query = searchQuery.toLowerCase();
        return activeTabObj.rows.filter(r => 
            r.desc.toLowerCase().includes(query) || 
            r.category.toLowerCase().includes(query) ||
            r.amount.toString().includes(query)
        );
    }, [activeTabObj.rows, searchQuery]);

    const handleDragStart = (e, index) => { dragItem.current = index; setTimeout(() => { e.target.style.opacity = '0.5'; }, 0); };
    const handleDragEnter = (e, index) => { dragOverItem.current = index; setDragOverIndex(index); };
    const handleDragEnd = (e) => {
        e.target.style.opacity = '1';
        setDragOverIndex(null);
        if (dragItem.current !== null && dragOverItem.current !== null && dragItem.current !== dragOverItem.current) {
            const newData = [...data];
            const draggedItemContent = newData.splice(dragItem.current, 1)[0];
            newData.splice(dragOverItem.current, 0, draggedItemContent);
            setData(newData);
        }
        dragItem.current = null;
        dragOverItem.current = null;
    };

    const addYear = () => {
        const years = data.map(y => parseInt(y.year)).filter(y => !isNaN(y));
        const maxYear = years.length > 0 ? Math.max(...years) : new Date().getFullYear();
        const newYear = { id: generateId(), year: (maxYear + 1).toString(), tabs: generateDefaultTabs() };
        setData([newYear, ...data]); setActiveYearId(newYear.id); setIsSidebarOpen(false);
    };

    const deleteYear = (id, e) => {
        e.stopPropagation();
        if (data.length === 1) return alert("You must have at least one Year notebook.");
        if (!confirm("Delete this entire year and all its tabs?")) return;
        const newData = data.filter(y => y.id !== id);
        setData(newData); if (activeYearId === id) setActiveYearId(newData[0].id);
    };

    const updateYearName = (id, newName) => setData(data.map(y => y.id === id ? { ...y, year: newName } : y));

    const updateActiveTabState = (tabUpdates) => {
        setData(data.map(y => y.id !== activeYearId ? y : { ...y, tabs: y.tabs.map(t => t.id === activeTabId ? { ...t, ...tabUpdates } : t) }));
    };

    const addTabToActiveYear = () => {
        const newTab = { id: generateId(), name: `Sheet ${activeYearObj.tabs.length + 1}`, defaultCurrency: '₹', rows: [] };
        setData(data.map(y => y.id === activeYearId ? { ...y, tabs: [...y.tabs, newTab] } : y)); setActiveTabId(newTab.id);
    };

    const deleteTabFromActiveYear = (tabId, e) => {
        e.stopPropagation();
        if (activeYearObj.tabs.length === 1) return alert("You must have at least one tab.");
        setData(data.map(y => {
            if (y.id !== activeYearId) return y;
            const newTabs = y.tabs.filter(t => t.id !== tabId);
            if (activeTabId === tabId) setActiveTabId(newTabs[newTabs.length - 1].id);
            return { ...y, tabs: newTabs };
        }));
    };

    const exportJSON = () => {
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(data, null, 2));
        const dl = document.createElement('a'); dl.setAttribute("href", dataStr); dl.setAttribute("download", "Track-Expenses-Backup.json");
        document.body.appendChild(dl); dl.click(); dl.remove();
    };

    const exportCSV = () => {
        const headers = ['Type', 'Date', 'Category', 'Description', 'Currency', 'Amount'];
        const rows = activeTabObj.rows.map(r => [r.type, r.date, r.category, `"${r.desc.replace(/"/g, '""')}"`, r.currency, r.amount]);
        const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
        const dl = document.createElement('a'); dl.setAttribute("href", encodeURI(csvContent)); dl.setAttribute("download", `${activeTabObj.name}_Export.csv`);
        document.body.appendChild(dl); dl.click(); dl.remove();
    };

    if (isLoading) {
        return (
            <div className="h-full w-full flex flex-col items-center justify-center bg-white/40 dark:bg-slate-900/40 backdrop-blur-3xl">
                <div className="flex flex-col items-center gap-4 animate-pulse">
                    <img src="./logo1a.png" alt="Track-Expenses Logo" className="w-32 h-32 md:w-40 md:h-40 object-contain drop-shadow-2xl" />
                    <h1 className="text-2xl md:text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight mt-2">Track-Expenses</h1>
                </div>
                <div className="mt-16 flex flex-col items-center gap-5">
                    <svg className="animate-spin h-8 w-8 md:h-10 md:w-10 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <div className="text-[10px] md:text-xs font-bold text-slate-400 uppercase tracking-[0.2em]">Loading Workspace</div>
                </div>
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col p-2 sm:p-4 md:p-8 max-w-[1600px] mx-auto w-full relative fade-in">
            
            {isSidebarOpen && <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40 sidebar-overlay" onClick={() => setIsSidebarOpen(false)}></div>}
            {showYearlySummary && <YearlySummaryModal yearObj={activeYearObj} onClose={() => setShowYearlySummary(false)} isDarkMode={isDarkMode} />}
            
            <div className={`fixed top-0 left-0 h-full w-72 max-w-[85vw] glass-sidebar z-50 shadow-2xl sidebar-slide flex flex-col ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
                <div className="p-5 md:p-6 flex justify-between items-center border-b border-slate-200/50 dark:border-slate-700/50">
                    <h2 className="text-sm font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Notebooks</h2>
                    <button onClick={() => setIsSidebarOpen(false)} className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 bg-slate-100/50 dark:bg-slate-800/50 rounded-full transition-colors">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                    </button>
                </div>
                
                <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-2">
                    {data.map((y, index) => (
                        <div key={y.id} draggable onDragStart={(e) => handleDragStart(e, index)} onDragEnter={(e) => handleDragEnter(e, index)} onDragEnd={handleDragEnd} onDragOver={(e) => e.preventDefault()} onClick={() => { setActiveYearId(y.id); setIsSidebarOpen(false); }} 
                             className={`group flex justify-between items-center p-4 rounded-xl cursor-grab active:cursor-grabbing transition-all border border-transparent 
                                ${activeYearId === y.id ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20' : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'}
                                ${dragOverIndex === index ? 'drag-over-effect scale-105' : ''}`}>
                            <div className="flex items-center gap-2">
                                <div className={`cursor-grab active:cursor-grabbing px-1 -ml-2 opacity-30 group-hover:opacity-100 transition-opacity ${activeYearId === y.id ? 'text-blue-200 hover:text-white' : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}>
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 8h16M4 16h16"></path></svg>
                                </div>
                                <svg className={`w-5 h-5 shrink-0 ${activeYearId === y.id ? 'text-blue-200' : 'text-slate-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"></path></svg>
                                <input type="text" value={y.year} onChange={(e) => updateYearName(y.id, e.target.value)} onClick={(e) => e.stopPropagation()}
                                    className={`bg-transparent font-bold focus:outline-none w-20 ${activeYearId === y.id ? 'text-white placeholder-blue-200' : 'text-slate-800 dark:text-slate-100'}`} />
                            </div>
                            {data.length > 1 && (
                                <button onClick={(e) => deleteYear(y.id, e)} className={`opacity-0 group-hover:opacity-100 p-1.5 rounded-md transition-all ${activeYearId === y.id ? 'hover:bg-blue-500 text-blue-200 hover:text-white' : 'hover:bg-red-100 dark:hover:bg-red-900/30 text-slate-400 hover:text-red-500 dark:hover:text-red-400'}`}>
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                                </button>
                            )}
                        </div>
                    ))}
                </div>
                
                <div className="p-4 border-t border-slate-200/50 dark:border-slate-700/50">
                    <button onClick={addYear} className="w-full py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold rounded-xl flex justify-center items-center gap-2 transition-colors">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4"></path></svg>
                        Create New Year
                    </button>
                </div>
            </div>

            {/* --- HEADER --- */}
            <header className="flex justify-between items-center mb-4 md:mb-6 px-1 md:px-2">
                <div className="flex items-center gap-2 md:gap-4">
                    <button onClick={() => setIsSidebarOpen(true)} className="p-2 md:p-2.5 bg-white/80 dark:bg-slate-800/80 backdrop-blur border border-white/50 dark:border-slate-700/50 hover:bg-white dark:hover:bg-slate-800 rounded-xl shadow-sm text-slate-600 dark:text-slate-300 transition-all hover:scale-105">
                        <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 6h16M4 12h16M4 18h16"></path></svg>
                    </button>
                    
                    <div className="flex items-center gap-3">
                        <img src="./logo1b.png" alt="Track-Expenses" className={`h-8 sm:h-12 lg:h-16 object-contain drop-shadow-md ${isDarkMode ? 'brightness-200 grayscale contrast-200' : ''}`} />
                    </div>
                </div>
                
                <div className="flex items-center gap-2 md:gap-4">
                    <div className="px-4 md:px-5 py-1.5 md:py-2 bg-slate-800 dark:bg-slate-700 text-white rounded-full text-xs md:text-sm font-bold shadow-md hidden sm:block">
                        Year: {activeYearObj.year}
                    </div>

                    <button onClick={() => setIsDarkMode(!isDarkMode)} className="p-2 md:p-2.5 bg-white/80 dark:bg-slate-800/80 backdrop-blur border border-white/50 dark:border-slate-700/50 rounded-full shadow-sm text-slate-600 dark:text-slate-300 transition-all hover:scale-105">
                        {isDarkMode ? 
                            <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"></path></svg> : 
                            <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"></path></svg>
                        }
                    </button>
                    
                    <button onClick={() => setShowYearlySummary(true)} className="text-xs md:text-sm bg-blue-600 text-white hover:bg-blue-700 hover:shadow-md px-3 md:px-4 py-2 md:py-2.5 rounded-full font-bold transition-all duration-200 flex items-center gap-1.5 md:gap-2">
                        <svg className="w-3.5 h-3.5 md:w-4 md:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path></svg>
                        <span className="hidden sm:inline">Analytics</span>
                    </button>

                    <button onClick={exportJSON} className="text-xs md:text-sm bg-white/80 dark:bg-slate-800/80 backdrop-blur border border-white/50 dark:border-slate-700/50 hover:bg-white dark:hover:bg-slate-700 hover:shadow-md px-3 md:px-4 py-2 md:py-2.5 rounded-full font-medium text-slate-700 dark:text-slate-300 transition-all duration-200 flex items-center gap-1.5 md:gap-2">
                        <svg className="w-3.5 h-3.5 md:w-4 md:h-4 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                        <span className="hidden lg:inline">Backup</span>
                    </button>
                </div>
            </header>

            {/* Dashboard Panel */}
            <main className="flex-1 min-h-0 glass-panel rounded-2xl md:rounded-3xl flex flex-col overflow-hidden relative">
                
                <div className="flex bg-white/30 dark:bg-slate-900/30 border-b border-white/40 dark:border-slate-700/40 overflow-x-auto pt-2 px-1 md:px-2 gap-1 scroll-smooth">
                    {activeYearObj.tabs.map(tab => (
                        <div key={tab.id} onClick={() => setActiveTabId(tab.id)} 
                             className={`group flex items-center gap-1.5 md:gap-2 px-4 md:px-6 py-2.5 md:py-3 cursor-pointer rounded-t-xl text-xs md:text-sm font-semibold transition-all duration-200 relative whitespace-nowrap ${activeTabId === tab.id ? 'bg-white/90 dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] z-10' : 'text-slate-500 dark:text-slate-400 hover:bg-white/60 dark:hover:bg-slate-800/50 hover:text-slate-700 dark:hover:text-slate-200'}`}>
                            <input type="text" value={tab.name} onChange={(e) => updateActiveTabState({ name: e.target.value })}
                                className="bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-400 rounded px-1 max-w-[80px] md:max-w-[120px]" />
                            {activeYearObj.tabs.length > 1 && (
                                <button onClick={(e) => deleteTabFromActiveYear(tab.id, e)} className="opacity-0 group-hover:opacity-100 text-slate-300 dark:text-slate-500 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 transition-all rounded-full p-0.5 md:p-1 ml-0.5 md:ml-1">
                                    <svg className="w-3 h-3 md:w-3.5 md:h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                                </button>
                            )}
                            {activeTabId === tab.id && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600 dark:bg-blue-400"></div>}
                        </div>
                    ))}
                    <button onClick={addTabToActiveYear} className="px-4 md:px-5 py-2 md:py-3 text-slate-400 dark:text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-white/60 dark:hover:bg-slate-800/50 rounded-t-xl transition-colors flex items-center justify-center shrink-0">
                        <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4"></path></svg>
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-3 sm:p-5 md:p-8 flex flex-col bg-white/40 dark:bg-slate-900/40 relative z-0">
                    
                    <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-4 md:gap-6 mb-6 md:mb-8 pb-4 md:pb-6 border-b border-slate-200/60 dark:border-slate-700/60">
                        <div className="flex flex-col gap-1 md:gap-1.5">
                            <label className="text-[10px] md:text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Sheet Currency</label>
                            <select value={activeTabObj.defaultCurrency || '₹'} onChange={(e) => updateActiveTabState({ defaultCurrency: e.target.value })} 
                                className="text-2xl md:text-3xl font-extrabold text-slate-800 dark:text-slate-100 bg-transparent border-none focus:ring-0 p-0 w-24 outline-none cursor-pointer hover:text-blue-600 dark:hover:text-blue-400 transition-colors appearance-none">
                                {currencies.map(c => <option key={c} value={c} className="dark:bg-slate-800">{c}</option>)}
                            </select>
                        </div>

                        <div className="flex flex-col sm:flex-row w-full lg:w-auto items-stretch sm:items-center gap-3 md:gap-4">
                            <div className="relative w-full sm:w-64">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <svg className="h-4 w-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
                                </div>
                                <input type="text" placeholder="Search transactions..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full pl-9 pr-3 py-2 bg-white/70 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-slate-200 placeholder:text-slate-400 shadow-sm" />
                            </div>
                            
                            <div className="flex gap-3 w-full sm:w-auto">
                                <button onClick={exportCSV} className="flex-1 sm:flex-none text-xs md:text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 px-3 md:px-4 py-2 rounded-xl hover:bg-emerald-100 dark:hover:bg-emerald-900/50 shadow-sm transition-all flex items-center justify-center gap-1.5 md:gap-2">
                                    <svg className="w-3.5 h-3.5 md:w-4 md:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
                                    CSV
                                </button>
                                <BulkCurrencyOverride rows={activeTabObj.rows} applyToAll={(curr) => updateActiveTabState({ rows: activeTabObj.rows.map(r => ({ ...r, currency: curr })) })} />
                            </div>
                        </div>
                    </div>

                    {/* Responsive Rows Container */}
                    <div className="w-full pb-4">
                        <div className="flex flex-col gap-3 lg:gap-2 relative">
                            
                            {/* Desktop Table Headers (Hidden on Mobile) */}
                            <div className="hidden lg:grid grid-cols-[110px_130px_140px_1fr_80px_120px_48px] gap-4 pb-2 text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider px-4">
                                <div>Type</div>
                                <div>Date</div>
                                <div>Category</div>
                                <div>Description</div>
                                <div className="text-center">Cur.</div>
                                <div className="text-right pr-2">Amount</div>
                                <div></div>
                            </div>

                            {/* Transaction Rows (Cards on Mobile, Grid on Desktop) */}
                            {filteredRows.map((row, index) => {
                                const actualIndex = activeTabObj.rows.findIndex(r => r.id === row.id);
                                return (
                                    <TransactionRow key={row.id} row={row} 
                                        updateRow={(updates) => {
                                            const newRows = [...activeTabObj.rows];
                                            newRows[actualIndex] = { ...row, ...updates };
                                            updateActiveTabState({ rows: newRows });
                                        }}
                                        deleteRow={() => {
                                            const newRows = activeTabObj.rows.filter(r => r.id !== row.id);
                                            updateActiveTabState({ rows: newRows });
                                        }}
                                        insertRowAfter={() => {
                                            const newRow = { id: generateId(), type: 'Spent', date: getTodayDate(), category: 'Other', desc: '', currency: activeTabObj.defaultCurrency || '₹', amount: '' };
                                            const newRows = [...activeTabObj.rows];
                                            newRows.splice(actualIndex + 1, 0, newRow);
                                            updateActiveTabState({ rows: newRows });
                                        }}
                                    />
                                );
                            })}
                            
                            {filteredRows.length === 0 && (
                                <div className="text-center py-10 md:py-12 text-sm md:text-base text-slate-400 dark:text-slate-500 font-medium bg-white/30 dark:bg-slate-800/30 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700">
                                    {searchQuery ? "No matching transactions found." : "No transactions on this sheet yet."}
                                </div>
                            )}
                        </div>
                    </div>
                    
                    <div className="flex justify-center mb-6 md:mb-8 mt-2 md:mt-4">
                        <button onClick={() => {
                                const newRow = { id: generateId(), type: 'Spent', date: getTodayDate(), category: 'Other', desc: '', currency: activeTabObj.defaultCurrency || '₹', amount: '' };
                                updateActiveTabState({ rows: [...activeTabObj.rows, newRow] });
                                setSearchQuery(""); 
                            }}
                            className="bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/50 hover:scale-105 shadow-sm px-6 md:px-8 py-2.5 md:py-3 rounded-full text-sm font-bold flex items-center gap-2 transition-all">
                            <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4"></path></svg>
                            Add Transaction
                        </button>
                    </div>

                    <div className="mt-auto pt-6 border-t border-slate-200/60 dark:border-slate-700/60 flex justify-center sm:justify-end z-10">
                        <NetBalance rows={activeTabObj.rows} formatNumber={formatNumber} />
                    </div>
                </div>
            </main>
        </div>
    );
}

/* --- Sub Components --- */

function TransactionRow({ row, updateRow, deleteRow, insertRowAfter }) {
    const handleInput = (e) => {
        e.target.style.height = 'auto';
        e.target.style.height = (e.target.scrollHeight) + 'px';
        updateRow({ desc: e.target.value });
    };
    
    const categories = row.type === 'Gain' ? incomeCategories : expenseCategories;

    return (
        <div className="relative group mb-3 lg:mb-0">
            <div className="flex flex-col lg:grid lg:grid-cols-[110px_130px_140px_1fr_80px_120px_48px] gap-3 lg:gap-4 items-start p-4 lg:p-3 rounded-2xl lg:rounded-xl border border-slate-200/60 dark:border-slate-700/60 lg:border-transparent row-hover-effect relative bg-white/70 dark:bg-slate-800/70 shadow-sm lg:shadow-none">
                
                {/* Mobile: Top Row | Desktop: Unwrapped */}
                <div className="flex gap-3 w-full lg:contents">
                    <select value={row.type} onChange={e => updateRow({ type: e.target.value, category: e.target.value==='Gain'?'Salary':'Other' })} 
                        className={`flex-1 lg:flex-none p-2.5 rounded-lg border-0 ring-1 ring-inset focus:ring-2 focus:ring-inset text-sm font-semibold shadow-sm transition-colors cursor-pointer outline-none ${row.type === 'Gain' ? 'text-emerald-700 bg-emerald-50 ring-emerald-200 focus:ring-emerald-500 dark:bg-emerald-900/30 dark:text-emerald-400 dark:ring-emerald-800' : 'text-rose-700 bg-rose-50 ring-rose-200 focus:ring-rose-500 dark:bg-rose-900/30 dark:text-rose-400 dark:ring-rose-800'}`}>
                        <option value="Spent">Spent</option>
                        <option value="Gain">Gain</option>
                    </select>
                    <input type="date" value={row.date} onChange={e => updateRow({ date: e.target.value })}
                        className="flex-1 lg:flex-none w-full p-2.5 bg-white/80 dark:bg-slate-700/80 border-0 ring-1 ring-inset ring-slate-200/80 dark:ring-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm shadow-sm outline-none dark:text-slate-200 dark:[color-scheme:dark]" />
                </div>
                
                {/* Mobile: Middle Group | Desktop: Unwrapped */}
                <div className="flex flex-col sm:flex-row gap-3 w-full lg:contents">
                    <select value={row.category} onChange={e => updateRow({ category: e.target.value })}
                        className="w-full sm:w-1/3 lg:w-full p-2.5 bg-white/80 dark:bg-slate-700/80 border-0 ring-1 ring-inset ring-slate-200/80 dark:ring-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm shadow-sm outline-none dark:text-slate-200 cursor-pointer">
                        {categories.map(c => <option key={c} value={c} className="dark:bg-slate-800">{c}</option>)}
                    </select>
                    <textarea value={row.desc} onInput={handleInput} placeholder="Description..." 
                        className="w-full sm:w-2/3 lg:w-full p-2.5 bg-white/80 dark:bg-slate-700/80 border-0 ring-1 ring-inset ring-slate-200/80 dark:ring-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm shadow-sm outline-none placeholder:text-slate-400 dark:text-slate-200" />
                </div>

                {/* Mobile: Bottom Row | Desktop: Unwrapped */}
                <div className="flex gap-3 items-center w-full lg:contents">
                    <select value={row.currency} onChange={e => updateRow({ currency: e.target.value })} 
                        className="w-[70px] lg:w-full p-2.5 bg-white/80 dark:bg-slate-700/80 border-0 ring-1 ring-inset ring-slate-200/80 dark:ring-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm text-center shadow-sm cursor-pointer outline-none font-bold dark:text-slate-200">
                        {currencies.map(c => <option key={c} value={c} className="dark:bg-slate-800">{c}</option>)}
                    </select>
                    <input type="number" value={row.amount} onChange={e => updateRow({ amount: e.target.value })} placeholder="0.00" 
                        className="flex-1 lg:w-full p-2.5 bg-white/80 dark:bg-slate-700/80 border-0 ring-1 ring-inset ring-slate-200/80 dark:ring-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm text-right font-bold shadow-sm outline-none text-slate-800 dark:text-slate-100 placeholder:font-normal" />
                    <button onClick={deleteRow} className="w-[44px] shrink-0 p-2.5 text-slate-300 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/30 rounded-lg transition-colors h-[44px] flex items-center justify-center outline-none">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                    </button>
                </div>
            </div>
            
            <div className="absolute -bottom-4 lg:-bottom-3 left-0 right-0 h-8 lg:h-6 flex justify-center items-center colab-hover-zone cursor-pointer" onClick={insertRowAfter}>
                <div className="absolute inset-x-4 lg:inset-x-12 h-[2px] bg-blue-300 dark:bg-blue-600 rounded-full"></div>
                <div className="relative bg-white dark:bg-slate-800 px-4 py-1 rounded-full border border-blue-300 dark:border-blue-600 text-blue-600 dark:text-blue-400 text-xs font-bold flex items-center gap-1.5 hover:bg-blue-50 dark:hover:bg-blue-900/30 shadow-md transition-all hover:scale-105">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4"></path></svg>
                    <span className="hidden sm:inline">Insert Row</span>
                </div>
            </div>
        </div>
    );
}

function BulkCurrencyOverride({ rows, applyToAll }) {
    const [selected, setSelected] = useState('₹');
    if (rows.length === 0) return null;

    return (
        <div className="flex items-center gap-2 md:gap-3 bg-white/70 dark:bg-slate-800/70 backdrop-blur-md p-1 md:p-1.5 pl-3 md:pl-4 rounded-xl border border-white/80 dark:border-slate-700/80 shadow-sm flex-1 sm:flex-none">
            <span className="hidden lg:block text-[10px] md:text-xs text-slate-500 dark:text-slate-400 font-bold tracking-widest uppercase flex-shrink-0">Set All:</span>
            <select value={selected} onChange={e => setSelected(e.target.value)} className="flex-1 sm:flex-none p-1.5 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm outline-none cursor-pointer dark:text-slate-200">
                {currencies.map(c => <option key={c} value={c} className="dark:bg-slate-800">{c}</option>)}
            </select>
            <button onClick={() => applyToAll(selected)} className="text-xs md:text-sm font-bold bg-slate-800 dark:bg-slate-600 text-white px-3 md:px-4 py-1.5 rounded-lg hover:bg-slate-700 dark:hover:bg-slate-500 hover:shadow-md transition-all outline-none shrink-0">
                Apply
            </button>
        </div>
    );
}

function NetBalance({ rows, formatNumber }) {
    const totals = rows.reduce((acc, row) => {
        const amt = parseFloat(row.amount) || 0;
        const curr = row.currency || '₹';
        if (!acc[curr]) acc[curr] = { gain: 0, spent: 0, net: 0 };
        
        if (row.type === 'Gain') { acc[curr].gain += amt; acc[curr].net += amt; } 
        else { acc[curr].spent += amt; acc[curr].net -= amt; }
        return acc;
    }, {});

    const currenciesPresent = Object.keys(totals);

    return (
        <div className="bg-gradient-to-br from-slate-800 to-slate-900 text-white p-5 md:p-6 rounded-2xl shadow-xl w-full sm:w-auto sm:min-w-[350px] sm:max-w-[400px] border border-slate-700 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white opacity-5 rounded-full -mr-10 -mt-10 blur-2xl"></div>
            <h3 className="text-[10px] md:text-xs font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                <svg className="w-3.5 h-3.5 md:w-4 md:h-4 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                Sheet Summary
            </h3>
            
            {currenciesPresent.length === 0 ? (
                <div className="text-3xl md:text-4xl font-extrabold text-slate-500">0.00</div>
            ) : (
                <div className="flex flex-col gap-4">
                    {currenciesPresent.map(curr => {
                        const { gain, spent, net } = totals[curr];
                        const isNetPositive = net >= 0;
                        return (
                            <div key={curr} className="flex flex-col gap-2 border-b border-slate-700/50 pb-4 last:border-0 last:pb-0">
                                <div className="flex justify-between text-xs md:text-sm z-10">
                                    <span className="text-slate-400">Total Gain:</span>
                                    <span className="text-emerald-400 font-bold">{curr}{formatNumber(gain, curr)}</span>
                                </div>
                                <div className="flex justify-between text-xs md:text-sm z-10">
                                    <span className="text-slate-400">Total Spent:</span>
                                    <span className="text-rose-400 font-bold">{curr}{formatNumber(spent, curr)}</span>
                                </div>
                                <div className="flex justify-between items-end mt-1 pt-2 border-t border-slate-700/50 z-10">
                                    <span className="text-slate-400 font-medium text-base md:text-lg">Net {curr}</span>
                                    <span className={`text-2xl md:text-3xl font-extrabold tracking-tight ${isNetPositive ? 'text-emerald-400 drop-shadow-[0_0_10px_rgba(52,211,153,0.15)]' : 'text-rose-400 drop-shadow-[0_0_10px_rgba(251,113,133,0.15)]'}`}>
                                        {isNetPositive ? '' : '-'}{curr}{formatNumber(Math.abs(net), curr)}
                                    </span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

function YearlySummaryModal({ yearObj, onClose, isDarkMode }) {
    const chartRef = useRef(null);
    const chartInstance = useRef(null);
    const [activeCurrency, setActiveCurrency] = useState(null);

    const { totalsByCurrency, categoriesByCurrency } = useMemo(() => {
        const totals = {};
        const categories = {};
        yearObj.tabs.forEach(tab => {
            tab.rows.forEach(row => {
                const amt = parseFloat(row.amount) || 0;
                const curr = row.currency || '₹';
                
                if (!totals[curr]) { totals[curr] = { gain: 0, spent: 0, net: 0 }; categories[curr] = {}; }
                
                if (row.type === 'Gain') { totals[curr].gain += amt; totals[curr].net += amt; } 
                else {
                    totals[curr].spent += amt; totals[curr].net -= amt;
                    const cat = row.category || 'Other';
                    categories[curr][cat] = (categories[curr][cat] || 0) + amt;
                }
            });
        });
        return { totalsByCurrency: totals, categoriesByCurrency: categories };
    }, [yearObj]);

    const currenciesPresent = Object.keys(totalsByCurrency);
    
    useEffect(() => { if (currenciesPresent.length > 0 && !activeCurrency) setActiveCurrency(currenciesPresent[0]); }, [currenciesPresent, activeCurrency]);

    useEffect(() => {
        if (chartRef.current && activeCurrency && categoriesByCurrency[activeCurrency]) {
            if (chartInstance.current) { chartInstance.current.destroy(); }
            const catData = categoriesByCurrency[activeCurrency];
            const labels = Object.keys(catData);
            const data = Object.values(catData);
            const bgColors = ['#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16', '#22c55e', '#14b8a6', '#06b6d4', '#0ea5e9'];

            if (data.length > 0) {
                chartInstance.current = new Chart(chartRef.current, {
                    type: 'doughnut',
                    data: {
                        labels: labels,
                        datasets: [{
                            data: data,
                            backgroundColor: bgColors.slice(0, labels.length),
                            borderWidth: isDarkMode ? 2 : 0,
                            borderColor: isDarkMode ? '#1e293b' : '#ffffff',
                            hoverOffset: 4
                        }]
                    },
                    options: {
                        responsive: true, maintainAspectRatio: false, cutout: '65%',
                        plugins: {
                            legend: { position: window.innerWidth < 600 ? 'bottom' : 'right', labels: { color: isDarkMode ? '#cbd5e1' : '#475569', font: { family: 'Inter', size: 11 } } },
                            tooltip: { callbacks: { label: (context) => ` ${activeCurrency}${formatNumber(context.raw, activeCurrency)}` } }
                        }
                    }
                });
            }
        }
        return () => { if (chartInstance.current) chartInstance.current.destroy(); }
    }, [activeCurrency, categoriesByCurrency, isDarkMode]);

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 md:p-4">
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-md" onClick={onClose}></div>
            
            <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl relative w-full max-w-3xl overflow-hidden fade-in border border-white/60 dark:border-slate-700 flex flex-col max-h-[90vh]">
                <div className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700 p-4 md:p-6 flex justify-between items-center shrink-0">
                    <div>
                        <h2 className="text-lg md:text-xl font-extrabold text-slate-800 dark:text-white">Yearly Summary Dashboard</h2>
                        <p className="text-xs md:text-sm text-slate-500 dark:text-slate-400 font-medium">Analytics for {yearObj.year}</p>
                    </div>
                    <button onClick={onClose} className="p-2 bg-white dark:bg-slate-800 rounded-full text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/30 shadow-sm transition-colors border border-slate-100 dark:border-slate-700">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                    </button>
                </div>
                
                <div className="p-4 md:p-6 overflow-y-auto flex-1">
                    {currenciesPresent.length === 0 ? (
                        <div className="text-center py-12 text-slate-400 dark:text-slate-500 font-medium">No transactions recorded in {yearObj.year} yet.</div>
                    ) : (
                        <div className="flex flex-col gap-6">
                            {currenciesPresent.length > 1 && (
                                <div className="flex flex-wrap justify-center gap-2 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg w-full sm:w-fit mx-auto mb-2">
                                    {currenciesPresent.map(curr => (
                                        <button key={curr} onClick={() => setActiveCurrency(curr)} className={`px-4 md:px-6 py-1.5 rounded-md text-xs md:text-sm font-bold transition-all flex-1 sm:flex-none ${activeCurrency === curr ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}>
                                            {curr} Portfolio
                                        </button>
                                    ))}
                                </div>
                            )}

                            {activeCurrency && totalsByCurrency[activeCurrency] && (() => {
                                const { gain, spent, net } = totalsByCurrency[activeCurrency];
                                const isNetPositive = net >= 0;
                                const hasExpenses = Object.keys(categoriesByCurrency[activeCurrency]).length > 0;
                                
                                return (
                                    <div className="flex flex-col gap-6">
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 md:gap-4">
                                            <div className="bg-emerald-50 dark:bg-emerald-900/20 p-4 rounded-2xl border border-emerald-100 dark:border-emerald-800/50 flex flex-row sm:flex-col justify-between sm:justify-start items-center sm:items-start">
                                                <div className="text-[10px] md:text-xs font-bold text-emerald-600/70 dark:text-emerald-400/70 uppercase sm:mb-1">Total Gained</div>
                                                <div className="text-lg md:text-xl font-extrabold text-emerald-700 dark:text-emerald-400">{activeCurrency}{formatNumber(gain, activeCurrency)}</div>
                                            </div>
                                            <div className="bg-rose-50 dark:bg-rose-900/20 p-4 rounded-2xl border border-rose-100 dark:border-rose-800/50 flex flex-row sm:flex-col justify-between sm:justify-start items-center sm:items-start">
                                                <div className="text-[10px] md:text-xs font-bold text-rose-600/70 dark:text-rose-400/70 uppercase sm:mb-1">Total Spent</div>
                                                <div className="text-lg md:text-xl font-extrabold text-rose-700 dark:text-rose-400">{activeCurrency}{formatNumber(spent, activeCurrency)}</div>
                                            </div>
                                            <div className={`${isNetPositive ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800/50' : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700'} p-4 rounded-2xl border flex flex-row sm:flex-col justify-between sm:justify-start items-center sm:items-start`}>
                                                <div className="text-[10px] md:text-xs font-bold text-slate-500 dark:text-slate-400 uppercase sm:mb-1">Net Balance</div>
                                                <div className={`text-xl md:text-2xl font-extrabold ${isNetPositive ? 'text-blue-700 dark:text-blue-400' : 'text-slate-700 dark:text-slate-300'}`}>
                                                    {isNetPositive ? '' : '-'}{activeCurrency}{formatNumber(Math.abs(net), activeCurrency)}
                                                </div>
                                            </div>
                                        </div>

                                        {hasExpenses && (
                                            <div className="bg-slate-50 dark:bg-slate-800/50 p-4 md:p-6 rounded-2xl border border-slate-100 dark:border-slate-700">
                                                <h4 className="text-xs md:text-sm font-bold text-slate-600 dark:text-slate-300 mb-2 md:mb-4 uppercase tracking-widest text-center">Expense Breakdown</h4>
                                                <div className="relative h-48 md:h-64 w-full">
                                                    <canvas ref={chartRef}></canvas>
                                                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                                                        <span className="text-[10px] md:text-xs font-semibold text-slate-400">Total Spent</span>
                                                        <span className="text-sm md:text-lg font-extrabold text-slate-700 dark:text-slate-200">{activeCurrency}{formatNumber(spent, activeCurrency)}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })()}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);