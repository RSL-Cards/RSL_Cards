import { db } from "../../db/index.js";
import { appEvents } from "../../db/schema/index.js";

export type AppEventRow = {
  userId: string;
  name: string;
  screen: string | null;
  props: Record<string, string | number | boolean | null> | null;
  sessionId: string | null;
  platform: string | null;
  appVersion: string | null;
  occurredAt: Date;
};

export class EventsRepository {
  async insertMany(rows: AppEventRow[]) {
    await db.insert(appEvents).values(rows);
  }
}
