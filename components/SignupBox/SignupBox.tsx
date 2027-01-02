"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import {
  SIGNUP_EMAIL_MAX,
  SIGNUP_GENRES,
  SIGNUP_NAME_MAX,
  validateSignup,
} from "@/lib/signup";
import { sendGaEvent } from "@/utils/affiliateTracking";

interface SignupBoxProps {
  city: string;
  citySlug: string;
}

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      callback: (token: string) => void;
      "expired-callback": () => void;
      "error-callback": () => void;
    }
  ) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
}

type TurnstileWindow = Window & { turnstile?: TurnstileApi };

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

let turnstilePromise: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  const existing = (window as TurnstileWindow).turnstile;
  if (existing) return Promise.resolve(existing);
  if (turnstilePromise) return turnstilePromise;

  turnstilePromise = new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    const fail = () => {
      script.remove();
      turnstilePromise = null;
      reject(new Error("Turnstile failed to load"));
    };
    script.onload = () => {
      const api = (window as TurnstileWindow).turnstile;
      if (api) resolve(api);
      else fail();
    };
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return turnstilePromise;
}

const inputClasses =
  "w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-base text-gray-900 focus:border-blue focus:outline-none focus:ring-2 focus:ring-blue/30 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 md:text-sm";

export default function SignupBox({ city, citySlug }: SignupBoxProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [genres, setGenres] = useState<string[]>([]);
  const [honeypot, setHoneypot] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [token, setToken] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetRef = useRef<string | null>(null);
  const startedRef = useRef(false);
  const activeRef = useRef(true);
  const sendingRef = useRef(false);

  useEffect(() => {
    activeRef.current = true;
    return () => {
      activeRef.current = false;
      const api = (window as TurnstileWindow).turnstile;
      if (api && widgetRef.current !== null) api.remove(widgetRef.current);
      widgetRef.current = null;
      startedRef.current = false;
    };
  }, []);

  // Called only by the form's first focus event.
  const startTurnstile = () => {
    if (!SITE_KEY || startedRef.current) return;
    startedRef.current = true;
    loadTurnstile()
      .then((api) => {
        if (!activeRef.current || !containerRef.current) return;
        widgetRef.current = api.render(containerRef.current, {
          sitekey: SITE_KEY,
          action: "signup",
          callback: (value) => setToken(value),
          "expired-callback": () => setToken(""),
          "error-callback": () => setToken(""),
        });
      })
      .catch(() => {
        startedRef.current = false;
        if (activeRef.current) {
          setErrorMessage(
            "Verification could not load. Click in the form and try again."
          );
        }
      });
  };

  const resetTurnstile = () => {
    setToken("");
    const api = (window as TurnstileWindow).turnstile;
    if (api && widgetRef.current !== null) api.reset(widgetRef.current);
  };

  const toggleGenre = (genre: string) => {
    setGenres((current) => {
      if (current.includes(genre)) {
        return current.filter((item) => item !== genre);
      }
      return current.length >= 10 ? current : [...current, genre];
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!SITE_KEY || sendingRef.current) return;
    setErrorMessage("");

    const validationError = validateSignup(name, email);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }
    if (!token && !honeypot) {
      startTurnstile();
      setErrorMessage("Please complete the verification and try again.");
      return;
    }

    sendingRef.current = true;
    setStatus("sending");
    try {
      const response = await fetch("/api/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          name: name.trim(),
          genres,
          city_slug: citySlug,
          source_page: window.location.pathname,
          website: honeypot,
          turnstileToken: token,
        }),
      });
      if (response.status === 200) {
        setStatus("done");
        if (!honeypot) {
          sendGaEvent("sign_up", { method: "signup_box", city: citySlug });
        }
        return;
      }
      setStatus("idle");
      resetTurnstile();
      if (response.status === 400) {
        let message =
          "Please check your details and complete the verification again.";
        try {
          const body: unknown = await response.json();
          if (
            typeof body === "object" &&
            body !== null &&
            "message" in body &&
            body.message === "Verification failed. Please try again."
          ) {
            message = "Verification failed. Please try again.";
          }
        } catch {
          message =
            "Please check your details and complete the verification again.";
        }
        setErrorMessage(message);
      } else {
        setErrorMessage("Something went wrong. Please try again.");
      }
    } catch {
      setStatus("idle");
      resetTurnstile();
      setErrorMessage("Something went wrong. Please try again.");
    } finally {
      sendingRef.current = false;
    }
  };

  // Fail closed when the site key was not available at build time.
  if (!SITE_KEY) return null;

  if (status === "done") {
    return (
      <section aria-label={"Event updates for " + city} className="px-3 pb-4">
        <p
          role="status"
          className="rounded-lg border border-border-grey bg-light-grey px-4 py-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
        >
          You&apos;re on the list
        </p>
      </section>
    );
  }

  return (
    <section aria-label={"Event updates for " + city} className="px-3 pb-4">
      <div className="rounded-lg border border-border-grey bg-light-grey p-4 dark:border-gray-700 dark:bg-gray-800">
        <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100">
          Get weekly {city} event picks
        </h2>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
          Top upcoming shows in {city}, sent weekly.
        </p>
        <form
          onSubmit={handleSubmit}
          onFocus={startTurnstile}
          noValidate
          className="mt-3 space-y-3"
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label
                htmlFor="signup-name"
                className="mb-1 block text-sm text-gray-700 dark:text-gray-200"
              >
                Name
              </label>
              <input
                id="signup-name"
                name="name"
                type="text"
                autoComplete="name"
                maxLength={SIGNUP_NAME_MAX}
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={inputClasses}
              />
            </div>
            <div>
              <label
                htmlFor="signup-email"
                className="mb-1 block text-sm text-gray-700 dark:text-gray-200"
              >
                Email
              </label>
              <input
                id="signup-email"
                name="email"
                type="email"
                autoComplete="email"
                maxLength={SIGNUP_EMAIL_MAX}
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className={inputClasses}
              />
            </div>
          </div>

          {/* Honeypot: hidden from people, filled by simple bots. */}
          <div
            aria-hidden="true"
            className="absolute left-[-10000px] h-px w-px overflow-hidden"
          >
            <label htmlFor="signup-website">Website</label>
            <input
              id="signup-website"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(event) => setHoneypot(event.target.value)}
            />
          </div>

          <fieldset>
            <legend className="mb-1 text-sm text-gray-700 dark:text-gray-200">
              Genres you like (optional)
            </legend>
            <div className="flex flex-wrap gap-2">
              {SIGNUP_GENRES.map((genre) => {
                const selected = genres.includes(genre);
                return (
                  <button
                    key={genre}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleGenre(genre)}
                    className={
                      "rounded-md border px-3 py-1.5 text-sm " +
                      (selected
                        ? "border-pink bg-pink text-white"
                        : "border-gray-200 bg-white hover:underline dark:border-gray-700 dark:bg-gray-800")
                    }
                  >
                    {genre}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div ref={containerRef} />

          {errorMessage && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {errorMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={status === "sending"}
            className="rounded-lg bg-pink px-4 py-2 text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-pink focus:ring-offset-2 disabled:opacity-60"
          >
            {status === "sending" ? "Sending..." : "Sign up"}
          </button>
        </form>
      </div>
    </section>
  );
}
