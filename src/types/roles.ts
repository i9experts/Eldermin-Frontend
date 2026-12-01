// UserRole enum — add new roles here as needed
export enum UserRole {
  SuperAdmin = 'super_admin',
  Admin = 'admin',
  Principal = 'principal',
  Teacher = 'teacher',
  Student = 'student',
  Parent = 'parent',
  FinanceOfficer = 'finance_officer',
  HROfficer = 'hr_officer',
  Admissions = 'admissions',
  Viewer = 'viewer',
}

// Each permission is a string in the form "resource:action"
export type Permission =
  // Dashboard
  | 'dashboard:view'
  // Institution
  | 'institution:view'
  | 'institution:manage'
  // Governance
  | 'governance:view'
  | 'governance:manage'
  // Documents
  | 'documents:view'
  | 'documents:manage'
  // HR / Staff
  | 'hr:view'
  | 'hr:manage'
  // Self-service leave ("My Leave") — narrowly scoped: lets a staff member
  // (e.g. Teacher) view/apply for their OWN leave only. Deliberately
  // separate from hr:view, which exposes the full HR admin console.
  | 'leave:self'
  // Self-service attendance correction requests ("My Attendance") — same
  // scoping as leave:self: a staff member can request a fix to their OWN
  // attendance record, but the correction only applies once an HR/admin
  // reviewer (hr:manage) approves it.
  | 'attendance:self'
  // Teaching
  | 'teaching:view'
  | 'teaching:manage'
  // Finance
  | 'finance:view'
  | 'finance:manage'
  // Procurement
  | 'procurement:view'
  | 'procurement:manage'
  // Campus
  | 'campus:view'
  | 'campus:manage'
  // Admissions
  | 'admissions:view'
  | 'admissions:manage'
  // Students
  | 'students:view'
  | 'students:manage'
  // Academics / Curriculum
  | 'academics:view'
  | 'academics:manage'
  // Assessments
  | 'assessments:view'
  | 'assessments:manage'
  // Behaviour
  | 'behaviour:view'
  | 'behaviour:manage'
  // Analytics
  | 'analytics:view'
  // Apps / Marketplace
  | 'apps:view'
  | 'apps:manage'
  // Report Center & custom report builder (which datasets a role can
  // query is decided server-side, per dataset and field)
  | 'reports:view'
  // Report Templates
  | 'report-templates:view'
  | 'report-templates:manage'
  // Early Years
  | 'early-years:view'
  | 'early-years:manage'
  // School Calendar & Circulars
  | 'school-calendar:view'
  | 'school-calendar:manage'
  // Event Management (public event pages, ticketing, box office, check-in)
  | 'events:view'
  | 'events:manage'
  // Super-admin platform management
  | 'super_admin:view';

