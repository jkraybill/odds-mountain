// UI Helpers — DOM manipulation, screen transitions, card rendering

const CATEGORY_LABELS = {
  hole_cards: 'Hole',
  bad_beats: 'Bad Beat',
  showdown: 'Showdown',
  table_wide: 'Table',
  streaks: 'Streak',
  board: 'Board',
  hand_rank: 'Hand',
  famous: 'Famous',
  collisions: 'Clash',
  draws: 'Draw',
  equity: 'Equity',
};

/**
 * Show a screen, hide all others
 * @param {string} screenId - e.g. 'menu-screen'
 */
export function showScreen(screenId) {
  document.querySelectorAll('.screen').forEach(s => {
    s.classList.remove('active');
  });
  const target = document.getElementById(screenId);
  if (target) {
    target.classList.add('active');
    target.classList.add('fade-in');
    // Remove fade-in class after animation
    setTimeout(() => target.classList.remove('fade-in'), 300);
  }
}

/**
 * Create a card DOM element
 * @param {object} question - Question object from questions.js
 * @param {object} options - { isNew: bool, locked: bool }
 * @returns {HTMLElement}
 */
export function createCardElement(question, options = {}) {
  const card = document.createElement('div');
  card.className = 'card';
  card.dataset.questionId = question.id;

  if (options.isNew) card.classList.add('new-card');
  if (options.locked) card.classList.add('locked');

  const catLabel = CATEGORY_LABELS[question.cat] || question.cat;

  card.innerHTML = `
    <span class="card-cat">${catLabel}</span>
    <span class="card-text">${question.text}</span>
    <span class="card-handle">&#8801;</span>
    ${options.locked ? '<span class="card-check">&#10003;</span>' : ''}
  `;

  return card;
}

/**
 * Render all cards into the ladder container
 * Cards are displayed top=rarest, bottom=most common.
 * Only the newCardId card is active/draggable; all others are locked.
 * New cards are always inserted at the bottom (common side).
 * @param {HTMLElement} container - The .card-ladder element
 * @param {Array} cards - Array of question objects in display order
 * @param {object} options - { newCardId: number } to highlight the new card
 */
export function renderCards(container, cards, options = {}) {
  // Get or create the cards-only zone (between the static labels)
  let cardZone = container.querySelector('.card-zone');
  if (!cardZone) {
    cardZone = document.createElement('div');
    cardZone.className = 'card-zone';
    const bottomLabel = container.querySelector('.ladder-label.bottom');
    container.insertBefore(cardZone, bottomLabel);
  }

  // Remove old cards from the zone
  cardZone.innerHTML = '';

  // On level 1 (no newCardId), all cards are active.
  // After level 1, only the newCardId is active; others are locked.
  const allActive = options.newCardId == null;

  // Build the display list: locked cards in correct order, new card at bottom
  const lockedCards = allActive ? [] : cards.filter(q => q.id !== options.newCardId);
  const activeCard = allActive ? null : cards.find(q => q.id === options.newCardId);

  if (allActive) {
    // Level 1: all cards draggable, no locked cards
    cards.forEach(q => {
      cardZone.appendChild(createCardElement(q, { isNew: false, locked: false }));
    });
  } else {
    // Locked cards in correct display order: rarest first (lowest pct = top)
    lockedCards.sort((a, b) => a.pct - b.pct);
    lockedCards.forEach(q => {
      cardZone.appendChild(createCardElement(q, { isNew: false, locked: true }));
    });
    // New card always added at the bottom (most common side)
    if (activeCard) {
      cardZone.appendChild(createCardElement(activeCard, { isNew: true, locked: false }));
    }
  }
}

/**
 * Get the current card order from the DOM
 * @param {HTMLElement} container
 * @returns {Array<number>} Question IDs in display order (top=rarest to bottom=most common)
 */
export function getCardOrder(container) {
  const zone = container.querySelector('.card-zone') || container;
  return Array.from(zone.querySelectorAll('.card')).map(
    el => Number(el.dataset.questionId)
  );
}

/**
 * Update game header displays
 */
