import "dotenv/config";
import { eq } from "drizzle-orm";
import { db, pool } from "../src/db/index";
import { auditLogs, organizations, permissions, rolePermissions, roles, userRoles, users } from "../src/db/schema";

const name = process.env.BOOTSTRAP_ADMIN_NAME?.trim();
const mobile = process.env.BOOTSTRAP_ADMIN_MOBILE?.trim();
if (!name || !mobile || !/^09\d{9}$/.test(mobile)) {
  throw new Error("Set BOOTSTRAP_ADMIN_NAME and BOOTSTRAP_ADMIN_MOBILE (Iranian mobile format) before running.");
}
const adminName: string = name;
const adminMobile: string = mobile;
if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
  throw new Error("Set SESSION_SECRET (at least 32 characters) before bootstrapping.");
}

const permissionCatalog = [
  ["dashboard.read", "مشاهده داشبورد"],
  ["users.read", "مشاهده کاربران"],
  ["users.manage", "مدیریت کاربران"],
  ["roles.manage", "مدیریت نقش‌ها و دسترسی‌ها"],
  ["organization.manage", "مدیریت ساختار مجموعه"],
  ["audit.read", "مشاهده سوابق ممیزی"],
  ["learners.read", "مشاهده پرونده قرآن‌آموزان"],
  ["learners.manage", "مدیریت پرونده قرآن‌آموزان"],
  ["classes.manage", "مدیریت کلاس‌های قرآنی"],
  ["attendance.manage", "مدیریت حضور و غیاب"],
  ["finance.manage", "مدیریت امور مالی"],
] as const;
const roleCatalog = [
  ["manager", "مدیر مجموعه"],
  ["teacher", "استاد قرآن"],
  ["student", "قرآن‌آموز"],
  ["parent", "ولی قرآن‌آموز"],
  ["registrar", "مسئول ثبت‌نام"],
  ["finance", "مسئول مالی"],
] as const;

try {
  await db.transaction(async (tx) => {
    const existingAdmin = await tx.select({ id: users.id }).from(users).where(eq(users.role, "manager")).limit(1);
    if (existingAdmin.length) throw new Error("A manager account already exists; bootstrap only runs once.");

    const [org] = await tx.insert(organizations)
      .values({ name: "مجموعه فرهنگی قرآنی معارج", slug: "maarej", isActive: true })
      .onConflictDoNothing({ target: organizations.slug })
      .returning({ id: organizations.id });
    let organizationId = org?.id;
    if (!organizationId) {
      const [existingOrg] = await tx.select({ id: organizations.id }).from(organizations).where(eq(organizations.slug, "maarej")).limit(1);
      organizationId = existingOrg?.id;
    }
    if (!organizationId) throw new Error("Could not create the Maarej organization.");

    await tx.insert(permissions).values(permissionCatalog.map(([key, title]) => ({ key, title }))).onConflictDoNothing();
    await tx.insert(roles).values(roleCatalog.map(([key, title]) => ({ organizationId, key, title, isSystem: true }))).onConflictDoNothing();
    const savedRoles = await tx.select({ id: roles.id, key: roles.key }).from(roles).where(eq(roles.organizationId, organizationId));
    const manager = savedRoles.find((role) => role.key === "manager");
    if (!manager) throw new Error("Manager role was not initialized.");

    const savedPermissions = await tx.select({ id: permissions.id }).from(permissions);
    await tx.insert(rolePermissions).values(savedPermissions.map(({ id }) => ({ roleId: manager.id, permissionId: id }))).onConflictDoNothing();
    const [user] = await tx.insert(users).values({
      organizationId,
      fullName: adminName,
      mobile: adminMobile,
      role: "manager",
      isActive: true,
    }).returning({ id: users.id });
    await tx.insert(userRoles).values({ userId: user.id, roleId: manager.id });
    await tx.insert(auditLogs).values({
      organizationId,
      actorUserId: user.id,
      action: "system.bootstrap",
      entityType: "user",
      entityId: String(user.id),
      changes: { provisionedRole: "manager" },
    });
  });
  console.info("MAAREJ OS manager account and organization initialized. OTP login still requires a configured SMS provider.");
} finally {
  await pool.end();
}
