import { UserRole, PreferredLanguage } from "../models/user.model.js";

export interface AuthUser {
  id: string;
  role: UserRole;
  preferredLanguage?: PreferredLanguage;
  email?: string;
  /** Staff role that sets this account's permissions (see utils/permissions.ts). */
  staffRoleId?: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      requestId?: string;
      language?: PreferredLanguage;
      visitorId?: string;
    }
  }
}

export {};
