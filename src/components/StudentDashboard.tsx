import React, { useState } from 'react';
import { Award, CheckCircle2, Download, RotateCcw, User, ArrowRight } from 'lucide-react';
import { ALL_EXPERIMENTS, getExperimentById } from '../data/experiments';
import { LabProgressState, ModuleId, StudentDetails, WorkspaceTab } from '../types/lab';

interface StudentDashboardProps {
  progress: LabProgressState;
  overallPercent: number;
  completedCount: number;
  avgAssessmentPct: number;
  avgVivaPct: number;
  onUpdateProfile: (patch: Partial<StudentDetails>) => void;
  onOpenExperiment: (expId: string, tab?: WorkspaceTab) => void;
  onReset: () => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  progress,
  overallPercent,
  completedCount,
  avgAssessmentPct,
  avgVivaPct,
  onUpdateProfile,
  onOpenExperiment,
  onReset
}) => {
  const [filterMod, setFilterMod] = useState<'all' | ModuleId>('all');
  const filtered = filterMod === 'all' ? ALL_EXPERIMENTS : ALL_EXPERIMENTS.filter((e) => e.moduleId === filterMod);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-white">Student Profile & Progress</h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Persistent academic details, completion history across all 45 experiments, viva & assessment scores, and downloaded PDF records.
          </p>
        </div>
        <button
          onClick={onReset}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#1e2d4a] text-slate-300 hover:bg-[#131d33] cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset Progress
        </button>
      </div>

      {/* Student Details Card */}
      <div className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-sky-300">
          <User className="w-4 h-4" /> Student Details (Auto-filled in PDF Lab Records)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <label className="space-y-1">
            <span className="text-xs text-slate-400">Student Name</span>
            <input
              type="text"
              value={progress.profile.studentName}
              onChange={(e) => onUpdateProfile({ studentName: e.target.value })}
              placeholder="e.g., Arjun Kumar"
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#1e2d4a] bg-[#0b1220] text-white focus:outline-none focus:border-sky-400"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-slate-400">Register Number</span>
            <input
              type="text"
              value={progress.profile.registerNumber}
              onChange={(e) => onUpdateProfile({ registerNumber: e.target.value })}
              placeholder="e.g., 24EC042"
              className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#1e2d4a] bg-[#0b1220] text-white focus:outline-none focus:border-sky-400"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-slate-400">Department</span>
            <input
              type="text"
              value={progress.profile.department}
              onChange={(e) => onUpdateProfile({ department: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#1e2d4a] bg-[#0b1220] text-white focus:outline-none focus:border-sky-400"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-slate-400">Year / Semester</span>
            <input
              type="text"
              value={progress.profile.yearSemester}
              onChange={(e) => onUpdateProfile({ yearSemester: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#1e2d4a] bg-[#0b1220] text-white focus:outline-none focus:border-sky-400"
            />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="text-xs text-slate-400">Institution / College Name</span>
            <input
              type="text"
              value={progress.profile.collegeName}
              onChange={(e) => onUpdateProfile({ collegeName: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#1e2d4a] bg-[#0b1220] text-white focus:outline-none focus:border-sky-400"
            />
          </label>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#1e2d4a] bg-[#131d33] p-4">
          <div className="text-xs text-slate-400">Overall Progress</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-sky-300 mt-1">{overallPercent}%</div>
          <div className="w-full h-1.5 rounded-full bg-[#0b1220] mt-2 overflow-hidden">
            <div className="h-full bg-sky-400 origin-left" style={{ width: `${overallPercent}%` }} />
          </div>
        </div>
        <div className="rounded-xl border border-[#1e2d4a] bg-[#131d33] p-4">
          <div className="text-xs text-slate-400">Completed Experiments</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-white mt-1">{completedCount} / {ALL_EXPERIMENTS.length}</div>
          <div className="text-xs text-slate-400 mt-1">Across 3 Modules</div>
        </div>
        <div className="rounded-xl border border-[#1e2d4a] bg-[#131d33] p-4">
          <div className="text-xs text-slate-400">Avg. Viva Score</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-emerald-300 mt-1">{avgVivaPct}%</div>
          <div className="text-xs text-slate-400 mt-1">{Object.keys(progress.vivaScores).length} attempted</div>
        </div>
        <div className="rounded-xl border border-[#1e2d4a] bg-[#131d33] p-4">
          <div className="text-xs text-slate-400">Avg. Assessment Score</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-amber-300 mt-1">{avgAssessmentPct}%</div>
          <div className="text-xs text-slate-400 mt-1">{Object.keys(progress.assessmentScores).length} attempted</div>
        </div>
      </div>

      {/* Downloaded Records History */}
      <div className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#1e2d4a] flex items-center justify-between">
          <span className="text-sm font-semibold text-white inline-flex items-center gap-2">
            <Download className="w-4 h-4 text-sky-400" /> Downloaded PDF Lab Records ({progress.downloadedRecords.length})
          </span>
        </div>
        {progress.downloadedRecords.length === 0 ? (
          <div className="p-5 text-xs text-slate-400">
            No PDF records downloaded yet. Open any experiment and use the Lab Record tab to generate one.
          </div>
        ) : (
          <div className="divide-y divide-[#1e2d4a]">
            {progress.downloadedRecords.map((rec) => {
              const exp = getExperimentById(rec.experimentId);
              return (
                <div key={rec.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-mono text-sky-300 mr-2">{rec.moduleId.toUpperCase()}</span>
                    <span className="font-medium text-white">{rec.experimentTitle}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-slate-400 font-mono">{rec.downloadedAt}</span>
                    {exp && (
                      <button
                        onClick={() => onOpenExperiment(exp.id, 'record')}
                        className="text-sky-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        Open <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Full Experiment History Table */}
      <div className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#1e2d4a] flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-white inline-flex items-center gap-2">
            <Award className="w-4 h-4 text-emerald-400" /> Experiment Completion History
          </span>
          <div className="flex items-center gap-1 bg-[#0b1220] p-1 rounded-lg border border-[#1e2d4a]">
            {(['all', '8051', '8086', 'arduino'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setFilterMod(m)}
                className={`px-2.5 py-1 text-xs rounded font-medium cursor-pointer ${
                  filterMod === m ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {m === 'all' ? 'All (45)' : m.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto max-h-[380px]">
          <table className="w-full text-xs border-collapse min-w-[640px]">
            <thead className="sticky top-0 bg-[#131d33] text-slate-300 border-b border-[#1e2d4a]">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Code</th>
                <th className="text-left px-4 py-2.5 font-semibold">Experiment</th>
                <th className="text-left px-4 py-2.5 font-semibold">Status</th>
                <th className="text-left px-4 py-2.5 font-semibold">Viva</th>
                <th className="text-left px-4 py-2.5 font-semibold">Assessment</th>
                <th className="text-right px-4 py-2.5 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e2d4a]">
              {filtered.map((exp) => {
                const done = progress.completedExperiments[exp.id];
                const viva = progress.vivaScores[exp.id];
                const quiz = progress.assessmentScores[exp.id];
                return (
                  <tr key={exp.id} className="hover:bg-[#131d33]/70">
                    <td className="px-4 py-2.5 font-mono text-slate-400">{exp.code}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-100">{exp.title}</td>
                    <td className="px-4 py-2.5">
                      {done ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Done
                        </span>
                      ) : (
                        <span className="text-slate-500">Pending</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-300">
                      {viva !== undefined ? `${viva}/15` : '—'}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-300">
                      {quiz !== undefined ? `${quiz}/10` : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        onClick={() => onOpenExperiment(exp.id, 'simulator')}
                        className="px-2.5 py-1 rounded border border-[#1e2d4a] text-sky-300 hover:bg-sky-500/10 cursor-pointer"
                      >
                        Open
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
