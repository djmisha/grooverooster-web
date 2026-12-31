type ObserverCallback = (
  entries: Array<{ isIntersecting: boolean }>,
  observer: MockIntersectionObserver
) => void;

class MockIntersectionObserver {
  static instances: MockIntersectionObserver[] = [];

  static lastOptions: IntersectionObserverInit | undefined;

  callback: ObserverCallback;

  constructor(callback: ObserverCallback, options?: IntersectionObserverInit) {
    this.callback = callback;
    MockIntersectionObserver.instances.push(this);
    MockIntersectionObserver.lastOptions = options;
  }

  observe() {}

  unobserve() {}

  disconnect() {}

  trigger(isIntersecting = true) {
    this.callback([{ isIntersecting }], this);
  }
}

const SCRIPT_SELECTOR =
  'script[src^="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]';

const setSlotEnv = (desktop?: string, mobile?: string) => {
  if (desktop === undefined) {
    delete process.env.NEXT_PUBLIC_ADSENSE_ARTIST_SLOT_DESKTOP;
  } else {
    process.env.NEXT_PUBLIC_ADSENSE_ARTIST_SLOT_DESKTOP = desktop;
  }
  if (mobile === undefined) {
    delete process.env.NEXT_PUBLIC_ADSENSE_ARTIST_SLOT_MOBILE;
  } else {
    process.env.NEXT_PUBLIC_ADSENSE_ARTIST_SLOT_MOBILE = mobile;
  }
};

const mockMatchMedia = (matches: boolean) => {
  window.matchMedia = jest.fn().mockImplementation((query: string) => ({
    matches,
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  }));
};

