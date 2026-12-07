"use client";

import { useActionState } from "react";
import { useState } from "react";
import { Button } from "../../atoms/Button";
import {
  loginAction,
  registerAction,
} from "../../../lib/actions";
import type { FormActionState } from "../../../types/auth";
import { getLocalizedMessage } from "../../../i18n/getMessage";
import { useT } from "../../../i18n/LocaleProvider";
import { validateDisplayName } from "../../../lib/display-name";
import styles from "./AuthForm.module.scss";

const initialState: FormActionState = { message: "" };

export const AuthForm = () => {
  const t = useT();
  const [nameValidity, setNameValidity] = useState<"empty" | "valid" | "invalid">(
    "empty",
  );
  const [loginState, submitLogin, loginPending] = useActionState(
    loginAction,
    initialState,
  );
  const [registrationState, submitRegistration, registrationPending] =
    useActionState(registerAction, initialState);
  const loginMessage = getLocalizedMessage(loginState.message, t);
  const registrationMessage = getLocalizedMessage(registrationState.message, t);

  return (
    <section className={styles.auth} aria-labelledby="auth-heading">
      <header className={styles.header}>
        <p className={styles.eyebrow}>{t("auth.eyebrow")}</p>
        <h1 id="auth-heading">{t("app.title")}</h1>
        <p>{t("auth.intro")}</p>
      </header>

      <div className={styles.forms}>
        <form className={styles.form} action={submitLogin}>
          <h2>{t("auth.signInTitle")}</h2>
          <label htmlFor="login-email">{t("auth.email")}</label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            maxLength={320}
            required
          />
          <label htmlFor="login-password">{t("auth.password")}</label>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            maxLength={128}
            required
          />
          <Button type="submit" disabled={loginPending}>
            {loginPending ? t("auth.signingIn") : t("auth.signInTitle")}
          </Button>
          <p
            className={styles.feedback}
            role={loginMessage.severity === "error" ? "alert" : "status"}
            aria-live={loginMessage.severity === "error" ? "assertive" : "polite"}
          >
            {loginMessage.text}
          </p>
        </form>

        <form className={styles.form} action={submitRegistration}>
          <h2>{t("auth.registerTitle")}</h2>
          <p>{t("auth.registrationHint")}</p>
          <label htmlFor="register-name">{t("auth.name")}</label>
          <input
            id="register-name"
            name="displayName"
            type="text"
            autoComplete="name"
            maxLength={60}
            aria-describedby="register-name-hint register-name-error"
            aria-invalid={nameValidity === "invalid"}
            onChange={(event) => {
              const value = event.currentTarget.value;
              setNameValidity(
                !value
                  ? "empty"
                  : validateDisplayName(value).success
                    ? "valid"
                    : "invalid",
              );
            }}
            required
          />
          <p id="register-name-hint">{t("auth.nameHint")}</p>
          <p id="register-name-error" className={styles.feedback} role="status">
            {nameValidity === "invalid" ? t("feedback.invalidName") : ""}
          </p>
          <label htmlFor="register-email">{t("auth.email")}</label>
          <input
            id="register-email"
            name="email"
            type="email"
            autoComplete="email"
            maxLength={320}
            required
          />
          <label htmlFor="register-password">{t("auth.password")}</label>
          <input
            id="register-password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            aria-describedby="register-password-hint"
            required
          />
          <p id="register-password-hint">{t("auth.passwordHint")}</p>
          <label htmlFor="register-invite">
            {t("auth.inviteCodeOptional")}
          </label>
          <input
            id="register-invite"
            name="inviteCode"
            type="text"
            autoComplete="off"
            maxLength={43}
          />
          <Button type="submit" disabled={registrationPending}>
            {registrationPending
              ? t("auth.creatingAccount")
              : t("auth.createAccount")}
          </Button>
          <p
            className={styles.feedback}
            role={
              registrationMessage.severity === "error" ? "alert" : "status"
            }
            aria-live={
              registrationMessage.severity === "error" ? "assertive" : "polite"
            }
          >
            {registrationMessage.text}
          </p>
        </form>
      </div>
    </section>
  );
};
