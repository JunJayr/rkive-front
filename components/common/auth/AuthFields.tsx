'use client';

import { useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';
import './auth.css';

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; name: string };

export function Field({ label, name, id = name, type = 'text', ...input }: FieldProps) {
  const [visible, setVisible] = useState(false);
  const secret = type === 'password';
  const Icon = secret ? LockKeyhole : type === 'email' ? Mail : null;
  return (
    <div className="auth-field">
      <label className="auth-label" htmlFor={id}>{label}</label>
      <div className="auth-control">
        {Icon && <Icon size={18} aria-hidden />}
        <input id={id} name={name} type={secret && visible ? 'text' : type} {...input} />
        {secret && <button type="button" className="auth-reveal" aria-controls={id}
          aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
          onClick={() => setVisible(!visible)}>
          {visible ? <EyeOff size={19} aria-hidden /> : <Eye size={19} aria-hidden />}
        </button>}
      </div>
    </div>
  );
}

export function PasswordPair({ optional = false }: { optional?: boolean }) {
  return (
    <div>
      <div className="auth-pair">
        <Field label={optional ? 'New password' : 'Password'} name="password" type="password"
          autoComplete="new-password" required={!optional} minLength={8} aria-describedby="password-hint" />
        <Field label="Confirm password" name="re_password" type="password"
          autoComplete="new-password" required={!optional} minLength={8} />
      </div>
      <p className="auth-hint" id="password-hint">{optional && 'Leave both blank to keep your password. '}
        Use at least 8 characters and avoid common or all-numeric passwords.</p>
    </div>
  );
}
