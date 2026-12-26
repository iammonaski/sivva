import { pgTable, text, timestamp, integer, index, uniqueIndex } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { materials } from "./materials";
import { user } from "./auth";

export const chatAttachments = pgTable(
  "chat_attachments",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    materialId: text("material_id")
      .notNull()
      .references(() => materials.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    storageId: text("storage_id").notNull(),
    mimeType: text("mime_type").notNull(),
    fileName: text("file_name").notNull(),
    fileSize: integer("file_size").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("chat_attachments_material_user_idx").on(table.materialId, table.userId),
    uniqueIndex("chat_attachments_storage_id_idx").on(table.storageId),
  ],
);

export const chatAttachmentsRelations = relations(chatAttachments, ({ one }) => ({
  material: one(materials, {
    fields: [chatAttachments.materialId],
    references: [materials.id],
  }),
  user: one(user, {
    fields: [chatAttachments.userId],
    references: [user.id],
  }),
}));
