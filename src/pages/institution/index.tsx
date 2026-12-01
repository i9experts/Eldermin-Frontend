import { useState } from "react";
import {
  LayoutDashboard,
  Landmark,
  School,
  Building2,
  Users,
  Scale,
  ScrollText,
  CheckCircle,
  Calendar,
  GitBranch,
  BarChart2,
  GraduationCap,
  CalendarRange,
  Key,
  Settings,
  DatabaseZap,
  KeyRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ModuleHeader } from "../../components/layout/ModuleHeader";
import { TabBar } from "../../components/layout/TabBar";
import ModuleTourButton from "../../components/tour/ModuleTourButton";
import { buildModuleTourSteps } from "../../components/tour/moduleTourSteps";
import { useAuth } from "../../contexts/AuthContext";
import DashboardTab from "./DashboardTab";
import InstitutionsTab from "./InstitutionsTab";
import CampusesTab from "./CampusesTab";
import DepartmentsTab from "./DepartmentsTab";
import GradesTab from "./GradesTab";
import AcademicYearsTab from "./AcademicYearsTab";
import DelegationsTab from "./DelegationsTab";
import CommitteesTab from "./CommitteesTab";
import BoardTab from "./BoardTab";
import PoliciesTab from "./PoliciesTab";
import ApprovalsTab from "./ApprovalsTab";
import MeetingsTab from "./MeetingsTab";
import WorkflowsTab from "./WorkflowsTab";
import AuditTab from "./AuditTab";
import PreferencesTab from "./PreferencesTab";
import DataMigrationTab from "./migration/DataMigrationTab";
import PromotionTab from "./PromotionTab";
import StudentLoginsTab from "./StudentLoginsTab";
import { initialTab } from "../../lib/initialTab";
import type { TabSection } from "./shared";

const TABS: { id: TabSection; label: string; icon: LucideIcon }[] = [
  { id: "dashboard",    label: "Overview",     icon: LayoutDashboard },
  { id: "institutions", label: "Institutions", icon: Landmark        },
  { id: "campuses",     label: "Campuses",     icon: School          },
  { id: "departments",  label: "Departments",  icon: Building2       },
  { id: "grades",       label: "Classes & Sections", icon: GraduationCap },
  { id: "academicYears",label: "Academic Years", icon: CalendarRange },
  { id: "delegations",  label: "Authority Delegation", icon: Key },
  { id: "committees",   label: "Committees",   icon: Users           },
  { id: "board",        label: "Board",        icon: Scale           },
  { id: "policies",     label: "Policies",     icon: ScrollText      },
  { id: "approvals",    label: "Approvals",    icon: CheckCircle     },
  { id: "meetings",     label: "Meetings",     icon: Calendar        },
  { id: "workflows",    label: "Workflows",    icon: GitBranch       },
  { id: "audit",        label: "Audit Logs",   icon: BarChart2       },
  { id: "preferences",  label: "Preferences",  icon: Settings        },
  { id: "promotion",    label: "Year-End Promotion", icon: GraduationCap },
  { id: "studentLogins", label: "Student Logins", icon: KeyRound },
  { id: "migration",    label: "Data Migration", icon: DatabaseZap  },
];

