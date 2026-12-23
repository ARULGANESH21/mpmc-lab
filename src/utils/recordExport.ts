import { jsPDF } from 'jspdf';
import { ExperimentItem, ExperimentRecordMeta, LabProgressState, ModuleId, StudentDetails } from '../types/lab';
import { ALL_EXPERIMENTS } from '../data/experiments';
import {
  getExperimentCoverage,
  getGlobalNextTask,
  getModuleCoverage,
  getOverallCoverage
} from './taskCoverage';

export interface PdfReportPayload {
  experiment: ExperimentItem;
  student: StudentDetails;
  meta: ExperimentRecordMeta;
  code: string;
  executionOutput: string;
  vivaScore: number | null;
  assessmentScore: number | null;
  snapshotDataUrl?: string | null;
}

export function generateExperimentPdf(payload: PdfReportPayload): void {
  const { experiment, student, meta, code, executionOutput, vivaScore, assessmentScore, snapshotDataUrl } = payload;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 42;
  const contentW = pageW - margin * 2;
  let y = 46;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - 44) {
      doc.addPage();
      y = 46;
    }
  };

  const addSectionTitle = (title: string) => {
    ensureSpace(28);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(title, margin, y);
    y += 4;
    doc.setDrawColor(14, 165, 233);
    doc.setLineWidth(1);
    doc.line(margin, y, margin + contentW, y);
    y += 14;
  };

  const addParagraph = (text: string, size = 9.5, color: [number, number, number] = [30, 41, 59]) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text, contentW);
    ensureSpace(lines.length * (size + 4) + 6);
    doc.text(lines, margin, y);
    y += lines.length * (size + 4) + 6;
  };

  // Header Banner — Institution Name & Lab Title
  doc.setFillColor(11, 17, 32);
  doc.rect(0, 0, pageW, 82, 'F');
  doc.setTextColor(56, 189, 248);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(student.collegeName || 'VIRTUAL MICROPROCESSOR AND MICROCONTROLLER LABORATORY', margin, 26);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.text('VIRTUAL MPMC LAB — PRACTICAL RECORD', margin, 48);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(`Mechatronics Engineering (II/IV Sem)  |  ${experiment.moduleId.toUpperCase()}  |  Exp No: ${meta.experimentNumber || experiment.code}  |  Date: ${meta.experimentDate}`, margin, 66);
  y = 104;

  // 2. Student Details Grid
  addSectionTitle('1. Student & Experiment Details');
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y - 4, contentW, 54, 'FD');
  doc.setFontSize(9.2);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.text('Student Name:', margin + 10, y + 12);
  doc.text('Register Number:', margin + contentW / 2, y + 12);
  doc.text('Department:', margin + 10, y + 29);
  doc.text('Year / Semester:', margin + contentW / 2, y + 29);
  doc.text('Experiment Title:', margin + 10, y + 44);
  doc.setFont('helvetica', 'normal');
  doc.text(student.studentName || 'Not provided', margin + 90, y + 12);
  doc.text(student.registerNumber || 'Not provided', margin + contentW / 2 + 88, y + 12);
  doc.text(student.department || 'Mechatronics Engineering', margin + 90, y + 29);
  doc.text(student.yearSemester || 'II Year / IV Semester', margin + contentW / 2 + 88, y + 29);
  doc.text(`${experiment.code}: ${experiment.title}`, margin + 90, y + 44);
  y += 68;

  // 3. Aim
  addSectionTitle('2. Aim');
  addParagraph(experiment.aim);

  // 4. Required Components
  addSectionTitle('3. Required Components / Tools');
  addParagraph(experiment.requirements.map((r) => `• ${r}`).join('\n'));

  // 5. Theory
  addSectionTitle('4. Theory');
  experiment.theory.forEach((t) => addParagraph(t));

  // 6. Algorithm
  addSectionTitle('5. Algorithm');
  experiment.algorithm.forEach((step, idx) => addParagraph(`${idx + 1}. ${step}`));

  // 7. Program Code
  addSectionTitle('6. Program / Assembly Code');
  const codeLines = code.split(/\r?\n/);
  doc.setFont('courier', 'normal');
  doc.setFontSize(8);
  const blockH = Math.min(codeLines.length * 10.5 + 16, 360);
  ensureSpace(blockH + 10);
  doc.setFillColor(15, 23, 42);
  doc.rect(margin, y - 2, contentW, blockH, 'F');
  doc.setTextColor(226, 232, 240);
  let cy = y + 12;
  for (let i = 0; i < codeLines.length; i++) {
    if (cy > pageH - 48) {
      doc.addPage();
      cy = 50;
      doc.setFillColor(15, 23, 42);
      doc.rect(margin, cy - 12, contentW, Math.min((codeLines.length - i) * 10.5 + 16, 520), 'F');
      doc.setTextColor(226, 232, 240);
    }
    doc.text(codeLines[i].slice(0, 96), margin + 10, cy);
    cy += 10.5;
  }
  y = cy + 16;

  // 8. Hardware / Simulation Screenshot if captured
  if (snapshotDataUrl) {
    addSectionTitle('7. Circuit / Hardware Simulation Snapshot');
    ensureSpace(190);
    try {
      doc.addImage(snapshotDataUrl, 'PNG', margin, y, contentW, 175, undefined, 'FAST');
      y += 188;
    } catch {
      addParagraph('Simulation snapshot preview unavailable for this export.');
    }
  }

  // 9. Output / Execution Result
  addSectionTitle(snapshotDataUrl ? '8. Output / Execution Result' : '7. Output / Execution Result');
  addParagraph(executionOutput || experiment.expectedSummary);

  // 10. Observation Table
  addSectionTitle(snapshotDataUrl ? '9. Observation Table' : '8. Observation Table');
  const colW = [contentW * 0.30, contentW * 0.25, contentW * 0.20, contentW * 0.25];
  ensureSpace(32 + experiment.observations.length * 22);
  doc.setFillColor(226, 232, 240);
  doc.rect(margin, y, contentW, 20, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  const headers = ['Parameter', 'Expected', 'Observed', 'Remark'];
  let hx = margin + 6;
  headers.forEach((h, i) => {
    doc.text(h, hx, y + 13);
    hx += colW[i];
  });
  y += 20;
  doc.setFont('helvetica', 'normal');
  experiment.observations.forEach((row) => {
    ensureSpace(22);
    doc.setDrawColor(203, 213, 225);
    doc.rect(margin, y, contentW, 20, 'S');
    let rx = margin + 6;
    [row.parameter, row.expected, row.observed, row.remark].forEach((val, i) => {
      doc.text(String(val).slice(0, 30), rx, y + 13);
      rx += colW[i];
    });
    y += 20;
  });
  y += 14;

  // 11. Result
  addSectionTitle(snapshotDataUrl ? '10. Result' : '9. Result');
  addParagraph(experiment.result);

  // 12. Viva & Assessment Summary
  addSectionTitle(snapshotDataUrl ? '11. Viva & Assessment Performance' : '10. Viva & Assessment Performance');
  ensureSpace(46);
  doc.setFillColor(240, 249, 255);
  doc.setDrawColor(56, 189, 248);
  doc.rect(margin, y, contentW, 38, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(`Viva Voce Score: ${vivaScore !== null ? `${vivaScore} / 15` : 'Not Attempted'}`, margin + 14, y + 23);
  doc.text(`Online Assessment Score: ${assessmentScore !== null ? `${assessmentScore} / 10` : 'Not Attempted'}`, margin + contentW / 2, y + 23);
  y += 56;

  // Footer Signature Line
  ensureSpace(36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Student Signature: ______________________', margin, y + 16);
  doc.text('Faculty-in-Charge Signature: ______________________', margin + contentW - 220, y + 16);

  const safeReg = (student.registerNumber || 'Student').replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`MPMC_${experiment.code}_${safeReg}_Record.pdf`);
}

export function generateCoverageReportPdf(state: LabProgressState): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 38;
  const contentW = pageW - margin * 2;
  let y = 44;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - 42) {
      doc.addPage();
      y = 44;
    }
  };

  const overall = getOverallCoverage(state);
  const nextTask = getGlobalNextTask(state);
  const student = state.profile;
  const reportDate = new Date().toLocaleDateString();

  // Header Banner
  doc.setFillColor(11, 17, 32);
  doc.rect(0, 0, pageW, 84, 'F');
  doc.setTextColor(56, 189, 248);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(student.collegeName || 'VIRTUAL MICROPROCESSOR AND MICROCONTROLLER LABORATORY', margin, 25);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.text('TASK COVERAGE & COMPLETION REPORT', margin, 47);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(`Mechatronics Engineering (II Year / IV Semester)  |  Generated: ${reportDate}`, margin, 66);
  y = 104;

  // Student Summary Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, contentW, 56, 'FD');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.text('Student Name:', margin + 10, y + 17);
  doc.text('Register No.:', margin + contentW / 2, y + 17);
  doc.text('Department:', margin + 10, y + 34);
  doc.text('Year / Semester:', margin + contentW / 2, y + 34);
  doc.text('Tasks Covered:', margin + 10, y + 48);
  doc.setFont('helvetica', 'normal');
  doc.text(student.studentName || 'Not provided', margin + 84, y + 17);
  doc.text(student.registerNumber || 'Not provided', margin + contentW / 2 + 78, y + 17);
  doc.text(student.department || 'Mechatronics Engineering', margin + 84, y + 34);
  doc.text(student.yearSemester || 'II Year / IV Semester', margin + contentW / 2 + 78, y + 34);
  doc.text(`${overall.completedTasks} / ${overall.totalTasks} tasks (${overall.percent}%) across ${overall.totalExps} experiments`, margin + 84, y + 48);
  y += 74;

  // Overall Task Coverage Progress Bar
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(`1. Overall Task Coverage: ${overall.percent}%`, margin, y);
  y += 8;
  doc.setFillColor(226, 232, 240);
  doc.rect(margin, y, contentW, 14, 'F');
  doc.setFillColor(14, 165, 233);
  doc.rect(margin, y, Math.max(2, (contentW * overall.percent) / 100), 14, 'F');
  y += 28;

  // KPI Breakdown row
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Guides Learned: ${overall.learnedCount}/${overall.totalExps}   |   Trainers Run: ${overall.executedCount}/${overall.totalExps}   |   Vivas Done: ${overall.vivaCount}/${overall.totalExps}   |   Assessments: ${overall.assessmentCount}/${overall.totalExps}   |   PDFs: ${overall.recordCount}/${overall.totalExps}`,
    margin,
    y
  );
  y += 20;

  // Module Coverage Breakdown Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('2. Module-wise Task Coverage Breakdown', margin, y);
  y += 8;
  const modCols = [130, 62, 62, 62, 62, 62, 79];
  const modHeaders = ['Module', 'Guide', 'Trainer', 'Viva', 'Quiz', 'PDF', 'Coverage %'];
  doc.setFillColor(15, 23, 42);
  doc.rect(margin, y, contentW, 20, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8.2);
  let mx = margin + 6;
  modHeaders.forEach((h, idx) => {
    doc.text(h, mx, y + 13);
    mx += modCols[idx];
  });
  y += 20;

  const mods: { id: ModuleId; label: string }[] = [
    { id: '8051', label: '8051 Microcontroller' },
    { id: '8086', label: '8086 Microprocessor' },
    { id: 'arduino', label: 'Arduino Interfacing' }
  ];
  doc.setFont('helvetica', 'normal');
  mods.forEach((m, rIdx) => {
    const mc = getModuleCoverage(m.id, state);
    doc.setFillColor(rIdx % 2 === 0 ? 248 : 255, rIdx % 2 === 0 ? 250 : 255, rIdx % 2 === 0 ? 252 : 255);
    doc.setDrawColor(226, 232, 240);
    doc.rect(margin, y, contentW, 20, 'FD');
    doc.setTextColor(15, 23, 42);
    const row = [
      m.label,
      `${mc.learnedCount}/${mc.totalExps}`,
      `${mc.executedCount}/${mc.totalExps}`,
      `${mc.vivaCount}/${mc.totalExps}`,
      `${mc.assessmentCount}/${mc.totalExps}`,
      `${mc.recordCount}/${mc.totalExps}`,
      `${mc.percent}%`
    ];
    let rx = margin + 6;
    row.forEach((val, idx) => {
      if (idx === 6) doc.setFont('helvetica', 'bold');
      doc.text(val, rx, y + 13);
      if (idx === 6) doc.setFont('helvetica', 'normal');
      rx += modCols[idx];
    });
    y += 20;
  });
  y += 18;

  // Next Guided Task Box
  doc.setFillColor(240, 249, 255);
  doc.setDrawColor(14, 165, 233);
  doc.rect(margin, y, contentW, 40, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(3, 105, 161);
  doc.text(`Next Recommended Guided Task: ${nextTask.experimentCode} — ${nextTask.title}`, margin + 10, y + 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(51, 65, 85);
  doc.text(nextTask.description.slice(0, 105), margin + 10, y + 30);
  y += 58;

  // Detailed 45-Experiment Task Matrix
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('3. Complete Experiment-wise Task Completion Matrix', margin, y);
  y += 8;
  const cols = [46, 46, 178, 42, 46, 42, 42, 34, 43];
  const headers = ['Mod', 'Code', 'Experiment Title', 'Guide', 'Trainer', 'Viva', 'Quiz', 'PDF', 'Cov %'];
  const drawMatrixHeader = () => {
    doc.setFillColor(15, 23, 42);
    doc.rect(margin, y, contentW, 18, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    let hx = margin + 4;
    headers.forEach((h, i) => {
      doc.text(h, hx, y + 12);
      hx += cols[i];
    });
    y += 18;
  };
  drawMatrixHeader();

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  ALL_EXPERIMENTS.forEach((exp, idx) => {
    if (y + 16 > pageH - 42) {
      doc.addPage();
      y = 44;
      drawMatrixHeader();
    }
    const c = getExperimentCoverage(exp.id, state);
    const viva = state.vivaScores[exp.id];
    const quiz = state.assessmentScores[exp.id];
    doc.setFillColor(idx % 2 === 0 ? 248 : 255, idx % 2 === 0 ? 250 : 255, idx % 2 === 0 ? 252 : 255);
    doc.setDrawColor(226, 232, 240);
    doc.rect(margin, y, contentW, 16, 'FD');
    doc.setTextColor(15, 23, 42);
    const vals = [
      exp.moduleId.toUpperCase(),
      exp.code,
      exp.title.length > 34 ? `${exp.title.slice(0, 32)}..` : exp.title,
      c.learn ? 'Done' : '—',
      c.trainer ? 'Done' : '—',
      viva !== undefined ? `${viva}/15` : '—',
      quiz !== undefined ? `${quiz}/10` : '—',
      c.record ? 'Yes' : '—',
      `${c.percent}%`
    ];
    let rx = margin + 4;
    vals.forEach((v, i) => {
      doc.text(v, rx, y + 11);
      rx += cols[i];
    });
    y += 16;
  });

  ensureSpace(44);
  y += 22;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Student Signature: ______________________', margin, y + 14);
  doc.text('Faculty-in-Charge Signature: ______________________', margin + contentW - 220, y + 14);

  const safeReg = (student.registerNumber || 'Student').replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`MPMC_Task_Coverage_Report_${safeReg}.pdf`);
}
