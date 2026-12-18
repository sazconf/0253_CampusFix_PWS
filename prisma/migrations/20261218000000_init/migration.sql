-- CampusFix Web Service v2.0 — Initial PostgreSQL Schema Migration (10 Tables)
-- Generated to match prisma/schema.prisma + native PostgreSQL CHECK constraints

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('REPORTER', 'ADMIN', 'TECHNICIAN');

-- CreateEnum
CREATE TYPE "ComplaintStatus" AS ENUM ('UNDER_REVIEW', 'ASSIGNED_IN_PROGRESS', 'COMPLETED', 'CLOSED');

-- CreateEnum
CREATE TYPE "ReviewStatus" AS ENUM ('PENDING', 'APPROVED', 'REWORK_REQUESTED');

-- CreateEnum
CREATE TYPE "ChatSender" AS ENUM ('USER', 'ASSISTANT');

-- CreateTable: users
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "email" VARCHAR(191) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" "UserRole" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable: auth_tokens
CREATE TABLE "auth_tokens" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "token_hash" VARCHAR(255) NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable: complaint_categories
CREATE TABLE "complaint_categories" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "complaint_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable: complaints (with native PostgreSQL creator XOR CHECK constraint)
CREATE TABLE "complaints" (
    "id" SERIAL NOT NULL,
    "reporter_id" INTEGER,
    "created_by_admin_id" INTEGER,
    "category_id" INTEGER NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT NOT NULL,
    "location" VARCHAR(200) NOT NULL,
    "photo_path" VARCHAR(255),
    "status" "ComplaintStatus" NOT NULL DEFAULT 'UNDER_REVIEW',
    "admin_closure_remark" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "complaints_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "chk_complaints_creator_xor" CHECK ((reporter_id IS NOT NULL) <> (created_by_admin_id IS NOT NULL))
);

