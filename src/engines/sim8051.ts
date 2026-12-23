// Pure AT89C51 (8051) Assembly Assembler & Step-by-Step Execution Engine
// Supports core arithmetic, logical, data transfer, branching, bit ops, stack,
// SFR ports (P0-P3), Timer0, UART SBUF, LCD bus decode, 7-segment decode, and stepper motor phase.

export interface Sim8051Instruction {
  index: number;
  lineNumber: number;
  address: number;
  raw: string;
  label?: string;
  mnemonic: string;
  operands: string[];
  bytes: number;
  opcodeHex: string;
}

export interface Sim8051LogEntry {
  step: number;
  pc: number;
  instruction: string;
  detail: string;
}

export interface Sim8051State {
  A: number;
  B: number;
  R: number[]; // R0..R7 (mapped from active register bank in RAM)
  PC: number;
  DPTR: number;
  SP: number;
  PSW: number; // bit7=CY, bit6=AC, bit2=OV, bit0=P
  P0: number;
  P1: number;
  P2: number;
  P3: number;
  TMOD: number;
  TH0: number;
  TL0: number;
  TR0: boolean;
  TF0: boolean;
  SCON: number;
  SBUF: number;
  TI: boolean;
  ram: number[]; // 128 bytes internal RAM (00H..7FH)
  xram: number[]; // 256 bytes simplified external RAM view
  codeBytes: Record<number, number>; // DB bytes for MOVC
  uartTx: string[];
  lcdText: [string, string];
  lcdCursor: number;
  sevenSegValue: number;
  stepperPhase: number;
  stepperAngle: number;
  halted: boolean;
  error: string | null;
  activeLine: number | null;
  stepCount: number;
  logs: Sim8051LogEntry[];
  outputSummary: string;
  inputSwitches: number; // P3/P2 selectable input byte (8 switches)
}

export interface Asm8051Program {
  instructions: Sim8051Instruction[];
  labels: Record<string, number>; // label -> instruction index
  dataAddresses: Record<string, number>; // label -> code/DB address
  codeBytes: Record<number, number>;
  errors: { line: number; message: string }[];
  totalBytes: number;
}

const OPCODE_SIZES: Record<string, number> = {
  NOP: 1, RET: 1, RETI: 1, END: 0, ORG: 0, DB: 0, EQU: 0,
  RL: 1, RLC: 1, RR: 1, RRC: 1, SWAP: 1, DA: 1,
  MUL: 1, DIV: 1, CLR: 1, CPL: 1, SETB: 2,
  INC: 1, DEC: 1, ADD: 2, ADDC: 2, SUBB: 2,
  ANL: 2, ORL: 2, XRL: 2, XCH: 1,
  MOV: 2, MOVC: 1, MOVX: 1, PUSH: 2, POP: 2,
  SJMP: 2, AJMP: 2, LJMP: 3, JMP: 1,
  ACALL: 2, LCALL: 3,
  JZ: 2, JNZ: 2, JC: 2, JNC: 2, JB: 3, JNB: 3, JBC: 3,
  DJNZ: 2, CJNE: 3
};

const OPCODE_HEX_MAP: Record<string, string> = {
  NOP: '00', MOV: '74', ADD: '24', ADDC: '34', SUBB: '94',
  INC: '04', DEC: '14', MUL: 'A4', DIV: '84',
  ANL: '54', ORL: '44', XRL: '64', CPL: 'F4', CLR: 'E4',
  RL: '23', RLC: '33', RR: '03', RRC: '13', SWAP: 'C4', DA: 'D4',
  PUSH: 'C0', POP: 'D0', XCH: 'C8', MOVX: 'E0', MOVC: '93',
  SJMP: '80', LJMP: '02', AJMP: '01', JMP: '73',
  ACALL: '11', LCALL: '12', RET: '22',
  JZ: '60', JNZ: '70', JC: '40', JNC: '50', JB: '20', JNB: '30',
  DJNZ: 'D8', CJNE: 'B4', SETB: 'D2', END: '00'
};

function toHex(val: number, width = 2): string {
  return ((val >>> 0) & ((1 << (width * 4)) - 1)).toString(16).toUpperCase().padStart(width, '0');
}

export function hex8051(val: number, width = 2): string {
  return `${toHex(val, width)}H`;
}

function computeParity(a: number): number {
  let v = a & 0xff;
  let ones = 0;
  while (v) {
    ones += v & 1;
    v >>= 1;
  }
  return ones & 1;
}

