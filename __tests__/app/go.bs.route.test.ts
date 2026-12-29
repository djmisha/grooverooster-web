/**
 * @jest-environment node
 */
import { GET } from "@/app/go/bs/[festivalId]/route";
import { getBookSeatsFestival } from "@/utils/bookseatsFestivals.server";

jest.mock("@/utils/bookseatsFestivals.server", () => {
  const actual = jest.requireActual("@/utils/bookseatsFestivals.server");
  return {
    ...actual,
    getBookSeatsFestival: jest.fn(actual.getBookSeatsFestival),
  };
});

const mockGetFestival = getBookSeatsFestival as jest.MockedFunction<
  typeof getBookSeatsFestival
>;

const CRSSD_LOCATION =
  "https://bookseats.pxf.io/c/5926009/3967327/53276?u=https%3A%2F%2Fbookseats.com%2Fcrssd-festival-tickets&subId1=san-diego&subId2=bookseats&subId3=crssd-festival-spring-2027-san-diego";

const callGo = (path: string) =>
  GET(new Request(`http://localhost:3000${path}`), {
    params: Promise.resolve({
      festivalId: path.split("?")[0].replace("/go/bs/", ""),
    }),
  });

describe("GET /go/bs/[festivalId]", () => {
  beforeEach(() => {
    mockGetFestival.mockImplementation(
      jest.requireActual("@/utils/bookseatsFestivals.server")
        .getBookSeatsFestival
    );
  });

  it("302s to the BookSeats impact URL with subIds and no-store noindex headers", async () => {
    const response = await callGo(
      "/go/bs/crssd-festival-spring-2027-san-diego"
    );
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(CRSSD_LOCATION);
    expect(response.headers.get("cache-control")).toMatch(/no-store/);
    expect(response.headers.get("cdn-cache-control")).toBe("no-store");
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });

  it("returns 404 for an unknown id", async () => {
    const response = await callGo("/go/bs/does-not-exist");
    expect(response.status).toBe(404);
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });

  it("returns 400 for an open-redirect query", async () => {
    expect(
      (
        await callGo(
          "/go/bs/crssd-festival-spring-2027-san-diego?u=https://evil.example"
        )
      ).status
    ).toBe(400);
  });

  it("returns 404 when the stored url is not an https bookseats.com page", async () => {
    mockGetFestival.mockReturnValue({
      id: "bad-url-fest",
      name: "Bad Url Fest",
      citySlug: "san-diego",
      startDate: "2027-03-13",
      endDate: "2027-03-14",
      url: "https://evil.example/",
    });
    expect((await callGo("/go/bs/bad-url-fest")).status).toBe(404);

    mockGetFestival.mockReturnValue({
      id: "bad-url-fest",
      name: "Bad Url Fest",
      citySlug: "san-diego",
      startDate: "2027-03-13",
      endDate: "2027-03-14",
      url: "https://bookseats.com.evil.example/",
    });
    expect((await callGo("/go/bs/bad-url-fest")).status).toBe(404);

    mockGetFestival.mockReturnValue({
      id: "bad-url-fest",
      name: "Bad Url Fest",
      citySlug: "san-diego",
      startDate: "2027-03-13",
      endDate: "2027-03-14",
      url: "http://bookseats.com/",
    });
    expect((await callGo("/go/bs/bad-url-fest")).status).toBe(404);
  });
});
