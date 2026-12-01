import axios from 'axios';
import { safeParseLocalStorage } from './safeParseLocalStorage';
import { getCurrentAcademicYear } from './academicYear';

const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/v1`,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('eldermin_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  // The JWT payload never includes academicYear at all (only schoolSlug,
  // role, campusId, etc - see jwt.strategy.ts), so every backend
  // controller's ctx() fallback (req.user.academicYear || headers['x-
  // academic-year'] || '2025-26') depends entirely on this header. This
  // client previously sent neither header, so every request through it
  // (finance.service.ts, students.service.ts, organization.service.ts,
  // families.service.ts, etc) silently used the hardcoded '2025-26'
  // fallback regardless of what the Academic Year switcher showed -
  // while other API clients in this app (pdf.api.ts, finance.api.ts...)
  // DID send the real header, causing data created via one path to be
  // invisible to reads/prints via another. Sending it here too closes
  // that gap for every service built on this shared client.
  const inst = safeParseLocalStorage('eldermin_institution');
  config.headers['x-school-slug'] = inst?.slug || 'demo-school';
  config.headers['x-academic-year'] = getCurrentAcademicYear();
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // A 401 from the sign-in forms themselves is a wrong password, not an
    // expired session - let the form show the message instead of reloading
    // the login page (which wiped the error before anyone could read it).
    const url = String(error.config?.url || '');
    const isSignIn = /\/auth\/(student-)?login$/.test(url);
    if (error.response?.status === 401 && !isSignIn) {
      localStorage.removeItem('eldermin_token');
      localStorage.removeItem('eldermin_user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  },
);

export default api;
