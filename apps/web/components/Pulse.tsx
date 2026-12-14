'use client';

import { useEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, FolderKanban, Search, Users, ListChecks } from 'lucide-react';
import { api, Project, Task } from '../lib/api';
import { dayKey, todayKey, formatDay } from '../lib/format';
import { useWorkspace } from './context';
import { Avatar, Modal, Skeleton } from './ui';

function useIndex() {
  const { workspace, dataKey, fail } = useWorkspace();
  const [items, setItems] = useState<Task[]>();
  useEffect(() => {
    let active = true;
    api<Task[]>('/workspaces/' + workspace.id + '/task-index')
      .then(rows => { if (active) setItems(rows); }).catch(err => { if (active) fail(err); });
    return () => { active = false; };
  }, [workspace.id, dataKey, fail]);
  return items;
}

export function Count({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const start = performance.now();
    let frame = requestAnimationFrame(step);
    function step(now: number) {
      const t = Math.min(1, Math.max(0, (now - start) / 350));
      if (el) el.textContent = String(Math.round(value * (1 - Math.cos(t * Math.PI)) / 2));
      if (t < 1) frame = requestAnimationFrame(step);
    }
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <span ref={ref}>{value}</span>;
}

export function Pulse() {
  const tasks = useIndex();
  const { members, openTask } = useWorkspace();
  const today = todayKey();
  const [month, setMonth] = useState(today.slice(0,7));
  const [date, setDate] = useState('');
  const [person, setPerson] = useState('');
  if (!tasks?.length) return null;
  const live = tasks.filter(t => t.status.type !== 'CANCELLED');
  const done = live.filter(t => t.status.type === 'DONE').length;
  const doing = live.filter(t => t.status.type === 'IN_PROGRESS').length;
  const pct = live.length ? Math.round(100 * done / live.length) : 0;
  const counts = new Map<string, number>();
  const dates = new Map<string, number>();
  for (const task of live) {
    if (task.status.type === 'DONE') continue;
    const id = task.assignee?.id ?? 'none';
    counts.set(id, (counts.get(id) ?? 0) + 1);
    const key = dayKey(task.dueAt);
    dates.set(key, (dates.get(key) ?? 0) + 1);
  }
  const people = members.map(m => ({ id: m.userId, name: m.user.displayName }));
  if (counts.has('none')) people.push({ id: 'none', name: 'Chưa giao' });
  const max = Math.max(1,...counts.values());
  const [year, num] = month.split('-').map(Number);
  const shift = (by: number) => {
    setMonth(new Date(Date.UTC(year,num-1+by,1)).toISOString().slice(0,7));
    setDate('');
  };
  const start = (new Date(month + '-01T00:00:00Z').getUTCDay()+6)%7;
  const selected = date || person;
  const rows = selected ? live.filter(t => t.status.type !== 'DONE' && (date ? dayKey(t.dueAt) === date : (t.assignee?.id ?? 'none') === person)) : tasks.slice(0,4);
  return <>
    <section className="pulse" aria-label="Tổng quan nhóm">
      <div className="pulse-card">
        <h2 title="Tỷ lệ số việc hoàn thành, gồm cả nhiệm vụ con và bỏ qua việc bị hủy">Tiến độ nhóm</h2>
        <div className="ring-wrap"><div className="pulse-ring" style={{background: 'conic-gradient(var(--accent) '+pct+'%, #38b9ce 0 '+(live.length ? (done+doing)*100/live.length : 0)+'%, var(--line) 0)'}}>
          <div><b><Count value={pct}/>%</b><small>{done}/{live.length} việc</small></div>
        </div></div>
        <div className="legend"><span>Hoàn thành <b>{done}</b></span><span>Đang làm <b>{doing}</b></span><span>Còn lại <b>{live.length-done-doing}</b></span></div>
      </div>
      <div className="pulse-card"><h2>Phân bổ việc đang mở</h2><div className="loads">
        {people.sort((a,b) => (counts.get(b.id) ?? 0)-(counts.get(a.id) ?? 0)).map(p =>
          <button key={p.id} aria-pressed={person===p.id} onClick={() => { setDate(''); setPerson(person===p.id ? '' : p.id); }}>
            <Avatar name={p.name}/><span>{p.name}<i style={{width: ((counts.get(p.id) ?? 0)*100/max)+'%'}}/></span><b>{counts.get(p.id) ?? 0}</b>
          </button>)}
      </div></div>
      <div className="pulse-card"><h2><CalendarDays size={16}/>Tháng {num}/{year}
        <button aria-label="Xem tháng trước" onClick={() => shift(-1)}><ChevronLeft size={16}/></button>
        <button aria-label="Xem tháng sau" onClick={() => shift(1)}><ChevronRight size={16}/></button></h2>
        <div className="mini-days" key={month}>{['T2','T3','T4','T5','T6','T7','CN'].map(d => <small key={d}>{d}</small>)}
          {Array.from({length:new Date(Date.UTC(year,num,0)).getUTCDate()},(_,i) => {
            const key = month+'-'+String(i+1).padStart(2,'0');
            return <button key={key} style={{gridColumnStart: i===0 ? start+1 : undefined}} aria-label={key+' · '+ (dates.get(key) ?? 0)+' việc đang mở'} aria-pressed={date===key} data-today={today===key} data-mark={dates.has(key)} onClick={() => {setPerson(''); setDate(date===key?'':key);}}>{i+1}</button>;
          })}
        </div><small>● Hạn của việc đang mở</small>
      </div>
    </section>
    <details className="recent" open={Boolean(selected)} key={selected}><summary>{date ? 'Hạn ngày '+formatDay(date) : person ? 'Việc của '+people.find(p=>p.id===person)?.name : 'Cập nhật gần đây'} · {rows.length}</summary>
      {rows.map(t => <button key={t.id} onClick={() => openTask(t.id)}><time>{formatDay(t.updatedAt)}</time><span>{t.humanReadableKey} · {t.title}</span><small>{t.status.name}</small></button>)}
      {!rows.length && <p>Không có việc đang mở.</p>}
    </details>
  </>;
}

const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d');
export function Finder({ close }: { close: () => void }) {
  const { members, workspace, openTask, go, fail } = useWorkspace();
  const tasks = useIndex();
  const [projects, setProjects] = useState<Project[]>([]);
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
    api<Project[]>('/workspaces/'+workspace.id+'/projects').then(setProjects).catch(fail);
  }, [workspace.id, fail]);
  const matches = (value: string) => fold(value).includes(fold(query.trim()));
  const hits = [
    ...projects.filter(p=>matches(p.key+' '+p.name)).map(p=>({ id:p.id, icon:FolderKanban, label:p.name, hint:'Dự án · '+p.key, run:()=>go({page:'project',projectId:p.id}) })),
    ...members.filter(m=>matches(m.user.displayName+' '+m.user.email)).map(m=>({id:m.userId, icon:Users, label:m.user.displayName, hint:m.user.email, run:()=>go({page:'members',memberId:m.userId})})),
    ...(tasks ?? []).filter(t=>matches(t.humanReadableKey+' '+t.title+' '+t.project.name)).map(t=>({id:t.id, icon:ListChecks, label:t.title, hint:t.humanReadableKey+' · '+t.project.name, run:()=>openTask(t.id)})),
  ];
  function choose(i: number) { if (hits[i]) { close(); hits[i].run(); } }
  return <Modal title="Tìm nhanh" onClose={close}>
    <label className="find-box"><Search size={18}/><input ref={input} aria-label="Tìm nhanh" placeholder="Dự án, nhiệm vụ, thành viên…" value={query} onChange={e=>{setQuery(e.target.value); setIndex(0);}} onKeyDown={e=>{
      if (e.key==='Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); choose(index); }
      if (hits.length && ['ArrowUp','ArrowDown'].includes(e.key)) {
        e.preventDefault();
        const i=(index+(e.key==='ArrowDown'?1:-1)+hits.length)%hits.length;
        setIndex(i);
        document.getElementById('hit-'+i)?.scrollIntoView({block:'nearest'});
      }
    }}/></label>
    <div className="hits" key={query}>{hits.map(({icon: Icon,id,label,hint},i)=><button key={id} id={'hit-'+i} data-active={i===index} onClick={()=>choose(i)}><Icon size={17}/><span>{label}<small>{hint}</small></span></button>)}
    {!tasks && <Skeleton label="Đang tìm"/>}{tasks && !hits.length && <p>Không tìm thấy kết quả.</p>}</div>
    <small>↑ ↓ để chọn · Enter để mở · Esc để đóng</small>
  </Modal>;
}
