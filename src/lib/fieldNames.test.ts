import { describe, expect, it } from "vitest";
import { fieldName } from "./fieldNames";

const field = (html: string) => { document.body.innerHTML = html; return fieldName(document.querySelector("select, input")!); };

describe("fieldName", () => {
  it("reads the label beside the field", () => {
    expect(field("<div><span>Payment terms *</span><div><select><option>Net 30</option></select></div></div>")).toBe("Payment terms");
  });
  it("reads the table column", () => {
    expect(field("<table><thead><tr><th>Item</th><th>Rate</th></tr></thead><tbody><tr><td>Oil</td><td><input></td></tr></tbody></table>")).toBe("Rate");
  });
  it("uses a filter's first choice when nothing is beside it", () => {
    expect(field("<select><option>All departments</option></select>")).toBe("All departments");
  });
  it("does not borrow the name of the field before it", () => {
    expect(field("<form><input type='date'></form>")).toBe("Date");
  });
});
