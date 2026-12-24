import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateArduinoCircuit } from './arduinoCircuitSolver';
import {
  compileArduinoSketch,
  createInitialArduinoState,
  DEFAULT_ARDUINO_SENSORS,
  stepArduinoLoop
} from './simArduino';
import { EXPERIMENTS_ARDUINO } from '../data/experimentsArduino';
import { STARTER_CUSTOM_PROJECTS } from '../hooks/useCustomProjects';
import type { CircuitComponentDef } from '../types/lab';

test('LED requires both signal wire and GND return path, and warns without series resistor', () => {
  const sketch = compileArduinoSketch(`
    void setup() { pinMode(13, OUTPUT); }
    void loop() { digitalWrite(13, HIGH); }
  `);
  const components = [
    { id: 'r1', type: 'resistor' as const, label: '1kΩ', x: 100, y: 100, rotation: 0 },
    { id: 'led1', type: 'led-red' as const, label: 'LED', x: 200, y: 100, rotation: 0 }
  ];

  // 1) Properly wired with resistor + GND
  const fullWires = [
    { id: 'w1', from: 'uno:D13', to: 'r1:P1', color: '#16a34a', kind: 'signal' as const },
    { id: 'w2', from: 'r1:P2', to: 'led1:A', color: '#f59e0b', kind: 'signal' as const },
    { id: 'w3', from: 'led1:K', to: 'uno:GND3', color: '#1e293b', kind: 'ground' as const }
  ];
  const s1 = stepArduinoLoop(createInitialArduinoState(), sketch, DEFAULT_ARDUINO_SENSORS, { components, wires: fullWires });
  const e1 = evaluateArduinoCircuit(components, fullWires, s1, DEFAULT_ARDUINO_SENSORS);
  assert.equal(e1.leds.led1.status, 'on');
  assert.equal(e1.leds.led1.level, 1);
  assert.equal(e1.leds.led1.hasResistor, true);
  assert.equal(e1.errorCount, 0);

  // 2) Missing GND wire -> LED MUST stay OFF
  const noGndWires = fullWires.filter((w) => w.id !== 'w3');
  const e2 = evaluateArduinoCircuit(components, noGndWires, s1, DEFAULT_ARDUINO_SENSORS);
  assert.equal(e2.leds.led1.status, 'no-gnd');
  assert.equal(e2.leds.led1.level, 0);
  assert.equal(e2.errorCount, 1);

  // 3) Missing signal wire -> LED MUST stay OFF
  const noSigWires = fullWires.filter((w) => w.id !== 'w1');
  const e3 = evaluateArduinoCircuit(components, noSigWires, s1, DEFAULT_ARDUINO_SENSORS);
  assert.equal(e3.leds.led1.status, 'no-signal');
  assert.equal(e3.leds.led1.level, 0);

  // 4) Direct signal -> LED without resistor -> lights up WITH warning
  const noResWires = [
    { id: 'w1', from: 'uno:D13', to: 'led1:A', color: '#ef4444', kind: 'signal' as const },
    { id: 'w3', from: 'led1:K', to: 'uno:GND3', color: '#1e293b', kind: 'ground' as const }
  ];
  const e4 = evaluateArduinoCircuit(components, noResWires, s1, DEFAULT_ARDUINO_SENSORS);
  assert.equal(e4.leds.led1.status, 'no-resistor-warn');
  assert.equal(e4.leds.led1.level, 1);
  assert.equal(e4.warnCount, 1);
});

test('Breadboard power rails conduct horizontally between L and R anchors', () => {
  const sketch = compileArduinoSketch(`
    void setup() { pinMode(13, OUTPUT); }
    void loop() { digitalWrite(13, HIGH); }
  `);
  const components = [
    { id: 'r1', type: 'resistor' as const, label: '1kΩ', x: 100, y: 100, rotation: 0 },
    { id: 'led1', type: 'led-red' as const, label: 'LED', x: 200, y: 100, rotation: 0 }
  ];
  const wires = [
    { id: 'w1', from: 'uno:D13', to: 'r1:P1', color: '#16a34a', kind: 'signal' as const },
    { id: 'w2', from: 'r1:P2', to: 'led1:A', color: '#f59e0b', kind: 'signal' as const },
    { id: 'w3', from: 'led1:K', to: 'bb:TOP-R', color: '#1e293b', kind: 'ground' as const },
    { id: 'w4', from: 'uno:GND3', to: 'bb:TOP-L', color: '#1e293b', kind: 'ground' as const }
  ];
  const s = stepArduinoLoop(createInitialArduinoState(), sketch, DEFAULT_ARDUINO_SENSORS, { components, wires });
  const ev = evaluateArduinoCircuit(components, wires, s, DEFAULT_ARDUINO_SENSORS);
  assert.equal(ev.leds.led1.status, 'on');
  assert.equal(ev.leds.led1.hasGnd, true);
  assert.equal(ev.activeWireIds.size, 4);
});

