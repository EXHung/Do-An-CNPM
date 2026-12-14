'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import { api, apiUrl, message, type Discussion } from '../lib/api';
import { formatDay } from '../lib/format';

export function TaskDiscussion({ url, canEdit }: { url: string; canEdit: boolean }) {
  const [data, setData] = useState<Discussion>();
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let current = true;
    api<Discussion>(url + '/discussion').then(value => {
      if (current) setData(value);
    }).catch(err => { if (current) setError(message(err)); });
    return () => { current = false; };
  }, [url]);

  async function submit(event: FormEvent<HTMLFormElement>, kind: 'comment' | 'file') {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      if (kind === 'comment') {
        const comment = await api<Discussion['comments'][number]>(url + '/comments', 'POST', { body });
        setData(current => current && ({ ...current, comments: [...current.comments, comment].slice(-100) }));
        setBody('');
      } else {
        const file = fileInput.current?.files?.[0];
        if (!file || file.size < 1 || file.size > 2 * 1024 * 1024) throw new Error('Chọn tệp có dung lượng từ 1 byte đến 2 MB.');
        const bytes = new Uint8Array(await file.arrayBuffer());
        let binary = '';
        for (let offset = 0; offset < bytes.length; offset += 8192) {
          binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
        }
        const attachment = await api<Discussion['attachments'][number]>(url + '/attachments', 'POST', { name: file.name, content: btoa(binary) });
        setData(current => current && ({ ...current, attachments: [...current.attachments, attachment] }));
        if (fileInput.current) fileInput.current.value = '';
      }
    } catch (err) {
      setError(message(err));
    } finally {
      setPending(false);
    }
  }

  return <section className="subtask-section task-discussion" aria-label="Trao đổi nhiệm vụ" aria-busy={pending}>
    {error && <p role="alert" className="field-error">{error}</p>}
    <h3>Bình luận</h3>
    {data?.comments.length ? <ul className="discussion-list">{data.comments.map(item =>
      <li key={item.id}><strong>{item.author.displayName}</strong> · <time dateTime={item.createdAt}>{formatDay(item.createdAt)}</time><p>{item.body}</p></li>
    )}</ul> : <p className="field-hint">{data ? 'Chưa có bình luận.' : error ? 'Không tải được bình luận.' : 'Đang tải bình luận…'}</p>}
    {data && canEdit && <form onSubmit={event => void submit(event, 'comment')}>
      <label>Nội dung bình luận<textarea value={body} maxLength={2000} onChange={event => setBody(event.target.value)} required /></label>
      <button className="btn-secondary" disabled={pending || !body.trim()}>Gửi bình luận</button>
    </form>}
    <h3>Tệp đính kèm</h3>
    {data?.attachments.length ? <ul className="discussion-list">{data.attachments.map(item =>
      <li key={item.id}><a href={apiUrl(url + '/attachments/' + item.id)} download>{item.name}</a> <small>({Math.ceil(item.size / 1024)} KB)</small></li>
    )}</ul> : data && <p className="field-hint">Chưa có tệp đính kèm.</p>}
    {data && canEdit && <form onSubmit={event => void submit(event, 'file')}>
      <label>Chọn tệp (tối đa 2 MB)<input type="file" ref={fileInput} required /></label>
      <button className="btn-secondary" disabled={pending || data.attachments.length >= 10}>Đính kèm tệp</button>
    </form>}
  </section>;
}
