"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { AppearanceSwitch } from "@/components/appearance-control";
import { loginAction, registerAction, type AuthActionState } from "@/app/auth/actions";

const initial: AuthActionState = {};

export function AuthForm({ mode, next = "/dashboard" }: { mode: "login" | "register"; next?: string }) {
  const action = mode === "login" ? loginAction : registerAction;
  const [state, formAction, pending] = useActionState(action, initial);
  const register = mode === "register";
  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-heading">
        <div className="auth-card-top"><Brand className="auth-brand" compact priority /><AppearanceSwitch /></div>
        <p className="section-kicker">PRIVATE SECURITY WORKSPACE</p>
        <h1 id="auth-heading">{register ? "Create your account" : "Welcome back"}</h1>
        <p className="auth-intro">{register ? "Create an account to save your scans and review them later." : "Sign in to review your saved security analyses."}</p>
        <form action={formAction} className="auth-form">
          {!register && <input type="hidden" name="next" value={next} />}
          {register && <label>Display name <input name="displayName" autoComplete="name" maxLength={80} /></label>}
          <label>Email address <input name="email" type="email" autoComplete="email" required maxLength={320} /></label>
          <label>Password <input name="password" type="password" autoComplete={register ? "new-password" : "current-password"} required minLength={8} maxLength={128} /></label>
          {state.error && <p className="form-message form-error" role="alert">{state.error}</p>}
          {state.message && <p className="form-message form-success" role="status">{state.message}</p>}
          <button className="button button-primary auth-submit" disabled={pending}>{pending ? "Please wait…" : register ? "Create account" : "Sign in"}</button>
        </form>
        <p className="auth-switch">{register ? "Already have an account?" : "New to PhishGuard?"} <Link href={register ? "/login" : "/register"}>{register ? "Sign in" : "Create an account"}</Link></p>
        <p className="auth-privacy">PhishGuard stores analysis findings and indicators. Raw message content is not saved.</p>
      </section>
    </main>
  );
}

