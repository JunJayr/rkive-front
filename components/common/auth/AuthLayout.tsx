import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowLeft, GraduationCap, Landmark, Presentation } from 'lucide-react';
import './auth.css';

export default function AuthLayout({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className="rk-auth">
      <aside className="auth-brand" aria-label="About RKIVE">
        <div className="auth-wordmark">
          <Image src="/logo.png" alt="" width={52} height={54} priority />
          RKIVE
        </div>
        <div className="auth-intro">
          <p className="auth-headline">Research made<br /> more <span>accessible.</span></p>
          <p>Explore academic research, collaborate with faculty, and manage your defense from proposal to final review.</p>
        </div>
        <div className="auth-institution">
          <Landmark aria-hidden size={28} strokeWidth={1.6} />
          <div><strong>College of Information Technology and Computing</strong>
            <span>CITC · USTP Cagayan de Oro</span>
          </div>
        </div>
      </aside>
      <div className="auth-pane">
        <main className={wide ? 'auth-main auth-wide' : 'auth-main'}>{children}</main>
        <footer>© {new Date().getFullYear()} RKIVE Research Repository</footer>
      </div>
    </div>
  );
}

export function AuthHeading({ title, children }: { title: string; children?: ReactNode }) {
  return <header className="auth-heading"><h1>{title}</h1>{children && <p>{children}</p>}</header>;
}

export function BackToLogin() {
  return <Link className="auth-back" href="/auth/login" replace><ArrowLeft size={16} aria-hidden /> Back to sign in</Link>;
}

export function AuthAlert({ message }: { message: string }) {
  return message ? <p className="auth-alert" role="alert">{message}</p> : null;
}

export function RegistrationChoices() {
  return <>
    <div className="auth-divider">New to RKIVE?</div>
    <div className="auth-choices">
      <Link className="auth-button auth-secondary" href="/auth/register/student">
        <GraduationCap size={20} aria-hidden /> Register as Student
      </Link>
      <Link className="auth-button auth-secondary" href="/auth/register/panel">
        <Presentation size={19} aria-hidden /> Register as Panel Member
      </Link>
    </div>
  </>;
}
