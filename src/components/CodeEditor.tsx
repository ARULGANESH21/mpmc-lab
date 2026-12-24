import React, { useMemo, useRef } from 'react';

export type EditorLanguage = '8051' | '8086' | 'arduino';

interface CodeEditorProps {
  value: string;
  onChange: (next: string) => void;
  language: EditorLanguage;
  activeLine?: number | null;
  errorLines?: { line: number; message: string }[];
  heightClass?: string;
}

const ASM_MNEMONICS = new Set([
  'MOV', 'MOVX', 'MOVC', 'ADD', 'ADDC', 'ADC', 'SUBB', 'SUB', 'SBB', 'INC', 'DEC',
  'MUL', 'IMUL', 'DIV', 'ANL', 'ORL', 'XRL', 'AND', 'OR', 'XOR', 'NOT', 'CPL', 'CLR',
  'SETB', 'RL', 'RLC', 'RR', 'RRC', 'SHL', 'SHR', 'SWAP', 'DA', 'PUSH', 'POP', 'XCH',
  'XCHG', 'LEA', 'CMP', 'DJNZ', 'CJNE', 'LOOP', 'JC', 'JNC', 'JZ', 'JE', 'JNZ', 'JNE',
  'JB', 'JNB', 'JAE', 'JA', 'JBE', 'JG', 'JL', 'SJMP', 'LJMP', 'AJMP', 'JMP', 'ACALL',
  'LCALL', 'CALL', 'RET', 'NOP', 'HLT', 'INT', 'OUT', 'IN', 'REP', 'MOVSB', 'MOVSW',
  'CLD', 'STD', 'CLC', 'STC', 'ORG', 'DB', 'DW', 'EQU', 'END'
]);

const ASM_REGS = new Set([
  'A', 'ACC', 'B', 'DPTR', 'DPL', 'DPH', 'SP', 'PSW', 'P0', 'P1', 'P2', 'P3',
  'R0', 'R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'TMOD', 'TH0', 'TL0', 'TR0', 'TF0',
  'SCON', 'SBUF', 'TI', 'C', 'AX', 'BX', 'CX', 'DX', 'AH', 'AL', 'BH', 'BL', 'CH', 'CL',
  'DH', 'DL', 'SI', 'DI', 'BP', 'CS', 'DS', 'SS', 'ES', 'IP'
]);

const ARD_KEYWORDS = new Set([
  'void', 'int', 'const', 'float', 'long', 'byte', 'bool', 'double', 'if', 'else',
  'for', 'while', 'return', 'HIGH', 'LOW', 'INPUT', 'OUTPUT', 'INPUT_PULLUP', 'true', 'false'
]);

