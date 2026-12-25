'use client';

import type { ReactElement } from 'react';
import {
  Avatar,
  DescriptionItem,
  DescriptionList,
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  InlineEdit,
  Timeline,
  TimelineItem,
} from '../../index';
import { EXAMPLE_NOW, EXAMPLE_ZONE, OWNERS, STAGES, moneyFull } from './deals';
import type { Deal } from './deals';
import { EDIT_LABELS, TIMELINE_LABELS } from './labels';

/** `2026-11-20` as the page writes a full date, `20/11/2026`. */
const fullDate = (iso: string) => iso.split('-').reverse().join('/');

/** The day a deal should close, the day it was signed, or nothing. */
function closing(deal: Deal): string {
  if (deal.signedOn !== undefined) return `Đã ký ${fullDate(deal.signedOn)}`;
  return deal.due === undefined ? '—' : fullDate(deal.due);
}

const requireTitle = (title: string) =>
  title.trim() === '' ? 'Tên deal không được để trống' : undefined;

/** What the Drawer holds while it is open: the facts of the deal, then its activity. */
function DealDetails({
  deal,
  onRename,
}: {
  deal: Deal;
  onRename: (id: string, title: string) => void;
}) {
  const stage = STAGES.find((one) => one.id === deal.stage)?.title ?? '';
  return (
    <>
      <DrawerHeader>
        <DrawerTitle>{deal.title}</DrawerTitle>
        <DrawerDescription>{`${deal.company} · ${stage}`}</DrawerDescription>
      </DrawerHeader>
      <DescriptionList variant="divided">
        <DescriptionItem label="Tên deal">
          <InlineEdit
            value={deal.title}
            onSave={(title) => onRename(deal.id, title.trim())}
            validate={requireTitle}
            labels={EDIT_LABELS}
          />
        </DescriptionItem>
        <DescriptionItem label="Giá trị">{moneyFull(deal.amount)}</DescriptionItem>
        <DescriptionItem label="Người phụ trách">
          <span className="pipeline-person">
            <Avatar size="sm" alt="" fallback={deal.owner} />
            {OWNERS[deal.owner]}
          </span>
        </DescriptionItem>
        <DescriptionItem label="Hạn chốt">{closing(deal)}</DescriptionItem>
        {deal.stage === 'lost' ? (
          <DescriptionItem label="Lý do thua">{deal.lostReason}</DescriptionItem>
        ) : null}
      </DescriptionList>
      <h3 className="pipeline-activity">Hoạt động</h3>
      <Timeline
        size="sm"
        groupBy="day"
        locale="vi-VN"
        labels={TIMELINE_LABELS}
        now={EXAMPLE_NOW}
        timeZone={EXAMPLE_ZONE}
      >
        {deal.activities.map((activity) => (
          <TimelineItem
            key={activity.id}
            title={activity.title}
            time={activity.time}
            tone={activity.tone}
          >
            {activity.note === undefined ? null : <p>{activity.note}</p>}
          </TimelineItem>
        ))}
      </Timeline>
      <DrawerFooter>
        <DrawerClose variant="secondary">Đóng</DrawerClose>
      </DrawerFooter>
    </>
  );
}

/**
 * The deal that is open, beside the board: open while `deal` is not `null`. Its name is edited in
 * place and given to `onRename`; closing it (Esc, "Đóng", a press outside) calls `onClose`.
 */
export function DealDrawer({
  deal,
  onClose,
  onRename,
}: {
  deal: Deal | null;
  onClose: () => void;
  onRename: (id: string, title: string) => void;
}): ReactElement {
  return (
    <Drawer
      open={deal !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DrawerContent>
        {deal === null ? null : <DealDetails deal={deal} onRename={onRename} />}
      </DrawerContent>
    </Drawer>
  );
}
