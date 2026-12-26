import {useLayoutEffect, useRef, type RefObject} from 'react';

type Position = {rect: DOMRect; field: boolean};

export function useCardMovement(
  board: RefObject<HTMLElement | null>,
  hand: RefObject<HTMLElement | null>,
  selected: string[],
  dragging: boolean
) {
  const previous = useRef(new Map<string, Position>());
  const flights = useRef(new Set<Animation>());
  const selection = useRef(selected);
  useLayoutEffect(() => {
    const active = flights.current;
    const stop = () => active.forEach(animation => animation.cancel());
    window.addEventListener('resize', stop);
    document.addEventListener('visibilitychange', stop);
    window.visualViewport?.addEventListener('resize', stop);
    return () => {
      window.removeEventListener('resize', stop);
      document.removeEventListener('visibilitychange', stop);
      window.visualViewport?.removeEventListener('resize', stop);
      stop();
    };
  }, []);

  useLayoutEffect(() => {
    if (dragging || !board.current || !hand.current) return;
    const next = new Map<string, Position>();
    const changed = selected.length !== selection.current.length || selected.some((id, index) => id !== selection.current[index]);
    const animate = changed && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const card of [
      ...board.current.querySelectorAll<HTMLElement>('[data-field-id]'),
      ...hand.current.querySelectorAll<HTMLElement>('[data-card-id]')
    ]) {
      const id = card.dataset.fieldId ?? card.dataset.cardId!;
      const field = card.dataset.fieldId !== undefined;
      const rect = card.getBoundingClientRect();
      next.set(id, {rect, field});
      const from = previous.current.get(id);
      if (!animate || !from || from.field === field || !rect.width || !from.rect.width) continue;
      const face = card.querySelector<HTMLElement>('.illustration');
      if (!face || !face.animate) continue;
      const dx = from.rect.x + from.rect.width / 2 - rect.x - rect.width / 2;
      const dy = from.rect.y + from.rect.height / 2 - rect.y - rect.height / 2;
      const scale = Math.min(1.35, Math.max(.65, from.rect.width / rect.width));
      const copy = face.cloneNode() as HTMLElement;
      copy.classList.add('local-card-flight');
      copy.setAttribute('aria-hidden', 'true');
      Object.assign(copy.style, {
        position: 'fixed', left: rect.x + 'px', top: rect.y + 'px',
        width: rect.width + 'px', height: rect.height + 'px',
        margin: '0', pointerEvents: 'none', zIndex: '139',
        filter: 'drop-shadow(0 5px 5px #12263855)'
      });
      document.body.append(copy);
      const hidden = face.animate([{opacity: 0}, {opacity: 0}], 260);
      const flight = copy.animate([
        {translate: dx + 'px ' + dy + 'px', scale: String(scale), rotate: field ? '-8deg' : '8deg'},
        {translate: '0 -4px', scale: '1.04', rotate: '0deg', offset: .78},
        {translate: '0 0', scale: '1', rotate: '0deg'}
      ], {duration: 260, easing: 'cubic-bezier(.2,.72,.24,1)'});
      flights.current.add(flight);
      flight.onfinish = flight.oncancel = () => {
        copy.remove();
        hidden.cancel();
        flights.current.delete(flight);
      };
    }
    previous.current = next;
    selection.current = selected;
  });
}
