import { ChartNoAxesCombined, ChevronRight } from 'lucide-react';
import type { ProgressRow } from '../lib/api';
import { useWorkspace } from './context';

export function ProgressReport({ rows, isProject = false }: { rows: ProgressRow[]; isProject?: boolean }) {
  const { go } = useWorkspace();
  if (!rows.length) return null;
  return <section className="section progress-report" aria-label="Báo cáo tiến độ">
    <h2><ChartNoAxesCombined size={19} aria-hidden="true" />Báo cáo tiến độ</h2>
    <ul className="report-list">
      {rows.map(row => {
        const counts = [
          ['Cần làm', row.counts.TODO + row.counts.BACKLOG, 'todo'],
          ['Đang làm', row.counts.IN_PROGRESS, 'doing'],
          ['Đang duyệt', row.counts.REVIEW, 'review'],
          ['Hoàn thành', row.counts.DONE, 'done'],
          ['Đã hủy', row.counts.CANCELLED, 'cancelled'],
          ['Quá hạn', row.overdue, 'late'],
        ] as const;
        return <li key={row.id}>
          {!isProject && <button type="button" className="report-link" onClick={() => go({ page: 'project', projectId: row.id })}>{row.name}<ChevronRight size={16} aria-hidden="true" /></button>}
          <div className="progress-value">
            <progress max={100} value={row.progress} aria-label={`Tiến độ ${row.name}`} />
            <b>{row.progress}%</b>
          </div>
          <div className="report-counts">{counts.map(([name, count, kind]) =>
            !count && (kind === 'review' || kind === 'cancelled') ? null :
              <span key={kind} data-kind={kind}><i />{name} <b>{count}</b></span>
          )}</div>
        </li>;
      })}
    </ul>
  </section>;
}
