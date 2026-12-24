'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import {
  Kanban,
  KanbanColumn,
  SearchField,
  Select,
  SelectItem,
  Switch,
  Toaster,
  toast,
} from '../../index';
import type { KanbanCanMove, KanbanCardMove, KanbanKey } from '../../index';
import { useDealCards } from './cards';
import { DealDrawer } from './DealDrawer';
import {
  EXAMPLE_NOW,
  INITIAL_DEALS,
  OWNERS,
  STAGES,
  matchesFilter,
  moneyShort,
  placeDeal,
  placeOf,
} from './deals';
import type { Deal, DealActivity, DealFilter, DealPlace, OwnerId, StageId } from './deals';
import { KANBAN_LABELS, SEARCH_LABELS, TOASTER_LABELS } from './labels';
import { LostReasonDialog } from './LostReasonDialog';
import './pipeline.css';

/** How long the pretend server takes to answer a save, in milliseconds. */
export const SAVE_DELAY_MS = 800;

/** The share of the saves that fail while "Lưu đôi khi thất bại" is on. */
const FAIL_RATE = 1 / 3;

const STAGE_TITLES = Object.fromEntries(STAGES.map((stage) => [stage.id, stage.title])) as Record<
  StageId,
  string
>;
const OWNER_ORDER: readonly OwnerId[] = ['TB', 'LH', 'PH', 'VL'];

/** A key of the board as the id of a deal. */
const idOf = (key: KanbanKey | null) => (key === null ? null : String(key));

/** What a failed save puts back, besides the place: the data the move changed. */
type Kept = Pick<Deal, 'negotiated' | 'lostReason' | 'activities'>;

/**
 * The sales pipeline of a CRM. A move changes the data at once and is saved after; a save that
 * fails puts the deal back where it was. A move to "Chốt thua" asks for a reason first. A deal
 * opens in a Drawer beside the board.
 */