-- CreateTable: assignments
CREATE TABLE "assignments" (
    "id" SERIAL NOT NULL,
    "complaint_id" INTEGER NOT NULL,
    "technician_id" INTEGER NOT NULL,
    "assigned_by_admin_id" INTEGER NOT NULL,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable: completion_reports
CREATE TABLE "completion_reports" (
    "id" SERIAL NOT NULL,
    "complaint_id" INTEGER NOT NULL,
    "technician_id" INTEGER NOT NULL,
    "photo_path" VARCHAR(255) NOT NULL,
    "remark" TEXT NOT NULL,
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "review_status" "ReviewStatus" NOT NULL DEFAULT 'PENDING',
    "review_remark" TEXT,
    "reviewed_by_admin_id" INTEGER,
    "reviewed_at" TIMESTAMP(3),

    CONSTRAINT "completion_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable: notifications
CREATE TABLE "notifications" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "complaint_id" INTEGER,
    "title" VARCHAR(150) NOT NULL,
    "message" TEXT NOT NULL,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "read_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable: complaint_status_history
CREATE TABLE "complaint_status_history" (
    "id" SERIAL NOT NULL,
    "complaint_id" INTEGER NOT NULL,
    "changed_by_user_id" INTEGER NOT NULL,
    "old_status" "ComplaintStatus",
    "new_status" "ComplaintStatus" NOT NULL,
    "remark" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "complaint_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable: chat_sessions
CREATE TABLE "chat_sessions" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chat_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable: chat_messages
CREATE TABLE "chat_messages" (
    "id" SERIAL NOT NULL,
    "session_id" INTEGER NOT NULL,
    "sender" "ChatSender" NOT NULL,
    "content" TEXT NOT NULL,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chat_messages_pkey" PRIMARY KEY ("id")
);

-- Unique Indexes
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "auth_tokens_token_hash_key" ON "auth_tokens"("token_hash");
CREATE UNIQUE INDEX "complaint_categories_name_key" ON "complaint_categories"("name");
CREATE UNIQUE INDEX "assignments_complaint_id_key" ON "assignments"("complaint_id");

-- Regular Indexes
CREATE INDEX "idx_users_role" ON "users"("role");
CREATE INDEX "idx_users_is_active" ON "users"("is_active");
CREATE INDEX "idx_users_deleted_at" ON "users"("deleted_at");
CREATE INDEX "idx_users_name" ON "users"("name");

CREATE INDEX "idx_auth_tokens_user_id" ON "auth_tokens"("user_id");
CREATE INDEX "idx_auth_tokens_expires_at" ON "auth_tokens"("expires_at");
CREATE INDEX "idx_auth_tokens_revoked_at" ON "auth_tokens"("revoked_at");

CREATE INDEX "idx_complaints_reporter_id" ON "complaints"("reporter_id");
CREATE INDEX "idx_complaints_created_by_admin_id" ON "complaints"("created_by_admin_id");
CREATE INDEX "idx_complaints_category_id" ON "complaints"("category_id");
CREATE INDEX "idx_complaints_status" ON "complaints"("status");
CREATE INDEX "idx_complaints_title" ON "complaints"("title");
CREATE INDEX "idx_complaints_location" ON "complaints"("location");
CREATE INDEX "idx_complaints_created_at" ON "complaints"("created_at");

CREATE INDEX "idx_assignments_technician_id" ON "assignments"("technician_id");
CREATE INDEX "idx_assignments_assigned_by_admin_id" ON "assignments"("assigned_by_admin_id");

CREATE INDEX "idx_completion_reports_complaint_id" ON "completion_reports"("complaint_id");
CREATE INDEX "idx_completion_reports_technician_id" ON "completion_reports"("technician_id");
CREATE INDEX "idx_completion_reports_review_status" ON "completion_reports"("review_status");
CREATE INDEX "idx_completion_reports_reviewed_by_admin_id" ON "completion_reports"("reviewed_by_admin_id");

CREATE INDEX "idx_notifications_user_read" ON "notifications"("user_id", "is_read");
CREATE INDEX "idx_notifications_complaint_id" ON "notifications"("complaint_id");
CREATE INDEX "idx_notifications_created_at" ON "notifications"("created_at");

CREATE INDEX "idx_status_history_complaint_id" ON "complaint_status_history"("complaint_id");
CREATE INDEX "idx_status_history_changed_by_user_id" ON "complaint_status_history"("changed_by_user_id");
CREATE INDEX "idx_status_history_created_at" ON "complaint_status_history"("created_at");

CREATE INDEX "idx_chat_sessions_user_updated" ON "chat_sessions"("user_id", "updated_at");
CREATE INDEX "idx_chat_messages_session_created" ON "chat_messages"("session_id", "created_at");

-- Foreign Keys
ALTER TABLE "auth_tokens"
    ADD CONSTRAINT "auth_tokens_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "complaints"
    ADD CONSTRAINT "complaints_reporter_id_fkey"
    FOREIGN KEY ("reporter_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "complaints"
    ADD CONSTRAINT "complaints_created_by_admin_id_fkey"
    FOREIGN KEY ("created_by_admin_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "complaints"
    ADD CONSTRAINT "complaints_category_id_fkey"
    FOREIGN KEY ("category_id") REFERENCES "complaint_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "assignments"
    ADD CONSTRAINT "assignments_complaint_id_fkey"
    FOREIGN KEY ("complaint_id") REFERENCES "complaints"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "assignments"
    ADD CONSTRAINT "assignments_technician_id_fkey"
    FOREIGN KEY ("technician_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "assignments"
    ADD CONSTRAINT "assignments_assigned_by_admin_id_fkey"
    FOREIGN KEY ("assigned_by_admin_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "completion_reports"
    ADD CONSTRAINT "completion_reports_complaint_id_fkey"
    FOREIGN KEY ("complaint_id") REFERENCES "complaints"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "completion_reports"
    ADD CONSTRAINT "completion_reports_technician_id_fkey"
    FOREIGN KEY ("technician_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "completion_reports"
    ADD CONSTRAINT "completion_reports_reviewed_by_admin_id_fkey"
    FOREIGN KEY ("reviewed_by_admin_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "notifications"
    ADD CONSTRAINT "notifications_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "notifications"
    ADD CONSTRAINT "notifications_complaint_id_fkey"
    FOREIGN KEY ("complaint_id") REFERENCES "complaints"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "complaint_status_history"
    ADD CONSTRAINT "complaint_status_history_complaint_id_fkey"
    FOREIGN KEY ("complaint_id") REFERENCES "complaints"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "complaint_status_history"
    ADD CONSTRAINT "complaint_status_history_changed_by_user_id_fkey"
    FOREIGN KEY ("changed_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "chat_sessions"
    ADD CONSTRAINT "chat_sessions_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "chat_messages"
    ADD CONSTRAINT "chat_messages_session_id_fkey"
    FOREIGN KEY ("session_id") REFERENCES "chat_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
