import { ExperimentItem, MCQQuestion, ModuleId } from '../types/lab';

type BaseQ = {
  q: string;
  options: [string, string, string, string];
  ans: number;
  exp: string;
};

const POOL_8051_VIVA: BaseQ[] = [
  { q: 'What is the word size of the AT89C51 (8051) microcontroller?', options: ['4-bit', '8-bit', '16-bit', '32-bit'], ans: 1, exp: 'The 8051 processes 8-bit data through an 8-bit ALU and accumulator.' },
  { q: 'How many bytes of internal RAM are available in a standard 8051?', options: ['64 bytes', '128 bytes', '256 bytes', '512 bytes'], ans: 1, exp: 'Standard 8051/AT89C51 integrates 128 bytes of general internal RAM (00H–7FH).' },
  { q: 'What is the width of the Program Counter (PC) and DPTR in 8051?', options: ['8-bit', '12-bit', '16-bit', '20-bit'], ans: 2, exp: 'Both PC and DPTR are 16-bit registers capable of addressing 64 KB of memory.' },
  { q: 'Which crystal frequency is standard for accurate 9600 bps UART baud rate?', options: ['4 MHz', '8 MHz', '11.0592 MHz', '16 MHz'], ans: 2, exp: '11.0592 MHz divides cleanly by 12 and 32 to yield exact standard baud rates.' },
  { q: 'What is the default value of the Stack Pointer (SP) after reset?', options: ['00H', '07H', '08H', 'FFH'], ans: 1, exp: 'SP initializes to 07H so the first PUSH stores data at 08H (above Register Bank 0).' },
  { q: 'Which port of the 8051 is open-drain and needs external pull-up resistors?', options: ['Port 0', 'Port 1', 'Port 2', 'Port 3'], ans: 0, exp: 'Port 0 lacks internal pull-up resistors when used as general-purpose I/O.' },
  { q: 'How many oscillator clock cycles make one machine cycle in classic 8051?', options: ['4', '6', '12', '16'], ans: 2, exp: 'Each machine cycle comprises 12 oscillator periods (6 states).' },
  { q: 'Which flag in PSW indicates a carry out of bit 7 during ADD?', options: ['AC', 'OV', 'CY', 'P'], ans: 2, exp: 'CY (PSW.7) captures unsigned carry/borrow from MSB.' },
  { q: 'Which instruction multiplies unsigned 8-bit values in A and B?', options: ['MPY AB', 'MUL AB', 'IMUL AB', 'MULT A,B'], ans: 1, exp: 'MUL AB stores the low byte of the product in A and high byte in B.' },
  { q: 'What does DIV AB do when Register B contains 00H?', options: ['Clears A', 'Sets OV flag to 1', 'Resets MCU', 'Sets CY to 1'], ans: 1, exp: 'Divide-by-zero sets the Overflow (OV) flag to signal an undefined result.' },
  { q: 'Which instruction fetches lookup-table bytes from program ROM?', options: ['MOVX', 'MOVC A, @A+DPTR', 'MOV A, @R0', 'XCH'], ans: 1, exp: 'MOVC reads constant data from code memory using A + DPTR or A + PC.' },
  { q: 'Which SFR configures Timer 0 and Timer 1 operating modes?', options: ['TCON', 'TMOD', 'SCON', 'PCON'], ans: 1, exp: 'TMOD stores the GATE, C/T, M1, and M0 bits for both timers.' },
  { q: 'What value loaded into SCON enables 8-bit UART Mode 1 with receiver enabled?', options: ['01H', '20H', '40H', '50H'], ans: 3, exp: '50H (01010000B) selects SM1=1 (Mode 1) and REN=1.' },
  { q: 'Which instruction decrements a register and jumps if it is non-zero?', options: ['CJNE', 'DJNZ', 'JNZ', 'DECJ'], ans: 1, exp: 'DJNZ is the dedicated loop-control instruction in 8051 assembly.' },
  { q: 'How many register banks (R0–R7) exist in 8051 internal RAM?', options: ['2', '4', '8', '16'], ans: 1, exp: 'Four banks of 8 registers occupy addresses 00H–1FH, selected via RS1:RS0.' },
  { q: 'Which pin triggers a hardware reset when held HIGH for 2 machine cycles?', options: ['Pin 9 (RST)', 'Pin 18 (XTAL2)', 'Pin 29 (PSEN)', 'Pin 31 (EA)'], ans: 0, exp: 'The 8051 uses an active-HIGH reset input on Pin 9.' },
  { q: 'What is the full-step 4-phase excitation sequence commonly used for a stepper motor?', options: ['01H,02H,04H,08H', '09H,0CH,06H,03H', 'FFH,00H,FFH,00H', '55H,AAH,55H,AAH'], ans: 1, exp: 'Two-coil-on full-step sequence 09H→0CH→06H→03H provides higher holding torque.' },
  { q: 'Which instruction clears the carry flag before SUBB?', options: ['MOV C, #1', 'CLR C', 'CPL C', 'ANL C'], ans: 1, exp: 'SUBB subtracts CY too, so CLR C ensures exact subtraction without prior borrow.' },
  { q: 'Which 8051 architecture separates program and data memory spaces?', options: ['Von Neumann', 'Harvard', 'RISC-V', 'MIPS'], ans: 1, exp: 'Harvard architecture lets the CPU access code and data buses independently.' },
  { q: 'Which register holds the transmitted and received serial byte in UART?', options: ['SCON', 'SBUF', 'TH1', 'P3'], ans: 1, exp: 'Writing SBUF starts serial transmission; reading retrieves the received byte.' }
];

