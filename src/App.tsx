import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Cpu,
  Download,
  FileText,
  HelpCircle,
  LayoutDashboard,
  Menu,
  Microchip,
  Search,
  Terminal,
  User,
  Wrench,
  X
} from 'lucide-react';
import {
  ActiveView,
  ModuleId,
  WorkspaceTab
} from './types/lab';
import { HERO_LAB_IMAGE, MODULES_META, ModuleMeta } from './data/modulesMeta';
import { ALL_EXPERIMENTS, getExperimentById, getExperimentsByModule } from './data/experiments';
import { getAssessmentQuestionsForExperiment, getVivaQuestionsForExperiment } from './data/questionBank';
import { useLabProgress } from './hooks/useLabProgress';
import { ExperimentWorkspace } from './components/ExperimentWorkspace';
import { VivaModule } from './components/VivaModule';
import { AssessmentModule } from './components/AssessmentModule';
import { StudentDashboard } from './components/StudentDashboard';
import { OwnProjectsStudio } from './components/OwnProjectsStudio';
import { generateCoverageReportPdf } from './utils/recordExport';

const MODULE_ICONS: Record<ModuleId, React.FC<{ className?: string }>> = {
  '8051': Microchip,
  '8086': Cpu,
  arduino: Wrench
};

const MODULE_ACCENTS: Record<ModuleId, { text: string; bar: string; border: string; softBg: string }> = {
  '8051': {
    text: 'text-emerald-400',
    bar: 'bg-emerald-400',
    border: 'border-emerald-500/30',
    softBg: 'bg-emerald-500/10'
  },
  '8086': {
    text: 'text-amber-400',
    bar: 'bg-amber-400',
    border: 'border-amber-500/30',
    softBg: 'bg-amber-500/10'
  },
  arduino: {
    text: 'text-cyan-400',
    bar: 'bg-cyan-400',
    border: 'border-cyan-500/30',
    softBg: 'bg-cyan-500/10'
  }
};

