// Drag/Drop Card Reordering
// Custom pointer events for touch + mouse support

/**
 * Initialize drag/drop on a card container
 * @param {HTMLElement} container - The .card-ladder element
 * @param {function} onReorder - Callback(fromIndex, toIndex) when cards are reordered
 * @returns {function} cleanup - Call to remove event listeners
 */
export function initDrag(container, onReorder) {
  let dragState = null;

  function getCardElements() {
    return Array.from(container.querySelectorAll('.card'));
  }

  function getInsertionIndex(y) {
    const cards = getCardElements();
    for (let i = 0; i < cards.length; i++) {
      const rect = cards[i].getBoundingClientRect();
      const mid = rect.top + rect.height / 2;
      if (y < mid) return i;
    }
    return cards.length;
  }

  function onPointerDown(e) {
    const card = e.target.closest('.card');
    if (!card || !container.contains(card)) return;

    // Only the active (non-locked) card is draggable
    if (card.classList.contains('locked')) return;

    e.preventDefault();
    card.setPointerCapture(e.pointerId);

    const cards = getCardElements();
    const fromIndex = cards.indexOf(card);
    const rect = card.getBoundingClientRect();

    // Create ghost
    const ghost = card.cloneNode(true);
    ghost.classList.add('card-ghost');
    ghost.style.position = 'fixed';
    ghost.style.width = rect.width + 'px';
    ghost.style.height = rect.height + 'px';
    ghost.style.left = rect.left + 'px';
    ghost.style.top = rect.top + 'px';
    ghost.style.zIndex = '1000';
    ghost.style.pointerEvents = 'none';
    ghost.style.transition = 'none';
    document.body.appendChild(ghost);

    // Offset from pointer to card top-left
    const offsetX = e.clientX - rect.left;
    const offsetY = e.clientY - rect.top;

    // Mark original card as dragging
    card.classList.add('dragging');

    dragState = {
      card,
      ghost,
      fromIndex,
      currentIndex: fromIndex,
      offsetX,
      offsetY,
      pointerId: e.pointerId,
    };
  }

  function onPointerMove(e) {
    if (!dragState) return;

    const { ghost, offsetX, offsetY, fromIndex } = dragState;

    // Move ghost
    ghost.style.left = (e.clientX - offsetX) + 'px';
    ghost.style.top = (e.clientY - offsetY) + 'px';

    // Calculate insertion point
    const insertAt = getInsertionIndex(e.clientY);

    // Update gap indicator
    const cards = getCardElements();
    cards.forEach(c => c.classList.remove('drag-above', 'drag-below'));

    if (insertAt !== dragState.currentIndex) {
      dragState.currentIndex = insertAt;
      // Show gap at insertion point
      if (insertAt < cards.length && insertAt !== fromIndex) {
        cards[insertAt].classList.add('drag-above');
      } else if (insertAt === cards.length && cards.length > 0) {
        cards[cards.length - 1].classList.add('drag-below');
      }
    }
  }

  function onPointerUp(e) {
    if (!dragState) return;

    const { card, ghost, fromIndex, currentIndex } = dragState;

    // Remove ghost
    ghost.remove();
    card.classList.remove('dragging');

    // Clear gap indicators
    getCardElements().forEach(c => c.classList.remove('drag-above', 'drag-below'));

    // Perform reorder if position changed
    let toIndex = currentIndex;
    if (toIndex > fromIndex) toIndex--; // Adjust for removal

    if (fromIndex !== toIndex && toIndex >= 0) {
      // Move DOM element — insert within the card zone, not the outer container
      const zone = container.querySelector('.card-zone') || container;
      const cards = getCardElements();
      card.remove();
      const remainingCards = zone.querySelectorAll('.card');
      if (toIndex >= remainingCards.length) {
        zone.appendChild(card);
      } else {
        zone.insertBefore(card, remainingCards[toIndex]);
      }

      // Notify callback
      if (onReorder) onReorder(fromIndex, toIndex);
    }

    dragState = null;
  }

  function onPointerCancel(e) {
    if (!dragState) return;
    dragState.ghost.remove();
    dragState.card.classList.remove('dragging');
    getCardElements().forEach(c => c.classList.remove('drag-above', 'drag-below'));
    dragState = null;
  }

  container.addEventListener('pointerdown', onPointerDown);
  container.addEventListener('pointermove', onPointerMove);
  container.addEventListener('pointerup', onPointerUp);
  container.addEventListener('pointercancel', onPointerCancel);

  // Prevent default touch scrolling on the container
  container.style.touchAction = 'none';

  // Return cleanup function
  return function cleanup() {
    container.removeEventListener('pointerdown', onPointerDown);
    container.removeEventListener('pointermove', onPointerMove);
    container.removeEventListener('pointerup', onPointerUp);
    container.removeEventListener('pointercancel', onPointerCancel);
  };
}
