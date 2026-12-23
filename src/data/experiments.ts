import { ExperimentItem, ModuleId } from '../types/lab';
import { EXPERIMENTS_8051 } from './experiments8051';
import { EXPERIMENTS_8086 } from './experiments8086';
import { EXPERIMENTS_ARDUINO } from './experimentsArduino';

export const ALL_EXPERIMENTS: ExperimentItem[] = [
  ...EXPERIMENTS_8051,
  ...EXPERIMENTS_8086,
  ...EXPERIMENTS_ARDUINO
];

export function getExperimentsByModule(moduleId: ModuleId): ExperimentItem[] {
  return ALL_EXPERIMENTS.filter((e) => e.moduleId === moduleId);
}

export function getExperimentById(id: string): ExperimentItem | undefined {
  return ALL_EXPERIMENTS.find((e) => e.id === id);
}
