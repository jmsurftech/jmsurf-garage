import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * The platform owner is never locked out inside a company (device fixes 12-07, POS "aquawater" errors).
 * Here super_admin only counts on the super admin address, so inside a company the platform owner works as the
 * company's ADMIN (Open company / switch_company add them as an admin member). A company function or policy that
 * lets in only some staff roles, or only the company's own login (owner_user_id = auth.uid()), refuses them.
 * Every function and policy created from 20261207140000 on must let 'admin' in next to such checks.
 * Leaving admins out on purpose (closing the account, ...)? Add the name to ALLOWED with the reason.
 */
const SINCE = "20261207140000";
const ALLOWED: Record<string, string> = {
  close_my_shop: "only the company's own login may close the account",
};

const dir = join(process.cwd(), "supabase", "migrations");
const STAFF_ROLE = /has_role\((?:[^()]|\([^()]*\))*'(manager|cashier|stock_manager|sales_person|finance|customer_service|rider|packaging)'/;
const OWNER_ONLY = /owner_user_id\s*=\s*auth\.uid\(\)/;

function functionsIn(sql: string): { name: string; body: string }[] {
  const out: { name: string; body: string }[] = [];
  const re = /CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+(?:public\.)?([a-z0-9_]+)\s*\(([\s\S]*?)(\$\$|\$function\$)([\s\S]*?)\3/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(sql))) out.push({ name: m[1], body: m[4] });
  return out;
}

function policiesIn(sql: string): { name: string; body: string }[] {
  const out: { name: string; body: string }[] = [];
  const re = /CREATE\s+POLICY\s+("?[^"\s]+"?|"[^"]+")\s+ON\s+([\s\S]*?);/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(sql))) out.push({ name: m[1].replace(/"/g, ""), body: m[2] });
  return out;
}

const locksOutAdmin = (body: string) => (STAFF_ROLE.test(body) || OWNER_ONLY.test(body)) && !/'admin'/.test(body);

describe("company functions and policies let a company admin (and so the platform owner) in", () => {
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql") && f.slice(0, 14) >= SINCE);

  it("finds the new migrations", () => {
    expect(files.length).toBeGreaterThan(0);
  });

  for (const f of files) {
    it(f, () => {
      const sql = readFileSync(join(dir, f), "utf8");
      const bad = [...functionsIn(sql), ...policiesIn(sql)]
        .filter((x) => !ALLOWED[x.name])
        .filter((x) => locksOutAdmin(x.body))
        .map((x) => x.name);
      expect(bad, `let 'admin' in next to the role/owner check in: ${bad.join(", ")}`).toEqual([]);
    });
  }

  it("spots a function that lets only staff roles in", () => {
    expect(locksOutAdmin("if not has_role(auth.uid(), 'manager') then raise exception 'no'; end if;")).toBe(true);
    expect(locksOutAdmin("if not (has_role(auth.uid(), 'admin') or has_role(auth.uid(), 'manager')) then")).toBe(false);
    expect(locksOutAdmin("using (owner_user_id = auth.uid())")).toBe(true);
  });
});
