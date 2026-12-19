import type PocketBase from "pocketbase";
import type { AdminUser } from "#lib/types";
declare global {
  namespace App {
    interface Error {
      message: string;
      code?: string;
      requestId?: string;
    }
    interface Locals {
      pb: PocketBase;
      user: AdminUser | null;
      requestId?: string;
    }
  }
}
export {};
