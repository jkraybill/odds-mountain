// Core Game Logic for Odds Mountain
// State machine, question selection, scoring, level progression

import { processResult } from './elo.js';
import { getLocalQuestionElos, saveLocalQuestionElo } from './api.js';

// Game states
export const State = {
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  ROUND_RESULT: 'ROUND_RESULT',
  GAME_OVER: 'GAME_OVER',
  WIN: 'WIN',
};

/**
 * Create a new game instance
 * @param {Array} allQuestions - All 190 questions from questions.js
 * @returns {object} Game instance with methods
 */
export function createGame(allQuestions) {
  // Merge server ELOs into questions
  const serverElos = getLocalQuestionElos();
  const questions = allQuestions.map(q => ({
    ...q,
    elo: serverElos[q.id] !== undefined ? serverElos[q.id] : q.elo,
    timesPlayed: 0,
  }));

  let state = State.MENU;
  let level = 1;
  let score = 0;
  let cards = []; // Current cards on the ladder (sorted by player's ordering)
  let correctOrder = []; // Cards sorted by true pct (rarest first = top, most common last = bottom)
  let newCardId = null; // ID of the most recently added card
  let playerElo = 1000;
  let playerGames = 0;
  let usedQuestionIds = new Set();
  let lastResult = null; // { correct, misplacedCard, correctNeighbors }
  let endless = false;

  function setState(newState) {
    state = newState;
  }

  /**
   * Select a question near a target rarity percentile
   * @param {number} targetPercentile - 0 (common) to 100 (rare)
   * @param {number} difficulty - Higher = pick harder (higher ELO) questions
   * @param {number} tolerance - Percentile range to search within (±)
   * @returns {object|null} Selected question
   */
  function selectQuestion(targetPercentile, difficulty, tolerance) {
    const candidates = questions.filter(q =>
      !usedQuestionIds.has(q.id) &&
      Math.abs(q.rarityPercentile - targetPercentile) <= tolerance
    );

    if (candidates.length === 0) {
      // Widen search if nothing found
      const widened = questions.filter(q => !usedQuestionIds.has(q.id));
      if (widened.length === 0) return null;
      // Sort by distance to target
      widened.sort((a, b) =>
        Math.abs(a.rarityPercentile - targetPercentile) -
        Math.abs(b.rarityPercentile - targetPercentile)
      );
      return widened[0];
    }

    // Sort by ELO ascending, then pick based on difficulty
    candidates.sort((a, b) => a.elo - b.elo);
    const index = Math.min(
      Math.floor(difficulty * candidates.length / 10),
      candidates.length - 1
    );
    return candidates[Math.max(0, index)];
  }

  /**
   * Start a new game
   * @param {object} playerData - { elo, gamesPlayed } from login/localStorage
   */
  function startGame(playerData = {}) {
    state = State.PLAYING;
    level = 1;
    score = 0;
    cards = [];
    correctOrder = [];
    usedQuestionIds = new Set();
    lastResult = null;
    endless = false;
    playerElo = playerData.elo || 1000;
    playerGames = playerData.gamesPlayed || 0;

    // Initial pair: one common-ish, one rare-ish
    const q1 = selectQuestion(25, 1, 15);
    const q2 = selectQuestion(75, 1, 15);

    if (!q1 || !q2) return null;

    usedQuestionIds.add(q1.id);
    usedQuestionIds.add(q2.id);

    cards = [q1, q2];
    correctOrder = [...cards].sort((a, b) => a.pct - b.pct); // Rarest first (top), most common last (bottom)
    newCardId = null; // Both cards are active on level 1

    return { state, level, cards: [...cards], score, newCardId: null };
  }

  /**
   * Add the next question for the current level
   * Picks a question that fits in a gap between existing cards
   */
  function addNextQuestion() {
    // In endless mode after level 12, remove the lowest-ELO card first
    if (endless && cards.length >= 12) {
      let lowestIdx = 0;
      for (let i = 1; i < cards.length; i++) {
        if (cards[i].elo < cards[lowestIdx].elo) lowestIdx = i;
      }
      cards.splice(lowestIdx, 1);
    }

    // Find gap midpoints in the current correct order (rarest first = lowest pct first)
    // sorted[0] = rarest (highest rarityPercentile), sorted[N-1] = most common (lowest rarityPercentile)
    const sorted = [...cards].sort((a, b) => a.pct - b.pct);
    const gaps = [];

    // Gap above the rarest card (toward rarityPercentile 100)
    gaps.push((sorted[0].rarityPercentile + 100) / 2);
    // Gaps between adjacent cards
    for (let i = 0; i < sorted.length - 1; i++) {
      gaps.push((sorted[i].rarityPercentile + sorted[i + 1].rarityPercentile) / 2);
    }
    // Gap below the most common card (toward rarityPercentile 0)
    gaps.push(sorted[sorted.length - 1].rarityPercentile / 2);

    // Pick a random gap
    const targetPercentile = gaps[Math.floor(Math.random() * gaps.length)];
    const newQ = selectQuestion(targetPercentile, Math.min(level, 8), 8);

    if (!newQ) return null;

    usedQuestionIds.add(newQ.id);
    cards.push(newQ);
    correctOrder = [...cards].sort((a, b) => a.pct - b.pct); // Rarest first (top)
    newCardId = newQ.id;

    return newQ;
  }

  /**
   * Submit the player's card ordering for this round
   * @param {Array<number>} orderedIds - Question IDs in player's order (top to bottom = rarest to most common)
   * @returns {object} Result: { correct, score, level, state, misplacedIndex, correctPosition }
   */
  function submitOrder(orderedIds) {
    const correctIds = correctOrder.map(q => q.id);

    // Check if order matches
    const correct = orderedIds.every((id, i) => id === correctIds[i]);

    if (correct) {
      // Score: sum of ELOs of cards involved
      const roundScore = cards.reduce((sum, c) => sum + c.elo, 0);
      score += Math.round(roundScore / cards.length);

      // Update ELOs — player beat the questions
      cards.forEach(q => {
        const result = processResult({
          playerElo,
          playerGames,
          questionElo: q.elo,
          questionGames: q.timesPlayed,
          correct: true,
        });
        playerElo = result.newPlayerElo;
        q.elo = result.newQuestionElo;
        q.timesPlayed++;
        saveLocalQuestionElo(q.id, q.elo);
      });
      playerGames++;

      // Level up
      level++;

      if (level > 12 && !endless) {
        state = State.WIN;
        lastResult = { correct: true };
        return {
          correct: true,
          score,
          level,
          state,
          playerElo,
        };
      }

      // Add next question
      const newCard = addNextQuestion();
      lastResult = { correct: true, newCard };

      return {
        correct: true,
        score,
        level,
        state,
        newCard,
        newCardId,
        cards: [...cards],
        correctOrder: [...correctOrder],
        playerElo,
      };
    } else {
      // Find the first misplaced card
      let misplacedIndex = -1;
      for (let i = 0; i < orderedIds.length; i++) {
        if (orderedIds[i] !== correctIds[i]) {
          misplacedIndex = i;
          break;
        }
      }

      const misplacedId = orderedIds[misplacedIndex];
      const correctIndex = correctIds.indexOf(misplacedId);
      const misplacedCard = cards.find(c => c.id === misplacedId);

      // Update ELOs — questions beat the player
      const newQ = cards[cards.length - 1]; // Only the newest question matters
      const result = processResult({
        playerElo,
        playerGames,
        questionElo: newQ.elo,
        questionGames: newQ.timesPlayed,
        correct: false,
      });
      playerElo = result.newPlayerElo;
      newQ.elo = result.newQuestionElo;
      newQ.timesPlayed++;
      saveLocalQuestionElo(newQ.id, newQ.elo);
      playerGames++;

      state = State.GAME_OVER;
      lastResult = {
        correct: false,
        misplacedCard,
        misplacedIndex,
        correctIndex,
        correctOrder: [...correctOrder],
      };

      return {
        correct: false,
        score,
        level,
        state,
        misplacedCard,
        misplacedIndex,
        correctIndex,
        correctOrder: [...correctOrder],
        playerElo,
      };
    }
  }

  /**
   * Enable endless mode (called after winning)
   */
  function goEndless() {
    endless = true;
    state = State.PLAYING;
    const newCard = addNextQuestion();
    return { cards: [...cards], correctOrder: [...correctOrder], newCard };
  }

  /**
   * Get current game state
   */
  function getState() {
    return {
      state,
      level,
      score,
      cards: [...cards],
      correctOrder: [...correctOrder],
      playerElo,
      playerGames,
      lastResult,
      endless,
      newCardId,
    };
  }

  return {
    startGame,
    submitOrder,
    goEndless,
    getState,
    setState,
    get state() { return state; },
    get level() { return level; },
    get score() { return score; },
    get cards() { return [...cards]; },
    get correctOrder() { return [...correctOrder]; },
    get playerElo() { return playerElo; },
    get endless() { return endless; },
    get newCardId() { return newCardId; },
  };
}