// Map each role to the set of permissions it has
export const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  [UserRole.SuperAdmin]: [
    'reports:view',
    'dashboard:view',
    'institution:view', 'institution:manage',
    'governance:view', 'governance:manage',
    'documents:view', 'documents:manage',
    'hr:view', 'hr:manage',
    'teaching:view', 'teaching:manage',
    'finance:view', 'finance:manage',
    'procurement:view', 'procurement:manage',
    'campus:view', 'campus:manage',
    'admissions:view', 'admissions:manage',
    'students:view', 'students:manage',
    'academics:view', 'academics:manage',
    'assessments:view', 'assessments:manage',
    'behaviour:view', 'behaviour:manage',
    'analytics:view',
    'apps:view', 'apps:manage',
    'report-templates:view', 'report-templates:manage',
    'early-years:view', 'early-years:manage',
    'school-calendar:view', 'school-calendar:manage',
    'events:view', 'events:manage',
    'super_admin:view',
  ],
  // 'institution_owner' is the role every school gets on signup — both
  // via self-service onboarding (OnboardingService.register) and via
  // Super Admin's CRM lead activation. It's not part of the UserRole
  // enum above, but ROLE_PERMISSIONS accepts any string key, and this
  // was previously MISSING entirely — meaning roleHasPermission()
  // returned false for every single permission check for every school
  // that ever signed up, silently blocking every module page with a
  // 403 the moment anyone actually logged into the frontend UI (as
  // opposed to testing the backend directly via curl, which is how
  // this went unnoticed through extensive prior QA). Full owner-level
  // access, matching Admin.
  institution_owner: [
    'reports:view',
    'dashboard:view',
    'institution:view', 'institution:manage',
    'governance:view', 'governance:manage',
    'documents:view', 'documents:manage',
    'hr:view', 'hr:manage',
    'teaching:view', 'teaching:manage',
    'finance:view', 'finance:manage',
    'procurement:view', 'procurement:manage',
    'campus:view', 'campus:manage',
    'admissions:view', 'admissions:manage',
    'students:view', 'students:manage',
    'academics:view', 'academics:manage',
    'assessments:view', 'assessments:manage',
    'behaviour:view', 'behaviour:manage',
    'analytics:view',
    'apps:view', 'apps:manage',
    'report-templates:view', 'report-templates:manage',
    'early-years:view', 'early-years:manage',
    'school-calendar:view', 'school-calendar:manage',
    'events:view', 'events:manage',
  ],
  [UserRole.Admin]: [
    'reports:view',
    'dashboard:view',
    'institution:view', 'institution:manage',
    'governance:view', 'governance:manage',
    'documents:view', 'documents:manage',
    'hr:view', 'hr:manage',
    'teaching:view', 'teaching:manage',
    'finance:view', 'finance:manage',
    'procurement:view', 'procurement:manage',
    'campus:view', 'campus:manage',
    'admissions:view', 'admissions:manage',
    'students:view', 'students:manage',
    'academics:view', 'academics:manage',
    'assessments:view', 'assessments:manage',
    'behaviour:view', 'behaviour:manage',
    'analytics:view',
    'apps:view', 'apps:manage',
    'report-templates:view', 'report-templates:manage',
    'early-years:view', 'early-years:manage',
    'school-calendar:view', 'school-calendar:manage',
    'events:view', 'events:manage',
  ],
  [UserRole.Principal]: [
    'reports:view',
    'dashboard:view',
    'institution:view',
    'governance:view',
    'documents:view',
    'hr:view',
    'teaching:view', 'teaching:manage',
    'finance:view',
    'campus:view',
    'admissions:view', 'admissions:manage',
    'students:view', 'students:manage',
    'academics:view', 'academics:manage',
    'assessments:view', 'assessments:manage',
    'behaviour:view', 'behaviour:manage',
    'analytics:view',
    'apps:view',
    'report-templates:view',
    'early-years:view',
    'school-calendar:view', 'school-calendar:manage',
    'events:view', 'events:manage',
  ],
  [UserRole.Teacher]: [
    'dashboard:view',
    'teaching:view',
    'students:view',
    'academics:view',
    'assessments:view', 'assessments:manage',
    'behaviour:view', 'behaviour:manage',
    'early-years:view', 'early-years:manage',
    'apps:view',
    'school-calendar:view',
    'events:view',
    // "My Leave" self-service page — NOT hr:view, so Teacher still cannot
    // reach the HR admin console (payroll, other staff records, etc.).
    'leave:self',
    // "My Attendance" self-service page — same scoping as leave:self.
    'attendance:self',
  ],
  [UserRole.FinanceOfficer]: [
    'reports:view',
    'dashboard:view',
    'finance:view', 'finance:manage',
    'procurement:view', 'procurement:manage',
    'apps:view',
    'report-templates:view', 'report-templates:manage',
    'school-calendar:view',
    'events:view', 'events:manage',
  ],
  [UserRole.HROfficer]: [
    'reports:view',
    'dashboard:view',
    'hr:view', 'hr:manage',
    'teaching:view',
    'apps:view',
    'school-calendar:view',
    'events:view',
  ],
  // ── Staff roles created from HR (Staff → ERP role) ──────────────────
  // These are the role names the backend actually issues at login
  // (UserRole in eldermin-backend/src/auth/roles.enum.ts). They were
  // missing here, so roleHasPermission() denied every check for them and
  // a vice principal, coordinator, finance/HR manager, librarian or
  // support staff member signed in to an empty app unless the school had
  // given them a custom role. Each mirrors that role's backend grants in
  // permissions.matrix.ts, so no page is offered that the API would refuse.
  vice_principal: [
    'reports:view',
    'dashboard:view',
    'institution:view',
    'documents:view',
    'teaching:view', 'teaching:manage',
    'campus:view',
    'students:view', 'students:manage',
    'academics:view', 'academics:manage',
    'assessments:view', 'assessments:manage',
    'behaviour:view', 'behaviour:manage',
    'analytics:view',
    'apps:view',
    'report-templates:view',
    'early-years:view', 'early-years:manage',
    'school-calendar:view', 'school-calendar:manage',
    'events:view', 'events:manage',
  ],
  academic_coordinator: [
    'reports:view',
    'dashboard:view',
    'documents:view',
    'teaching:view', 'teaching:manage',
    'students:view',
    'academics:view', 'academics:manage',
    'assessments:view', 'assessments:manage',
    'analytics:view',
    'apps:view',
    'report-templates:view',
    'early-years:view', 'early-years:manage',
    'school-calendar:view',
    'events:view',
  ],
  // Same as Finance Officer, which is this role under its older name.
  finance_manager: [
    'reports:view',
    'dashboard:view',
    'documents:view',
    'finance:view', 'finance:manage',
    'procurement:view', 'procurement:manage',
    'apps:view',
    'report-templates:view', 'report-templates:manage',
    'school-calendar:view',
    'events:view', 'events:manage',
  ],
  // Same as HR Officer, minus Teaching (the backend gives hr_manager no teaching access).
  hr_manager: [
    'reports:view',
    'dashboard:view',
    'documents:view', 'documents:manage',
    'hr:view', 'hr:manage',
    'apps:view',
    'school-calendar:view',
    'events:view',
  ],
  // Library lives under Academics (sub-module 'library'); its API is open to all staff.
  librarian: [
    'dashboard:view',
    'documents:view', 'documents:manage',
    'students:view',
    'academics:view',
    'apps:view',
    'school-calendar:view',
    'events:view',
  ],
  support_staff: [
    'dashboard:view',
    'campus:view',
    'school-calendar:view',
    'events:view',
  ],
  [UserRole.Admissions]: [
    'dashboard:view',
    'admissions:view', 'admissions:manage',
    'students:view',
    'apps:view',
    'school-calendar:view',
    'events:view',
  ],
  [UserRole.Student]: [
    'dashboard:view',
    'academics:view',
    'assessments:view',
    'behaviour:view',
    'school-calendar:view',
    'events:view',
  ],
  [UserRole.Parent]: [
    'dashboard:view',
    'students:view',
    'assessments:view',
    'school-calendar:view',
    'behaviour:view',
    'events:view',
  ],
  [UserRole.Viewer]: [
    'dashboard:view',
  ],
};

