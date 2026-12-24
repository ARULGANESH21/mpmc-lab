import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Download,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Square,
  StepForward,
  Terminal,
  Trash2,
  Upload,
  Check,
  X,
  Cpu,
  Microchip,
  Wrench,
  Cable
} from 'lucide-react';
import {
  CircuitComponentDef,
  CircuitWireDef,
  CommandLogEntry,
  CustomProject,
  McuComponentDef,
  ModuleId
} from '../types/lab';
import { useCustomProjects, STARTER_CUSTOM_PROJECTS } from '../hooks/useCustomProjects';
import { CodeEditor } from './CodeEditor';
import { ArduinoWorkspace } from './sims/ArduinoWorkspace';
import { McuCircuitDesigner } from './sims/McuCircuitDesigner';
import {
  ArduinoSensors,
  ArduinoSimState,
  compileArduinoSketch,
  createInitialArduinoState,
  DEFAULT_ARDUINO_SENSORS,
  stepArduinoLoop
} from '../engines/simArduino';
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
  run8086Program,
  Sim8086State,
  step8086
} from '../engines/sim8086';
import {
  getQuickCommandsForPlatform,
  run8051Command,
  run8086Command,
  runArduinoCommand
} from '../engines/customCommand';

const PLATFORM_LABELS: Record<ModuleId, { name: string; chip: string; color: string; bg: string; border: string }> = {
  arduino: {
    name: 'Arduino',
    chip: 'Uno R3',
    color: 'text-cyan-300',
    bg: 'bg-cyan-500/10',
    border: 'border-cyan-500/30'
  },
  '8051': {
    name: '8051',
    chip: 'AT89C51',
    color: 'text-emerald-300',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/30'
  },
  '8086': {
    name: '8086',
    chip: 'Intel 8086',
    color: 'text-amber-300',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/30'
  }
};

