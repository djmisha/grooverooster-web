/**
 * @jest-environment node
 */
import {
  DELETE,
  GET,
  HEAD,
  OPTIONS,
  PATCH,
  POST,
  PUT,
} from "@/app/api/signup/route";

const TEST_EMAIL = "gr-signup-test@example.com";
const TEST_NAME = "Test Person";
const TEST_IP = "192.0.2.1";
const TEST_TOKEN = "XXXX.DUMMY.TOKEN.XXXX";
const TEST_SECRET = "test-turnstile-secret";

const mockFrom = jest.fn();
const mockUpsert = jest.fn();
const mockSelect = jest.fn();
const mockAbortSignal = jest.fn();

jest.mock("@/features/Supabase", () => ({
  supabaseAdmin: {
    from: (...args: unknown[]) => mockFrom(...args),
  },
}));

const validBody = {
  email: TEST_EMAIL,
  name: TEST_NAME,
  genres: ["Rock"],
  city_slug: "san-diego",
  source_page: "/events/san-diego",
  website: "",
  turnstileToken: TEST_TOKEN,
};

const originalFetch = global.fetch;
const originalSecret = process.env.TURNSTILE_SECRET_KEY;

let infoSpy: jest.SpyInstance;
let warnSpy: jest.SpyInstance;
let errorSpy: jest.SpyInstance;

const jsonHeaders = {
  "Content-Type": "application/json",
  "CF-Connecting-IP": TEST_IP,
};

const makePost = (
  body: unknown,
  headers: Record<string, string> = jsonHeaders
) =>
  new Request("http://localhost:3000/api/signup", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const assertSafe = (response: Response) => {
  expect(response.status).not.toBe(403);
  expect(response.headers.get("cache-control")).toBe("no-store");
};

const logText = () =>
  [...infoSpy.mock.calls, ...warnSpy.mock.calls, ...errorSpy.mock.calls]
    .flat()
    .map((value) => String(value))
    .join("\n");

const assertNoPersonalLogs = () => {
  const text = logText();
  expect(text).not.toContain(TEST_EMAIL);
  expect(text).not.toContain(TEST_NAME);
  expect(text.toLowerCase()).not.toContain(TEST_EMAIL.toLowerCase());
  expect(text).not.toContain(TEST_IP);
};

const mockTurnstileSuccess = () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ success: true }),
  }) as unknown as typeof fetch;
};

const mockUpsertResult = (result: {
  data: unknown;
  error: { code?: string; message?: string } | null;
}) => {
  mockAbortSignal.mockResolvedValue(result);
};