export function SalesPipeline(): ReactElement {
  const titleId = useId();
  const [deals, setDeals] = useState<readonly Deal[]>(INITIAL_DEALS);
  const [filter, setFilter] = useState<DealFilter>({ query: '', owner: 'all' });
  const [failSometimes, setFailSometimes] = useState(false);
  // The move to "Chốt thua" that waits for its reason.
  const [asking, setAsking] = useState<KanbanCardMove | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  // A state setter never changes, so the elements of the cards are kept from render to render.
  const cardOf = useDealCards(openId, setOpenId);
  const byId = useMemo(() => new Map(deals.map((deal) => [deal.id, deal])), [deals]);

  // The pretend server. Each move has a number, and each deal keeps the number of its latest move:
  // the failure of an older one is dropped, since the place it would put back is not the place to
  // go back to any more. The answers that are still on their way when the page goes do nothing.
  const moves = useRef(0);
  const latest = useRef(new Map<string, number>());
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach(clearTimeout);
      pending.clear();
    };
  }, []);

  /** Saves move `ticket` of `deal`; on a failure it goes back to `back`, with the data it had. */
  const save = (deal: Deal, ticket: number, back: DealPlace, kept: Kept) => {
    // Drawn now, when the deal moves, and not when the answer comes.
    const fails = failSometimes && Math.random() < FAIL_RATE;
    latest.current.set(deal.id, ticket);
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      if (!fails || latest.current.get(deal.id) !== ticket) return;
      setDeals((now) => placeDeal(now, deal.id, back, kept));
      toast.error({
        title: 'Không lưu được',
        description: `${deal.title} đã về ${STAGE_TITLES[back.stage]}.`,
      });
    }, SAVE_DELAY_MS);
    timers.current.add(timer);
  };

  /**
   * Moves a deal where the board asks, then saves it. By the keys of its neighbours, not by an
   * index: a filtered board shows part of a stage only (spec §3.3). `lost` is the answer of the
   * Dialog for a move to "Chốt thua".
   */
  const move = (asked: KanbanCardMove, lost?: { reason: string; note: string }) => {
    const id = String(asked.card);
    const deal = byId.get(id);
    const back = placeOf(deals, id);
    if (deal === undefined || back === null) return;
    const to = asked.to.column as StageId;
    moves.current += 1;
    const ticket = moves.current;
    let change: Partial<Kept> | undefined;
    if (to !== deal.stage) {
      const activity: DealActivity = {
        id: `${id}-move-${ticket}`,
        // An application writes the real time here: new Date().toISOString().
        time: EXAMPLE_NOW,
        title: `Chuyển giai đoạn ${STAGE_TITLES[deal.stage]} → ${STAGE_TITLES[to]}${
          lost ? `: ${lost.reason}` : ''
        }`,
        tone: lost ? 'danger' : 'accent',
        ...(lost && lost.note !== '' ? { note: lost.note } : {}),
      };
      change = {
        negotiated: deal.negotiated === true || to === 'negotiation',
        lostReason: lost?.reason,
        activities: [activity, ...deal.activities],
      };
    }
    const place = { stage: to, after: idOf(asked.to.after), before: idOf(asked.to.before) };
    setDeals((now) => placeDeal(now, id, place, change));
    save(deal, ticket, back, {
      negotiated: deal.negotiated,
      lostReason: deal.lostReason,
      activities: deal.activities,
    });
  };

  // A move to "Chốt thua" changes nothing yet: the Dialog asks why first (Claude chốt 2).
  const onCardMove = (asked: KanbanCardMove) => {
    if (asked.to.column === 'lost' && asked.from.column !== 'lost') setAsking(asked);
    else move(asked);
  };

  // A deal that went through negotiation does not go back to "Tiềm năng" (Claude chốt 3).
  const canMove: KanbanCanMove = (card, _from, to) =>
    to === 'prospect' && byId.get(String(card))?.negotiated === true
      ? 'Deal đã qua đàm phán'
      : true;

  // Every other deal keeps its object, so every other card keeps its element.
  const rename = (id: string, title: string) =>
    setDeals((now) => now.map((deal) => (deal.id === id ? { ...deal, title } : deal)));

  const columns = STAGES.map((stage) => {
    const inStage = deals.filter((deal) => deal.stage === stage.id);
    const shown = inStage.filter((deal) => matchesFilter(deal, filter));
    return (
      <KanbanColumn
        key={stage.id}
        value={stage.id}
        title={stage.title}
        tone={stage.tone}
        limit={stage.limit}
        collapsible={stage.collapsed}
        defaultCollapsed={stage.collapsed}
        // The count is the whole stage's, so a limit warns while a filter is on; the total is
        // that of the deals on show (Claude chốt 4).
        count={inStage.length}
        summary={moneyShort(shown.reduce((sum, deal) => sum + deal.amount, 0))}
        empty={inStage.length === 0 ? 'Chưa có deal' : 'Không có deal khớp bộ lọc'}
      >
        {shown.map(cardOf)}
      </KanbanColumn>
    );
  });

  return (
    <div className="pipeline-page">
      <header className="pipeline-head">
        <h1 id={titleId} className="pipeline-title">
          Pipeline bán hàng
        </h1>
        <p className="pipeline-sub">{`Lumen CRM · ${deals.length} deal`}</p>
      </header>
      <div className="pipeline-toolbar">
        <SearchField
          className="pipeline-search"
          aria-label="Tìm deal"
          placeholder="Tìm theo tên deal"
          labels={SEARCH_LABELS}
          value={filter.query}
          onValueChange={(query) => setFilter((now) => ({ ...now, query }))}
        />
        <Select
          className="pipeline-owner"
          aria-label="Người phụ trách"
          value={filter.owner}
          onValueChange={(owner) =>
            setFilter((now) => ({ ...now, owner: owner as DealFilter['owner'] }))
          }
        >
          <SelectItem value="all">Tất cả người phụ trách</SelectItem>
          {OWNER_ORDER.map((owner) => (
            <SelectItem key={owner} value={owner}>
              {OWNERS[owner]}
            </SelectItem>
          ))}
        </Select>
        <Switch
          className="pipeline-switch"
          checked={failSometimes}
          onCheckedChange={setFailSometimes}
        >
          Lưu đôi khi thất bại
        </Switch>
      </div>
      <div className="pipeline-board">
        <Kanban
          aria-labelledby={titleId}
          headingLevel={2}
          locale="vi-VN"
          labels={KANBAN_LABELS}
          onCardMove={onCardMove}
          canMove={canMove}
        >
          {columns}
        </Kanban>
      </div>
      <LostReasonDialog
        deal={asking === null ? null : (byId.get(String(asking.card)) ?? null)}
        onConfirm={(reason, note) => {
          if (asking !== null) move(asking, { reason, note });
          setAsking(null);
        }}
        onCancel={() => setAsking(null)}
      />
      <DealDrawer
        deal={openId === null ? null : (byId.get(openId) ?? null)}
        onClose={() => setOpenId(null)}
        onRename={rename}
      />
      <Toaster labels={TOASTER_LABELS} />
    </div>
  );
}
