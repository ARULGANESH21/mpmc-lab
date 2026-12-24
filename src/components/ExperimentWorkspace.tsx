import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Play,
  StepForward,
  RotateCcw,
  Trash2,
  CheckCircle2,
  Code2,
  HelpCircle,
  ClipboardCheck,
  FileText,
  Cpu,
  Terminal,
  Square,
  BookOpen,
  ArrowRight,
  Lock,
  Sparkles
} from 'lucide-react';
import {
  CircuitComponentDef,
  CircuitWireDef,
  ExperimentItem,
  ExperimentRecordMeta,
  LeftDocSection,
  StudentDetails,
  WorkspaceTab
} from '../types/lab';
import { CodeEditor } from './CodeEditor';
import { Trainer80513D } from './sims/Trainer80513D';
import { Trainer80863D } from './sims/Trainer80863D';
import { ArduinoWorkspace } from './sims/ArduinoWorkspace';
import { VivaModule } from './VivaModule';
import { AssessmentModule } from './AssessmentModule';
import { ExperimentRecordPanel } from './ExperimentRecordPanel';
import { getAssessmentQuestionsForExperiment, getVivaQuestionsForExperiment } from '../data/questionBank';
import { ExperimentCoverage, getNextExperiment } from '../utils/taskCoverage';
import {
  assemble8051,
  createInitial8051State,
  getPSWFlags,
  hex8051,
  run8051Program,
  Sim8051State,
  step8051
} from '../engines/sim8051';
import {
  assemble8086,
  createInitial8086State,
  get8086ByteRegs,
  hex8086,
  load8086Memory,
  run8086Program,
  Sim8086State,
  step8086
} from '../engines/sim8086';
import {
  ArduinoSensors,
  compileArduinoSketch,
  createInitialArduinoState,
  DEFAULT_ARDUINO_SENSORS,
  stepArduinoLoop
} from '../engines/simArduino';

interface ExperimentWorkspaceProps {
  experiment: ExperimentItem;
  initialTab?: WorkspaceTab;
  savedCode?: string;
  student: StudentDetails;
  recordMeta: ExperimentRecordMeta;
  vivaBest: number | null;
  assessmentBest: number | null;
  coverage: ExperimentCoverage;
  onBack: () => void;
  onMarkLearned: () => void;
  onOpenNextExperiment?: (expId: string) => void;
  onSaveCode: (code: string) => void;
  onExecuted: () => void;
  onVivaFinish: (score: number) => void;
  onAssessmentFinish: (score: number) => void;
  onUpdateStudent: (patch: Partial<StudentDetails>) => void;
  onUpdateMeta: (patch: Partial<ExperimentRecordMeta>) => void;
  onPdfDownloaded: () => void;
}

