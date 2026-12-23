import { ExperimentItem } from '../types/lab';

export const EXPERIMENTS_8051: ExperimentItem[] = [
  {
    id: '8051-01',
    moduleId: '8051',
    number: 1,
    code: '8051-01',
    title: '8-bit Addition',
    category: 'Arithmetic',
    aim: 'To write and execute an 8051 assembly language program to add two 8-bit numbers and store the sum and carry in internal RAM.',
    requirements: ['AT89C51 Virtual Trainer Kit', '8051 Assembler & Simulator', 'Accumulator (A), Register B / R0', 'Internal RAM 30H–32H'],
    theory: [
      'The 8051 performs 8-bit binary addition using the ADD A, source instruction, placing the result in Accumulator A.',
      'If the unsigned sum exceeds FFH (255), the Carry flag (CY, PSW.7) is set to 1; otherwise CY remains 0.',
      'Auxiliary Carry (AC, PSW.6) is set if there is a carry from bit 3 to bit 4, useful for BCD arithmetic.'
    ],
    algorithm: [
      'Initialize carry register R0 to 00H.',
      'Load first 8-bit operand into Accumulator A.',
      'Add second 8-bit operand to A using ADD A, #data.',
      'Check CY flag using JNC; if CY=1, increment R0.',
      'Store sum in RAM 30H and carry in RAM 31H, then halt.'
    ],
    procedure: [
      'Review the aim, register roles, and algorithm in the left panel.',
      'Verify or edit the two 8-bit immediate operands in the code editor.',
      'Click Assemble to parse opcodes and check for syntax errors.',
      'Use Step to trace A, R0, and PSW flags instruction by instruction, or click Execute.',
      'Record the resulting A register, CY flag, and RAM locations 30H–31H.'
    ],
    program: `ORG 0000H
MOV R0, #00H      ; Clear carry counter
MOV A, #09AH      ; Load first 8-bit number (9AH)
ADD A, #085H      ; Add second 8-bit number (85H)
JNC SAVE          ; Jump if no carry generated
INC R0            ; Increment carry byte
SAVE: MOV 30H, A  ; Store sum LSB in RAM 30H
MOV 31H, R0       ; Store carry MSB in RAM 31H
MOV P1, A         ; Output sum LSB to Port 1 LEDs
HERE: SJMP HERE   ; Halt loop
END`,
    expectedSummary: '9AH + 85H = 11FH → A = 1FH, CY = 1, RAM[30H] = 1FH, RAM[31H] = 01H.',
    observations: [
      { parameter: 'Operand 1 (A)', expected: '9AH (154)', observed: '9AH', remark: 'Loaded in A' },
      { parameter: 'Operand 2', expected: '85H (133)', observed: '85H', remark: 'Immediate byte' },
      { parameter: 'Sum LSB (30H)', expected: '1FH', observed: '1FH', remark: 'Low byte output to P1' },
      { parameter: 'Carry MSB (31H)', expected: '01H', observed: '01H', remark: 'CY flag set' }
    ],
    result: 'Two 8-bit hexadecimal numbers were successfully added using the 8051 simulator and the sum and carry were stored in internal RAM.',
    hardwareFocus: ['mcu', 'leds', 'ports'],
    expectedRegisterHint: 'A=1FH, R0=01H, CY=1'
  },
  {
    id: '8051-02',
    moduleId: '8051',
    number: 2,
    code: '8051-02',
    title: '8-bit Subtraction',
    category: 'Arithmetic',
    aim: 'To write an 8051 assembly program to subtract two 8-bit numbers using SUBB and store the difference and borrow status.',
    requirements: ['AT89C51 Virtual Trainer Kit', '8051 Assembler & Simulator', 'Accumulator (A), PSW Carry Flag', 'Internal RAM 30H–31H'],
    theory: [
      'The 8051 has only Subtract With Borrow (SUBB A, source), so CY must be cleared first using CLR C.',
      'After SUBB, CY = 1 indicates a borrow (result is negative in two’s complement).'
    ],
    algorithm: [
      'Clear CY flag using CLR C and borrow register R0.',
      'Load minuend into A and execute SUBB A, #subtrahend.',
      'If CY=1, record borrow in R0.',
      'Store difference in 30H and borrow in 31H.'
    ],
    procedure: [
      'Assemble the subtraction routine.',
      'Step through CLR C and verify PSW.7 = 0.',
      'Execute SUBB and inspect A, CY, AC, and OV flags.',
      'Check Port 1 LEDs and Internal RAM 30H–31H.'
    ],
    program: `ORG 0000H
CLR C             ; Clear carry/borrow before SUBB
MOV R0, #00H      ; Clear borrow flag register
MOV A, #7CH       ; Load minuend (124)
SUBB A, #35H      ; Subtract subtrahend (53)
JNC STORE         ; Jump if no borrow
INC R0            ; Record borrow
STORE: MOV 30H, A ; Store difference in RAM 30H
MOV 31H, R0       ; Store borrow in RAM 31H
MOV P1, A         ; Show difference on Port 1
HERE: SJMP HERE
END`,
    expectedSummary: '7CH - 35H = 47H → A = 47H, CY = 0, RAM[30H] = 47H.',
    observations: [
      { parameter: 'Minuend', expected: '7CH (124)', observed: '7CH', remark: 'Loaded in A' },
      { parameter: 'Subtrahend', expected: '35H (53)', observed: '35H', remark: 'Immediate byte' },
      { parameter: 'Difference (30H)', expected: '47H (71)', observed: '47H', remark: 'Shown on P1' },
      { parameter: 'Borrow (31H)', expected: '00H', observed: '00H', remark: 'CY=0' }
    ],
    result: '8-bit subtraction was performed accurately with borrow tracking using CLR C and SUBB.',
    hardwareFocus: ['mcu', 'leds'],
    expectedRegisterHint: 'A=47H, R0=00H, CY=0'
  },
  {
    id: '8051-03',
    moduleId: '8051',
    number: 3,
    code: '8051-03',
    title: '8-bit Multiplication',
    category: 'Arithmetic',
    aim: 'To multiply two unsigned 8-bit numbers using MUL AB and store the 16-bit product in internal RAM.',
    requirements: ['AT89C51 Virtual Trainer Kit', 'Accumulator (A) & Register B', 'Internal RAM 30H–31H'],
    theory: [
      'MUL AB multiplies unsigned 8-bit integers in A and B, producing a 16-bit product.',
      'The low byte is placed in A, the high byte in B, and OV is set if B ≠ 0.'
    ],
    algorithm: [
      'Load multiplicand into A and multiplier into B.',
      'Execute MUL AB.',
      'Store low byte (A) at 30H and high byte (B) at 31H.',
      'Display product low byte on Port 1.'
    ],
    procedure: ['Assemble the code.', 'Step through MOV A, MOV B, and MUL AB.', 'Observe A, B, and OV flag.', 'Verify RAM 30H and 31H.'],
    program: `ORG 0000H
MOV A, #19H       ; Multiplicand = 25 (19H)
MOV B, #0CH       ; Multiplier = 12 (0CH)
MUL AB            ; Product = 300 = 012CH
MOV 30H, A        ; Store LSB (2CH)
MOV 31H, B        ; Store MSB (01H)
MOV P1, A         ; Show LSB on P1 LEDs
HERE: SJMP HERE
END`,
    expectedSummary: '19H × 0CH = 012CH → A = 2CH, B = 01H, OV = 1.',
    observations: [
      { parameter: 'Multiplicand (A)', expected: '19H (25)', observed: '19H', remark: 'Input 1' },
      { parameter: 'Multiplier (B)', expected: '0CH (12)', observed: '0CH', remark: 'Input 2' },
      { parameter: 'Product LSB (A)', expected: '2CH', observed: '2CH', remark: 'RAM 30H' },
      { parameter: 'Product MSB (B)', expected: '01H', observed: '01H', remark: 'OV flag = 1' }
    ],
    result: 'Unsigned 8-bit multiplication succeeded and placed the 16-bit result across B and A.',
    hardwareFocus: ['mcu', 'leds'],
    expectedRegisterHint: 'B=01H, A=2CH, OV=1'
  },
  {
    id: '8051-04',
    moduleId: '8051',
    number: 4,
    code: '8051-04',
    title: '8-bit Division',
    category: 'Arithmetic',
    aim: 'To divide an 8-bit unsigned number by another using DIV AB and store quotient and remainder.',
    requirements: ['AT89C51 Virtual Trainer Kit', 'Accumulator (A) & Register B', 'Internal RAM 30H–31H'],
    theory: [
      'DIV AB divides A by B as unsigned 8-bit integers.',
      'Quotient is stored in A and remainder in B; OV is set to 1 if dividing by zero.'
    ],
    algorithm: ['Load dividend into A and divisor into B.', 'Execute DIV AB.', 'Store quotient (A) in 30H and remainder (B) in 31H.'],
    procedure: ['Assemble the code.', 'Execute step by step.', 'Record A (quotient) and B (remainder).', 'Confirm OV=0 for nonzero divisor.'],
    program: `ORG 0000H
MOV A, #64H       ; Dividend = 100 (64H)
MOV B, #09H       ; Divisor = 9 (09H)
DIV AB            ; Q = 11 (0BH), R = 1 (01H)
MOV 30H, A        ; Store quotient
MOV 31H, B        ; Store remainder
MOV P1, A         ; Show quotient on P1 LEDs
HERE: SJMP HERE
END`,
    expectedSummary: '64H ÷ 09H → Quotient A = 0BH (11), Remainder B = 01H.',
    observations: [
      { parameter: 'Dividend', expected: '64H (100)', observed: '64H', remark: 'Loaded in A' },
      { parameter: 'Divisor', expected: '09H (9)', observed: '09H', remark: 'Loaded in B' },
      { parameter: 'Quotient (A)', expected: '0BH (11)', observed: '0BH', remark: 'RAM 30H' },
      { parameter: 'Remainder (B)', expected: '01H (1)', observed: '01H', remark: 'RAM 31H' }
    ],
    result: '8-bit division computed quotient and remainder accurately with OV=0.',
    hardwareFocus: ['mcu', 'leds'],
    expectedRegisterHint: 'A=0BH, B=01H, OV=0'
  },
  {
    id: '8051-05',
    moduleId: '8051',
    number: 5,
    code: '8051-05',
    title: 'Largest Number in an Array',
    category: 'Array & Search',
    aim: 'To find the largest 8-bit unsigned number in an array stored in internal RAM using indirect addressing.',
    requirements: ['AT89C51 Virtual Trainer Kit', 'Internal RAM 40H–44H', 'Registers R0, R2, B, A'],
    theory: [
      'Indirect addressing (@R0) allows stepping sequentially through an array in internal RAM.',
      'CJNE compares A with the current byte and sets CY=1 when A < element, letting us track the maximum.'
    ],
    algorithm: ['Populate RAM array at 40H–44H.', 'Initialize max in B with first byte.', 'Loop through remaining elements using DJNZ and CJNE.', 'Store max at 50H and show on P1.'],
    procedure: ['Assemble and run.', 'Watch R0 scan 40H through 44H.', 'Verify max value 6EH is saved at RAM 50H.'],
    program: `ORG 0000H
MOV 40H, #24H     ; Initialize 5-element array
MOV 41H, #6EH
MOV 42H, #15H
MOV 43H, #4CH
MOV 44H, #3AH
MOV R0, #40H      ; Array pointer
MOV R2, #04H      ; Comparisons count
MOV A, @R0        ; Assume first element is largest
LOOP: INC R0
MOV B, @R0
CJNE A, B, CHECK  ; Sets CY=1 if A < B
CHECK: JNC SKIP
MOV A, B          ; Update largest
SKIP: DJNZ R2, LOOP
MOV 50H, A        ; Store largest at 50H
MOV P1, A
HERE: SJMP HERE
END`,
    expectedSummary: 'Largest among [24H, 6EH, 15H, 4CH, 3AH] is 6EH → A = 6EH, RAM[50H] = 6EH.',
    observations: [
      { parameter: 'Array Start', expected: '40H–44H', observed: '5 bytes', remark: 'Internal RAM' },
      { parameter: 'Largest Value', expected: '6EH (110)', observed: '6EH', remark: 'Stored at 50H' },
      { parameter: 'Output Port P1', expected: '6EH', observed: '6EH', remark: 'Displayed on LEDs' }
    ],
    result: 'The largest unsigned byte in the array was located and stored in RAM location 50H.',
    hardwareFocus: ['mcu', 'leds'],
    expectedRegisterHint: 'A=6EH, RAM[50H]=6EH'
  },
  {
    id: '8051-06',
    moduleId: '8051',
    number: 6,
    code: '8051-06',
    title: 'Smallest Number in an Array',
    category: 'Array & Search',
    aim: 'To find the smallest 8-bit unsigned number in an array stored in internal RAM.',
    requirements: ['AT89C51 Virtual Trainer Kit', 'Internal RAM 40H–44H', 'Registers R0, R2, B, A'],
    theory: ['Using CJNE A, B, label sets CY=1 when A < B. Thus JC skips updating when A is already smaller than the element.'],
    algorithm: ['Load array at 40H–44H.', 'Initialize A with first byte.', 'For each remaining byte, compare with A; replace if smaller.', 'Store smallest at 50H.'],
    procedure: ['Assemble and execute.', 'Inspect RAM 40H–44H and 50H.', 'Verify minimum value is 12H.'],
    program: `ORG 0000H
MOV 40H, #54H
MOV 41H, #2CH
MOV 42H, #12H
MOV 43H, #7BH
MOV 44H, #38H
MOV R0, #40H
MOV R2, #04H
MOV A, @R0
NEXT: INC R0
MOV B, @R0
CJNE A, B, CMP_MIN
CMP_MIN: JC KEEP
MOV A, B          ; B is smaller, update A
KEEP: DJNZ R2, NEXT
MOV 50H, A        ; Store smallest at 50H
MOV P1, A
HERE: SJMP HERE
END`,
    expectedSummary: 'Smallest among [54H, 2CH, 12H, 7BH, 38H] is 12H → RAM[50H] = 12H.',
    observations: [
      { parameter: 'Array Length', expected: '5 bytes', observed: '5 bytes', remark: '40H–44H' },
      { parameter: 'Smallest Value', expected: '12H (18)', observed: '12H', remark: 'Stored at 50H' }
    ],
    result: 'Smallest number in the array was identified correctly using CJNE and JC.',
    hardwareFocus: ['mcu', 'leds'],
    expectedRegisterHint: 'A=12H, RAM[50H]=12H'
  },
  {
    id: '8051-07',
    moduleId: '8051',
    number: 7,
    code: '8051-07',
    title: 'Data Transfer Between Memory Locations',
    category: 'Memory',
    aim: 'To transfer a block of 5 data bytes from source RAM (30H–34H) to destination RAM (40H–44H).',
    requirements: ['AT89C51 Virtual Trainer Kit', 'Internal RAM 30H–34H & 40H–44H', 'R0, R1, R2'],
    theory: ['Register indirect addressing (@R0, @R1) enables efficient block copying across internal RAM segments.'],
    algorithm: ['Load source data at 30H–34H.', 'Point R0 to 30H, R1 to 40H, R2 to 05H.', 'Copy @R0 to @R1 via A, increment pointers, loop with DJNZ.'],
    procedure: ['Assemble and run.', 'Inspect RAM 30H–34H vs 40H–44H in the memory viewer.'],
    program: `ORG 0000H
MOV 30H, #11H
MOV 31H, #22H
MOV 32H, #33H
MOV 33H, #44H
MOV 34H, #55H
MOV R0, #30H      ; Source pointer
MOV R1, #40H      ; Destination pointer
MOV R2, #05H      ; Byte count
COPY: MOV A, @R0  ; Read source byte
MOV @R1, A        ; Write destination byte
INC R0
INC R1
DJNZ R2, COPY
MOV P1, A         ; Last copied byte (55H) on P1
HERE: SJMP HERE
END`,
    expectedSummary: 'Block [11H, 22H, 33H, 44H, 55H] copied from 30H–34H to 40H–44H.',
    observations: [
      { parameter: 'Source Block', expected: '30H–34H', observed: '11 22 33 44 55', remark: 'Initial data' },
      { parameter: 'Destination Block', expected: '40H–44H', observed: '11 22 33 44 55', remark: 'Exact match' }
    ],
    result: 'All 5 bytes were transferred cleanly from source to destination RAM addresses.',
    hardwareFocus: ['mcu', 'ports'],
    expectedRegisterHint: 'RAM[40H..44H] = 11..55'
  },
  {
    id: '8051-08',
    moduleId: '8051',
    number: 8,
    code: '8051-08',
    title: 'Ascending Order Sorting',
    category: 'Sorting',
    aim: 'To sort a 4-byte array in internal RAM in ascending order using bubble sort.',
    requirements: ['AT89C51 Virtual Trainer Kit', 'Internal RAM 30H–33H', 'Registers R0, R2, R3, A, B'],
    theory: ['Bubble sort repeatedly compares adjacent bytes and swaps them when the left element is larger than the right.'],
    algorithm: ['Load unsorted bytes into 30H–33H.', 'Run outer pass loop (N-1 passes) and inner compare/swap loop.', 'Finish with sorted bytes in 30H–33H.'],
    procedure: ['Assemble and execute.', 'Verify RAM 30H–33H holds 12H, 23H, 45H, 78H.'],
    program: `ORG 0000H
MOV 30H, #45H
MOV 31H, #12H
MOV 32H, #78H
MOV 33H, #23H
MOV R3, #03H      ; Outer pass count
OUTER: MOV R0, #30H
MOV R2, #03H      ; Inner comparisons
INNER: MOV A, @R0
INC R0
MOV B, @R0
CJNE A, B, CMP_A
CMP_A: JC NOSWAP  ; Already A < B
MOV @R0, A        ; Swap values
DEC R0
MOV @R0, B
INC R0
NOSWAP: DJNZ R2, INNER
DJNZ R3, OUTER
MOV A, 30H
MOV P1, A         ; Smallest byte on P1
HERE: SJMP HERE
END`,
    expectedSummary: 'Sorted ascending: RAM[30H..33H] = 12H, 23H, 45H, 78H.',
    observations: [
      { parameter: 'Input Array', expected: '45, 12, 78, 23', observed: 'RAM 30H–33H', remark: 'Unsorted' },
      { parameter: 'Sorted Array', expected: '12, 23, 45, 78', observed: '12, 23, 45, 78', remark: 'Ascending' }
    ],
    result: 'Array was sorted in ascending order in place inside internal RAM.',
    hardwareFocus: ['mcu', 'leds'],
    expectedRegisterHint: '30H=12H, 33H=78H'
  },
  {
    id: '8051-09',
    moduleId: '8051',
    number: 9,
    code: '8051-09',
    title: 'Descending Order Sorting',
    category: 'Sorting',
    aim: 'To sort a 4-byte array in internal RAM in descending order using bubble sort.',
    requirements: ['AT89C51 Virtual Trainer Kit', 'Internal RAM 30H–33H'],
    theory: ['Reversing the swap condition (JNC skips swapping when A >= B) places the largest byte first.'],
    algorithm: ['Store unsorted array at 30H–33H.', 'Perform N-1 bubble sort passes swapping whenever A < B.', 'Confirm descending order in RAM.'],
    procedure: ['Assemble and execute.', 'Verify RAM 30H–33H holds 89H, 56H, 34H, 10H.'],
    program: `ORG 0000H
MOV 30H, #34H
MOV 31H, #89H
MOV 32H, #10H
MOV 33H, #56H
MOV R3, #03H
OUTER: MOV R0, #30H
MOV R2, #03H
INNER: MOV A, @R0
INC R0
MOV B, @R0
CJNE A, B, CMP_D
CMP_D: JNC NOSWAP ; Already A >= B
MOV @R0, A
DEC R0
MOV @R0, B
INC R0
NOSWAP: DJNZ R2, INNER
DJNZ R3, OUTER
MOV A, 30H
MOV P1, A         ; Largest byte on P1
HERE: SJMP HERE
END`,
    expectedSummary: 'Sorted descending: RAM[30H..33H] = 89H, 56H, 34H, 10H.',
    observations: [
      { parameter: 'Input Array', expected: '34, 89, 10, 56', observed: 'Unsorted', remark: 'RAM 30H–33H' },
      { parameter: 'Sorted Output', expected: '89, 56, 34, 10', observed: '89, 56, 34, 10', remark: 'Descending' }
    ],
    result: 'Array was successfully arranged in descending order.',
    hardwareFocus: ['mcu', 'leds'],
    expectedRegisterHint: '30H=89H, 33H=10H'
  },
  {
    id: '8051-10',
    moduleId: '8051',
    number: 10,
    code: '8051-10',
    title: 'LED Interfacing',
    category: 'I/O Interfacing',
    aim: 'To interface 8 LEDs to Port 1 of the 8051 microcontroller and generate alternating/running patterns.',
    requirements: ['AT89C51 Trainer Kit', 'Port 1 LED Array (P1.0–P1.7)', 'Current limiting resistors'],
    theory: ['Port 1 is an 8-bit quasi-bidirectional port with internal pull-ups. Writing a byte to P1 immediately drives its 8 LEDs.'],
    algorithm: ['Write alternating bit pattern 55H to P1.', 'Call delay.', 'Complement A to AAH and write to P1.', 'Observe LED indicators toggling.'],
    procedure: ['Click Step repeatedly to watch P1 toggle between 55H and AAH.', 'Inspect the 3D trainer kit LED array.'],
    program: `ORG 0000H
MOV A, #55H       ; Alternating LED pattern 01010101
MOV P1, A         ; Drive Port 1 LEDs
ACALL DELAY
CPL A             ; Toggle to 10101010 (AAH)
MOV P1, A
ACALL DELAY
MOV A, #0F0H      ; Upper nibble ON
MOV P1, A
HERE: SJMP HERE
DELAY: RET
END`,
    expectedSummary: 'Port 1 LEDs step through 55H → AAH → F0H patterns.',
    observations: [
      { parameter: 'Pattern 1', expected: '55H (01010101)', observed: '55H', remark: 'Alternate LEDs ON' },
      { parameter: 'Pattern 2', expected: 'AAH (10101010)', observed: 'AAH', remark: 'Complement ON' },
      { parameter: 'Final Pattern', expected: 'F0H (11110000)', observed: 'F0H', remark: 'Upper 4 LEDs ON' }
    ],
    result: 'LED array interfacing on Port 1 was verified with alternating binary patterns.',
    hardwareFocus: ['leds', 'ports'],
    expectedRegisterHint: 'P1=F0H'
  },
  {
    id: '8051-11',
    moduleId: '8051',
    number: 11,
    code: '8051-11',
    title: 'Seven-Segment Display Interfacing',
    category: 'I/O Interfacing',
    aim: 'To interface a seven-segment LED display to Port 1 and display decimal digits 0–9 via lookup table.',
    requirements: ['AT89C51 Trainer Kit', 'Common-Cathode 7-Segment Display', 'Port 1 / DPTR'],
    theory: ['Each digit 0–9 maps to a 7-bit segment code (a–g). MOVC A, @A+DPTR fetches codes from program memory.'],
    algorithm: ['Load DPTR with segment code table address.', 'Index digits with R0 and fetch using MOVC.', 'Send code to P1 to drive seven-segment display.'],
    procedure: ['Assemble and execute.', 'Observe the 7-segment display readout updating on the virtual trainer kit.'],
    program: `ORG 0000H
MOV DPTR, #SEG_TAB
MOV R0, #05H      ; Select digit index 5
MOV A, R0
MOVC A, @A+DPTR   ; Read segment code for '5'
MOV P1, A         ; Drive 7-segment display (6DH)
MOV P0, #05H      ; Numeric indicator
HERE: SJMP HERE
SEG_TAB: DB 3FH, 06H, 5BH, 4FH, 66H, 6DH, 7DH, 07H, 7FH, 6FH
END`,
    expectedSummary: 'Digit 5 segment code 6DH fetched from lookup table and sent to P1.',
    observations: [
      { parameter: 'Digit Index', expected: '5', observed: '5', remark: 'R0 index' },
      { parameter: '7-Seg Code (CC)', expected: '6DH', observed: '6DH', remark: 'Segments a,c,d,f,g' }
    ],
    result: 'Seven-segment display interfacing using lookup table (MOVC) worked correctly.',
    hardwareFocus: ['sevenseg', 'ports'],
    expectedRegisterHint: 'A=6DH, P1=6DH'
  },
  {
    id: '8051-12',
    moduleId: '8051',
    number: 12,
    code: '8051-12',
    title: 'LCD Interfacing',
    category: 'I/O Interfacing',
    aim: 'To interface a 16×2 character LCD with the 8051 microcontroller and display a text message.',
    requirements: ['AT89C51 Trainer Kit', '16×2 Backlit LCD Module', 'Port 0 (Data Bus), Control lines'],
    theory: ['Alphanumeric LCD modules accept ASCII character bytes on D0–D7 when RS=1 and display them sequentially at the cursor.'],
    algorithm: ['Clear display line.', 'Send ASCII bytes of "8051 LAB" sequentially to Port 0.', 'Observe live text rendered on the virtual 3D LCD module.'],
    procedure: ['Assemble and execute.', 'Inspect the LCD module on the virtual 8051 trainer kit showing "8051 LAB".'],
    program: `ORG 0000H
MOV DPTR, #MSG
MOV R2, #08H      ; Length of "8051 LAB"
CLR A
NEXT: MOVC A, @A+DPTR
MOV P0, A         ; Send ASCII char to LCD data bus
INC DPTR
CLR A
DJNZ R2, NEXT
HERE: SJMP HERE
MSG: DB "8051 LAB"
END`,
    expectedSummary: 'Message "8051 LAB" transmitted to P0 and rendered on the 16×2 LCD display.',
    observations: [
      { parameter: 'Data Port', expected: 'P0', observed: 'P0', remark: '8-bit ASCII stream' },
      { parameter: 'LCD Output', expected: '8051 LAB', observed: '8051 LAB', remark: 'Displayed on Row 1' }
    ],
    result: '16×2 LCD interfacing successfully displayed the programmed string.',
    hardwareFocus: ['lcd', 'ports'],
    expectedRegisterHint: 'LCD="8051 LAB"'
  },
  {
    id: '8051-13',
    moduleId: '8051',
    number: 13,
    code: '8051-13',
    title: 'Timer and Counter Programming',
    category: 'Peripherals',
    aim: 'To configure Timer 0 in Mode 1 (16-bit timer) using TMOD, preload TH0/TL0, and start counting.',
    requirements: ['AT89C51 Trainer Kit', 'TMOD, TH0, TL0, TR0 SFRs', '11.0592 MHz Crystal'],
    theory: ['TMOD = 01H configures Timer 0 as a 16-bit timer clocked at f_osc / 12. Setting TR0 (TCON.4) starts incrementing TL0:TH0.'],
    algorithm: ['Load TMOD with 01H (Mode 1).', 'Preload TH0 = FCH, TL0 = 18H.', 'Set TR0 to start timer.', 'Run several instructions and observe TL0 incrementing.'],
    procedure: ['Assemble and step through each instruction.', 'Watch TMOD, TH0, TL0, and TR0 update live.'],
    program: `ORG 0000H
MOV TMOD, #01H    ; Timer 0 Mode 1 (16-bit)
MOV TH0, #0FCH    ; Preload high byte
MOV TL0, #18H     ; Preload low byte (~1 ms)
SETB TR0          ; Start Timer 0
NOP
NOP
NOP
MOV A, TL0        ; Sample incremented TL0
MOV P1, A
CLR TR0           ; Stop Timer 0
HERE: SJMP HERE
END`,
    expectedSummary: 'TMOD=01H, TH0=FCH, TL0 incremented above 18H while TR0=1.',
    observations: [
      { parameter: 'TMOD Mode', expected: '01H', observed: '01H', remark: '16-bit Timer 0' },
      { parameter: 'Initial TL0', expected: '18H', observed: '18H', remark: 'Preloaded count' },
      { parameter: 'Final TL0', expected: '> 18H', observed: '1CH', remark: 'Incremented while running' }
    ],
    result: 'Timer 0 Mode 1 configuration and counting were verified in simulation.',
    hardwareFocus: ['crystal', 'mcu'],
    expectedRegisterHint: 'TMOD=01H, TH0=FCH'
  },
  {
    id: '8051-14',
    moduleId: '8051',
    number: 14,
    code: '8051-14',
    title: 'Serial Communication Using UART',
    category: 'Communication',
    aim: 'To configure the 8051 UART in Mode 1 (9600 bps) and transmit ASCII characters via SBUF.',
    requirements: ['AT89C51 Trainer Kit', 'SCON, SBUF, TI SFRs', 'UART Serial Terminal'],
    theory: ['SCON = 50H enables 8-bit UART Mode 1 with receiver enabled. Writing a byte to SBUF starts serial transmission on TXD (P3.1).'],
    algorithm: ['Set SCON to 50H.', 'Load character into A and move to SBUF.', 'Repeat for each character of "OK!".'],
    procedure: ['Assemble and execute.', 'Inspect SCON, SBUF, TI, and the UART TX monitor output showing "OK!".'],
    program: `ORG 0000H
MOV TMOD, #20H    ; Timer 1 Mode 2 (auto-reload)
MOV SCON, #50H    ; Serial Mode 1, 8-bit UART
MOV SBUF, #'O'    ; Transmit 'O'
CLR TI
MOV SBUF, #'K'    ; Transmit 'K'
CLR TI
MOV SBUF, #'!'    ; Transmit '!'
MOV P1, SBUF      ; Mirror last byte
HERE: SJMP HERE
END`,
    expectedSummary: 'UART transmitted "OK!" with SCON=50H and SBUF=21H (\'!\').',
    observations: [
      { parameter: 'SCON Register', expected: '50H', observed: '50H', remark: '8-bit UART Mode 1' },
      { parameter: 'Transmitted Data', expected: 'OK!', observed: 'OK!', remark: 'Logged in UART TX' }
    ],
    result: 'Serial data transmission via SBUF succeeded and displayed on the UART terminal.',
    hardwareFocus: ['uart', 'crystal'],
    expectedRegisterHint: 'UART="OK!"'
  },
  {
    id: '8051-15',
    moduleId: '8051',
    number: 15,
    code: '8051-15',
    title: 'Stepper Motor Interfacing',
    category: 'Actuators',
    aim: 'To rotate a unipolar stepper motor using full-step 4-phase excitation sequence on Port 1.',
    requirements: ['AT89C51 Trainer Kit', 'ULN2003 Driver Interface', '4-Phase Stepper Motor'],
    theory: ['Energizing coils sequentially (09H → 0CH → 06H → 03H) rotates the permanent-magnet rotor step by step in one direction.'],
    algorithm: ['Output phase 09H to P1.', 'Call delay.', 'Output 0CH, 06H, 03H sequentially to rotate clockwise.'],
    procedure: ['Assemble and click Step to watch the 3D stepper motor rotor step 30° per phase!'],
    program: `ORG 0000H
MOV P1, #09H      ; Step 1 (1001)
ACALL DELAY
MOV P1, #0CH      ; Step 2 (1100)
ACALL DELAY
MOV P1, #06H      ; Step 3 (0110)
ACALL DELAY
MOV P1, #03H      ; Step 4 (0011)
ACALL DELAY
MOV P1, #09H      ; Complete 1 full cycle
HERE: SJMP HERE
DELAY: RET
END`,
    expectedSummary: 'Stepper rotor stepped through 4-phase excitation sequence (09H→0CH→06H→03H→09H).',
    observations: [
      { parameter: 'Excitation Sequence', expected: '09H, 0CH, 06H, 03H', observed: '4 phases', remark: 'Full-step CW' },
      { parameter: 'Driver Port', expected: 'P1.0–P1.3', observed: 'Active', remark: 'Coils energized' }
    ],
    result: 'Stepper motor rotated smoothly through the programmed full-step sequence.',
    hardwareFocus: ['leds', 'ports'],
    expectedRegisterHint: 'P1=09H, Rotor rotated'
  }
];