export function App() {
  const lab = useLabProgress();
  const [view, setView] = useState<ActiveView>('dashboard');
  const [selectedModule, setSelectedModule] = useState<ModuleId>('8051');
  const [selectedExpId, setSelectedExpId] = useState<string>('8051-01');
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('simulator');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [hubModule, setHubModule] = useState<ModuleId>('8051');
  const [hubExpId, setHubExpId] = useState<string>('8051-01');
  const [recordsFilterMod, setRecordsFilterMod] = useState<'all' | ModuleId>('all');
  const [recordsSearch, setRecordsSearch] = useState('');

  // Image error fallbacks
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const activeModuleMeta: ModuleMeta = useMemo(
    () => MODULES_META.find((m) => m.id === selectedModule) ?? MODULES_META[0],
    [selectedModule]
  );

  const activeExperiment = useMemo(
    () => getExperimentById(selectedExpId) ?? ALL_EXPERIMENTS[0],
    [selectedExpId]
  );

  const moduleExperiments = useMemo(
    () => getExperimentsByModule(selectedModule),
    [selectedModule]
  );

  const moduleCategories = useMemo(() => {
    const cats = new Set<string>(['All']);
    moduleExperiments.forEach((e) => cats.add(e.category));
    return Array.from(cats);
  }, [moduleExperiments]);

  const filteredModuleExps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return moduleExperiments.filter((exp) => {
      const catOk = selectedCategory === 'All' || exp.category === selectedCategory;
      const qOk =
        !q ||
        exp.title.toLowerCase().includes(q) ||
        exp.code.toLowerCase().includes(q) ||
        exp.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [moduleExperiments, selectedCategory, searchQuery]);

  const hubModuleExps = useMemo(() => getExperimentsByModule(hubModule), [hubModule]);
  const hubExp = useMemo(
    () => hubModuleExps.find((e) => e.id === hubExpId) ?? hubModuleExps[0],
    [hubModuleExps, hubExpId]
  );
  const hubVivaQs = useMemo(() => getVivaQuestionsForExperiment(hubExp), [hubExp]);
  const hubQuizQs = useMemo(() => getAssessmentQuestionsForExperiment(hubExp), [hubExp]);

  const filteredRecordExps = useMemo(() => {
    const q = recordsSearch.trim().toLowerCase();
    return ALL_EXPERIMENTS.filter((e) => {
      const mOk = recordsFilterMod === 'all' || e.moduleId === recordsFilterMod;
      const qOk = !q || e.title.toLowerCase().includes(q) || e.code.toLowerCase().includes(q);
      return mOk && qOk;
    });
  }, [recordsFilterMod, recordsSearch]);

  const openModule = (moduleId: ModuleId) => {
    setSelectedModule(moduleId);
    setSelectedCategory('All');
    setSearchQuery('');
    setView('module');
    setMobileNavOpen(false);
  };

  const openExperiment = (expId: string, tab: WorkspaceTab = 'simulator') => {
    const exp = getExperimentById(expId);
    if (!exp) return;
    setSelectedModule(exp.moduleId);
    setSelectedExpId(exp.id);
    setWorkspaceTab(tab);
    setView('experiment');
    setMobileNavOpen(false);
  };

  const goView = (next: ActiveView) => {
    setView(next);
    setMobileNavOpen(false);
  };

  const switchHubModule = (mod: ModuleId) => {
    setHubModule(mod);
    const first = getExperimentsByModule(mod)[0];
    if (first) setHubExpId(first.id);
  };

  const navLinkCls = (active: boolean) =>
    `w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
      active
        ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
        : 'text-slate-300 hover:bg-[#131d33] hover:text-white border border-transparent'
    }`;

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Brand */}
      <div className="px-4 py-4 border-b border-[#1e2d4a] flex items-center justify-between gap-2">
        <button
          onClick={() => goView('dashboard')}
          className="flex items-center gap-2.5 text-left cursor-pointer"
        >
          <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
            <img
              src="/assets/aistudio/image_fd69eac1.png"
              alt="MPMC Laboratory Logo"
              className="w-9 h-9 object-contain"
              style={{ mixBlendMode: 'multiply' }}
            />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-bold tracking-tight text-white">VIRTUAL MPMC LAB</div>
            <div className="text-[10px] font-mono text-slate-400">8051 · 8086 · ARDUINO</div>
          </div>
        </button>
        <button
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1 rounded text-slate-400 hover:text-white cursor-pointer"
          aria-label="Close navigation menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        <div className="space-y-1">
          <div className="px-3 pb-1 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
            Overview
          </div>
          <button
            onClick={() => goView('dashboard')}
            className={navLinkCls(view === 'dashboard')}
          >
            <span className="inline-flex items-center gap-2.5">
              <LayoutDashboard className="w-4 h-4 shrink-0" /> Dashboard
            </span>
          </button>
          <button
            onClick={() => goView('projects')}
            className={navLinkCls(view === 'projects')}
          >
            <span className="inline-flex items-center gap-2.5">
              <Terminal className="w-4 h-4 shrink-0 text-sky-400" /> Own Projects
            </span>
          </button>
        </div>

        <div className="space-y-1">
          <div className="px-3 pb-1 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
            Laboratory Modules
          </div>
          {MODULES_META.map((mod) => {
            const Icon = MODULE_ICONS[mod.id];
            const stats = lab.getModuleStats(mod.id);
            const active =
              (view === 'module' && selectedModule === mod.id) ||
              (view === 'experiment' && activeExperiment.moduleId === mod.id);
            return (
              <button
                key={mod.id}
                onClick={() => openModule(mod.id)}
                className={navLinkCls(active)}
              >
                <span className="inline-flex items-center gap-2.5 truncate">
                  <Icon className={`w-4 h-4 shrink-0 ${MODULE_ACCENTS[mod.id].text}`} />
                  <span className="truncate">{mod.shortName}</span>
                </span>
                <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                  {stats.completed}/{stats.total}
                </span>
              </button>
            );
          })}
        </div>

        <div className="space-y-1">
          <div className="px-3 pb-1 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
            Evaluation & Records
          </div>
          <button
            onClick={() => goView('viva-hub')}
            className={navLinkCls(view === 'viva-hub')}
          >
            <span className="inline-flex items-center gap-2.5">
              <HelpCircle className="w-4 h-4 shrink-0" /> Viva Voce Bank
            </span>
          </button>
          <button
            onClick={() => goView('assessment-hub')}
            className={navLinkCls(view === 'assessment-hub')}
          >
            <span className="inline-flex items-center gap-2.5">
              <ClipboardCheck className="w-4 h-4 shrink-0" /> Online Assessments
            </span>
          </button>
          <button
            onClick={() => goView('records')}
            className={navLinkCls(view === 'records')}
          >
            <span className="inline-flex items-center gap-2.5">
              <FileText className="w-4 h-4 shrink-0" /> Lab Records (PDF)
            </span>
            {lab.state.downloadedRecords.length > 0 && (
              <span className="text-[11px] font-mono tabular-nums text-sky-400">
                {lab.state.downloadedRecords.length}
              </span>
            )}
          </button>
          <button
            onClick={() => goView('profile')}
            className={navLinkCls(view === 'profile')}
          >
            <span className="inline-flex items-center gap-2.5">
              <User className="w-4 h-4 shrink-0" /> Student Profile
            </span>
          </button>
        </div>
      </nav>

      {/* Progress Footer */}
      <div className="p-4 border-t border-[#1e2d4a] bg-[#090e1a]/70 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-400">Task Coverage</span>
          <span className="font-mono font-semibold tabular-nums text-sky-300">
            {lab.overallCoverage.percent}%
          </span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-[#1e2d4a] overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-transform duration-300 origin-left"
            style={{ transform: `scaleX(${Math.max(lab.overallCoverage.percent, 0) / 100})` }}
          />
        </div>
        <div className="text-[11px] font-mono tabular-nums text-slate-500">
          {lab.overallCoverage.completedTasks} / {lab.overallCoverage.totalTasks} tasks · {lab.overallCoverage.learnedCount} {lab.overallCoverage.learnedCount === 1 ? 'guide' : 'guides'}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#090e1a] text-slate-100 flex">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-[#1e2d4a] bg-[#0b1220] sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/65"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full bg-[#0b1220] border-r border-[#1e2d4a] flex flex-col">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 border-b border-[#1e2d4a] bg-[#0b1220]/95 backdrop-blur-md flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-[#1e2d4a] text-slate-300 hover:text-white cursor-pointer shrink-0"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-semibold text-white truncate">
                {view === 'dashboard' && (
                  <>
                    <span className="sm:hidden inline-flex items-center gap-1.5">
                      <img
                        src="/assets/aistudio/image_fd69eac1.png"
                        alt="MPMC Laboratory"
                        className="w-5 h-5 object-contain shrink-0"
                        style={{ mixBlendMode: 'multiply' }}
                      />
                      <span className="truncate">MPMC LAB</span>
                    </span>
                    <span className="hidden sm:inline">Virtual Microprocessor and Microcontroller Laboratory</span>
                  </>
                )}
                {view === 'module' && activeModuleMeta.title}
                {view === 'experiment' && `${activeExperiment.code} · ${activeExperiment.title}`}
                {view === 'projects' && 'Own Circuit Projects Studio'}
                {view === 'viva-hub' && 'Viva Voce Question Bank'}
                {view === 'assessment-hub' && 'Online Assessments'}
                {view === 'records' && 'Automatic Lab Records (PDF)'}
                {view === 'profile' && 'Student Profile & Progress'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => goView('records')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#1e2d4a] bg-[#131d33] text-xs font-medium text-slate-200 hover:border-sky-500/40 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-sky-400" />
              Lab Records
            </button>
            <button
              onClick={() => goView('profile')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#1e2d4a] bg-[#0f172a] hover:border-sky-500/40 text-xs text-slate-200 cursor-pointer whitespace-nowrap"
            >
              <User className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span className="max-w-[96px] sm:max-w-[120px] truncate">
                {lab.state.profile.studentName || 'Student Profile'}
              </span>
            </button>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {/* ===================== DASHBOARD ===================== */}
          {view === 'dashboard' && (
            <div className="space-y-6">
              {/* Hero Banner */}
              <section className="relative rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm">
                {!brokenImages.hero && (
                  <img
                    src={HERO_LAB_IMAGE}
                    alt="Microprocessor and microcontroller virtual engineering workbench"
                    referrerPolicy="no-referrer"
                    onError={() => setBrokenImages((p) => ({ ...p, hero: true }))}
                    className="absolute inset-0 w-full h-full object-cover object-center opacity-18"
                  />
                )}
                <div className="hero-light-overlay absolute inset-0 bg-gradient-to-r from-white via-white/95 to-[#eff6ff]/80" />
                <div className="relative z-10 px-6 py-8 sm:px-9 sm:py-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div className="max-w-2xl space-y-4">
                    <div className="text-xs font-mono font-semibold tracking-wider text-sky-700 uppercase">
                      VIRTUAL MPMC LAB · MECHATRONICS ENGINEERING · II / IV SEM
                    </div>
                    <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight">
                      Virtual Microprocessor and Microcontroller Laboratory
                    </h1>
                    <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                      Interactive Learning, Simulation and Practical Experimentation Platform for 8051 Microcontroller, Intel 8086 Microprocessor, and Arduino Uno R3 Interfacing.
                    </p>
                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <button
                        onClick={() => openExperiment('8051-01', 'simulator')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-600 text-white text-xs sm:text-sm font-semibold hover:bg-sky-700 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Launch 8051 Trainer <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </button>
                      <button
                        onClick={() => openExperiment('8086-01', 'simulator')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs sm:text-sm font-medium hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Open 8086 Kit
                      </button>
                      <button
                        onClick={() => openExperiment('ard-01', 'simulator')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-cyan-600/40 bg-cyan-50 text-cyan-800 text-xs sm:text-sm font-medium hover:bg-cyan-100 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Arduino Circuits
                      </button>
                      <button
                        onClick={() => goView('projects')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-sky-600/40 bg-sky-50 text-sky-800 text-xs sm:text-sm font-medium hover:bg-sky-100 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Terminal className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-600" /> Own Projects
                      </button>
                    </div>
                  </div>

                  {/* Official MPMC Lab Emblem */}
                  <div className="hidden md:flex shrink-0 items-center justify-center pr-2">
                    <div className="w-40 h-40 rounded-2xl bg-white/95 border border-slate-200 shadow-md p-2 flex items-center justify-center">
                      <img
                        src="/assets/aistudio/image_fd69eac1.png"
                        alt="MPMC Laboratory Emblem"
                        className="w-full h-full object-contain"
                        style={{ mixBlendMode: 'multiply' }}
                      />
                    </div>
                  </div>
                </div>
              </section>

              {/* KPI Strip */}
              <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] p-3.5 sm:p-4 space-y-1">
                  <div className="text-xs text-slate-400 flex items-center justify-between gap-2">
                    <span className="truncate">Task Coverage</span>
                    <BookOpen className="w-4 h-4 text-sky-400 shrink-0" />
                  </div>
                  <div className="text-2xl font-mono font-bold tabular-nums text-sky-300">
                    {lab.overallCoverage.percent}%
                  </div>
                  <div className="text-xs text-slate-500 tabular-nums">
                    {lab.overallCoverage.completedTasks}/{lab.overallCoverage.totalTasks} tasks done
                  </div>
                </div>
                <div className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] p-3.5 sm:p-4 space-y-1">
                  <div className="text-xs text-slate-400 flex items-center justify-between gap-2">
                    <span className="truncate">Guides Learned</span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  </div>
                  <div className="text-2xl font-mono font-bold tabular-nums text-emerald-300">
                    {lab.overallCoverage.learnedCount}/{lab.totalExperiments}
                  </div>
                  <div className="text-xs text-slate-500 tabular-nums">
                    {lab.overallCoverage.executedCount} trainers executed
                  </div>
                </div>
                <div className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] p-3.5 sm:p-4 space-y-1">
                  <div className="text-xs text-slate-400 flex items-center justify-between gap-2">
                    <span className="truncate">Pending Exps</span>
                    <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                  </div>
                  <div className="text-2xl font-mono font-bold tabular-nums text-amber-300">
                    {lab.pendingCount}
                  </div>
                  <div className="text-xs text-slate-500">Ready for simulation</div>
                </div>
                <div className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] p-3.5 sm:p-4 space-y-1">
                  <div className="text-xs text-slate-400 flex items-center justify-between gap-2">
                    <span className="truncate">Assessment</span>
                    <ClipboardCheck className="w-4 h-4 text-cyan-400 shrink-0" />
                  </div>
                  <div className="text-2xl font-mono font-bold tabular-nums text-cyan-300">
                    {Object.keys(lab.state.assessmentScores).length > 0 ? `${lab.avgAssessmentPct}%` : '—'}
                  </div>
                  <div className="text-xs text-slate-500">
                    {Object.keys(lab.state.assessmentScores).length} {Object.keys(lab.state.assessmentScores).length === 1 ? 'assessment' : 'assessments'} graded
                  </div>
                </div>
              </section>

              {/* Guided Next-Task & Report Banner */}
              <section className="rounded-xl border border-sky-500/30 bg-gradient-to-r from-[#0f172a] via-[#111d36] to-[#0b1220] p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-sky-400">
                    <span>Next Guided Task</span>
                    <span className="text-slate-500">·</span>
                    <span className="text-emerald-300 tabular-nums">{lab.overallCoverage.percent}% Total Coverage</span>
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-white leading-snug">
                    {lab.globalNextTask.experimentCode} · {lab.globalNextTask.title}
                  </h2>
                  <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">
                    {lab.globalNextTask.description}
                  </p>
                  <div className="w-full max-w-md h-1.5 rounded-full bg-[#1e2d4a] overflow-hidden mt-2">
                    <div
                      className="h-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-transform duration-300 origin-left"
                      style={{ transform: `scaleX(${Math.max(lab.overallCoverage.percent, 0) / 100})` }}
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    onClick={() => generateCoverageReportPdf(lab.state)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#2d426c] bg-[#0b1220] text-xs font-medium text-slate-200 hover:border-sky-400/50 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 text-sky-400" />
                    Coverage Report PDF
                  </button>
                  <button
                    onClick={() => openExperiment(lab.globalNextTask.experimentId, lab.globalNextTask.targetTab)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-sky-500 text-slate-950 text-xs font-bold hover:bg-sky-400 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {lab.globalNextTask.actionLabel} <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </section>

              {/* Three Major Laboratory Modules */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-white">Laboratory Modules</h2>
                    <p className="text-xs text-slate-400">
                      Select a module to explore its 15 guided experiments, live simulator, viva bank, and PDF lab record generator.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {MODULES_META.map((mod) => {
                    const stats = lab.getModuleCoverageStats(mod.id);
                    const acc = MODULE_ACCENTS[mod.id];
                    const Icon = MODULE_ICONS[mod.id];
                    return (
                      <article
                        key={mod.id}
                        className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] overflow-hidden flex flex-col hover:border-sky-500/40 transition-colors"
                      >
                        <div className="relative h-40 bg-[#131d33] overflow-hidden">
                          {!brokenImages[mod.id] ? (
                            <img
                              src={mod.image}
                              alt={mod.title}
                              referrerPolicy="no-referrer"
                              onError={() => setBrokenImages((p) => ({ ...p, [mod.id]: true }))}
                              className="w-full h-full object-cover object-center"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <Icon className={`w-12 h-12 ${acc.text} opacity-60`} />
                            </div>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-[#0f172a] via-[#0f172a]/25 to-transparent" />
                          <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
                            <span className={`text-xs font-mono font-semibold ${acc.text}`}>
                              {mod.chip}
                            </span>
                            <span className="text-xs font-mono tabular-nums text-slate-200">
                              {stats.completedTasks}/{stats.totalTasks} tasks
                            </span>
                          </div>
                        </div>

                        <div className="p-4 flex-1 flex flex-col gap-3">
                          <div className="space-y-1">
                            <h3 className="text-base font-bold text-white leading-snug">
                              {mod.title}
                            </h3>
                            <p className="text-xs text-slate-400 leading-relaxed">
                              {mod.description}
                            </p>
                          </div>

                          <div className="space-y-1.5 mt-auto pt-1">
                            <div className="flex items-center justify-between text-[11px] text-slate-400">
                              <span>Task Coverage · {mod.language}</span>
                              <span className="font-mono font-semibold tabular-nums text-white">{stats.percent}%</span>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-[#1e2d4a] overflow-hidden">
                              <div
                                className={`h-full ${acc.bar} transition-transform duration-300 origin-left`}
                                style={{ transform: `scaleX(${Math.max(stats.percent, 0) / 100})` }}
                              />
                            </div>
                          </div>

                          <button
                            onClick={() => openModule(mod.id)}
                            className="w-full mt-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#131d33] border border-[#1e2d4a] hover:border-sky-500/50 text-xs font-semibold text-white transition-colors cursor-pointer"
                          >
                            Enter Module <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>

              {/* Recent Activities + Student Profile Summary */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 rounded-xl border border-[#1e2d4a] bg-[#0f172a] overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[#1e2d4a] flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-white inline-flex items-center gap-2">
                      <Activity className="w-4 h-4 text-sky-400" /> Recent Laboratory Activities
                    </h2>
                    <span className="text-xs font-mono tabular-nums text-slate-400">
                      {lab.state.recentActivities.length} {lab.state.recentActivities.length === 1 ? 'entry' : 'entries'}
                    </span>
                  </div>
                  <div className="divide-y divide-[#1e2d4a] max-h-[290px] overflow-y-auto">
                    {lab.state.recentActivities.slice(0, 8).map((act) => (
                      <div key={act.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="space-y-0.5">
                          <div className="font-medium text-slate-100">{act.label}</div>
                          <div className="text-slate-400">{act.detail}</div>
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 shrink-0">
                          {act.timestamp}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-5 rounded-xl border border-[#1e2d4a] bg-[#0f172a] p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-white inline-flex items-center gap-2">
                      <User className="w-4 h-4 text-sky-400" /> Student Profile
                    </h2>
                    <button
                      onClick={() => goView('profile')}
                      className="text-xs text-sky-400 hover:underline cursor-pointer"
                    >
                      Edit Details
                    </button>
                  </div>

                  <div className="rounded-lg bg-[#0b1220] border border-[#1e2d4a] p-4 space-y-2 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400">Name</span>
                      <span className="text-white font-medium text-right">
                        {lab.state.profile.studentName || 'Not set yet'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400">Register No.</span>
                      <span className="font-mono text-sky-300">
                        {lab.state.profile.registerNumber || '—'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400">Department</span>
                      <span className="text-slate-200 text-right truncate max-w-[200px]">
                        {lab.state.profile.department}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400">Viva Average</span>
                      <span className="font-mono text-emerald-300 tabular-nums">
                        {Object.keys(lab.state.vivaScores).length > 0 ? `${lab.avgVivaPct}%` : '—'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400">PDF Records</span>
                      <span className="font-mono text-slate-200 tabular-nums">
                        {lab.state.downloadedRecords.length} saved
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2 mt-auto">
                    <div className="text-xs font-semibold text-slate-300">Quick Access</div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => goView('viva-hub')}
                        className="px-3 py-2 rounded-lg border border-[#1e2d4a] bg-[#131d33] text-xs font-medium text-slate-200 hover:border-sky-500/40 cursor-pointer"
                      >
                        Viva Voce Bank
                      </button>
                      <button
                        onClick={() => goView('assessment-hub')}
                        className="px-3 py-2 rounded-lg border border-[#1e2d4a] bg-[#131d33] text-xs font-medium text-slate-200 hover:border-sky-500/40 cursor-pointer"
                      >
                        Assessments
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* ===================== MODULE EXPERIMENT LIST ===================== */}
          {view === 'module' && (
            <div className="space-y-5">
              {/* Module Header */}
              <section className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] p-5 flex flex-col md:flex-row gap-5 items-start md:items-center justify-between">
                <div className="flex items-start sm:items-center gap-4">
                  <div className="w-24 h-16 rounded-lg overflow-hidden border border-[#1e2d4a] shrink-0 bg-[#131d33]">
                    {!brokenImages[activeModuleMeta.id] && (
                      <img
                        src={activeModuleMeta.image}
                        alt={activeModuleMeta.title}
                        referrerPolicy="no-referrer"
                        onError={() => setBrokenImages((p) => ({ ...p, [activeModuleMeta.id]: true }))}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <div className="space-y-1">
                    <div className={`text-xs font-mono font-semibold ${MODULE_ACCENTS[activeModuleMeta.id].text}`}>
                      {activeModuleMeta.chip} · {activeModuleMeta.language}
                    </div>
                    <h2 className="text-xl font-bold text-white">{activeModuleMeta.title}</h2>
                    <p className="text-xs text-slate-400 max-w-xl">{activeModuleMeta.description}</p>
                  </div>
                </div>

                <div className="w-full md:w-52 space-y-1.5 shrink-0">
                  {(() => {
                    const stats = lab.getModuleStats(activeModuleMeta.id);
                    return (
                      <>
                        <div className="flex justify-between text-xs font-mono tabular-nums">
                          <span className="text-slate-400">Progress</span>
                          <span className={MODULE_ACCENTS[activeModuleMeta.id].text}>
                            {stats.completed}/{stats.total} ({stats.percent}%)
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-[#1e2d4a] overflow-hidden">
                          <div
                            className={`h-full ${MODULE_ACCENTS[activeModuleMeta.id].bar} origin-left`}
                            style={{ transform: `scaleX(${Math.max(stats.percent, 0) / 100})` }}
                          />
                        </div>
                      </>
                    );
                  })()}
                </div>
              </section>

              {/* Search & Category Filter */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={`Search ${activeModuleMeta.experimentCount} experiments...`}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-[#1e2d4a] bg-[#0f172a] text-white focus:outline-none focus:border-sky-400"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {moduleCategories.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        selectedCategory === cat
                          ? 'bg-sky-500 text-slate-950 border-sky-500 font-semibold'
                          : 'bg-[#0f172a] border-[#1e2d4a] text-slate-300 hover:border-sky-500/40'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Experiments Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredModuleExps.map((exp) => {
                  const cov = lab.getExpCoverage(exp.id);
                  const viva = lab.state.vivaScores[exp.id];
                  const quiz = lab.state.assessmentScores[exp.id];
                  const acc = MODULE_ACCENTS[exp.moduleId];
                  return (
                    <article
                      key={exp.id}
                      className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] p-4 flex flex-col gap-3 hover:border-sky-500/40 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2 text-[11px] font-mono">
                            <span className={acc.text}>{exp.code}</span>
                            <span className="text-slate-500">· {exp.category}</span>
                          </div>
                          <h3 className="text-sm font-bold text-white leading-snug">{exp.title}</h3>
                        </div>
                        <span className={`text-[11px] font-mono font-bold tabular-nums shrink-0 ${cov.percent === 100 ? 'text-emerald-400' : 'text-sky-300'}`}>
                          {cov.percent}%
                        </span>
                      </div>

                      <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                        {exp.aim}
                      </p>

                      <div className="space-y-1.5 mt-auto">
                        <div className="w-full h-1 rounded-full bg-[#1e2d4a] overflow-hidden">
                          <div
                            className={`h-full ${cov.percent === 100 ? 'bg-emerald-400' : acc.bar} transition-transform duration-300 origin-left`}
                            style={{ transform: `scaleX(${Math.max(cov.percent, 0) / 100})` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
                          <span>{cov.learn ? 'Guide ✓' : 'Learn First'} · {cov.trainer ? 'Run ✓' : 'Trainer'}</span>
                          <span>V:{viva !== undefined ? `${viva}/15` : '—'} Q:{quiz !== undefined ? `${quiz}/10` : '—'}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5">
                        <button
                          onClick={() => openExperiment(exp.id, 'simulator')}
                          className="col-span-2 px-2.5 py-1.5 rounded-lg bg-sky-500 text-slate-950 text-xs font-semibold hover:bg-sky-400 cursor-pointer"
                        >
                          {cov.learn ? 'Open Trainer' : 'Learn & Launch'}
                        </button>
                        <button
                          onClick={() => openExperiment(exp.id, 'viva')}
                          className="px-2 py-1.5 rounded-lg border border-[#1e2d4a] bg-[#131d33] text-[11px] text-slate-200 hover:border-sky-500/40 cursor-pointer"
                        >
                          Viva
                        </button>
                        <button
                          onClick={() => openExperiment(exp.id, 'record')}
                          className="px-2 py-1.5 rounded-lg border border-[#1e2d4a] bg-[#131d33] text-[11px] text-slate-200 hover:border-sky-500/40 cursor-pointer"
                        >
                          PDF
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* ===================== EXPERIMENT WORKSPACE ===================== */}
          {view === 'experiment' && (
            <ExperimentWorkspace
              experiment={activeExperiment}
              initialTab={workspaceTab}
              savedCode={lab.state.savedCode[activeExperiment.id]}
              student={lab.state.profile}
              recordMeta={
                lab.state.recordMeta[activeExperiment.id] ?? {
                  experimentNumber: activeExperiment.code,
                  experimentDate: new Date().toISOString().slice(0, 10)
                }
              }
              vivaBest={lab.state.vivaScores[activeExperiment.id] ?? null}
              assessmentBest={lab.state.assessmentScores[activeExperiment.id] ?? null}
              coverage={lab.getExpCoverage(activeExperiment.id)}
              onBack={() => openModule(activeExperiment.moduleId)}
              onMarkLearned={() =>
                lab.markLearned(activeExperiment.id, activeExperiment.moduleId, activeExperiment.title)
              }
              onOpenNextExperiment={(nextId) => openExperiment(nextId, 'simulator')}
              onSaveCode={(c) => lab.saveCode(activeExperiment.id, c)}
              onExecuted={() =>
                lab.markExecuted(activeExperiment.id, activeExperiment.moduleId, activeExperiment.title)
              }
              onVivaFinish={(score) =>
                lab.recordVivaScore(activeExperiment.id, activeExperiment.moduleId, activeExperiment.title, score)
              }
              onAssessmentFinish={(score) =>
                lab.recordAssessmentScore(activeExperiment.id, activeExperiment.moduleId, activeExperiment.title, score)
              }
              onUpdateStudent={lab.updateProfile}
              onUpdateMeta={(patch) => lab.updateRecordMeta(activeExperiment.id, patch)}
              onPdfDownloaded={() =>
                lab.addDownloadedRecord(activeExperiment.id, activeExperiment.moduleId, activeExperiment.title)
              }
            />
          )}

          {/* ===================== OWN PROJECTS STUDIO ===================== */}
          {view === 'projects' && <OwnProjectsStudio />}

          {/* ===================== VIVA HUB ===================== */}
          {view === 'viva-hub' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {MODULES_META.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => switchHubModule(m.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                        hubModule === m.id
                          ? 'bg-sky-500 text-slate-950 font-semibold'
                          : 'bg-[#131d33] text-slate-300 border border-[#1e2d4a] hover:text-white'
                      }`}
                    >
                      {m.shortName}
                    </button>
                  ))}
                </div>
                <select
                  value={hubExp.id}
                  onChange={(e) => setHubExpId(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-[#1e2d4a] bg-[#0b1220] text-xs text-white focus:outline-none focus:border-sky-400 max-w-full"
                  aria-label="Select experiment for viva voce"
                >
                  {hubModuleExps.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.code}: {e.title}
                    </option>
                  ))}
                </select>
              </div>

              <VivaModule
                key={`viva-${hubExp.id}`}
                title={`Viva Voce — ${hubExp.title}`}
                subtitle="15 multiple-choice questions shown one at a time with instant answer validation and explanation."
                questions={hubVivaQs}
                bestScore={lab.state.vivaScores[hubExp.id] ?? null}
                onFinish={(score) =>
                  lab.recordVivaScore(hubExp.id, hubExp.moduleId, hubExp.title, score)
                }
              />
            </div>
          )}

          {/* ===================== ASSESSMENT HUB ===================== */}
          {view === 'assessment-hub' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {MODULES_META.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => switchHubModule(m.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                        hubModule === m.id
                          ? 'bg-sky-500 text-slate-950 font-semibold'
                          : 'bg-[#131d33] text-slate-300 border border-[#1e2d4a] hover:text-white'
                      }`}
                    >
                      {m.shortName}
                    </button>
                  ))}
                </div>
                <select
                  value={hubExp.id}
                  onChange={(e) => setHubExpId(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-[#1e2d4a] bg-[#0b1220] text-xs text-white focus:outline-none focus:border-sky-400 max-w-full"
                  aria-label="Select experiment for online assessment"
                >
                  {hubModuleExps.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.code}: {e.title}
                    </option>
                  ))}
                </select>
              </div>

              <AssessmentModule
                key={`quiz-${hubExp.id}`}
                title={`Online Assessment — ${hubExp.title}`}
                questions={hubQuizQs}
                bestScore={lab.state.assessmentScores[hubExp.id] ?? null}
                onFinish={(score) =>
                  lab.recordAssessmentScore(hubExp.id, hubExp.moduleId, hubExp.title, score)
                }
              />
            </div>
          )}

          {/* ===================== LAB RECORDS (PDF) ===================== */}
          {view === 'records' && (
            <div className="space-y-5">
              <div className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-xl font-bold text-white">Task Coverage Report & PDF Lab Records</h2>
                  <p className="text-xs text-slate-400">
                    Overall Task Coverage: <strong className="text-sky-300 font-mono tabular-nums">{lab.overallCoverage.percent}%</strong> ({lab.overallCoverage.completedTasks}/{lab.overallCoverage.totalTasks} tasks) · {lab.state.downloadedRecords.length} experiment PDF(s) generated.
                  </p>
                </div>
                <button
                  onClick={() => generateCoverageReportPdf(lab.state)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-sky-500 text-slate-950 text-xs font-bold hover:bg-sky-400 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  Download Task Coverage Report (PDF)
                </button>
              </div>

              {lab.state.downloadedRecords.length > 0 && (
                <div className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] overflow-hidden">
                  <div className="px-5 py-3 border-b border-[#1e2d4a] text-sm font-semibold text-white">
                    Recent Downloads
                  </div>
                  <div className="divide-y divide-[#1e2d4a]">
                    {lab.state.downloadedRecords.slice(0, 6).map((rec) => (
                      <div key={rec.id} className="px-5 py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <span className="font-mono text-sky-300 mr-2">{rec.moduleId.toUpperCase()}</span>
                          <span className="text-slate-100">{rec.experimentTitle}</span>
                        </div>
                        <button
                          onClick={() => openExperiment(rec.experimentId, 'record')}
                          className="text-sky-400 hover:underline cursor-pointer"
                        >
                          Regenerate
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={recordsSearch}
                    onChange={(e) => setRecordsSearch(e.target.value)}
                    placeholder="Filter experiments..."
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-[#1e2d4a] bg-[#0f172a] text-white focus:outline-none focus:border-sky-400"
                  />
                </div>
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0f172a] border border-[#1e2d4a]">
                  {(['all', '8051', '8086', 'arduino'] as const).map((m) => (
                    <button
                      key={m}
                      onClick={() => setRecordsFilterMod(m)}
                      className={`px-3 py-1 text-xs rounded font-medium cursor-pointer ${
                        recordsFilterMod === m ? 'bg-sky-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {m === 'all' ? 'All (45)' : m.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] overflow-x-auto">
                <table className="w-full text-xs border-collapse min-w-[600px]">
                  <thead className="bg-[#131d33] text-slate-300 border-b border-[#1e2d4a]">
                    <tr>
                      <th className="text-left px-4 py-2.5 font-semibold">Module</th>
                      <th className="text-left px-4 py-2.5 font-semibold">Code</th>
                      <th className="text-left px-4 py-2.5 font-semibold">Experiment Title</th>
                      <th className="text-left px-4 py-2.5 font-semibold">Viva / Quiz</th>
                      <th className="text-right px-4 py-2.5 font-semibold">Record</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1e2d4a]">
                    {filteredRecordExps.map((exp) => (
                      <tr key={exp.id} className="hover:bg-[#131d33]/60">
                        <td className={`px-4 py-2.5 font-mono ${MODULE_ACCENTS[exp.moduleId].text}`}>
                          {exp.moduleId.toUpperCase()}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-slate-400">{exp.code}</td>
                        <td className="px-4 py-2.5 text-slate-100 font-medium">{exp.title}</td>
                        <td className="px-4 py-2.5 font-mono tabular-nums text-slate-400">
                          {lab.state.vivaScores[exp.id] !== undefined ? `${lab.state.vivaScores[exp.id]}/15` : '—'}
                          {' · '}
                          {lab.state.assessmentScores[exp.id] !== undefined ? `${lab.state.assessmentScores[exp.id]}/10` : '—'}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            onClick={() => openExperiment(exp.id, 'record')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-sky-500/40 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20 cursor-pointer"
                          >
                            <FileText className="w-3 h-3" /> Open PDF
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ===================== STUDENT PROFILE ===================== */}
          {view === 'profile' && (
            <StudentDashboard
              progress={lab.state}
              overallPercent={lab.overallPercent}
              completedCount={lab.completedCount}
              avgAssessmentPct={lab.avgAssessmentPct}
              avgVivaPct={lab.avgVivaPct}
              onUpdateProfile={lab.updateProfile}
              onOpenExperiment={openExperiment}
              onReset={lab.resetProgress}
            />
          )}
        </main>

        {/* Footer */}
        <footer className="border-t border-[#1e2d4a] bg-[#0b1220] px-6 py-4 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
          <div>Virtual Microprocessor and Microcontroller Laboratory · Mechatronics Engineering (II Year / IV Semester)</div>
          <div>8051 Microcontroller · Intel 8086 Microprocessor · Arduino Uno R3</div>
        </footer>
      </div>
    </div>
  );
}

export default App;