export default function InstitutionSetup() {
  const { canAccess, user } = useAuth();
  // Data Migration and Year-End Promotion change records school-wide in
  // bulk - admins only (the server enforces the same list).
  const role = String(user?.role || "");
  const isImportAdmin = ["super_admin", "institution_owner", "admin", "principal"].includes(role);
  // Student Logins follows the server's STUDENTS_WRITE_ROLES, which also includes vice principals.
  const canManageStudentLogins = isImportAdmin || role === "vice_principal";
  const visibleTabs = TABS.filter(t => canAccess("institution:view", t.id)
    && (!["migration", "promotion"].includes(t.id) || isImportAdmin)
    && (t.id !== "studentLogins" || canManageStudentLogins));
  const [active, setActive] = useState<TabSection>(() => initialTab(visibleTabs.map(t => t.id), visibleTabs[0]?.id ?? "dashboard"));
  // openModal tracks which tab should auto-open its modal on next mount
  const [openModal, setOpenModal] = useState<TabSection | null>(null);
  const [campusInstitutionFilter, setCampusInstitutionFilter] = useState<string | null>(null);

  function switchTab(tab: TabSection) {
    setActive(tab);
    setOpenModal(null);
    setCampusInstitutionFilter(null);
  }

  function goToCampusesForInstitution(institutionId: string) {
    setActive("campuses");
    setOpenModal(null);
    setCampusInstitutionFilter(institutionId);
  }

  function handleQuickAction(tab: TabSection, withModal: boolean) {
    setActive(tab);
    setOpenModal(withModal ? tab : null);
    setCampusInstitutionFilter(null);
  }

  const renderTab = () => {
    if (!canAccess("institution:view", active)) {
      return (
        <div className="text-center py-16 text-slate-400">
          <p className="text-sm font-medium">You don't have access to this section.</p>
          <p className="text-xs mt-1">Ask an administrator to grant it under Roles &amp; Permissions.</p>
        </div>
      );
    }
    switch (active) {
      case "dashboard":    return <DashboardTab setSection={switchTab} onQuickAction={handleQuickAction} />;
      case "institutions": return <InstitutionsTab setSection={switchTab} onManageCampuses={goToCampusesForInstitution} />;
      case "campuses":     return <CampusesTab initialModal={openModal === "campuses"} initialInstitutionFilter={campusInstitutionFilter} />;
      case "departments":  return <DepartmentsTab initialModal={openModal === "departments"} />;
      case "grades":       return <GradesTab initialModal={openModal === "grades"} />;
      case "academicYears": return <AcademicYearsTab initialModal={openModal === "academicYears"} />;
      case "delegations":  return <DelegationsTab initialModal={openModal === "delegations"} />;
      case "committees":   return <CommitteesTab initialModal={openModal === "committees"} />;
      case "board":        return <BoardTab />;
      case "policies":     return <PoliciesTab />;
      case "approvals":    return <ApprovalsTab />;
      case "meetings":     return <MeetingsTab initialModal={openModal === "meetings"} />;
      case "workflows":    return <WorkflowsTab />;
      case "audit":        return <AuditTab />;
      case "preferences":  return <PreferencesTab />;
      case "promotion":    return <PromotionTab />;
      case "studentLogins": return <StudentLoginsTab />;
      case "migration":    return <DataMigrationTab />;
    }
  };

  return (
    <div className="flex flex-col h-full bg-gray-50">
      <div className="bg-white border-b border-gray-100">
        <ModuleHeader
          icon={Landmark}
          title="Institution Setup"
          subtitle="Institutions, campuses, departments, academic structure and governance authority"
          actions={<ModuleTourButton moduleKey="institution" steps={buildModuleTourSteps(visibleTabs, {
            dashboard: 'A governance overview: institutions, campuses, departments, committees, meetings, and policies at a glance.',
            institutions: 'Register each institution (school, branch, trust, or franchise) in your group.',
            campuses: 'Add and manage each physical campus.',
            departments: 'List your departments, who heads each one, and which campus they belong to.',
            grades: 'Define classes/grades, wings, and sections - the structure students, timetables and fees all hang on.',
            academicYears: 'Set up academic years and which one is current.',
            delegations: 'Delegate specific authority to staff members.',
            committees: 'Track your governing committees and their members.',
            board: 'Manage your board of directors/trustees.',
            policies: 'Institutional policies and their versions.',
            approvals: 'Governance approval workflows awaiting action.',
            meetings: 'Schedule and record board/committee meetings.',
            workflows: 'Configure approval workflows used across the school.',
            audit: 'An audit trail of governance-related changes.',
            preferences: 'School-wide preferences and defaults.',
          })} />}
        />
        <div className="px-6">
          <TabBar tabs={visibleTabs} activeId={active} onChange={(id) => switchTab(id as TabSection)} />
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-6">{renderTab()}</div>
    </div>
  );
}
