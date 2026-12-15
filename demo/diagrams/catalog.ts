import { samples } from './examples.js';
import { flowSample } from './fulfillment.js';
import { sequenceSample, classSample } from './advanced.js';

export const complex = [flowSample, sequenceSample, classSample] as const;
export type Sample = typeof samples[number] | typeof complex[number];
export const isComplex = (s: Sample) => complex.some(candidate => candidate === s);