const POOL_8086_VIVA: BaseQ[] = [
  { q: 'How wide is the Intel 8086 data bus?', options: ['8-bit', '16-bit', '20-bit', '32-bit'], ans: 1, exp: 'The Intel 8086 is a true 16-bit microprocessor with multiplexed lines AD0–AD15.' },
  { q: 'How much physical memory can the 20-bit address bus of 8086 access?', options: ['64 KB', '256 KB', '1 MB', '4 MB'], ans: 2, exp: '2^20 bytes = 1,048,576 bytes = 1 MB of addressable memory.' },
  { q: 'How is the 20-bit physical address calculated from segment and offset?', options: ['Segment + Offset', '(Segment × 10H) + Offset', 'Segment × Offset', '(Offset × 10H) + Segment'], ans: 1, exp: 'Segment register is shifted left 4 bits (×10H) and added to the 16-bit offset.' },
  { q: 'How many bytes fit in the Intel 8086 instruction prefetch queue?', options: ['2 bytes', '4 bytes', '6 bytes', '8 bytes'], ans: 2, exp: 'The BIU contains a 6-byte FIFO queue enabling pipelined fetch/execute.' },
  { q: 'Which two functional units compose the internal 8086 architecture?', options: ['ALU & CU', 'BIU & EU', 'MMU & FPU', 'DMA & PPI'], ans: 1, exp: 'Bus Interface Unit (BIU) handles memory/queue; Execution Unit (EU) decodes and executes.' },
  { q: 'Which register acts as the implicit loop counter for LOOP and REP?', options: ['AX', 'BX', 'CX', 'DX'], ans: 2, exp: 'CX automatically decrements during LOOP and REP string operations.' },
  { q: 'Which register pair stores the 32-bit result of a 16-bit MUL BX?', options: ['AX:BX', 'DX:AX', 'CX:DX', 'BX:CX'], ans: 1, exp: 'Low word resides in AX and high word resides in DX.' },
  { q: 'Which instruction sets the Direction Flag DF=0 for auto-incrementing SI/DI?', options: ['STD', 'CLD', 'CLC', 'CLI'], ans: 1, exp: 'CLD clears DF so MOVSB increments SI and DI after each byte.' },
  { q: 'Which flag is set when the result of an arithmetic operation is zero?', options: ['CF', 'ZF', 'SF', 'OF'], ans: 1, exp: 'Zero Flag (ZF) becomes 1 whenever the destination result equals 0.' },
  { q: 'What is the difference between CMP and SUB in 8086?', options: ['CMP alters AX', 'CMP updates flags without modifying destination', 'SUB ignores CF', 'No difference'], ans: 1, exp: 'CMP performs subtraction internally strictly to update condition flags.' },
  { q: 'Which segment register points to the active stack memory?', options: ['CS', 'DS', 'SS', 'ES'], ans: 2, exp: 'SS combined with SP defines the top of stack (SS:SP).' },
  { q: 'How does SP change during a PUSH AX instruction in 8086?', options: ['SP + 1', 'SP + 2', 'SP − 1', 'SP − 2'], ans: 3, exp: '8086 stack grows downward by 2 bytes (one 16-bit word) per PUSH.' },
  { q: 'Which instruction transfers a byte from AL/AX to an external I/O port?', options: ['MOV', 'OUT', 'IN', 'LEA'], ans: 1, exp: 'OUT port, AL/AX writes data directly across the I/O bus.' },
  { q: 'What does LEA SI, [ARR] load into SI?', options: ['Value at ARR', 'Effective offset address of ARR', 'Segment DS', 'Array length'], ans: 1, exp: 'Load Effective Address computes the memory offset without dereferencing it.' },
  { q: 'Which prefix repeats MOVSB until CX reaches zero?', options: ['LOOP', 'REP', 'JMP', 'CALL'], ans: 1, exp: 'REP decrements CX and executes the following string instruction while CX ≠ 0.' },
  { q: 'How many total registers are visible as byte pairs AH/AL, BH/BL, CH/CL, DH/DL?', options: ['4 general 16-bit regs', '2 general regs', '8 segment regs', '6 index regs'], ans: 0, exp: 'AX, BX, CX, and DX can each be split into high and low 8-bit halves.' },
  { q: 'Which register is normally paired with ES for destination string ops?', options: ['SI', 'DI', 'BP', 'IP'], ans: 1, exp: 'Destination Index (DI) tracks destination offsets during MOVSB/STOSB.' },
  { q: 'Which instruction terminates CPU execution until an interrupt or reset?', options: ['NOP', 'HLT', 'RET', 'CLD'], ans: 1, exp: 'HLT enters the halt state signaling program completion.' },
  { q: 'In BCD-to-binary conversion of 47H, what is the binary result?', options: ['47H', '2FH', '3FH', '1BH'], ans: 1, exp: '4 × 10 + 7 = 47 decimal = 2FH hexadecimal.' },
  { q: 'Which IC is commonly paired with 8086 trainer kits for parallel I/O ports?', options: ['8255 PPI', '555 Timer', '741 Op-Amp', 'LM35'], ans: 0, exp: 'Intel 8255 provides three programmable 8-bit parallel ports (PA, PB, PC).' }
];

