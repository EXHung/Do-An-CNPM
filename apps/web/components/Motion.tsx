'use client';

import { Component, createRef, type ReactNode } from 'react';

export async function closeWithMotion(source: Element, finish: () => void | Promise<void>) {
  const dialog = source.closest('dialog');
  if (!dialog?.open || dialog.dataset.closing) return;
  dialog.dataset.closing = 'true';
  try {
    const transitions = dialog.getAnimations().filter(animation => animation instanceof CSSTransition);
    if (transitions.length) await Promise.allSettled(transitions.map(animation => animation.finished));
    if (dialog.open && dialog.isConnected) await finish();
  } finally {
    delete dialog.dataset.closing;
  }
}

export function Collapse({ open, children, id }: { open: boolean; children: ReactNode; id?: string }) {
  return <div id={id} className="orbit-collapse" data-expanded={open} inert={!open}>
    <div>{children}</div>
  </div>;
}

type Positions = Map<string, DOMRect>;
type BoardProps = { children: ReactNode; order: string };

/** Capture positions before React moves cards between columns, including server rollbacks. */
export class AnimatedBoard extends Component<BoardProps> {
  private board = createRef<HTMLDivElement>();

  private cards() {
    return Array.from(this.board.current?.querySelectorAll<HTMLElement>('[data-card-id]') ?? []);
  }

  getSnapshotBeforeUpdate(previous: BoardProps): Positions | null {
    if (previous.order === this.props.order || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
    return new Map(this.cards().map(card => [card.dataset.cardId!, card.getBoundingClientRect()]));
  }

  componentDidUpdate(_previous: BoardProps, _state: unknown, before: Positions | null) {
    if (!before) return;
    const cards = this.cards();
    for (const card of cards) {
      card.getAnimations().filter(animation => animation.id === 'orbit-move').forEach(animation => animation.cancel());
    }
    const targets = cards.map(card => ({ card, rect: card.getBoundingClientRect() }));
    for (const { card, rect } of targets) {
      const previous = before.get(card.dataset.cardId!);
      if (!previous) continue;
      const x = previous.left - rect.left;
      const y = previous.top - rect.top;
      if (Math.abs(x) < 1 && Math.abs(y) < 1) continue;
      card.animate([{ translate: x + 'px ' + y + 'px', zIndex: 2 }, { translate: '0 0', zIndex: 2 }],
        { id: 'orbit-move', duration: 300, easing: 'ease-in-out' });
    }
  }

  render() {
    return <div className="kanban-board" ref={this.board}>{this.props.children}</div>;
  }
}