export function updatePSWParity(state: Sim8051State) {
  const p = computeParity(state.A);
  state.PSW = (state.PSW & ~1) | p;
}

function setFlag(state: Sim8051State, bit: number, val: boolean) {
  if (val) state.PSW |= (1 << bit);
  else state.PSW &= ~(1 << bit);
}

export function getPSWFlags(psw: number) {
  return {
    CY: (psw & 0x80) !== 0,
    AC: (psw & 0x40) !== 0,
    F0: (psw & 0x20) !== 0,
    RS1: (psw & 0x10) !== 0,
    RS0: (psw & 0x08) !== 0,
    OV: (psw & 0x04) !== 0,
    P: (psw & 0x01) !== 0
  };
}

export function createInitial8051State(inputSwitches = 0x55): Sim8051State {
  return {
    A: 0,
    B: 0,
    R: [0, 0, 0, 0, 0, 0, 0, 0],
    PC: 0,
    DPTR: 0,
    SP: 0x07,
    PSW: 0,
    P0: 0xff,
    P1: 0x00,
    P2: 0xff,
    P3: inputSwitches & 0xff,
    TMOD: 0,
    TH0: 0,
    TL0: 0,
    TR0: false,
    TF0: false,
    SCON: 0,
    SBUF: 0,
    TI: false,
    ram: new Array(128).fill(0),
    xram: new Array(256).fill(0),
    codeBytes: {},
    uartTx: [],
    lcdText: ['8051 READY      ', '                '],
    lcdCursor: 0,
    sevenSegValue: 0,
    stepperPhase: 0,
    stepperAngle: 0,
    halted: false,
    error: null,
    activeLine: null,
    stepCount: 0,
    logs: [],
    outputSummary: 'Ready to assemble and execute.',
    inputSwitches: inputSwitches & 0xff
  };
}

function parseNumber(raw: string, constants: Record<string, number> = {}): number | null {
  const s = raw.trim().toUpperCase();
  if (!s) return null;
  if (s in constants) return constants[s];
  if (s.startsWith("'") && s.endsWith("'") && s.length === 3) {
    return raw.trim().charCodeAt(1);
  }
  if (/^0X[0-9A-F]+$/.test(s)) return parseInt(s.slice(2), 16);
  if (/^[0-9][0-9A-F]*H$/.test(s)) return parseInt(s.slice(0, -1), 16);
  if (/^[01]+B$/.test(s)) return parseInt(s.slice(0, -1), 2);
  if (/^\d+D?$/.test(s)) return parseInt(s.replace(/D$/, ''), 10);
  return null;
}

