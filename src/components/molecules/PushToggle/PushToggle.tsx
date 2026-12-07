"use client";

import { useEffect, useState } from "react";
import { Button } from "../../atoms/Button";
import type { MessageKey } from "../../../i18n/en";
import { useT } from "../../../i18n/LocaleProvider";
import styles from "./PushToggle.module.scss";

type ToggleStatus = "loading" | "enabled" | "disabled" | "unsupported";

const decodeVapidKey = (key: string): ArrayBuffer => {
  const padding = "=".repeat((4 - (key.length % 4)) % 4);
  const encoded = (key + padding).replace(/-/g, "+").replace(/_/g, "/");
  const binary = window.atob(encoded);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return buffer;
};

const saveSubscription = async (
  method: "POST" | "DELETE",
  body: unknown,
): Promise<void> => {
  const response = await fetch("/api/push-subscription", {
    method,
    credentials: "same-origin",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (
    !response.ok ||
    !response.headers.get("content-type")?.includes("application/json")
  ) {
    throw new Error("Push subscription request failed.");
  }
};

export const PushToggle = () => {
  const t = useT();
  const [status, setStatus] = useState<ToggleStatus>("loading");
  const [pending, setPending] = useState(false);
  const [messageKey, setMessageKey] = useState<MessageKey | null>(null);

  useEffect(() => {
    let active = true;
    void Promise.resolve()
      .then(async () => {
        if (
          !("serviceWorker" in navigator) ||
          !("PushManager" in window) ||
          !("Notification" in window)
        ) {
          if (active) {
            setStatus("unsupported");
          }
          return;
        }

        const registration = await navigator.serviceWorker.getRegistration("/");
        const subscription = await registration?.pushManager.getSubscription();
        if (active) {
          setStatus(
            subscription && Notification.permission === "granted"
              ? "enabled"
              : "disabled",
          );
        }
      })
      .catch(() => {
        if (active) {
          setStatus("disabled");
          setMessageKey("push.loadError");
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const handleToggle = async (): Promise<void> => {
    setPending(true);
    setMessageKey(null);

    try {
      if (status === "enabled") {
        const registration = await navigator.serviceWorker.getRegistration("/");
        const subscription = await registration?.pushManager.getSubscription();
        if (subscription) {
          await saveSubscription("DELETE", { endpoint: subscription.endpoint });
          await subscription.unsubscribe();
        }
        setStatus("disabled");
        setMessageKey("push.off");
        return;
      }

      const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!publicKey) {
        throw new Error("Push notifications are not configured.");
      }

      const permission =
        Notification.permission === "granted"
          ? "granted"
          : await Notification.requestPermission();
      if (permission !== "granted") {
        setMessageKey("push.permission");
        return;
      }

      const registration = await navigator.serviceWorker.register("/sw.js", {
        scope: "/",
        updateViaCache: "none",
      });
      const subscription =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeVapidKey(publicKey),
        }));

      await saveSubscription("POST", subscription.toJSON());
      setStatus("enabled");
      setMessageKey("push.on");
    } catch {
      setMessageKey("push.updateError");
    } finally {
      setPending(false);
    }
  };
  const displayMessage =
    status === "unsupported"
      ? t("push.unsupported")
      : messageKey
        ? t(messageKey)
        : "";
  const isError =
    messageKey === "push.loadError" || messageKey === "push.updateError";

  return (
    <div className={styles.toggle}>
      <Button
        type="button"
        variant="secondary"
        disabled={pending || status === "loading" || status === "unsupported"}
        onClick={handleToggle}
      >
        {pending
          ? t("push.updating")
          : status === "enabled"
            ? t("push.turnOff")
            : t("push.enable")}
      </Button>
      <p
        className={styles.message}
        role={isError ? "alert" : "status"}
        aria-live={isError ? "assertive" : "polite"}
      >
        {displayMessage}
      </p>
    </div>
  );
};
