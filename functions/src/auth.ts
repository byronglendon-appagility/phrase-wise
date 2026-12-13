import type { NextFunction, Request, Response } from 'express';
import { getAuth } from 'firebase-admin/auth';
import { defineString } from 'firebase-functions/params';

// Real values live only in the gitignored functions/.env.phrase-wise file (the repo is public).
const allowedEmails = defineString('ALLOWED_EMAILS', { default: '' });
const allowedDomains = defineString('ALLOWED_DOMAINS', { default: '' });

export interface AuthedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

export type AuthedRequest = Request & { user: AuthedUser };

function splitList(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length > 0);
}

/** True when the verified email is on the list or in a listed domain. */
export function isAllowed(
  email: string,
  emailVerified: boolean,
  emails: string[] = splitList(allowedEmails.value()),
  domains: string[] = splitList(allowedDomains.value())
): boolean {
  if (!emailVerified) return false;
  const lower = email.toLowerCase();
  if (emails.includes(lower)) return true;
  const at = lower.lastIndexOf('@');
  if (at < 0) return false;
  return domains.includes(lower.slice(at + 1));
}

/** Verify the Firebase ID token. Any signed-in user passes. The allow-list is checked later. */
export async function requireUser(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.header('authorization') ?? '';
  const match = /^Bearer (.+)$/.exec(header);
  if (!match || !match[1]) {
    res.status(401).json({ error: 'unauthenticated', message: 'Please sign in.' });
    return;
  }
  try {
    const decoded = await getAuth().verifyIdToken(match[1]);
    (req as AuthedRequest).user = {
      uid: decoded.uid,
      email: decoded.email ?? '',
      emailVerified: decoded.email_verified === true
    };
    next();
  } catch {
    res.status(401).json({ error: 'unauthenticated', message: 'Please sign in again.' });
  }
}
