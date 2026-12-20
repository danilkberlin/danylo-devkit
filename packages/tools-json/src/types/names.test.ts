import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { convertCase, propertyNames, singular, uniqueNames } from "./names";

describe("convertCase", () => {
  it.each([
    ["first_name", "FirstName", "firstName", "first_name"],
    ["first-name", "FirstName", "firstName", "first_name"],
    ["First Name", "FirstName", "firstName", "first_name"],
    ["firstName", "FirstName", "firstName", "first_name"],
    ["HTTPServerID", "HttpServerId", "httpServerId", "http_server_id"],
    ["$ref", "Ref", "ref", "ref"],
    ["address2", "Address2", "address2", "address2"],
    ["2fa_code", "_2faCode", "_2faCode", "_2fa_code"],
    ["größe", "Größe", "größe", "größe"],
    ["имя-поля", "ИмяПоля", "имяПоля", "имя_поля"],
    ["@#!", "", "", ""],
  ])("writes %s as %s, %s and %s", (text, pascal, camel, snake) => {
    expect(convertCase(text, "pascal")).toBe(pascal);
    expect(convertCase(text, "camel")).toBe(camel);
    expect(convertCase(text, "snake")).toBe(snake);
  });

  it("leaves out letters that can't be part of a name", () => {
    expect(convertCase("ⸯ", "pascal")).toBe("");
    expect(convertCase("aⸯb", "snake")).toBe("a_b");
  });

  it("always returns a valid identifier or nothing", () => {
    fc.assert(
      fc.property(
        fc.string({ unit: "binary" }),
        fc.constantFrom("pascal" as const, "camel" as const, "snake" as const),
        (text, convention) => {
          expect(convertCase(text, convention)).toMatch(/^(?:[\p{ID_Start}_]\p{ID_Continue}*)?$/u);
        },
      ),
      { numRuns: 2000 },
    );
  });
});

describe("singular", () => {
  it.each([
    ["Items", "Item"],
    ["OrderItems", "OrderItem"],
    ["Categories", "Category"],
    ["Addresses", "Address"],
    ["Boxes", "Box"],
    ["Houses", "House"],
    ["Caches", "Cache"],
    ["Children", "Child"],
    ["UserStatuses", "UserStatus"],
  ])("turns %s into %s", (plural, expected) => {
    expect(singular(plural)).toBe(expected);
  });

  it.each(["Data", "Address", "Status", "Analysis", "Series", "S", "", "Имена"])(
    "keeps %s",
    (name) => {
      expect(singular(name)).toBe(name);
    },
  );
});

describe("uniqueNames", () => {
  it("can ignore upper and lower case", () => {
    const paths = [["Root", "AB"], ["Root", "Ab"], ["EndIf"], ["Id"]];
    const reserved = new Set(["endif"]);
    expect(uniqueNames(paths, reserved)).toEqual(["AB", "Ab", "EndIf", "Id"]);
    expect(uniqueNames(paths, reserved, true)).toEqual(["RootAB", "RootAb2", "EndIf2", "Id"]);
  });

  const names = (paths: string[], reserved: string[] = []) =>
    uniqueNames(
      paths.map((path) => path.split(".")),
      new Set(reserved),
    );

  it("uses the last part if it is enough", () => {
    expect(names(["Root.Billing", "Root.Billing.City"])).toEqual(["Billing", "City"]);
  });

  it("adds the parents to equal names only", () => {
    expect(names(["R.A.Address", "R.B.Address", "R.C"])).toEqual(["AAddress", "BAddress", "C"]);
    expect(names(["R.A.X.Address", "R.B.X.Address"])).toEqual(["AXAddress", "BXAddress"]);
  });

  it("numbers names that stay equal, without taking the name of another type", () => {
    expect(names(["Item", "Item", "Item2", "A1", "A1"])).toEqual([
      "Item",
      "Item3",
      "Item2",
      "A1",
      "A1_2",
    ]);
  });

  it("avoids reserved names", () => {
    expect(names(["Order.Date", "Map"], ["Date", "Map"])).toEqual(["OrderDate", "Map2"]);
  });
});

describe("propertyNames", () => {
  it("keeps keys that are valid already and numbers the others", () => {
    expect(propertyNames(["first-name", "first_name", "firstName"], "camel")).toEqual([
      "firstName2",
      "firstName3",
      "firstName",
    ]);
  });

  it("has a name for keys without letters", () => {
    expect(propertyNames(["", "@"], "snake")).toEqual(["field", "field2"]);
  });
});
