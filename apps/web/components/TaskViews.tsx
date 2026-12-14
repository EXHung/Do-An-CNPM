'use client';
import { List, Columns3, CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { ReactNode, useState } from 'react';
import { TaskLink } from './TaskLink';
import { AnimatedBoard } from './Motion';
import { Task } from '../lib/api';
import { dayKey, formatDay, todayKey } from '../lib/format';

export const priorityNames = { LOW: 'Thấp', MEDIUM: 'Trung bình', HIGH: 'Cao', URGENT: 'Khẩn cấp' };
export type TaskStatus = Task['status'];
type Props = { filtered: boolean; tasks: Task[]; statuses: TaskStatus[]; canEdit: boolean; busy: boolean; schedule: (task:Task,date:string|null)=>void; openTask: (id: string) => void; move: (task: Task, statusId: string, beforeTaskId: string | null) => void; children: ReactNode };
export function TaskViews({ filtered, tasks, statuses, canEdit, busy, schedule, openTask, move, children }: Props) {
  const [view, setView] = useState<'list' | 'board' | 'calendar'>('list');
  const [month, setMonth] = useState(todayKey().slice(0, 7));
  const [dragging, setDragging] = useState<string | null>(null);
  const [over,setOver] = useState('');
  function reset() {setDragging(null); setOver('');}
  const calendarDrag = (task: Task) => ({
    draggable:canEdit && !busy,
    title:task.description || task.title,
    onDragStart:(e:React.DragEvent)=>{ e.dataTransfer.setData('text/plain',task.id); setDragging(task.id); },
    onDragEnd:reset,
    onTouchStart:(e:React.TouchEvent)=>{ if(canEdit && !busy && e.touches.length===1) setDragging(task.id); },
    onTouchMove:(e:React.TouchEvent)=>{
      const p=e.touches[0];
      if(dragging) setOver(document.elementFromPoint(p.clientX,p.clientY)?.closest<HTMLElement>('[data-day]')?.dataset.day ?? '');
    },
    onTouchEnd:()=>{ if(over) reschedule(over); reset(); },
    onTouchCancel:reset
  });
  function reschedule(day:string) {
    const task=tasks.find(t=>t.id===dragging);
    if(task && canEdit && !busy && dayKey(task.dueAt)!==day) schedule(task,day || null);
    reset();
  }
  const ordered = [...tasks].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
  const drop = (statusId: string, before: string | null) => {
    const task = tasks.find(item => item.id === dragging); reset();
    if (task && task.id !== before && canEdit && !busy) move(task, statusId, before);
  };
  const card = (task: Task) => <>
    <TaskLink task={task} statuses={statuses} editable={canEdit && !busy} change={id=>move(task,id,null)}><small>{task.humanReadableKey}{task.parentTaskId ? ' · Nhiệm vụ con' : ''}</small><strong>{task.title}</strong></TaskLink>
    <div className="task-tags"><span className={`tag priority-${task.priority.toLowerCase()}`}>{priorityNames[task.priority]}</span>{task.labelNames.map(label => <span className="tag" key={label}>{label}</span>)}</div>
    <small>{task.assignee?.displayName ?? 'Chưa giao'}{task.dueAt ? ` · ${formatDay(task.dueAt)}` : ''}</small>
  </>;
  const [year, number] = month.split('-').map(Number);
  function shiftMonth(delta: number) {
    setMonth(new Date(Date.UTC(year, number - 1 + delta, 1)).toISOString().slice(0, 7));
  }
  const first = new Date(Date.UTC(year, number - 1, 1));
  const offset = (first.getUTCDay() + 6) % 7;
  const dates = Array.from({ length: 42 }, (_, i) => new Date(Date.UTC(year, number - 1, i - offset + 1)).toISOString().slice(0, 10));
  return <section aria-label="Theo dõi nhiệm vụ" aria-busy={busy}>
    <div className="task-view-tabs" role="group" aria-label="Chế độ xem nhiệm vụ">{(['list', 'board', 'calendar'] as const).map((value, i) => <button type="button" className={view === value ? 'btn-primary' : 'btn-secondary'} aria-pressed={view === value} key={value} onClick={() => setView(value)}>{[<List key="list" size={16} aria-hidden="true" />, <Columns3 key="board" size={16} aria-hidden="true" />, <CalendarDays key="calendar" size={16} aria-hidden="true" />][i]}{['Danh sách', 'Kanban', 'Lịch'][i]}</button>)}</div>
    <div className="view-content" key={view}>
    {view === 'list' && children}
    {view === 'board' && <>{filtered && <p className="field-hint">Xóa bộ lọc để sắp xếp thẻ Kanban.</p>}{canEdit && <p className="field-hint">Kéo thẻ để đổi cột hoặc sắp xếp. Bạn cũng có thể dùng ô Trạng thái trên mỗi thẻ.</p>}<AnimatedBoard order={ordered.map(task => task.id + ':' + task.status.id).join('|')}>{statuses.map(status => <section className="kanban-column" data-state={status.type} key={status.id} aria-label={status.name} onDragOver={e => { if (canEdit && !busy) e.preventDefault(); }} onDrop={e => { e.preventDefault(); drop(status.id, null); }}>
      <h2>{status.name} <small>{ordered.filter(task => task.status.id === status.id).length}</small></h2>
      {ordered.filter(task => task.status.id === status.id).map(task => <article key={task.id} className="kanban-card" data-card-id={task.id} data-task-id={task.id} data-insert={over===task.id && dragging!==task.id} data-dragging={dragging === task.id} draggable={canEdit && !busy} onDragStart={e => { e.dataTransfer.setData('text/plain', task.id); setDragging(task.id); }} onDragEnd={reset} onDragOver={e => { if (canEdit && !busy) { e.preventDefault(); setOver(task.id); } }} onDrop={e => { e.preventDefault(); e.stopPropagation(); drop(status.id, task.id); }}>
        {card(task)}{canEdit && <label><span className="sr-only">Trạng thái của {task.title}</span><select value={task.status.id} disabled={busy} onChange={e => move(task, e.target.value, null)}>{statuses.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}</select></label>}
      </article>)}
      {!ordered.some(task => task.status.id === status.id) && <p className="field-hint">Chưa có nhiệm vụ.</p>}
    </section>)}</AnimatedBoard></>}
    {view === 'calendar' && <><div className="month-controls"><button type="button" className="btn-secondary" aria-label="Tháng trước" onClick={() => shiftMonth(-1)}><ChevronLeft size={17} /></button><label className="calendar-month"><span className="sr-only">Tháng hiển thị</span><input type="month" value={month} required onChange={e => { if (/^\d{4}-\d{2}$/.test(e.target.value)) setMonth(e.target.value); }} /></label><button type="button" className="btn-secondary" aria-label="Tháng sau" onClick={() => shiftMonth(1)}><ChevronRight size={17} /></button><button type="button" className="btn-secondary" onClick={() => setMonth(todayKey().slice(0, 7))}>Hôm nay</button></div><p className="field-hint">Nhiệm vụ được xếp theo hạn hoàn thành. {canEdit ? 'Kéo thẻ sang ngày khác để đổi hạn hoặc mở nhiệm vụ để chỉnh sửa.' : ''}</p><div className="calendar-scroll"><div className="task-calendar" key={month}>{['Thứ 2','Thứ 3','Thứ 4','Thứ 5','Thứ 6','Thứ 7','CN'].map(name => <strong key={name}>{name}</strong>)}{dates.map(date => <section key={date} data-day={date} data-drop={over===date} onDragOver={e=>{if(dragging){e.preventDefault();setOver(date);}}} onDrop={e=>{ e.preventDefault();reschedule(date); }} className={`calendar-day ${date.slice(0, 7) !== month ? 'other-month' : ''} ${date === todayKey() ? 'calendar-today' : ''}`} aria-label={`Ngày ${date}`}><time dateTime={date}>{Number(date.slice(-2))}</time>{ordered.filter(task => dayKey(task.dueAt) === date).map(task => <button type="button" key={task.id} {...calendarDrag(task)} data-state={task.status.type} onClick={() => openTask(task.id)}><small>{task.humanReadableKey} · {task.status.name}</small>{task.title}</button>)}</section>)}</div></div><section className="unscheduled" onDragOver={e=>{if(dragging)e.preventDefault();}} onDrop={e=>{e.preventDefault();reschedule('');}}><h2>Chưa đặt hạn</h2>{ordered.filter(task => !task.dueAt).map(task => <button type="button" className="btn-text" key={task.id} {...calendarDrag(task)} onClick={() => openTask(task.id)}>{task.humanReadableKey} · {task.title}</button>)}</section></>}
    </div>
  </section>;
}