/**
 * Returns true if the given role has the given permission.
 * Unknown/unrecognized roles are denied by default (secure default —
 * do not change this to an allow-by-default fallback).
 */
export function roleHasPermission(role: string | undefined | null, permission: Permission): boolean {
  if (!role) return false;
  const perms = ROLE_PERMISSIONS[role];
  if (!perms) {
    // Unknown role — deny by default
    return false;
  }
  return perms.includes(permission);
}

/**
 * Sub-module-aware permission check for a school-defined custom role's flat
 * `permissions` array (RolesService.toPermissions on the backend — see
 * module-access.util.ts's resolveAccessLevel, which this mirrors).
 *
 * `permission` is still a plain "moduleKey:level" string (e.g.
 * 'finance:manage'); pass `subModuleKey` to check that specific sub-module
 * first ('finance:payable:manage'), falling back to the module-wide grant
 * ('finance:manage') exactly like the backend's CustomRoleGuard does — so a
 * role scoped to "Payables: Manage" only is never shown a Finance tab (or
 * button) the backend would actually 403 on, and never hidden from one it
 * would actually allow.
 *
 * Without a subModuleKey, this also treats ANY granular grant under that
 * module (e.g. 'finance:payable:view') as satisfying the module's bare
 * 'view' check — otherwise a role with ONLY sub-module grants (no
 * module-wide entry) would have the module's nav link hidden entirely,
 * even though it should be reachable for its permitted sub-module(s).
 */
export function hasSubModulePermission(
  permissions: string[] | undefined | null,
  role: string | undefined | null,
  permission: Permission,
  subModuleKey?: string,
): boolean {
  if (!permissions) {
    // Standard enum roles have no sub-module concept — module-wide only.
    return roleHasPermission(role, permission);
  }
  const [moduleKey, level] = permission.split(':') as [string, string];
  if (subModuleKey) {
    if (permissions.includes(`${moduleKey}:${subModuleKey}:${level}`)) return true;
    // 'manage' implies 'view', same convention as everywhere else here.
    if (level === 'view' && permissions.includes(`${moduleKey}:${subModuleKey}:manage`)) return true;
    return permissions.includes(permission);
  }
  if (permissions.includes(permission)) return true;
  const granularPrefix = `${moduleKey}:`;
  return permissions.some(p => {
    if (!p.startsWith(granularPrefix)) return false;
    const parts = p.split(':');
    if (parts.length !== 3) return false; // only 3-part = sub-module grants
    const grantedLevel = parts[2];
    return level === 'view' ? (grantedLevel === 'view' || grantedLevel === 'manage') : grantedLevel === 'manage';
  });
}
