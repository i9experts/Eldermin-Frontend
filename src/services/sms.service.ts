import api from '../lib/api';

export interface SmsStatus {
  configured: boolean;
  provider: 'twilio' | 'http' | null;
  sender: string | null;
  reason?: string;
}

export interface SmsSettings {
  absenceAlerts: boolean;
  lateAlerts: boolean;
}

export interface SmsLogEntry {
  _id: string;
  to: string;
  message: string;
  status: 'sent' | 'failed';
  error?: string;
  context?: string;
  createdAt: string;
}

const smsService = {
  getStatus: async (): Promise<SmsStatus> => (await api.get('/sms/status')).data,
  sendTest: async (to: string): Promise<{ sent: boolean; reason?: string }> => (await api.post('/sms/test', { to }, { timeout: 30000 })).data,
  getSettings: async (): Promise<SmsSettings> => (await api.get('/sms/settings')).data,
  updateSettings: async (patch: Partial<SmsSettings>): Promise<SmsSettings> => (await api.put('/sms/settings', patch)).data,
  getLogs: async (limit = 20): Promise<SmsLogEntry[]> => (await api.get('/sms/logs', { params: { limit } })).data,
};

export default smsService;