export const OwnProjectsStudio: React.FC = () => {
  const store = useCustomProjects();
  const [filterPlatform, setFilterPlatform] = useState<'all' | ModuleId>('all');
  const [activeId, setActiveId] = useState<string>(() => store.projects[0]?.id ?? STARTER_CUSTOM_PROJECTS[0].id);

  // Create modal state
  const [showNewModal, setShowNewModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPlatform, setNewPlatform] = useState<ModuleId>('arduino');
  const [newUseTemplate, setNewUseTemplate] = useState(true);

  // Rename inline state
  const [renaming, setRenaming] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');

  // Import file ref
  const fileInputRef = useRef<HTMLInputElement>(null);

  const visibleProjects = useMemo(
    () => (filterPlatform === 'all' ? store.projects : store.projects.filter((p) => p.platform === filterPlatform)),
    [store.projects, filterPlatform]
  );

  const activeProject: CustomProject = useMemo(
    () => store.projects.find((p) => p.id === activeId) ?? store.projects[0] ?? STARTER_CUSTOM_PROJECTS[0],
    [store.projects, activeId]
  );

  // Live simulation states per active project
  const [ardState, setArdState] = useState<ArduinoSimState>(createInitialArduinoState);
  const [ardSensors, setArdSensors] = useState<ArduinoSensors>(DEFAULT_ARDUINO_SENSORS);
  const [sim8051, setSim8051] = useState<Sim8051State>(createInitial8051State);
  const [sim8086, setSim8086] = useState<Sim8086State>(createInitial8086State);
  const [running, setRunning] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string>('Ready — edit code, wire parts, or type a command below.');
  const [inspectorTab, setInspectorTab] = useState<'regs' | 'io' | 'netlist'>('regs');

  // Command console state
  const [cmdInput, setCmdInput] = useState('');
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [cmdLog, setCmdLog] = useState<CommandLogEntry[]>([]);
  const logEndRef = useRef<HTMLDivElement>(null);

  const appendLog = (command: string, output: string, ok: boolean) => {
    const entry: CommandLogEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      command,
      output,
      ok
    };
    setCmdLog((prev) => [...prev.slice(-60), entry]);
  };

  // Reset sim state when switching active project
  useEffect(() => {
    setRunning(false);
    setArdState(createInitialArduinoState());
    setArdSensors({ ...DEFAULT_ARDUINO_SENSORS, ...(activeProject.initialSensors ?? {}) });
    setSim8051(createInitial8051State());
    setSim8086(createInitial8086State());
    setCmdLog([
      {
        id: 'welcome',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        command: 'init',
        output: `Loaded "${activeProject.name}" (${activeProject.platform.toUpperCase()}). Type "help" for available commands.`,
        ok: true
      }
    ]);
    setStatusMsg('Ready — edit code, wire parts, or type a live command.');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProject.id]);

  // Auto-scroll console log
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [cmdLog]);

  // Continuous loop tick for Arduino when Running (re-evaluates immediately when wiring changes)
  useEffect(() => {
    if (!running || activeProject.platform !== 'arduino') return;
    const sketch = compileArduinoSketch(activeProject.code);
    if (sketch.errors.length > 0) {
      setRunning(false);
      setStatusMsg(sketch.errors[0].message);
      return;
    }
    const circuitRef = {
      components: activeProject.components as CircuitComponentDef[],
      wires: activeProject.wires
    };
    const timer = window.setInterval(() => {
      setArdState((prev) => stepArduinoLoop(prev, sketch, ardSensors, circuitRef));
    }, 650);
    return () => window.clearInterval(timer);
  }, [running, activeProject.platform, activeProject.code, activeProject.components, activeProject.wires, ardSensors]);

  const activeErrors = useMemo(() => {
    if (activeProject.platform === 'arduino') return compileArduinoSketch(activeProject.code).errors;
    if (activeProject.platform === '8051') return assemble8051(activeProject.code).errors;
    return assemble8086(activeProject.code).errors;
  }, [activeProject.platform, activeProject.code]);

  const handleAssembleOrVerify = () => {
    if (activeProject.platform === 'arduino') {
      const sk = compileArduinoSketch(activeProject.code);
      if (sk.errors.length > 0) {
        setStatusMsg(`Compile error: ${sk.errors[0].message}`);
        appendLog('verify', sk.errors[0].message, false);
      } else {
        setArdState((s) => ({ ...s, compiled: true, compileErrors: [] }));
        setStatusMsg('Arduino sketch verified successfully.');
        appendLog('verify', `OK · ${sk.setupStatements.length} setup + ${sk.loopStatements.length} loop statements`, true);
      }
      return;
    }
    if (activeProject.platform === '8051') {
      const prog = assemble8051(activeProject.code);
      if (prog.errors.length > 0) {
        setStatusMsg(`Assemble error: ${prog.errors[0].message}`);
        appendLog('assemble', prog.errors[0].message, false);
      } else {
        setStatusMsg(`8051 assembled: ${prog.instructions.length} instructions (${prog.totalBytes} bytes).`);
        appendLog('assemble', `OK · ${prog.instructions.length} instructions (${prog.totalBytes} B)`, true);
      }
      return;
    }
    const prog = assemble8086(activeProject.code);
    if (prog.errors.length > 0) {
      setStatusMsg(`Assemble error: ${prog.errors[0].message}`);
      appendLog('assemble', prog.errors[0].message, false);
    } else {
      setStatusMsg(`8086 assembled: ${prog.instructions.length} instructions.`);
      appendLog('assemble', `OK · ${prog.instructions.length} instructions`, true);
    }
  };

  const handleRun = () => {
    if (activeProject.platform === 'arduino') {
      const sk = compileArduinoSketch(activeProject.code);
      if (sk.errors.length > 0) {
        setStatusMsg(sk.errors[0].message);
        appendLog('run', sk.errors[0].message, false);
        return;
      }
      setArdState((prev) =>
        stepArduinoLoop(
          { ...prev, compiled: true, running: true },
          sk,
          ardSensors,
          { components: activeProject.components as CircuitComponentDef[], wires: activeProject.wires }
        )
      );
      setRunning(true);
      setStatusMsg('Arduino sketch running live.');
      appendLog('run', 'Arduino loop started', true);
      return;
    }
    if (activeProject.platform === '8051') {
      const prog = assemble8051(activeProject.code);
      if (prog.errors.length > 0) {
        setStatusMsg(prog.errors[0].message);
        appendLog('run', prog.errors[0].message, false);
        return;
      }
      const res = run8051Program(prog, createInitial8051State());
      setSim8051(res);
      setStatusMsg(res.outputSummary);
      appendLog('run', res.outputSummary, true);
      return;
    }
    const prog = assemble8086(activeProject.code);
    if (prog.errors.length > 0) {
      setStatusMsg(prog.errors[0].message);
      appendLog('run', prog.errors[0].message, false);
      return;
    }
    const res = run8086Program(prog, createInitial8086State());
    setSim8086(res);
    setStatusMsg(res.outputSummary);
    appendLog('run', res.outputSummary, true);
  };

  const handleStep = () => {
    if (activeProject.platform === 'arduino') {
      const sk = compileArduinoSketch(activeProject.code);
      if (sk.errors.length > 0) {
        setStatusMsg(sk.errors[0].message);
        return;
      }
      const next = stepArduinoLoop(ardState, sk, ardSensors, {
        components: activeProject.components as CircuitComponentDef[],
        wires: activeProject.wires
      });
      setArdState(next);
      setStatusMsg(`Arduino loop tick #${next.loopTick} executed.`);
      appendLog('step', `Tick #${next.loopTick} · Motor=${next.dcMotorSpeed} · Servo=${next.servoAngle}°`, true);
      return;
    }
    if (activeProject.platform === '8051') {
      const prog = assemble8051(activeProject.code);
      if (prog.errors.length > 0) {
        setStatusMsg(prog.errors[0].message);
        return;
      }
      const next = step8051(sim8051, prog);
      setSim8051(next);
      setStatusMsg(next.outputSummary);
      appendLog('step', next.logs[next.logs.length - 1]?.detail || next.outputSummary, true);
      return;
    }
    const prog = assemble8086(activeProject.code);
    if (prog.errors.length > 0) {
      setStatusMsg(prog.errors[0].message);
      return;
    }
    const next = step8086(sim8086, prog);
    setSim8086(next);
    setStatusMsg(next.outputSummary);
    appendLog('step', next.logs[next.logs.length - 1]?.detail || next.outputSummary, true);
  };

  const handleStop = () => {
    setRunning(false);
    setStatusMsg('Simulation stopped.');
    appendLog('stop', 'Simulation paused', true);
  };

  const handleReset = () => {
    setRunning(false);
    setArdState(createInitialArduinoState());
    setSim8051(createInitial8051State());
    setSim8086(createInitial8086State());
    setStatusMsg('Simulation state reset to initial values.');
    appendLog('reset', 'Registers, ports, and pin states reset', true);
  };

  const executeLiveCommand = (raw: string) => {
    const command = raw.trim();
    if (!command) return;
    setCmdHistory((prev) => [command, ...prev.slice(0, 39)]);
    setHistoryIdx(-1);

    if (activeProject.platform === 'arduino') {
      const sketch = compileArduinoSketch(activeProject.code);
      const res = runArduinoCommand(command, ardState, ardSensors, sketch.pinAliases);
      if (res.metaAction === 'clear') {
        setCmdLog([]);
        setCmdInput('');
        return;
      }
      if (res.metaAction === 'reset') { handleReset(); setCmdInput(''); return; }
      if (res.metaAction === 'run') { handleRun(); setCmdInput(''); return; }
      if (res.metaAction === 'step') { handleStep(); setCmdInput(''); return; }
      if (res.metaAction === 'stop') { handleStop(); setCmdInput(''); return; }
      setArdState(res.nextState);
      appendLog(command, res.output, res.ok);
      setStatusMsg(res.output);
    } else if (activeProject.platform === '8051') {
      const res = run8051Command(command, sim8051);
      if (res.metaAction === 'clear') {
        setCmdLog([]);
        setCmdInput('');
        return;
      }
      if (res.metaAction === 'reset') { handleReset(); setCmdInput(''); return; }
      if (res.metaAction === 'run') { handleRun(); setCmdInput(''); return; }
      if (res.metaAction === 'step') { handleStep(); setCmdInput(''); return; }
      if (res.metaAction === 'stop') { handleStop(); setCmdInput(''); return; }
      setSim8051(res.nextState);
      appendLog(command, res.output, res.ok);
      setStatusMsg(res.output);
    } else {
      const res = run8086Command(command, sim8086);
      if (res.metaAction === 'clear') {
        setCmdLog([]);
        setCmdInput('');
        return;
      }
      if (res.metaAction === 'reset') { handleReset(); setCmdInput(''); return; }
      if (res.metaAction === 'run') { handleRun(); setCmdInput(''); return; }
      if (res.metaAction === 'step') { handleStep(); setCmdInput(''); return; }
      if (res.metaAction === 'stop') { handleStop(); setCmdInput(''); return; }
      setSim8086(res.nextState);
      appendLog(command, res.output, res.ok);
      setStatusMsg(res.output);
    }
    setCmdInput('');
  };

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    const created = store.createProject(
      newName.trim() || `My ${newPlatform.toUpperCase()} Design`,
      newPlatform,
      newUseTemplate
    );
    setActiveId(created.id);
    setFilterPlatform('all');
    setNewName('');
    setShowNewModal(false);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(activeProject, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.name.replace(/[^a-z0-9-_]+/gi, '_').toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    appendLog('export', `Exported ${activeProject.name}.json`, true);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = store.importProjectJson(String(reader.result || ''));
      if (res.project) {
        setActiveId(res.project.id);
        setFilterPlatform('all');
        setStatusMsg(`Imported "${res.project.name}".`);
      } else {
        setStatusMsg(res.error || 'Import failed.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDeleteCurrent = () => {
    if (store.projects.length <= 1) {
      setStatusMsg('At least one project must remain in the workspace.');
      return;
    }
    const next = store.projects.find((p) => p.id !== activeProject.id);
    store.deleteProject(activeProject.id);
    if (next) setActiveId(next.id);
  };

  const quickCommands = useMemo(
    () => getQuickCommandsForPlatform(activeProject.platform),
    [activeProject.platform]
  );

  const pMeta = PLATFORM_LABELS[activeProject.platform];

  const resetStarterCircuit = () => {
    const template = STARTER_CUSTOM_PROJECTS.find((p) => p.platform === activeProject.platform);
    if (template) {
      store.updateProject(activeProject.id, {
        components: template.components.map((c) => ({ ...c })),
        wires: template.wires.map((w) => ({ ...w }))
      });
      setStatusMsg(`Restored starter ${activeProject.platform.toUpperCase()} circuit layout.`);
    }
  };

  const flags8051 = getPSWFlags(sim8051.PSW);
  const bytes8086 = get8086ByteRegs(sim8086);

  return (
    <div className="space-y-4">
      {/* Studio Header & Project Switcher Bar */}
      <div className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-white tracking-tight">Own Circuit Projects Studio</h2>
              <span className={`px-2 py-0.5 rounded text-[11px] font-mono font-semibold border whitespace-nowrap shrink-0 ${pMeta.bg} ${pMeta.color} ${pMeta.border}`}>
                {pMeta.name} · {pMeta.chip}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Design custom Arduino, 8051, or 8086 circuits and drive every pin, LED, motor, LCD, and register with your own code or live typed commands.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowNewModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500 text-slate-950 text-xs font-semibold hover:bg-sky-400 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" /> New Project
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#1e2d4a] bg-[#0b1220] text-xs text-slate-200 hover:border-sky-500/40 cursor-pointer whitespace-nowrap"
              title="Import project JSON"
            >
              <Upload className="w-3.5 h-3.5" /> Import
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#1e2d4a] bg-[#0b1220] text-xs text-slate-200 hover:border-sky-500/40 cursor-pointer whitespace-nowrap"
              title="Export project JSON"
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
          </div>
        </div>

        {/* Platform Filter + Saved Project Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1e2d4a]">
          <div className="inline-flex rounded-lg border border-[#1e2d4a] bg-[#0b1220] p-0.5 text-[11px]">
            {(['all', 'arduino', '8051', '8086'] as const).map((p) => (
              <button
                key={p}
                onClick={() => setFilterPlatform(p)}
                className={`px-2.5 py-1 rounded-md font-medium cursor-pointer whitespace-nowrap ${
                  filterPlatform === p ? 'bg-sky-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-white'
                }`}
              >
                {p === 'all' ? `All (${store.projects.length})` : p.toUpperCase()}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 w-full lg:w-auto lg:flex-1 min-w-0">
            {visibleProjects.map((proj) => {
              const isAct = proj.id === activeProject.id;
              const pm = PLATFORM_LABELS[proj.platform];
              return (
                <button
                  key={proj.id}
                  onClick={() => setActiveId(proj.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs cursor-pointer transition-colors max-w-full sm:max-w-[220px] min-w-0 ${
                    isAct
                      ? 'border-sky-400/60 bg-sky-500/15 text-white font-medium'
                      : 'border-[#1e2d4a] bg-[#0b1220] text-slate-300 hover:text-white'
                  }`}
                >
                  <span className={`text-[10px] font-mono uppercase shrink-0 ${pm.color}`}>{proj.platform}</span>
                  <span className="truncate">{proj.name}</span>
                </button>
              );
            })}
          </div>

          {/* Active project actions */}
          <div className="flex items-center gap-1">
            {renaming ? (
              <div className="flex items-center gap-1">
                <input
                  value={renameDraft}
                  onChange={(e) => setRenameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && renameDraft.trim()) {
                      store.updateProject(activeProject.id, { name: renameDraft.trim() });
                      setRenaming(false);
                    }
                    if (e.key === 'Escape') setRenaming(false);
                  }}
                  className="px-2 py-1 text-xs rounded border border-sky-400 bg-[#0b1220] text-white w-36 focus:outline-none"
                  autoFocus
                />
                <button
                  onClick={() => {
                    if (renameDraft.trim()) store.updateProject(activeProject.id, { name: renameDraft.trim() });
                    setRenaming(false);
                  }}
                  className="p-1 text-emerald-400 hover:text-emerald-300 cursor-pointer"
                  aria-label="Save name"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setRenaming(false)}
                  className="p-1 text-slate-400 hover:text-white cursor-pointer"
                  aria-label="Cancel rename"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <>
                <button
                  onClick={() => {
                    setRenameDraft(activeProject.name);
                    setRenaming(true);
                  }}
                  title="Rename project"
                  className="p-1.5 rounded border border-[#1e2d4a] bg-[#0b1220] text-slate-300 hover:text-white cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => {
                    const dup = store.duplicateProject(activeProject.id);
                    if (dup) setActiveId(dup.id);
                  }}
                  title="Duplicate project"
                  className="p-1.5 rounded border border-[#1e2d4a] bg-[#0b1220] text-slate-300 hover:text-white cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={handleDeleteCurrent}
                  title="Delete project"
                  className="p-1.5 rounded border border-[#1e2d4a] bg-[#0b1220] text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main Split Studio */}
      <div className="grid grid-cols-1 xl:grid-cols-[0.92fr_1.38fr] gap-4 items-start">
        {/* LEFT COLUMN: Code Editor + Live Command Console */}
        <div className="space-y-4 min-w-0">
          {/* Code Editor Card */}
          <div className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-[#1e2d4a] flex flex-wrap items-center justify-between gap-2 bg-[#0b1220]">
              <div className="text-xs font-semibold text-white">
                Program Editor · <span className={`font-mono ${pMeta.color}`}>{activeProject.platform.toUpperCase()}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={handleAssembleOrVerify}
                  className="px-2.5 py-1 rounded border border-[#1e2d4a] bg-[#131d33] text-[11px] font-medium text-slate-200 hover:border-sky-400/50 cursor-pointer whitespace-nowrap"
                >
                  {activeProject.platform === 'arduino' ? 'Verify' : 'Assemble'}
                </button>
                <button
                  onClick={handleRun}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-500 text-slate-950 text-[11px] font-semibold hover:bg-emerald-400 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-3 h-3" /> Run
                </button>
                <button
                  onClick={handleStep}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#1e2d4a] bg-[#131d33] text-[11px] text-slate-200 hover:text-white cursor-pointer whitespace-nowrap"
                >
                  <StepForward className="w-3 h-3" /> Step
                </button>
                {running && (
                  <button
                    onClick={handleStop}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-rose-500 text-white text-[11px] font-semibold hover:bg-rose-400 cursor-pointer whitespace-nowrap"
                  >
                    <Square className="w-3 h-3" /> Stop
                  </button>
                )}
                <button
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#1e2d4a] bg-[#131d33] text-[11px] text-slate-300 hover:text-white cursor-pointer"
                  title="Reset simulation state"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>
            </div>

            <CodeEditor
              value={activeProject.code}
              onChange={(code) => store.updateProject(activeProject.id, { code })}
              language={activeProject.platform}
              activeLine={
                activeProject.platform === '8051'
                  ? sim8051.activeLine
                  : activeProject.platform === '8086'
                  ? sim8086.activeLine
                  : null
              }
              errorLines={activeErrors}
              heightClass="h-[250px]"
            />

            <div className="px-3.5 py-2 border-t border-[#1e2d4a] bg-[#0b1220] text-[11px] font-mono text-slate-300 truncate">
              {statusMsg}
            </div>
          </div>

          {/* LIVE COMMAND CONSOLE */}
          <div className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-[#1e2d4a] bg-[#0b1220] flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                <Terminal className="w-3.5 h-3.5 text-sky-400" />
                Live Command Console
              </div>
              <button
                onClick={() => setCmdLog([])}
                className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
              >
                Clear log
              </button>
            </div>

            {/* Quick command chips */}
            <div className="px-3 py-2 border-b border-[#1e2d4a] bg-[#0b1220]/60 flex flex-wrap gap-1.5">
              {quickCommands.map((qc) => (
                <button
                  key={qc.label}
                  onClick={() => executeLiveCommand(qc.command)}
                  title={`Run: ${qc.command}`}
                  className="px-2 py-0.5 rounded border border-[#1e2d4a] bg-[#131d33] text-[10.5px] font-mono text-sky-300 hover:border-sky-400 hover:text-white cursor-pointer whitespace-nowrap"
                >
                  {qc.label}
                </button>
              ))}
            </div>

            {/* Scrollable output log */}
            <div className="theme-dark-surface h-[175px] overflow-y-auto px-3.5 py-2.5 bg-[#090e1a] font-mono text-[11px] space-y-1.5">
              {cmdLog.length === 0 ? (
                <div className="text-slate-500">Type a command below or click a quick command chip above.</div>
              ) : (
                cmdLog.map((entry) => (
                  <div key={entry.id} className="space-y-0.5">
                    <div className="flex items-center gap-2 text-slate-400">
                      <span className="text-sky-400">&gt;</span>
                      <span className="text-slate-100 font-medium">{entry.command}</span>
                      <span className="ml-auto text-[9.5px] text-slate-600 tabular-nums">{entry.timestamp}</span>
                    </div>
                    <div className={`pl-4 ${entry.ok ? 'text-emerald-300/90' : 'text-rose-400'}`}>
                      {entry.output}
                    </div>
                  </div>
                ))
              )}
              <div ref={logEndRef} />
            </div>

            {/* Command Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                executeLiveCommand(cmdInput);
              }}
              className="flex items-center gap-2 px-3 py-2 border-t border-[#1e2d4a] bg-[#0b1220]"
            >
              <span className="font-mono text-xs text-sky-400 select-none">&gt;_</span>
              <input
                type="text"
                value={cmdInput}
                onChange={(e) => setCmdInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    const nextIdx = Math.min(cmdHistory.length - 1, historyIdx + 1);
                    if (cmdHistory[nextIdx]) {
                      setHistoryIdx(nextIdx);
                      setCmdInput(cmdHistory[nextIdx]);
                    }
                  } else if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    const nextIdx = historyIdx - 1;
                    if (nextIdx < 0) {
                      setHistoryIdx(-1);
                      setCmdInput('');
                    } else {
                      setHistoryIdx(nextIdx);
                      setCmdInput(cmdHistory[nextIdx]);
                    }
                  }
                }}
                placeholder={
                  activeProject.platform === 'arduino'
                    ? 'e.g. digitalWrite(13, HIGH) or motor 200 or help'
                    : activeProject.platform === '8051'
                    ? 'e.g. MOV P1, #0FH or SETB P1.7 or help'
                    : 'e.g. MOV AX, 1234H or OUT 00H, AL or help'
                }
                aria-label="Live circuit command input"
                className="flex-1 min-w-0 bg-transparent text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none"
              />
              <button
                type="submit"
                className="px-3 py-1 rounded bg-sky-500 text-slate-950 text-xs font-semibold hover:bg-sky-400 cursor-pointer whitespace-nowrap"
              >
                Execute
              </button>
            </form>
          </div>
        </div>

        {/* RIGHT COLUMN: Interactive Circuit Canvas */}
        <div className="min-w-0 rounded-xl border border-[#1e2d4a] bg-[#0f172a] p-3">
          {activeProject.platform === 'arduino' ? (
            <ArduinoWorkspace
              components={activeProject.components as CircuitComponentDef[]}
              wires={activeProject.wires}
              sensors={ardSensors}
              simState={ardState}
              onChangeComponents={(next) => store.updateProject(activeProject.id, { components: next })}
              onChangeWires={(next) => store.updateProject(activeProject.id, { wires: next })}
              onChangeSensors={setArdSensors}
              onResetCircuit={resetStarterCircuit}
            />
          ) : (
            <McuCircuitDesigner
              platform={activeProject.platform}
              components={activeProject.components as McuComponentDef[]}
              wires={activeProject.wires}
              state8051={activeProject.platform === '8051' ? sim8051 : undefined}
              state8086={activeProject.platform === '8086' ? sim8086 : undefined}
              onChangeComponents={(next) => store.updateProject(activeProject.id, { components: next })}
              onChangeWires={(next) => store.updateProject(activeProject.id, { wires: next })}
              onToggle8051Switch={(bit) =>
                setSim8051((prev) => ({ ...prev, inputSwitches: prev.inputSwitches ^ (1 << bit) }))
              }
              onResetCircuit={resetStarterCircuit}
            />
          )}
        </div>
      </div>

      {/* Bottom Live Telemetry Strip: Registers / Serial / Netlist */}
      <div className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] overflow-hidden">
        <div className="px-4 py-2 border-b border-[#1e2d4a] bg-[#0b1220] flex flex-wrap items-center gap-2">
          <button
            onClick={() => setInspectorTab('regs')}
            className={`px-3 py-1 rounded text-xs font-medium cursor-pointer ${
              inspectorTab === 'regs' ? 'bg-sky-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
            }`}
          >
            {activeProject.platform === 'arduino' ? 'Pin & Actuator States' : 'Registers & Ports'}
          </button>
          <button
            onClick={() => setInspectorTab('io')}
            className={`px-3 py-1 rounded text-xs font-medium cursor-pointer ${
              inspectorTab === 'io' ? 'bg-sky-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
            }`}
          >
            {activeProject.platform === 'arduino' ? 'Serial & LCD Monitor' : activeProject.platform === '8051' ? 'UART & LCD Output' : 'Memory & Bus State'}
          </button>
          <button
            onClick={() => setInspectorTab('netlist')}
            className={`px-3 py-1 rounded text-xs font-medium cursor-pointer inline-flex items-center gap-1 ${
              inspectorTab === 'netlist' ? 'bg-sky-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Cable className="w-3 h-3" /> Wires & Netlist ({activeProject.wires.length})
          </button>
        </div>

        <div className="p-4">
          {inspectorTab === 'regs' && activeProject.platform === 'arduino' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-xs font-mono tabular-nums">
              <div className="rounded border border-[#1e2d4a] bg-[#0b1220] p-2">
                <div className="text-[10px] text-slate-500">D13 (LED)</div>
                <div className={ardState.pins.D13?.digital ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                  {ardState.pins.D13?.digital ? 'HIGH (5V)' : 'LOW (0V)'}
                </div>
              </div>
              <div className="rounded border border-[#1e2d4a] bg-[#0b1220] p-2">
                <div className="text-[10px] text-slate-500">D9 (PWM)</div>
                <div className="text-cyan-300 font-bold">{ardState.pins.D9?.pwm ?? 0}/255</div>
              </div>
              <div className="rounded border border-[#1e2d4a] bg-[#0b1220] p-2">
                <div className="text-[10px] text-slate-500">DC MOTOR</div>
                <div className="text-amber-300 font-bold">{ardState.dcMotorSpeed}/255</div>
              </div>
              <div className="rounded border border-[#1e2d4a] bg-[#0b1220] p-2">
                <div className="text-[10px] text-slate-500">SERVO</div>
                <div className="text-sky-300 font-bold">{ardState.servoAngle}°</div>
              </div>
              <div className="rounded border border-[#1e2d4a] bg-[#0b1220] p-2">
                <div className="text-[10px] text-slate-500">BUZZER</div>
                <div className={ardState.buzzerActive ? 'text-amber-400 font-bold' : 'text-slate-400'}>
                  {ardState.buzzerActive ? `${ardState.buzzerFreq} Hz` : 'OFF'}
                </div>
              </div>
              <div className="rounded border border-[#1e2d4a] bg-[#0b1220] p-2">
                <div className="text-[10px] text-slate-500">7-SEG</div>
                <div className="text-emerald-300 font-bold">{ardState.sevenSegDigit >= 0 ? ardState.sevenSegDigit : '—'}</div>
              </div>
              <div className="rounded border border-[#1e2d4a] bg-[#0b1220] p-2">
                <div className="text-[10px] text-slate-500">A0 (POT)</div>
                <div className="text-white font-bold">{ardSensors.pot}</div>
              </div>
            </div>
          )}

          {inspectorTab === 'regs' && activeProject.platform === '8051' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 text-xs font-mono tabular-nums">
              {[
                ['A', hex8051(sim8051.A)],
                ['B', hex8051(sim8051.B)],
                ['DPTR', hex8051(sim8051.DPTR, 4)],
                ['SP', hex8051(sim8051.SP)],
                ['P0', hex8051(sim8051.P0)],
                ['P1', hex8051(sim8051.P1)],
                ['P2', hex8051(sim8051.P2)],
                ['P3', hex8051(sim8051.P3)]
              ].map(([k, v]) => (
                <div key={k} className="rounded border border-[#1e2d4a] bg-[#0b1220] p-2">
                  <div className="text-[10px] text-slate-500">{k}</div>
                  <div className="text-emerald-300 font-bold">{v}</div>
                </div>
              ))}
              <div className="col-span-2 sm:col-span-4 lg:col-span-8 flex flex-wrap gap-3 text-[11px] text-slate-400 pt-1">
                <span>CY: <strong className={flags8051.CY ? 'text-emerald-400' : 'text-slate-300'}>{flags8051.CY ? 1 : 0}</strong></span>
                <span>AC: <strong className={flags8051.AC ? 'text-emerald-400' : 'text-slate-300'}>{flags8051.AC ? 1 : 0}</strong></span>
                <span>OV: <strong className={flags8051.OV ? 'text-emerald-400' : 'text-slate-300'}>{flags8051.OV ? 1 : 0}</strong></span>
                <span>P: <strong className={flags8051.P ? 'text-emerald-400' : 'text-slate-300'}>{flags8051.P ? 1 : 0}</strong></span>
                <span>P1 BIN: <strong className="text-white">{sim8051.P1.toString(2).padStart(8, '0')}</strong></span>
              </div>
            </div>
          )}

          {inspectorTab === 'regs' && activeProject.platform === '8086' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 text-xs font-mono tabular-nums">
              {[
                ['AX', hex8086(sim8086.AX)],
                ['BX', hex8086(sim8086.BX)],
                ['CX', hex8086(sim8086.CX)],
                ['DX', hex8086(sim8086.DX)],
                ['SI', hex8086(sim8086.SI)],
                ['DI', hex8086(sim8086.DI)],
                ['PORT 00H', hex8086(sim8086.ports[0] ?? 0, 2)],
                ['7-SEG', sim8086.sevenSegHex]
              ].map(([k, v]) => (
                <div key={k} className="rounded border border-[#1e2d4a] bg-[#0b1220] p-2">
                  <div className="text-[10px] text-slate-500">{k}</div>
                  <div className="text-amber-300 font-bold">{v}</div>
                </div>
              ))}
              <div className="col-span-2 sm:col-span-4 lg:col-span-8 flex flex-wrap gap-3 text-[11px] text-slate-400 pt-1">
                <span>AL: <strong className="text-white">{hex8086(bytes8086.AL, 2)}</strong></span>
                <span>AH: <strong className="text-white">{hex8086(bytes8086.AH, 2)}</strong></span>
                <span>ZF: <strong className="text-amber-300">{sim8086.flags.ZF ? 1 : 0}</strong></span>
                <span>CF: <strong className="text-amber-300">{sim8086.flags.CF ? 1 : 0}</strong></span>
                <span>SF: <strong className="text-amber-300">{sim8086.flags.SF ? 1 : 0}</strong></span>
                <span>BUS: <strong className="text-sky-300">{sim8086.activeBus}</strong></span>
              </div>
            </div>
          )}

          {inspectorTab === 'io' && activeProject.platform === 'arduino' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
              <div className="theme-dark-surface rounded border border-[#1e2d4a] bg-[#090e1a] p-3">
                <div className="text-[10px] text-slate-400 mb-1.5">SERIAL MONITOR (9600 BAUD)</div>
                <div className="max-h-24 overflow-y-auto space-y-0.5 text-cyan-300">
                  {ardState.serialLines.length === 0 ? (
                    <span className="text-slate-500">No serial data yet.</span>
                  ) : (
                    ardState.serialLines.map((l, i) => <div key={i}>{l}</div>)
                  )}
                </div>
              </div>
              <div className="theme-dark-surface rounded border border-emerald-700/60 bg-[#064e3b] p-3">
                <div className="text-[10px] text-emerald-200/80 mb-1.5">LCD 16×2 BUFFER</div>
                <div className="bg-[#064e3b] border border-emerald-600/60 rounded p-2 text-emerald-100 tracking-wider">
                  <div className="whitespace-pre">{ardState.lcdLines[0]}</div>
                  <div className="whitespace-pre">{ardState.lcdLines[1]}</div>
                </div>
              </div>
            </div>
          )}

          {inspectorTab === 'io' && activeProject.platform === '8051' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
              <div className="theme-dark-surface rounded border border-[#1e2d4a] bg-[#090e1a] p-3">
                <div className="text-[10px] text-slate-400 mb-1.5">UART TX (SBUF)</div>
                <div className="text-emerald-300 min-h-[2rem]">{sim8051.uartTx.join(' ') || 'No serial bytes transmitted yet.'}</div>
              </div>
              <div className="theme-dark-surface rounded border border-emerald-700/60 bg-[#064e3b] p-3">
                <div className="text-[10px] text-emerald-200/80 mb-1.5">LCD 16×2 BUFFER</div>
                <div className="bg-[#064e3b] border border-emerald-600/60 rounded p-2 text-emerald-100 tracking-wider">
                  <div className="whitespace-pre">{sim8051.lcdText[0]}</div>
                  <div className="whitespace-pre">{sim8051.lcdText[1]}</div>
                </div>
              </div>
            </div>
          )}

          {inspectorTab === 'io' && activeProject.platform === '8086' && (
            <div className="text-xs font-mono text-slate-300 flex flex-wrap gap-4">
              <span>DS:[0100H] = <strong className="text-amber-300">{hex8086(sim8086.memory[0x0100] ?? 0, 2)}</strong></span>
              <span>DS:[0101H] = <strong className="text-amber-300">{hex8086(sim8086.memory[0x0101] ?? 0, 2)}</strong></span>
              <span>DS:[0102H] = <strong className="text-amber-300">{hex8086(sim8086.memory[0x0102] ?? 0, 2)}</strong></span>
              <span>PORT 00H BIN = <strong className="text-white">{(sim8086.ports[0] ?? 0).toString(2).padStart(8, '0')}</strong></span>
            </div>
          )}

          {inspectorTab === 'netlist' && (
            <div className="overflow-x-auto">
              {activeProject.wires.length === 0 ? (
                <div className="text-xs text-slate-500">No wires connected yet. Click any two pins on the canvas to wire them together.</div>
              ) : (
                <table className="w-full text-xs font-mono border-collapse">
                  <thead>
                    <tr className="text-left text-slate-400 border-b border-[#1e2d4a]">
                      <th className="py-1.5 pr-4">Color</th>
                      <th className="py-1.5 pr-4">From Pin</th>
                      <th className="py-1.5 pr-4">To Pin</th>
                      <th className="py-1.5 pr-4">Type</th>
                      <th className="py-1.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1e2d4a]/60">
                    {activeProject.wires.map((w: CircuitWireDef) => (
                      <tr key={w.id} className="hover:bg-[#131d33]/50">
                        <td className="py-1.5 pr-4">
                          <span className="inline-block w-3 h-3 rounded-full border border-white/20" style={{ backgroundColor: w.color }} />
                        </td>
                        <td className="py-1.5 pr-4 text-slate-200">{w.from}</td>
                        <td className="py-1.5 pr-4 text-slate-200">{w.to}</td>
                        <td className="py-1.5 pr-4 text-slate-400 uppercase">{w.kind}</td>
                        <td className="py-1.5 text-right">
                          <button
                            onClick={() =>
                              store.updateProject(activeProject.id, {
                                wires: activeProject.wires.filter((x) => x.id !== w.id)
                              })
                            }
                            className="text-rose-400 hover:text-rose-300 cursor-pointer"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Create New Project Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={handleCreateProject}
            className="w-full max-w-md rounded-2xl border border-[#1e2d4a] bg-[#0f172a] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Create Own Circuit Project</h3>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Project Name</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Smart Conveyor Motor Control"
                className="w-full px-3 py-2 rounded-lg border border-[#1e2d4a] bg-[#0b1220] text-sm text-white focus:outline-none focus:border-sky-400"
                autoFocus
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Target Platform</label>
              <div className="grid grid-cols-3 gap-2">
                {([
                  { id: 'arduino' as ModuleId, label: 'Arduino', sub: 'Uno R3', Icon: Wrench },
                  { id: '8051' as ModuleId, label: '8051', sub: 'AT89C51', Icon: Microchip },
                  { id: '8086' as ModuleId, label: '8086', sub: 'Intel 8086', Icon: Cpu }
                ]).map(({ id, label, sub, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setNewPlatform(id)}
                    className={`p-3 rounded-xl border text-center space-y-1 cursor-pointer transition-colors ${
                      newPlatform === id
                        ? 'border-sky-400 bg-sky-500/15 text-white'
                        : 'border-[#1e2d4a] bg-[#0b1220] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <Icon className="w-4 h-4 mx-auto text-sky-400" />
                    <div className="text-xs font-semibold">{label}</div>
                    <div className="text-[10px] font-mono text-slate-400">{sub}</div>
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={newUseTemplate}
                onChange={(e) => setNewUseTemplate(e.target.checked)}
                className="accent-sky-500"
              />
              Start with pre-wired starter components (recommended)
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="px-3.5 py-2 rounded-lg border border-[#1e2d4a] text-xs text-slate-300 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-sky-500 text-slate-950 text-xs font-semibold hover:bg-sky-400 cursor-pointer"
              >
                Create Project
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
