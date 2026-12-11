import { describe, expect, it } from "vitest";
import { isThemeName, revealRadius } from "./use-theme-transition";

describe("theme reveal", () => {
  it("sizes the circle to the farthest viewport corner", () => {
    expect(revealRadius({ x: 0, y: 0 }, { width: 100, height: 100 })).toBeCloseTo(141.42, 1);
    expect(revealRadius({ x: 50, y: 30 }, { width: 100, height: 60 })).toBeCloseTo(
      Math.hypot(50, 30),
    );
    expect(revealRadius({ x: 250, y: 40 }, { width: 300, height: 80 })).toBeCloseTo(
      Math.hypot(250, 40),
    );
  });

  it("only accepts the themes the app offers", () => {
    expect(["light", "dark", "system"].every(isThemeName)).toBe(true);
    expect(isThemeName("sepia")).toBe(false);
  });
});
