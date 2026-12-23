import test from 'node:test';
import assert from 'node:assert/strict';
import { EXPERIMENTS_8051 } from '../data/experiments8051';
import { assemble8051, createInitial8051State, getPSWFlags, run8051Program } from './sim8051';

test('All 15 8051 experiments assemble cleanly with zero errors', () => {
  assert.equal(EXPERIMENTS_8051.length, 15);
  for (const exp of EXPERIMENTS_8051) {
    const prog = assemble8051(exp.program);
    assert.deepEqual(prog.errors, [], `Assembly errors in ${exp.id}: ${JSON.stringify(prog.errors)}`);
    assert.ok(prog.instructions.length > 0, `No instructions parsed in ${exp.id}`);
  }
});

test('All 15 8051 experiments execute to completion and produce meaningful outputs', () => {
  for (const exp of EXPERIMENTS_8051) {
    const prog = assemble8051(exp.program);
    const result = run8051Program(prog, createInitial8051State(0x55));
    assert.equal(result.halted, true, `${exp.id} did not halt cleanly`);
    assert.ok(result.stepCount > 0, `${exp.id} executed zero steps`);
    assert.ok(result.logs.length > 0, `${exp.id} generated empty logs`);

    if (exp.id === '8051-01') {
      assert.equal(result.A, 0x1f, '8-bit addition A should be 1FH');
      assert.equal(result.R[0], 0x01, '8-bit addition carry R0 should be 01H');
      assert.equal(getPSWFlags(result.PSW).CY, true, '8-bit addition should set CY');
    } else if (exp.id === '8051-03') {
      // 19H (25) * 0CH (12) = 012CH (300)
      assert.equal(result.A, 0x2c, '8-bit multiplication low byte should be 2CH');
      assert.equal(result.B, 0x01, '8-bit multiplication high byte should be 01H');
    } else if (exp.id === '8051-04') {
      // 64H (100) / 09H (9) -> Q=0BH (11), R=01H (1)
      assert.equal(result.A, Math.floor(0x64 / 0x09), '8-bit division quotient check');
      assert.equal(result.B, 0x64 % 0x09, '8-bit division remainder check');
    } else if (exp.id === '8051-12') {
      assert.equal(
        result.lcdText[0].trim(),
        '8051 LAB',
        `LCD text should be "8051 LAB" in ${exp.id}, got "${result.lcdText[0]}"`
      );
    } else if (exp.id === '8051-14') {
      assert.equal(result.uartTx.join(''), 'OK!', `UART TX should be "OK!" in ${exp.id}`);
    } else if (exp.id === '8051-15') {
      assert.ok(result.stepperAngle !== 0 || result.P1 !== 0, `Stepper motor should advance in ${exp.id}`);
    }
  }
});
