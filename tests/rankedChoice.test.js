import { computeInstantRunoff } from '../src/services/rankedChoice.service.js';

describe('Instant-Runoff Voting (IRV) Algorithm Unit Tests', () => {
  // ── Scenario 1: Immediate Round 1 Majority (> 50%) ──────────────────────────
  describe('Scenario 1: Immediate Round 1 Majority', () => {
    it('should declare a winner in Round 1 when a candidate gets strictly > 50%', () => {
      const candidates = ['proposal_A', 'proposal_B', 'proposal_C'];
      // 10 total ballots: 6 for A (60%), 3 for B (30%), 1 for C (10%)
      const ballots = [
        ['proposal_A', 'proposal_B', 'proposal_C'],
        ['proposal_A', 'proposal_C', 'proposal_B'],
        ['proposal_A', 'proposal_B'],
        ['proposal_A'],
        ['proposal_A', 'proposal_B'],
        ['proposal_A', 'proposal_C'],
        ['proposal_B', 'proposal_A', 'proposal_C'],
        ['proposal_B', 'proposal_C', 'proposal_A'],
        ['proposal_B', 'proposal_A'],
        ['proposal_C', 'proposal_B', 'proposal_A']
      ];

      const result = computeInstantRunoff(candidates, ballots);

      expect(result.winner).toBe('proposal_A');
      expect(result.rounds).toHaveLength(1);
      expect(result.rounds[0].round).toBe(1);
      expect(result.rounds[0].tally.proposal_A).toBe(6);
      expect(result.rounds[0].tally.proposal_B).toBe(3);
      expect(result.rounds[0].tally.proposal_C).toBe(1);
      expect(result.rounds[0].percentages.proposal_A).toBe(60);
      expect(result.rounds[0].eliminated).toBeNull();
      expect(result.summary.totalBallots).toBe(10);
      expect(result.summary.exhaustedBallots).toBe(0);
      expect(result.summary.winningVotes).toBe(6);
    });
  });

  // ── Scenario 2: Single Elimination with Transfers to Majority ──────────────
  describe('Scenario 2: Single Elimination and Vote Transfers', () => {
    it('should eliminate lowest candidate and transfer votes to push second candidate to victory', () => {
      const candidates = ['proposal_A', 'proposal_B', 'proposal_C'];
      // Round 1:
      // A gets 4 votes: [A, B] x 4
      // B gets 4 votes: [B, A] x 4
      // C gets 2 votes: [C, B] x 2
      // Total active = 10. Majority threshold = 6.
      // Round 1 tallies: A=4, B=4, C=2.
      // C is lowest and eliminated.
      // C's 2 votes transfer to B.
      // Round 2 tallies: A=4, B=6 -> B wins with 60%!
      const ballots = [
        ['proposal_A', 'proposal_B'],
        ['proposal_A', 'proposal_B'],
        ['proposal_A', 'proposal_B'],
        ['proposal_A', 'proposal_B'],
        ['proposal_B', 'proposal_A'],
        ['proposal_B', 'proposal_A'],
        ['proposal_B', 'proposal_A'],
        ['proposal_B', 'proposal_A'],
        ['proposal_C', 'proposal_B'],
        ['proposal_C', 'proposal_B']
      ];

      const result = computeInstantRunoff(candidates, ballots);

      expect(result.winner).toBe('proposal_B');
      expect(result.rounds).toHaveLength(2);
      expect(result.eliminatedOrder).toEqual(['proposal_C']);

      // Round 1 checks
      expect(result.rounds[0].tally).toEqual({
        proposal_A: 4,
        proposal_B: 4,
        proposal_C: 2
      });
      expect(result.rounds[0].eliminated).toBe('proposal_C');

      // Round 2 checks
      expect(result.rounds[1].tally).toEqual({
        proposal_A: 4,
        proposal_B: 6
      });
      expect(result.rounds[1].percentages.proposal_B).toBe(60);
      expect(result.rounds[1].eliminated).toBeNull();
    });
  });

  // ── Scenario 3: Multi-Round Elimination with Exhausted Ballots ──────────────
  describe('Scenario 3: Multi-Round with Exhausted Ballots', () => {
    it('should correctly mark ballots without remaining preferences as exhausted and adjust threshold', () => {
      const candidates = ['cand_1', 'cand_2', 'cand_3', 'cand_4'];
      // 10 voters
      // 3 vote [cand_1, cand_2]
      // 3 vote [cand_2, cand_1]
      // 2 vote [cand_3] (bullet vote — exhausts if cand_3 is eliminated)
      // 2 vote [cand_4] (bullet vote — exhausts if cand_4 is eliminated)
      const ballots = [
        ['cand_1', 'cand_2'],
        ['cand_1', 'cand_2'],
        ['cand_1', 'cand_2'],
        ['cand_2', 'cand_1'],
        ['cand_2', 'cand_1'],
        ['cand_2', 'cand_1'],
        ['cand_3'],
        ['cand_3'],
        ['cand_4'],
        ['cand_4']
      ];

      const result = computeInstantRunoff(candidates, ballots);

      expect(result.rounds.length).toBeGreaterThanOrEqual(2);
      expect(result.summary.exhaustedBallots).toBeGreaterThan(0);
      expect(['cand_1', 'cand_2']).toContain(result.winner);
    });
  });

  // ── Scenario 4: Deterministic Tie-Breaking ──────────────────────────────────
  describe('Scenario 4: Deterministic Tie-Breaking', () => {
    it('should deterministically eliminate a candidate when vote counts are identically tied', () => {
      const candidates = ['cand_X', 'cand_Y', 'cand_Z'];
      // 3-way tie: each gets 2 votes
      const ballots = [
        ['cand_X', 'cand_Y'],
        ['cand_X', 'cand_Y'],
        ['cand_Y', 'cand_X'],
        ['cand_Y', 'cand_X'],
        ['cand_Z', 'cand_X'],
        ['cand_Z', 'cand_X']
      ];

      const result1 = computeInstantRunoff(candidates, ballots);
      const result2 = computeInstantRunoff(candidates, ballots);

      // Determinism test: identical inputs must always produce identical outputs
      expect(result1.winner).toBe(result2.winner);
      expect(result1.eliminatedOrder).toEqual(result2.eliminatedOrder);
      expect(result1.rounds).toEqual(result2.rounds);
      expect(result1.winner).toBeDefined();
    });
  });

  // ── Scenario 5: Come-from-Behind Transfer Victory ──────────────────────────
  describe('Scenario 5: Plurality Leader Overcome by Preference Transfers', () => {
    it('should allow candidate trailing in Round 1 to win through broad coalition transfers', () => {
      const candidates = ['Conservative', 'Progressive', 'Moderate'];
      // 21 voters total (majority threshold = 11)
      // Conservative: 9 first-choice votes [Conservative] (bullet)
      // Progressive:  7 first-choice votes [Progressive, Moderate]
      // Moderate:     5 first-choice votes [Moderate, Progressive]
      //
      // Round 1: Conservative=9 (42.86%), Progressive=7 (33.33%), Moderate=5 (23.81%).
      // No majority. Moderate has lowest (5) and is eliminated.
      // Moderate's 5 votes transfer to Progressive!
      // Round 2: Conservative=9, Progressive = 7 + 5 = 12 (> 50%).
      // Progressive wins!
      const ballots = [
        ...Array(9).fill(['Conservative']),
        ...Array(7).fill(['Progressive', 'Moderate']),
        ...Array(5).fill(['Moderate', 'Progressive'])
      ];

      const result = computeInstantRunoff(candidates, ballots);

      expect(result.winner).toBe('Progressive');
      expect(result.rounds).toHaveLength(2);
      expect(result.rounds[0].tally.Conservative).toBe(9);
      expect(result.rounds[0].tally.Progressive).toBe(7);
      expect(result.rounds[0].tally.Moderate).toBe(5);
      expect(result.rounds[0].eliminated).toBe('Moderate');

      expect(result.rounds[1].tally.Progressive).toBe(12);
      expect(result.rounds[1].tally.Conservative).toBe(9);
      expect(result.summary.winningVotes).toBe(12);
    });
  });

  // ── Additional Edge Cases ──────────────────────────────────────────────────
  describe('Edge cases: single candidate and Mongoose-style ballot objects', () => {
    it('should correctly handle Mongoose-style { rankings: [{ proposal, rank }] } input', () => {
      const candidates = ['p1', 'p2'];
      const dbBallots = [
        {
          rankings: [
            { proposal: 'p1', rank: 1 },
            { proposal: 'p2', rank: 2 }
          ]
        },
        {
          rankings: [
            { proposal: 'p1', rank: 1 }
          ]
        },
        {
          rankings: [
            { proposal: 'p2', rank: 1 },
            { proposal: 'p1', rank: 2 }
          ]
        }
      ];

      const result = computeInstantRunoff(candidates, dbBallots);
      expect(result.winner).toBe('p1');
      expect(result.summary.winningVotes).toBe(2);
    });

    it('should handle single candidate gracefully', () => {
      const candidates = ['solo_candidate'];
      const ballots = [['solo_candidate'], ['solo_candidate']];

      const result = computeInstantRunoff(candidates, ballots);
      expect(result.winner).toBe('solo_candidate');
      expect(result.summary.totalRounds).toBe(1);
    });

    it('should handle empty ballots gracefully', () => {
      const candidates = ['p1', 'p2'];
      const ballots = [];

      const result = computeInstantRunoff(candidates, ballots);
      expect(result.winner).toBeNull();
      expect(result.summary.totalBallots).toBe(0);
    });
  });
});
