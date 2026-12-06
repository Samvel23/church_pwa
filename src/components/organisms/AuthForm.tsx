"use client";

import { useActionState } from "react";
import { Button } from "../atoms/Button";
import {
  loginAction,
  registerAction,
} from "../../lib/actions";
import type { FormActionState } from "../../types/auth";
import styles from "./AuthForm.module.scss";

const initialState: FormActionState = { message: "" };

export const AuthForm = () => {
  const [loginState, submitLogin, loginPending] = useActionState(
    loginAction,
    initialState,
  );
  const [registrationState, submitRegistration, registrationPending] =
    useActionState(registerAction, initialState);

  return (
    <section className={styles.auth} aria-labelledby="auth-heading">
      <header className={styles.header}>
        <p className={styles.eyebrow}>Private team workspace</p>
        <h1 id="auth-heading">Church Program Team</h1>
        <p>Sign in or request an account to join the team.</p>
      </header>

      <div className={styles.forms}>
        <form className={styles.form} action={submitLogin}>
          <h2>Sign in</h2>
          <label htmlFor="login-email">Email</label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            maxLength={320}
            required
          />
          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            maxLength={128}
            required
          />
          <Button type="submit" disabled={loginPending}>
            {loginPending ? "Signing in..." : "Sign in"}
          </Button>
          <p className={styles.feedback} role="status" aria-live="polite">
            {loginState.message}
          </p>
        </form>

        <form className={styles.form} action={submitRegistration}>
          <h2>Request an account</h2>
          <label htmlFor="register-name">Name</label>
          <input
            id="register-name"
            name="name"
            type="text"
            autoComplete="name"
            maxLength={120}
            required
          />
          <label htmlFor="register-email">Email</label>
          <input
            id="register-email"
            name="email"
            type="email"
            autoComplete="email"
            maxLength={320}
            required
          />
          <label htmlFor="register-password">Password</label>
          <input
            id="register-password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            required
          />
          <label htmlFor="register-invite">Invite code (optional)</label>
          <input
            id="register-invite"
            name="inviteCode"
            type="text"
            autoComplete="off"
            maxLength={43}
          />
          <Button type="submit" disabled={registrationPending}>
            {registrationPending ? "Creating account..." : "Create account"}
          </Button>
          <p className={styles.feedback} role="status" aria-live="polite">
            {registrationState.message}
          </p>
        </form>
      </div>
    </section>
  );
};