test('Potentiometer analogRead(A0) returns 0 unless VCC, GND, and SIG are all wired', () => {
  const sketch = compileArduinoSketch(`
    void setup() { Serial.begin(9600); }
    void loop() { int v = analogRead(A0); Serial.println(v); }
  `);
  const components = [
    { id: 'pot1', type: 'potentiometer' as const, label: 'Pot', x: 100, y: 100, rotation: 0 }
  ];
  const sensors = { ...DEFAULT_ARDUINO_SENSORS, pot: 777 };

  // Complete wiring
  const fullWires = [
    { id: 'w1', from: 'uno:A0', to: 'pot1:SIG', color: '#f59e0b', kind: 'signal' as const },
    { id: 'w2', from: 'uno:5V', to: 'pot1:VCC', color: '#ef4444', kind: 'power' as const },
    { id: 'w3', from: 'uno:GND', to: 'pot1:GND', color: '#1e293b', kind: 'ground' as const }
  ];
  const sFull = stepArduinoLoop(createInitialArduinoState(), sketch, sensors, { components, wires: fullWires });
  assert.equal(sFull.serialLines[0], '777');

  // Remove GND wire -> must read 0!
  const missingGnd = fullWires.filter((w) => w.id !== 'w3');
  const sOpen = stepArduinoLoop(createInitialArduinoState(), sketch, sensors, { components, wires: missingGnd });
  assert.equal(sOpen.serialLines[0], '0');
});

test('Push button digitalRead(D2) responds only when wired properly', () => {
  const sketch = compileArduinoSketch(`
    void setup() { pinMode(2, INPUT); pinMode(13, OUTPUT); }
    void loop() {
      if (digitalRead(2) == HIGH) { digitalWrite(13, HIGH); } else { digitalWrite(13, LOW); }
    }
  `);
  const components = [
    { id: 'btn1', type: 'button' as const, label: 'Btn', x: 100, y: 100, rotation: 0 }
  ];
  const pressedSensors = { ...DEFAULT_ARDUINO_SENSORS, buttonPressed: true };

  // Properly wired active-HIGH (D2 <-> P1, P2 <-> 5V)
  const goodWires = [
    { id: 'w1', from: 'uno:D2', to: 'btn1:P1', color: '#f59e0b', kind: 'signal' as const },
    { id: 'w2', from: 'uno:5V', to: 'btn1:P2', color: '#ef4444', kind: 'power' as const }
  ];
  const sPressed = stepArduinoLoop(createInitialArduinoState(), sketch, pressedSensors, { components, wires: goodWires });
  assert.equal(sPressed.pins.D13.digital, 1);

  // Disconnected button -> D13 stays LOW even when buttonPressed=true!
  const sUnwired = stepArduinoLoop(createInitialArduinoState(), sketch, pressedSensors, { components, wires: [] });
  assert.equal(sUnwired.pins.D13.digital, 0);
});

test('All 15 default Arduino experiments pass electrical circuit checks with zero errors/warnings', () => {
  for (const exp of EXPERIMENTS_ARDUINO) {
    const components = exp.defaultCircuit?.components ?? [];
    const wires = exp.defaultCircuit?.wires ?? [];
    const sensors = { ...DEFAULT_ARDUINO_SENSORS, ...(exp.defaultCircuit?.initialSensors ?? {}) };
    const sketch = compileArduinoSketch(exp.program);
    const sim = stepArduinoLoop(createInitialArduinoState(), sketch, sensors, { components, wires });
    const ev = evaluateArduinoCircuit(components, wires, sim, sensors);
    assert.equal(
      ev.errorCount,
      0,
      `${exp.id} has open-circuit errors: ${JSON.stringify(ev.diagnostics.filter((d) => d.severity === 'error'))}`
    );
    assert.equal(
      ev.warnCount,
      0,
      `${exp.id} has wiring warnings: ${JSON.stringify(ev.diagnostics.filter((d) => d.severity === 'warn'))}`
    );
  }
});

test('Starter custom Arduino project passes electrical circuit check cleanly', () => {
  const proj = STARTER_CUSTOM_PROJECTS.find((p) => p.platform === 'arduino')!;
  const components = proj.components as CircuitComponentDef[];
  const sensors = { ...DEFAULT_ARDUINO_SENSORS, ...(proj.initialSensors ?? {}) };
  const sketch = compileArduinoSketch(proj.code);
  const sim = stepArduinoLoop(createInitialArduinoState(), sketch, sensors, {
    components,
    wires: proj.wires
  });
  const ev = evaluateArduinoCircuit(components, proj.wires, sim, sensors);
  assert.equal(ev.errorCount, 0, JSON.stringify(ev.diagnostics));
  assert.equal(ev.warnCount, 0, JSON.stringify(ev.diagnostics));
  assert.equal(ev.leds.c_led1.status, 'on');
  assert.equal(ev.motors.c_mtr1.status, 'running');
});