describe("ArtistAd", () => {
  let container: HTMLDivElement;
  let root: import("react-dom/client").Root;
  let act: (typeof import("react"))["act"];
  let createElement: (typeof import("react"))["createElement"];
  let ArtistAd: typeof import("@/components/Ads/ArtistAd").default;
  let createRoot: (typeof import("react-dom/client"))["createRoot"];
  const originalMatchMedia = window.matchMedia;
  const originalObserver = globalThis.IntersectionObserver;

  const loadArtistAd = async () => {
    jest.resetModules();
    const React = await import("react");
    ({ createRoot } = await import("react-dom/client"));
    ArtistAd = (await import("@/components/Ads/ArtistAd")).default;
    act = React.act;
    createElement = React.createElement;
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  };

  beforeEach(async () => {
    MockIntersectionObserver.instances = [];
    MockIntersectionObserver.lastOptions = undefined;
    setSlotEnv("5382506260", "6199095613");
    mockMatchMedia(true);
    (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver =
      MockIntersectionObserver;
    window.adsbygoogle = undefined;
    document.head
      .querySelectorAll(SCRIPT_SELECTOR)
      .forEach((script) => script.remove());
    await loadArtistAd();
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    document.body.innerHTML = "";
    document.head
      .querySelectorAll(SCRIPT_SELECTOR)
      .forEach((script) => script.remove());
    window.matchMedia = originalMatchMedia;
    globalThis.IntersectionObserver = originalObserver;
    window.adsbygoogle = undefined;
  });

  it("renders nothing when both slot env vars are unset", async () => {
    act(() => {
      root.unmount();
    });
    container.remove();
    setSlotEnv(undefined, undefined);
    await loadArtistAd();
    act(() => {
      root.render(createElement(ArtistAd, { artistId: 203 }));
    });
    expect(container.innerHTML).toBe("");
    expect(container.querySelector("[data-artist-ad]")).toBeNull();
  });

  it("renders nothing when only the desktop slot env var is set", async () => {
    act(() => {
      root.unmount();
    });
    container.remove();
    setSlotEnv("5382506260", undefined);
    await loadArtistAd();
    act(() => {
      root.render(createElement(ArtistAd, { artistId: 203 }));
    });
    expect(container.innerHTML).toBe("");
    expect(container.querySelector("[data-artist-ad]")).toBeNull();
  });

  it("renders nothing when only the mobile slot env var is set", async () => {
    act(() => {
      root.unmount();
    });
    container.remove();
    setSlotEnv(undefined, "6199095613");
    await loadArtistAd();
    act(() => {
      root.render(createElement(ArtistAd, { artistId: 203 }));
    });
    expect(container.innerHTML).toBe("");
    expect(container.querySelector("[data-artist-ad]")).toBeNull();
  });

  it("does not inject a script or ins before intersection", () => {
    act(() => {
      root.render(createElement(ArtistAd, { artistId: 203 }));
    });
    expect(container.querySelector("[data-artist-ad]")).not.toBeNull();
    expect(document.querySelector('script[src*="adsbygoogle"]')).toBeNull();
    expect(document.querySelector("ins")).toBeNull();
  });

  it("observes with rootMargin 300px", () => {
    act(() => {
      root.render(createElement(ArtistAd, { artistId: 203 }));
    });
    expect(MockIntersectionObserver.lastOptions).toEqual({
      rootMargin: "300px",
    });
  });

  it("injects the adsbygoogle script once and a desktop ins after intersection", () => {
    mockMatchMedia(true);
    act(() => {
      root.render(createElement(ArtistAd, { artistId: 203 }));
    });

    const observer = MockIntersectionObserver.instances[0];
    act(() => {
      observer.trigger(true);
      observer.trigger(true);
    });

    const secondContainer = document.createElement("div");
    document.body.appendChild(secondContainer);
    const secondRoot = createRoot(secondContainer);
    act(() => {
      secondRoot.render(createElement(ArtistAd, { artistId: 3646 }));
    });
    const secondObserver =
      MockIntersectionObserver.instances[
        MockIntersectionObserver.instances.length - 1
      ];
    act(() => {
      secondObserver.trigger(true);
    });

    expect(document.querySelectorAll(SCRIPT_SELECTOR)).toHaveLength(1);

    const firstIns = container.querySelector("ins.adsbygoogle");
    expect(firstIns).not.toBeNull();
    expect(firstIns?.getAttribute("data-ad-slot")).toBe("5382506260");
    expect(firstIns?.getAttribute("data-ad-client")).toBe(
      "ca-pub-6261738507723190"
    );
    expect((firstIns as HTMLElement).style.width).toBe("728px");
    expect((firstIns as HTMLElement).style.height).toBe("90px");
    expect(firstIns?.getAttribute("data-ad-format")).toBeNull();
    expect(firstIns?.getAttribute("data-full-width-responsive")).toBeNull();

    const script = document.querySelector(SCRIPT_SELECTOR) as HTMLScriptElement;
    act(() => {
      script.dispatchEvent(new Event("load"));
    });
    expect(window.adsbygoogle).toHaveLength(2);

    act(() => {
      secondRoot.unmount();
    });
    secondContainer.remove();
  });

  it("uses the mobile slot and 300px width when matchMedia does not match", () => {
    mockMatchMedia(false);
    act(() => {
      root.render(createElement(ArtistAd, { artistId: 203 }));
    });
    act(() => {
      MockIntersectionObserver.instances[0].trigger(true);
    });

    const ins = container.querySelector("ins.adsbygoogle");
    expect(ins?.getAttribute("data-ad-slot")).toBe("6199095613");
    expect((ins as HTMLElement).style.width).toBe("300px");
    expect((ins as HTMLElement).style.height).toBe("250px");
  });

  it("keeps the wrapper and does not throw when the script errors", () => {
    act(() => {
      root.render(createElement(ArtistAd, { artistId: 203 }));
    });
    act(() => {
      MockIntersectionObserver.instances[0].trigger(true);
    });

    const script = document.querySelector(SCRIPT_SELECTOR) as HTMLScriptElement;
    expect(() => {
      script.dispatchEvent(new Event("error"));
    }).not.toThrow();
    expect(container.querySelector("[data-artist-ad]")).not.toBeNull();
  });
});