function splitOperands(opStr: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuote = false;
  for (let i = 0; i < opStr.length; i++) {
    const ch = opStr[i];
    if (ch === "'" || ch === '"') {
      inQuote = !inQuote;
      current += ch;
    } else if (ch === ',' && !inQuote) {
      if (current.trim()) result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) result.push(current.trim());
  return result;
}

export function assemble8051(source: string): Asm8051Program {
  const lines = source.split(/\r?\n/);
  const instructions: Sim8051Instruction[] = [];
  const labels: Record<string, number> = {};
  const dataAddresses: Record<string, number> = {};
  const constants: Record<string, number> = {};
  const codeBytes: Record<number, number> = {};
  const errors: { line: number; message: string }[] = [];

  let addr = 0;

  // Pass 1: collect labels, EQU constants, DB data bytes, and instructions
  lines.forEach((origLine, idx) => {
    const lineNum = idx + 1;
    // Strip comments respecting strings
    let clean = '';
    let inStr = false;
    let quoteChar = '';
    for (let i = 0; i < origLine.length; i++) {
      const ch = origLine[i];
      if (!inStr && (ch === "'" || ch === '"')) {
        inStr = true;
        quoteChar = ch;
        clean += ch;
      } else if (inStr && ch === quoteChar) {
        inStr = false;
        clean += ch;
      } else if (!inStr && ch === ';') {
        break;
      } else {
        clean += ch;
      }
    }
    clean = clean.trim();
    if (!clean) return;

    let label: string | undefined;
    const colonIdx = clean.indexOf(':');
    if (colonIdx > 0) {
      label = clean.slice(0, colonIdx).trim().toUpperCase();
      clean = clean.slice(colonIdx + 1).trim();
    }

    if (!clean) {
      if (label) {
        labels[label] = instructions.length;
        dataAddresses[label] = addr;
      }
      return;
    }

    const equMatch = clean.match(/^([A-Za-z_]\w*)\s+EQU\s+(.+)$/i);
    if (equMatch) {
      const val = parseNumber(equMatch[2], constants);
      if (val !== null) constants[equMatch[1].toUpperCase()] = val;
      return;
    }

    const parts = clean.match(/^([A-Za-z_]\w*)(?:\s+(.*))?$/);
    if (!parts) {
      errors.push({ line: lineNum, message: `Syntax error: "${clean}"` });
      return;
    }

    const mnemonic = parts[1].toUpperCase();
    const operandsRaw = parts[2] ? splitOperands(parts[2]) : [];

    if (mnemonic === 'ORG') {
      const target = parseNumber(operandsRaw[0] ?? '0', constants);
      if (target === null) {
        errors.push({ line: lineNum, message: `Invalid ORG address: ${operandsRaw[0]}` });
      } else {
        addr = target;
      }
      return;
    }

    if (mnemonic === 'DB') {
      if (label) dataAddresses[label] = addr;
      for (const op of operandsRaw) {
        if ((op.startsWith('"') && op.endsWith('"')) || (op.startsWith("'") && op.endsWith("'") && op.length > 3)) {
          const text = op.slice(1, -1);
          for (let i = 0; i < text.length; i++) {
            codeBytes[addr++] = text.charCodeAt(i) & 0xff;
          }
        } else {
          const n = parseNumber(op, constants);
          if (n === null) {
            errors.push({ line: lineNum, message: `Invalid DB value: ${op}` });
          } else {
            codeBytes[addr++] = n & 0xff;
          }
        }
      }
      return;
    }

    if (!(mnemonic in OPCODE_SIZES)) {
      errors.push({ line: lineNum, message: `Unknown 8051 instruction: ${mnemonic}` });
      return;
    }

    if (label) {
      labels[label] = instructions.length;
      dataAddresses[label] = addr;
    }

    const bytes = OPCODE_SIZES[mnemonic];
    const resolvedOps = operandsRaw.map((op) => {
      const up = op.toUpperCase();
      if (up.startsWith('#')) {
        const inner = up.slice(1).trim();
        if (inner in constants) return `#${constants[inner]}`;
      }
      return op;
    });

    instructions.push({
      index: instructions.length,
      lineNumber: lineNum,
      address: addr,
      raw: clean,
      label,
      mnemonic,
      operands: resolvedOps,
      bytes,
      opcodeHex: OPCODE_HEX_MAP[mnemonic] ?? '00'
    });
    addr += bytes;
  });

  // Resolve DB label addresses inside immediate #LABEL moves during execution via dataAddresses
  void constants;

  return {
    instructions,
    labels,
    dataAddresses,
    codeBytes,
    errors,
    totalBytes: addr
  };
}

function readRegOrMem(state: Sim8051State, tokenRaw: string, program: Asm8051Program): number {
  const token = tokenRaw.trim().toUpperCase();
  if (token.startsWith('#')) {
    const inner = token.slice(1).trim();
    if (inner in program.dataAddresses) return program.dataAddresses[inner];
    const n = parseNumber(inner);
    return n !== null ? n : 0;
  }
  if (token === 'A' || token === 'ACC') return state.A;
  if (token === 'B') return state.B;
  if (token === 'SP') return state.SP;
  if (token === 'PSW') return state.PSW;
  if (token === 'DPTR') return state.DPTR;
  if (token === 'DPL') return state.DPTR & 0xff;
  if (token === 'DPH') return (state.DPTR >> 8) & 0xff;
  if (token === 'P0') return state.P0;
  if (token === 'P1') return state.P1;
  if (token === 'P2') return state.P2;
  if (token === 'P3') return state.P3;
  if (token === 'TMOD') return state.TMOD;
  if (token === 'TH0') return state.TH0;
  if (token === 'TL0') return state.TL0;
  if (token === 'SCON') return state.SCON;
  if (token === 'SBUF') return state.SBUF;
  if (/^R[0-7]$/.test(token)) {
    const idx = parseInt(token[1], 10);
    return state.R[idx] & 0xff;
  }
  if (token === '@R0' || token === '@R1') {
    const idx = parseInt(token[2], 10);
    const addr = state.R[idx] & 0x7f;
    return state.ram[addr] & 0xff;
  }
  if (token === '@DPTR') {
    return state.xram[state.DPTR & 0xff] & 0xff;
  }
  const directAddr = parseNumber(token);
  if (directAddr !== null) {
    if (directAddr === 0x80) return state.P0;
    if (directAddr === 0x90) return state.P1;
    if (directAddr === 0xa0) return state.P2;
    if (directAddr === 0xb0) return state.P3;
    if (directAddr === 0xe0) return state.A;
    if (directAddr === 0xf0) return state.B;
    return state.ram[directAddr & 0x7f] & 0xff;
  }
  return 0;
}

function writeRegOrMem(state: Sim8051State, tokenRaw: string, value: number) {
  const token = tokenRaw.trim().toUpperCase();
  const v8 = value & 0xff;
  if (token === 'A' || token === 'ACC') {
    state.A = v8;
    updatePSWParity(state);
    return;
  }
  if (token === 'B') {
    state.B = v8;
    return;
  }
  if (token === 'SP') {
    state.SP = v8;
    return;
  }
  if (token === 'PSW') {
    state.PSW = v8;
    return;
  }
  if (token === 'DPTR') {
    state.DPTR = value & 0xffff;
    return;
  }
  if (token === 'DPL') {
    state.DPTR = (state.DPTR & 0xff00) | v8;
    return;
  }
  if (token === 'DPH') {
    state.DPTR = ((v8 << 8) | (state.DPTR & 0xff)) & 0xffff;
    return;
  }
  if (token === 'P0') {
    state.P0 = v8;
    state.sevenSegValue = v8;
    // Also detect printable ASCII sent to P0 for LCD data
    if (v8 >= 32 && v8 <= 126 && state.lcdCursor < 32) {
      updateLcdChar(state, String.fromCharCode(v8));
    }
    return;
  }
  if (token === 'P1') {
    state.P1 = v8;
    // Check stepper motor 4-phase patterns (lower nibble)
    const nibble = v8 & 0x0f;
    const phaseMap: Record<number, number> = { 0x09: 0, 0x0c: 1, 0x06: 2, 0x03: 3, 0x08: 0, 0x04: 1, 0x02: 2, 0x01: 3 };
    if (nibble in phaseMap) {
      const nextPhase = phaseMap[nibble];
      const delta = (nextPhase - state.stepperPhase + 4) % 4;
      if (delta === 1 || delta === 3) {
        state.stepperPhase = nextPhase;
        state.stepperAngle = (state.stepperAngle + (delta === 1 ? 30 : -30) + 360) % 360;
      }
    }
    // Check 7-segment display encoding patterns
    state.sevenSegValue = v8;
    return;
  }
  if (token === 'P2') {
    state.P2 = v8;
    if (v8 >= 32 && v8 <= 126) {
      updateLcdChar(state, String.fromCharCode(v8));
    }
    return;
  }
  if (token === 'P3') {
    state.P3 = v8;
    return;
  }
  if (token === 'TMOD') {
    state.TMOD = v8;
    return;
  }
  if (token === 'TH0') {
    state.TH0 = v8;
    return;
  }
  if (token === 'TL0') {
    state.TL0 = v8;
    return;
  }
  if (token === 'SCON') {
    state.SCON = v8;
    return;
  }
  if (token === 'SBUF') {
    state.SBUF = v8;
    state.TI = true;
    const ch = v8 >= 32 && v8 <= 126 ? String.fromCharCode(v8) : `[${hex8051(v8)}]`;
    state.uartTx.push(ch);
    return;
  }
  if (/^R[0-7]$/.test(token)) {
    const idx = parseInt(token[1], 10);
    state.R[idx] = v8;
    state.ram[idx] = v8; // Keep Bank 0 synced visually
    return;
  }
  if (token === '@R0' || token === '@R1') {
    const idx = parseInt(token[2], 10);
    const addr = state.R[idx] & 0x7f;
    state.ram[addr] = v8;
    return;
  }
  if (token === '@DPTR') {
    state.xram[state.DPTR & 0xff] = v8;
    return;
  }
  const directAddr = parseNumber(token);
  if (directAddr !== null) {
    if (directAddr === 0x80) state.P0 = v8;
    else if (directAddr === 0x90) state.P1 = v8;
    else if (directAddr === 0xa0) state.P2 = v8;
    else if (directAddr === 0xb0) state.P3 = v8;
    else state.ram[directAddr & 0x7f] = v8;
  }
}

function updateLcdChar(state: Sim8051State, ch: string) {
  if (state.lcdCursor === 0 && state.lcdText[0].startsWith('8051 READY')) {
    state.lcdText = ['                ', '                '];
  }
  const lineIdx = state.lcdCursor < 16 ? 0 : 1;
  const col = state.lcdCursor % 16;
  const row = state.lcdText[lineIdx].padEnd(16, ' ');
  state.lcdText[lineIdx] = row.slice(0, col) + ch + row.slice(col + 1);
  state.lcdCursor = (state.lcdCursor + 1) % 32;
}

function findInstructionByPC(program: Asm8051Program, pc: number): Sim8051Instruction | null {
  return program.instructions.find((ins) => ins.address === pc) ?? null;
}

export function step8051(
  currentState: Sim8051State,
  program: Asm8051Program
): Sim8051State {
  const state: Sim8051State = {
    ...currentState,
    R: [...currentState.R],
    ram: [...currentState.ram],
    xram: [...currentState.xram],
    codeBytes: { ...program.codeBytes, ...currentState.codeBytes },
    uartTx: [...currentState.uartTx],
    lcdText: [currentState.lcdText[0], currentState.lcdText[1]],
    logs: [...currentState.logs]
  };

  if (state.halted) return state;

  // Map current PC to instruction index
  let insIdx = program.instructions.findIndex((i) => i.address === state.PC);
  if (insIdx === -1 && state.stepCount === 0 && program.instructions.length > 0) {
    insIdx = 0;
    state.PC = program.instructions[0].address;
  }
  const ins = insIdx >= 0 ? program.instructions[insIdx] : findInstructionByPC(program, state.PC);
  if (!ins) {
    state.halted = true;
    state.activeLine = null;
    state.outputSummary = `Execution finished · A=${hex8051(state.A)} B=${hex8051(state.B)} P1=${hex8051(state.P1)}`;
    return state;
  }

  state.activeLine = ins.lineNumber;
  const op = ins.mnemonic;
  const ops = ins.operands;
  let nextIdx = insIdx + 1;
  let jumped = false;
  let detail = '';

  const jumpToLabel = (labelName: string) => {
    const key = labelName.trim().toUpperCase();
    if (key in program.labels) {
      nextIdx = program.labels[key];
      jumped = true;
      return true;
    }
    return false;
  };

  // Increment Timer0 gently when TR0 is active
  if (state.TR0) {
    state.TL0 = (state.TL0 + 1) & 0xff;
    if (state.TL0 === 0) {
      state.TH0 = (state.TH0 + 1) & 0xff;
      if (state.TH0 === 0) state.TF0 = true;
    }
  }

  switch (op) {
    case 'NOP':
      detail = 'No operation';
      break;

    case 'END':
      state.halted = true;
      detail = 'End of program';
      break;

    case 'MOV': {
      const dst = ops[0];
      const src = ops[1];
      const val = readRegOrMem(state, src, program);
      if (dst.toUpperCase() === 'P1' && state.lcdCursor === 0 && val === 0x01) {
        state.lcdText = ['                ', '                '];
      }
      writeRegOrMem(state, dst, val);
      const is16 = dst.toUpperCase() === 'DPTR';
      detail = `${dst.toUpperCase()} ← ${is16 ? hex8051(val, 4) : hex8051(val, 2)}`;
      break;
    }

    case 'MOVX': {
      const dst = ops[0];
      const src = ops[1];
      const val = readRegOrMem(state, src, program);
      writeRegOrMem(state, dst, val);
      detail = `XRAM transfer ${dst.toUpperCase()} ← ${hex8051(val)}`;
      break;
    }

    case 'MOVC': {
      const addr = (state.A + state.DPTR) & 0xffff;
      const val = state.codeBytes[addr] ?? 0;
      state.A = val & 0xff;
      updatePSWParity(state);
      detail = `A ← CODE[${hex8051(addr, 4)}] (${hex8051(val)})`;
      break;
    }

    case 'ADD': {
      const srcVal = readRegOrMem(state, ops[1], program) & 0xff;
      const a = state.A & 0xff;
      const sum = a + srcVal;
      setFlag(state, 7, sum > 0xff);
      setFlag(state, 6, ((a & 0x0f) + (srcVal & 0x0f)) > 0x0f);
      setFlag(state, 2, ((a ^ sum) & (srcVal ^ sum) & 0x80) !== 0);
      state.A = sum & 0xff;
      updatePSWParity(state);
      detail = `A ← ${hex8051(a)} + ${hex8051(srcVal)} = ${hex8051(state.A)} (CY=${sum > 0xff ? 1 : 0})`;
      break;
    }

    case 'ADDC': {
      const srcVal = readRegOrMem(state, ops[1], program) & 0xff;
      const cy = (state.PSW & 0x80) ? 1 : 0;
      const a = state.A & 0xff;
      const sum = a + srcVal + cy;
      setFlag(state, 7, sum > 0xff);
      setFlag(state, 6, ((a & 0x0f) + (srcVal & 0x0f) + cy) > 0x0f);
      state.A = sum & 0xff;
      updatePSWParity(state);
      detail = `A ← ${hex8051(a)} + ${hex8051(srcVal)} + ${cy} = ${hex8051(state.A)}`;
      break;
    }

    case 'SUBB': {
      const srcVal = readRegOrMem(state, ops[1], program) & 0xff;
      const cy = (state.PSW & 0x80) ? 1 : 0;
      const a = state.A & 0xff;
      const diff = a - srcVal - cy;
      setFlag(state, 7, diff < 0);
      setFlag(state, 6, ((a & 0x0f) - (srcVal & 0x0f) - cy) < 0);
      setFlag(state, 2, ((a ^ srcVal) & (a ^ (diff & 0xff)) & 0x80) !== 0);
      state.A = diff & 0xff;
      updatePSWParity(state);
      detail = `A ← ${hex8051(a)} - ${hex8051(srcVal)} - ${cy} = ${hex8051(state.A)} (CY=${diff < 0 ? 1 : 0})`;
      break;
    }

    case 'MUL': {
      const prod = (state.A & 0xff) * (state.B & 0xff);
      state.A = prod & 0xff;
      state.B = (prod >> 8) & 0xff;
      setFlag(state, 7, false);
      setFlag(state, 2, state.B !== 0);
      updatePSWParity(state);
      detail = `BA ← ${hex8051(prod, 4)} (B=${hex8051(state.B)}, A=${hex8051(state.A)})`;
      break;
    }

    case 'DIV': {
      if (state.B === 0) {
        setFlag(state, 2, true);
        setFlag(state, 7, false);
        detail = 'Divide by zero (OV=1)';
      } else {
        const q = Math.floor((state.A & 0xff) / (state.B & 0xff));
        const r = (state.A & 0xff) % (state.B & 0xff);
        state.A = q & 0xff;
        state.B = r & 0xff;
        setFlag(state, 7, false);
        setFlag(state, 2, false);
        updatePSWParity(state);
        detail = `Quotient A=${hex8051(state.A)}, Remainder B=${hex8051(state.B)}`;
      }
      break;
    }

    case 'INC': {
      const target = ops[0];
      const next = readRegOrMem(state, target, program) + 1;
      writeRegOrMem(state, target, next);
      detail = `${target.toUpperCase()} ← ${target.toUpperCase() === 'DPTR' ? hex8051(next, 4) : hex8051(next)}`;
      break;
    }

    case 'DEC': {
      const target = ops[0];
      const next = readRegOrMem(state, target, program) - 1;
      writeRegOrMem(state, target, next);
      detail = `${target.toUpperCase()} ← ${hex8051(next)}`;
      break;
    }

    case 'ANL': {
      const dst = ops[0];
      const res = readRegOrMem(state, dst, program) & readRegOrMem(state, ops[1], program);
      writeRegOrMem(state, dst, res);
      detail = `${dst.toUpperCase()} ← ${hex8051(res)}`;
      break;
    }

    case 'ORL': {
      const dst = ops[0];
      const res = readRegOrMem(state, dst, program) | readRegOrMem(state, ops[1], program);
      writeRegOrMem(state, dst, res);
      detail = `${dst.toUpperCase()} ← ${hex8051(res)}`;
      break;
    }

    case 'XRL': {
      const dst = ops[0];
      const res = readRegOrMem(state, dst, program) ^ readRegOrMem(state, ops[1], program);
      writeRegOrMem(state, dst, res);
      detail = `${dst.toUpperCase()} ← ${hex8051(res)}`;
      break;
    }

    case 'CLR': {
      const target = (ops[0] ?? 'A').toUpperCase();
      if (target === 'C') setFlag(state, 7, false);
      else if (target === 'TR0') state.TR0 = false;
      else if (target === 'TF0') state.TF0 = false;
      else if (target === 'TI') state.TI = false;
      else writeRegOrMem(state, target, 0);
      detail = `Cleared ${target}`;
      break;
    }

    case 'SETB': {
      const target = (ops[0] ?? 'C').toUpperCase();
      if (target === 'C') setFlag(state, 7, true);
      else if (target === 'TR0') state.TR0 = true;
      else if (target === 'TI') state.TI = true;
      else if (target.startsWith('P')) {
        const [port, bitStr] = target.split('.');
        const bit = parseInt(bitStr ?? '0', 10);
        const cur = readRegOrMem(state, port, program);
        writeRegOrMem(state, port, cur | (1 << bit));
      }
      detail = `Set ${target} = 1`;
      break;
    }

    case 'CPL': {
      const target = (ops[0] ?? 'A').toUpperCase();
      if (target === 'C') setFlag(state, 7, (state.PSW & 0x80) === 0);
      else {
        const val = (~readRegOrMem(state, target, program)) & 0xff;
        writeRegOrMem(state, target, val);
      }
      detail = `Complemented ${target}`;
      break;
    }

    case 'RL':
      state.A = ((state.A << 1) | ((state.A >> 7) & 1)) & 0xff;
      updatePSWParity(state);
      detail = `Rotate A left → ${hex8051(state.A)}`;
      break;

    case 'RR':
      state.A = ((state.A >> 1) | ((state.A & 1) << 7)) & 0xff;
      updatePSWParity(state);
      detail = `Rotate A right → ${hex8051(state.A)}`;
      break;

    case 'SWAP':
      state.A = ((state.A & 0x0f) << 4) | ((state.A >> 4) & 0x0f);
      detail = `Swap nibbles → ${hex8051(state.A)}`;
      break;

    case 'PUSH': {
      const val = readRegOrMem(state, ops[0], program) & 0xff;
      state.SP = (state.SP + 1) & 0x7f;
      state.ram[state.SP] = val;
      detail = `PUSH ${hex8051(val)} → SP=${hex8051(state.SP)}`;
      break;
    }

    case 'POP': {
      const val = state.ram[state.SP & 0x7f] & 0xff;
      state.SP = (state.SP - 1) & 0x7f;
      writeRegOrMem(state, ops[0], val);
      detail = `POP ${ops[0].toUpperCase()} ← ${hex8051(val)}`;
      break;
    }

    case 'XCH': {
      const a = state.A;
      const b = readRegOrMem(state, ops[1], program);
      state.A = b & 0xff;
      writeRegOrMem(state, ops[1], a);
      updatePSWParity(state);
      detail = `Exchanged A (${hex8051(state.A)}) ↔ ${ops[1].toUpperCase()} (${hex8051(a)})`;
      break;
    }

    case 'DJNZ': {
      const val = (readRegOrMem(state, ops[0], program) - 1) & 0xff;
      writeRegOrMem(state, ops[0], val);
      if (val !== 0 && jumpToLabel(ops[1])) {
        detail = `${ops[0].toUpperCase()}=${hex8051(val)} ≠ 0 → jump ${ops[1].toUpperCase()}`;
      } else {
        detail = `${ops[0].toUpperCase()}=${hex8051(val)} (loop done)`;
      }
      break;
    }

    case 'CJNE': {
      const lhs = readRegOrMem(state, ops[0], program) & 0xff;
      const rhs = readRegOrMem(state, ops[1], program) & 0xff;
      setFlag(state, 7, lhs < rhs);
      if (lhs !== rhs && jumpToLabel(ops[2])) {
        detail = `${hex8051(lhs)} ≠ ${hex8051(rhs)} → jump ${ops[2].toUpperCase()} (CY=${lhs < rhs ? 1 : 0})`;
      } else {
        detail = `${hex8051(lhs)} = ${hex8051(rhs)} (CY=0)`;
      }
      break;
    }

    case 'JC':
      if ((state.PSW & 0x80) !== 0 && jumpToLabel(ops[0])) detail = `CY=1 → jump ${ops[0]}`;
      else detail = 'CY=0 (no jump)';
      break;

    case 'JNC':
      if ((state.PSW & 0x80) === 0 && jumpToLabel(ops[0])) detail = `CY=0 → jump ${ops[0]}`;
      else detail = 'CY=1 (no jump)';
      break;

    case 'JZ':
      if (state.A === 0 && jumpToLabel(ops[0])) detail = `A=0 → jump ${ops[0]}`;
      else detail = 'A≠0 (no jump)';
      break;

    case 'JNZ':
      if (state.A !== 0 && jumpToLabel(ops[0])) detail = `A≠0 → jump ${ops[0]}`;
      else detail = 'A=0 (no jump)';
      break;

    case 'JB': {
      const target = ops[0].toUpperCase();
      let set = false;
      if (target === 'TF0') set = state.TF0;
      else if (target === 'TI') set = state.TI;
      if (set && jumpToLabel(ops[1])) detail = `${target}=1 → jump ${ops[1]}`;
      else detail = `${target}=0`;
      break;
    }

    case 'JNB': {
      const target = ops[0].toUpperCase();
      let set = false;
      if (target === 'TF0') set = state.TF0;
      else if (target === 'TI') set = state.TI;
      if (!set && jumpToLabel(ops[1])) detail = `${target}=0 → jump ${ops[1]}`;
      else detail = `${target}=1`;
      break;
    }

    case 'SJMP':
    case 'AJMP':
    case 'LJMP': {
      // Detect self-loop halt idiom (HERE: SJMP HERE)
      const targetKey = (ops[0] ?? '').toUpperCase();
      if (targetKey && program.labels[targetKey] === insIdx) {
        state.halted = true;
        detail = `Halt loop (${ins.raw})`;
      } else if (jumpToLabel(ops[0])) {
        detail = `Jump → ${targetKey}`;
      }
      break;
    }

    case 'ACALL':
    case 'LCALL': {
      const targetKey = (ops[0] ?? '').toUpperCase();
      // Gracefully simulate subroutine delay calls without burning 65k cycles
      if (/DELAY/i.test(targetKey)) {
        detail = `Simulated delay subroutine ${targetKey}`;
        break;
      }
      const retAddr = ins.address + ins.bytes;
      state.SP = (state.SP + 1) & 0x7f;
      state.ram[state.SP] = retAddr & 0xff;
      state.SP = (state.SP + 1) & 0x7f;
      state.ram[state.SP] = (retAddr >> 8) & 0xff;
      if (!jumpToLabel(targetKey)) {
        detail = `Called ${targetKey}`;
      } else {
        detail = `CALL ${targetKey} (ret=${hex8051(retAddr, 4)})`;
      }
      break;
    }

    case 'RET': {
      const hi = state.ram[state.SP & 0x7f];
      state.SP = (state.SP - 1) & 0x7f;
      const lo = state.ram[state.SP & 0x7f];
      state.SP = (state.SP - 1) & 0x7f;
      const retAddr = (hi << 8) | lo;
      const targetIdx = program.instructions.findIndex((i) => i.address === retAddr);
      if (targetIdx >= 0) {
        nextIdx = targetIdx;
        jumped = true;
        detail = `RET → ${hex8051(retAddr, 4)}`;
      } else {
        state.halted = true;
        detail = 'RET (end)';
      }
      break;
    }

    default:
      detail = `Executed ${ins.raw}`;
  }

  state.stepCount += 1;
  state.logs.push({
    step: state.stepCount,
    pc: ins.address,
    instruction: ins.raw,
    detail
  });
  if (state.logs.length > 150) state.logs.shift();

  if (!state.halted) {
    if (jumped || nextIdx < program.instructions.length) {
      state.PC = program.instructions[nextIdx].address;
    } else {
      state.halted = true;
      state.outputSummary = `Completed in ${state.stepCount} steps · A=${hex8051(state.A)} B=${hex8051(state.B)} P1=${hex8051(state.P1)}`;
    }
  } else {
    state.outputSummary = `Halted after ${state.stepCount} steps · A=${hex8051(state.A)} B=${hex8051(state.B)} P1=${hex8051(state.P1)}`;
  }

  return state;
}

export function run8051Program(
  program: Asm8051Program,
  initialState?: Sim8051State,
  maxSteps = 400
): Sim8051State {
  let state = initialState ?? createInitial8051State();
  state.codeBytes = { ...program.codeBytes };
  let guard = 0;
  while (!state.halted && guard < maxSteps) {
    state = step8051(state, program);
    guard += 1;
  }
  if (guard >= maxSteps && !state.halted) {
    state.halted = true;
    state.outputSummary = `Stopped at step limit (${maxSteps}) · A=${hex8051(state.A)} B=${hex8051(state.B)} P1=${hex8051(state.P1)}`;
  }
  return state;
}
