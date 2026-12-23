import { ExperimentItem } from '../types/lab';

export const EXPERIMENTS_8086: ExperimentItem[] = [
  {
    id: '8086-01',
    moduleId: '8086',
    number: 1,
    code: '8086-01',
    title: '8-bit Addition',
    category: 'Arithmetic',
    aim: 'To add two 8-bit numbers using Intel 8086 registers and store the sum and carry.',
    requirements: ['Intel 8086 Virtual Trainer Kit', 'AL, BL, AH Registers', 'Flags Register (CF, ZF, PF, SF, AF)'],
    theory: ['8-bit addition in 8086 uses ADD AL, BL and sets CF if the sum exceeds FFH.'],
    algorithm: ['Clear AH.', 'Load operands into AL and BL.', 'Execute ADD AL, BL.', 'If CF=1, increment AH.', 'Store result to memory.'],
    procedure: ['Assemble program.', 'Step through MOV and ADD.', 'Inspect AX, AH, AL, and FLAGS.'],
    program: `MOV AH, 00H       ; Clear carry byte
MOV AL, 0A5H      ; First 8-bit operand (165)
MOV BL, 78H       ; Second 8-bit operand (120)
ADD AL, BL        ; AL = 1DH, CF = 1
JNC DONE
INC AH            ; AH = 01H (carry)
DONE: MOV [0200H], AX
OUT 00H, AL       ; Output LSB to I/O LEDs
HLT`,
    expectedSummary: 'A5H + 78H = 011DH → AX = 011DH, CF = 1.',
    observations: [
      { parameter: 'AL (Operand 1)', expected: 'A5H', observed: 'A5H', remark: 'Input 1' },
      { parameter: 'BL (Operand 2)', expected: '78H', observed: '78H', remark: 'Input 2' },
      { parameter: 'Sum AX', expected: '011DH', observed: '011DH', remark: 'AH=carry, AL=sum' }
    ],
    result: '8-bit addition executed cleanly on the 8086 processor with carry flag capture.',
    hardwareFocus: ['cpu', 'addr-bus', 'leds'],
    expectedRegisterHint: 'AX=011DH, CF=1'
  },
  {
    id: '8086-02',
    moduleId: '8086',
    number: 2,
    code: '8086-02',
    title: '16-bit Addition',
    category: 'Arithmetic',
    aim: 'To add two 16-bit numbers in AX and BX and capture the carry in CX.',
    requirements: ['Intel 8086 Trainer Kit', 'AX, BX, CX Registers', 'Data Segment Memory'],
    theory: ['Intel 8086 natively executes 16-bit arithmetic on AX, BX, CX, and DX in a single ADD instruction.'],
    algorithm: ['Load first word into AX and second word into BX.', 'Execute ADD AX, BX.', 'Increment CX if CF=1.', 'Store AX at [0200H].'],
    procedure: ['Assemble and run.', 'Check AX, CX, CF, and memory viewer at 0200H.'],
    program: `MOV CX, 0000H     ; Clear carry word
MOV AX, 9A45H     ; Operand 1 (16-bit)
MOV BX, 8B32H     ; Operand 2 (16-bit)
ADD AX, BX        ; AX = 2577H, CF = 1
JNC STORE
INC CX            ; Carry = 0001H
STORE: MOV [0200H], AX
MOV [0202H], CX
HLT`,
    expectedSummary: '9A45H + 8B32H = 12577H → AX = 2577H, CX = 0001H, CF = 1.',
    observations: [
      { parameter: 'Operand 1 (AX)', expected: '9A45H', observed: '9A45H', remark: '16-bit word' },
      { parameter: 'Operand 2 (BX)', expected: '8B32H', observed: '8B32H', remark: '16-bit word' },
      { parameter: 'Result AX', expected: '2577H', observed: '2577H', remark: 'Carry CX=0001H' }
    ],
    result: '16-bit addition produced the exact sum and carry word.',
    hardwareFocus: ['cpu', 'data-bus', 'sevenseg'],
    expectedRegisterHint: 'AX=2577H, CX=0001H'
  },
  {
    id: '8086-03',
    moduleId: '8086',
    number: 3,
    code: '8086-03',
    title: '8-bit Subtraction',
    category: 'Arithmetic',
    aim: 'To subtract two 8-bit numbers using SUB AL, BL and inspect borrow flag CF.',
    requirements: ['Intel 8086 Trainer Kit', 'AL, BL, FLAGS'],
    theory: ['SUB computes dst − src and sets CF=1 when borrow occurs, ZF=1 when equal.'],
    algorithm: ['Load minuend into AL, subtrahend into BL.', 'Execute SUB AL, BL.', 'Store result to memory.'],
    procedure: ['Assemble and execute.', 'Verify AL and flag updates.'],
    program: `MOV AX, 0000H
MOV AL, 9EH       ; Minuend (158)
MOV BL, 46H       ; Subtrahend (70)
SUB AL, BL        ; AL = 58H (88), CF = 0
MOV [0200H], AX
OUT 00H, AL
HLT`,
    expectedSummary: '9EH − 46H = 58H → AL = 58H, CF = 0.',
    observations: [
      { parameter: 'Minuend (AL)', expected: '9EH', observed: '9EH', remark: '158 dec' },
      { parameter: 'Subtrahend (BL)', expected: '46H', observed: '46H', remark: '70 dec' },
      { parameter: 'Difference (AL)', expected: '58H', observed: '58H', remark: '88 dec' }
    ],
    result: '8-bit subtraction completed accurately with CF=0.',
    hardwareFocus: ['cpu', 'leds'],
    expectedRegisterHint: 'AL=58H, CF=0'
  },
  {
    id: '8086-04',
    moduleId: '8086',
    number: 4,
    code: '8086-04',
    title: '16-bit Subtraction',
    category: 'Arithmetic',
    aim: 'To subtract two 16-bit numbers using SUB AX, BX and record the result in memory.',
    requirements: ['Intel 8086 Trainer Kit', 'AX, BX Registers'],
    theory: ['16-bit subtraction updates CF, ZF, SF, PF, and AF flags across full word width.'],
    algorithm: ['Load 16-bit minuend into AX and subtrahend into BX.', 'Execute SUB AX, BX.', 'Store AX at [0200H].'],
    procedure: ['Assemble and execute.', 'Check AX, FLAGS, and 7-segment hex display.'],
    program: `MOV AX, 7856H     ; First 16-bit word
MOV BX, 3421H     ; Second 16-bit word
SUB AX, BX        ; AX = 4435H
MOV [0200H], AX
HLT`,
    expectedSummary: '7856H − 3421H = 4435H → AX = 4435H.',
    observations: [
      { parameter: 'AX Input', expected: '7856H', observed: '7856H', remark: 'Minuend' },
      { parameter: 'BX Input', expected: '3421H', observed: '3421H', remark: 'Subtrahend' },
      { parameter: 'AX Result', expected: '4435H', observed: '4435H', remark: 'Shown on 7-Seg' }
    ],
    result: '16-bit subtraction was executed and displayed in hexadecimal.',
    hardwareFocus: ['cpu', 'sevenseg'],
    expectedRegisterHint: 'AX=4435H'
  },
  {
    id: '8086-05',
    moduleId: '8086',
    number: 5,
    code: '8086-05',
    title: 'Multiplication',
    category: 'Arithmetic',
    aim: 'To multiply two unsigned 16-bit numbers and store the 32-bit product in DX:AX.',
    requirements: ['Intel 8086 Trainer Kit', 'AX, BX, DX Registers'],
    theory: ['MUL BX multiplies AX × BX, storing the low 16 bits in AX and the high 16 bits in DX.'],
    algorithm: ['Load multiplicand into AX and multiplier into BX.', 'Execute MUL BX.', 'Save AX and DX in memory.'],
    procedure: ['Assemble and run.', 'Verify AX (low word) and DX (high word).'],
    program: `MOV AX, 0120H     ; 288 decimal
MOV BX, 0040H     ; 64 decimal
MUL BX            ; DX:AX = 0000:4800H (18432)
MOV [0200H], AX
MOV [0202H], DX
HLT`,
    expectedSummary: '0120H × 0040H = 4800H → AX = 4800H, DX = 0000H.',
    observations: [
      { parameter: 'AX × BX', expected: '0120H × 0040H', observed: '0000:4800H', remark: '18,432 decimal' }
    ],
    result: '16-bit multiplication succeeded with exact DX:AX product.',
    hardwareFocus: ['cpu', 'sevenseg'],
    expectedRegisterHint: 'DX=0000H, AX=4800H'
  },
  {
    id: '8086-06',
    moduleId: '8086',
    number: 6,
    code: '8086-06',
    title: 'Division',
    category: 'Arithmetic',
    aim: 'To divide a 32-bit unsigned dividend in DX:AX by a 16-bit divisor in BX.',
    requirements: ['Intel 8086 Trainer Kit', 'DX, AX, BX Registers'],
    theory: ['DIV BX places the 16-bit quotient in AX and remainder in DX.'],
    algorithm: ['Clear DX.', 'Load dividend in AX and divisor in BX.', 'Execute DIV BX.', 'Store quotient and remainder.'],
    procedure: ['Assemble and step.', 'Observe AX (quotient) and DX (remainder).'],
    program: `MOV DX, 0000H     ; High word of dividend
MOV AX, 0064H     ; Dividend = 100
MOV BX, 0007H     ; Divisor = 7
DIV BX            ; Q = 14 (000EH), R = 2 (0002H)
MOV [0200H], AX
MOV [0202H], DX
HLT`,
    expectedSummary: '100 ÷ 7 → Quotient AX = 000EH (14), Remainder DX = 0002H (2).',
    observations: [
      { parameter: 'Quotient (AX)', expected: '000EH (14)', observed: '000EH', remark: 'Saved at 0200H' },
      { parameter: 'Remainder (DX)', expected: '0002H (2)', observed: '0002H', remark: 'Saved at 0202H' }
    ],
    result: 'Unsigned division produced correct quotient and remainder.',
    hardwareFocus: ['cpu', 'memory'],
    expectedRegisterHint: 'AX=000EH, DX=0002H'
  },
  {
    id: '8086-07',
    moduleId: '8086',
    number: 7,
    code: '8086-07',
    title: 'Largest Number in an Array',
    category: 'Array & Search',
    aim: 'To find the largest 8-bit element in a data array stored in memory using SI and CMP.',
    requirements: ['Intel 8086 Trainer Kit', 'SI, CX, AL Registers', 'Data Segment Memory'],
    theory: ['CMP sets flags identical to SUB without altering AL. JAE skips replacing AL if AL ≥ [SI].'],
    algorithm: ['Point SI to array ARR and load count in CX.', 'Initialize AL with [SI].', 'Compare each remaining byte and update AL if larger.'],
    procedure: ['Assemble and execute.', 'Verify AL = 82H and RAM[0200H] = 82H.'],
    program: `ARR DB 14H, 82H, 39H, 5CH, 21H
LEA SI, [ARR]     ; Load array offset
MOV CX, 0004H     ; Remaining comparisons
MOV AL, [SI]      ; Initial max
NEXT: INC SI
CMP AL, [SI]
JAE SKIP          ; Keep AL if AL >= [SI]
MOV AL, [SI]
SKIP: LOOP NEXT
MOV [0200H], AL
OUT 00H, AL
HLT`,
    expectedSummary: 'Largest byte in [14H, 82H, 39H, 5CH, 21H] is 82H.',
    observations: [
      { parameter: 'Array Elements', expected: '5 bytes', observed: '14 82 39 5C 21', remark: 'In DS memory' },
      { parameter: 'Largest (AL)', expected: '82H', observed: '82H', remark: 'Stored at 0200H' }
    ],
    result: 'Largest element was located correctly using indexed addressing.',
    hardwareFocus: ['memory', 'data-bus'],
    expectedRegisterHint: 'AL=82H'
  },
  {
    id: '8086-08',
    moduleId: '8086',
    number: 8,
    code: '8086-08',
    title: 'Smallest Number in an Array',
    category: 'Array & Search',
    aim: 'To find the smallest 8-bit unsigned element in an array in memory.',
    requirements: ['Intel 8086 Trainer Kit', 'SI, CX, AL Registers'],
    theory: ['Using JBE keeps AL unchanged whenever AL ≤ [SI].'],
    algorithm: ['Point SI to ARR.', 'Load first element into AL.', 'Iterate CX times replacing AL whenever [SI] < AL.'],
    procedure: ['Assemble and execute.', 'Confirm AL = 0DH.'],
    program: `ARR DB 44H, 29H, 0DH, 61H, 33H
LEA SI, [ARR]
MOV CX, 0004H
MOV AL, [SI]
FIND: INC SI
CMP AL, [SI]
JBE KEEP
MOV AL, [SI]
KEEP: LOOP FIND
MOV [0200H], AL
OUT 00H, AL
HLT`,
    expectedSummary: 'Smallest byte in [44H, 29H, 0DH, 61H, 33H] is 0DH.',
    observations: [{ parameter: 'Smallest (AL)', expected: '0DH', observed: '0DH', remark: 'Stored at 0200H' }],
    result: 'Smallest array value was accurately identified.',
    hardwareFocus: ['memory', 'leds'],
    expectedRegisterHint: 'AL=0DH'
  },
  {
    id: '8086-09',
    moduleId: '8086',
    number: 9,
    code: '8086-09',
    title: 'Ascending Order Sorting',
    category: 'Sorting',
    aim: 'To sort a 4-byte array in ascending order using bubble sort in 8086 assembly.',
    requirements: ['Intel 8086 Trainer Kit', 'SI, BX, CX, AL, BL'],
    theory: ['Nested loops with CMP and XCHG/MOV reorder array elements directly in Data Segment memory.'],
    algorithm: ['Set outer pass count BX=3.', 'Walk adjacent pairs swapping if AL > BL.', 'Inspect sorted bytes at ARR.'],
    procedure: ['Assemble and run.', 'Check Memory Viewer starting at 0100H.'],
    program: `ARR DB 55H, 11H, 44H, 22H
MOV BX, 0003H     ; Outer passes
OUTER: LEA SI, [ARR]
MOV CX, 0003H     ; Inner comparisons
INNER: MOV AL, [SI]
MOV DL, [SI+1]
CMP AL, DL
JBE NOSWAP
MOV [SI], DL
MOV [SI+1], AL
NOSWAP: INC SI
LOOP INNER
DEC BX
JNZ OUTER
MOV AL, [ARR]
HLT`,
    expectedSummary: 'Sorted ascending: [11H, 22H, 44H, 55H].',
    observations: [{ parameter: 'Sorted Array', expected: '11 22 44 55', observed: '11 22 44 55', remark: 'At DS:0100H' }],
    result: 'Array was sorted in ascending order using bubble sort.',
    hardwareFocus: ['memory', 'data-bus'],
    expectedRegisterHint: '0100H..0103H = 11..55'
  },
  {
    id: '8086-10',
    moduleId: '8086',
    number: 10,
    code: '8086-10',
    title: 'Descending Order Sorting',
    category: 'Sorting',
    aim: 'To sort a 4-byte array in descending order using 8086 assembly.',
    requirements: ['Intel 8086 Trainer Kit', 'SI, BX, CX, AL, DL'],
    theory: ['Swapping when AL < DL (skipping via JAE) yields descending order.'],
    algorithm: ['Perform N−1 bubble sort passes swapping adjacent bytes whenever left < right.'],
    procedure: ['Assemble and run.', 'Verify Memory Viewer at DS:0100H shows 77, 50, 32, 18.'],
    program: `ARR DB 32H, 77H, 18H, 50H
MOV BX, 0003H
OUTER: LEA SI, [ARR]
MOV CX, 0003H
INNER: MOV AL, [SI]
MOV DL, [SI+1]
CMP AL, DL
JAE NOSWAP
MOV [SI], DL
MOV [SI+1], AL
NOSWAP: INC SI
LOOP INNER
DEC BX
JNZ OUTER
MOV AL, [ARR]
HLT`,
    expectedSummary: 'Sorted descending: [77H, 50H, 32H, 18H].',
    observations: [{ parameter: 'Sorted Array', expected: '77 50 32 18', observed: '77 50 32 18', remark: 'At DS:0100H' }],
    result: 'Array sorted in descending order cleanly.',
    hardwareFocus: ['memory', 'data-bus'],
    expectedRegisterHint: 'AL=77H'
  },
  {
    id: '8086-11',
    moduleId: '8086',
    number: 11,
    code: '8086-11',
    title: 'Block Data Transfer',
    category: 'Memory & Strings',
    aim: 'To copy a block of 6 bytes from source address 0100H to destination address 0300H using REP MOVSB.',
    requirements: ['Intel 8086 Trainer Kit', 'SI, DI, CX, DF Flag'],
    theory: ['CLD clears Direction Flag so MOVSB auto-increments SI and DI after every byte transfer.'],
    algorithm: ['Load source offset in SI, destination offset in DI, count in CX.', 'Clear DF using CLD.', 'Execute REP MOVSB.'],
    procedure: ['Assemble and execute.', 'Compare memory block 0100H vs 0300H.'],
    program: `SRC DB 0AH, 0BH, 0CH, 0DH, 0EH, 0FH
LEA SI, [SRC]     ; Source offset (0100H)
MOV DI, 0300H     ; Destination offset
MOV CX, 0006H     ; Transfer 6 bytes
CLD               ; Increment SI & DI
REP MOVSB
HLT`,
    expectedSummary: '6 bytes copied from DS:0100H to DS:0300H, CX decremented to 0000H.',
    observations: [
      { parameter: 'Source (0100H)', expected: '0A..0F', observed: '0A 0B 0C 0D 0E 0F', remark: 'Initial block' },
      { parameter: 'Dest (0300H)', expected: '0A..0F', observed: '0A 0B 0C 0D 0E 0F', remark: 'Verified copy' }
    ],
    result: 'Block data transfer completed via REP MOVSB with CX=0000H.',
    hardwareFocus: ['data-bus', 'memory'],
    expectedRegisterHint: 'CX=0000H, DI=0306H'
  },
  {
    id: '8086-12',
    moduleId: '8086',
    number: 12,
    code: '8086-12',
    title: 'Factorial Calculation',
    category: 'Algorithms',
    aim: 'To compute the factorial of a positive integer (5!) using iterative multiplication.',
    requirements: ['Intel 8086 Trainer Kit', 'AX, CX Registers'],
    theory: ['n! = n × (n−1) × … × 1. Starting AX=1 and looping MUL CX yields 5! = 120 = 0078H.'],
    algorithm: ['Initialize AX=1 and CX=N (5).', 'Multiply AX by CX and loop until CX=0.', 'Store result at [0200H].'],
    procedure: ['Assemble and step through each loop iteration.', 'Observe AX progress: 1 → 5 → 20 → 60 → 120 (0078H).'],
    program: `MOV AX, 0001H     ; Result accumulator
MOV CX, 0005H     ; Compute 5!
FACT: MUL CX      ; AX = AX * CX
LOOP FACT
MOV [0200H], AX   ; Store 0078H (120)
OUT 00H, AL
HLT`,
    expectedSummary: '5! = 120 decimal = 0078H → AX = 0078H.',
    observations: [
      { parameter: 'Input N', expected: '5', observed: '0005H', remark: 'CX counter' },
      { parameter: 'Factorial AX', expected: '0078H (120)', observed: '0078H', remark: 'Stored at 0200H' }
    ],
    result: 'Factorial of 5 was calculated as 120 (0078H) using LOOP and MUL.',
    hardwareFocus: ['cpu', 'sevenseg'],
    expectedRegisterHint: 'AX=0078H'
  },
  {
    id: '8086-13',
    moduleId: '8086',
    number: 13,
    code: '8086-13',
    title: 'String Operations',
    category: 'Memory & Strings',
    aim: 'To copy an ASCII string "MPMC8086" from source memory to destination memory using string instructions.',
    requirements: ['Intel 8086 Trainer Kit', 'SI, DI, CX, DF Flag'],
    theory: ['8086 dedicated string instructions (MOVSB/MOVSW) dramatically accelerate character array manipulation.'],
    algorithm: ['Store ASCII string "MPMC8086" in data memory.', 'Set SI, DI=0300H, CX=8.', 'Execute CLD and REP MOVSB.'],
    procedure: ['Assemble and run.', 'Inspect ASCII bytes at DS:0300H in the Memory Viewer.'],
    program: `STR1 DB "MPMC8086"
LEA SI, [STR1]
MOV DI, 0300H
MOV CX, 0008H
CLD
REP MOVSB
HLT`,
    expectedSummary: 'String "MPMC8086" copied from DS:0100H to DS:0300H.',
    observations: [{ parameter: 'Copied String', expected: 'MPMC8086', observed: '8 ASCII bytes', remark: 'At DS:0300H' }],
    result: 'ASCII string copy succeeded using CLD and REP MOVSB.',
    hardwareFocus: ['data-bus', 'memory'],
    expectedRegisterHint: 'CX=0000H, SI=0108H'
  },
  {
    id: '8086-14',
    moduleId: '8086',
    number: 14,
    code: '8086-14',
    title: 'BCD to Binary Conversion',
    category: 'Code Conversion',
    aim: 'To convert a packed 2-digit BCD number (e.g., 47H representing decimal 47) into pure binary (2FH).',
    requirements: ['Intel 8086 Trainer Kit', 'AL, AH, BL Registers'],
    theory: ['Extract tens digit by masking upper nibble and shifting right 4 bits, multiply by 10 (0AH), then add units digit.'],
    algorithm: ['Load packed BCD byte into AL.', 'Mask lower nibble for units (BL).', 'Shift upper nibble right 4 bits, multiply by 0AH.', 'Add units to obtain pure binary.'],
    procedure: ['Assemble and execute.', 'Verify AL = 2FH (47 decimal).'],
    program: `MOV AL, 47H       ; Packed BCD for decimal 47
MOV BL, AL        ; Copy original byte
AND BL, 0FH       ; Isolate units digit (07H)
AND AL, 0F0H      ; Isolate tens nibble (40H)
SHR AL, 4         ; Move tens digit to low nibble (04H)
MOV CL, 0AH       ; Multiplier = 10
MUL CL            ; AX = 40 (28H)
ADD AL, BL        ; AL = 2FH (47 binary)
MOV [0200H], AL
HLT`,
    expectedSummary: 'Packed BCD 47H → Binary 2FH (47 decimal).',
    observations: [
      { parameter: 'BCD Input', expected: '47H', observed: '47H', remark: '4 tens + 7 units' },
      { parameter: 'Binary Output (AL)', expected: '2FH (47)', observed: '2FH', remark: 'Exact match' }
    ],
    result: 'Packed BCD was converted accurately to binary using bitwise masking and SHR.',
    hardwareFocus: ['cpu', 'sevenseg'],
    expectedRegisterHint: 'AL=2FH'
  },
  {
    id: '8086-15',
    moduleId: '8086',
    number: 15,
    code: '8086-15',
    title: 'LED and Seven-Segment Interfacing',
    category: 'I/O Interfacing',
    aim: 'To output binary and hexadecimal data to I/O port 00H to drive trainer kit LEDs and seven-segment display.',
    requirements: ['Intel 8086 Trainer Kit', '8255 I/O Port 00H', 'LEDs & 7-Segment Display'],
    theory: ['The OUT port, AX/AL instruction drives the I/O bus to latch data onto external LED indicators and displays.'],
    algorithm: ['Load display value into AX.', 'Push to stack to verify SS:SP.', 'Output to port 00H via OUT.', 'Halt processor.'],
    procedure: ['Assemble and execute.', 'Inspect LEDs, 7-segment display (1234), and Stack Viewer.'],
    program: `MOV AX, 1234H     ; Hex pattern to display
PUSH AX           ; Verify stack operation
OUT 00H, AX       ; Send to LEDs & 7-Segment display
MOV BX, 00AAH     ; Secondary I/O test value
HLT`,
    expectedSummary: 'AX=1234H latched to Port 00H LEDs (34H) and quad 7-segment display (1234).',
    observations: [
      { parameter: 'Output Port 00H', expected: '1234H', observed: '1234H', remark: 'I/O Bus Active' },
      { parameter: '7-Segment Display', expected: '1234', observed: '1234', remark: 'Hex readout' }
    ],
    result: 'LED array and quad seven-segment display interfacing succeeded through I/O port 00H.',
    hardwareFocus: ['io', 'leds', 'sevenseg'],
    expectedRegisterHint: 'AX=1234H, 7SEG=1234'
  }
];
