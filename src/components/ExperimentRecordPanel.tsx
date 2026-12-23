import React, { useState } from 'react';
import { Download, CheckCircle2, FileText } from 'lucide-react';
import { ExperimentItem, ExperimentRecordMeta, StudentDetails } from '../types/lab';
import { generateExperimentPdf } from '../utils/recordExport';

interface ExperimentRecordPanelProps {
  experiment: ExperimentItem;
  student: StudentDetails;
  meta: ExperimentRecordMeta;
  code: string;
  executionOutput: string;
  vivaScore: number | null;
  assessmentScore: number | null;
  captureSnapshot?: () => string | null;
  onUpdateStudent: (patch: Partial<StudentDetails>) => void;
  onUpdateMeta: (patch: Partial<ExperimentRecordMeta>) => void;
  onDownloaded: () => void;
}

export const ExperimentRecordPanel: React.FC<ExperimentRecordPanelProps> = ({
  experiment,
  student,
  meta,
  code,
  executionOutput,
  vivaScore,
  assessmentScore,
  captureSnapshot,
  onUpdateStudent,
  onUpdateMeta,
  onDownloaded
}) => {
  const [downloadedMsg, setDownloadedMsg] = useState(false);

  const handleDownloadPdf = () => {
    const snap = captureSnapshot ? captureSnapshot() : null;
    generateExperimentPdf({
      experiment,
      student,
      meta,
      code,
      executionOutput,
      vivaScore,
      assessmentScore,
      snapshotDataUrl: snap
    });
    onDownloaded();
    setDownloadedMsg(true);
    window.setTimeout(() => setDownloadedMsg(false), 3000);
  };

  return (
    <div className="space-y-5">
      {/* Editable Student & Record Details Form */}
      <div className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white inline-flex items-center gap-2">
              <FileText className="w-4 h-4 text-sky-400" />
              Automatic Lab Record Generator (PDF)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Complete student details below before generating your formatted academic PDF submission.
            </p>
          </div>
          <button
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-500 text-slate-950 font-semibold text-sm hover:bg-sky-400 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" /> Download PDF Record
          </button>
        </div>

        {downloadedMsg && (
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-300 inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> PDF laboratory record generated and saved to your history.
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <label className="space-y-1">
            <span className="text-xs text-slate-400">Student Name</span>
            <input
              type="text"
              value={student.studentName}
              onChange={(e) => onUpdateStudent({ studentName: e.target.value })}
              placeholder="e.g., Kavya Nair"
              className="w-full px-3 py-2 rounded-lg border border-[#1e2d4a] bg-[#0b1220] text-sm text-white focus:outline-none focus:border-sky-400"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-slate-400">Register Number</span>
            <input
              type="text"
              value={student.registerNumber}
              onChange={(e) => onUpdateStudent({ registerNumber: e.target.value })}
              placeholder="e.g., 24EC108"
              className="w-full px-3 py-2 rounded-lg border border-[#1e2d4a] bg-[#0b1220] text-sm font-mono text-white focus:outline-none focus:border-sky-400"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-slate-400">Department</span>
            <input
              type="text"
              value={student.department}
              onChange={(e) => onUpdateStudent({ department: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#1e2d4a] bg-[#0b1220] text-sm text-white focus:outline-none focus:border-sky-400"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-slate-400">Year / Semester</span>
            <input
              type="text"
              value={student.yearSemester}
              onChange={(e) => onUpdateStudent({ yearSemester: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#1e2d4a] bg-[#0b1220] text-sm text-white focus:outline-none focus:border-sky-400"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-slate-400">Experiment Number</span>
            <input
              type="text"
              value={meta.experimentNumber}
              onChange={(e) => onUpdateMeta({ experimentNumber: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#1e2d4a] bg-[#0b1220] text-sm font-mono text-white focus:outline-none focus:border-sky-400"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-slate-400">Experiment Date</span>
            <input
              type="date"
              value={meta.experimentDate}
              onChange={(e) => onUpdateMeta({ experimentDate: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#1e2d4a] bg-[#0b1220] text-sm font-mono text-white focus:outline-none focus:border-sky-400"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-xs text-slate-400">Institution / College Name</span>
          <input
            type="text"
            value={student.collegeName}
            onChange={(e) => onUpdateStudent({ collegeName: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-[#1e2d4a] bg-[#0b1220] text-sm text-white focus:outline-none focus:border-sky-400"
          />
        </label>
      </div>

      {/* Formatted Record Sheet Preview */}
      <article className="rounded-xl border border-[#1e2d4a] bg-[#131d33] p-6 space-y-5 text-sm">
        <header className="border-b border-[#1e2d4a] pb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-sky-400">{student.collegeName}</div>
            <h4 className="text-xl font-bold text-white mt-1">{meta.experimentNumber}: {experiment.title}</h4>
            <div className="text-xs text-slate-400 mt-1">
              {student.studentName || 'Student Name'} · {student.registerNumber || 'Reg. No.'} · {student.department} · {student.yearSemester}
            </div>
          </div>
          <div className="text-xs font-mono tabular-nums text-right text-slate-300">
            <div>Date: {meta.experimentDate}</div>
            <div>Viva: {vivaScore !== null ? `${vivaScore}/15` : 'Pending'} · Quiz: {assessmentScore !== null ? `${assessmentScore}/10` : 'Pending'}</div>
          </div>
        </header>

        <div>
          <h5 className="text-xs font-bold text-sky-300 mb-1">1. Aim</h5>
          <p className="text-slate-200">{experiment.aim}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <h5 className="text-xs font-bold text-sky-300 mb-1">2. Required Components</h5>
            <ul className="list-disc pl-5 text-slate-300 space-y-0.5 text-xs">
              {experiment.requirements.map((r) => <li key={r}>{r}</li>)}
            </ul>
          </div>
          <div>
            <h5 className="text-xs font-bold text-sky-300 mb-1">3. Algorithm</h5>
            <ol className="list-decimal pl-5 text-slate-300 space-y-0.5 text-xs">
              {experiment.algorithm.map((a) => <li key={a}>{a}</li>)}
            </ol>
          </div>
        </div>

        <div>
          <h5 className="text-xs font-bold text-sky-300 mb-1">4. Theory</h5>
          <div className="space-y-1 text-xs text-slate-300">
            {experiment.theory.map((t) => <p key={t}>{t}</p>)}
          </div>
        </div>

        <div>
          <h5 className="text-xs font-bold text-sky-300 mb-1.5">5. Program / Assembly Code</h5>
          <pre className="rounded-lg bg-[#090e1a] border border-[#1e2d4a] p-3 text-xs font-mono text-slate-200 overflow-x-auto max-h-60">
            {code}
          </pre>
        </div>

        <div>
          <h5 className="text-xs font-bold text-sky-300 mb-1">6. Output / Execution Result</h5>
          <div className="rounded-lg bg-[#0b1220] border border-[#1e2d4a] px-3 py-2 font-mono text-xs text-emerald-300">
            {executionOutput || experiment.expectedSummary}
          </div>
        </div>

        <div>
          <h5 className="text-xs font-bold text-sky-300 mb-1.5">7. Observation Table</h5>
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
        </div>

        <div className="rounded-lg bg-sky-500/10 border border-sky-500/30 p-3.5 text-xs text-sky-100">
          <span className="font-bold text-sky-300">Result: </span>{experiment.result}
        </div>
      </article>
    </div>
  );
};
