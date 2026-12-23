import React, { useState } from 'react';
import { Award, CheckCircle2, ChevronLeft, ChevronRight, RotateCcw, XCircle } from 'lucide-react';
import { MCQQuestion } from '../types/lab';

interface VivaModuleProps {
  title: string;
  subtitle: string;
  questions: MCQQuestion[]; // 15 questions
  bestScore: number | null;
  onFinish: (score: number) => void;
}

// Displays ONE question at a time per specification
export const VivaModule: React.FC<VivaModuleProps> = ({
  title,
  subtitle,
  questions,
  bestScore,
  onFinish
}) => {
  const [idx, setIdx] = useState(0);
  const [pickedOption, setPickedOption] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submittedSet, setSubmittedSet] = useState<Record<string, boolean>>({});
  const [completed, setCompleted] = useState(false);

  const currentQ = questions[idx];
  const isSubmitted = submittedSet[currentQ.id] ?? false;
  const chosen = isSubmitted ? answers[currentQ.id] : pickedOption;
  const score = questions.reduce((acc, q) => acc + (answers[q.id] === q.correctIndex ? 1 : 0), 0);
  const answeredTotal = Object.keys(submittedSet).length;

  const handleSubmitAnswer = () => {
    if (pickedOption === null || isSubmitted) return;
    const nextAnswers = { ...answers, [currentQ.id]: pickedOption };
    const nextSub = { ...submittedSet, [currentQ.id]: true };
    setAnswers(nextAnswers);
    setSubmittedSet(nextSub);
  };

  const handleNext = () => {
    if (idx + 1 < questions.length) {
      setIdx(idx + 1);
      setPickedOption(null);
    } else {
      setCompleted(true);
      onFinish(score);
    }
  };

  const handleRetry = () => {
    setIdx(0);
    setPickedOption(null);
    setAnswers({});
    setSubmittedSet({});
    setCompleted(false);
  };

  if (completed) {
    const pct = Math.round((score / Math.max(questions.length, 1)) * 100);
    return (
      <div className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] p-8 text-center space-y-4">
        <Award className="w-12 h-12 text-sky-400 mx-auto" />
        <h3 className="text-2xl font-bold text-white">Viva Voce Complete</h3>
        <div className="text-3xl font-mono font-bold tabular-nums text-sky-300">
          {score} / {questions.length} ({pct}%)
        </div>
        <p className="text-sm text-slate-300 max-w-md mx-auto">
          {pct >= 80
            ? 'Excellent grasp of the microcontroller and hardware concepts.'
            : pct >= 60
            ? 'Good performance. Review the theory section for missed topics.'
            : 'Keep practicing! Re-run the simulation and retry the viva.'}
        </p>
        <button
          onClick={handleRetry}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-sky-500 text-slate-950 font-semibold text-sm hover:bg-sky-400 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" /> Retake Viva
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-white">{title}</h3>
          <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
        </div>
        <div className="text-xs font-mono tabular-nums text-right">
          <div className="text-sky-300 font-semibold">Question {idx + 1} / {questions.length}</div>
          <div className="text-slate-400">
            Score: {score}/{answeredTotal}{bestScore !== null ? ` · Best: ${bestScore}/${questions.length}` : ''}
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-1.5 rounded-full bg-[#1e2d4a] overflow-hidden">
        <div
          className="h-full bg-sky-400 transition-transform duration-300 origin-left"
          style={{ transform: `scaleX(${(idx + 1) / questions.length})` }}
        />
      </div>

      {/* Single Question Card */}
      <div className="rounded-xl border border-[#1e2d4a] bg-[#131d33] p-6 space-y-5">
        <h4 className="text-base sm:text-lg font-semibold text-white leading-snug">{currentQ.question}</h4>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {currentQ.options.map((opt, optIdx) => {
            const isRight = optIdx === currentQ.correctIndex;
            const isPicked = chosen === optIdx;
            let cls = 'bg-[#0b1220] border-[#1e2d4a] text-slate-200 hover:border-sky-400/60';
            if (isSubmitted) {
              if (isRight) cls = 'bg-emerald-500/20 border-emerald-400 text-emerald-100';
              else if (isPicked) cls = 'bg-red-500/20 border-red-400 text-red-100';
              else cls = 'bg-[#0b1220]/60 border-[#1e2d4a] text-slate-500';
            } else if (isPicked) {
              cls = 'bg-sky-500/20 border-sky-400 text-sky-100';
            }
            return (
              <button
                key={opt}
                disabled={isSubmitted}
                onClick={() => setPickedOption(optIdx)}
                className={`text-left px-4 py-3 text-sm rounded-lg border transition-colors ${cls} ${
                  isSubmitted ? 'cursor-default' : 'cursor-pointer'
                }`}
              >
                <span className="font-mono text-xs font-semibold mr-2">{String.fromCharCode(65 + optIdx)}.</span>
                {opt}
              </button>
            );
          })}
        </div>

        {isSubmitted && (
          <div className="rounded-lg border border-[#1e2d4a] bg-[#0b1220] p-3.5 text-sm space-y-1">
            <div className={`font-semibold inline-flex items-center gap-1.5 ${answers[currentQ.id] === currentQ.correctIndex ? 'text-emerald-400' : 'text-red-400'}`}>
              {answers[currentQ.id] === currentQ.correctIndex ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
              {answers[currentQ.id] === currentQ.correctIndex ? 'Correct Answer' : `Incorrect — Correct: ${String.fromCharCode(65 + currentQ.correctIndex)}`}
            </div>
            <p className="text-slate-300 text-xs leading-relaxed">{currentQ.explanation}</p>
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-[#1e2d4a]">
          <button
            onClick={() => {
              if (idx > 0) {
                setIdx(idx - 1);
                setPickedOption(null);
              }
            }}
            disabled={idx === 0}
            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-lg border border-[#1e2d4a] text-slate-300 hover:bg-[#0b1220] disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" /> Previous
          </button>

          {!isSubmitted ? (
            <button
              onClick={handleSubmitAnswer}
              disabled={pickedOption === null}
              className="px-5 py-2 rounded-lg bg-sky-500 text-slate-950 font-semibold text-sm hover:bg-sky-400 disabled:opacity-40 cursor-pointer"
            >
              Submit Answer
            </button>
          ) : (
            <button
              onClick={handleNext}
              className="inline-flex items-center gap-1 px-5 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm hover:bg-emerald-400 cursor-pointer"
            >
              {idx + 1 < questions.length ? 'Next Question' : 'View Final Score'}
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
