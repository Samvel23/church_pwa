"use client";

import { useEffect, useState } from "react";
import { Button } from "../atoms/Button";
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
  const [status, setStatus] = useState<ToggleStatus>("loading");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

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
          setMessage("Notification settings could not be loaded.");
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const handleToggle = async (): Promise<void> => {
    setPending(true);
    setMessage("");

    try {
      if (status === "enabled") {
        const registration = await navigator.serviceWorker.getRegistration("/");
        const subscription = await registration?.pushManager.getSubscription();
        if (subscription) {
          await saveSubscription("DELETE", { endpoint: subscription.endpoint });
          await subscription.unsubscribe();
        }
        setStatus("disabled");
        setMessage("Notifications are off for this device.");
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
        setMessage("Allow notifications in your browser to receive messages.");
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
      setMessage("Notifications are on for this device.");
    } catch {
      setMessage("Notifications could not be updated. Please try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className={styles.toggle}>
      <Button
        type="button"
        variant="secondary"
        disabled={pending || status === "loading" || status === "unsupported"}
        onClick={handleToggle}
      >
        {pending
          ? "Updating..."
          : status === "enabled"
            ? "Turn off notifications"
            : "Enable notifications"}
      </Button>
      <p className={styles.message} role="status" aria-live="polite">
        {status === "unsupported" && "Push notifications are not supported here."}
        {message}
      </p>
    </div>
  );
};
