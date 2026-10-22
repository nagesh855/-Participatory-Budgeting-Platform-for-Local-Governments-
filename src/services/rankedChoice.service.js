/**
 * Ranked-Choice Voting (Instant-Runoff Voting / IRV) Engine
 *
 * Implements a pure, deterministic Instant-Runoff Voting algorithm:
 * 1. Counts first-choice votes for all currently active candidates.
 * 2. If a candidate achieves a strict majority (> 50% of active, non-exhausted votes),
 *    that candidate is declared the winner.
 * 3. If no majority is reached, the candidate with the fewest votes is eliminated.
 *    Ties are resolved deterministically (prior round counts first, then stable lexicographical ID sorting).
 * 4. Ballots that preferred the eliminated candidate are transferred to their next active preference.
 * 5. Ballots with no remaining active preferences are classified as exhausted.
 * 6. The process repeats until a candidate achieves a majority or only one candidate remains.
 */

/**
 * Normalizes a candidate reference to a string ID
 * @param {string|object} candidate
 * @returns {string}
 */
const toIdString = (candidate) => {
  if (!candidate) return '';
  if (typeof candidate === 'string') return candidate;
  return String(candidate._id || candidate.id || candidate);
};

/**
 * Normalizes raw ballots into ordered arrays of candidate ID strings
 * @param {Array} rawBallots
 * @returns {Array<string[]>}
 */
const normalizeBallots = (rawBallots = []) => {
  return rawBallots.map((ballot) => {
    // If ballot is already an array of IDs or objects
    if (Array.isArray(ballot)) {
      return ballot.map(toIdString).filter(Boolean);
    }
    // If ballot is a Mongoose / database ballot object with rankings property
    if (ballot && Array.isArray(ballot.rankings)) {
      const sorted = [...ballot.rankings].sort((a, b) => a.rank - b.rank);
      return sorted.map((r) => toIdString(r.proposal)).filter(Boolean);
    }
    return [];
  });
};

/**
 * Pure Instant-Runoff Voting calculation function
 *
 * @param {Array<string|object>} candidates - List of candidate proposals
 * @param {Array<object|Array>} ballots - List of voter preference rankings
 * @param {object} [options={}] - Optional configuration
 * @returns {object} Final tally, round-by-round breakdown, winner, and elimination sequence
 */