const POOL_ARDUINO_VIVA: BaseQ[] = [
  { q: 'Which microcontroller powers the Arduino Uno R3 board?', options: ['AT89C51', 'ATmega328P', 'ESP8266', 'PIC16F877A'], ans: 1, exp: 'Arduino Uno R3 uses the 8-bit AVR ATmega328P running at 16 MHz.' },
  { q: 'How many digital I/O pins does the Arduino Uno R3 provide?', options: ['8', '12', '14', '20'], ans: 2, exp: 'Pins D0 through D13 form 14 digital I/O pins (6 capable of PWM).' },
  { q: 'What is the resolution of the Arduino Uno analog-to-digital converter?', options: ['8-bit (0–255)', '10-bit (0–1023)', '12-bit (0–4095)', '16-bit'], ans: 1, exp: 'ATmega328P integrates a 10-bit ADC mapping 0–5V to 0–1023.' },
  { q: 'Which range of values is passed to analogWrite(pin, value)?', options: ['0–100', '0–255', '0–1023', '0–5000'], ans: 1, exp: 'Hardware PWM timers use 8-bit duty cycle values from 0 (0%) to 255 (100%).' },
  { q: 'Which two functions are mandatory in every Arduino sketch?', options: ['init() & run()', 'setup() & loop()', 'main() & start()', 'begin() & exec()'], ans: 1, exp: 'setup() runs once at startup; loop() executes continuously afterward.' },
  { q: 'Which pins support hardware PWM (~) on Arduino Uno R3?', options: ['D0–D5', 'D3, D5, D6, D9, D10, D11', 'A0–A5', 'D12 & D13'], ans: 1, exp: 'Six PWM-capable pins are marked with a tilde (~) on the board.' },
  { q: 'Why is a 220Ω resistor placed in series with an LED?', options: ['Increase brightness', 'Limit current to protect LED & pin', 'Convert AC to DC', 'Boost voltage'], ans: 1, exp: 'Without current limiting, excessive current can damage both LED and ATmega328P.' },
  { q: 'What formula converts HC-SR04 echo pulse duration (µs) to distance (cm)?', options: ['duration × 58', 'duration / 58', 'duration / 1023', 'duration + 343'], ans: 1, exp: 'Round-trip sound speed gives ~58 µs per centimeter of distance.' },
  { q: 'How does the resistance of an LDR change as light intensity increases?', options: ['Increases', 'Decreases', 'Remains constant', 'Becomes negative'], ans: 1, exp: 'More photons free more charge carriers, reducing LDR resistance.' },
  { q: 'Which data does the DHT11 sensor measure?', options: ['Pressure & altitude', 'Temperature & relative humidity', 'Sound & vibration', 'Magnetic field'], ans: 1, exp: 'DHT11 reports digital temperature (°C) and relative humidity (%).' },
  { q: 'Which control method sets the shaft angle (0°–180°) of an SG90 servo?', options: ['DC voltage amplitude', 'Servo pulse width (servo.write)', 'I2C address', 'ADC reading'], ans: 1, exp: 'Servo motors decode 1–2 ms pulse widths inside a 50 Hz frame.' },
  { q: 'Why is a transistor used to drive a DC motor from an Arduino pin?', options: ['Pins cannot supply high motor current', 'To slow down serial baud rate', 'To act as a display', 'To invert analogRead'], ans: 0, exp: 'Uno pins safely output ~20–40 mA, far below typical DC motor stall currents.' },
  { q: 'What is the purpose of a 1N4007 flyback diode across a DC motor?', options: ['Increase RPM', 'Suppress inductive voltage spikes', 'Measure temperature', 'Blink faster'], ans: 1, exp: 'The diode safely dissipates reverse EMF generated when switching off inductive coils.' },
  { q: 'Which baud rate is most commonly initialized in Serial.begin()?', options: ['300', '1200', '9600', '1000000'], ans: 2, exp: '9600 bits per second is the standard default for Serial Monitor labs.' },
  { q: 'What does map(val, 0, 1023, 0, 255) accomplish?', options: ['Sorts an array', 'Scales 10-bit ADC value to 8-bit PWM', 'Delays execution', 'Clears LCD'], ans: 1, exp: 'map() linearly rescales an input reading from its source range to target range.' },
  { q: 'Which function produces a square-wave frequency on a piezo buzzer?', options: ['buzz()', 'tone(pin, freq)', 'analogRead()', 'lcd.print()'], ans: 1, exp: 'tone() drives the pin with a 50% duty square wave at the given Hz.' },
  { q: 'What is the operating logic voltage of an Arduino Uno R3?', options: ['1.8 V', '3.3 V only', '5 V', '12 V'], ans: 2, exp: 'Arduino Uno digital logic and I/O operate at 5 V TTL levels.' },
  { q: 'In 4-bit mode, how many data lines connect a 16×2 LCD to Arduino?', options: ['2', '4 (D4–D7)', '8 (D0–D7)', '12'], ans: 1, exp: '4-bit mode transfers each byte as two nibbles over D4–D7 plus RS and E.' },
  { q: 'Which function moves the cursor on a 16×2 LCD to row 2, column 1?', options: ['lcd.setCursor(0, 1)', 'lcd.setCursor(1, 2)', 'lcd.move(2, 1)', 'lcd.clear(1)'], ans: 0, exp: 'Columns and rows are zero-indexed: (col 0, row 1) is row 2 start.' },
  { q: 'Which wire color conventionally represents Ground (GND) on a breadboard?', options: ['Red', 'Black / Dark Slate', 'Yellow', 'Green'], ans: 1, exp: 'Standard convention uses red for +5V VCC and black for GND.' }
];

