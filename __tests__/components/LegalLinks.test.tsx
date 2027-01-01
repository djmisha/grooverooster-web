import React from "react";
import { renderToString } from "react-dom/server";
import LegalLinks from "@/components/LegalLinks/LegalLinks";

describe("LegalLinks", () => {
  it("renders privacy policy, terms links and copyright text", () => {
    const html = renderToString(<LegalLinks />);
    const year = new Date().getFullYear();

    expect(html).toContain('href="/privacy-policy"');
    expect(html).toContain('href="/terms-of-use"');
    expect(html).toContain("Privacy Policy");
    expect(html).toContain("Terms of Use");
    expect(html).toContain("©");
    expect(html).toContain(String(year));
    expect(html.replace(/<!-- -->/g, "")).toContain(
      "© " + year + " GrooveRooster"
    );
    expect(html).not.toContain("Asbury Media Group, LLC");
  });
});
