import { UserRole, PreferredLanguage } from "../models/user.model.js";

export interface AuthUser {
  id: string;
  role: UserRole;
  preferredLanguage?: PreferredLanguage;
  email?: string;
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