function getModulePool(moduleId: ModuleId): BaseQ[] {
  if (moduleId === '8051') return POOL_8051_VIVA;
  if (moduleId === '8086') return POOL_8086_VIVA;
  return POOL_ARDUINO_VIVA;
}

function buildExpSpecificQuestions(exp: ExperimentItem): BaseQ[] {
  return [
    {
      q: `What is the primary objective of "${exp.title}" (${exp.code})?`,
      options: [
        exp.aim.length > 72 ? `${exp.aim.slice(0, 69)}...` : exp.aim,
        'Configure external Ethernet packet routing protocols',
        'Design a high-voltage AC induction motor starter',
        'Format an SD card using exFAT partitions'
      ],
      ans: 0,
      exp: exp.aim
    },
    {
      q: `Which expected outcome matches "${exp.title}"?`,
      options: [
        'Processor enters infinite unrecoverable fault',
        exp.expectedSummary.length > 75 ? `${exp.expectedSummary.slice(0, 72)}...` : exp.expectedSummary,
        'Zero output across all ports and registers',
        'Analog voltage permanently locked to 12 V'
      ],
      ans: 1,
      exp: exp.expectedSummary
    },
    {
      q: `Which category best classifies Experiment ${exp.number}: ${exp.title}?`,
      options: [exp.category, 'RF Microwave Design', 'Hydraulic Control', 'Cloud Virtualization'],
      ans: 0,
      exp: `${exp.title} belongs to the ${exp.category} category in the ${exp.moduleId.toUpperCase()} lab.`
    }
  ];
}

