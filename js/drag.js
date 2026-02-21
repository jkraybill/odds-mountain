// Drag/Drop Card Reordering
// Custom pointer events for touch + mouse support
// Cards physically slide apart to show the insertion point

/**
 * Initialize drag/drop on a card container
 * @param {HTMLElement} container - The .card-zone element
 * @param {function} onReorder - Callback when cards are reordered
 * @returns {function} cleanup - Call to remove event listeners
 */
export function initDrag(container, onReorder) {
  let dragState = null;

  function getCardElements() {
    return Array.from(container.querySelectorAll('.card'));
  }

  function onPointerDown(e) {
    const card = e.target.closest('.card');
    if (!card || !container.contains(card)) return;
    if (card.classList.contains('locked')) return;

    e.preventDefault();
    card.setPointerCapture(e.pointerId);

    const rect = card.getBoundingClientRect();
    const cardHeight = rect.height;

    // Create ghost that follows pointer
    const ghost = card.cloneNode(true);
    ghost.classList.add('card-ghost');
    ghost.style.position = 'fixed';
    ghost.style.width = rect.width + 'px';
    ghost.style.left = rect.left + 'px';
    ghost.style.top = rect.top + 'px';
    ghost.style.zIndex = '1000';
    ghost.style.pointerEvents = 'none';
    ghost.style.transition = 'none';
    document.body.appendChild(ghost);

    const offsetX = e.clientX - rect.left;
    const offsetY = e.clientY - rect.top;

    // Remove dragged card from layout so other cards close the gap
    card.classList.add('dragging');

    dragState = {
      card,
      ghost,
      offsetX,
      offsetY,
      cardHeight,
      currentInsert: -1,
      ready: false,
    };

    // Wait one frame for layout to settle after card is hidden,
    // then cache the "other cards" positions for stable hit-testing
    requestAnimationFrame(() => {
      if (!dragState) return;

      const others = getCardElements().filter(c => c !== card);
      dragState.otherCards = others;
      dragState.slots = others.map(c => {
        const r = c.getBoundingClientRect();
        return r.top + r.height / 2;
      });

      // Enable smooth transitions on other cards
      others.forEach(c => {
        c.style.transition = 'transform 0.2s cubic-bezier(0.25, 0.1, 0.25, 1)';
      });

      dragState.ready = true;
    });
  }

  function onPointerMove(e) {
    if (!dragState) return;

    const { ghost, offsetX, offsetY } = dragState;

    // Move ghost to follow pointer
    ghost.style.left = (e.clientX - offsetX) + 'px';
    ghost.style.top = (e.clientY - offsetY) + 'px';

    if (!dragState.ready) return;

    const { slots, otherCards, cardHeight } = dragState;

    // Find insertion point among other cards using cached midpoints
    let insertAt = slots.length;
    for (let i = 0; i < slots.length; i++) {
      if (e.clientY < slots[i]) {
        insertAt = i;
        break;
      }
    }

    // Skip if insertion point hasn't changed
    if (insertAt === dragState.currentInsert) return;
    dragState.currentInsert = insertAt;

    // Push cards apart: items at/after insertion point slide down
    const gap = cardHeight + 8;
    otherCards.forEach((c, i) => {
      if (i >= insertAt) {
        c.style.transform = `translateY(${gap}px)`;
      } else {
        c.style.transform = '';
      }
    });
  }

  function onPointerUp(e) {
    if (!dragState) return;

    const { card, ghost, otherCards, currentInsert } = dragState;

    // Remove ghost
    ghost.remove();

    // Clear transforms and transitions on other cards
    if (otherCards) {
      otherCards.forEach(c => {
        c.style.transition = '';
        c.style.transform = '';
      });
    }

    // Restore dragged card to layout
    card.classList.remove('dragging');

    // Perform DOM reorder
    if (otherCards && currentInsert >= 0) {
      card.remove();
      const remaining = Array.from(container.querySelectorAll('.card'));
      if (currentInsert >= remaining.length) {
        container.appendChild(card);
      } else {
        container.insertBefore(card, remaining[currentInsert]);
      }
      if (onReorder) onReorder();
    }

    dragState = null;
  }

  function onPointerCancel(e) {
    if (!dragState) return;

    const { card, ghost, otherCards } = dragState;

    ghost.remove();
    card.classList.remove('dragging');
    if (otherCards) {
      otherCards.forEach(c => {
        c.style.transition = '';
        c.style.transform = '';
      });
    }

    dragState = null;
  }

  container.addEventListener('pointerdown', onPointerDown);
  container.addEventListener('pointermove', onPointerMove);
  container.addEventListener('pointerup', onPointerUp);
  container.addEventListener('pointercancel', onPointerCancel);

  // Prevent default touch scrolling
  container.style.touchAction = 'none';

  return function cleanup() {
    container.removeEventListener('pointerdown', onPointerDown);
    container.removeEventListener('pointermove', onPointerMove);
    container.removeEventListener('pointerup', onPointerUp);
    container.removeEventListener('pointercancel', onPointerCancel);
  };
}
