'use client';

import { FormEvent, useEffect, useState } from 'react';
import { ArrowRight, Eye, EyeOff, Orbit, CalendarDays, Columns3 } from 'lucide-react';
import { api, Identity, message } from '../lib/api';
import { Collapse } from './Motion';
import { Notice, ThemeButton } from './ui';

export function AuthScreen({ onSignedIn, initialError, dark, onTheme }: { onSignedIn: (identity: Identity) => void; initialError: string; dark: boolean; onTheme: () => void }) {
  const [register, setRegister] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(initialError);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    if (window.location.hash.startsWith('#invite=')) setNotice('Hãy đăng nhập hoặc đăng ký bằng email nhận lời mời để tham gia.');
  }, []);
  async function submit(event: FormEvent) {
    event.preventDefault(); setPending(true); setError(''); setNotice('');
    try {
      const result = await api<Identity & { requiresConfirmation?: boolean }>('/auth/' + (register ? 'register' : 'login'), 'POST', register ? { displayName: name, email, password } : { email, password });
      if (result.requiresConfirmation) { setNotice('Hãy xác nhận email rồi đăng nhập.'); setRegister(false); setPassword(''); }
      else {
        const card = document.querySelector('.auth-card');
        if (card && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          card.setAttribute('data-success','');
          await card.animate([{opacity:1},{opacity:.2,transform:'translateY(-12px) scale(.98)'}],{duration:280,easing:'ease-in-out'}).finished;
        }
        onSignedIn(result);
      }
    } catch (err) { setError(message(err)); } finally { setPending(false); }
  }
  return <div className="auth-layout" onPointerMove={e=>{
    if (e.pointerType!=='mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    e.currentTarget.style.setProperty('--px', (e.clientX/innerWidth-.5)*38+'px');
    e.currentTarget.style.setProperty('--py', (e.clientY/innerHeight-.5)*38+'px');
  }}>
    <section className="auth-intro">
      <div className="logo"><Orbit size={26} aria-hidden="true" />orbit</div>
      <div className="intro-copy">
        <h1>Một không gian.<br />Cả nhóm cùng làm.</h1>
        <p>Giao việc, trao đổi và theo dõi tiến độ dự án cùng đồng đội.</p>
        <ul className="intro-features">
          <li><Columns3 size={20} aria-hidden="true" />Sắp xếp công việc trên bảng Kanban</li>
          <li><CalendarDays size={20} aria-hidden="true" />Xem hạn hoàn thành trên lịch nhóm</li>
        </ul>
      </div>
      <div className="auth-stars" aria-hidden="true" />
      <div className="orbit-art" aria-hidden="true"><i /><i /><i /><b /></div>
    </section>
    <main id="main-content" className="auth-form-area">
      <ThemeButton dark={dark} onTheme={onTheme} className="auth-theme" />
      <div className="auth-card">
        <h2>{register ? 'Tạo tài khoản' : 'Đăng nhập'}</h2>
        <p>{register ? 'Tạo tài khoản để bắt đầu làm việc cùng nhóm.' : 'Tiếp tục với không gian làm việc của bạn.'}</p>
        <div className="auth-tabs"><button type="button" aria-pressed={!register} onClick={() => { setRegister(false); setError(''); }}>Đăng nhập</button><button type="button" aria-pressed={register} onClick={() => { setRegister(true); setError(''); }}>Đăng ký</button></div>
        <form onSubmit={submit}>
          <Collapse open={register}><label>Họ và tên<input disabled={!register} name="displayName" autoComplete="name" value={name} onChange={e => setName(e.target.value)} minLength={1} maxLength={100} required /></label></Collapse>
          <label>Email<input name="email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} maxLength={254} required /></label>
          <div className="password-field">
            <label>Mật khẩu<input name="password" type={showPassword ? 'text' : 'password'} autoComplete={register ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} minLength={10} maxLength={128} required aria-describedby={register ? 'password-hint' : undefined} /></label>
            <button type="button" className="icon-button" aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}</button>
          </div>
          <Collapse open={register}><small id="password-hint" className="field-hint">Ít nhất 10 ký tự.</small></Collapse>
          <Notice error={error} success={notice} />
          <button className="btn-primary full" disabled={pending}>{pending ? 'Đang xử lý…' : register ? 'Tạo tài khoản' : 'Đăng nhập'}<ArrowRight size={17} aria-hidden="true" /></button>
        </form>
      </div>
    </main>
  </div>;
}
