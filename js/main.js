// Odds Mountain — Main Entry Point
// Wires up game logic, UI, drag/drop, and API

import { QUESTIONS } from './questions.js';
import { createGame, State } from './game.js';
import { initDrag } from './drag.js';
import { login, submitResult, getLeaderboard, getLocalPlayer } from './api.js';
import {
  showScreen,
  renderCards,
  getCardOrder,
  updateHeader,
  flashCorrect,
  showGameOver,
  showWinStats,
  renderLeaderboard,
} from './ui.js';

// ========== State ==========
let game = null;
let dragCleanup = null;
let playerName = '';

// ========== DOM References ==========
const nameInput = document.getElementById('player-name');
const btnPlay = document.getElementById('btn-play');
const btnLeaderboard = document.getElementById('btn-leaderboard');
const btnSubmit = document.getElementById('btn-submit');
const btnQuit = document.getElementById('btn-quit');
const btnPlayAgain = document.getElementById('btn-play-again');
const btnMenu = document.getElementById('btn-menu');
const btnEndless = document.getElementById('btn-endless');
const btnWinRestart = document.getElementById('btn-win-restart');
const btnWinMenu = document.getElementById('btn-win-menu');
const btnLbBack = document.getElementById('btn-lb-back');
const cardLadder = document.getElementById('card-ladder');

// ========== Initialize ==========

// Restore name from localStorage
const savedName = localStorage.getItem('odds-mountain-name');
if (savedName) nameInput.value = savedName;

// ========== Menu → Game ==========

btnPlay.addEventListener('click', startNewGame);
nameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') startNewGame();
});

async function startNewGame() {
  playerName = nameInput.value.trim();
  if (!playerName) {
    nameInput.focus();
    return;
  }

  localStorage.setItem('odds-mountain-name', playerName);

  // Try to login to server (non-blocking)
  let playerData = getLocalPlayer();
  login(playerName).then(data => {
    if (data && data.player) {
      playerData = data.player;
    }
  });

  // Create game
  game = createGame(QUESTIONS);
  const result = game.startGame(playerData || { elo: 1000, gamesPlayed: 0 });

  if (!result) {
    alert('Error starting game — not enough questions');
    return;
  }

  showGameScreen();
}

function showGameScreen() {
  const state = game.getState();
  showScreen('game-screen');
  updateHeader(state.level, state.score, state.playerElo);
  renderCards(cardLadder, state.cards, { newCardId: state.newCardId });

  // Initialize drag/drop on the card zone (not the outer ladder with labels)
  if (dragCleanup) dragCleanup();
  const dragTarget = cardLadder.querySelector('.card-zone') || cardLadder;
  dragCleanup = initDrag(dragTarget, () => {});
}

// ========== Submit Answer ==========

btnSubmit.addEventListener('click', () => {
  if (!game || game.state !== State.PLAYING) return;

  const orderedIds = getCardOrder(cardLadder);
  const result = game.submitOrder(orderedIds);

  if (result.correct) {
    if (result.state === State.WIN) {
      // Win!
      showWinStats(result.score, result.playerElo);
      showScreen('win-screen');
    } else {
      // Correct — flash and show new card
      flashCorrect(cardLadder);
      setTimeout(() => {
        updateHeader(result.level, result.score, result.playerElo);
        renderCards(cardLadder, result.cards, {
          newCardId: result.newCardId,
        });
        // Re-init drag on the card zone
        if (dragCleanup) dragCleanup();
        const dragTarget = cardLadder.querySelector('.card-zone') || cardLadder;
        dragCleanup = initDrag(dragTarget, () => {});
      }, 650);
    }

    // Fire result to server
    submitResult({
      playerName,
      correct: true,
      level: result.level,
      score: result.score,
      newPlayerElo: result.playerElo,
    });
  } else {
    // Wrong — show game over
    showGameOver(result, game.cards);
    showScreen('result-screen');

    submitResult({
      playerName,
      correct: false,
      level: result.level,
      score: result.score,
      newPlayerElo: result.playerElo,
    });
  }
});

// ========== Quit ==========

btnQuit.addEventListener('click', () => {
  if (dragCleanup) dragCleanup();
  showScreen('menu-screen');
});

// ========== Play Again ==========

btnPlayAgain.addEventListener('click', () => {
  game = createGame(QUESTIONS);
  const playerData = getLocalPlayer() || { elo: 1000, gamesPlayed: 0 };
  game.startGame(playerData);
  showGameScreen();
});

btnMenu.addEventListener('click', () => showScreen('menu-screen'));

// ========== Win Screen ==========

btnEndless.addEventListener('click', () => {
  if (!game) return;
  const result = game.goEndless();
  showScreen('game-screen');
  updateHeader(game.level, game.score, game.playerElo);
  renderCards(cardLadder, result.cards, {
    newCardId: result.newCard ? result.newCard.id : null,
  });
  if (dragCleanup) dragCleanup();
  const dragTarget = cardLadder.querySelector('.card-zone') || cardLadder;
  dragCleanup = initDrag(dragTarget, () => {});
});

btnWinRestart.addEventListener('click', () => {
  game = createGame(QUESTIONS);
  const playerData = getLocalPlayer() || { elo: 1000, gamesPlayed: 0 };
  game.startGame(playerData);
  showGameScreen();
});

btnWinMenu.addEventListener('click', () => showScreen('menu-screen'));

// ========== Leaderboard ==========

btnLeaderboard.addEventListener('click', async () => {
  showScreen('leaderboard-screen');
  const data = await getLeaderboard();
  renderLeaderboard(data);
});

btnLbBack.addEventListener('click', () => showScreen('menu-screen'));
