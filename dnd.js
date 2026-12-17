(function (root) {
  'use strict';

  function init(opts) {
    const {
      boardGroupsEl,
      playerHandEl,
      handAreaEl,
      canInteract,
      canMoveBoardCard,
      isFromTurnHand,
      getSelectedIds,
      isSelected,
      onMoveToNewGroup,
      onMoveToGroup,
      onReturnToHand,
      onBlockedBoardDrag,
    } = opts;

    let dragCardIds = [];
    let touchDrag = null;

    function clearHighlights() {
      document.querySelectorAll('.drag-over').forEach((n) => n.classList.remove('drag-over'));
      document.querySelectorAll('.dragging-source').forEach((n) => n.classList.remove('dragging-source'));
    }

    function resolveDraggedIds(source, cardId) {
      if (isSelected(source, cardId) && getSelectedIds().length > 1) {
        return getSelectedIds();
      }
      return [cardId];
    }

    // Delegated HTML5 Drag & Drop
    function handleDragStart(e) {
      const cardEl = e.target.closest('.card[data-card-id]');
      if (!cardEl || !canInteract()) {
        e.preventDefault();
        return;
      }
      const source = cardEl.dataset.source;
      const cardId = cardEl.dataset.cardId;
      if (source === 'board' && !canMoveBoardCard(cardId)) {
        e.preventDefault();
        onBlockedBoardDrag();
        return;
      }
      dragCardIds = resolveDraggedIds(source, cardId);
      cardEl.classList.add('dragging-source');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', cardId);
    }

    boardGroupsEl.addEventListener('dragstart', handleDragStart);
    playerHandEl.addEventListener('dragstart', handleDragStart);

    document.addEventListener('dragend', () => {
      dragCardIds = [];
      clearHighlights();
    });

    boardGroupsEl.addEventListener('dragover', (e) => {
      if (dragCardIds.length === 0 || !canInteract()) return;
      e.preventDefault();
      clearHighlights();
      const groupEl = e.target.closest('.meld-group');
      if (groupEl) {
        groupEl.classList.add('drag-over');
      } else {
        boardGroupsEl.classList.add('drag-over');
      }
    });

    boardGroupsEl.addEventListener('dragleave', (e) => {
      if (!boardGroupsEl.contains(e.relatedTarget)) {
        clearHighlights();
      }
    });

    boardGroupsEl.addEventListener('drop', (e) => {
      e.preventDefault();
      const ids = dragCardIds.slice();
      dragCardIds = [];
      clearHighlights();
      if (ids.length === 0 || !canInteract()) return;
      const groupEl = e.target.closest('.meld-group');
      if (groupEl && groupEl.dataset.groupIndex !== undefined) {
        onMoveToGroup(ids, Number(groupEl.dataset.groupIndex));
      } else {
        onMoveToNewGroup(ids);
      }
    });

    handAreaEl.addEventListener('dragover', (e) => {
      if (dragCardIds.length === 0 || !canInteract()) return;
      if (!dragCardIds.every(isFromTurnHand)) return;
      e.preventDefault();
      handAreaEl.classList.add('drag-over');
    });

    handAreaEl.addEventListener('dragleave', (e) => {
      if (!handAreaEl.contains(e.relatedTarget)) {
        handAreaEl.classList.remove('drag-over');
      }
    });

    handAreaEl.addEventListener('drop', (e) => {
      e.preventDefault();
      const ids = dragCardIds.slice();
      dragCardIds = [];
      clearHighlights();
      if (ids.length > 0 && canInteract() && ids.every(isFromTurnHand)) {
        onReturnToHand(ids);
      }
    });

    // Delegated Mobile Touch Drag & Drop
    function handleTouchStart(e) {
      if (!e.touches || e.touches.length !== 1 || !canInteract()) return;
      const cardEl = e.target.closest('.card[data-card-id]');
      if (!cardEl) return;
      const t = e.touches[0];
      touchDrag = {
        cardEl,
        source: cardEl.dataset.source,
        cardId: cardEl.dataset.cardId,
        startX: t.clientX,
        startY: t.clientY,
        active: false,
        ghostEl: null,
        cardIds: [],
      };
    }

    boardGroupsEl.addEventListener('touchstart', handleTouchStart, { passive: true });
    playerHandEl.addEventListener('touchstart', handleTouchStart, { passive: true });

    document.addEventListener(
      'touchmove',
      (e) => {
        if (!touchDrag || !e.touches || e.touches.length !== 1) return;
        const t = e.touches[0];
        const dx = t.clientX - touchDrag.startX;
        const dy = t.clientY - touchDrag.startY;

        if (!touchDrag.active) {
          if (Math.hypot(dx, dy) < 8) return;
          if (touchDrag.source === 'board' && !canMoveBoardCard(touchDrag.cardId)) {
            touchDrag = null;
            onBlockedBoardDrag();
            return;
          }
          touchDrag.active = true;
          touchDrag.cardIds = resolveDraggedIds(touchDrag.source, touchDrag.cardId);
          touchDrag.cardEl.classList.add('dragging-source');

          const rect = touchDrag.cardEl.getBoundingClientRect();
          const ghost = touchDrag.cardEl.cloneNode(true);
          ghost.classList.add('touch-drag-ghost');
          ghost.style.width = `${rect.width}px`;
          ghost.style.height = `${rect.height}px`;
          ghost.style.left = `${t.clientX - rect.width / 2}px`;
          ghost.style.top = `${t.clientY - rect.height / 2}px`;
          document.body.appendChild(ghost);
          touchDrag.ghostEl = ghost;
          touchDrag.halfW = rect.width / 2;
          touchDrag.halfH = rect.height / 2;
        }

        e.preventDefault();
        if (touchDrag.ghostEl) {
          touchDrag.ghostEl.style.left = `${t.clientX - touchDrag.halfW}px`;
          touchDrag.ghostEl.style.top = `${t.clientY - touchDrag.halfH}px`;
        }

        document.querySelectorAll('.drag-over').forEach((n) => n.classList.remove('drag-over'));
        const target = document.elementFromPoint(t.clientX, t.clientY);
        if (!target) return;
        const groupEl = target.closest('.meld-group');
        if (groupEl) {
          groupEl.classList.add('drag-over');
        } else if (target.closest('#boardGroups')) {
          boardGroupsEl.classList.add('drag-over');
        } else if (target.closest('.hand-area') && touchDrag.cardIds.every(isFromTurnHand)) {
          handAreaEl.classList.add('drag-over');
        }
      },
      { passive: false }
    );

    function finishTouchDrag(e) {
      if (!touchDrag) return;
      const wasActive = touchDrag.active;
      const cardIds = touchDrag.cardIds.slice();
      if (touchDrag.ghostEl) touchDrag.ghostEl.remove();
      clearHighlights();
      touchDrag = null;

      if (!wasActive || !e.changedTouches || e.changedTouches.length === 0) return;
      e.preventDefault();

      const t = e.changedTouches[0];
      const target = document.elementFromPoint(t.clientX, t.clientY);
      if (!target) return;

      const groupEl = target.closest('.meld-group');
      if (groupEl && groupEl.dataset.groupIndex !== undefined) {
        onMoveToGroup(cardIds, Number(groupEl.dataset.groupIndex));
      } else if (target.closest('#boardGroups')) {
        onMoveToNewGroup(cardIds);
      } else if (target.closest('.hand-area') && cardIds.every(isFromTurnHand)) {
        onReturnToHand(cardIds);
      }
    }

    document.addEventListener('touchend', finishTouchDrag, { passive: false });
    document.addEventListener('touchcancel', finishTouchDrag);
  }

  root.RummiDnd = { init };
})(window);
