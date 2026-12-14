import {
  boolean,
  date,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ */
/* انواع مشترک                                                        */
/* ------------------------------------------------------------------ */

export type Role = "manager" | "teacher" | "student" | "parent";
export type StudentLevel = "rokhani" | "tajvid" | "hifz" | "qeraat" | "mafhim";
export type RegistrationStatus = "pending" | "active" | "rejected";
export type ClassMode = "inperson" | "online";
export type AttendanceStatus = "present" | "absent" | "late" | "excused";
export type HifzStatus = "none" | "in_progress" | "memorized" | "stable";
export type ExamType = "new_page" | "tashbit" | "full_juz" | "oral";
export type PaymentKind = "tuition" | "donation" | "other";
export type PaymentStatus = "unpaid" | "paid" | "overdue";
export type RecordingStatus = "pending" | "reviewed";
export type EventType = "exam" | "occasion" | "trip" | "meeting";

/* ------------------------------------------------------------------ */
/* سازمان، واحدها و دسترسی‌ها (فاز ۰ و ۱)                             */
/* ------------------------------------------------------------------ */

export const organizations = pgTable("organizations", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const departments = pgTable("departments", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").notNull().references(() => organizations.id),
  parentId: integer("parent_id"),
  name: text("name").notNull(),
  code: text("code").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("departments_org_code_uq").on(table.organizationId, table.code)]);

export const roles = pgTable("roles", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").references(() => organizations.id),
  key: text("key").notNull(),
  title: text("title").notNull(),
  isSystem: boolean("is_system").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("roles_org_key_uq").on(table.organizationId, table.key)]);

export const permissions = pgTable("permissions", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
});

