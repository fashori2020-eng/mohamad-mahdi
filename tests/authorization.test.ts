import assert from "node:assert/strict";
import test from "node:test";
import { canAccessOwnedRecord, canAccessRecord, type ActorContext } from "../src/lib/authorization";

const actor: ActorContext = {
  userId: 12,
  organizationId: 1,
  permissionKeys: new Set(["learners.read"]),
  departmentIds: new Set([3]),
};

test("allows an authorized user to read a record in their organization and department", () => {
  assert.equal(canAccessRecord(actor, { organizationId: 1, departmentId: 3 }, "learners.read"), true);
});

test("denies cross-organization access even when the user has the permission", () => {
  assert.equal(canAccessRecord(actor, { organizationId: 2, departmentId: 3 }, "learners.read"), false);
});

test("denies department-level access outside the user's assignment", () => {
  assert.equal(canAccessRecord(actor, { organizationId: 1, departmentId: 4 }, "learners.read"), false);
});

test("denies an otherwise in-scope record when the permission is missing", () => {
  assert.equal(canAccessRecord(actor, { organizationId: 1, departmentId: 3 }, "learners.export"), false);
});

test("system administrator override is explicit", () => {
  assert.equal(canAccessRecord({ ...actor, isSystemAdmin: true }, { organizationId: 9 }, "anything"), true);
});

test("owner scope still requires same organization and permission", () => {
  assert.equal(canAccessOwnedRecord(actor, { organizationId: 1, ownerUserId: 12 }, "learners.read"), true);
  assert.equal(canAccessOwnedRecord(actor, { organizationId: 2, ownerUserId: 12 }, "learners.read"), false);
  assert.equal(canAccessOwnedRecord(actor, { organizationId: 1, ownerUserId: 12 }, "learners.update"), false);
});
