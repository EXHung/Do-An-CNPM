'use client';

import { useEffect, useState } from 'react';
import { Check, CircleCheckBig, ListChecks, CalendarDays, AlarmClock, CalendarRange, FolderKanban } from 'lucide-react';
import { ProgressReport } from './ProgressReport';
import { api, Project, Task, ProgressRow } from '../lib/api';
import { Count, Pulse } from './Pulse';
import { canManageMembers, canWriteProjects, DueGroup, dueGroup, dueGroupNames, firstName, formatDay, projectStatusNames } from '../lib/format';
import { useWorkspace } from './context';
import { ProjectDialog } from './ProjectDialog';
import { Skeleton } from './ui';

const order: DueGroup[] = ['overdue', 'today', 'week', 'later', 'none'];

export function HomePage({ canAdd }: { canAdd: boolean }) {
  const { workspace, user, members, fail, go, href, openTask, report, dataKey } = useWorkspace();
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [progress, setProgress] = useState<ProgressRow[]>([]);
  const [period, setPeriod] = useState<'all' | DueGroup>('all');
  const [creating, setCreating] = useState(false);
  useEffect(() => {
    Promise.all([api<Task[]>(`/workspaces/${workspace.id}/my-tasks`), api<Project[]>(`/workspaces/${workspace.id}/projects`)])
      .then(([mine, list]) => { setTasks(mine); setProjects(list); }).catch(fail);
  }, [workspace.id, fail, dataKey]);
  useEffect(() => {
    let current = true;
    api<ProgressRow[]>(`/workspaces/${workspace.id}/progress`).then(rows => { if (current) setProgress(rows); }).catch(err => { if (current) fail(err); });
    return () => { current = false; };
  }, [workspace.id, dataKey, fail]);
  if (!tasks || !projects) return <div className="page"><Skeleton label="Đang tải tổng quan" /></div>;
  const groups = order.map(group => ({ group, items: tasks.filter(task => dueGroup(task.dueAt) === group) })).filter(entry => entry.items.length);
  const openProjects = projects.filter(project => project.status === 'PLANNED' || project.status === 'ACTIVE');
  const summary = [
    ['all', 'Việc đang mở', ListChecks],
    ['today', 'Đến hạn hôm nay', CalendarDays],
    ['week', '7 ngày tới', CalendarRange],
    ['overdue', 'Đã quá hạn', AlarmClock],
  ] as const;
  const shown = groups.filter(item => period === 'all' || item.group === period);
  const firstProject = openProjects[0];
  const steps = [
    { done: projects.length > 0, title: 'Tạo dự án', text: canWriteProjects(workspace.role) ? 'Gom công việc theo một mục tiêu.' : 'Quản lý của nhóm sẽ tạo dự án.', action: canWriteProjects(workspace.role) ? <button type="button" className="btn-primary" onClick={() => setCreating(true)}>Tạo dự án</button> : null },
    { done: projects.some(project => project.taskCount > 0), title: 'Thêm nhiệm vụ', text: 'Ghi việc cần làm và giao người thực hiện.', action: firstProject && canAdd ? <button type="button" className="btn-secondary" onClick={() => go({ page: 'project', projectId: firstProject.id })}>Mở dự án</button> : null },
    { done: members.length > 1, title: 'Mời đồng đội', text: 'Thêm người vào không gian để cùng làm.', action: canManageMembers(workspace.role) ? <button type="button" className="btn-secondary" onClick={() => go({ page: 'members' })}>Mời thành viên</button> : null },
  ];
  const showSetup = steps.some(step => !step.done);
  return <div className="page">
    <header className="page-head"><div><h1>Chào {firstName(user.displayName)}</h1><p>{new Date().getHours() < 12 ? 'Buổi sáng tốt lành! ' : new Date().getHours() < 18 ? 'Chúc bạn một buổi chiều hiệu quả! ' : 'Buổi tối vui vẻ! '}{tasks.length ? `Bạn có ${tasks.length} việc đang mở trong ${workspace.name}.` : `Hiện chưa có việc nào giao cho bạn trong ${workspace.name}.`}</p></div></header>
    {showSetup && <section className="section" aria-labelledby="setup-title"><h2 id="setup-title">Bắt đầu với nhóm của bạn</h2><ol className="setup">{steps.map(step => <li key={step.title} className={step.done ? 'is-done' : ''}><span className="setup-mark" aria-hidden="true">{step.done && <Check size={14} />}</span><div><strong>{step.title}{step.done && <span className="sr-only"> (đã xong)</span>}</strong><small>{step.text}</small></div>{!step.done && step.action}</li>)}</ol></section>}
    {tasks.length > 0 && <div className="work-summary" role="group" aria-label="Lọc việc của tôi theo hạn">
      {summary.map(([key, label, Icon]) => <button key={key} type="button" data-period={key}
        aria-pressed={period === key} onClick={() => setPeriod(period === key ? 'all' : key)}>
        <Icon size={20} aria-hidden="true" /><span>{label}</span>
        <strong><Count value={key === 'all' ? tasks.length : groups.find(item => item.group === key)?.items.length ?? 0}/></strong>
      </button>)}
    </div>}
    <Pulse key={workspace.id}/>
    <div className="home-grid">
      <section className="section" aria-labelledby="my-work-title">
        <h2 id="my-work-title"><ListChecks size={19} aria-hidden="true" />Việc của tôi</h2>
        {!tasks.length ? <div className="empty small"><CircleCheckBig size={24} aria-hidden="true" /><p>Khi được giao nhiệm vụ, việc sẽ hiện ở đây theo hạn hoàn thành.</p></div>
          : !shown.length ? <div className="empty small" role="status"><p>Không có việc trong khoảng thời gian này.</p><button type="button" className="btn-text" onClick={() => setPeriod('all')}>Xem tất cả việc</button></div>
          : shown.map(({ group, items }) => <div key={group} className={`due-group due-${group}`}><h3>{dueGroupNames[group]}<span>{items.length}</span></h3><ul className="rows">{items.map(task => <li key={task.id}><button type="button" className="row-main" onClick={() => openTask(task.id)}><strong>{task.title}</strong><small>{task.project.name}</small></button>{task.dueAt && <span className="row-date">{formatDay(task.dueAt)}</span>}</li>)}</ul></div>)}
      </section>
      <section className="section" aria-labelledby="open-projects-title">
        <h2 id="open-projects-title"><FolderKanban size={19} aria-hidden="true" />Dự án đang mở</h2>
        {!openProjects.length ? <p>Chưa có dự án đang mở.</p> : <ul className="rows">{openProjects.slice(0, 6).map(project => <li key={project.id}><a className="row-main" href={href({ page: 'project', projectId: project.id })} onClick={event => { event.preventDefault(); go({ page: 'project', projectId: project.id }); }}><strong>{project.name}</strong><small>{project.taskCount} nhiệm vụ · {projectStatusNames[project.status]}</small></a></li>)}</ul>}
      </section>
    </div>
    <ProgressReport rows={progress} />
    {creating && <ProjectDialog onClose={() => setCreating(false)} onSaved={saved => { setCreating(false); report({ notice: `Đã tạo dự án ${saved.name}.` }); go({ page: 'project', projectId: saved.id }); }} />}
  </div>;
}
