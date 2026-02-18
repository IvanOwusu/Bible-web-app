
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  BookOpen, 
  BrainCircuit, 
  Volume2, 
  ChevronRight, 
  ChevronLeft,
  X,
  Sparkles,
  Plus,
  Loader2,
  Info,
  Users,
  Palette,
  Search,
  BookMarked,
  Zap,
  Menu,
  AlertTriangle,
  RotateCcw,
  Layers,
  GitBranch,
  Filter,
  PenTool,
  Network
} from 'lucide-react';
import { BOOKS, VERSIONS, PALETTES } from './constants';
import { ToolType, BibleVersion, ThemePalette, Verse, Character, DakeNote, ArgumentNode } from './types';
import { getAIResearch, fetchBibleText, fetchChapterInsights, enrichVerse, fetchArgumentMap } from './services/geminiService';

const App: React.FC = () => {
  // Layout States
  const [isSidebarOpen, setIsSidebarOpen] = useState(window.innerWidth > 1024);
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(window.innerWidth > 1280);
  const [activeTool, setActiveTool] = useState<ToolType>('DAKE_INSIGHTS');
  const [theme, setTheme] = useState<ThemePalette>('parchment');
  const [showPaletteMenu, setShowPaletteMenu] = useState(false);
  const [bookSearch, setBookSearch] = useState('');
  
  // Bible Navigation State
  const [activeBook, setActiveBook] = useState('John');
  const [activeChapter, setActiveChapter] = useState(1);
  const [primaryVersion, setPrimaryVersion] = useState<BibleVersion>('KJV');
  const [secondaryVersion, setSecondaryVersion] = useState<BibleVersion | null>(null);
  const [activeVerse, setActiveVerse] = useState<string | null>(null);
  
  // Data State
  const [versesByVersion, setVersesByVersion] = useState<Record<string, Verse[]>>({});
  const [isLoadingVerses, setIsLoadingVerses] = useState(false);
  const [aiResponse, setAiResponse] = useState<string>('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [userQuery, setUserQuery] = useState('');
  const [currentCharacters, setCurrentCharacters] = useState<Character[]>([]);
  const [dakeNotes, setDakeNotes] = useState<DakeNote[]>([]);
  const [narrativeThreads, setNarrativeThreads] = useState<any[]>([]);
  const [theologicalLenses, setTheologicalLenses] = useState<any[]>([]);
  const [argumentMap, setArgumentMap] = useState<ArgumentNode | null>(null);
  const [isInsightsLoading, setIsInsightsLoading] = useState(false);
  const [depthSlider, setDepthSlider] = useState(70);
  const [error, setError] = useState<string | null>(null);

  const mainScrollRef = useRef<HTMLDivElement>(null);

  const handleBookSelect = (name: string) => {
    setActiveBook(name);
    setActiveChapter(1);
    if (window.innerWidth < 1024) setIsSidebarOpen(false);
  };

  useEffect(() => {
    const loadData = async () => {
      setVersesByVersion({});
      setDakeNotes([]);
      setCurrentCharacters([]);
      setNarrativeThreads([]);
      setTheologicalLenses([]);
      setArgumentMap(null);
      setIsLoadingVerses(true);
      setIsInsightsLoading(true);
      setError(null);

      if (mainScrollRef.current) mainScrollRef.current.scrollTop = 0;
      
      try {
        const versionsToFetch = secondaryVersion ? [primaryVersion, secondaryVersion] : [primaryVersion];
        const textPromises = versionsToFetch.map(v => fetchBibleText(activeBook, activeChapter, v));
        const results = await Promise.all(textPromises);
        
        const newVerses: Record<string, Verse[]> = {};
        results.forEach((res, i) => {
          newVerses[versionsToFetch[i]] = res.verses.map((v: any) => ({ 
            ...v, 
            id: `${activeBook}_${activeChapter}_${v.number}_${versionsToFetch[i]}` 
          }));
        });
        
        setVersesByVersion(newVerses);
        setIsLoadingVerses(false);

        const insights = await fetchChapterInsights(activeBook, activeChapter);
        setDakeNotes(insights.dakeNotes || []);
        setCurrentCharacters(insights.characters || []);
        setNarrativeThreads(insights.narrativeThreads || []);
        setTheologicalLenses(insights.theologicalLenses || []);
        
        // Lazy load argument map if that tool is active, or wait until clicked
        if (activeTool === 'ARGUMENT_MAP') {
          const map = await fetchArgumentMap(activeBook, activeChapter, results[0].verses.slice(0, 5).map((v: any) => v.text).join(' '));
          setArgumentMap(map);
        }
      } catch (err: any) {
        if (err.message?.includes("QUOTA")) {
          setError("AI Quota hit. Try again in 60s.");
        } else {
          console.error(err);
        }
      } finally {
        setIsLoadingVerses(false);
        setIsInsightsLoading(false);
      }
    };
    loadData();
  }, [activeBook, activeChapter, primaryVersion, secondaryVersion]);

  // Load argument map on tool change if not loaded
  useEffect(() => {
    if (activeTool === 'ARGUMENT_MAP' && !argumentMap && !isLoadingVerses) {
      const primaryVerses = versesByVersion[primaryVersion];
      if (primaryVerses) {
        fetchArgumentMap(activeBook, activeChapter, primaryVerses.slice(0, 5).map(v => v.text).join(' '))
          .then(setArgumentMap)
          .catch(() => setError("Failed to map logic."));
      }
    }
  }, [activeTool]);

  const handleEnrichVerse = async (verseNum: number) => {
    try {
      const data = await enrichVerse(activeBook, activeChapter, verseNum);
      setVersesByVersion(prev => {
        const next = { ...prev };
        Object.keys(next).forEach(vKey => {
          next[vKey] = next[vKey].map(v => v.number === verseNum ? { ...v, ...data } : v);
        });
        return next;
      });
    } catch (err: any) {
      if (err.message?.includes("QUOTA")) setError("Quota exhausted.");
    }
  };

  const themeStyles = useMemo(() => {
    switch (theme) {
      case 'parchment':
        return {
          bg: 'bg-[#fdfbf7]', sidebar: 'bg-[#f4f1ea]', border: 'border-[#e6e0d3]',
          text: 'text-[#433422]', textSecondary: 'text-[#8c7b64]',
          accent: 'bg-[#7d6b47]', accentText: 'text-white', itemHover: 'hover:bg-[#efece4]', card: 'bg-[#f9f7f2]'
        };
      case 'midnight':
        return {
          bg: 'bg-zinc-950', sidebar: 'bg-zinc-900', border: 'border-zinc-800',
          text: 'text-zinc-100', textSecondary: 'text-zinc-400',
          accent: 'bg-zinc-100', accentText: 'text-zinc-900', itemHover: 'hover:bg-zinc-800', card: 'bg-zinc-900/50'
        };
      case 'deepsea':
        return {
          bg: 'bg-[#0f172a]', sidebar: 'bg-[#1e293b]', border: 'border-slate-800',
          text: 'text-slate-100', textSecondary: 'text-slate-400',
          accent: 'bg-indigo-500', accentText: 'text-white', itemHover: 'hover:bg-slate-800', card: 'bg-slate-900/80'
        };
      default:
        return {
          bg: 'bg-white', sidebar: 'bg-white', border: 'border-stone-200',
          text: 'text-stone-900', textSecondary: 'text-stone-400',
          accent: 'bg-stone-900', accentText: 'text-white', itemHover: 'hover:bg-stone-50', card: 'bg-stone-50'
        };
    }
  }, [theme]);

  const handleAiRequest = async () => {
    if (!userQuery) return;
    setIsAiLoading(true);
    setError(null);
    try {
      const res = await getAIResearch(userQuery, `${activeBook} ${activeChapter}`, depthSlider);
      setAiResponse(res || 'No response.');
    } catch (err: any) {
      if (err.message?.includes("QUOTA")) setError("AI Quota exhausted. Waiting...");
    } finally {
      setIsAiLoading(false);
    }
  };

  const filteredBooks = BOOKS.filter(b => b.name.toLowerCase().includes(bookSearch.toLowerCase()));
  const currentVerses = versesByVersion[primaryVersion] || [];

  return (
    <div className={`flex h-screen w-full ${themeStyles.bg} ${themeStyles.text} transition-colors duration-500 overflow-hidden relative`}>
      
      {/* MOBILE HEADER */}
      <header className={`lg:hidden h-14 w-full border-b ${themeStyles.border} flex items-center justify-between px-4 z-40 fixed top-0 ${themeStyles.bg}/90 backdrop-blur-md`}>
        <button onClick={() => setIsSidebarOpen(true)} className="p-2"><Menu size={20} /></button>
        <span className="font-bold text-sm tracking-tight">{activeBook} {activeChapter}</span>
        <button onClick={() => setIsRightPanelOpen(true)} className="p-2"><Sparkles size={20} /></button>
      </header>

      {/* SIDEBAR */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 transform lg:relative lg:translate-x-0 transition-transform duration-300
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        flex flex-col border-r ${themeStyles.border} ${themeStyles.sidebar} w-72 lg:w-64
      `}>
        <div className={`p-4 flex items-center justify-between border-b ${themeStyles.border}`}>
          <div className="flex items-center gap-3">
            <div className={`${themeStyles.accent} ${themeStyles.accentText} p-1.5 rounded-lg shadow-sm`}><Zap size={18} /></div>
            <span className="font-bold text-lg tracking-tight">LogosMind</span>
          </div>
          <button onClick={() => setIsSidebarOpen(false)} className="lg:hidden p-1"><X size={20} /></button>
        </div>

        <div className="p-3">
          <div className="relative group">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input 
              value={bookSearch}
              onChange={(e) => setBookSearch(e.target.value)}
              placeholder="Find book..."
              className={`w-full ${themeStyles.card} border ${themeStyles.border} rounded-lg py-2 pl-9 text-xs outline-none`}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar py-2 px-3 space-y-1">
          {filteredBooks.map(book => (
            <button
              key={book.name}
              onClick={() => handleBookSelect(book.name)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl transition-all text-sm ${
                activeBook === book.name ? `${themeStyles.accent} ${themeStyles.accentText} shadow-md` : `${themeStyles.textSecondary} ${themeStyles.itemHover}`
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <BookOpen size={14} className={activeBook === book.name ? 'opacity-100' : 'opacity-30'} />
                {book.name}
              </span>
              <span className={`text-[10px] font-mono opacity-50`}>{book.chapters}</span>
            </button>
          ))}
        </div>
      </aside>

      {/* MAIN READER */}
      <main className="flex-1 flex flex-col min-w-0 pt-14 lg:pt-0 overflow-hidden relative">
        <header className={`hidden lg:flex h-14 border-b ${themeStyles.border} items-center justify-between px-6 z-20 sticky top-0 ${themeStyles.bg}/80 backdrop-blur-md`}>
          <div className="flex items-center gap-4">
            <span className="text-lg font-bold">{activeBook}</span>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-sm">
              {[...Array(BOOKS.find(b => b.name === activeBook)?.chapters || 1)].map((_, i) => (
                <button 
                  key={i} onClick={() => setActiveChapter(i + 1)}
                  className={`min-w-[28px] h-7 flex items-center justify-center rounded-lg text-[10px] font-bold transition-all ${
                    activeChapter === i + 1 ? `${themeStyles.accent} ${themeStyles.accentText}` : `${themeStyles.itemHover} ${themeStyles.textSecondary}`
                  }`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex flex-col">
              <div className="flex items-center gap-2 bg-stone-100/50 rounded-lg p-0.5 mb-1">
                <span className="text-[8px] font-bold text-stone-400 px-1 uppercase">Primary</span>
                {VERSIONS.map(v => (
                  <button
                    key={v.id} onClick={() => setPrimaryVersion(v.id as BibleVersion)}
                    className={`px-2 py-0.5 rounded text-[8px] font-bold transition-all ${
                      primaryVersion === v.id ? `bg-white text-stone-900 shadow-sm` : `text-stone-400 hover:text-stone-600`
                    }`}
                  >
                    {v.id}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 bg-stone-100/30 rounded-lg p-0.5">
                <span className="text-[8px] font-bold text-stone-400 px-1 uppercase">Parallel</span>
                <button 
                  onClick={() => setSecondaryVersion(null)}
                  className={`px-2 py-0.5 rounded text-[8px] font-bold transition-all ${!secondaryVersion ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-400'}`}
                >OFF</button>
                {VERSIONS.map(v => (
                  <button
                    key={v.id} onClick={() => setSecondaryVersion(v.id as BibleVersion)}
                    className={`px-2 py-0.5 rounded text-[8px] font-bold transition-all ${
                      secondaryVersion === v.id ? `bg-white text-stone-900 shadow-sm` : `text-stone-400 hover:text-stone-600`
                    }`}
                  >
                    {v.id}
                  </button>
                ))}
              </div>
            </div>
            <button onClick={() => setShowPaletteMenu(!showPaletteMenu)} className="p-2 opacity-60 hover:opacity-100 transition-opacity"><Palette size={18} /></button>
            <button onClick={() => setIsRightPanelOpen(!isRightPanelOpen)} className={`p-2 transition-all ${isRightPanelOpen ? 'text-indigo-500' : 'opacity-60'}`}><Sparkles size={18} /></button>
          </div>
        </header>

        {error && (
          <div className="mx-6 mt-4 p-3 bg-red-50 border border-red-100 rounded-xl flex items-center justify-between text-red-600 text-xs animate-in slide-in-from-top-2">
            <div className="flex items-center gap-2">
              <AlertTriangle size={14} />
              <span>{error}</span>
            </div>
            <button onClick={() => window.location.reload()} className="p-1 hover:bg-red-100 rounded"><RotateCcw size={14} /></button>
          </div>
        )}

        <div ref={mainScrollRef} className="flex-1 overflow-y-auto no-scrollbar scroll-smooth p-6 md:p-12 lg:px-24 xl:px-32">
          <div className={`max-w-4xl mx-auto ${secondaryVersion ? 'grid grid-cols-1 md:grid-cols-2 gap-8' : ''}`}>
            {/* Header */}
            <div className={`mb-12 text-center ${secondaryVersion ? 'col-span-full' : ''}`}>
              <h1 className="bible-text text-4xl md:text-5xl lg:text-6xl font-serif italic mb-2 tracking-tighter">{activeBook}</h1>
              <p className="uppercase tracking-[0.3em] text-[9px] font-bold text-stone-400">Chapter {activeChapter}</p>
            </div>

            {isLoadingVerses ? (
              <div className={`flex flex-col items-center justify-center py-24 space-y-4 ${secondaryVersion ? 'col-span-full' : ''}`}>
                <Loader2 size={32} className="animate-spin text-stone-200" />
                <p className="text-xs font-bold text-stone-300 uppercase tracking-widest">Gathering Scripture...</p>
              </div>
            ) : (
              <>
                <div className="space-y-12 pb-48">
                  {currentVerses.map((verse) => (
                    <div 
                      key={verse.id}
                      onClick={() => setActiveVerse(verse.number.toString())}
                      className={`group relative flex gap-5 cursor-pointer rounded-3xl p-4 transition-all duration-300 ${
                        activeVerse === verse.number.toString() ? `${themeStyles.card} shadow-lg ring-1 ${themeStyles.border}` : `hover:${themeStyles.card}/30`
                      }`}
                    >
                      <div className="w-6 flex-shrink-0 text-right pt-1">
                        <span className={`${themeStyles.textSecondary} font-serif text-lg italic opacity-20 group-hover:opacity-100`}>{verse.number}</span>
                      </div>

                      <div className="flex-1 space-y-5">
                        <p className={`bible-text text-xl leading-relaxed ${themeStyles.text} selection:bg-indigo-100 transition-all`}>
                          {verse.text}
                          {secondaryVersion && <span className="ml-2 text-[8px] opacity-30 font-bold uppercase">{primaryVersion}</span>}
                        </p>

                        {activeVerse === verse.number.toString() && (
                          <div className="space-y-4 animate-in fade-in slide-in-from-top-2">
                            {(verse.originalText || verse.transliteration) && (
                              <div className={`p-4 rounded-2xl border ${themeStyles.border} bg-white/50 backdrop-blur-sm`}>
                                <div className="flex items-center justify-between mb-2">
                                  <span className="text-[8px] font-bold text-indigo-500 uppercase tracking-widest">
                                    Source: {verse.originalLanguage || 'Original Text'}
                                  </span>
                                </div>
                                {verse.originalText && <p className="bible-text text-xl text-stone-900 mb-1">{verse.originalText}</p>}
                                {verse.transliteration && <p className="text-[10px] text-stone-400 italic uppercase tracking-wider">{verse.transliteration}</p>}
                                {verse.morphology && <p className="text-[9px] font-mono text-stone-400 mt-2 opacity-60">Morph: {verse.morphology}</p>}
                              </div>
                            )}

                            {!verse.originalText && (
                              <button 
                                onClick={(e) => { e.stopPropagation(); handleEnrichVerse(verse.number); }}
                                className={`flex items-center gap-1.5 text-[10px] font-bold px-3 py-1.5 rounded-xl border border-stone-200 hover:bg-stone-50`}
                              >
                                <Plus size={12} /> Fetch Linguistic Analysis
                              </button>
                            )}

                            <div className={`flex flex-wrap items-center gap-2 pt-4 border-t ${themeStyles.border}`}>
                              <button onClick={(e) => {e.stopPropagation(); setIsRightPanelOpen(true); setActiveTool('AI_ASSISTANT')}} className={`flex items-center gap-1.5 text-[10px] font-bold px-3 py-1.5 rounded-xl ${themeStyles.itemHover} ${themeStyles.textSecondary}`}>
                                <BrainCircuit size={12} /> Deep Research
                              </button>
                              <button onClick={(e) => {e.stopPropagation(); setIsRightPanelOpen(true); setActiveTool('ARGUMENT_MAP')}} className={`flex items-center gap-1.5 text-[10px] font-bold px-3 py-1.5 rounded-xl ${themeStyles.itemHover} ${themeStyles.textSecondary}`}>
                                <GitBranch size={12} /> Argument Map
                              </button>
                              <div className="ml-auto flex items-center gap-1">
                                 <button className="p-2 rounded-full hover:bg-stone-200 text-stone-400 transition-colors"><Volume2 size={16} /></button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {secondaryVersion && (
                  <div className="space-y-12 pb-48 border-l pl-8 border-stone-100">
                    {(versesByVersion[secondaryVersion] || []).map((verse) => (
                      <div 
                        key={verse.id}
                        className={`group relative flex gap-5 rounded-3xl p-4 transition-all duration-300 ${
                          activeVerse === verse.number.toString() ? `${themeStyles.card} ring-1 ${themeStyles.border}` : `opacity-40 hover:opacity-100`
                        }`}
                      >
                        <div className="w-6 flex-shrink-0 text-right pt-1">
                          <span className={`${themeStyles.textSecondary} font-serif text-lg italic opacity-20`}>{verse.number}</span>
                        </div>
                        <div className="flex-1">
                          <p className={`bible-text text-xl leading-relaxed ${themeStyles.text}`}>
                            {verse.text}
                            <span className="ml-2 text-[8px] opacity-30 font-bold uppercase">{secondaryVersion}</span>
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </main>

      {/* RIGHT RESEARCH PANEL */}
      <aside className={`
        fixed inset-y-0 right-0 z-50 transform lg:relative lg:translate-x-0 transition-transform duration-300
        ${isRightPanelOpen ? 'translate-x-0' : 'translate-x-full'}
        ${isRightPanelOpen ? 'w-full md:w-[420px] lg:w-[400px] xl:w-[440px]' : 'w-0'}
        flex flex-col border-l ${themeStyles.border} ${themeStyles.sidebar}
      `}>
        <div className={`h-14 px-5 border-b ${themeStyles.border} flex items-center justify-between shrink-0`}>
          <div className="flex items-center gap-3">
            <span className={`${themeStyles.accent} ${themeStyles.accentText} p-1.5 rounded-lg shadow-sm`}>
              {activeTool === 'DAKE_INSIGHTS' && <BookMarked size={14} />}
              {activeTool === 'AI_ASSISTANT' && <BrainCircuit size={14} />}
              {activeTool === 'CHARACTERS' && <Users size={14} />}
              {activeTool === 'ARGUMENT_MAP' && <GitBranch size={14} />}
              {activeTool === 'HISTORICAL' && <Network size={14} />}
              {activeTool === 'COMMENTARY' && <Filter size={14} />}
              {activeTool === 'WORKSPACE' && <PenTool size={14} />}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-[0.1em]">{activeTool.replace('_', ' ')}</span>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setIsRightPanelOpen(false)} className="lg:hidden p-1"><X size={20} /></button>
            <div className="hidden lg:flex gap-1 overflow-x-auto no-scrollbar max-w-[200px]">
              {['DAKE_INSIGHTS', 'AI_ASSISTANT', 'ARGUMENT_MAP', 'CHARACTERS', 'HISTORICAL', 'COMMENTARY', 'WORKSPACE'].map((t) => (
                <button 
                  key={t} onClick={() => setActiveTool(t as ToolType)}
                  className={`p-1.5 rounded-lg transition-all flex-shrink-0 ${activeTool === t ? `${themeStyles.accent} ${themeStyles.accentText}` : `${themeStyles.itemHover} text-stone-400`}`}
                >
                  {t === 'DAKE_INSIGHTS' && <BookMarked size={14} />}
                  {t === 'AI_ASSISTANT' && <BrainCircuit size={14} />}
                  {t === 'ARGUMENT_MAP' && <GitBranch size={14} />}
                  {t === 'CHARACTERS' && <Users size={14} />}
                  {t === 'HISTORICAL' && <Network size={14} />}
                  {t === 'COMMENTARY' && <Filter size={14} />}
                  {t === 'WORKSPACE' && <PenTool size={14} />}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 no-scrollbar">
          {activeTool === 'DAKE_INSIGHTS' && (
            <div className="space-y-6">
              <div className={`p-6 ${themeStyles.accent} rounded-[2.5rem] ${themeStyles.accentText} shadow-xl relative overflow-hidden`}>
                 <div className="absolute -right-4 -top-4 opacity-10"><BookMarked size={120} /></div>
                 <h3 className="text-xl font-serif italic">Scholarly Insights</h3>
                 <p className="text-[9px] opacity-70 uppercase tracking-widest font-bold mt-1">Cross-References & Typology</p>
              </div>

              {isInsightsLoading ? (
                <div className="py-20 text-center"><Loader2 size={24} className="animate-spin mx-auto opacity-20" /></div>
              ) : (
                <>
                  {dakeNotes.map((note, idx) => (
                    <div key={idx} className={`p-5 rounded-3xl border ${themeStyles.border} ${themeStyles.card} transition-all hover:border-stone-400`}>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-200 text-stone-600 mb-2 inline-block">Verse {note.verseNumber}</span>
                      <p className="text-sm leading-relaxed mb-4 italic text-stone-700/90">{note.note}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {note.crossReferences.map((ref, i) => (
                          <span key={i} className="px-2 py-1 rounded-lg bg-stone-100 text-[10px] font-bold text-stone-400 hover:text-stone-900 cursor-pointer">{ref}</span>
                        ))}
                      </div>
                    </div>
                  ))}
                  {narrativeThreads.length > 0 && (
                    <div className="mt-8 space-y-4">
                      <h4 className="text-[10px] font-bold uppercase tracking-widest opacity-40">Narrative Threading</h4>
                      {narrativeThreads.map((thread, i) => (
                        <div key={i} className={`p-4 rounded-2xl border ${themeStyles.border} ${themeStyles.card}`}>
                          <h5 className="font-bold text-xs mb-1">{thread.theme}</h5>
                          <p className="text-xs text-stone-500">{thread.description}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {activeTool === 'ARGUMENT_MAP' && (
             <div className="space-y-6">
               <div className="flex items-center justify-between mb-2">
                 <h4 className="text-[10px] font-bold uppercase tracking-widest opacity-40">Logical Flow Analysis</h4>
                 <button onClick={() => setArgumentMap(null)} className="p-1.5 rounded-lg hover:bg-stone-100"><RotateCcw size={12} /></button>
               </div>
               {!argumentMap ? (
                 <div className="py-20 text-center"><Loader2 size={24} className="animate-spin mx-auto opacity-20" /></div>
               ) : (
                 <div className="space-y-4">
                    <div className="p-5 rounded-3xl border-2 border-indigo-500 bg-indigo-50/50 shadow-sm">
                      <p className="text-[8px] font-bold text-indigo-400 uppercase tracking-widest mb-1">{argumentMap.type}</p>
                      <p className="text-sm font-medium leading-relaxed">{argumentMap.text}</p>
                    </div>
                    {argumentMap.children?.map((child, i) => (
                      <div key={i} className="relative pl-8">
                        <div className="absolute left-3 top-0 bottom-0 w-px bg-stone-200"></div>
                        <div className="absolute left-3 top-4 w-4 h-px bg-stone-200"></div>
                        <div className={`p-4 rounded-2xl border ${themeStyles.border} ${themeStyles.card} shadow-sm`}>
                          <p className="text-[8px] font-bold text-stone-400 uppercase tracking-widest mb-1">{child.relationship} → {child.type}</p>
                          <p className="text-xs text-stone-600 leading-relaxed">{child.text}</p>
                        </div>
                      </div>
                    ))}
                 </div>
               )}
             </div>
          )}

          {activeTool === 'AI_ASSISTANT' && (
            <div className="space-y-5">
              <div className={`${themeStyles.card} rounded-3xl p-5 border ${themeStyles.border} shadow-sm`}>
                <textarea 
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  placeholder="Inquire of the text..."
                  className="w-full bg-transparent border-none focus:ring-0 text-sm resize-none min-h-[140px] p-0 font-light"
                />
                <div className="flex items-center justify-between mt-4">
                  <div className="flex items-center gap-2">
                    <span className="text-[8px] font-bold text-stone-400">DEPTH</span>
                    <input type="range" min="0" max="100" value={depthSlider} onChange={e => setDepthSlider(parseInt(e.target.value))} className="w-16 accent-stone-700" />
                  </div>
                  <button onClick={handleAiRequest} disabled={isAiLoading || !userQuery} className={`${themeStyles.accent} ${themeStyles.accentText} px-5 py-2 rounded-xl text-[10px] font-bold flex items-center gap-2`}>
                    {isAiLoading ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />} CONSULT
                  </button>
                </div>
              </div>
              {aiResponse && (
                <div className={`p-6 rounded-3xl ${themeStyles.card} border ${themeStyles.border} text-sm leading-relaxed prose prose-stone max-w-none`}>
                  <p className="whitespace-pre-wrap">{aiResponse}</p>
                </div>
              )}
            </div>
          )}

          {activeTool === 'COMMENTARY' && (
             <div className="space-y-5">
                <h4 className="text-[10px] font-bold uppercase tracking-widest opacity-40">Theological Lenses</h4>
                {theologicalLenses.map((lens, i) => (
                  <div key={i} className={`p-5 rounded-3xl border ${themeStyles.border} ${themeStyles.card}`}>
                    <h5 className="font-bold text-sm mb-2 text-indigo-500">{lens.viewpoint} View</h5>
                    <p className="text-xs text-stone-600 leading-relaxed">{lens.interpretation}</p>
                  </div>
                ))}
             </div>
          )}

          {activeTool === 'CHARACTERS' && (
            <div className="space-y-5">
              {currentCharacters.length > 0 ? (
                currentCharacters.map((char) => (
                  <div key={char.id} className={`p-5 rounded-3xl border ${themeStyles.border} ${themeStyles.card}`}>
                    <h4 className="font-bold text-sm mb-1">{char.name}</h4>
                    <p className="text-[10px] text-indigo-500 font-bold uppercase tracking-wider mb-2">{char.role}</p>
                    <p className="text-xs text-stone-600 leading-relaxed">{char.description}</p>
                  </div>
                ))
              ) : (
                <p className="text-center text-stone-400 text-xs py-10 italic">No figures identified in this chapter.</p>
              )}
            </div>
          )}

          {activeTool === 'WORKSPACE' && (
             <div className="h-full flex flex-col space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-[10px] font-bold uppercase tracking-widest opacity-40">Personal Notes</h4>
                  <button className="p-1.5 rounded-lg hover:bg-stone-100 text-indigo-500"><Plus size={16} /></button>
                </div>
                <div className={`flex-1 p-5 rounded-3xl border-2 border-dashed ${themeStyles.border} flex flex-col items-center justify-center text-center`}>
                  <PenTool size={32} className="text-stone-200 mb-4" />
                  <p className="text-xs text-stone-400 font-medium">Select a verse to append insights or click the plus to start a new workspace sheet.</p>
                </div>
             </div>
          )}
        </div>

        <footer className={`shrink-0 h-10 border-t ${themeStyles.border} px-4 flex items-center justify-between text-[9px] ${themeStyles.textSecondary} bg-stone-50/50`}>
          <span className="flex items-center gap-1.5"><Zap size={10} className="text-amber-500" /> {error ? "Quota Limited" : "System Optimized"}</span>
          <span className="font-mono opacity-40">LogosMind 3.0-FULL_SUITE</span>
        </footer>
      </aside>

      {/* MOBILE BOTTOM NAVIGATION */}
      <nav className={`lg:hidden fixed bottom-0 left-0 right-0 h-16 ${themeStyles.bg}/90 backdrop-blur-md border-t ${themeStyles.border} flex items-center justify-around z-40 px-4 pb-safe`}>
        <button onClick={() => setIsSidebarOpen(true)} className="flex flex-col items-center gap-1 text-stone-400"><BookOpen size={20} /><span className="text-[10px] font-bold">Books</span></button>
        <button onClick={() => { setIsRightPanelOpen(true); setActiveTool('DAKE_INSIGHTS') }} className="flex flex-col items-center gap-1 text-stone-400"><BookMarked size={20} /><span className="text-[10px] font-bold">Dake</span></button>
        <button onClick={() => { setIsRightPanelOpen(true); setActiveTool('ARGUMENT_MAP') }} className="flex flex-col items-center gap-1 text-stone-400"><GitBranch size={20} /><span className="text-[10px] font-bold">Logic</span></button>
        <button onClick={() => setShowPaletteMenu(!showPaletteMenu)} className="flex flex-col items-center gap-1 text-stone-400"><Palette size={20} /><span className="text-[10px] font-bold">Look</span></button>
      </nav>

      {/* PALETTE MENU */}
      {showPaletteMenu && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/20 backdrop-blur-[2px]" onClick={() => setShowPaletteMenu(false)}>
           <div className={`w-full max-w-xs rounded-3xl shadow-2xl border ${themeStyles.border} ${themeStyles.sidebar} p-3 animate-in zoom-in-95`} onClick={e => e.stopPropagation()}>
              <div className="p-2 mb-2 border-b border-stone-100 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-widest opacity-50">Select Theme</span>
                <button onClick={() => setShowPaletteMenu(false)}><X size={16} /></button>
              </div>
              {PALETTES.map(p => (
                <button key={p.id} onClick={() => { setTheme(p.id); setShowPaletteMenu(false); }} className={`w-full flex items-center gap-4 px-4 py-3 rounded-2xl text-sm font-medium transition-all ${themeStyles.itemHover}`}>
                  <div className={`w-5 h-5 rounded-full ${p.bg} border border-stone-200 shadow-inner`} />
                  {p.name}
                </button>
              ))}
           </div>
        </div>
      )}
    </div>
  );
};

export default App;