const ARD_FUNCS = new Set([
  'setup', 'loop', 'pinMode', 'digitalWrite', 'digitalRead', 'analogRead', 'analogWrite',
  'delay', 'map', 'tone', 'noTone', 'pulseIn', 'Serial', 'begin', 'print', 'println',
  'lcd', 'setCursor', 'clear', 'servo', 'attach', 'write', 'dht', 'readTemperature',
  'readHumidity', 'showDigit'
]);

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function highlightLine(line: string, lang: EditorLanguage): string {
  if (lang === 'arduino') {
    const commentIdx = line.indexOf('//');
    const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
    const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : '';

    const highlighted = escapeHtml(codePart).replace(
      /(".*?"|\b[A-Za-z_]\w*\b|\b\d+\b)/g,
      (token) => {
        if (token.startsWith('"')) return `<span class="text-emerald-300">${token}</span>`;
        if (/^\d+$/.test(token)) return `<span class="text-amber-300">${token}</span>`;
        if (ARD_KEYWORDS.has(token)) return `<span class="text-sky-400 font-medium">${token}</span>`;
        if (ARD_FUNCS.has(token)) return `<span class="text-cyan-300">${token}</span>`;
        return token;
      }
    );
    return highlighted + (commentPart ? `<span class="text-slate-500 italic">${escapeHtml(commentPart)}</span>` : '');
  }

  // 8051 / 8086 Assembly
  const semiIdx = line.indexOf(';');
  const codePart = semiIdx >= 0 ? line.slice(0, semiIdx) : line;
  const commentPart = semiIdx >= 0 ? line.slice(semiIdx) : '';

  const highlighted = escapeHtml(codePart).replace(
    /(".*?"|'.'|[A-Za-z_]\w*:|#?[0-9][0-9A-Fa-f]*[HhBb]?|\b[A-Za-z_]\w*\b)/g,
    (token) => {
      if (token.startsWith('"') || token.startsWith("'")) return `<span class="text-emerald-300">${token}</span>`;
      if (token.endsWith(':')) return `<span class="text-purple-300 font-semibold">${token}</span>`;
      if (token.startsWith('#') || /^[0-9][0-9A-Fa-f]*[HhBb]?$/.test(token)) {
        return `<span class="text-amber-300">${token}</span>`;
      }
      const up = token.toUpperCase();
      if (ASM_MNEMONICS.has(up)) {
        return `<span class="${lang === '8051' ? 'text-emerald-400' : 'text-amber-400'} font-semibold">${token}</span>`;
      }
      if (ASM_REGS.has(up)) return `<span class="text-sky-300">${token}</span>`;
      return token;
    }
  );
  return highlighted + (commentPart ? `<span class="text-slate-500 italic">${escapeHtml(commentPart)}</span>` : '');
}

export const CodeEditor: React.FC<CodeEditorProps> = ({
  value,
  onChange,
  language,
  activeLine = null,
  errorLines = [],
  heightClass = 'h-[360px]'
}) => {
  const gutterRef = useRef<HTMLDivElement>(null);
  const preRef = useRef<HTMLPreElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  const lines = useMemo(() => value.split('\n'), [value]);
  const errorMap = useMemo(() => {
    const m = new Map<number, string>();
    errorLines.forEach((e) => m.set(e.line, e.message));
    return m;
  }, [errorLines]);

  const handleScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    const { scrollTop, scrollLeft } = e.currentTarget;
    if (gutterRef.current) gutterRef.current.scrollTop = scrollTop;
    if (preRef.current) {
      preRef.current.scrollTop = scrollTop;
      preRef.current.scrollLeft = scrollLeft;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = value.slice(0, start) + '  ' + value.slice(end);
      onChange(next);
      window.requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      });
    }
  };

  const highlightedHtml = useMemo(
    () =>
      lines
        .map((ln, idx) => {
          const lineNo = idx + 1;
          const isCurrent = activeLine === lineNo;
          const hasErr = errorMap.has(lineNo);
          const bg = hasErr
            ? 'bg-red-500/15'
            : isCurrent
            ? 'bg-sky-500/20'
            : '';
          return `<div class="px-3 leading-6 min-h-[24px] whitespace-pre ${bg}">${highlightLine(ln, language) || ' '}</div>`;
        })
        .join(''),
    [lines, language, activeLine, errorMap]
  );

  return (
    <div className={`theme-dark-surface relative flex rounded-lg border border-slate-300 bg-[#0a101d] overflow-hidden font-mono text-[13px] ${heightClass}`}>
      {/* Line Number Gutter */}
      <div
        ref={gutterRef}
        className="w-11 shrink-0 overflow-hidden select-none bg-[#0d1526] border-r border-[#1e2d4a] py-3 text-right text-[11px] text-slate-500 tabular-nums"
        aria-hidden="true"
      >
        {lines.map((_, idx) => {
          const num = idx + 1;
          const isErr = errorMap.has(num);
          const isAct = activeLine === num;
          return (
            <div
              key={num}
              title={errorMap.get(num)}
              className={`pr-2.5 leading-6 h-6 ${
                isErr ? 'text-red-400 font-bold bg-red-500/15' : isAct ? 'text-sky-400 font-bold bg-sky-500/20' : ''
              }`}
            >
              {num}
            </div>
          );
        })}
      </div>

      {/* Synchronized Highlight Layer + Editable Textarea */}
      <div className="relative flex-1 overflow-hidden">
        <pre
          ref={preRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden py-3 m-0 text-slate-200 font-mono text-[13px]"
          dangerouslySetInnerHTML={{ __html: highlightedHtml }}
        />
        <textarea
          ref={textRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onScroll={handleScroll}
          onKeyDown={handleKeyDown}
          spellCheck={false}
          aria-label={`${language.toUpperCase()} code editor`}
          className="absolute inset-0 w-full h-full resize-none bg-transparent text-transparent caret-sky-300 selection:bg-sky-500/30 py-3 px-3 leading-6 font-mono text-[13px] whitespace-pre overflow-auto focus:outline-none"
        />
      </div>
    </div>
  );
};
