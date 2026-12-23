import React, { useState } from 'react';
import { Award, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { MCQQuestion } from '../types/lab';

interface AssessmentModuleProps {
  title: string;
  questions: MCQQuestion[]; // 10 questions
  bestScore: number | null;
  onFinish: (score: number) => void;
}

export const AssessmentModule: React.FC<AssessmentModuleProps> = ({
  title,
  questions,
  bestScore,
  onFinish
}) => {
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);

  const answered = Object.keys(selected).length;
  const marks = questions.reduce((acc, q) => acc + (selected[q.id] === q.correctIndex ? 1 : 0), 0);
  const pct = Math.round((marks / Math.max(questions.length, 1)) * 100);

  const handleSubmit = () => {
    setSubmitted(true);
    onFinish(marks);
  };

  const handleReset = () => {
    setSelected({});
    setSubmitted(false);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-white">{title}</h3>
          <p className="text-xs text-slate-400">10 multiple-choice questions with automatic evaluation and performance summary.</p>
        </div>
        <div className="text-xs font-mono tabular-nums text-right">
          <div className="text-amber-300 font-semibold">
            {submitted ? `Score: ${marks}/${questions.length} (${pct}%)` : `Answered: ${answered}/${questions.length}`}
          </div>
          {bestScore !== null && <div className="text-slate-400">Best Saved: {bestScore}/{questions.length}</div>}
        </div>
      </div>

      {submitted && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Award className="w-8 h-8 text-emerald-400 shrink-0" />
            <div>
              <div className="text-lg font-bold text-white font-mono tabular-nums">
                Final Score: {marks} / {questions.length} ({pct}%)
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                {pct >= 80
                  ? 'Distinction performance. Your score has been saved to your student profile.'
                  : pct >= 50
                  ? 'Passed. Review the highlighted explanations below for missed questions.'
                  : 'Needs revision. Revisit the simulation and retry this assessment.'}
              </p>
            </div>
          </div>
          <button
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs hover:bg-emerald-400 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Retake Assessment
          </button>
        </div>
      )}

      <div className="space-y-3">
        {questions.map((q, idx) => {
          const picked = selected[q.id];
          const isCorrect = picked === q.correctIndex;
          return (
            <div key={q.id} className="rounded-xl border border-[#1e2d4a] bg-[#131d33] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-mono text-sky-300 font-semibold">Q{idx + 1}</span>
                {submitted && (
                  <span className={`inline-flex items-center gap-1 font-semibold ${isCorrect ? 'text-emerald-400' : 'text-red-400'}`}>
                    {isCorrect ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                    {isCorrect ? 'Correct (+1)' : 'Incorrect (0)'}
                  </span>
                )}
              </div>
              <div className="text-sm font-medium text-white">{q.question}</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {q.options.map((opt, optIdx) => {
                  const chosen = picked === optIdx;
                  const right = optIdx === q.correctIndex;
                  let cls = 'bg-[#0b1220] border-[#1e2d4a] text-slate-200 hover:border-sky-400/50';
                  if (submitted) {
                    if (right) cls = 'bg-emerald-500/20 border-emerald-400 text-emerald-100';
                    else if (chosen) cls = 'bg-red-500/20 border-red-400 text-red-100';
                    else cls = 'bg-[#0b1220]/50 border-[#1e2d4a] text-slate-500';
                  } else if (chosen) {
                    cls = 'bg-sky-500/20 border-sky-400 text-sky-100';
                  }
                  return (
                    <button
                      key={opt}
                      disabled={submitted}
                      onClick={() => setSelected((prev) => ({ ...prev, [q.id]: optIdx }))}
                      className={`text-left px-3 py-2 text-xs rounded-lg border transition-colors ${cls} ${
                        submitted ? 'cursor-default' : 'cursor-pointer'
                      }`}
                    >
                      <span className="font-mono font-semibold mr-1.5">{String.fromCharCode(65 + optIdx)}.</span>
                      {opt}
                    </button>
                  );
                })}
              </div>
              {submitted && (
                <div className="rounded-lg bg-[#0b1220] border border-[#1e2d4a] px-3 py-2 text-xs text-slate-300">
                  <span className="font-semibold text-sky-300">Explanation: </span>
                  {q.explanation}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {!submitted && (
        <div className="sticky bottom-3 flex items-center justify-between rounded-xl border border-[#2b4069] bg-[#0f172a] px-4 py-3">
          <span className="text-xs font-mono tabular-nums text-slate-300">
            Answered: {answered} / {questions.length}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={handleReset}
              className="px-3 py-1.5 text-xs rounded-lg border border-[#1e2d4a] text-slate-300 hover:bg-[#131d33] cursor-pointer"
            >
              Clear
            </button>
            <button
              onClick={handleSubmit}
              className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-sky-500 text-slate-950 hover:bg-sky-400 cursor-pointer"
            >
              Submit Assessment
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
