import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { __resetForTests, quiet, setTillBusy, takeReloadTry, typing } from "./staleBuildReload";

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  document.body.innerHTML = "";
  window.history.replaceState({}, "", "/dashboard");
  __resetForTests();
});
afterEach(() => { document.body.innerHTML = ""; });

describe("quiet", () => {
  it("is quiet on an ordinary page and on an empty till", () => {
    expect(quiet()).toBe(true);
    window.history.replaceState({}, "", "/pos");
    expect(quiet()).toBe(true);
  });

  it("waits while a sale is in progress", () => {
    setTillBusy(true);
    expect(quiet()).toBe(false);
    setTillBusy(false);
    expect(quiet()).toBe(true);
  });

  it("waits while a pop-up is open", () => {
    document.body.innerHTML = '<div role="dialog">Edit</div>';
    expect(quiet()).toBe(false);
  });

  it("waits while a half-typed field has focus, not an empty one or a checkbox", () => {
    document.body.innerHTML = '<input id="a" type="text"><input id="b" type="checkbox" checked>';
    const a = document.getElementById("a") as HTMLInputElement;
    a.focus();
    expect(typing()).toBe(false);
    a.value = "KCA 1";
    expect(typing()).toBe(true);
    expect(quiet()).toBe(false);
    (document.getElementById("b") as HTMLInputElement).focus();
    expect(typing()).toBe(false);
  });
});

describe("takeReloadTry", () => {
  it("reloads once per release on this device, so it can never loop", () => {
    expect(takeReloadTry("r1")).toBe(true);
    expect(takeReloadTry("r1")).toBe(false);
    expect(takeReloadTry("r2")).toBe(true);
    expect(takeReloadTry("r2")).toBe(false);
  });
});
