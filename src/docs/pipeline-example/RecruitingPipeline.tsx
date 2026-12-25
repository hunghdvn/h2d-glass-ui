'use client';

import { useId, useState } from 'react';
import type { ReactElement } from 'react';
import { Kanban, KanbanColumn } from '../../index';
import type { KanbanCardMove } from '../../index';
import { HIRE_STAGES, INITIAL_CANDIDATES, byScore, moveCandidate } from './candidates';
import type { Candidate, HireStageId } from './candidates';
import { useCandidateCards } from './cards';
import { KANBAN_LABELS } from './labels';
import './pipeline.css';

/**
 * The hiring pipeline of an HRM. The board sorts itself (`order="sorted"`): a column shows its
 * candidates by score, then by name, so a move changes the step of a candidate and nothing else.
 */
export function RecruitingPipeline(): ReactElement {
  const titleId = useId();
  const [list, setList] = useState<readonly Candidate[]>(INITIAL_CANDIDATES);
  const cardOf = useCandidateCards();

  const onCardMove = ({ card, to }: KanbanCardMove) =>
    setList((list) => moveCandidate(list, String(card), to.column as HireStageId));

  return (
    <div className="pipeline-page">
      <header className="pipeline-head">
        <h1 id={titleId} className="pipeline-title">
          Tuyển dụng: Chuyên viên kinh doanh
        </h1>
        <p className="pipeline-sub">{`Phòng Kinh doanh · ${list.length} ứng viên`}</p>
      </header>
      <div className="pipeline-board">
        <Kanban
          aria-labelledby={titleId}
          order="sorted"
          headingLevel={2}
          locale="vi-VN"
          labels={KANBAN_LABELS}
          onCardMove={onCardMove}
        >
          {HIRE_STAGES.map((stage) => (
            <KanbanColumn
              key={stage.id}
              value={stage.id}
              title={stage.title}
              tone={stage.tone}
              empty={stage.empty}
            >
              {list
                .filter((candidate) => candidate.stage === stage.id)
                .sort(byScore)
                .map(cardOf)}
            </KanbanColumn>
          ))}
        </Kanban>
      </div>
    </div>
  );
}
