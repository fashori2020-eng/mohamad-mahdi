export type ActorContext = {
  userId: number;
  organizationId: number;
  permissionKeys: ReadonlySet<string>;
  departmentIds: ReadonlySet<number>;
  isSystemAdmin?: boolean;
};

export type ScopedRecord = {
  organizationId: number;
  departmentId?: number | null;
  ownerUserId?: number | null;
};

/**
 * Phase-one authorization policy: privileges are necessary but never sufficient;
 * records must also belong to the actor's organization and permitted department.
 */
export function canAccessRecord(
  actor: ActorContext,
  record: ScopedRecord,
  permissionKey: string,
): boolean {
  if (actor.isSystemAdmin) return true;
  if (!actor.permissionKeys.has(permissionKey)) return false;
  if (record.organizationId !== actor.organizationId) return false;
  if (record.departmentId != null && !actor.departmentIds.has(record.departmentId)) return false;
  return true;
}

export function canAccessOwnedRecord(
  actor: ActorContext,
  record: ScopedRecord,
  permissionKey: string,
): boolean {
  if (actor.organizationId !== record.organizationId) return false;
  if (!actor.permissionKeys.has(permissionKey)) return false;
  return actor.userId === record.ownerUserId || canAccessRecord(actor, record, permissionKey);
}
