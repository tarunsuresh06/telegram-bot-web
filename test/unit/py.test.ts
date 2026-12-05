import { describe, expect, it } from "vitest";

import { cpLen, cpSlice, parsePyIso, pyIso, pyStrip } from "@/lib/py";

describe("pyIso", () => {
  it("matches datetime.isoformat() with and without a fraction", () => {
    expect(pyIso(new Date(Date.UTC(2026, 11, 5, 9, 30, 15, 123)))).toBe("2026-12-05T09:30:15.123000+00:00");
    expect(pyIso(new Date(Date.UTC(2026, 11, 5, 9, 30, 15, 0)))).toBe("2026-12-05T09:30:15+00:00");
  });

  it("parses what Python writes, including microseconds and other offsets", () => {
    expect(parsePyIso("2026-12-05T09:30:15.123456+00:00")?.toISOString()).toBe("2026-12-05T09:30:15.123Z");
    expect(parsePyIso("2026-12-05T15:00:15+05:30")?.toISOString()).toBe("2026-12-05T09:30:15.000Z");
    expect(parsePyIso("2026-12-05 09:30:15")?.toISOString()).toBe("2026-12-05T09:30:15.000Z");
    expect(parsePyIso("not a date")).toBeNull();
  });
});

describe("Python string rules", () => {
  it("counts and slices code points like len() and [:n]", () => {
    expect(cpLen("ab😀")).toBe(3);
    expect(cpSlice("😀😀😀", 2)).toBe("😀😀");
  });

  it("strips what str.strip() strips, and keeps the BOM", () => {
    expect(pyStrip(" \x1c\x1d\x85 x﻿ ")).toBe("x﻿");
    expect(pyStrip("\t hi \n")).toBe("hi");
  });
});
