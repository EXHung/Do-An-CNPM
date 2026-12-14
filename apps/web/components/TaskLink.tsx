'use client';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { Task, api } from '../lib/api';
import { sparkle } from './effects';
import { useWorkspace } from './context';

export function TaskLink({task, children, editable, statuses, change}: {
  task:Task; children:ReactNode; editable:boolean; statuses:Task['status'][];
  change:(status:string)=>void;
}) {
  const {openTask, workspace, touchData, fail, report} = useWorkspace();
  const [editing,setEditing] = useState(false);
  const [menu,setMenu] = useState(false);
  const [busy,setBusy] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const box = useRef<HTMLDivElement>(null);
  const done = task.status.type==='DONE';
  const target = statuses.find(s=>s.type===(done?'TODO':'DONE'));
  useEffect(()=>()=>clearTimeout(timer.current),[]);
  useEffect(()=>{
    if (!menu) return;
    const outside = (e:PointerEvent)=>{ if (!box.current?.contains(e.target as Node)) setMenu(false); };
    const escape = (e:KeyboardEvent)=>{ if (e.key==='Escape') setMenu(false); };
    window.addEventListener('pointerdown',outside);
    window.addEventListener('keydown',escape);
    return ()=>{window.removeEventListener('pointerdown',outside); window.removeEventListener('keydown',escape);};
  },[menu]);
  async function rename(title:string) {
    if (busy || !title) return;
    if (title===task.title) { setEditing(false); return; }
    setBusy(true);
    try {
      await api('/workspaces/'+workspace.id+'/tasks/'+task.id,'PATCH',{version:task.version,title});
      report({notice:'Đã đổi tên nhiệm vụ.'}); setEditing(false);
    } catch (err) {fail(err);}
    finally { setBusy(false); touchData(); }
  }
  if (editing) return <form className="task-link" onSubmit={e=>{e.preventDefault(); void rename(String(new FormData(e.currentTarget).get('title')).trim());}}>
    <input autoFocus aria-label="Đổi tên nhiệm vụ" defaultValue={task.title} name="title" required maxLength={200} onKeyDown={e=>{if(e.key==='Escape')setEditing(false);}}/>
    <button disabled={busy} className="icon-button" aria-label="Lưu tên"><Check size={16}/></button>
    <button type="button" className="btn-text" onClick={()=>setEditing(false)}>Hủy</button>
  </form>;
  const toggle = ()=>{ if(target) change(target.id); setMenu(false); };
  const action = done?'Mở lại':'Hoàn tất';
  return <div className="task-link" ref={box} data-done={done} onContextMenu={e=>{
    if (editable) {e.preventDefault(); clearTimeout(timer.current); setMenu(true);}
  }}>
    {editable && target && <button className="quick-check" aria-label={action+' '+task.humanReadableKey} title={action} onClick={e=>{ if (!done) sparkle(e.currentTarget); toggle(); }}>{done && <Check size={14}/>}</button>}
    <button type="button" className="row-main" title={[task.description, task.assignee?.displayName,task.status.name].filter(Boolean).join(' · ')}
      onClick={e=>{
        clearTimeout(timer.current);
        if(!editable || !e.detail || matchMedia('(pointer: coarse)').matches) openTask(task.id);
        else if(e.detail===1) timer.current=window.setTimeout(()=>openTask(task.id),235);
        else setEditing(true);
      }} onDoubleClick={()=>{if(editable){clearTimeout(timer.current);setEditing(true);}}}>{children}</button>
    {menu && <div className="task-pop">
      <button onClick={()=>{setMenu(false);openTask(task.id);}}>Mở chi tiết</button>
      <button onClick={()=>{setMenu(false);setEditing(true);}}>Đổi tên</button>
      {target && <button onClick={toggle}>{action}</button>}
    </div>}
  </div>;
}
