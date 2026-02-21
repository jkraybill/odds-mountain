// API Client for Odds Mountain backend
// Fire-and-forget with localStorage fallback

const BASE_URL = localStorage.getItem('odds-mountain-api-url') || 'https://61ziwt35a7.execute-api.us-east-1.amazonaws.com';

async function request(method, path, body) {
  if (!BASE_URL) return null;

  try {
    const res = await fetch(BASE_URL + path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * Login or create a player, returns player data + question ELOs
 * @param {string} playerName
 * @returns {Promise<{player: object, questionElos: object}|null>}
 */
export async function login(playerName) {
  const data = await request('POST', '/player/login', { playerName });
  if (data) {
    localStorage.setItem('odds-mountain-player', JSON.stringify(data.player));
    if (data.questionElos) {
      localStorage.setItem('odds-mountain-question-elos', JSON.stringify(data.questionElos));
    }
  }
  return data;
}

/**
 * Submit a round result (fire-and-forget)
 * @param {object} result
 */
export async function submitResult(result) {
  // Update local storage immediately
  const stored = JSON.parse(localStorage.getItem('odds-mountain-player') || '{}');
  stored.playerName = result.playerName || stored.playerName;
  if (result.newPlayerElo !== undefined) stored.elo = result.newPlayerElo;
  stored.gamesPlayed = (stored.gamesPlayed || 0) + 1;
  if (result.correct) stored.totalCorrect = (stored.totalCorrect || 0) + 1;
  if (result.level > (stored.bestLevel || 0)) stored.bestLevel = result.level;
  if (result.score > (stored.bestScore || 0)) stored.bestScore = result.score;
  localStorage.setItem('odds-mountain-player', JSON.stringify(stored));

  // Fire-and-forget to server
  request('POST', '/game/submit', result);
}

/**
 * Get leaderboard (top 20 players)
 * @returns {Promise<Array|null>}
 */
export async function getLeaderboard() {
  const remote = await request('GET', '/leaderboard');
  if (remote) return remote;

  // Fallback: show local player data
  const local = getLocalPlayer();
  if (local && local.playerName) {
    return [local];
  }
  return null;
}

/**
 * Get locally stored player data
 * @returns {object|null}
 */
export function getLocalPlayer() {
  try {
    return JSON.parse(localStorage.getItem('odds-mountain-player'));
  } catch {
    return null;
  }
}

/**
 * Get locally stored question ELOs
 * @returns {object} Map of questionId → elo
 */
export function getLocalQuestionElos() {
  try {
    return JSON.parse(localStorage.getItem('odds-mountain-question-elos')) || {};
  } catch {
    return {};
  }
}

/**
 * Save question ELO locally
 * @param {number} questionId
 * @param {number} elo
 */
export function saveLocalQuestionElo(questionId, elo) {
  const elos = getLocalQuestionElos();
  elos[questionId] = elo;
  localStorage.setItem('odds-mountain-question-elos', JSON.stringify(elos));
}
