import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { expect, it } from "vitest";

const CLASS_TABLES = new Set([
  "student_groups",
  "enrollments",
  "batch_sessions",
  "attendance",
  "subjects",
  "timetable_slots",
]);

function unscopedClassQueries(source: string) {
  const tree = ts.createSourceFile(
    "source.tsx",
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const initializers = new Map<string, ts.Expression>();
  function collectInitializers(node: ts.Node) {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer
    ) {
      initializers.set(node.name.text, node.initializer);
    }
    ts.forEachChild(node, collectInitializers);
  }
  collectInitializers(tree);

  function isClassId(expression: ts.Expression, seen = new Set<string>()): boolean {
    if (ts.isIdentifier(expression)) {
      if (seen.has(expression.text)) return false;
      const initializer = initializers.get(expression.text);
      if (!initializer) return false;
      seen.add(expression.text);
      return isClassId(initializer, seen);
    }

    if (!ts.isPropertyAccessExpression(expression) || expression.name.text !== "id")
      return false;
    if (ts.isIdentifier(expression.expression)) {
      if (expression.expression.text === "myClass") return true;
      const initializer = initializers.get(expression.expression.text);
      if (!initializer) return false;
      const value = ts.isAwaitExpression(initializer)
        ? initializer.expression
        : initializer;
      return (
        ts.isCallExpression(value) &&
        ts.isIdentifier(value.expression) &&
        value.expression.text === "getMyClass"
      );
    }
    return false;
  }

  function hasScopedInsertPayload(node: ts.Node): boolean {
    if (
      ts.isPropertyAssignment(node) &&
      ((ts.isIdentifier(node.name) && node.name.text === "class_id") ||
        (ts.isStringLiteral(node.name) && node.name.text === "class_id")) &&
      isClassId(node.initializer)
    ) {
      return true;
    }
    return node.getChildren(tree).some(hasScopedInsertPayload);
  }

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
          call.arguments[0]
        ) {
          scoped = hasScopedInsertPayload(call.arguments[0]);
        }
        if (
          chain.parent.name.text === "eq" &&
          call.arguments[0] &&
          ts.isStringLiteral(call.arguments[0]) &&
          call.arguments[0].text === "class_id" &&
          call.arguments[1] &&
          isClassId(call.arguments[1])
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
it("recognizes class id aliases and mapped insert payloads", () => {
  expect(
    unscopedClassQueries(`
      const classId = myClass.id;
      const cls = await getMyClass();
      db.from('attendance').select('id').eq('class_id', classId);
      db.from('subjects').select('id').eq('class_id', cls.id);
      db.from('timetable_slots').insert(
        weekdays.map((weekday) => ({ class_id: myClass.id, weekday })),
      );
    `),
  ).toBe(0);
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
