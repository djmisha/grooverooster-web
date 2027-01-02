(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

type SignupBoxComponent =
  typeof import("@/components/SignupBox/SignupBox").default;

const SITE_KEY = "1x00000000000000000000AA";

const turnstileScripts = () =>
  Array.from(document.querySelectorAll("script")).filter((script) =>
    (script.getAttribute("src") ?? "").includes("challenges.cloudflare.com")
  );

describe("SignupBox", () => {
  let container: HTMLDivElement;
  let root:
    | { render: (node: unknown) => void; unmount: () => void }
    | undefined;
  let React: typeof import("react");
  let SignupBox: SignupBoxComponent;
  const originalFetch = global.fetch;
  const originalSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  const loadSignupBox = (siteKey?: string) => {
    jest.resetModules();
    if (siteKey) {
      process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = siteKey;
    } else {
      delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    }
    // Require React after resetModules so the component shares this renderer.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    React = require("react");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createRoot } = require("react-dom/client");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    SignupBox = require("@/components/SignupBox/SignupBox").default;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  };

  beforeEach(() => {
    window.history.replaceState(null, "", "/events/san-diego");
    delete (window as Window & { turnstile?: unknown }).turnstile;
    delete window.gtag;
  });

  afterEach(() => {
    if (root) {
      React.act(() => {
        root?.unmount();
      });
    }
    container?.remove();
    document.body.innerHTML = "";
    document.head
      .querySelectorAll("script")
      .forEach((script) => script.remove());
    global.fetch = originalFetch;
    delete (window as Window & { turnstile?: unknown }).turnstile;
    delete window.gtag;
    if (originalSiteKey === undefined) {
      delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    } else {
      process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = originalSiteKey;
    }
  });

  const renderBox = () => {
    React.act(() => {
      root?.render(
        React.createElement(SignupBox, {
          city: "San Diego",
          citySlug: "san-diego",
        })
      );
    });
  };

  const setInputValue = (input: HTMLInputElement, value: string) => {
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value"
    )?.set;
    setter?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };

  const fillValidFields = () => {
    const name = container.querySelector("#signup-name") as HTMLInputElement;
    const email = container.querySelector("#signup-email") as HTMLInputElement;
    React.act(() => {
      setInputValue(name, "Test Person");
      setInputValue(email, "gr-signup-test@example.com");
    });
  };

  const installTurnstile = () => {
    (window as Window & { turnstile?: unknown }).turnstile = {
      render: (
        _container: HTMLElement,
        options: { callback: (token: string) => void }
      ) => {
        options.callback("XXXX.DUMMY.TOKEN.XXXX");
        return "widget-1";
      },
      reset: jest.fn(),
      remove: jest.fn(),
    };
  };

  const focusForm = async () => {
    const name = container.querySelector("#signup-name") as HTMLInputElement;
    await React.act(async () => {
      name.focus();
      await Promise.resolve();
      await Promise.resolve();
    });
  };

  const submitForm = async () => {
    const form = container.querySelector("form") as HTMLFormElement;
    await React.act(async () => {
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true })
      );
      await Promise.resolve();
      await Promise.resolve();
    });
  };

  it("loads the Turnstile script only after the form is focused", () => {
    loadSignupBox(SITE_KEY);
    renderBox();

    expect(container.textContent).toContain("Get weekly San Diego event picks");
    expect(container.textContent).toContain(
      "Top upcoming shows in San Diego, sent weekly."
    );
    expect(container.textContent).not.toContain("No account needed");
    expect(turnstileScripts()).toHaveLength(0);

    const name = container.querySelector("#signup-name") as HTMLInputElement;
    React.act(() => {
      name.focus();
    });

    const scripts = turnstileScripts();
    expect(scripts).toHaveLength(1);
    expect(scripts[0].getAttribute("src")).toContain("?render=explicit");
  });

  it("posts to /api/signup, shows the success message and fires GA4", async () => {
    loadSignupBox(SITE_KEY);
    const gtag = jest.fn();
    window.gtag = gtag;
    installTurnstile();
    global.fetch = jest.fn().mockResolvedValue({
      status: 200,
    }) as unknown as typeof fetch;

    renderBox();
    fillValidFields();
    await focusForm();
    await submitForm();

    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch).toHaveBeenCalledWith(
      "/api/signup",
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
      })
    );
    expect(container.textContent).toContain("You're on the list");
    expect(gtag).toHaveBeenCalledTimes(1);
    expect(gtag).toHaveBeenCalledWith("event", "sign_up", {
      method: "signup_box",
      city: "san-diego",
    });
    expect(gtag.mock.calls[0]).toHaveLength(3);
    expect(Object.keys(gtag.mock.calls[0][2] as object)).toEqual([
      "method",
      "city",
    ]);
  });

  it.each([400, 429, 500])(
    "does not fire GA4 when /api/signup returns %s",
    async (status) => {
      loadSignupBox(SITE_KEY);
      const gtag = jest.fn();
      window.gtag = gtag;
      installTurnstile();
      global.fetch = jest.fn().mockResolvedValue({
        status,
      }) as unknown as typeof fetch;

      renderBox();
      fillValidFields();
      await focusForm();
      await submitForm();

      expect(global.fetch).toHaveBeenCalledTimes(1);
      expect(gtag).not.toHaveBeenCalled();
      expect(container.textContent).not.toContain("You're on the list");
    }
  );

  it("shows the verification message when a 400 body says verification failed", async () => {
    loadSignupBox(SITE_KEY);
    installTurnstile();
    global.fetch = jest.fn().mockResolvedValue({
      status: 400,
      json: async () => ({
        message: "Verification failed. Please try again.",
      }),
    }) as unknown as typeof fetch;

    renderBox();
    fillValidFields();
    await focusForm();
    await submitForm();

    expect(container.textContent).toContain(
      "Verification failed. Please try again."
    );
    expect(container.textContent).not.toContain(
      "Please check your details and complete the verification again."
    );
  });

  it("does not send a request when the email is invalid", async () => {
    loadSignupBox(SITE_KEY);
    global.fetch = jest.fn() as unknown as typeof fetch;
    installTurnstile();

    renderBox();
    const name = container.querySelector("#signup-name") as HTMLInputElement;
    const email = container.querySelector("#signup-email") as HTMLInputElement;
    React.act(() => {
      setInputValue(name, "Test Person");
      setInputValue(email, "not-an-email");
    });
    await focusForm();
    await submitForm();

    expect(global.fetch).not.toHaveBeenCalled();
    expect(container.textContent).toContain(
      "Please enter a valid email address."
    );
  });

  it("renders nothing when the site key is missing", () => {
    loadSignupBox();
    renderBox();
    expect(container.firstChild).toBeNull();
    expect(container.textContent).toBe("");
  });
});
