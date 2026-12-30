import { describe, expect, it } from 'vitest';
import { SURVEY_BOUNDS } from './params';
import { buildFacadePointSamples, MAX_FACADE_POINT_SAMPLES } from './pointCloud';
import { GRID_COLS, GRID_ROWS } from './simulation';

function markCoverageStrip(coverageHits: Uint8Array, x: number, minZ: number, maxZ: number) {
  const col = Math.floor(
    ((x - SURVEY_BOUNDS.minX) / (SURVEY_BOUNDS.maxX - SURVEY_BOUNDS.minX)) * GRID_COLS
  );
  for (let z = minZ; z <= maxZ; z += 0.12) {
    const row = Math.floor(
      ((z - SURVEY_BOUNDS.minZ) / (SURVEY_BOUNDS.maxZ - SURVEY_BOUNDS.minZ)) * GRID_ROWS
    );
    coverageHits[row * GRID_COLS + col] = 2;
  }
}

describe('survey facade point samples', () => {
  it('keeps nadir orthophoto results focused on terrain and roofs', () => {
    const coverageHits = new Uint8Array(GRID_COLS * GRID_ROWS);
    markCoverageStrip(coverageHits, 4.3, -1.4, 4.4);

    expect(buildFacadePointSamples(coverageHits, 'ortho')).toEqual([]);
  });

  it('does not show facades before adjacent ground coverage is scanned', () => {
    expect(buildFacadePointSamples(new Uint8Array(GRID_COLS * GRID_ROWS), 'oblique')).toEqual([]);
  });

  it('adds height-distributed facade samples beside scanned oblique flight strips', () => {
    const coverageHits = new Uint8Array(GRID_COLS * GRID_ROWS);
    markCoverageStrip(coverageHits, 4.3, -1.4, 4.4);
    markCoverageStrip(coverageHits, 4.75, -1.4, 4.4);

    const samples = buildFacadePointSamples(coverageHits, 'oblique');

    expect(samples.length).toBeGreaterThan(100);
    expect(samples.length).toBeLessThanOrEqual(MAX_FACADE_POINT_SAMPLES);
    expect(samples.every((point) => point.x < 5.2 && point.x > 5)).toBe(true);
    expect(
      Math.max(...samples.map((point) => point.y)) - Math.min(...samples.map((point) => point.y))
    ).toBeGreaterThan(3);
    expect(samples.every((point) => point.hits === 2)).toBe(true);
  });
});
