import { useCallback, useMemo } from 'react';
import type { ReactElement } from 'react';
import { Avatar, Badge, KanbanCard, Rating } from '../../index';
import type { Candidate } from './candidates';
import { EXAMPLE_TODAY, OWNERS, dayMonth, daysBetween, moneyFull } from './deals';
import type { Deal } from './deals';
import { AlertCircleIcon, CalendarIcon, CheckIcon, ClockIcon } from './icons';

// The cards of both boards. A board of hundreds of cards renders only the ones that changed when
// the app gives it the same element for the same data: the hooks below keep the elements.

export interface DealCardOptions {
  /** The card of the deal that is open. */
  current: boolean;
  onOpen: (id: string) => void;
}

/** The one mark after the amount of a deal, or `null`. */
function dealFact(deal: Deal) {
  if (deal.signedOn !== undefined) {
    return (
      <span>
        <CheckIcon />
        Đã ký {dayMonth(deal.signedOn)}
      </span>
    );
  }
  if (deal.stage === 'lost') {
    return deal.lostReason === undefined ? null : <span>{deal.lostReason}</span>;
  }
  if (deal.due === undefined) return null;
  // Both are `YYYY-MM-DD`, which sorts as text.
  if (deal.due < EXAMPLE_TODAY) {
    return (
      <span style={{ color: 'var(--flg-danger)', fontWeight: 500 }}>
        <AlertCircleIcon />
        {dayMonth(deal.due)} · Quá hạn {daysBetween(deal.due, EXAMPLE_TODAY)} ngày
      </span>
    );
  }
  return (
    <span>
      <CalendarIcon />
      {dayMonth(deal.due)}
    </span>
  );
}

/** The class of the card of a deal, by which the page finds the card on the board. */
export const dealCardClass = (id: string) => `pipeline-deal-${id}`;

export function dealCard(deal: Deal, { current, onOpen }: DealCardOptions): ReactElement {
  const fact = dealFact(deal);
  return (
    <KanbanCard
      key={deal.id}
      value={deal.id}
      className={dealCardClass(deal.id)}
      title={deal.title}
      description={deal.company}
      badge={deal.priority ? <Badge variant="warning">Ưu tiên cao</Badge> : undefined}
      meta={
        <>
          <strong>{moneyFull(deal.amount)}</strong>
          {fact === null ? null : (
            <>
              <span>·</span>
              {fact}
            </>
          )}
        </>
      }
      end={<Avatar size="sm" alt={OWNERS[deal.owner]} fallback={deal.owner} />}
      locked={deal.signedOn !== undefined}
      onSelect={() => onOpen(deal.id)}
      current={current}
    />
  );
}

/**
 * `dealCard` with a cache: the same deal object, open or not as before, gives the same element. A
 * changed deal is a new object, so the `WeakMap` misses it and drops the old one with it. Pass a
 * stable `onOpen` (a state setter, or a `useCallback`): a new one builds every element again.
 */
export function useDealCards(
  currentId: string | null,
  onOpen: (id: string) => void,
): (deal: Deal) => ReactElement {
  const build = useMemo(() => {
    const cache = new WeakMap<Deal, { current: boolean; element: ReactElement }>();
    return (deal: Deal, current: boolean) => {
      const kept = cache.get(deal);
      if (kept && kept.current === current) return kept.element;
      const element = dealCard(deal, { current, onOpen });
      cache.set(deal, { current, element });
      return element;
    };
  }, [onOpen]);
  return useCallback((deal: Deal) => build(deal, deal.id === currentId), [build, currentId]);
}

/** `2026-11-16T09:00:00+07:00` as `16/11 09:00`, the time of the office that wrote it. */
const interviewTime = (iso: string) => `${dayMonth(iso)} ${iso.slice(11, 16)}`;

/** Words a screen reader says and the card does not show (`.pipeline-hidden`, pipeline.css). */
const hidden = (words: string) => <span className="pipeline-hidden">{words}</span>;

/**
 * What the card says about the step: the interview, or how long the candidate has been there. The
 * card shows it short ("9 ngày"), so the Avatar keeps its place at the end of the meta row; a screen
 * reader hears it whole ("9 ngày ở bước này").
 */
function candidateFact({ interviewAt, days }: Candidate) {
  if (interviewAt !== undefined) {
    return (
      <Badge variant="accent">
        <ClockIcon />
        {hidden('Phỏng vấn ')}
        {interviewTime(interviewAt)}
      </Badge>
    );
  }
  if (days >= 7) {
    return (
      <span style={{ color: 'var(--flg-warning)', fontWeight: 500 }}>
        <AlertCircleIcon />
        {days} ngày{hidden(' ở bước này')}
      </span>
    );
  }
  return (
    <span>
      <ClockIcon />
      {days === 0 ? 'Mới vào' : `${days} ngày`}
      {hidden(days === 0 ? ' bước này' : ' ở bước này')}
    </span>
  );
}

export function candidateCard(candidate: Candidate): ReactElement {
  return (
    <KanbanCard
      key={candidate.id}
      value={candidate.id}
      title={candidate.name}
      href={`#ung-vien-${candidate.id}`}
      description={candidate.source}
      meta={
        <>
          <Rating
            size="sm"
            readOnly
            value={candidate.score}
            labels={{ readOnly: (value, max) => `Đánh giá ${value} trên ${max}` }}
          />
          {candidateFact(candidate)}
        </>
      }
      end={<Avatar size="sm" alt={candidate.name} fallback={candidate.initials} />}
    />
  );
}

/** `candidateCard` with a cache by the candidate object. */
export function useCandidateCards(): (candidate: Candidate) => ReactElement {
  return useMemo(() => {
    const cache = new WeakMap<Candidate, ReactElement>();
    return (candidate: Candidate) => {
      let element = cache.get(candidate);
      if (!element) {
        element = candidateCard(candidate);
        cache.set(candidate, element);
      }
      return element;
    };
  }, []);
}
