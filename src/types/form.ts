export interface FormValues {
  name: string;
  nim: string;
  univ: string;
  kelas: string;
  kesanPesan: string;
}

export type FormField = keyof FormValues;

export type FormErrors = Partial<Record<FormField, string>>;

export type SheetsIntegrationMode = 'sheets_api' | 'apps_script' | 'local_sheet';

export interface FormSubmission {
  id: string;
  timestamp: string;
  name: string;
  nim: string;
  univ: string;
  kelas: string;
  kesanPesan: string;
  syncedToGoogleSheet: boolean;
  syncTarget: SheetsIntegrationMode;
}

export interface SheetsLinks {
  sheetUrl: string;
  scriptUrl: string;
}

export type WebhookSource = 'env' | 'admin' | 'none';

export interface SubmissionsApiResponse {
  submissions: FormSubmission[];
  integrationMode: SheetsIntegrationMode;
  sheetsConfigured: boolean;
  sheetTabName?: string;
  sheetUrl?: string;
  scriptUrl?: string;
  webhookSource?: WebhookSource;
}

export interface SubmitApiResponse {
  submission: FormSubmission;
  integrationMode: SheetsIntegrationMode;
  message: string;
}

export interface AdminStatusResponse {
  needsSetup: boolean;
  envConfigured: boolean;
}

export interface AdminLoginResponse {
  token: string;
  expiresAt: number;
}

export interface DeleteSubmissionApiResponse {
  ok: boolean;
  id: string;
  syncedDeletion: boolean;
  syncWarning?: string;
}

export interface SheetsTestResult {
  ok: boolean;
  mode: SheetsIntegrationMode;
  message: string;
  needsScriptUpdate?: boolean;
  webhookSource?: WebhookSource;
}
