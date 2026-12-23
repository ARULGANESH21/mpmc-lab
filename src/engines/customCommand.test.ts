import test from 'node:test';
import assert from 'node:assert/strict';
import {
  runArduinoCommand,
  run8051Command,
  run8086Command
} from './customCommand.ts';
import { createInitialArduinoState, DEFAULT_ARDUINO_SENSORS } from './simArduino.ts';
import { createInitial8051State } from './sim8051.ts';
import { createInitial8086State } from './sim8086.ts';

test('Arduino commands control LED, PWM motor, servo, LCD, and serial', () => {
  let state = createInitialArduinoState();

  const r1 = runArduinoCommand('digitalWrite(13, HIGH)', state, DEFAULT_ARDUINO_SENSORS);
  assert.equal(r1.ok, true);
  assert.equal(r1.nextState.pins.D13.digital, 1);
  state = r1.nextState;

  const r2 = runArduinoCommand('led 13 off', state, DEFAULT_ARDUINO_SENSORS);
  assert.equal(r2.ok, true);
  assert.equal(r2.nextState.pins.D13.digital, 0);
  state = r2.nextState;

  const r3 = runArduinoCommand('motor 200', state, DEFAULT_ARDUINO_SENSORS);
  assert.equal(r3.ok, true);
  assert.equal(r3.nextState.dcMotorSpeed, 200);
  state = r3.nextState;

  const r4 = runArduinoCommand('servo 45', state, DEFAULT_ARDUINO_SENSORS);
  assert.equal(r4.ok, true);
  assert.equal(r4.nextState.servoAngle, 45);
  state = r4.nextState;

  const r5 = runArduinoCommand('lcd.print("HI LAB")', state, DEFAULT_ARDUINO_SENSORS);
  assert.equal(r5.ok, true);
  assert.ok(r5.nextState.lcdLines[0].startsWith('HI LAB'));
  state = r5.nextState;

  const r6 = runArduinoCommand('Serial.println("READY")', state, DEFAULT_ARDUINO_SENSORS);
  assert.equal(r6.ok, true);
  assert.equal(r6.nextState.serialLines[0], 'READY');

  const rErr = runArduinoCommand('nonsense command xyz', state, DEFAULT_ARDUINO_SENSORS);
  assert.equal(rErr.ok, false);
});

test('8051 commands execute assembly and shortcuts across sequential steps', () => {
  let state = createInitial8051State();

  const r1 = run8051Command('MOV A, #25H', state);
  assert.equal(r1.ok, true);
  assert.equal(r1.nextState.A, 0x25);
  state = r1.nextState;

  const r2 = run8051Command('ADD A, #05H', state);
  assert.equal(r2.ok, true);
  assert.equal(r2.nextState.A, 0x2a);
  state = r2.nextState;

  const r3 = run8051Command('p1 0x0F', state);
  assert.equal(r3.ok, true);
  assert.equal(r3.nextState.P1, 0x0f);
  state = r3.nextState;

  const r4 = run8051Command('SETB P1.7', state);
  assert.equal(r4.ok, true);
  assert.equal(r4.nextState.P1, 0x8f);
  state = r4.nextState;

  const r5 = run8051Command('uart HELLO', state);
  assert.equal(r5.ok, true);
  assert.deepEqual(r5.nextState.uartTx, ['HELLO']);
});

test('8086 commands execute assembly and port shortcuts preserving state', () => {
  let state = createInitial8086State();

  const r1 = run8086Command('MOV AX, 1234H', state);
  assert.equal(r1.ok, true);
  assert.equal(r1.nextState.AX, 0x1234);
  state = r1.nextState;

  const r2 = run8086Command('ADD AX, 0006H', state);
  assert.equal(r2.ok, true);
  assert.equal(r2.nextState.AX, 0x123a);
  assert.equal(r2.nextState.sevenSegHex, '123A');
  state = r2.nextState;

  const r3 = run8086Command('OUT 00H, AL', state);
  assert.equal(r3.ok, true);
  assert.equal(r3.nextState.ports[0], 0x3a);
  state = r3.nextState;

  const r4 = run8086Command('led 0xF0', state);
  assert.equal(r4.ok, true);
  assert.equal(r4.nextState.ioLeds, 0xf0);
  assert.equal(r4.nextState.ports[0], 0xf0);
});