/* ------------------------------------------------------------------ */
/* کاربران و احراز هویت                                               */
/* ------------------------------------------------------------------ */

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").references(() => organizations.id),
  fullName: text("full_name").notNull(),
  mobile: text("mobile").notNull().unique(),
  role: text("role").$type<Role>().notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const userRoles = pgTable("user_roles", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  roleId: integer("role_id").notNull().references(() => roles.id),
  departmentId: integer("department_id").references(() => departments.id),
  grantedBy: integer("granted_by").references(() => users.id),
  grantedAt: timestamp("granted_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("user_roles_user_role_dept_uq").on(table.userId, table.roleId, table.departmentId)]);

export const rolePermissions = pgTable("role_permissions", {
  id: serial("id").primaryKey(),
  roleId: integer("role_id").notNull().references(() => roles.id),
  permissionId: integer("permission_id").notNull().references(() => permissions.id),
}, (table) => [uniqueIndex("role_permissions_role_permission_uq").on(table.roleId, table.permissionId)]);

export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").references(() => organizations.id),
  actorUserId: integer("actor_user_id").references(() => users.id),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id"),
  requestId: text("request_id"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  changes: jsonb("changes").$type<Record<string, unknown> | null>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const otpCodes = pgTable("otp_codes", {
  id: serial("id").primaryKey(),
  mobile: text("mobile").notNull(),
  code: text("code").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  attempts: integer("attempts").notNull().default(0),
  consumed: boolean("consumed").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* اساتید و قرآن‌آموزان                                                */
/* ------------------------------------------------------------------ */

export const teachers = pgTable("teachers", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  specialties: text("specialties").notNull().default(""),
  bio: text("bio").notNull().default(""),
  education: text("education").notNull().default(""),
  joinDate: date("join_date").notNull(),
  status: text("status").$type<RegistrationStatus>().notNull().default("active"),
});

export const students = pgTable("students", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  parentUserId: integer("parent_user_id").references(() => users.id),
  level: text("level").$type<StudentLevel>().notNull().default("rokhani"),
  birthDate: date("birth_date"),
  nationalCode: text("national_code").notNull().default(""),
  address: text("address").notNull().default(""),
  guardianName: text("guardian_name").notNull().default(""),
  joinDate: date("join_date").notNull(),
  history: text("history").notNull().default(""),
  status: text("status").$type<RegistrationStatus>().notNull().default("pending"),
});

/* ------------------------------------------------------------------ */
/* کلاس‌ها، ثبت‌نام، جلسات                                            */
/* ------------------------------------------------------------------ */

export const classes = pgTable("classes", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  courseType: text("course_type").$type<StudentLevel>().notNull(),
  teacherId: integer("teacher_id").references(() => teachers.id),
  days: text("days").notNull().default(""),
  startTime: text("start_time").notNull().default("16:00"),
  durationMinutes: integer("duration_minutes").notNull().default(90),
  location: text("location").notNull().default(""),
  mode: text("mode").$type<ClassMode>().notNull().default("inperson"),
  capacity: integer("capacity").notNull().default(15),
  tuition: integer("tuition").notNull().default(0),
  startDate: date("start_date").notNull(),
  endDate: date("end_date"),
  description: text("description").notNull().default(""),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const enrollments = pgTable("enrollments", {
  id: serial("id").primaryKey(),
  classId: integer("class_id").notNull().references(() => classes.id),
  studentId: integer("student_id").notNull().references(() => students.id),
  enrolledAt: date("enrolled_at").notNull(),
  status: text("status").notNull().default("active"),
}, (table) => [uniqueIndex("enrollments_class_student_uq").on(table.classId, table.studentId)]);

export const classSessions = pgTable("class_sessions", {
  id: serial("id").primaryKey(),
  classId: integer("class_id").notNull().references(() => classes.id),
  sessionDate: date("session_date").notNull(),
  startTime: text("start_time").notNull(),
  topic: text("topic").notNull().default(""),
  status: text("status").notNull().default("scheduled"),
}, (table) => [uniqueIndex("class_sessions_class_date_uq").on(table.classId, table.sessionDate)]);

export const attendance = pgTable("attendance", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id").notNull().references(() => classSessions.id),
  studentId: integer("student_id").notNull().references(() => students.id),
  status: text("status").$type<AttendanceStatus>().notNull().default("present"),
  note: text("note").notNull().default(""),
  recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("attendance_session_student_uq").on(table.sessionId, table.studentId)]);

/* ------------------------------------------------------------------ */
/* مسیر حفظ، آزمون‌ها                                                 */
/* ------------------------------------------------------------------ */

export const hifzProgress = pgTable("hifz_progress", {
  id: serial("id").primaryKey(),
  studentId: integer("student_id").notNull().references(() => students.id),
  juz: integer("juz").notNull(),
  page: integer("page").notNull(),
  status: text("status").$type<HifzStatus>().notNull().default("none"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("hifz_student_juz_page_uq").on(table.studentId, table.juz, table.page)]);

export const exams = pgTable("exams", {
  id: serial("id").primaryKey(),
  studentId: integer("student_id").notNull().references(() => students.id),
  classId: integer("class_id").references(() => classes.id),
  teacherId: integer("teacher_id"),
  examType: text("exam_type").$type<ExamType>().notNull(),
  title: text("title").notNull(),
  examDate: date("exam_date").notNull(),
  score: integer("score").notNull().default(0),
  maxScore: integer("max_score").notNull().default(20),
  feedback: text("feedback").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* امور مالی، اعلان‌ها، صوت، گواهی، تقویم                            */
/* ------------------------------------------------------------------ */

export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  studentId: integer("student_id").references(() => students.id),
  parentUserId: integer("parent_user_id").references(() => users.id),
  title: text("title").notNull(),
  amount: integer("amount").notNull(),
  kind: text("kind").$type<PaymentKind>().notNull().default("tuition"),
  dueDate: date("due_date").notNull(),
  status: text("status").$type<PaymentStatus>().notNull().default("unpaid"),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  method: text("method").notNull().default(""),
  trackingCode: text("tracking_code").notNull().default(""),
  note: text("note").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  senderId: integer("sender_id").references(() => users.id),
  title: text("title").notNull(),
  body: text("body").notNull().default(""),
  kind: text("kind").notNull().default("general"),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const recordings = pgTable("recordings", {
  id: serial("id").primaryKey(),
  studentId: integer("student_id").notNull().references(() => students.id),
  classId: integer("class_id").references(() => classes.id),
  teacherId: integer("teacher_id").references(() => teachers.id),
  title: text("title").notNull(),
  surahName: text("surah_name").notNull().default(""),
  ayahRange: text("ayah_range").notNull().default(""),
  mimeType: text("mime_type").notNull().default("audio/webm"),
  audioData: text("audio_data"),
  status: text("status").$type<RecordingStatus>().notNull().default("pending"),
  score: integer("score"),
  feedback: text("feedback").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
});

export const certificates = pgTable("certificates", {
  id: serial("id").primaryKey(),
  studentId: integer("student_id").notNull().references(() => students.id),
  classId: integer("class_id").references(() => classes.id),
  courseName: text("course_name").notNull(),
  level: text("level").notNull().default(""),
  grade: text("grade").notNull().default(""),
  teacherName: text("teacher_name").notNull().default(""),
  serial: text("serial").notNull(),
  hours: integer("hours").notNull().default(40),
  issuedAt: date("issued_at").notNull(),
});

export const calendarEvents = pgTable("calendar_events", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  eventType: text("event_type").$type<EventType>().notNull().default("occasion"),
  eventDate: date("event_date").notNull(),
  description: text("description").notNull().default(""),
  classId: integer("class_id").references(() => classes.id),
});

export type User = typeof users.$inferSelect;
export type Student = typeof students.$inferSelect;
export type Teacher = typeof teachers.$inferSelect;
export type ClassRow = typeof classes.$inferSelect;
export type ClassSession = typeof classSessions.$inferSelect;
export type AttendanceRow = typeof attendance.$inferSelect;
export type ExamRow = typeof exams.$inferSelect;
export type PaymentRow = typeof payments.$inferSelect;
export type NotificationRow = typeof notifications.$inferSelect;
export type RecordingRow = typeof recordings.$inferSelect;
export type CertificateRow = typeof certificates.$inferSelect;
export type CalendarEvent = typeof calendarEvents.$inferSelect;
export type Enrollment = typeof enrollments.$inferSelect;
export type HifzRow = typeof hifzProgress.$inferSelect;
