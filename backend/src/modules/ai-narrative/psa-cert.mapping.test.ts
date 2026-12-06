import { describe, expect, it } from "bun:test";
import { gradeFromLabel, parseCertNumber, psaCertToCard, titleCase } from "./psa-cert.mapping.js";

describe("parseCertNumber", () => {
  it("accepts a bare cert number", () => {
    expect(parseCertNumber("82047313")).toBe("82047313");
    expect(parseCertNumber("  4416012 ")).toBe("4416012");
  });

  it("pulls the number out of a PSA cert link", () => {
    expect(parseCertNumber("https://www.psacard.com/cert/82047313")).toBe("82047313");
    expect(parseCertNumber("psacard.com/cert/82047313/psa")).toBe("82047313");
  });

  it("rejects product barcodes and other text", () => {
    expect(parseCertNumber("012345678905")).toBeNull(); // 12-digit UPC
    expect(parseCertNumber("123456")).toBeNull();
    expect(parseCertNumber("https://example.com/cert/82047313")).toBeNull();
    expect(parseCertNumber("")).toBeNull();
  });
});

describe("titleCase", () => {
  it("keeps generational suffixes readable", () => {
    expect(titleCase("PATRICK MAHOMES II")).toBe("Patrick Mahomes II");
    expect(titleCase("KEN GRIFFEY JR.")).toBe("Ken Griffey Jr.");
    expect(titleCase("SHAI GILGEOUS-ALEXANDER")).toBe("Shai Gilgeous-Alexander");
  });
});

describe("gradeFromLabel", () => {
  it("reads the number off PSA grade labels", () => {
    expect(gradeFromLabel("GEM MT 10")).toBe("10");
    expect(gradeFromLabel("NM-MT 8 (OC)")).toBe("8");
    expect(gradeFromLabel("EX-MT 6.5")).toBe("6.5");
    expect(gradeFromLabel("AUTHENTIC")).toBe("Authentic");
    expect(gradeFromLabel("")).toBeNull();
  });
});

describe("psaCertToCard", () => {
  it("maps a PSA cert onto the photo-scan card shape", () => {
    const card = psaCertToCard({
      CertNumber: "82047313",
      Year: "2017",
      Brand: "PANINI PRIZM",
      Category: "FOOTBALL CARDS",
      CardNumber: "269",
      Subject: "PATRICK MAHOMES II",
      Variety: "SILVER",
      CardGrade: "GEM MT 10",
    });
    expect(card).toMatchObject({
      player_name: "Patrick Mahomes II",
      year: 2017,
      set_name: "Panini Prizm",
      variation: "Silver",
      sport: "football",
      card_number: "269",
      manufacturer: "Panini",
      search_string: "Patrick Mahomes II 2017 Panini Prizm Silver #269",
      is_autograph: false,
      grading: { company: "PSA", grade: "10", cert_number: "82047313" },
      confidence: 1,
    });
  });

  it("treats an empty variety as Base and flags autographs", () => {
    const card = psaCertToCard({
      CertNumber: "12345678",
      Year: "2018-19",
      Brand: "UPPER DECK SP AUTHENTIC",
      Category: "BASKETBALL CARDS",
      Subject: "LUKA DONCIC",
      Variety: "",
      CardGrade: "MINT 9",
      AutographGrade: "10",
    });
    expect(card.variation).toBe("Base");
    expect(card.year).toBe(2018);
    expect(card.manufacturer).toBe("Upper Deck");
    expect(card.is_autograph).toBe(true);
    expect(card.grading).toMatchObject({ grade: "9", auto_grade: "10" });
    expect(card.search_string).toBe("Luka Doncic 2018 Upper Deck Sp Authentic");
  });
});
