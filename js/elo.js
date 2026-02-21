// ELO Rating System (FIDE-based)
// Used for both player and question ratings

/**
 * Get K-factor based on games played
 * @param {number} gamesPlayed
 * @returns {number} K-factor (32 for new players, 16 for established)
 */
export function getKFactor(gamesPlayed) {
  return gamesPlayed < 30 ? 32 : 16;
}

/**
 * Calculate expected score (probability of winning)
 * @param {number} playerElo
 * @param {number} questionElo
 * @returns {number} Expected score between 0 and 1
 */
export function expectedScore(playerElo, questionElo) {
  return 1 / (1 + Math.pow(10, (questionElo - playerElo) / 400));
}

/**
 * Adjust rating after a game
 * @param {number} currentElo
 * @param {number} expected - Expected score from expectedScore()
 * @param {number} actual - 1 for win, 0 for loss
 * @param {number} K - K-factor
 * @returns {number} New ELO rating
 */
export function adjustRating(currentElo, expected, actual, K) {
  return Math.round(currentElo + K * (actual - expected));
}

/**
 * Process a round result, updating both player and question ELOs
 * @param {object} params
 * @param {number} params.playerElo - Current player ELO
 * @param {number} params.playerGames - Player games played
 * @param {number} params.questionElo - Current question ELO
 * @param {number} params.questionGames - Times question has been played
 * @param {boolean} params.correct - Whether player answered correctly
 * @returns {{ newPlayerElo: number, newQuestionElo: number }}
 */
export function processResult({ playerElo, playerGames, questionElo, questionGames, correct }) {
  const pK = getKFactor(playerGames);
  const qK = getKFactor(questionGames);

  const expected = expectedScore(playerElo, questionElo);
  const actual = correct ? 1 : 0;

  const newPlayerElo = adjustRating(playerElo, expected, actual, pK);
  // Question ELO moves opposite: if player got it right, question was "easy" (loses ELO)
  const newQuestionElo = adjustRating(questionElo, 1 - expected, 1 - actual, qK);

  return { newPlayerElo, newQuestionElo };
}
