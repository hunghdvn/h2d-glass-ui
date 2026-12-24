import { describe, expect, it } from 'vitest';
import { INITIAL_CANDIDATES, byScore, moveCandidate } from './candidates';
import type { Candidate, HireStageId } from './candidates';

const sortedIn = (list: readonly Candidate[], stage: HireStageId) =>
  list
    .filter((candidate) => candidate.stage === stage)
    .sort(byScore)
    .map((candidate) => candidate.id);

describe('the candidates of the pipeline', () => {
  it('sorts by the score, then by the name', () => {
    expect(sortedIn(INITIAL_CANDIDATES, 'interview')).toEqual(['h2', 'h1', 'h3']);
    expect(sortedIn(INITIAL_CANDIDATES, 'applied')).toEqual(['a2', 'a1', 'a4', 'a3']);
    const moved = moveCandidate(INITIAL_CANDIDATES, 's1', 'interview');
    expect(sortedIn(moved, 'interview')).toEqual(['h2', 'h1', 's1', 'h3']);
  });

  it('moves a candidate to the start of its new step', () => {
    const moved = moveCandidate(INITIAL_CANDIDATES, 's1', 'interview');
    expect(moved.find((candidate) => candidate.id === 's1')).toMatchObject({
      stage: 'interview',
      days: 0,
    });
    const offered = moveCandidate(INITIAL_CANDIDATES, 'h2', 'offer');
    expect(offered.find((candidate) => candidate.id === 'h2')).not.toHaveProperty('interviewAt');
    for (const candidate of offered) {
      if (candidate.id !== 'h2') {
        expect(candidate).toBe(INITIAL_CANDIDATES.find((other) => other.id === candidate.id));
      }
    }
  });
});
