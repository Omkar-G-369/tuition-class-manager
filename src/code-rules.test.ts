import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { expect, it } from "vitest";

const CLASS_TABLES = new Set([
  "student_groups",
  "enrollments",
  "batch_sessions",
  "attendance",
]);

function unscopedClassQueries(source: string) {
  const tree = ts.createSourceFile(
    "source.tsx",
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  let failures = 0;
  function visit(node: ts.Node) {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === "from" &&
      node.arguments[0] &&
      ts.isStringLiteral(node.arguments[0]) &&
      CLASS_TABLES.has(node.arguments[0].text)
    ) {
      let chain: ts.Node = node;
      let scoped = false;
      while (
        chain.parent &&
        ts.isPropertyAccessExpression(chain.parent) &&
        chain.parent.expression === chain &&
        chain.parent.parent &&
        ts.isCallExpression(chain.parent.parent)
      ) {
        const call = chain.parent.parent;
        if (
          chain.parent.name.text === "insert" &&
          call.arguments[0] &&
          ts.isObjectLiteralExpression(call.arguments[0])
        ) {
          scoped = call.arguments[0].properties.some(
            (p) =>
              ts.isPropertyAssignment(p) &&
              p.name.getText(tree) === "class_id" &&
              p.initializer.getText(tree) === "myClass.id",
          );
        }
        if (
          chain.parent.name.text === "eq" &&
          call.arguments[0] &&
          ts.isStringLiteral(call.arguments[0]) &&
          call.arguments[0].text === "class_id" &&
          call.arguments[1]?.getText(tree) === "myClass.id"
        )
          scoped = true;
        chain = call;
      }
      if (!scoped) failures++;
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
  return failures;
}

it("scopes group and enrollment queries to myClass.id", () => {
  expect(
    files("src").filter(
      (file) => unscopedClassQueries(readFileSync(file, "utf8")) > 0,
    ),
  ).toEqual([]);
});
it("detects a deliberately removed class filter", () => {
  const query =
    "db.from('student_groups').select('id').eq('class_id', myClass.id)";
  expect(unscopedClassQueries(query)).toBe(0);
  expect(
    unscopedClassQueries(query.replace(".eq('class_id', myClass.id)", "")),
  ).toBe(1);
});

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory()
      ? files(path)
      : /\.tsx?$/.test(path) && !/\.test\.ts$/.test(path)
        ? [path]
        : [];
  });
}

function unfilteredProfiles(source: string) {
  const tree = ts.createSourceFile(
    "source.tsx",
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  let failures = 0;
  function visit(node: ts.Node) {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === "from" &&
      node.arguments.length === 1 &&
      ts.isStringLiteral(node.arguments[0]) &&
      node.arguments[0].text === "profiles"
    ) {
      let chain: ts.Node = node;
      let filtered = false;
      while (
        chain.parent &&
        ts.isPropertyAccessExpression(chain.parent) &&
        chain.parent.expression === chain &&
        chain.parent.parent &&
        ts.isCallExpression(chain.parent.parent)
      ) {
        const call = chain.parent.parent;
        if (
          ["eq", "in"].includes(chain.parent.name.text) &&
          call.arguments[0] &&
          ts.isStringLiteral(call.arguments[0]) &&
          call.arguments[0].text === "user_id"
        )
          filtered = true;
        chain = call;
      }
      if (!filtered) failures++;
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
  return failures;
}

it("filters every profiles query by user_id", () => {
  const violations = files("src").filter(
    (file) => unfilteredProfiles(readFileSync(file, "utf8")) > 0,
  );
  expect(violations).toEqual([]);
});

it("detects a deliberately removed profile filter", () => {
  const query = "db.from('profiles').select('display_name').eq('user_id', id)";
  expect(unfilteredProfiles(query)).toBe(0);
  expect(unfilteredProfiles(query.replace(".eq('user_id', id)", ""))).toBe(1);
});
