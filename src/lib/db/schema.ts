// The shared database schema, as migrated by the bot repo (Alembic revision 0001).
// This app never changes the schema. After a new bot revision, run `pnpm db:pull`
// against a migrated database, copy the changes here, and bump
// EXPECTED_SCHEMA_REVISION in src/lib/db/revision.ts.
//
// Conventions inherited from the bot:
// - Timestamps are TEXT in Python isoformat() (see src/lib/py.ts).
// - Flags such as is_active are INTEGER 0/1.
import { sql } from "drizzle-orm";
import { bigint, check, integer, pgTable, text, unique, uniqueIndex } from "drizzle-orm/pg-core";

const id = () => integer().primaryKey().generatedByDefaultAsIdentity();
const telegramId = (name: string) => bigint(name, { mode: "number" });

export const users = pgTable("users", {
  telegramId: telegramId("telegram_id").primaryKey(),
  username: text(),
  firstName: text("first_name"),
  lastName: text("last_name"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const settings = pgTable(
  "settings",
  {
    id: integer().primaryKey(),
    welcomeMessage: text("welcome_message").default("").notNull(),
    shortInfo: text("short_info").default("").notNull(),
    upiId: text("upi_id").default("").notNull(),
    upiQrPath: text("upi_qr_path"),
    onboardingComplete: integer("onboarding_complete").default(0).notNull(),
    onboardingStep: text("onboarding_step").default("messages").notNull(),
    ticketAutoCloseDays: integer("ticket_auto_close_days").default(3).notNull(),
  },
  () => [check("settings_id_check", sql`id = 1`)],
);

export const plans = pgTable(
  "plans",
  {
    id: id(),
    name: text().notNull(),
    description: text().default("").notNull(),
    priceInr: integer("price_inr").notNull(),
    groupChatId: telegramId("group_chat_id"),
    isActive: integer("is_active").default(1).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [unique("plans_name_key").on(table.name)],
);

export const proofImages = pgTable("proof_images", {
  id: id(),
  filePath: text("file_path").notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
  isActive: integer("is_active").default(1).notNull(),
});

export const purchases = pgTable("purchases", {
  id: id(),
  userId: telegramId("user_id")
    .notNull()
    .references(() => users.telegramId),
  planId: integer("plan_id")
    .notNull()
    .references(() => plans.id),
  status: text().notNull(),
  screenshotFileId: text("screenshot_file_id"),
  screenshotPath: text("screenshot_path"),
  screenshotTarget: integer("screenshot_target").default(0).notNull(),
  upiAccountId: integer("upi_account_id"),
  upiCountedAt: text("upi_counted_at"),
  inviteLink: text("invite_link"),
  inviteExpiresAt: text("invite_expires_at"),
  reviewedBy: telegramId("reviewed_by"),
  reviewedAt: text("reviewed_at"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const adminMessages = pgTable("admin_messages", {
  id: id(),
  purchaseId: integer("purchase_id")
    .notNull()
    .references(() => purchases.id),
  chatId: telegramId("chat_id").notNull(),
  messageId: telegramId("message_id").notNull(),
});

export const messages = pgTable("messages", {
  key: text().primaryKey(),
  body: text().notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const upiAccounts = pgTable("upi_accounts", {
  id: id(),
  upiId: text("upi_id").notNull(),
  qrPath: text("qr_path"),
  dailyPaymentLimit: integer("daily_payment_limit"),
  isActive: integer("is_active").default(1).notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const groups = pgTable(
  "groups",
  {
    id: id(),
    chatId: telegramId("chat_id").notNull(),
    title: text().default("").notNull(),
    lastInviteLink: text("last_invite_link"),
    lastInviteExpiresAt: text("last_invite_expires_at"),
    botStatus: text("bot_status"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [unique("groups_chat_id_key").on(table.chatId)],
);

export const staff = pgTable(
  "staff",
  {
    id: id(),
    username: text().notNull(),
    passwordHash: text("password_hash").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  () => [uniqueIndex("staff_username_lower").using("btree", sql`lower(username)`)],
);

export const supportCategories = pgTable(
  "support_categories",
  {
    id: id(),
    name: text().notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    isActive: integer("is_active").default(1).notNull(),
    createdAt: text("created_at").notNull(),
  },
  () => [uniqueIndex("support_categories_name_lower").using("btree", sql`lower(name)`)],
);

export const tickets = pgTable("tickets", {
  id: id(),
  userId: telegramId("user_id")
    .notNull()
    .references(() => users.telegramId),
  categoryId: integer("category_id")
    .notNull()
    .references(() => supportCategories.id),
  categoryName: text("category_name").notNull(),
  status: text().notNull(),
  createdAt: text("created_at").notNull(),
  closedAt: text("closed_at"),
  lastUserMessageAt: text("last_user_message_at").notNull(),
  updatedAt: text("updated_at").notNull(),
  pendingNotice: text("pending_notice"),
});

export const ticketMessages = pgTable("ticket_messages", {
  id: id(),
  ticketId: integer("ticket_id")
    .notNull()
    .references(() => tickets.id),
  sender: text().notNull(),
  message: text().notNull(),
  createdAt: text("created_at").notNull(),
  staffLabel: text("staff_label"),
  deliveredAt: text("delivered_at"),
});

export const ticketNotifications = pgTable("ticket_notifications", {
  id: id(),
  ticketId: integer("ticket_id")
    .notNull()
    .references(() => tickets.id),
  chatId: telegramId("chat_id").notNull(),
  messageId: telegramId("message_id").notNull(),
});

export const ticketDrafts = pgTable("ticket_drafts", {
  userId: telegramId("user_id")
    .primaryKey()
    .references(() => users.telegramId),
  categoryId: integer("category_id")
    .notNull()
    .references(() => supportCategories.id),
  createdAt: text("created_at").notNull(),
});
