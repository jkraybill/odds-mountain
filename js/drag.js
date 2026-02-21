// Drag/Drop Card Reordering
// Custom pointer events for touch + mouse support
// Cards slide apart and a placeholder shows the drop target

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

    const cards = getCardElements();
    const fromIndex = cards.indexOf(card);

    // Measure all card rects before any changes
    const rects = cards.map(c => c.getBoundingClientRect());
    const rect = rects[fromIndex];

    // Slot size = distance between adjacent card tops (height + gap)
    const slotSize = cards.length >= 2
      ? rects[1].top - rects[0].top
      : rect.height + 6;

    // Cache midpoints of OTHER cards for stable hit-testing
    const otherMids = [];
    rects.forEach((r, i) => {
      if (i !== fromIndex) {
        otherMids.push(r.top + r.height / 2);
      }
    });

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

    // Turn original card into a translucent drop-zone placeholder
    card.classList.add('dragging');

    // Enable smooth transitions on all cards for the sliding effect
    cards.forEach(c => {
      c.style.transition = 'transform 0.2s cubic-bezier(0.25, 0.1, 0.25, 1)';
    });

    dragState = {
      card,
      ghost,
      cards,
      fromIndex,
      slotSize,
      otherMids,
      offsetX,
      offsetY,
      currentInsert: fromIndex,
    };
  }

  function onPointerMove(e) {
    if (!dragState) return;

    const { ghost, offsetX, offsetY, cards, fromIndex, slotSize, otherMids } = dragState;

    // Move ghost to follow pointer
    ghost.style.left = (e.clientX - offsetX) + 'px';
    ghost.style.top = (e.clientY - offsetY) + 'px';

    // Find target position using cached midpoints of non-dragged cards
    let insertAt = otherMids.length;
    for (let i = 0; i < otherMids.length; i++) {
      if (e.clientY < otherMids[i]) {
        insertAt = i;
        break;
      }
    }

    if (insertAt === dragState.currentInsert) return;
    dragState.currentInsert = insertAt;

    // Slide cards to new positions:
    // - The placeholder moves from fromIndex to insertAt
    // - Cards between them shift by 1 slot to make room
    cards.forEach((c, i) => {
      if (i === fromIndex) {
        // Placeholder slides to target position
        const shift = (insertAt - fromIndex) * slotSize;
        c.style.transform = shift ? `translateY(${shift}px)` : '';
      } else if (insertAt < fromIndex && i >= insertAt && i < fromIndex) {
        // Dragging up: cards in between shift down
        c.style.transform = `translateY(${slotSize}px)`;
      } else if (insertAt > fromIndex && i > fromIndex && i <= insertAt) {
        // Dragging down: cards in between shift up
        c.style.transform = `translateY(${-slotSize}px)`;
      } else {
        c.style.transform = '';
      }
    });
  }

  function onPointerUp(e) {
    if (!dragState) return;

    const { card, ghost, cards, currentInsert } = dragState;

    // Clean up visuals
    ghost.remove();
    card.classList.remove('dragging');
    cards.forEach(c => {
      c.style.transition = '';
      c.style.transform = '';
    });

    // Perform DOM reorder at the target position
    if (currentInsert !== dragState.fromIndex) {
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

    const { card, ghost, cards } = dragState;
    ghost.remove();
    card.classList.remove('dragging');
    cards.forEach(c => {
      c.style.transition = '';
      c.style.transform = '';
    });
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