// Memoized generators ensuring exact 15 Viva Qs and 10 Assessment Qs per experiment
const vivaCache = new Map<string, MCQQuestion[]>();
const assessmentCache = new Map<string, MCQQuestion[]>();

export function getVivaQuestionsForExperiment(exp: ExperimentItem): MCQQuestion[] {
  if (vivaCache.has(exp.id)) return vivaCache.get(exp.id)!;
  const pool = getModulePool(exp.moduleId);
  const specific = buildExpSpecificQuestions(exp);
  const offset = (exp.number * 3) % pool.length;
  const picked: BaseQ[] = [...specific];
  for (let i = 0; i < 12; i++) {
    picked.push(pool[(offset + i) % pool.length]);
  }
  const result: MCQQuestion[] = picked.map((item, idx) => ({
    id: `${exp.id}-viva-${idx + 1}`,
    experimentId: exp.id,
    question: item.q,
    options: item.options,
    correctIndex: item.ans,
    explanation: item.exp
  }));
  vivaCache.set(exp.id, result);
  return result;
}

export function getAssessmentQuestionsForExperiment(exp: ExperimentItem): MCQQuestion[] {
  if (assessmentCache.has(exp.id)) return assessmentCache.get(exp.id)!;
  const pool = getModulePool(exp.moduleId);
  const specific = buildExpSpecificQuestions(exp).slice(0, 2);
  const offset = (exp.number * 5 + 7) % pool.length;
  const picked: BaseQ[] = [...specific];
  for (let i = 0; i < 8; i++) {
    picked.push(pool[(offset + i) % pool.length]);
  }
  const result: MCQQuestion[] = picked.map((item, idx) => ({
    id: `${exp.id}-quiz-${idx + 1}`,
    experimentId: exp.id,
    question: item.q,
    options: item.options,
    correctIndex: item.ans,
    explanation: item.exp
  }));
  assessmentCache.set(exp.id, result);
  return result;
}