describe("POST /api/signup", () => {
  beforeEach(() => {
    process.env.TURNSTILE_SECRET_KEY = TEST_SECRET;
    mockFrom.mockReset();
    mockUpsert.mockReset();
    mockSelect.mockReset();
    mockAbortSignal.mockReset();
    mockFrom.mockReturnValue({ upsert: mockUpsert });
    mockUpsert.mockReturnValue({ select: mockSelect });
    mockSelect.mockReturnValue({ abortSignal: mockAbortSignal });
    mockUpsertResult({
      data: [{ id: "11111111-1111-1111-1111-111111111111" }],
      error: null,
    });
    mockTurnstileSuccess();
    infoSpy = jest.spyOn(console, "info").mockImplementation(() => {});
    warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
    errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    global.fetch = originalFetch;
    if (originalSecret === undefined) {
      delete process.env.TURNSTILE_SECRET_KEY;
    } else {
      process.env.TURNSTILE_SECRET_KEY = originalSecret;
    }
    infoSpy.mockRestore();
    warnSpy.mockRestore();
    errorSpy.mockRestore();
    jest.useRealTimers();
  });

  it("returns the same 200 body for a new signup and a duplicate", async () => {
    const created = await POST(makePost(validBody));
    const createdBody = await created.text();
    expect(created.status).toBe(200);
    expect(createdBody).toBe('{"message":"You\'re on the list"}');
    assertSafe(created);

    mockUpsertResult({ data: [], error: null });
    const duplicate = await POST(
      makePost({ ...validBody, email: "GR-Signup-Test@example.com" })
    );
    const duplicateBody = await duplicate.text();
    expect(duplicate.status).toBe(200);
    expect(duplicateBody).toBe(createdBody);
    expect(duplicate.headers.get("content-type")).toBe(
      created.headers.get("content-type")
    );
    assertSafe(duplicate);

    expect(mockFrom).toHaveBeenCalledTimes(2);
    expect(mockFrom).toHaveBeenCalledWith("signups");
    expect(mockUpsert).toHaveBeenCalledTimes(2);
    expect(mockUpsert).toHaveBeenNthCalledWith(
      1,
      {
        email: TEST_EMAIL,
        name: TEST_NAME,
        genres: ["Rock"],
        city_slug: "san-diego",
        source_page: "/events/san-diego",
      },
      { onConflict: "email", ignoreDuplicates: true }
    );
    expect(mockSelect).toHaveBeenCalledWith("id");
    expect(mockFrom.mock.invocationCallOrder[0]).toBeLessThan(
      mockUpsert.mock.invocationCallOrder[0]
    );
    expect(mockSelect.mock.invocationCallOrder[0]).toBeGreaterThan(
      mockUpsert.mock.invocationCallOrder[0]
    );
    assertNoPersonalLogs();
  });

  it("sends siteverify secret, response and remoteip from CF-Connecting-IP", async () => {
    const response = await POST(makePost(validBody));
    expect(response.status).toBe(200);
    assertSafe(response);

    expect(global.fetch).toHaveBeenCalledTimes(1);
    const [url, init] = (global.fetch as jest.Mock).mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(url).toBe(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify"
    );
    expect(init.method).toBe("POST");
    const params = new URLSearchParams(String(init.body));
    expect(params.get("secret")).toBe(TEST_SECRET);
    expect(params.get("response")).toBe(TEST_TOKEN);
    expect(params.get("remoteip")).toBe(TEST_IP);
    assertNoPersonalLogs();
  });

  it("rejects a declared Content-Length over 4096 bytes without writing", async () => {
    const request = makePost(validBody);
    const wrapped = {
      headers: {
        get: (name: string) => {
          if (name.toLowerCase() === "content-length") return "4097";
          return request.headers.get(name);
        },
      },
      body: request.body,
    } as unknown as Request;

    const response = await POST(wrapped);
    expect(response.status).toBe(400);
    assertSafe(response);
    expect(mockUpsert).not.toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
    assertNoPersonalLogs();
  });

  it("rejects an actual streamed body over 4096 bytes without writing", async () => {
    const oversized = JSON.stringify({ name: "x".repeat(4200) });
    expect(new TextEncoder().encode(oversized).byteLength).toBeGreaterThan(
      4096
    );

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(oversized));
        controller.close();
      },
    });
    const request = new Request("http://localhost:3000/api/signup", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "CF-Connecting-IP": TEST_IP,
      },
      body: stream,
      duplex: "half",
    } as RequestInit);

    const response = await POST(request);
    expect(response.status).toBe(400);
    assertSafe(response);
    expect(mockUpsert).not.toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
    assertNoPersonalLogs();
  });

  it("rejects a wrong content type before other checks", async () => {
    const response = await POST(
      makePost(
        { ...validBody, website: "spam" },
        {
          "Content-Type": "text/plain",
          "CF-Connecting-IP": TEST_IP,
        }
      )
    );
    expect(response.status).toBe(400);
    assertSafe(response);
    expect(mockUpsert).not.toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
    assertNoPersonalLogs();
  });

  it("returns 400 for malformed JSON without writing", async () => {
    const response = await POST(makePost("{not-json"));
    expect(response.status).toBe(400);
    assertSafe(response);
    expect(mockUpsert).not.toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
    assertNoPersonalLogs();
  });

  const remoteIpFromTurnstile = () => {
    const [, init] = (global.fetch as jest.Mock).mock.calls[0] as [
      string,
      RequestInit,
    ];
    return new URLSearchParams(String(init.body)).get("remoteip");
  };

  it("prefers a valid CF-Connecting-IP over X-Forwarded-For", async () => {
    const response = await POST(
      makePost(validBody, {
        "Content-Type": "application/json",
        "CF-Connecting-IP": TEST_IP,
        "X-Forwarded-For": "198.51.100.9, 203.0.113.10",
      })
    );
    expect(response.status).toBe(200);
    assertSafe(response);
    expect(remoteIpFromTurnstile()).toBe(TEST_IP);
    assertNoPersonalLogs();
    expect(logText()).not.toContain("198.51.100.9");
    expect(logText()).not.toContain("203.0.113.10");
  });

  it("uses the last X-Forwarded-For hop when CF-Connecting-IP is missing", async () => {
    const response = await POST(
      makePost(validBody, {
        "Content-Type": "application/json",
        "X-Forwarded-For": TEST_IP,
      })
    );
    expect(response.status).toBe(200);
    assertSafe(response);
    expect(remoteIpFromTurnstile()).toBe(TEST_IP);
    expect(mockUpsert).toHaveBeenCalledTimes(1);
    assertNoPersonalLogs();
  });

  it("ignores spoofed earlier X-Forwarded-For entries", async () => {
    const response = await POST(
      makePost(validBody, {
        "Content-Type": "application/json",
        "X-Forwarded-For": "8.8.8.8, 198.51.100.9, " + TEST_IP,
      })
    );
    expect(response.status).toBe(200);
    assertSafe(response);
    expect(remoteIpFromTurnstile()).toBe(TEST_IP);
    expect(remoteIpFromTurnstile()).not.toBe("8.8.8.8");
    assertNoPersonalLogs();
    expect(logText()).not.toContain("8.8.8.8");
    expect(logText()).not.toContain("198.51.100.9");
  });

  const expectMissingClientIp = async (headers: Record<string, string>) => {
    const response = await POST(makePost(validBody, headers));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ message: "Invalid request." });
    assertSafe(response);
    expect(mockUpsert).not.toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledWith("[signup] missing client ip count=1");
    assertNoPersonalLogs();
    expect(logText()).not.toContain("8.8.8.8");
  };

  it("returns 400 for an invalid CF-Connecting-IP", async () => {
    await expectMissingClientIp({
      "Content-Type": "application/json",
      "CF-Connecting-IP": "not-an-ip",
    });
  });

  it("returns 400 for a garbage last X-Forwarded-For hop", async () => {
    await expectMissingClientIp({
      "Content-Type": "application/json",
      "X-Forwarded-For": "8.8.8.8, not-an-ip",
    });
  });

  it("returns 400 for invalid CF-Connecting-IP and garbage X-Forwarded-For", async () => {
    await expectMissingClientIp({
      "Content-Type": "application/json",
      "CF-Connecting-IP": "999.999.999.999",
      "X-Forwarded-For": "also-bad",
    });
  });

  it("returns 400 when neither CF-Connecting-IP nor X-Forwarded-For is set", async () => {
    const response = await POST(
      makePost(validBody, {
        "Content-Type": "application/json",
      })
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ message: "Invalid request." });
    assertSafe(response);
    expect(mockUpsert).not.toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledWith("[signup] missing client ip count=1");
    assertNoPersonalLogs();
  });

  it("returns 400 for a failed captcha without writing", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: false,
        "error-codes": ["invalid-input-response", "timeout-or-duplicate"],
      }),
    }) as unknown as typeof fetch;

    const response = await POST(makePost(validBody));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      message: "Verification failed. Please try again.",
    });
    assertSafe(response);
    expect(mockUpsert).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledWith(
      "[signup] turnstile failed count=1 codes=invalid-input-response,timeout-or-duplicate"
    );
    assertNoPersonalLogs();
  });

  it("returns 400 when the Turnstile secret is missing", async () => {
    delete process.env.TURNSTILE_SECRET_KEY;
    const response = await POST(makePost(validBody));
    expect(response.status).toBe(400);
    assertSafe(response);
    expect(mockUpsert).not.toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
    assertNoPersonalLogs();
  });

  it("returns 400 for invalid fields without writing", async () => {
    const response = await POST(
      makePost({ ...validBody, email: "not-an-email" })
    );
    expect(response.status).toBe(400);
    assertSafe(response);
    expect(mockUpsert).not.toHaveBeenCalled();
    assertNoPersonalLogs();
  });

  it("returns 200 for a filled honeypot without Turnstile, IP or a write", async () => {
    const response = await POST(
      makePost(
        { ...validBody, website: "https://spam.example" },
        { "Content-Type": "application/json" }
      )
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ message: "You're on the list" });
    assertSafe(response);
    expect(mockUpsert).not.toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
    assertNoPersonalLogs();
  });

  it("returns 400 when siteverify has a network error", async () => {
    global.fetch = jest
      .fn()
      .mockRejectedValue(new Error("network down")) as unknown as typeof fetch;
    const response = await POST(makePost(validBody));
    expect(response.status).toBe(400);
    assertSafe(response);
    expect(mockUpsert).not.toHaveBeenCalled();
    assertNoPersonalLogs();
  });

  it("returns 400 when siteverify returns upstream 403", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ success: false }),
    }) as unknown as typeof fetch;
    const response = await POST(makePost(validBody));
    expect(response.status).toBe(400);
    assertSafe(response);
    expect(mockUpsert).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledWith(
      "[signup] turnstile failed count=1 status=403"
    );
    assertNoPersonalLogs();
  });

  it("returns 400 when siteverify times out after 5000 ms", async () => {
    jest.useFakeTimers();
    global.fetch = jest.fn((_url: string, init?: RequestInit) => {
      return new Promise((_resolve, reject) => {
        const signal = init?.signal;
        if (!signal) return;
        const abort = () => {
          reject(new DOMException("The operation was aborted.", "AbortError"));
        };
        if (signal.aborted) {
          abort();
          return;
        }
        signal.addEventListener("abort", abort);
      });
    }) as unknown as typeof fetch;

    const pending = POST(makePost(validBody));
    await jest.advanceTimersByTimeAsync(5000);
    const response = await pending;
    expect(response.status).toBe(400);
    assertSafe(response);
    expect(mockUpsert).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledWith(
      "[signup] turnstile failed count=1 timeout"
    );
    assertNoPersonalLogs();
  });

  it("returns 500 when the Supabase insert fails", async () => {
    mockUpsertResult({
      data: null,
      error: {
        code: "23505",
        message: `duplicate key value for ${TEST_EMAIL}`,
      },
    });
    const response = await POST(makePost(validBody));
    expect(response.status).toBe(500);
    assertSafe(response);
    expect(mockUpsert).toHaveBeenCalledTimes(1);
    assertNoPersonalLogs();
  });

  it("returns 500 when the Supabase insert times out after 5000 ms", async () => {
    jest.useFakeTimers();
    mockAbortSignal.mockImplementation((signal: AbortSignal) => {
      return new Promise((resolve) => {
        const finish = () =>
          resolve({
            data: null,
            error: {
              code: "57014",
              message: `canceling statement for ${TEST_EMAIL}`,
            },
          });
        if (signal.aborted) {
          finish();
          return;
        }
        signal.addEventListener("abort", finish);
      });
    });

    const pending = POST(makePost(validBody));
    await Promise.resolve();
    await Promise.resolve();
    await jest.advanceTimersByTimeAsync(5000);
    const response = await pending;
    expect(response.status).toBe(500);
    assertSafe(response);
    expect(mockUpsert).toHaveBeenCalledTimes(1);
    assertNoPersonalLogs();
  });

  it("returns 405 for GET, HEAD, PUT, PATCH, DELETE and OPTIONS", async () => {
    const methods = [
      ["GET", GET],
      ["HEAD", HEAD],
      ["PUT", PUT],
      ["PATCH", PATCH],
      ["DELETE", DELETE],
      ["OPTIONS", OPTIONS],
    ] as const;

    for (const [name, handler] of methods) {
      const response = await handler();
      expect(response.status).toBe(405);
      expect(response.headers.get("allow")).toBe("POST");
      assertSafe(response);
      if (name === "HEAD") {
        expect(await response.text()).toBe("");
      }
    }
    expect(mockUpsert).not.toHaveBeenCalled();
    assertNoPersonalLogs();
  });
});
