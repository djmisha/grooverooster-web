/**
 * @jest-environment node
 */
import { GET } from "@/app/go/[eventId]/route";

const mockResolve = jest.fn();

jest.mock("@/utils/affiliateLookup.server", () => ({
  resolveAffiliateTarget: (...args: unknown[]) => mockResolve(...args),
}));

const IMPACT =
  "https://ticketmaster.evyy.net/c/5926009/264167/4272?u=https%3A%2F%2Fwww.ticketmaster.com%2Fevent%2FZ7r9jZ1A7JoOa&utm_medium=affiliate&subId1=denver&subId3=1703753343&sharedid=grooverooster";

const callGo = (path: string) =>
  GET(new Request(`http://localhost:3000${path}`), {
    params: Promise.resolve({
      eventId: path.split("?")[0].replace("/go/", ""),
    }),
  });

describe("GET /go/[eventId]", () => {
  beforeEach(() => {
    mockResolve.mockReset();
  });

  it("302s to the impact URL with subId2 and no-store noindex headers", async () => {
    mockResolve.mockResolvedValue(IMPACT);
    const response = await callGo("/go/1703753343?p=main_list&c=denver");
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(IMPACT + "&subId2=main_list");
    expect(response.headers.get("cache-control")).toMatch(/no-store/);
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(mockResolve).toHaveBeenCalledWith("1703753343", "denver");
  });

  it("302s legacy related_events placements to tickets", async () => {
    mockResolve.mockResolvedValue(IMPACT);
    const response = await callGo("/go/1703753343?p=related_events&c=denver");
    expect(response.status).toBe(302);
    expect(
      response.headers.get("location")?.endsWith("subId2=related_events")
    ).toBe(true);
  });

  it("redirects the footer variant to the site impact URL", async () => {
    mockResolve.mockResolvedValue(
      "https://ticketmaster.evyy.net/c/5926009/264167/4272?u=https%3A%2F%2Fwww.ticketmaster.com&subId1=site&subId2=footer&sharedid=grooverooster"
    );
    const response = await callGo("/go/site");
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toContain("subId1=site");
    expect(response.headers.get("location")).toContain("subId2=footer");
    expect(response.headers.get("location")).toContain(
      "sharedid=grooverooster"
    );
  });

  it("rejects unknown ids, bad placements and open-redirect params", async () => {
    expect((await callGo("/go/not-an-id")).status).toBe(404);
    expect((await callGo("/go/12ab")).status).toBe(404);
    expect((await callGo("/go/1703753343?p=steal")).status).toBe(400);
    expect((await callGo("/go/1703753343?u=https://evil.example")).status).toBe(
      400
    );
    mockResolve.mockResolvedValue(null);
    expect((await callGo("/go/1703753343?p=main_list&c=denver")).status).toBe(
      404
    );
  });
});