export const ExperimentWorkspace: React.FC<ExperimentWorkspaceProps> = ({
  experiment,
  initialTab = 'simulator',
  savedCode,
  student,
  recordMeta,
  vivaBest,
  assessmentBest,
  coverage,
  onBack,
  onMarkLearned,
  onOpenNextExperiment,
  onSaveCode,
  onExecuted,
  onVivaFinish,
  onAssessmentFinish,
  onUpdateStudent,
  onUpdateMeta,
  onPdfDownloaded
}) => {
  const [tab, setTab] = useState<WorkspaceTab>(initialTab);
  const [showGuide, setShowGuide] = useState<boolean>(!coverage.learn);
  const [leftSection, setLeftSection] = useState<LeftDocSection>('aim');
  const [bottomTab, setBottomTab] = useState<'log' | 'registers' | 'memory' | 'observations'>('registers');
  const [code, setCode] = useState<string>(savedCode ?? experiment.program);
  const [speedMs, setSpeedMs] = useState(450);

  // Capture function from 3D canvas for PDF export
  const captureFnRef = useRef<(() => string | null) | undefined>(undefined);

  // 8051 state
  const [state8051, setState8051] = useState<Sim8051State>(() => createInitial8051State(0x55));
  const [prog8051, setProg8051] = useState(() => assemble8051(savedCode ?? experiment.program));

  // 8086 state
  const [state8086, setState8086] = useState<Sim8086State>(() => createInitial8086State());
  const [prog8086, setProg8086] = useState(() => assemble8086(savedCode ?? experiment.program));
  const [runTimer8086, setRunTimer8086] = useState<number | null>(null);

  // Arduino state
  const [ardComponents, setArdComponents] = useState<CircuitComponentDef[]>(
    () => experiment.defaultCircuit?.components ?? []
  );
  const [ardWires, setArdWires] = useState<CircuitWireDef[]>(
    () => experiment.defaultCircuit?.wires ?? []
  );
  const [ardSensors, setArdSensors] = useState<ArduinoSensors>({
    ...DEFAULT_ARDUINO_SENSORS,
    ...(experiment.defaultCircuit?.initialSensors ?? {})
  });
  const [ardState, setArdState] = useState(() => createInitialArduinoState());
  const [ardCompiled, setArdCompiled] = useState(() => compileArduinoSketch(savedCode ?? experiment.program));

  const vivaQuestions = useMemo(() => getVivaQuestionsForExperiment(experiment), [experiment]);
  const assessmentQuestions = useMemo(() => getAssessmentQuestionsForExperiment(experiment), [experiment]);

  // Reset cleanly when switching experiment
  useEffect(() => {
    const startCode = savedCode ?? experiment.program;
    setCode(startCode);
    setTab(initialTab);
    setShowGuide(!coverage.learn);
    setLeftSection('aim');
    if (experiment.moduleId === '8051') {
      const p = assemble8051(startCode);
      setProg8051(p);
      setState8051(createInitial8051State(0x55));
    } else if (experiment.moduleId === '8086') {
      const p = assemble8086(startCode);
      setProg8086(p);
      setState8086(load8086Memory(createInitial8086State(), p));
    } else {
      setArdComponents(experiment.defaultCircuit?.components ?? []);
      setArdWires(experiment.defaultCircuit?.wires ?? []);
      setArdSensors({ ...DEFAULT_ARDUINO_SENSORS, ...(experiment.defaultCircuit?.initialSensors ?? {}) });
      setArdCompiled(compileArduinoSketch(startCode));
      setArdState(createInitialArduinoState());
    }
    return () => {
      if (runTimer8086) window.clearInterval(runTimer8086);
    };
  }, [experiment.id]);

  // Arduino live loop interval when running (re-evaluates immediately when wiring changes)
  useEffect(() => {
    if (experiment.moduleId !== 'arduino' || !ardState.running) return;
    const circuitRef = { components: ardComponents, wires: ardWires };
    const id = window.setInterval(() => {
      setArdState((prev) => stepArduinoLoop(prev, ardCompiled, ardSensors, circuitRef));
    }, 650);
    return () => window.clearInterval(id);
  }, [experiment.moduleId, ardState.running, ardCompiled, ardSensors, ardComponents, ardWires]);

  const handleCodeChange = (next: string) => {
    setCode(next);
    onSaveCode(next);
  };

  // --- Module Action Handlers ---
  const handleAssembleOrVerify = () => {
    if (experiment.moduleId === '8051') {
      const p = assemble8051(code);
      setProg8051(p);
      const fresh = createInitial8051State(state8051.inputSwitches);
      fresh.codeBytes = { ...p.codeBytes };
      fresh.outputSummary = p.errors.length
        ? `Assembly failed with ${p.errors.length} error(s).`
        : `Assembled ${p.instructions.length} instructions (${p.totalBytes} bytes). Ready.`;
      setState8051(fresh);
    } else if (experiment.moduleId === '8086') {
      const p = assemble8086(code);
      setProg8086(p);
      const fresh = load8086Memory(createInitial8086State(), p);
      fresh.outputSummary = p.errors.length
        ? `Assembly failed with ${p.errors.length} error(s).`
        : `Assembled ${p.instructions.length} instructions cleanly.`;
      setState8086(fresh);
    } else {
      const c = compileArduinoSketch(code);
      setArdCompiled(c);
      setArdState((prev) => ({
        ...prev,
        compileErrors: c.errors,
        compiled: c.errors.length === 0,
        serialLines: c.errors.length === 0 ? ['Sketch verified successfully. Ready to upload & run.'] : prev.serialLines
      }));
    }
  };

  const handleRun = () => {
    if (experiment.moduleId === '8051') {
      const p = assemble8051(code);
      setProg8051(p);
      if (p.errors.length) {
        setState8051((prev) => ({ ...prev, outputSummary: `Cannot run: ${p.errors[0].message}` }));
        return;
      }
      const next = run8051Program(p, createInitial8051State(state8051.inputSwitches));
      setState8051(next);
      onExecuted();
    } else if (experiment.moduleId === '8086') {
      const p = assemble8086(code);
      setProg8086(p);
      if (p.errors.length) {
        setState8086((prev) => ({ ...prev, outputSummary: `Cannot run: ${p.errors[0].message}` }));
        return;
      }
      const next = run8086Program(p, createInitial8086State());
      setState8086(next);
      onExecuted();
    } else {
      const c = compileArduinoSketch(code);
      setArdCompiled(c);
      if (c.errors.length > 0) {
        setArdState((prev) => ({ ...prev, compileErrors: c.errors, running: false }));
        return;
      }
      const started = stepArduinoLoop(
        { ...createInitialArduinoState(), compiled: true, running: true },
        c,
        ardSensors,
        { components: ardComponents, wires: ardWires }
      );
      setArdState(started);
      onExecuted();
    }
  };

  const handleStep = () => {
    if (experiment.moduleId === '8051') {
      let p = prog8051;
      if (state8051.stepCount === 0) {
        p = assemble8051(code);
        setProg8051(p);
        if (p.errors.length) return;
      }
      const next = step8051(state8051, p);
      setState8051(next);
      if (next.halted) onExecuted();
    } else if (experiment.moduleId === '8086') {
      let p = prog8086;
      if (state8086.stepCount === 0) {
        p = assemble8086(code);
        setProg8086(p);
        if (p.errors.length) return;
      }
      const next = step8086(state8086, p);
      setState8086(next);
      if (next.halted) onExecuted();
    } else {
      setArdState((prev) =>
        stepArduinoLoop({ ...prev, compiled: true }, ardCompiled, ardSensors, { components: ardComponents, wires: ardWires })
      );
      onExecuted();
    }
  };

  const handleReset = () => {
    if (runTimer8086) {
      window.clearInterval(runTimer8086);
      setRunTimer8086(null);
    }
    if (experiment.moduleId === '8051') {
      setState8051(createInitial8051State(state8051.inputSwitches));
    } else if (experiment.moduleId === '8086') {
      setState8086(load8086Memory(createInitial8086State(), prog8086));
    } else {
      setArdState(createInitialArduinoState());
    }
  };

  const handleLoadDefault = () => {
    setCode(experiment.program);
    onSaveCode(experiment.program);
  };

  const activeLine =
    experiment.moduleId === '8051' ? state8051.activeLine : experiment.moduleId === '8086' ? state8086.activeLine : null;
  const errorLines =
    experiment.moduleId === '8051' ? prog8051.errors : experiment.moduleId === '8086' ? prog8086.errors : ardState.compileErrors;
  const executionOutput =
    experiment.moduleId === '8051'
      ? state8051.outputSummary
      : experiment.moduleId === '8086'
      ? state8086.outputSummary
      : ardState.serialLines.slice(-3).join(' | ') || experiment.expectedSummary;

  const pswFlags = getPSWFlags(state8051.PSW);
  const b86 = get8086ByteRegs(state8086);

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1e2d4a] pb-3.5">
        <div className="space-y-1">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-400 hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to {experiment.moduleId.toUpperCase()} Module
          </button>
          <h2 className="text-xl sm:text-2xl font-bold text-white">
            <span className="font-mono text-sky-400 mr-2">{experiment.code}</span>
            {experiment.title}
          </h2>
        </div>

        {/* Workspace Mode Tabs */}
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#0f172a] border border-[#1e2d4a]">
          {(
            [
              ['simulator', coverage.learn ? 'Trainer Lab' : 'Guide & Trainer', Cpu],
              ['viva', 'Viva (15 Qs)', HelpCircle],
              ['assessment', 'Assessment (10 Qs)', ClipboardCheck],
              ['record', 'Lab Record PDF', FileText]
            ] as [WorkspaceTab, string, React.FC<{ className?: string }>][]
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                tab === key ? 'bg-sky-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* 5-Step Task Coverage Progress Strip */}
      <div className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-white">Task Coverage</span>
            <span className="font-mono font-bold tabular-nums text-sky-300">{coverage.percent}%</span>
            <span className="text-slate-400">({coverage.completedTasks}/5 steps completed)</span>
          </div>
          {tab === 'simulator' && coverage.learn && (
            <button
              onClick={() => setShowGuide((g) => !g)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#1e2d4a] bg-[#0b1220] text-[11px] font-medium text-sky-300 hover:border-sky-400/50 cursor-pointer"
            >
              <BookOpen className="w-3 h-3" />
              {showGuide ? 'Back to Trainer' : 'Review Guide'}
            </button>
          )}
        </div>
        <div className="w-full h-1.5 rounded-full bg-[#1e2d4a] overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-transform duration-300 origin-left"
            style={{ transform: `scaleX(${Math.max(coverage.percent, 0) / 100})` }}
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
          {([
            ['1. Learn Guide', coverage.learn, () => { setTab('simulator'); setShowGuide(true); }],
            ['2. Trainer Lab', coverage.trainer, () => { setTab('simulator'); if (coverage.learn) setShowGuide(false); }],
            ['3. Viva Voce', coverage.viva, () => setTab('viva')],
            ['4. Assessment', coverage.assessment, () => setTab('assessment')],
            ['5. PDF Record', coverage.record, () => setTab('record')]
          ] as [string, boolean, () => void][]).map(([label, done, onClick]) => (
            <button
              key={label}
              onClick={onClick}
              className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg border cursor-pointer transition-colors ${
                done
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-[#1e2d4a] bg-[#0b1220] text-slate-400 hover:text-white'
              }`}
            >
              <span className="truncate font-medium">{label}</span>
              {done ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
              ) : label.startsWith('2.') && !coverage.learn ? (
                <Lock className="w-3 h-3 shrink-0 text-slate-500" />
              ) : (
                <span className="font-mono text-[10px] text-slate-500">20%</span>
              )}
            </button>
          ))}
        </div>

        {/* Contextual Guided Next-Task Prompt */}
        {coverage.learn && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#1e2d4a]/70 text-xs">
            {!coverage.trainer ? (
              <>
                <span className="text-sky-200 inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span><strong>Next task:</strong> Run the program on the {experiment.moduleId.toUpperCase()} Trainer below to reach 40%.</span>
                </span>
                <button
                  onClick={() => { setTab('simulator'); setShowGuide(false); }}
                  className="inline-flex items-center gap-1 text-sky-400 font-semibold hover:underline cursor-pointer"
                >
                  Open Trainer <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </>
            ) : !coverage.viva ? (
              <>
                <span className="text-emerald-200 inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span><strong>Trainer complete! Next task:</strong> Take the 15-question Viva Voce to reach 60%.</span>
                </span>
                <button
                  onClick={() => setTab('viva')}
                  className="inline-flex items-center gap-1 text-emerald-400 font-semibold hover:underline cursor-pointer"
                >
                  Go to Viva <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </>
            ) : !coverage.assessment ? (
              <>
                <span className="text-emerald-200 inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span><strong>Viva complete! Next task:</strong> Complete the 10-question Assessment to reach 80%.</span>
                </span>
                <button
                  onClick={() => setTab('assessment')}
                  className="inline-flex items-center gap-1 text-emerald-400 font-semibold hover:underline cursor-pointer"
                >
                  Take Assessment <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </>
            ) : !coverage.record ? (
              <>
                <span className="text-emerald-200 inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span><strong>Assessment complete! Next task:</strong> Generate your Lab Record PDF to reach 100%.</span>
                </span>
                <button
                  onClick={() => setTab('record')}
                  className="inline-flex items-center gap-1 text-emerald-400 font-semibold hover:underline cursor-pointer"
                >
                  Generate PDF <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (() => {
              const nextExp = getNextExperiment(experiment.id);
              return nextExp && onOpenNextExperiment ? (
                <>
                  <span className="text-emerald-300 inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span><strong>100% Complete!</strong> Ready for your next experiment: {nextExp.code} · {nextExp.title}</span>
                  </span>
                  <button
                    onClick={() => onOpenNextExperiment(nextExp.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500 text-slate-950 font-semibold hover:bg-emerald-400 cursor-pointer"
                  >
                    Next Experiment <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </>
              ) : (
                <span className="text-emerald-300 font-medium">All 5 tasks completed (100%).</span>
              );
            })()}
          </div>
        )}
      </div>

      {/* ===================== LEARN-FIRST GUIDE GATE (Shows before Trainer until completed) ===================== */}
      {tab === 'simulator' && showGuide && (
        <section className="rounded-2xl border border-sky-500/35 bg-[#0f172a] overflow-hidden">
          <div className="px-6 py-5 border-b border-[#1e2d4a] bg-gradient-to-r from-sky-500/15 via-[#0f172a] to-[#0b1220] flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 max-w-2xl">
              <div className="text-[11px] font-mono font-semibold uppercase tracking-wider text-sky-400 inline-flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                Step 1 of 5 · Learning Guide & Concept Explanation
              </div>
              <h3 className="text-xl font-bold text-white">
                Understand Before You Simulate: {experiment.title}
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Read how this experiment works, what it is used for in Mechatronics Engineering (II/IV Sem), and the exact step-by-step logic. Mark the guide complete below to unlock the interactive {experiment.moduleId.toUpperCase()} Trainer (+20% coverage).
              </p>
            </div>
            <button
              onClick={() => {
                onMarkLearned();
                setShowGuide(false);
              }}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 text-slate-950 text-sm font-bold hover:bg-emerald-400 transition-colors cursor-pointer whitespace-nowrap shadow-lg shadow-emerald-500/20"
            >
              <CheckCircle2 className="w-4 h-4" />
              {coverage.learn ? 'Open Trainer Lab' : 'Mark Learning Completed & Open Trainer'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left main explanation */}
            <div className="lg:col-span-7 space-y-5">
              <div className="rounded-xl border border-[#1e2d4a] bg-[#0b1220] p-4 space-y-2">
                <h4 className="text-sm font-bold text-sky-300">What Is This Experiment? (Aim)</h4>
                <p className="text-sm text-slate-200 leading-relaxed">{experiment.aim}</p>
                <div className="pt-2 border-t border-[#1e2d4a]/70 text-xs text-emerald-300 font-mono">
                  Expected Outcome: {experiment.expectedSummary}
                </div>
              </div>

              <div className="space-y-2.5">
                <h4 className="text-sm font-bold text-white">How It Works — Core Theory</h4>
                <div className="space-y-2.5">
                  {experiment.theory.map((para, i) => (
                    <div key={i} className="rounded-xl border border-[#1e2d4a] bg-[#0b1220] p-3.5 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                      <span className="font-mono text-sky-400 font-semibold mr-2">0{i + 1}.</span>
                      {para}
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-[#1e2d4a] bg-[#0b1220] p-4 space-y-2">
                <h4 className="text-sm font-bold text-white">Required Hardware / Tools</h4>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-300">
                  {experiment.requirements.map((req) => (
                    <li key={req} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
                      <span>{req}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Right algorithm & procedure checklist */}
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-xl border border-[#1e2d4a] bg-[#0b1220] p-4 space-y-3">
                <h4 className="text-sm font-bold text-amber-300">Algorithm (Step-by-Step Logic)</h4>
                <ol className="space-y-2 text-xs text-slate-300 leading-relaxed">
                  {experiment.algorithm.map((step, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="rounded-xl border border-[#1e2d4a] bg-[#0b1220] p-4 space-y-3">
                <h4 className="text-sm font-bold text-cyan-300">Trainer Lab Procedure</h4>
                <ol className="space-y-2 text-xs text-slate-300 leading-relaxed list-decimal pl-4">
                  {experiment.procedure.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>

              <button
                onClick={() => {
                  onMarkLearned();
                  setShowGuide(false);
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-emerald-500 text-slate-950 text-sm font-bold hover:bg-emerald-400 transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                {coverage.learn ? 'Return to Trainer Lab' : 'I Understand — Mark Completed & Start Trainer'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* ===================== SIMULATOR TAB (3-Panel + Bottom Dock) ===================== */}
      {tab === 'simulator' && !showGuide && (
        <div className="space-y-4">
          <div
            className={`grid grid-cols-1 gap-3.5 items-stretch ${
              experiment.moduleId === 'arduino'
                ? 'xl:grid-cols-[230px_0.96fr_1.34fr]'
                : 'xl:grid-cols-[248px_1.05fr_1.18fr]'
            }`}
          >
            {/* LEFT PANEL: Experiment Documentation */}
            <aside className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] flex flex-col overflow-hidden min-w-0">
              <div className="grid grid-cols-5 gap-0.5 p-1.5 border-b border-[#1e2d4a] bg-[#0b1220]">
                {([
                  ['aim', 'Aim'],
                  ['theory', 'Theory'],
                  ['algorithm', 'Algo'],
                  ['procedure', 'Steps'],
                  ['code', 'Code']
                ] as [LeftDocSection, string][]).map(([sec, label]) => (
                  <button
                    key={sec}
                    onClick={() => setLeftSection(sec)}
                    className={`px-1 py-1 text-[10.5px] font-medium rounded text-center whitespace-nowrap cursor-pointer ${
                      leftSection === sec ? 'bg-sky-500/20 text-sky-300' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="p-4 text-xs text-slate-300 leading-relaxed space-y-3 overflow-y-auto max-h-[460px]">
                {leftSection === 'aim' && (
                  <>
                    <div>
                      <div className="font-semibold text-white mb-1">Aim</div>
                      <p>{experiment.aim}</p>
                    </div>
                    <div>
                      <div className="font-semibold text-white mb-1">Requirements</div>
                      <ul className="list-disc pl-4 space-y-1">
                        {experiment.requirements.map((r) => <li key={r}>{r}</li>)}
                      </ul>
                    </div>
                    <div className="rounded-lg bg-[#0b1220] border border-[#1e2d4a] p-2.5">
                      <div className="font-semibold text-emerald-300 mb-0.5">Expected Output</div>
                      <div className="font-mono text-[11px]">{experiment.expectedSummary}</div>
                    </div>
                  </>
                )}
                {leftSection === 'theory' && (
                  <div className="space-y-2.5">
                    <div className="font-semibold text-white">Theory</div>
                    {experiment.theory.map((t) => <p key={t}>{t}</p>)}
                  </div>
                )}
                {leftSection === 'algorithm' && (
                  <div className="space-y-2">
                    <div className="font-semibold text-white">Algorithm</div>
                    <ol className="list-decimal pl-4 space-y-1.5">
                      {experiment.algorithm.map((a) => <li key={a}>{a}</li>)}
                    </ol>
                  </div>
                )}
                {leftSection === 'procedure' && (
                  <div className="space-y-2">
                    <div className="font-semibold text-white">Procedure</div>
                    <ol className="list-decimal pl-4 space-y-1.5">
                      {experiment.procedure.map((p) => <li key={p}>{p}</li>)}
                    </ol>
                  </div>
                )}
                {leftSection === 'code' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">Reference Program</span>
                      <button
                        onClick={handleLoadDefault}
                        className="text-[11px] text-sky-400 hover:underline cursor-pointer"
                      >
                        Load into Editor
                      </button>
                    </div>
                    <pre className="p-2.5 rounded bg-[#090e1a] border border-[#1e2d4a] font-mono text-[11px] overflow-x-auto text-slate-200">
                      {experiment.program}
                    </pre>
                  </div>
                )}
              </div>
            </aside>

            {/* CENTER PANEL: Code Editor & Execution Controls */}
            <section className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] p-3.5 flex flex-col gap-3 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                  <Code2 className="w-4 h-4 text-sky-400" />
                  {experiment.moduleId === 'arduino' ? 'Arduino IDE Editor' : `${experiment.moduleId} Assembly Editor`}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={handleLoadDefault}
                    className="px-2 py-1 text-[11px] rounded border border-[#1e2d4a] text-slate-300 hover:bg-[#131d33] cursor-pointer"
                  >
                    Load Program
                  </button>
                  <button
                    onClick={() => handleCodeChange('')}
                    className="p-1 rounded border border-[#1e2d4a] text-slate-400 hover:text-red-400 cursor-pointer"
                    title="Clear Code"
                    aria-label="Clear Code"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <CodeEditor
                value={code}
                onChange={handleCodeChange}
                language={experiment.moduleId}
                activeLine={activeLine}
                errorLines={errorLines}
                heightClass="h-[340px]"
              />

              {/* Error Bar */}
              {errorLines.length > 0 && (
                <div className="rounded-lg bg-red-500/10 border border-red-500/40 px-3 py-2 text-xs text-red-300 font-mono">
                  Line {errorLines[0].line}: {errorLines[0].message}
                </div>
              )}

              {/* Execution Toolbar */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={handleAssembleOrVerify}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 text-sky-200 text-xs font-semibold hover:bg-sky-500/25 cursor-pointer whitespace-nowrap"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {experiment.moduleId === 'arduino' ? 'Verify' : 'Assemble'}
                </button>
                <button
                  onClick={handleRun}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5" />
                  {experiment.moduleId === 'arduino' ? 'Run Sim' : 'Execute'}
                </button>
                {experiment.moduleId === 'arduino' && ardState.running && (
                  <button
                    onClick={() => setArdState((p) => ({ ...p, running: false }))}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-500/20 border border-red-400/50 text-red-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <Square className="w-3 h-3" /> Stop
                  </button>
                )}
                <button
                  onClick={handleStep}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#1e2d4a] bg-[#131d33] text-slate-200 text-xs font-medium hover:bg-[#182540] cursor-pointer whitespace-nowrap"
                >
                  <StepForward className="w-3.5 h-3.5" /> Step
                </button>
                <button
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#1e2d4a] text-slate-300 text-xs font-medium hover:bg-[#131d33] cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset
                </button>
              </div>

              {experiment.moduleId === '8086' && (
                <label className="flex items-center gap-3 text-[11px] text-slate-400">
                  <span>Exec Speed: {speedMs}ms</span>
                  <input
                    type="range"
                    min={100}
                    max={1000}
                    step={50}
                    value={speedMs}
                    onChange={(e) => setSpeedMs(Number(e.target.value))}
                    className="flex-1 lab-slider"
                  />
                </label>
              )}

              <div className="text-[11px] font-mono text-emerald-300 bg-[#0b1220] border border-[#1e2d4a] rounded-lg px-3 py-2">
                {executionOutput}
              </div>
            </section>

            {/* RIGHT PANEL: Virtual Hardware / 3D Trainer Kit / Arduino Workbench */}
            <section className="flex flex-col min-w-0">
              {experiment.moduleId === '8051' && (
                <Trainer80513D
                  simState={state8051}
                  highlightedIds={experiment.hardwareFocus}
                  onToggleSwitch={(bit) =>
                    setState8051((prev) => ({
                      ...prev,
                      inputSwitches: prev.inputSwitches ^ (1 << bit),
                      P3: prev.inputSwitches ^ (1 << bit)
                    }))
                  }
                  onCaptureReady={(fn) => { captureFnRef.current = fn; }}
                />
              )}
              {experiment.moduleId === '8086' && (
                <Trainer80863D
                  simState={state8086}
                  onCaptureReady={(fn) => { captureFnRef.current = fn; }}
                />
              )}
              {experiment.moduleId === 'arduino' && (
                <ArduinoWorkspace
                  components={ardComponents}
                  wires={ardWires}
                  sensors={ardSensors}
                  simState={ardState}
                  onChangeComponents={setArdComponents}
                  onChangeWires={setArdWires}
                  onChangeSensors={setArdSensors}
                  onResetCircuit={() => {
                    setArdComponents(experiment.defaultCircuit?.components ?? []);
                    setArdWires(experiment.defaultCircuit?.wires ?? []);
                    setArdSensors({
                      ...DEFAULT_ARDUINO_SENSORS,
                      ...(experiment.defaultCircuit?.initialSensors ?? {})
                    });
                  }}
                />
              )}
            </section>
          </div>

          {/* BOTTOM PANEL: Registers, Memory/RAM, Execution Log / Serial Monitor, Observations */}
          <section className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] overflow-hidden">
            <div className="flex flex-wrap items-center gap-1 px-3 py-2 border-b border-[#1e2d4a] bg-[#0b1220]">
              {(
                [
                  ['registers', experiment.moduleId === 'arduino' ? 'Pin States & Outputs' : 'Registers & Flags'],
                  ['memory', experiment.moduleId === '8051' ? 'Internal RAM' : experiment.moduleId === '8086' ? 'Memory & Stack' : 'Serial Monitor'],
                  ['log', experiment.moduleId === 'arduino' ? 'Output Console' : 'Execution Log'],
                  ['observations', 'Observations & Result']
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  onClick={() => setBottomTab(k)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    bottomTab === k ? 'bg-sky-500/20 text-sky-300' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="p-4">
              {/* 8051 Bottom Content */}
              {experiment.moduleId === '8051' && bottomTab === 'registers' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-9 gap-2 font-mono text-xs tabular-nums">
                    {[
                      ['A', hex8051(state8051.A)],
                      ['B', hex8051(state8051.B)],
                      ['PC', hex8051(state8051.PC, 4)],
                      ['DPTR', hex8051(state8051.DPTR, 4)],
                      ['SP', hex8051(state8051.SP)],
                      ['PSW', hex8051(state8051.PSW)],
                      ['P0', hex8051(state8051.P0)],
                      ['P1', hex8051(state8051.P1)],
                      ['P2', hex8051(state8051.P2)]
                    ].map(([k, v]) => (
                      <div key={k} className="rounded-lg bg-[#0b1220] border border-[#1e2d4a] p-2">
                        <div className="text-[10px] text-slate-400">{k}</div>
                        <div className="text-sm font-bold text-emerald-300">{v}</div>
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 font-mono text-xs tabular-nums">
                    {state8051.R.map((rv, i) => (
                      <div key={i} className="rounded bg-[#0b1220] border border-[#1e2d4a] px-2.5 py-1.5 flex justify-between">
                        <span className="text-slate-400">R{i}</span>
                        <span className="text-white font-semibold">{hex8051(rv)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono text-slate-300">
                    <span>CY={pswFlags.CY ? 1 : 0}</span>
                    <span>AC={pswFlags.AC ? 1 : 0}</span>
                    <span>OV={pswFlags.OV ? 1 : 0}</span>
                    <span>P={pswFlags.P ? 1 : 0}</span>
                    <span className="text-sky-300">TMOD={hex8051(state8051.TMOD)} TH0={hex8051(state8051.TH0)} TL0={hex8051(state8051.TL0)}</span>
                    <span className="text-amber-300">UART TX: {state8051.uartTx.join('') || '—'}</span>
                  </div>
                </div>
              )}

              {experiment.moduleId === '8051' && bottomTab === 'memory' && (
                <div className="grid grid-cols-4 sm:grid-cols-8 lg:grid-cols-16 gap-1.5 font-mono text-[11px] tabular-nums">
                  {state8051.ram.slice(0x28, 0x58).map((byte, idx) => {
                    const addr = 0x28 + idx;
                    return (
                      <div
                        key={addr}
                        className={`rounded border px-1.5 py-1 text-center ${
                          byte !== 0 ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200' : 'bg-[#0b1220] border-[#1e2d4a] text-slate-500'
                        }`}
                      >
                        <div className="text-[9px] opacity-70">{addr.toString(16).toUpperCase()}H</div>
                        <div>{byte.toString(16).toUpperCase().padStart(2, '0')}</div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 8086 Bottom Content */}
              {experiment.moduleId === '8086' && bottomTab === 'registers' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 font-mono text-xs tabular-nums">
                    {[
                      ['AX', hex8086(state8086.AX), `AH:${b86.AH.toString(16).toUpperCase().padStart(2,'0')} AL:${b86.AL.toString(16).toUpperCase().padStart(2,'0')}`],
                      ['BX', hex8086(state8086.BX), `BH:${b86.BH.toString(16).toUpperCase().padStart(2,'0')} BL:${b86.BL.toString(16).toUpperCase().padStart(2,'0')}`],
                      ['CX', hex8086(state8086.CX), `CH:${b86.CH.toString(16).toUpperCase().padStart(2,'0')} CL:${b86.CL.toString(16).toUpperCase().padStart(2,'0')}`],
                      ['DX', hex8086(state8086.DX), `DH:${b86.DH.toString(16).toUpperCase().padStart(2,'0')} DL:${b86.DL.toString(16).toUpperCase().padStart(2,'0')}`],
                      ['SI', hex8086(state8086.SI), 'Source'],
                      ['DI', hex8086(state8086.DI), 'Dest'],
                      ['SP', hex8086(state8086.SP), 'Stack'],
                      ['BP', hex8086(state8086.BP), 'Base']
                    ].map(([k, v, sub]) => (
                      <div key={k} className="rounded-lg bg-[#0b1220] border border-[#1e2d4a] p-2">
                        <div className="text-[10px] text-slate-400">{k}</div>
                        <div className="text-sm font-bold text-amber-300">{v}</div>
                        <div className="text-[9px] text-slate-500">{sub}</div>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono">
                    <span className="text-sky-300">CS:{hex8086(state8086.CS)} DS:{hex8086(state8086.DS)} SS:{hex8086(state8086.SS)} ES:{hex8086(state8086.ES)} IP:{hex8086(state8086.IP)}</span>
                    <span className="text-slate-300">
                      FLAGS: OF={state8086.flags.OF?1:0} DF={state8086.flags.DF?1:0} SF={state8086.flags.SF?1:0} ZF={state8086.flags.ZF?1:0} AF={state8086.flags.AF?1:0} PF={state8086.flags.PF?1:0} CF={state8086.flags.CF?1:0}
                    </span>
                  </div>
                </div>
              )}

              {experiment.moduleId === '8086' && bottomTab === 'memory' && (
                <div className="space-y-3">
                  <div>
                    <div className="text-[11px] font-semibold text-amber-300 mb-1.5">Data Segment Memory (0100H–011FH & 0200H–020FH)</div>
                    <div className="grid grid-cols-4 sm:grid-cols-8 lg:grid-cols-16 gap-1.5 font-mono text-[10px]">
                      {[...Array(16).keys()].map((i) => 0x0100 + i).concat([...Array(16).keys()].map((i) => 0x0200 + i)).map((addr) => {
                        const byte = state8086.memory[addr] ?? 0;
                        return (
                          <div
                            key={addr}
                            className={`rounded border px-1.5 py-1 text-center ${
                              byte !== 0 ? 'bg-amber-500/15 border-amber-500/40 text-amber-200' : 'bg-[#0b1220] border-[#1e2d4a] text-slate-500'
                            }`}
                          >
                            <div className="text-[8px] opacity-70">{addr.toString(16).toUpperCase()}</div>
                            <div>{byte.toString(16).toUpperCase().padStart(2, '0')}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div className="text-[11px] font-mono text-slate-300">
                    Stack Top (SS:SP={hex8086(state8086.SP)}):{' '}
                    {[0, 1, 2, 3].map((i) => (state8086.memory[(state8086.SP + i) & 0xfff] ?? 0).toString(16).toUpperCase().padStart(2, '0')).join(' ')}
                  </div>
                </div>
              )}

              {/* Arduino Bottom Content */}
              {experiment.moduleId === 'arduino' && bottomTab === 'registers' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 text-xs font-mono">
                  <div className="rounded bg-[#0b1220] border border-[#1e2d4a] p-2">
                    <div className="text-[10px] text-slate-400">Servo Angle</div>
                    <div className="text-cyan-300 font-bold">{ardState.servoAngle}°</div>
                  </div>
                  <div className="rounded bg-[#0b1220] border border-[#1e2d4a] p-2">
                    <div className="text-[10px] text-slate-400">DC Motor PWM</div>
                    <div className="text-amber-300 font-bold">{ardState.dcMotorSpeed} / 255</div>
                  </div>
                  <div className="rounded bg-[#0b1220] border border-[#1e2d4a] p-2">
                    <div className="text-[10px] text-slate-400">Buzzer</div>
                    <div className="text-white font-bold">{ardState.buzzerActive ? `${ardState.buzzerFreq} Hz` : 'OFF'}</div>
                  </div>
                  <div className="rounded bg-[#0b1220] border border-[#1e2d4a] p-2">
                    <div className="text-[10px] text-slate-400">7-Seg Digit</div>
                    <div className="text-red-300 font-bold">{ardState.sevenSegDigit >= 0 ? ardState.sevenSegDigit : '—'}</div>
                  </div>
                  <div className="rounded bg-[#0b1220] border border-[#1e2d4a] p-2">
                    <div className="text-[10px] text-slate-400">Pin D13</div>
                    <div className="text-emerald-300 font-bold">{ardState.pins.D13?.digital ? 'HIGH (5V)' : 'LOW (0V)'}</div>
                  </div>
                  <div className="rounded bg-[#0b1220] border border-[#1e2d4a] p-2">
                    <div className="text-[10px] text-slate-400">Loop Ticks</div>
                    <div className="text-white font-bold">{ardState.loopTick}</div>
                  </div>
                </div>
              )}

              {experiment.moduleId === 'arduino' && (bottomTab === 'memory' || bottomTab === 'log') && (
                <div className="rounded-lg bg-[#090e1a] border border-[#1e2d4a] p-3 font-mono text-xs text-cyan-200 max-h-40 overflow-y-auto space-y-0.5">
                  <div className="text-slate-500 inline-flex items-center gap-1.5 mb-1"><Terminal className="w-3.5 h-3.5" /> Serial Monitor @ 9600 baud</div>
                  {ardState.serialLines.length === 0 ? (
                    <div className="text-slate-500">Click Verify then Run Sim to view Serial output.</div>
                  ) : (
                    ardState.serialLines.map((ln, idx) => <div key={idx}>{ln}</div>)
                  )}
                </div>
              )}

              {/* Execution Log for 8051 / 8086 */}
              {(experiment.moduleId === '8051' || experiment.moduleId === '8086') && bottomTab === 'log' && (
                <div className="rounded-lg bg-[#090e1a] border border-[#1e2d4a] p-3 font-mono text-xs max-h-40 overflow-y-auto space-y-1">
                  {(experiment.moduleId === '8051' ? state8051.logs : state8086.logs).length === 0 ? (
                    <div className="text-slate-500">No instructions executed yet. Click Step or Execute.</div>
                  ) : (
                    (experiment.moduleId === '8051' ? state8051.logs : state8086.logs).map((log) => (
                      <div key={log.step} className="flex flex-wrap gap-3 text-slate-300">
                        <span className="text-slate-500">#{log.step}</span>
                        <span className="text-sky-400">{'pc' in log ? hex8051(log.pc, 4) : hex8086(log.ip, 4)}</span>
                        <span className="text-white font-semibold">{log.instruction}</span>
                        <span className="text-emerald-300">{log.detail}</span>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Observations & Result */}
              {bottomTab === 'observations' && (
                <div className="space-y-3">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse border border-[#1e2d4a]">
                      <thead>
                        <tr className="bg-[#0b1220] text-left text-slate-300">
                          <th className="border border-[#1e2d4a] px-3 py-2">Parameter</th>
                          <th className="border border-[#1e2d4a] px-3 py-2">Expected</th>
                          <th className="border border-[#1e2d4a] px-3 py-2">Observed</th>
                          <th className="border border-[#1e2d4a] px-3 py-2">Remark</th>
                        </tr>
                      </thead>
                      <tbody>
                        {experiment.observations.map((row) => (
                          <tr key={row.parameter} className="text-slate-200">
                            <td className="border border-[#1e2d4a] px-3 py-2">{row.parameter}</td>
                            <td className="border border-[#1e2d4a] px-3 py-2 font-mono">{row.expected}</td>
                            <td className="border border-[#1e2d4a] px-3 py-2 font-mono text-emerald-300">{row.observed}</td>
                            <td className="border border-[#1e2d4a] px-3 py-2 text-slate-400">{row.remark}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2.5 text-xs text-emerald-200">
                    <span className="font-semibold">Result: </span>{experiment.result}
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* ===================== VIVA TAB (15 Qs, 1 at a time) ===================== */}
      {tab === 'viva' && (
        <VivaModule
          title={`Viva Voce — ${experiment.title}`}
          subtitle="15 multiple-choice questions. Submit each answer to view immediate feedback and explanation."
          questions={vivaQuestions}
          bestScore={vivaBest}
          onFinish={onVivaFinish}
        />
      )}

      {/* ===================== ASSESSMENT TAB (10 Qs) ===================== */}
      {tab === 'assessment' && (
        <AssessmentModule
          title={`Online Assessment — ${experiment.title}`}
          questions={assessmentQuestions}
          bestScore={assessmentBest}
          onFinish={onAssessmentFinish}
        />
      )}

      {/* ===================== PDF RECORD TAB ===================== */}
      {tab === 'record' && (
        <ExperimentRecordPanel
          experiment={experiment}
          student={student}
          meta={recordMeta}
          code={code}
          executionOutput={executionOutput}
          vivaScore={vivaBest}
          assessmentScore={assessmentBest}
          captureSnapshot={() => captureFnRef.current?.() ?? null}
          onUpdateStudent={onUpdateStudent}
          onUpdateMeta={onUpdateMeta}
          onDownloaded={onPdfDownloaded}
        />
      )}
    </div>
  );
};
