'use client';

import { FormEvent, useEffect, useState } from 'react';
import { api, ApiError, message, Task } from '../lib/api';
import { canWriteTasks, dayKey, formatDay } from '../lib/format';
import { useWorkspace } from './context';
import { ConfirmDialog, MemberSelect, Modal, Notice, Skeleton } from './ui';
import { priorityNames, TaskStatus } from './TaskViews';

import { closeWithMotion } from './Motion';
import { TaskDiscussion } from './TaskDiscussion';

export function TaskDrawer({ taskId, onClose }: { taskId: string; onClose: () => void }) {
  const { workspace, members, fail, report, touchData, openTask: openChild } = useWorkspace();
  const [task, setTask] = useState<Task | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [dueAt, setDueAt] = useState('');
  const [statusId, setStatusId] = useState('');
  const [priority, setPriority] = useState<Task['priority']>('MEDIUM');
  const [labels, setLabels] = useState('');
  const [startAt, setStartAt] = useState('');
  const [estimate, setEstimate] = useState('');
  const [statuses, setStatuses] = useState<TaskStatus[]>([]);
  const [children, setChildren] = useState<Task[]>([]);
  const [childTitle, setChildTitle] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const url = `/workspaces/${workspace.id}/tasks/${taskId}`;
  const show = (item: Task) => { setTask(item); setTitle(item.title); setDescription(item.description ?? ''); setAssigneeId(item.assignee?.id ?? ''); setDueAt(dayKey(item.dueAt)); setStatusId(item.status.id); setPriority(item.priority); setLabels(item.labelNames.join(', ')); setStartAt(dayKey(item.startAt)); setEstimate(item.estimateMinutes?.toString() ?? ''); };
  useEffect(() => {
    setTask(null); setError(''); setChildren([]); setChildTitle('');
    api<Task>(url).then(async item => { show(item); const [options, list] = await Promise.all([api<TaskStatus[]>(`/workspaces/${workspace.id}/projects/${item.projectId}/task-options`), api<Task[]>(`/workspaces/${workspace.id}/projects/${item.projectId}/tasks`)]); setStatuses(options); setChildren(list.filter(child => child.parentTaskId === item.id)); }).catch(err => {
      if (err instanceof ApiError && err.status === 401) fail(err); else setError(message(err));
    });
  }, [url, fail, workspace.id]);
  const canEdit = canWriteTasks(workspace.role);
  async function run(action: () => Promise<void>) {
    setPending(true); setError('');
    try { await action(); }
    catch (err) {
      if (err instanceof ApiError && err.status === 401) { fail(err); return; }
      setError(message(err));
      // Replace a stale form with the saved task so old values cannot be written back.
      if (err instanceof ApiError && err.status === 409) await api<Task>(url).then(show).catch(() => {});
      touchData();
    } finally { setPending(false); }
  }
  const save = (event: FormEvent) => {
    event.preventDefault();
    const form = event.currentTarget;
    return run(async () => {
      if (!task) return;
      await api(url, 'PATCH', { title, description, assigneeId: assigneeId || null, dueAt: dueAt || null, startAt: startAt || null, statusId, priority, labelNames: labels.split(',').map(label => label.trim()).filter(Boolean), estimateMinutes: estimate === '' ? null : Number(estimate), version: task.version });
      await closeWithMotion(form, () => { report({ notice: 'Đã lưu nhiệm vụ.' }); onClose(); });
      touchData();
    });
  };
  const remove = () => run(async () => {
    if (!task) return;
    await api(`${url}?version=${task.version}`, 'DELETE');
    const row = document.querySelector('[data-task-id="'+task.id+'"]');
    if (row && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      await row.animate([{opacity:1},{opacity:0,transform:'scale(.92)'}],{duration:210,easing:'ease-in-out'}).finished;
    }
    report({ notice: `Đã xóa ${task.humanReadableKey}.`, undo: () => api(url+'/restore','POST',{ version: task.version+1 }) }); touchData(); onClose();
  });
  return <Modal variant="drawer" title={task ? task.humanReadableKey : 'Nhiệm vụ'} onClose={onClose}>
    {!task ? (error ? <Notice error={error} /> : <Skeleton label="Đang tải nhiệm vụ" />) : <form onSubmit={save}>
      <p className="drawer-context">{task.project.name} · {task.status.name}</p>
      <label>Tên nhiệm vụ<input value={title} onChange={e => setTitle(e.target.value)} minLength={1} maxLength={200} required disabled={!canEdit} /></label>
      <label>Mô tả<textarea rows={6} value={description} onChange={e => setDescription(e.target.value)} maxLength={5000} disabled={!canEdit} placeholder={canEdit ? 'Cần làm cụ thể những gì?' : 'Chưa có mô tả.'} /></label>
      <div className="form-grid">
        <label>Người thực hiện<MemberSelect members={members} value={assigneeId} onChange={setAssigneeId} label="Người thực hiện" disabled={!canEdit} /></label>
        <label>Hạn hoàn thành<input type="date" value={dueAt} onChange={e => setDueAt(e.target.value)} disabled={!canEdit} /></label>
      </div>
      <div className="form-grid">
        <label>Trạng thái nhiệm vụ<select value={statusId} onChange={e => setStatusId(e.target.value)} disabled={!canEdit || pending}>{statuses.map(status => <option key={status.id} value={status.id}>{status.name}</option>)}</select></label>
        <label>Độ ưu tiên<select value={priority} onChange={e => setPriority(e.target.value as Task['priority'])} disabled={!canEdit || pending}>{(Object.keys(priorityNames) as Task['priority'][]).map(value => <option value={value} key={value}>{priorityNames[value]}</option>)}</select></label>
        <label>Ngày bắt đầu<input type="date" value={startAt} onChange={e => setStartAt(e.target.value)} disabled={!canEdit || pending} /></label>
        <label>Ước lượng phút<input type="number" min="0" max="525600" step="1" value={estimate} onChange={e => setEstimate(e.target.value)} disabled={!canEdit || pending} /></label>
      </div>
      <label>Nhãn nhiệm vụ<input value={labels} onChange={e => setLabels(e.target.value)} disabled={!canEdit || pending} placeholder="Ví dụ: Giao diện, API" /><small>Tối đa 10 nhãn, mỗi nhãn tối đa 40 ký tự; ngăn cách bằng dấu phẩy.</small></label>
      <small className="field-hint">Tạo bởi {task.createdBy.displayName} ngày {formatDay(task.createdAt)}.</small>
      <Notice error={error} />
      {canEdit && <div className="modal-actions spread"><button type="button" className="btn-danger" disabled={pending} onClick={() => setConfirming(true)}>Xóa nhiệm vụ</button><button className="btn-primary" disabled={pending}>{pending ? 'Đang lưu…' : 'Lưu nhiệm vụ'}</button></div>}
    </form>}
    {task && !task.parentTaskId && <section className="subtask-section"><h3>Nhiệm vụ con ({children.length})</h3><ul className="rows">{children.map(child => <li key={child.id}><button type="button" className="row-main" onClick={() => { openChild(child.id); }}><strong>{child.title}</strong><small>{child.humanReadableKey} · {child.status.name}</small></button></li>)}</ul>{canEdit && <form className="subtask-add" onSubmit={event => { event.preventDefault(); void run(async () => { const created = await api<Task>(`/workspaces/${workspace.id}/projects/${task.projectId}/tasks`, 'POST', { title: childTitle, parentTaskId: task.id }); setChildren(list => [...list, created]); setChildTitle(''); touchData(); }); }}><label>Tên nhiệm vụ con<input value={childTitle} onChange={e => setChildTitle(e.target.value)} maxLength={200} required disabled={pending} /></label><button className="btn-secondary" disabled={pending || !childTitle.trim()}>Thêm nhiệm vụ con</button></form>}</section>}
    {task?.parentTaskId && <p className="field-hint">Nhiệm vụ con một cấp. <button type="button" className="btn-text" onClick={() => openChild(task.parentTaskId!)}>Mở nhiệm vụ cha</button></p>}
    {task && <TaskDiscussion key={task.id} url={url} canEdit={canEdit} />}
    {confirming && task && <ConfirmDialog title="Xóa nhiệm vụ?" body={`${task.humanReadableKey}: ${task.title} và các nhiệm vụ con sẽ được xóa khỏi dự án.`} label="Xóa nhiệm vụ" run={() => void remove()} onClose={() => setConfirming(false)} />}
  </Modal>;
}