export function updateHeader(level, score, elo) {
  document.getElementById('game-level').textContent = `Level ${level}`;
  document.getElementById('game-score').textContent = `Score: ${score}`;
  document.getElementById('game-elo').textContent = `ELO: ${elo}`;

  // Progress bar
  const pct = Math.min((level / 12) * 100, 100);
  document.getElementById('level-fill').style.width = pct + '%';
}

/**
 * Flash all cards as correct
 * @param {HTMLElement} container
 */
export function flashCorrect(container) {
  const zone = container.querySelector('.card-zone') || container;
  zone.querySelectorAll('.card').forEach(el => {
    el.classList.add('correct-flash');
    setTimeout(() => el.classList.remove('correct-flash'), 600);
  });
}

/**
 * Show game over result
 * @param {object} result - From game.submitOrder()
 * @param {Array} cards - The cards that were in play
 */
export function showGameOver(result, cards) {
  const statsEl = document.getElementById('result-stats');
  const explainEl = document.getElementById('result-explanation');

  statsEl.innerHTML = `
    <div class="stat-line"><span class="label">Level reached</span><span class="value">${result.level}</span></div>
    <div class="stat-line"><span class="label">Score</span><span class="value">${result.score}</span></div>
    <div class="stat-line"><span class="label">ELO</span><span class="value">${result.playerElo}</span></div>
  `;

  if (result.misplacedCard && result.correctOrder) {
    const misplaced = result.misplacedCard;
    const correctIdx = result.correctIndex;
    const order = result.correctOrder; // rarest first (top), most common last (bottom)

    // Show where the misplaced card should have been
    // above = rarer (lower index), below = more common (higher index)
    const above = correctIdx > 0 ? order[correctIdx - 1] : null;
    const below = correctIdx < order.length - 1 ? order[correctIdx + 1] : null;

    let html = `<p class="misplaced-label">This card was in the wrong spot:</p>`;
    html += `<div class="comparison">`;

    if (above) {
      html += `<span class="mini-card correct">${above.text} <span class="pct">${formatPct(above.pct)}</span></span>`;
      html += `<span class="arrow-label">is rarer than</span>`;
    }

    html += `<span class="mini-card misplaced">${misplaced.text} <span class="pct">${formatPct(misplaced.pct)}</span></span>`;

    if (below) {
      html += `<span class="arrow-label">which is rarer than</span>`;
      html += `<span class="mini-card correct">${below.text} <span class="pct">${formatPct(below.pct)}</span></span>`;
    }

    html += `</div>`;
    explainEl.innerHTML = html;
  }
}

/**
 * Show win screen stats
 */
export function showWinStats(score, elo) {
  const statsEl = document.getElementById('win-stats');
  statsEl.innerHTML = `
    <div class="big-score">${score}</div>
    <p style="color: var(--text-dim)">Final Score</p>
    <p style="color: var(--text-muted); font-size: 0.85rem;">ELO: ${elo}</p>
  `;
}

/**
 * Render leaderboard
 * @param {Array} players - Array of { name, elo, bestLevel, gamesPlayed }
 */
export function renderLeaderboard(players) {
  const tbody = document.getElementById('leaderboard-body');
  const emptyMsg = document.getElementById('leaderboard-empty');

  if (!players || players.length === 0) {
    tbody.innerHTML = '';
    emptyMsg.classList.remove('hidden');
    return;
  }

  emptyMsg.classList.add('hidden');
  tbody.innerHTML = players.map((p, i) => {
    const score = p.bestScore ? Number(p.bestScore).toLocaleString() : '0';
    const level = p.bestLevel || 0;
    const best = p.bestScore ? `${score} (Lv ${level})` : level ? `Lv ${level}` : '-';
    return `
    <tr>
      <td>${i + 1}</td>
      <td>${escapeHtml(p.name || p.playerName)}</td>
      <td>${best}</td>
      <td class="elo-col">${p.elo}</td>
    </tr>`;
  }).join('');
}

function formatPct(pct) {
  if (pct >= 10) return pct.toFixed(1) + '%';
  if (pct >= 1) return pct.toFixed(2) + '%';
  if (pct >= 0.01) return pct.toFixed(3) + '%';
  return pct.toFixed(4) + '%';
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
