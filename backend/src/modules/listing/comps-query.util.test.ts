import { describe, expect, test } from "bun:test";
import { buildCompsSearchQuery, soldSearchBaseQuery } from "./comps-query.util.js";

describe("soldSearchBaseQuery", () => {
  const card = { player_name: "Shohei Ohtani", year: 2018, set_name: "Topps Update", card_number: "US189" };
  const base = "Shohei Ohtani 2018 Topps Update #US189";

  test("every grade's search for a card reduces to the same base search", () => {
    for (const grade_key of ["RAW", "10", "9.5", "9", "8", "7", "6", "5"]) {
      expect(soldSearchBaseQuery(buildCompsSearchQuery({ ...card, grade_key }))).toBe(base);
    }
    expect(soldSearchBaseQuery(buildCompsSearchQuery({ ...card, grade_key: "BGS_9.5" }))).toBe(base);
    expect(soldSearchBaseQuery(buildCompsSearchQuery({ ...card, grade_key: "SGC 10" }))).toBe(base);
  });

  test("keeps grade-like words that are part of the card", () => {
    expect(soldSearchBaseQuery("2023 Bowman Chrome Sapphire Refractor /10 PSA 9")).toBe(
      "2023 Bowman Chrome Sapphire Refractor /10",
    );
    expect(soldSearchBaseQuery("Mike Trout 2011 Topps Update #US175")).toBe("Mike Trout 2011 Topps Update #US175");
    expect(soldSearchBaseQuery("Ohtani PSA Card 2018")).toBe("Ohtani PSA Card 2018");
  });

  test("strips grading companies beyond PSA, as the app sends them", () => {
    // Searches from a real scan (Dec 8): each grade must reduce to the raw search for the card.
    const zion = "Zion Williamson 2019 National Treasures Collegiate Notable Nicknames";
    for (const g of ["5", "6", "7", "8", "9.5"]) {
      expect(soldSearchBaseQuery(`${zion} Arena Club ${g}`, g)).toBe(zion);
    }
    const mahomes = "Patrick Mahomes II 2024 Panini Prizm Lazer Prizm #138";
    for (const g of ["5", "6", "7", "8", "9.5", "10"]) {
      expect(soldSearchBaseQuery(`${mahomes} HGC ${g}`, g)).toBe(mahomes);
    }
  });

  test("an unlisted all-caps company is stripped only before the requested grade", () => {
    expect(soldSearchBaseQuery("LeBron James 2003 Topps Chrome #111 XYZ 9", "9")).toBe(
      "LeBron James 2003 Topps Chrome #111",
    );
    // Not the requested grade, or not an all-caps word: left alone.
    expect(soldSearchBaseQuery("LeBron James 2003 Topps Chrome #111 XYZ 9", "10")).toBe(
      "LeBron James 2003 Topps Chrome #111 XYZ 9",
    );
    expect(soldSearchBaseQuery("Ken Griffey Jr 1989 Upper Deck Star 1", "1")).toBe(
      "Ken Griffey Jr 1989 Upper Deck Star 1",
    );
  });

  test("never returns an empty search", () => {
    expect(soldSearchBaseQuery("-psa -bgs")).toBe("-psa -bgs");
  });
});