export function computeInstantRunoff(candidates = [], ballots = [], _options = {}) {
  const candidateIds = candidates.map(toIdString).filter(Boolean);
  const normalizedBallots = normalizeBallots(ballots);

  // If no candidates or no ballots
  if (candidateIds.length === 0) {
    return {
      winner: null,
      rounds: [],
      eliminatedOrder: [],
      summary: {
        totalBallots: normalizedBallots.length,
        exhaustedBallots: normalizedBallots.length,
        totalRounds: 0,
        winner: null,
        winningVotes: 0,
        winningPercentage: 0
      }
    };
  }

  // If only 1 candidate, that candidate automatically wins in Round 1
  if (candidateIds.length === 1) {
    const singleId = candidateIds[0];
    const votes = normalizedBallots.filter((b) => b[0] === singleId).length;
    const total = normalizedBallots.length;
    const pct = total > 0 ? (votes / total) * 100 : 0;

    return {
      winner: singleId,
      rounds: [
        {
          round: 1,
          tally: { [singleId]: votes },
          percentages: { [singleId]: Number(pct.toFixed(2)) },
          activeVotes: votes,
          exhaustedVotes: total - votes,
          eliminated: null
        }
      ],
      eliminatedOrder: [],
      summary: {
        totalBallots: total,
        exhaustedBallots: total - votes,
        totalRounds: 1,
        winner: singleId,
        winningVotes: votes,
        winningPercentage: Number(pct.toFixed(2))
      }
    };
  }

  let runningCandidates = [...new Set(candidateIds)];
  const eliminatedOrder = [];
  const rounds = [];
  let winner = null;
  let winningVotes = 0;
  let winningPercentage = 0;

  let currentRound = 1;
  const maxRounds = candidateIds.length + 1; // Prevent any unexpected infinite loop

  while (runningCandidates.length > 0 && currentRound <= maxRounds) {
    // 1. Count first available preference for each ballot among running candidates
    const tally = {};
    for (const id of runningCandidates) {
      tally[id] = 0;
    }

    let activeVotes = 0;
    let exhaustedVotes = 0;

    for (const ballot of normalizedBallots) {
      // Find first preference still running
      const topChoice = ballot.find((cId) => runningCandidates.includes(cId));
      if (topChoice) {
        tally[topChoice] += 1;
        activeVotes += 1;
      } else {
        exhaustedVotes += 1;
      }
    }

    // Compute percentages
    const percentages = {};
    for (const id of runningCandidates) {
      percentages[id] =
        activeVotes > 0 ? Number(((tally[id] / activeVotes) * 100).toFixed(2)) : 0;
    }

    // 2. Check for majority (> 50% of active votes)
    const majorityThreshold = Math.floor(activeVotes / 2) + 1;

    let roundLeader = null;
    let maxCount = -1;

    for (const id of runningCandidates) {
      if (tally[id] > maxCount) {
        maxCount = tally[id];
        roundLeader = id;
      }
    }

    // Case A: A candidate achieved strict majority (> 50%)
    if (activeVotes > 0 && maxCount >= majorityThreshold) {
      winner = roundLeader;
      winningVotes = maxCount;
      winningPercentage = percentages[winner];

      rounds.push({
        round: currentRound,
        tally: { ...tally },
        percentages: { ...percentages },
        activeVotes,
        exhaustedVotes,
        eliminated: null
      });
      break;
    }

    // Case B: Only one candidate left in running
    if (runningCandidates.length === 1) {
      winner = runningCandidates[0];
      winningVotes = tally[winner] || 0;
      winningPercentage = percentages[winner] || 0;

      rounds.push({
        round: currentRound,
        tally: { ...tally },
        percentages: { ...percentages },
        activeVotes,
        exhaustedVotes,
        eliminated: null
      });
      break;
    }

    // Case C: No active votes left (all ballots exhausted)
    if (activeVotes === 0) {
      rounds.push({
        round: currentRound,
        tally: { ...tally },
        percentages: { ...percentages },
        activeVotes: 0,
        exhaustedVotes,
        eliminated: null
      });
      break;
    }

    // Case D: Two candidates remaining, but tied
    if (runningCandidates.length === 2 && tally[runningCandidates[0]] === tally[runningCandidates[1]]) {
      // Deterministic tie-breaker
      const [candA, candB] = runningCandidates;
      const priorWinner = breakTieByPriorRounds([candA, candB], rounds);
      const chosenWinner = priorWinner || (candA < candB ? candA : candB);

      winner = chosenWinner;
      winningVotes = tally[winner];
      winningPercentage = percentages[winner];

      rounds.push({
        round: currentRound,
        tally: { ...tally },
        percentages: { ...percentages },
        activeVotes,
        exhaustedVotes,
        eliminated: null,
        note: `Two-way tie between ${candA} and ${candB} resolved deterministically in favor of ${winner}.`
      });
      break;
    }

    // 3. Find candidate(s) with lowest votes to eliminate
    let minCount = Infinity;
    for (const id of runningCandidates) {
      if (tally[id] < minCount) {
        minCount = tally[id];
      }
    }

    const lowestCandidates = runningCandidates.filter((id) => tally[id] === minCount);

    let toEliminate;
    if (lowestCandidates.length === 1) {
      toEliminate = lowestCandidates[0];
    } else {
      // Tie for lowest: break deterministically
      // 1. Look at prior rounds (fewest votes in prior round is eliminated)
      const priorLowest = breakLowestTieByPriorRounds(lowestCandidates, rounds);
      if (priorLowest) {
        toEliminate = priorLowest;
      } else {
        // 2. Fallback: lexicographically largest string ID (or stable deterministic pick)
        toEliminate = [...lowestCandidates].sort().reverse()[0];
      }
    }

    rounds.push({
      round: currentRound,
      tally: { ...tally },
      percentages: { ...percentages },
      activeVotes,
      exhaustedVotes,
      eliminated: toEliminate
    });

    eliminatedOrder.push(toEliminate);
    runningCandidates = runningCandidates.filter((id) => id !== toEliminate);
    currentRound += 1;
  }

  const finalExhausted = rounds.length > 0 ? rounds[rounds.length - 1].exhaustedVotes : 0;

  return {
    winner,
    rounds,
    eliminatedOrder,
    summary: {
      totalBallots: normalizedBallots.length,
      exhaustedBallots: finalExhausted,
      totalRounds: rounds.length,
      winner,
      winningVotes,
      winningPercentage
    }
  };
}

/**
 * Breaks a tie between candidates by inspecting previous rounds' tallies (for highest vote)
 * @param {string[]} tiedIds
 * @param {Array} priorRounds
 * @returns {string|null}
 */
function breakTieByPriorRounds(tiedIds, priorRounds) {
  for (let i = priorRounds.length - 1; i >= 0; i--) {
    const roundTally = priorRounds[i].tally;
    let highestCount = -1;
    let candidatesWithHighest = [];

    for (const id of tiedIds) {
      const count = roundTally[id] || 0;
      if (count > highestCount) {
        highestCount = count;
        candidatesWithHighest = [id];
      } else if (count === highestCount) {
        candidatesWithHighest.push(id);
      }
    }

    if (candidatesWithHighest.length === 1) {
      return candidatesWithHighest[0];
    }
  }
  return null;
}

/**
 * Breaks a tie between lowest candidates by inspecting previous rounds' tallies (fewest votes gets eliminated)
 * @param {string[]} tiedIds
 * @param {Array} priorRounds
 * @returns {string|null}
 */
function breakLowestTieByPriorRounds(tiedIds, priorRounds) {
  for (let i = priorRounds.length - 1; i >= 0; i--) {
    const roundTally = priorRounds[i].tally;
    let lowestCount = Infinity;
    let candidatesWithLowest = [];

    for (const id of tiedIds) {
      const count = roundTally[id] || 0;
      if (count < lowestCount) {
        lowestCount = count;
        candidatesWithLowest = [id];
      } else if (count === lowestCount) {
        candidatesWithLowest.push(id);
      }
    }

    if (candidatesWithLowest.length === 1) {
      return candidatesWithLowest[0];
    }
  }
  return null;
}
