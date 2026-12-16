export interface AuthenticatedUser {
  id: string;
  email: string;
  isSample: boolean;
  timezone: string;
  consentVersion: string | null;
  consentAt: Date | null;
  aiReflectionConsent: boolean;
  baselineAssessmentId: string | null;
  onboardingDoneAt: Date | null;
  followupSkippedAt: Date | null;
  sessionId: string;
}

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      authUser?: AuthenticatedUser;
      validatedQuery?: unknown;
    }
  }
}

export {};
