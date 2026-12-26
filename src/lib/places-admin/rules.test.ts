import { describe, expect, it } from "vitest";
import { cleanText, findDuplicate } from "./rules";

const saue = {
  name: "Saue",
  text: "Saue linnas ja selle ümbruses viiakse tünn tavaliselt õue.\nSauel on suvi kiire.",
};
const duplicate = (name: string, text: string, other = saue) => findDuplicate({ name, text }, [other])?.name;

describe("cleanText", () => {
  it("trims and normalises line breaks", () => {
    expect(cleanText("  Esimene\r\n\r\nteine\rkolmas \n")).toBe("Esimene\n\nteine\nkolmas");
  });

  it("turns blank input into an empty string", () => {
    expect(cleanText(" \r\n ")).toBe("");
  });
});

describe("findDuplicate", () => {
  it("catches the same text", () => {
    expect(duplicate("Keila", saue.text)).toBe("Saue");
  });

  it("catches copy and rename, with case endings", () => {
    const text = "Keila linnas ja selle ümbruses viiakse tünn tavaliselt õue.\nKeilas on suvi kiire.";
    expect(duplicate("Keila", text)).toBe("Saue");
  });

  it("ignores case and spacing", () => {
    const text = "  KEILA linnas  ja selle ümbruses viiakse\n\ntünn tavaliselt õue. keilal on SUVI kiire.";
    expect(duplicate("Keila", text)).toBe("Saue");
  });

  it("catches a rename where the ending changes with the name", () => {
    expect(duplicate("Tallinn", "Tallinnas on suvi kiire.", { name: "Keila", text: "Keilas on suvi kiire." })).toBe(
      "Keila",
    );
  });

  it("catches a renamed county", () => {
    const harju = { name: "Harju maakond", text: "Harjumaal ehk Harju maakonnas on suvi kiire." };
    expect(duplicate("Rapla maakond", "Raplamaal ehk Rapla maakonnas on suvi kiire.", harju)).toBe("Harju maakond");
  });

  it("removes only the two places' names", () => {
    expect(duplicate("Keila", "Keilas on suvi kiire.", { name: "Saue", text: "Paides on suvi kiire." })).toBeUndefined();
  });

  it("removes a name only at the start of a word", () => {
    expect(duplicate("Keila", "Uuskeila on suur.", { name: "Saue", text: "Uus on suur." })).toBeUndefined();
  });

  it("accepts a different text", () => {
    expect(duplicate("Keila", "Keilas tasub jaanipäevaks varakult broneerida.")).toBeUndefined();
  });

  it("finds the duplicate among several", () => {
    const paide = { name: "Paide", text: "Paide on Järvamaa keskus." };
    expect(findDuplicate({ name: "Keila", text: saue.text }, [paide, saue])).toBe(saue);
  });
});
