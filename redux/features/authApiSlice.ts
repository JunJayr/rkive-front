import { apiSlice } from '../services/apiSlice';

/** Build a query string from defined params (panel workspace listings). */
function panelQueryString(params?: Record<string, string | number | undefined>): string {
	const search = new URLSearchParams();
	Object.entries(params ?? {}).forEach(([key, value]) => {
		if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
	});
	const qs = search.toString();
	return qs ? `?${qs}` : '';
}

export interface FacultyWorkload {
  id: number;
  name: string;
  department: string;
  adviser: number;
  chair: number;
  member: number;
}

interface Faculty {
	facultyID: number;
	name: string;
	title?: string | null;
	department?: string | null;
	user_department?: string | null;
	user?: number | string | null;
	user_email?: string | null;
	user_name?: string | null;
}

export type AccountType =
  | 'student'
  | 'panel'
  | 'department_head'
  | 'dean'
  | 'admin';

/** Account types selectable in account-creation UIs. Dean accounts are
 * provisioned by an Admin through account administration; the type list
 * below is used only where a creation form offers a subset. */
export const ACCOUNT_TYPES: AccountType[] = [
  'student',
  'panel',
  'department_head',
  'admin',
];

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  student: 'Student',
  panel: 'Panel / Adviser',
  department_head: 'Department Head',
  dean: 'Dean',
  admin: 'Admin',
};

export function normalizeAccountType(value?: string | null): AccountType {
  const v = (value || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (v === 'panel' || v === 'faculty' || v === 'panelist' || v === 'adviser' || v === 'panel_adviser') return 'panel';
  if (v === 'user' || v === 'student') return 'student';
  if (v === 'headdept' || v === 'head_department' || v === 'department_head') return 'department_head';
  if (v === 'dean') return 'dean';
  // Former Superadmin accounts were consolidated into Admin.
  if (v === 'admin' || v === 'superadmin' || v === 'super_admin') return 'admin';
  return 'student';
}

export interface RoleAssignmentRecord {
  id?: number | null;
  role: AccountType;
  role_label?: string;
  assigned_at?: string | null;
  assigned_by?: string | null;
  expires_at?: string | null;
  revoked_at?: string | null;
  revoked_by?: string | null;
  expired_at?: string | null;
  is_active?: boolean;
  is_expired?: boolean;
  reason?: string;
}

export interface RoleSpecInput {
  role: AccountType;
  expires_at?: string | null;
}

interface User {
  userID: string;
  first_name: string;
  last_name: string;
  email: string;
  is_active: boolean;
  is_staff: boolean;
  is_superuser: boolean;
  is_dean: boolean;
  is_headdept: boolean;
  is_department_head?: boolean;
  department?: string;
  department_normalized?: string;
  is_faculty: boolean;
  is_student: boolean;
  account_type?: AccountType;
  role?: AccountType;
  roles?: AccountType[];
  role_details?: RoleAssignmentRecord[];
  permissions?: string[];
  role_label?: string;
  program_scope?: string[];
  role_needs_review?: boolean;
  is_admin?: boolean;
  is_panel?: boolean;
  is_superadmin?: boolean;
  is_research_admin?: boolean;
  can_manage_system?: boolean;
  can_administer_academics?: boolean;
}

interface ApplicationFormData {
  application_id?: number;
  proponents?: Proponent[];
  department: string;
  lead_researcher: string;
  lead_contactno: string;
  co_researcher1: string;
  co_researcher2: string;
  co_researcher3: string;
  co_researcher4: string;
  co_researcher5: string;
  research_title: string;
  datetime_defense: string;
  place_defense: string;
  adviser: number;
  panel_chair: number;
  panel1: number;
  panel2: number;
  panel3: number;
  documenter: string;
  [key: `co_researcher${number}`]: string;
  [key: `panel${number}`]: number;
}

export interface FacultyRosterEntry {
  department?: string;
  role: string;
  label: string;
  faculty_id: number;
  name: string;
  title?: string;
}

export interface RosterGroup {
  lead_researcher: string;
  proponents: {name: string; email?: string; student_number?: string; is_lead?: boolean}[];
  has_defenses: boolean;
  student_id: number;
  student: string;
  department: string;
  research_title: string;
  nomination_id: number | null;
  attempt: number;
  status: string;
  faculty_roster: FacultyRosterEntry[];
  declined: number[];
  can_transfer: boolean;
}

export interface PanelNominationInput {
  department?: string;
  research_title?: string;
  lead_researcher?: string;
  lead_contactno?: string;
  proponents?: Proponent[];
  faculty_roster?: FacultyRosterEntry[];
  form_data?: Record<string, unknown>;
  [key: string]: unknown;
}

async function signedPdfResponse(response: Response) {
  if (!response.ok) return response.json().catch(() => ({ error: 'PDF download failed.' }));
  const blob = await response.blob();
  if (blob.type !== 'application/pdf' || await blob.slice(0, 5).text() !== '%PDF-') {
    throw new Error('The server did not return a PDF.');
  }
  return blob;
}

export interface PanelNomination {
  signed_form_ready?: boolean;
  review_token?: string;
  student_email?: string;
  my_reviews?: PersonalReview[];
  my_approval?: boolean | null;
  nomination_id: number;
  id: number;
  panelID: number;
  stage: 'panel_nomination';
  stage_label: string;
  department: string;
  research_title: string;
  lead_researcher: string;
  lead_contactno: string;
  adviser_name?: string;
  proponents: Proponent[];
  faculty_roster: FacultyRosterEntry[];
  form_data: Record<string, unknown>;
  status: NominationStatus;
  status_label?: string;
  submission_history?: Array<{
    attempt: number; role: string; reviewer: string; decision: string; comments: string;
    decided_at: string; has_signature: boolean;
  }>;
  decision_reason: string;
  submitted_at?: string | null;
  approved_at?: string | null;
  adviser_approved_at?: string | null;
  adviser_approved_by?: string | null;
  department_head_approved_at?: string | null;
  department_head_approved_by?: string | null;
  permissions?: {
    can_review_as_head?: boolean;
    can_view: boolean;
    can_edit: boolean;
    can_submit: boolean;
  };
  attempt: number;
  created_at?: string | null;
  docx_file: string;
  pdf_file: string;
  submit_blockers: string[];
  reason: string;
  stage_gate: Pick<StageGate, 'stage' | 'satisfied' | 'missing' | 'message'>;
  panel_invitations?: Array<{
    assignment_id: number;
    faculty_id: number;
    name: string;
    position: string;
    position_label: string;
    response: 'pending' | 'accepted' | 'declined';
    response_reason?: string;
    responded_at?: string | null;
  }>;
  reviews?: Array<{ review_id: number; reviewer: string; status: string; comments: string; reviewed_at?: string | null }>;
  already_submitted?: boolean;
  seeded_application_id?: number | null;
  ready_for_department_head?: boolean;
  review_key?: string | null;
}

interface RepositoryManuscript {
  manuscriptID: number;
  title: string;
  description: string;
  authors: string[];
  adviser?: string | null;
  panel_members: string[];
  department?: string | null;
  program?: string | null;
  year_completed?: number | null;
  keywords: string[];
  category?: string | null;
  status: 'pending' | 'under_review' | 'revision_required' | 'approved' | 'rejected';
  visibility: 'public' | 'institution' | 'restricted';
  allow_download: boolean;
  approved_at?: string | null;
  published_at?: string | null;
  view_count?: number;
  download_count?: number;
  is_bookmarked?: boolean;
}

interface DocumentCount {
  generated_documents_count: number;
  manuscripts_count: number;
  research_groups?: number;
  pending_reviews?: number;
  completed_defenses?: number;
  published_manuscripts?: number;
  stages?: { panel_nomination?: number; concept?: number; proposal?: number; final_defense?: number; manuscript?: number };
}

interface AddUserResponse {
  message: string;
  userID: string;
  first_name: string;
  last_name: string;
  email: string;
}
  
export interface AddUserInput {
  first_name: string;
  last_name: string;
  email: string;
  password?: string;
  repassword?: string;
  account_type?: AccountType;
  roles?: RoleSpecInput[];
  department?: string;
  program_scope?: string[];
  is_active?: boolean;
  activation_required?: boolean;
}

export interface AccountImportRow {
  _row?: number;
  first_name?: string;
  last_name?: string;
  email?: string;
  account_type?: string;
  department?: string;
  program_scope?: string[] | string;
  is_active?: boolean | string;
  activation_required?: boolean | string;
  password?: string;
  role_label?: string;
  status: 'valid' | 'invalid' | 'success' | 'failed';
  errors: string[];
  userID?: number;
}

export interface AccountImportResult {
  rows: AccountImportRow[];
  summary: {
    total: number;
    valid?: number;
    invalid?: number;
    created?: number;
    failed?: number;
  };
  headers?: string[];
}

export interface AccountBulkDeleteResult {
  message: string;
  deleted: Array<{ userID: number; email: string }>;
  skipped: Array<{ userID: number | string; reason: string }>;
  counts: {
    requested: number;
    deleted: number;
    skipped: number;
  };
}

export interface AcademicEndorsement {
  id?: number;
  endorsed: boolean;
  comments: string;
  adviser?: string | null;
  reviewer?: string | null;
  decided_at?: string | null;
}

export interface RubricCriterionRecord {
  id: number;
  criterion_id: number;
  name: string;
  description?: string;
  max_score: string;
  order: number;
}

export interface RubricRecord {
  id: number;
  rubric_id: number;
  name: string;
  version: string;
  description?: string;
  is_active: boolean;
  criteria: RubricCriterionRecord[];
}

export interface RevisionItemRecord {
  id: number;
  item_id: number;
  application_id: number;
  requirement: string;
  student_addressed: boolean;
  student_note: string;
  student_addressed_at?: string | null;
  panel_verified: boolean;
  panel_note: string;
  panel_verified_at?: string | null;
}

/** GET/PATCH /profile/ — the signed-in user's own editable profile. */
export interface ProfileRecord {
  first_name: string;
  last_name: string;
  email: string;
  department: string;
  account_type: AccountType;
  role: AccountType;
  is_active: boolean;
  has_signature: boolean;
  panel_registration_eligibility?: PanelRegistrationEligibility;
}

export type WorkflowStage = 'panel_nomination' | 'concept' | 'proposal' | 'final' | 'manuscript';
/** Defense application statuses (backend ApplicationDefense.STATUS_CHOICES). */
export type ApplicationStatus =
  | 'draft' | 'submitted' | 'pending' | 'adviser_endorsed' | 'panel_review'
  | 'recommended' | 'approved' | 'rejected' | 'revision_required';
/** Panel nomination statuses (backend PanelApplication.STATUS_CHOICES). */
export type NominationStatus =
  | 'draft' | 'submitted' | 'pending' | 'adviser_approved' | 'panel_invited' | 'replacement_required'
  | 'approved' | 'rejected' | 'revision_required';
export type RegistrationStatus = 'draft' | 'submitted' | 'approved' | 'rejected' | 'revision_required';
export type RegistrationDecision = 'approved' | 'rejected' | 'revision_required';

export interface Proponent {
  name: string;
  email?: string;
  student_number?: string;
  user?: number | string | null;
}

export interface PanelAssignment {
  source?: 'adviser' | 'direct' | 'nomination' | 'roster';
  assignment_id: number;
  faculty_id: number;
  name: string;
  position: string;
  position_label: string;
  slot: number;
  response: 'pending' | 'accepted' | 'declined' | 'assigned';
  response_reason: string;
  responded_at?: string | null;
  is_active: boolean;
  is_correction: boolean;
  attempt: number;
  can_respond: boolean;
  superseded_by?: number | null;
  /** Stable per-reviewer key once this reviewer's history item is decided. */
  review_key?: string | null;
}

export interface ApprovalRecord {
  approval_id: number;
  faculty_id: number;
  panelist: string;
  status: 'pending' | 'approved' | 'rejected' | 'revision_required';
  comments: string;
  reason: string;
  decided_at?: string | null;
  attempt: number;
  has_signature: boolean;
  signature_url?: string;
}

export interface DefenseSchedule {
  group_key?: string;
  superseded?: boolean;
  confirmed_at?: string | null;
  scheduling_status_label: string;
  approval_status: string;
  approval_status_label: string;
  panel_chair: string;
  panel_members: string[];
  reschedule_reason?: string;
  can_reschedule?: boolean;
  can_authorize?: boolean;
  published: boolean;
  revision_number: number;
  schedule_id: number;
  application_id: number;
  stage: string;
  stage_label: string;
  research_title: string;
  lead_researcher: string;
  group: string;
  department?: string;
  panelists?: string[];
  adviser?: string;
  date: string;
  start_time: string;
  end_time: string | null;
  venue_or_link: string;
  status: 'proposed' | 'confirmed' | 'cancelled';
  attempt: number;
  conflicts: ScheduleConflict[];
}

export interface ScheduleConflict {
  stage_label: string;
  group: string;
  date: string;
  start_time: string;
  end_time: string | null;
  conflicting_panelists: string[];
  conflict_identifier: string;
}

export interface StageGate {
  stage: string;
  prerequisites: string[];
  completed: string[];
  satisfied: boolean;
  missing: string[];
  message: string;
}

export interface WorkflowApplication {
  adviser_name?: string;
  review_token?: string;
  student_email?: string;
  my_reviews?: PersonalReview[];
  application_id: number;
  id: number;
  stage: WorkflowStage;
  stage_label: string;
  department: string;
  research_title: string;
  lead_researcher: string;
  lead_contactno: string;
  proponents: Proponent[];
  form_data: Record<string, unknown>;
  faculty_roster: FacultyRosterEntry[];
  nomination_id?: number | null;
  roster_read_only: boolean;
  reason?: string;
  co_researcher1?: string;
  co_researcher2?: string;
  co_researcher3?: string;
  co_researcher4?: string;
  co_researcher5?: string;
  datetime_defense: string;
  place_defense: string;
  adviser?: string;
  documenter: string;
  adviser_id?: number | null;
  panel_chair_id?: number | null;
  panel1_id?: number | null;
  panel2_id?: number | null;
  panel3_id?: number | null;
  pdf_file: string;
  status: ApplicationStatus;
  decision_reason: string;
  submitted_at?: string | null;
  approved_at?: string | null;
  adviser_endorsed_at?: string | null;
  adviser_endorsed_by?: string | null;
  panel_review_completed_at?: string | null;
  dh_recommended_at?: string | null;
  dh_recommended_by?: string | null;
  dean_approved_at?: string | null;
  dean_approved_by?: string | null;
  has_final_signature?: boolean;
  attempt: number;
  panel_locked: boolean;
  created_at?: string | null;
  panel: PanelAssignment[];
  panel_history: PanelAssignment[];
  panel_readiness: {
    count: number;
    distinct_count: number;
    accepted: string[];
    pending: string[];
    declined: string[];
    all_accepted: boolean;
  };
  panel_confirmations: {
    count: number;
    accepted: string[];
    pending: string[];
    declined: string[];
    approved: string[];
    rejected: string[];
    all_accepted: boolean;
    all_approved: boolean;
  };
  stage_gate: StageGate;
  submit_blockers: string[];
  other_reviewers: [boolean, string];
  approvals?: ApprovalRecord[];
  approval_records?: ApprovalChainRecord[];
  reviews?: Array<{ review_id: number; reviewer: string; status: string; comments: string; reviewed_at?: string | null }>;
  scheduling_status_label?: string;
  approval_status_label?: string;
  schedule_history?: DefenseSchedule[];
  schedule?: DefenseSchedule | null;
  form_url: string;
  signed_form_ready?: boolean;
  signed_form_reason?: string;
  review_key?: string | null;
  approval_stage?: string;
  approval_stage_label?: string;
  stage_chain?: string[];
  responsibility?: string;
  action?: string;
  action_label?: string;
  permissions?: {
    can_view: boolean;
    can_edit: boolean;
    can_submit: boolean;
    can_assign_panels: boolean;
    can_recommend?: boolean;
    can_final_approve?: boolean;
  };
}

export interface WorkflowStatus {
  account_type: AccountType;
  can_manage_system: boolean;
  can_manage_settings: boolean;
  can_assign_panels: boolean;
  stages: Array<{
    key: WorkflowStage;
    label: string;
    requires: WorkflowStage[];
    available: boolean;
    prefill?: Pick<WorkflowApplication, 'research_title' | 'lead_researcher' | 'lead_contactno' | 'department' | 'proponents'> | null;
    status: string;
    status_label?: string | null;
    reason?: string;
    application_id?: number | null;
    nomination_id?: number | null;
  }>;
}

export interface PanelRegistrationEligibility {
  applicable: boolean;
  eligible: boolean;
  state: string;
  has_registration: boolean;
  registration_id?: number | null;
  registration_status?: RegistrationStatus | null;
  registration_source?: 'SELF_REGISTERED' | 'ADMIN_CREATED' | null;
  is_admin_created: boolean;
  requires_approval: boolean;
  decision_reason?: string;
  message: string;
}

export interface PanelInvitation extends PanelAssignment {
  review_token?: string;
  previous_attempt?: boolean;
  nomination_status?: NominationStatus | null;
  nomination_id?: number | null;
  can_respond: boolean;
  can_accept?: boolean;
  can_decline?: boolean;
  panel_eligibility?: PanelRegistrationEligibility;
  registration_approved?: boolean;
  is_history?: boolean;
  created_at?: string | null;
  application: {
    student_email?: string;
    application_id: number;
    stage: WorkflowStage;
    stage_label?: string;
    research_title: string;
    lead_researcher: string;
    proponents?: Proponent[];
    adviser_name?: string;
    department: string;
    status: ApplicationStatus;
    attempt: number;
    submitted_at?: string | null;
  };
}

export interface NotificationItem {
  notification_id: number;
  category: string;
  title: string;
  message: string;
  link: string;
  metadata: Record<string, unknown>;
  is_read: boolean;
  created_at?: string | null;
}

export interface DepartmentRecord {
  department_id: number;
  name: string;
  code: string;
}

export interface OfficialTemplateRecord {
  code: string;
  name: string;
  form_number: string;
  revision: string;
  effective_date?: string | null;
  file?: string | null;
  is_active: boolean;
  updated_at?: string | null;
}

/** One DefenseApprovalRecord entry: adviser endorsement, Department Head
 * recommendation, or Dean final approval/return for an attempt. */
export interface ApprovalChainRecord {
  record_id: number;
  actor?: string | null;
  actor_name?: string;
  role: string;
  action:
    | 'adviser_endorsed' | 'adviser_returned'
    | 'dh_recommended' | 'dh_returned'
    | 'dean_approved' | 'dean_returned'
    | string;
  attempt: number;
  comments: string;
  has_signature: boolean;
  created_at?: string | null;
}

export interface StudentProponentRecord {
  proponent_id: number;
  name: string;
  email: string;
  student_number?: string;
  is_lead: boolean;
  order: number;
}

/** GET/POST /registration/student/ — serialize_student_registration(). */
export interface StudentRegistration {
  review_token?: string;
  my_review?: boolean;
  my_reviews?: PersonalReview[];
  user_id?: number;
  email?: string;
  first_name?: string;
  last_name?: string;
  status: RegistrationStatus;
  department: string;
  submitted_at?: string | null;
  approved_at?: string | null;
  reason: string;
  adviser_id?: number | null;
  adviser_name: string;
  proponents: StudentProponentRecord[];
  legacy_exempt?: boolean;
  attempts?: number;
  review_key?: string | null;
}

/** One proponent as stored on a pending (pre-account) registration. */
export interface PendingProponent {
  name: string;
  email?: string;
  student_number?: string;
  is_lead?: boolean;
}

/** Public adviser option — GET /registration/public/advisers/. */
export interface PublicAdviserOption {
  faculty_id: number;
  name: string;
  title?: string;
  department?: string;
}

/** Pre-account registration application — serialize_pending_registration().
 * No UserAccount exists for these records until approval. */
export interface PendingRegistrationRecord {
  review_token?: string;
  my_review?: boolean;
  my_reviews?: PersonalReview[];
  pending_id: number;
  id?: number;
  kind: 'student' | 'panel';
  status: RegistrationStatus;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string;
  department: string;
  adviser_id?: number | null;
  adviser_name?: string;
  proponents: PendingProponent[];
  proponent_count?: number;
  has_signature?: boolean;
  signature_url?: string | null;
  submitted_at?: string | null;
  reviewed_at?: string | null;
  reviewed_by_id?: number | null;
  decision_reason?: string;
  reason?: string;
  attempts?: number;
  created_user_id?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
  review_key?: string | null;
}

/** GET/POST /registration/panel/ — serialize_panel_registration(). */
export interface PanelRegistrationRecord {
  registration_id: number;
  user_id: number;
  full_name: string;
  email: string;
  department: string;
  status: RegistrationStatus;
  registration_source?: 'SELF_REGISTERED' | 'ADMIN_CREATED';
  effective_status?: string;
  eligible?: boolean;
  is_admin_created?: boolean;
  requires_approval?: boolean;
  eligibility_message?: string;
  submitted_at?: string | null;
  reviewed_at?: string | null;
  decision_reason: string;
  has_signature: boolean;
  signature_url?: string | null;
  review_key?: string | null;
}

/** Shared server-pagination envelope (panel workspace listings). */
export interface PagedEnvelope<T> {
  results: T[];
  count: number;
  page: number;
  page_size: number;
  total_pages: number;
  has_next: boolean;
  has_previous: boolean;
}

export interface PanelListParams {
  period?: string;
  facultyId?: string;
  q?: string;
  page?: number;
  page_size?: number;
  full?: string;
  department?: string;
  stage?: string;
  status?: string;
  role?: string;
  position?: string;
  response?: string;
  sort?: string;
  tab?: string;
  category?: string;
  from?: string;
  to?: string;
}

export type ReviewCounts = Record<'registrations' | 'nominations' | 'concept' | 'proposal' | 'final', number>;
export type PersonalReview = { decision: string; reason: string; date: string; attempt?: number };


export interface PanelRegistrationReconciliationReport {
  dry_run: boolean;
  summary: {
    would_create: number;
    created: number;
    already_registered: number;
    skipped: number;
    ambiguous: number;
  };
  candidates: Array<{
    user_id: number;
    email: string;
    department: string;
    faculty_id?: number | null;
    evidence_log_id?: number;
    registration_id?: number;
  }>;
  skipped: Array<{ user_id: number; email: string; reason: string; pending_id?: number }>;
  ambiguous: Array<{ user_id: number; email: string; reason: string }>;
}

export interface PanelNextDefense {
  schedule_id: number;
  date: string | null;
  start_time: string | null;
  end_time: string | null;
  venue_or_link: string;
  status: string;
  stage?: string;
}

export interface PanelStudentStats {
  active_advisees: number;
  panel_assignments: number;
  total_students: number;
  active_research_groups: number;
  students_with_upcoming_defenses: number;
  completed_defenses: number;
}

/** One row of GET /panel/students/ (assigned student / research group). */
export interface PanelStudentRow {
  application_id: number | null;
  id: number | string;
  nomination_id?: number | null;
  research_title: string;
  lead_researcher: string;
  student: {
    user_id: number | null;
    name: string;
    email: string;
    student_number: string;
    department: string;
  };
  department: string;
  stage: string;
  stage_label: string;
  status: string;
  group_members: string[];
  proponent_count: number;
  my_role: string;
  my_role_label: string;
  position: string;
  position_label: string;
  next_defense: PanelNextDefense | null;
  submitted_at?: string | null;
  created_at?: string | null;
  registration_status?: string;
}

export type PanelStudentsEnvelope = PagedEnvelope<PanelStudentRow> & {
  faculty?: FacultyWorkload;
  stats: PanelStudentStats;
};

/** GET /panel/students/{id}/ — dedicated student detail sections. */
export interface PanelStudentDetail {
  can_edit_names: boolean;
  defense_history: Array<{ has_revisions: boolean; panel_count: number; panel_approved: number } &
    Pick<WorkflowApplication, 'schedule_history' | 'application_id' | 'stage_label' | 'status' | 'approval_status_label' |
      'schedule' | 'attempt' | 'approval_records' | 'approvals' | 'created_at' | 'submitted_at' | 'approved_at'>>;
  application: WorkflowApplication;
  student: {
    user_id: number | null;
    name: string;
    first_name: string;
    last_name: string;
    email: string;
    student_number: string;
    department: string;
    registration_status: string;
    registration_department: string;
    registered_at?: string | null;
  };
  research: {
    research_title: string;
    lead_researcher: string;
    lead_contactno: string;
    department: string;
    stage: string;
    stage_label: string;
    status: string;
    attempt: number;
    submitted_at?: string | null;
    approved_at?: string | null;
    decision_reason: string;
    datetime_defense: string;
    place_defense: string;
    documenter: string;
  };
  proponents: Array<{
    name: string;
    email: string;
    student_number: string;
    is_lead: boolean;
    user_id?: number | string | null;
  }>;
  group_members: Array<{ user_id: number; name: string; email: string }>;
  my_role: string;
  my_role_label: string;
  position_label: string;
  schedules: DefenseSchedule[];
  documents: Array<{ label: string; file_name: string; has_file: boolean }>;
  nomination_id?: number | null;
}

export interface PanelEvaluationPendingRow {
  student_email?: string;
  application_id: number;
  research_title: string;
  lead_researcher: string;
  proponents?: Proponent[];
  adviser_name?: string;
  department: string;
  stage: string;
  stage_label: string;
  status: string;
  attempt: number;
  position_label: string;
  next_defense: PanelNextDefense | null;
  submitted_at?: string | null;
  review_key?: string | null;
  approval_stage?: string;
  approval_stage_label?: string;
  responsibility?: string;
  action?: string;
  action_label?: string;
}

export interface PanelEvaluationCompletedRow {
  review_token?: string;
  student_email?: string;
  status: string;
  evaluation_id: number;
  application_id: number | null;
  research_title: string;
  lead_researcher: string;
  proponents?: Proponent[];
  adviser_name?: string;
  department: string;
  stage: string;
  stage_label: string;
  decision: string;
  reason: string;
  comments: string;
  has_signature: boolean;
  attempt: number;
  submitted_at?: string | null;
  decided_at?: string | null;
  created_at?: string | null;
  review_key?: string | null;
  approval_stage?: string;
  approval_stage_label?: string;
  responsibility?: string;
  action?: string;
  action_label?: string;
}

export type PanelEvaluationsEnvelope =
  | (PagedEnvelope<PanelEvaluationPendingRow> & { tab: 'pending' })
  | (PagedEnvelope<PanelEvaluationCompletedRow> & { tab: 'completed' });

export type PanelNotificationsEnvelope = PagedEnvelope<NotificationItem> & { unread_count: number };

export interface ScheduleInput {
  date: string;
  start_time: string;
  end_time?: string | null;
  venue_or_link: string;
  schedule_id?: number;
}

export interface AcademicPeriod {
  id: number;
  year: number;
  semester: string;
  start: string;
  end: string;
  current: boolean;
}

export interface Venue {
  id: number;
  name: string;
  capacity: number;
  active: boolean;
  busy: boolean;
}

export interface TimeBlock {
  id: number;
  venue: number | null;
  date: string;
  start_time: string;
  end_time: string;
}

const authApiSlice = apiSlice.injectEndpoints({
	overrideExisting: true,
	endpoints: (builder) => ({
	  retrieveUser: builder.query<User, void>({
		query: () => '/users/me/',
	  }),
	  getUserRole: builder.mutation<
		{
		  account_type?: AccountType;
		  role?: AccountType;
		  roles?: AccountType[];
		  permissions?: string[];
		  role_assignments?: RoleAssignmentRecord[];
		  program_scope?: string[];
		  is_admin?: boolean;
		  is_panel?: boolean;
		  is_superadmin?: boolean;
		  is_research_admin?: boolean;
		  is_superuser: boolean;
		  is_staff: boolean;
		  is_active: boolean;
		  is_dean: boolean;
		  is_headdept: boolean;
		  is_department_head?: boolean;
		  is_faculty: boolean;
		  is_student: boolean;
		  faculty_id?: number | null;
		  department?: string;
		  department_normalized?: string;
		  can_manage_system?: boolean;
		  can_administer_academics?: boolean;
		  can_manage_settings?: boolean;
		  can_create_accounts?: boolean;
		  can_manage_accounts?: boolean;
		  can_import_accounts?: boolean;
		  can_assign_panels?: boolean;
		},
		Record<string, never>
	  >({
		query: () => ({
		  url: '/user-role/',
		  method: 'GET',
		}),
	  }),
	  logout: builder.mutation({
		query: () => ({
		  url: '/logout/',
		  method: 'POST',
		}),
	  }),
	  
	  getFaculty: builder.query<Faculty[], void>({
		query: () => '/faculty/',
	  }),
	  getAdminFaculty: builder.query<Faculty[], void>({
		query: () => '/faculty/manage/',
	  }),
	  createFaculty: builder.mutation<Faculty, Partial<Faculty>>({
		query: (body) => ({ url: '/faculty/manage/', method: 'POST', body }),
	  }),
	  updateFaculty: builder.mutation<Faculty, { facultyID: number; data: Partial<Faculty> }>({
		query: ({ facultyID, data }) => ({ url: `/faculty/manage/${facultyID}/`, method: 'PATCH', body: data }),
	  }),
	  deleteFaculty: builder.mutation<{ message: string }, number>({
		query: (facultyID) => ({ url: `/faculty/manage/${facultyID}/`, method: 'DELETE' }),
	  }),
	  
	  // Forms Upload: Application and Panel Form
	  applicationGenerate: builder.mutation<string, ApplicationFormData>({
		query: (formData) => ({
		  url: '/application-docx/',
		  method: 'POST',
		  body: formData,
		  responseHandler: (response) => response.blob(), 
		}),
		transformResponse: (responseBlob: Blob) => {
		  return URL.createObjectURL(responseBlob);
		},
	  }),
	  proposalGenerate: builder.mutation<string, ApplicationFormData>({
		query: (formData) => ({
		  url: '/proposal-application-docx/',
		  method: 'POST',
		  body: formData,
		  responseHandler: (response) => response.blob(),
		}),
		transformResponse: (responseBlob: Blob) => {
		  return URL.createObjectURL(responseBlob);
		},
	  }),
	  finalGenerate: builder.mutation<string, ApplicationFormData>({
		query: (formData) => ({
		  url: '/final-application-docx/',
		  method: 'POST',
		  body: formData,
		  responseHandler: (response) => response.blob(),
		}),
		transformResponse: (responseBlob: Blob) => {
		  return URL.createObjectURL(responseBlob);
		},
	  }),
	  panelGenerate: builder.mutation<Blob, PanelNominationInput & { nomination_id?: number | null; submit?: boolean }>({
		query: (formData) => ({
		  url: '/panel-docx/',
		  method: 'POST',
		  body: formData,
		  responseHandler: signedPdfResponse,
		}),
	  }),

	  adminUpdateApplicationTemplate: builder.mutation<Blob, { rev?: string; date?: string }>({
		query: (body) => ({
		  url: '/defense-application-admin/',
		  method: 'POST',
		  body,
		  responseHandler: async (response) => await response.blob(),
		}),
	  }),
	  adminUpdatePanelTemplate: builder.mutation<Blob, { rev?: string; date?: string }>({
		query: (body) => ({
		  url: '/defense-panel-admin/',
		  method: 'POST',
		  body,
		  responseHandler: async (response) => await response.blob(),
		}),
	  }),

	  // Manuscript Submission API
	  manuscriptSubmission: builder.mutation({
		query: (formData: FormData) => ({
		  url: '/manuscripts/',
		  method: 'POST',
		  body: formData,
		}),
	  }),
	  // Retrieve Manuscripts API
	  searchManuscripts: builder.query<
		RepositoryManuscript[] | { results: RepositoryManuscript[]; count: number; page: number; page_size: number; total_pages: number; has_next: boolean; has_previous: boolean },
		string | Record<string, string | number | undefined | null>
	  >({
		// Approved, visibility-filtered records only. Supports q, department, program, year, keyword, author, sort, page/page_size.
		query: (arg) => {
		  if (typeof arg === 'string') {
			return `/repository/manuscripts/${arg ? `?q=${encodeURIComponent(arg)}` : ''}`;
		  }
		  const params = new URLSearchParams();
		  Object.entries(arg || {}).forEach(([k, v]) => {
			if (v !== undefined && v !== null && String(v).trim() !== '') params.set(k, String(v));
		  });
		  const qs = params.toString();
		  return `/repository/manuscripts/${qs ? `?${qs}` : ''}`;
		},
	  }),

	  getRepositoryManuscript: builder.query<RepositoryManuscript, number | string>({
		query: (manuscriptID) => `/repository/manuscripts/${manuscriptID}/`,
	  }),

	  getRelatedManuscripts: builder.query<RepositoryManuscript[], number | string>({
		query: (manuscriptID) => `/repository/manuscripts/${manuscriptID}/related/`,
	  }),

	  getBookmarks: builder.query<RepositoryManuscript[], void>({
		query: () => '/repository/bookmarks/',
	  }),
	  addBookmark: builder.mutation<{ bookmarked: boolean }, number | string>({
		query: (manuscriptID) => ({
		  url: '/repository/bookmarks/',
		  method: 'POST',
		  body: { manuscriptID },
		}),
	  }),
	  removeBookmark: builder.mutation<{ bookmarked: boolean }, number | string>({
		query: (manuscriptID) => ({
		  url: `/repository/bookmarks/${manuscriptID}/`,
		  method: 'DELETE',
		}),
	  }),

	  getFacultyQueue: builder.query<any, void>({
		query: () => '/panel/queue/',
	  }),
	  reviewFacultyApplication: builder.mutation<
		{ message: string; status: string; committee_decision?: boolean; completeness?: any },
		{ type: string; id: number | string; status: 'approved' | 'rejected' | 'revision_required'; comments?: string; committee_decision?: boolean }
	  >({
		query: (body) => ({
		  url: '/panel/review/',
		  method: 'POST',
		  body,
		}),
	  }),

	  // Manuscript review decision (approve / reject / revision required)
	  getAdminManuscripts: builder.query<any[], { status?: string; q?: string; period?: string } | void>({
		query: (arg) => {
		  const params = new URLSearchParams();
          if (arg?.period) params.set('period', arg.period);
		  if (arg && arg.status) params.set('status', arg.status);
		  if (arg && arg.q) params.set('q', arg.q);
		  const qs = params.toString();
		  return `/manuscripts/manage/${qs ? `?${qs}` : ''}`;
		},
	  }),
	  reviewManuscript: builder.mutation<
		{ message: string; manuscriptID: number; status: string },
		{ manuscriptID: number | string; status: 'approved' | 'rejected' | 'revision_required'; comments?: string }
	  >({
		query: ({ manuscriptID, status, comments }) => ({
		  url: `/manuscripts/${manuscriptID}/review/`,
		  method: 'POST',
		  body: { status, comments },
		}),
	  }),
  
	  // Retrieve Stats for Admin
	  getDocumentCount: builder.query<DocumentCount, string | void>({
		query: period => `/document-count/${period ? panelQueryString({ period }) : ''}`,
        providesTags: ['Workflow'],
	  }),
	  listFiles: builder.query<{ generated_documents_files: string[]; manuscripts_files: string[] }, void>({
		query: () => '/list-files/',
	  }),
	  getAuditLogs: builder.query<any[], { action?: string; target_id?: string; limit?: number } | void>({
		query: (arg) => {
		  const params = new URLSearchParams();
		  if (arg && arg.action) params.set('action', arg.action);
		  if (arg && arg.target_id) params.set('target_id', arg.target_id);
		  if (arg && arg.limit) params.set('limit', String(arg.limit));
		  const qs = params.toString();
		  return `/audit-logs/${qs ? `?${qs}` : ''}`;
		},
	  }),

	  listUsers: builder.query<User[], {
	    search?: string;
	    role?: AccountType;
	    department?: string;
	    program?: string;
	    status?: 'active' | 'inactive';
	  } | void>({
		query: (arg) => {
		  const params = new URLSearchParams();
		  if (arg?.search) params.set('search', arg.search);
		  if (arg?.role) params.set('role', arg.role);
		  if (arg?.department) params.set('department', arg.department);
		  if (arg?.program) params.set('program', arg.program);
		  if (arg?.status) params.set('status', arg.status);
		  const qs = params.toString();
		  return `/list-users/${qs ? `?${qs}` : ''}`;
		},
		providesTags: ['Accounts'],
	  }),
  
	  assignUserRole: builder.mutation<{ message: string; userID: string; roles: AccountType[]; role_assignments: RoleAssignmentRecord[] }, { userID: string; role: AccountType; expires_at?: string | null; reason?: string }>({
		query: ({ userID, ...body }) => ({
		  url: `/list-users/${userID}/roles/`,
		  method: 'POST',
		  body,
		}),
		invalidatesTags: ['Accounts'],
	  }),
	  revokeUserRole: builder.mutation<{ message: string; userID: string; roles: AccountType[]; role_assignments: RoleAssignmentRecord[] }, { userID: string; role: AccountType; reason?: string }>({
		query: ({ userID, ...body }) => ({
		  url: `/list-users/${userID}/roles/`,
		  method: 'DELETE',
		  body,
		}),
		invalidatesTags: ['Accounts'],
	  }),
	  addUser: builder.mutation<AddUserResponse, AddUserInput>({
		query: (body) => ({
		  url: '/list-users/',
		  method: 'POST',
		  body,
		}),
		invalidatesTags: ['Accounts'],
	  }),
  
	  updateUser: builder.mutation<User, { userID: string; userData: Partial<User> }>({
		query: ({ userID, userData }) => ({
		  url: `/list-users/${userID}/`,
		  method: 'PUT',
		  body: userData,
		}),
		invalidatesTags: ['Accounts'],
	  }),
  
	  deleteUser: builder.mutation<{ message: string }, string>({
		query: (userID) => ({
		  url: `/list-users/${userID}/`,
		  method: 'DELETE',
		}),
		invalidatesTags: ['Accounts'],
	  }),

	  sendAccountActivation: builder.mutation<{ message: string }, string>({
		query: (userID) => ({
		  url: `/list-users/${userID}/send-activation/`,
		  method: 'POST',
		  body: {},
		}),
	  }),

	  bulkDeleteAccounts: builder.mutation<AccountBulkDeleteResult, string[]>({
		query: (userIDs) => ({
		  url: '/accounts/bulk-delete/',
		  method: 'POST',
		  body: { userIDs },
		}),
		invalidatesTags: ['Accounts'],
	  }),

	  // --- Dedicated Academic Operations / account management -------------
	  getAccountTemplate: builder.query<Blob, void>({
		query: () => ({
		  url: '/account-template/',
		  responseHandler: (response: Response) => response.blob(),
		}),
	  }),
	  previewAccountImport: builder.mutation<AccountImportResult, FormData>({
		query: (body) => ({ url: '/accounts/import/', method: 'POST', body }),
	  }),
	  importAccounts: builder.mutation<
	    AccountImportResult,
	    FormData | { action: 'commit'; rows: Array<Partial<AccountImportRow>> }
	  >({
		query: (body) => ({ url: '/accounts/import/', method: 'POST', body }),
		invalidatesTags: ['Accounts'],
	  }),

	  // --- Academic responsibilities --------------------------------------
	  getEndorsement: builder.query<AcademicEndorsement | null, number>({
		query: (applicationID) => `/academic/applications/${applicationID}/endorsement/`,
		providesTags: ['Academic', 'Workflow'],
	  }),
	  setEndorsement: builder.mutation<AcademicEndorsement, {
	    applicationID: number;
	    endorsed: boolean;
	    signature_consent: boolean;
	    attempt?: number;
	    schedule?: ScheduleInput;
	    comments?: string;
	  }>({
		query: ({ applicationID, ...body }) => ({
		  url: `/academic/applications/${applicationID}/endorsement/`,
		  method: 'POST',
		  body,
		}),
		invalidatesTags: ['Academic', 'Workflow'],
	  }),
	  getRubrics: builder.query<RubricRecord[], void>({
		query: () => '/academic/rubrics/',
		providesTags: ['Academic'],
	  }),
	  createRubric: builder.mutation<RubricRecord, {
	    name: string;
	    version?: string;
	    description?: string;
	    is_active?: boolean;
	    criteria: Array<{ name: string; description?: string; max_score?: number | string }>;
	  }>({
		query: (body) => ({ url: '/academic/rubrics/', method: 'POST', body }),
		invalidatesTags: ['Academic'],
	  }),
	  getRevisionItems: builder.query<RevisionItemRecord[], number>({
		query: (applicationID) => `/academic/applications/${applicationID}/revisions/`,
		providesTags: ['Academic'],
	  }),
	  createRevisionItem: builder.mutation<RevisionItemRecord, {
	    applicationID: number;
	    requirement: string;
	    note?: string;
	    approval_id?: number;
	  }>({
		query: ({ applicationID, ...body }) => ({
		  url: `/academic/applications/${applicationID}/revisions/`,
		  method: 'POST',
		  body,
		}),
		invalidatesTags: ['Academic'],
	  }),
	  actOnRevisionItem: builder.mutation<RevisionItemRecord, {
	    applicationID: number;
	    itemID: number;
	    action: 'addressed' | 'verify';
	    note?: string;
	  }>({
		query: ({ applicationID, itemID, action, note }) => ({
		  url: `/academic/applications/${applicationID}/revisions/${itemID}/${action}/`,
		  method: 'POST',
		  body: { note },
		}),
		invalidatesTags: ['Academic'],
	  }),
	  // --- Stateful defense workflow -------------------------------------
	  getUserProfile: builder.query<any, void>({
		query: () => '/user-role/',
	  }),
	  // --- Centralized profile + signature (one per user, all workflows) --
	  getProfile: builder.query<ProfileRecord, void>({
		query: () => '/profile/',
	}),
	  updateProfile: builder.mutation<ProfileRecord, Partial<Pick<ProfileRecord, 'first_name' | 'last_name' | 'email' | 'department'>>>({
		query: (body) => ({ url: '/profile/', method: 'PATCH', body }),
	}),
	  uploadProfileSignature: builder.mutation<ProfileRecord, FormData>({
		query: (body) => ({ url: '/profile/signature/', method: 'POST', body }),
	  }),
	  deleteProfileSignature: builder.mutation<ProfileRecord, void>({
		query: () => ({ url: '/profile/signature/', method: 'DELETE' }),
	  }),
	  getProfileSignatureImage: builder.query<Blob, void>({
		query: () => ({ url: '/profile/signature/image/', responseHandler: (response: Response) => response.blob() }),
	  }),
	  getWorkflowStatus: builder.query<WorkflowStatus, void>({
		query: () => '/workflow/status/',
		providesTags: ['Workflow'],
	  }),
	  getRosterGroups: builder.query<RosterGroup[], number | void>({
		query: student => student ? `/panel/rosters/?student_id=${student}` : '/panel/rosters/',
		providesTags: ['Workflow', 'Registrations'],
	  }),
	  updateRoster: builder.mutation<RosterGroup, Pick<RosterGroup, 'student_id' | 'nomination_id' | 'attempt'> & {
		previous_ids: number[];
		faculty_roster: { role: string; faculty_id: number }[];
		reason: string;
	  }>({
		query: body => ({ url: '/panel/rosters/', method: 'PUT', body }),
		invalidatesTags: ['Workflow', 'Notifications'],
	  }),
	  getPanelNominations: builder.query<PanelNomination[], { scope?: 'mine' | 'department' | 'adviser' } | void>({
		query: (arg) => {
		  const params = new URLSearchParams();
		  if (arg?.scope) params.set('scope', arg.scope);
		  const qs = params.toString();
		  return `/panel-nominations/${qs ? `?${qs}` : ''}`;
		},
		providesTags: ['Workflow'],
	  }),
	  getPanelNomination: builder.query<PanelNomination, number>({
		query: (nominationID) => `/panel-nominations/${nominationID}/`,
		providesTags: ['Workflow'],
	  }),
	  createPanelNomination: builder.mutation<PanelNomination, PanelNominationInput & { submit?: boolean }>({
		query: (body) => ({ url: '/panel-nominations/', method: 'POST', body }),
		invalidatesTags: ['Workflow'],
	  }),
	  updatePanelNomination: builder.mutation<PanelNomination, { nomination_id: number; data: PanelNominationInput }>({
		query: ({ nomination_id, data }) => ({ url: `/panel-nominations/${nomination_id}/`, method: 'PATCH', body: data }),
		invalidatesTags: ['Workflow'],
	  }),
	  submitPanelNomination: builder.mutation<PanelNomination, { nomination_id: number }>({
		query: ({ nomination_id, ...body }) => ({ url: `/panel-nominations/${nomination_id}/submit/`, method: 'POST', body }),
		invalidatesTags: ['Workflow', 'Notifications'],
	  }),
	  revisePanelNomination: builder.mutation<PanelNomination, number>({
		query: (nomination_id) => ({ url: `/panel-nominations/${nomination_id}/revise/`, method: 'POST', body: {} }),
		invalidatesTags: ['Workflow', 'Notifications'],
	  }),
	  // Exact nomination sequence: student submit -> adviser review ->
	  // invitations -> panelist responses -> Department Head final review.
	  reviewNominationAsAdviser: builder.mutation<PanelNomination, {
	    signature_consent: boolean;
	    nomination_id: number;
	    attempt?: number;
	    decision: RegistrationDecision;
	    comments?: string;
	  }>({
		query: ({ nomination_id, ...body }) => ({ url: `/panel-nominations/${nomination_id}/adviser-review/`, method: 'POST', body }),
		invalidatesTags: ['Workflow', 'Notifications'],
	  }),
	  reviewNominationAsDepartmentHead: builder.mutation<PanelNomination, {
	    signature_consent: boolean;
	    nomination_id: number;
	    attempt?: number;
	    decision: RegistrationDecision;
	    comments?: string;
	  }>({
		query: ({ nomination_id, ...body }) => ({ url: `/panel-nominations/${nomination_id}/department-head-review/`, method: 'POST', body }),
		invalidatesTags: ['Workflow', 'Notifications'],
	  }),

	  // --- Academic registration (separate from login-account activation) --
	  getStudentRegistration: builder.query<StudentRegistration, void>({
		query: () => '/registration/student/',
		providesTags: ['Registrations', 'Workflow'],
	  }),
	  getDepartmentStudentMonitor: builder.query<Array<{
	    key: string; name: string; adviser: string; status: string; submitted_at: string;
	  }>, void>({
		query: () => '/registration/student/?scope=department',
		providesTags: ['Registrations'],
	  }),
	  getAssignedStudentRegistrations: builder.query<StudentRegistration[], void>({
		query: () => '/registration/student/?scope=assigned',
		providesTags: ['Registrations'],
	  }),
	  submitStudentRegistration: builder.mutation<StudentRegistration, {
	    department: string;
	    adviser_id: number;
	    proponents: Proponent[];
	  }>({
		query: (body) => ({ url: '/registration/student/', method: 'POST', body }),
		invalidatesTags: ['Registrations', 'Workflow'],
	  }),
	  reviewStudentRegistration: builder.mutation<StudentRegistration, {
	    user_id: number;
	    decision: RegistrationDecision;
	    reason?: string;
	  }>({
		query: ({ user_id, ...body }) => ({ url: `/registration/student/${user_id}/review/`, method: 'POST', body }),
		invalidatesTags: ['Registrations', 'Workflow', 'Notifications'],
	  }),

	  // --- Panel member registration (Department Head approval required) ---
	  getPanelRegistration: builder.query<PanelRegistrationRecord | null, void>({
		query: () => '/registration/panel/',
		providesTags: ['Registrations'],
	  }),
	  getDepartmentPanelRegistrations: builder.query<PanelRegistrationRecord[], void>({
		query: () => '/registration/panel/?scope=department',
		providesTags: ['Registrations'],
	  }),
	  submitPanelRegistration: builder.mutation<PanelRegistrationRecord, FormData>({
		query: (body) => ({ url: '/registration/panel/', method: 'POST', body }),
		invalidatesTags: ['Registrations', 'Workflow'],
	  }),
	  reviewPanelRegistration: builder.mutation<PanelRegistrationRecord, {
	    registration_id: number;
	    decision: RegistrationDecision;
	    reason?: string;
	  }>({
		query: ({ registration_id, ...body }) => ({ url: `/registration/panel/${registration_id}/review/`, method: 'POST', body }),
		invalidatesTags: ['Registrations', 'Workflow', 'Notifications'],
	  }),
	  getPanelRegistrationSignature: builder.query<Blob, number>({
		query: (registrationID) => ({
		  url: `/registration/panel/${registrationID}/signature/`,
		  responseHandler: (response: Response) => response.blob(),
		}),
	  }),

	  // --- Pre-account pending registrations (public, approval-gated) ---
	  // New student/panel applicants submit here before any UserAccount
	  // exists. Accounts are created only on Adviser / Department Head
	  // approval (backend review endpoints below).
	  getPublicDepartments: builder.query<DepartmentRecord[], void>({
		query: () => '/registration/public/departments/',
	  }),
	  getPublicAdvisers: builder.query<PublicAdviserOption[], void>({
		query: () => '/registration/public/advisers/',
	  }),
	  getPendingStudentQueue: builder.query<PendingRegistrationRecord[], void>({
		query: () => '/registration/public/student/queue/',
		providesTags: ['Registrations'],
	  }),
	  reviewPendingStudentRegistration: builder.mutation<PendingRegistrationRecord, {
	    pending_id: number;
	    decision: RegistrationDecision;
	    reason?: string;
	  }>({
		query: ({ pending_id, ...body }) => ({ url: `/registration/public/student/${pending_id}/review/`, method: 'POST', body }),
		invalidatesTags: ['Registrations', 'Notifications'],
	  }),
	  getPendingPanelQueue: builder.query<PendingRegistrationRecord[], void>({
		query: () => '/registration/public/panel/queue/',
		providesTags: ['Registrations'],
	  }),
	  reviewPendingPanelRegistration: builder.mutation<PendingRegistrationRecord, {
	    pending_id: number;
	    decision: RegistrationDecision;
	    reason?: string;
	  }>({
		query: ({ pending_id, ...body }) => ({ url: `/registration/public/panel/${pending_id}/review/`, method: 'POST', body }),
		invalidatesTags: ['Registrations', 'Notifications'],
	  }),
	  getPendingPanelSignature: builder.query<Blob, number>({
		query: (pendingID) => ({
		  url: `/registration/public/panel/${pendingID}/signature/`,
		  responseHandler: (response: Response) => response.blob(),
		}),
	  }),

	  // --- Panel workspace (assigned students / assignments / evaluations) ---
	  getPanelStudents: builder.query<PanelStudentsEnvelope, PanelListParams | void>({
        query: (params) => {
          const { facultyId, ...filters } = params || {};
          const url = facultyId ? `/faculty/workload/${encodeURIComponent(facultyId)}/` : '/panel/students/';
          return url + panelQueryString(filters);
        },
		providesTags: ['Workflow', 'Registrations'],
	  }),
      getDirectoryGroup: builder.query<{ faculty_name: string; detail: PanelStudentDetail }, { facultyId: string; id: string }>({
        query: ({ facultyId, id }) => `/faculty/workload/${encodeURIComponent(facultyId)}/${encodeURIComponent(id)}/`,
        providesTags: ['Workflow', 'Registrations'],
      }),
	  getPanelStudentDetail: builder.query<PanelStudentDetail, number>({
		query: (applicationID) => `/panel/students/${applicationID}/`,
		providesTags: ['Workflow'],
	  }),
      updateProponents: builder.mutation<void, { id: number; attempt: number; names: string[]; previous_names: string[] }>({
        query: ({ id, ...body }) => ({ url: `/panel/students/${id}/`, method: 'PATCH', body }),
        invalidatesTags: ['Workflow', 'Notifications'],
      }),
	  getPanelEvaluations: builder.query<PanelEvaluationsEnvelope, PanelListParams | void>({
		query: (params) => `/panel/evaluations/${panelQueryString(params as Record<string, string | number | undefined> | undefined)}`,
		providesTags: ['Workflow'],
	  }),
	  getNotificationPage: builder.query<PanelNotificationsEnvelope, PanelListParams | void>({
		query: (params) => `/notifications/${panelQueryString({ page: 1, ...(params as Record<string, string | number | undefined> | undefined) })}`,
		providesTags: ['Notifications'],
	  }),
	  markAllNotificationsRead: builder.mutation<{ message: string; updated: number }, void>({
		query: () => ({ url: '/notifications/read-all/', method: 'POST', body: {} }),
		invalidatesTags: ['Notifications'],
	  }),
	  changePassword: builder.mutation<unknown, { current_password: string; new_password: string; re_new_password: string }>({
		query: (body) => ({ url: '/users/set_password/', method: 'POST', body }),
	  }),

	  getApplications: builder.query<WorkflowApplication[], { period?: string; stage?: WorkflowStage; scope?: 'mine' | 'department' | 'all' | 'endorsements' } | void>({
		query: (arg) => {
		  const params = new URLSearchParams();
          if (arg?.period) params.set('period', arg.period);
		  if (arg?.stage) params.set('stage', arg.stage);
		  if (arg?.scope) params.set('scope', arg.scope);
		  const qs = params.toString();
		  return `/applications/${qs ? `?${qs}` : ''}`;
		},
		providesTags: ['Workflow'],
	  }),
	  getApplication: builder.query<WorkflowApplication, number>({
		query: (applicationID) => `/applications/${applicationID}/`,
		providesTags: ['Workflow'],
	  }),
	  createApplication: builder.mutation<WorkflowApplication, Partial<WorkflowApplication> & { stage: WorkflowStage }>({
		query: (body) => ({ url: '/applications/', method: 'POST', body }),
		invalidatesTags: ['Workflow'],
	  }),
	  updateApplication: builder.mutation<WorkflowApplication, { applicationID: number; data: Partial<WorkflowApplication> }>({
		query: ({ applicationID, data }) => ({ url: `/applications/${applicationID}/`, method: 'PATCH', body: data }),
		invalidatesTags: ['Workflow'],
	  }),
	  submitApplication: builder.mutation<WorkflowApplication, number>({
		query: (applicationID) => ({ url: `/applications/${applicationID}/submit/`, method: 'POST', body: {} }),
		invalidatesTags: ['Workflow'],
	  }),
	  reviseApplication: builder.mutation<WorkflowApplication, number>({
		query: (applicationID) => ({ url: `/applications/${applicationID}/revise/`, method: 'POST', body: {} }),
		invalidatesTags: ['Workflow'],
	  }),

	  // Defense approval chain: adviser endorsement -> panel review ->
	  // Department Head recommendation -> Dean final approval. Only the Dean
	  // final-approval step sets status 'approved'.
	  endorseApplication: builder.mutation<WorkflowApplication, {
	    signature_consent: boolean;
	    applicationID: number;
	    attempt?: number;
	    stage: string;
        schedule?: ScheduleInput;
        endorsed: boolean;
	    comments?: string;
	  }>({
		query: ({ applicationID, ...body }) => ({ url: `/applications/${applicationID}/endorse/`, method: 'POST', body }),
		invalidatesTags: ['Workflow', 'Notifications'],
	  }),
	  recommendApplication: builder.mutation<WorkflowApplication, {
	    signature_consent: boolean;
	    applicationID: number;
	    attempt?: number;
	    approved: boolean;
	    comments?: string;
	  }>({
		query: ({ applicationID, ...body }) => ({ url: `/applications/${applicationID}/recommend/`, method: 'POST', body }),
		invalidatesTags: ['Workflow', 'Notifications'],
	  }),
	  deanFinalApproveApplication: builder.mutation<WorkflowApplication, {
	    signature_consent: boolean;
	    applicationID: number;
	    attempt?: number;
	    approved: boolean;
	    comments?: string;
	  }>({
		query: ({ applicationID, attempt, approved, comments, signature_consent }) => {
		  const body = new FormData();
		  if (attempt != null) body.append('attempt', String(attempt));
		  body.append('approved', String(approved));
		  if (comments) body.append('comments', comments);
		  body.append('signature_consent', String(signature_consent));
		  return { url: `/applications/${applicationID}/final-approve/`, method: 'POST', body };
		},
		invalidatesTags: ['Workflow', 'Notifications'],
	  }),

	  getPanelAssignments: builder.query<{
	    application_id: number;
	    panel: PanelAssignment[];
	    panel_history: PanelAssignment[];
	    panel_locked: boolean;
	    panel_readiness: WorkflowApplication['panel_readiness'];
	    permissions: WorkflowApplication['permissions'];
	  }, number>({
		query: (applicationID) => `/applications/${applicationID}/panel/`,
		providesTags: ['Workflow'],
	  }),
	  assignPanelist: builder.mutation<any, { applicationID: number; faculty_id: number; position: string; reason?: string; replace_assignment_id?: number; correction?: boolean }>({
		query: ({ applicationID, ...body }) => ({ url: `/applications/${applicationID}/panel/`, method: 'POST', body }),
		invalidatesTags: ['Workflow'],
	  }),
	  removePanelist: builder.mutation<any, { applicationID: number; assignmentID: number; reason?: string }>({
		query: ({ applicationID, assignmentID, reason }) => ({
		  url: `/applications/${applicationID}/panel/${assignmentID}/`,
		  method: 'DELETE',
		  ...(reason ? { body: { reason } } : {}),
		}),
		invalidatesTags: ['Workflow'],
	  }),
	  replaceApplicationAssignment: builder.mutation<any, { applicationID: number; assignmentID: number; faculty_id: number; reason: string }>({
		query: ({ applicationID, assignmentID, ...body }) => ({ url: `/applications/${applicationID}/panel/${assignmentID}/replace/`, method: 'POST', body }),
		invalidatesTags: ['Workflow'],
	  }),
	  replaceNominationAssignment: builder.mutation<any, { nominationID: number; role: string; faculty_id: number; reason: string }>({
		query: ({ nominationID, ...body }) => ({ url: `/panel-nominations/${nominationID}/replace/`, method: 'POST', body }),
		invalidatesTags: ['Workflow'],
	  }),
	  unlockPanelCorrection: builder.mutation<WorkflowApplication, number>({
		query: (applicationID) => ({ url: `/applications/${applicationID}/panel/unlock-correction/`, method: 'POST', body: {} }),
		invalidatesTags: ['Workflow'],
	  }),
	  getPanelInvitations: builder.query<PanelInvitation[], { include_history?: boolean } | void>({
		query: (arg) => `/panel/invitations/${arg?.include_history ? '?include_history=1' : ''}`,
		providesTags: ['Workflow'],
	  }),
	  getReviewVisibility: builder.query<Record<string, 'archive' | 'delete'>, void>({
		query: () => '/review-visibility/',
		keepUnusedDataFor: 0,
	  }),
	  setReviewVisibility: builder.mutation<Record<string, 'archive' | 'delete'>, {
		token: string; action: 'archive' | 'restore' | 'delete';
	  }>({
		query: body => ({ url: '/review-visibility/', method: 'POST', body }),
		async onQueryStarted(_, { dispatch, queryFulfilled }) {
		  try {
			const { data } = await queryFulfilled;
			dispatch(authApiSlice.util.updateQueryData('getReviewVisibility', undefined, () => data));
		  } catch { /* The row menu displays the error. */ }
		},
	  }),
	  getReviewDocument: builder.query<Blob | { text: string }, { path: string; preview: boolean }>({
		query: ({ path, preview }) => ({
		  url: `/review-document/${path}/${preview ? '?preview=1' : ''}`,
		  responseHandler: (res: Response) => res.headers.get('content-type')?.includes('application/json') ? res.json() : res.blob(),
		}),
		keepUnusedDataFor: 0,
	  }),
	  remindAdviser: builder.mutation<{ message: string }, { id: number; attempt: number }>({
		query: ({ id, attempt }) => ({ url: `/applications/${id}/remind-adviser/`, method: 'POST', body: { attempt } }),
	  }),
	  getFacultyWorkload: builder.query<FacultyWorkload[], string | void>({
		query: period => `/faculty/workload/${period ? panelQueryString({ period }) : ''}`,
		providesTags: ['Workflow', 'Accounts'],
	  }),
	  getReviewQueueCounts: builder.query<ReviewCounts, void>({
		query: () => '/review-queue-counts/',
		providesTags: ['Workflow', 'Registrations'],
	  }),
	  getPanelRegistrationReconciliation: builder.query<PanelRegistrationReconciliationReport, void>({
		query: () => '/panel-registrations/reconcile/',
	  }),
	  applyPanelRegistrationReconciliation: builder.mutation<PanelRegistrationReconciliationReport, { user_ids?: number[] } | void>({
		query: (body) => ({
		  url: '/panel-registrations/reconcile/',
		  method: 'POST',
		  body: { apply: true, ...(body || {}) },
		}),
		invalidatesTags: ['Accounts'],
	  }),
	  respondAssignment: builder.mutation<any, { assignmentID: number; signature_consent: boolean; decision: 'accept' | 'decline'; reason?: string }>({
		query: ({ assignmentID, ...body }) => ({ url: `/panel/assignments/${assignmentID}/respond/`, method: 'POST', body }),
		invalidatesTags: ['Workflow', 'Notifications'],
	  }),
	  decideApplication: builder.mutation<any, {
	    signature_consent: boolean;
	    applicationID: number;
	    attempt?: number;
	    decision: 'approve' | 'reject' | 'revision';
	    reason?: string;
	    comments?: string;
	  }>({
		query: ({ applicationID, attempt, decision, signature_consent, reason, comments }) => {
		  const body = new FormData();
		  if (attempt != null) body.append('attempt', String(attempt));
		  body.append('signature_consent', String(signature_consent));
		  if (reason) body.append('reason', reason);
		  if (comments) body.append('comments', comments);
		  return { url: `/applications/${applicationID}/${decision}/`, method: 'POST', body };
		},
		invalidatesTags: ['Workflow'],
	  }),
	  getSignedForm: builder.query<Blob, number>({
		query: (applicationID) => ({
		  url: `/applications/${applicationID}/form/`,
		  responseHandler: signedPdfResponse,
		}),
	  }),
	  getApprovalSignature: builder.query<Blob, number>({
		query: (approvalID) => ({
		  url: `/panel/approvals/${approvalID}/signature/`,
		  responseHandler: (response: Response) => response.blob(),
		}),
	  }),
	  // Protected signature downloads (backend enforces application visibility).
	  getFinalApprovalSignature: builder.query<Blob, number>({
		query: (applicationID) => ({
		  url: `/applications/${applicationID}/final-signature/`,
		  responseHandler: (response: Response) => response.blob(),
		}),
	  }),
	  getApprovalRecordSignature: builder.query<Blob, { applicationID: number; recordID: number }>({
		query: ({ applicationID, recordID }) => ({
		  url: `/applications/${applicationID}/approval-records/${recordID}/signature/`,
		  responseHandler: (response: Response) => response.blob(),
		}),
	  }),
	  getApplicationSchedule: builder.query<DefenseSchedule | null, number>({
		query: (applicationID) => `/applications/${applicationID}/schedule/`,
		providesTags: ['Workflow'],
	  }),
	  checkSchedule: builder.mutation<{ conflicts: string[] }, { applicationID: number; schedule: ScheduleInput }>({
        query: ({ applicationID, schedule }) => ({ url: `/applications/${applicationID}/schedule/`, method: 'POST', body: { schedule, check_only: true } }),
      }),
      reschedule: builder.mutation<DefenseSchedule, {
        applicationID: number; attempt: number; schedule_id: number; reason: string; schedule: ScheduleInput;
      }>({
        query: ({ applicationID, ...body }) => ({ url: `/applications/${applicationID}/schedule/reschedule/`, method: 'POST', body }),
        invalidatesTags: ['Workflow', 'Notifications'],
      }),
      authorizeReissue: builder.mutation<DefenseSchedule, number>({
        query: id => ({ url: `/schedules/${id}/confirm/`, method: 'POST', body: { authorize_reissue: true } }),
        invalidatesTags: ['Workflow'],
      }),
      getVenues: builder.query<Venue[], { date: string; start_time: string; end_time?: string; application?: number } | void>({
        query: params => `/staff/venues/${params ? panelQueryString(params) : ''}`,
        providesTags: ['Workflow'],
      }),
      saveVenue: builder.mutation<{ id: number }, { name: string; capacity: number } | { id: number; capacity?: number; active?: boolean }>({
        query: body => ({ url: 'id' in body ? `/staff/venues/${body.id}/` : '/staff/venues/', method: 'POST', body }),
        invalidatesTags: ['Workflow'],
      }),
      getBlocks: builder.query<TimeBlock[], void>({
        query: () => '/staff/blocks/',
        providesTags: ['Workflow'],
      }),
      addBlock: builder.mutation<{ id: number }, Omit<TimeBlock, 'id' | 'venue'> & { venue?: number }>({
        query: body => ({ url: '/staff/blocks/', method: 'POST', body }),
        invalidatesTags: ['Workflow'],
      }),
      removeBlock: builder.mutation<void, number>({
        query: id => ({ url: `/staff/blocks/${id}/`, method: 'DELETE' }),
        invalidatesTags: ['Workflow'],
      }),
      getPeriods: builder.query<AcademicPeriod[], void>({
        query: () => '/staff/periods/',
        providesTags: ['Workflow'],
      }),
      savePeriod: builder.mutation<AcademicPeriod, Omit<AcademicPeriod, 'id' | 'current'> & { id?: number }>({
        query: ({ id, ...body }) => ({ url: id ? `/staff/periods/${id}/` : '/staff/periods/', method: 'POST', body }),
        invalidatesTags: ['Workflow'],
      }),
      getStaffCalendar: builder.query<DefenseSchedule[], { scope: string; from?: string; to?: string; period?: string }>({
        query: params => `/staff/calendar/${panelQueryString(params)}`,
        providesTags: ['Workflow'],
      }),
      getPanelSchedules: builder.query<DefenseSchedule[], PanelListParams | void>({
		query: (params) => `/panel/schedule/${panelQueryString(params as Record<string, string | number | undefined> | undefined)}`,
		providesTags: ['Workflow'],
	  }),
	  getMyGroups: builder.query<any, { q?: string; stage?: string; advisingPage?: number; panelistPage?: number; pageSize?: number } | void>({
		query: (arg) => {
		  const params = new URLSearchParams();
		  if (arg?.q) params.set('q', arg.q);
		  if (arg?.stage) params.set('stage', arg.stage);
		  if (arg?.advisingPage) params.set('advising_page', String(arg.advisingPage));
		  if (arg?.panelistPage) params.set('panelist_page', String(arg.panelistPage));
		  if (arg?.pageSize) params.set('page_size', String(arg.pageSize));
		  const qs = params.toString();
		  return `/panel/my-groups/${qs ? `?${qs}` : ''}`;
		},
		providesTags: ['Workflow'],
	  }),
	  getNotifications: builder.query<NotificationItem[], void>({
		query: () => '/notifications/',
		providesTags: ['Notifications'],
	  }),
	  markNotificationRead: builder.mutation<{ message: string }, number>({
		query: (notificationID) => ({ url: `/notifications/${notificationID}/read/`, method: 'POST', body: {} }),
		invalidatesTags: ['Notifications'],
	  }),
	  dismissNotification: builder.mutation<{ message: string }, number>({
		query: (notificationID) => ({ url: `/notifications/${notificationID}/dismiss/`, method: 'POST', body: {} }),
		invalidatesTags: ['Notifications'],
	  }),
	  clearNotifications: builder.mutation<{ message: string; updated: number }, void>({
		query: () => ({ url: '/notifications/clear/', method: 'POST', body: {} }),
		invalidatesTags: ['Notifications'],
	  }),

	  getDepartments: builder.query<DepartmentRecord[], void>({
		query: () => '/departments/',
		providesTags: ['Workflow'],
	  }),
	  createDepartment: builder.mutation<DepartmentRecord, { name: string; code?: string }>({
		query: (body) => ({ url: '/departments/', method: 'POST', body }),
		invalidatesTags: ['Workflow'],
	  }),
	  updateDepartment: builder.mutation<DepartmentRecord, { departmentID: number; data: Partial<DepartmentRecord> }>({
		query: ({ departmentID, data }) => ({ url: `/departments/${departmentID}/`, method: 'PATCH', body: data }),
		invalidatesTags: ['Workflow'],
	  }),
	  deleteDepartment: builder.mutation<{ message: string }, number>({
		query: (departmentID) => ({ url: `/departments/${departmentID}/`, method: 'DELETE' }),
		invalidatesTags: ['Workflow'],
	  }),
	  getSystemSettings: builder.query<Record<string, string>, void>({
		query: () => '/settings/',
		providesTags: ['Workflow'],
	  }),
	  updateSystemSettings: builder.mutation<Record<string, string>, Record<string, string>>({
		query: (body) => ({ url: '/settings/', method: 'PUT', body }),
		invalidatesTags: ['Workflow'],
	  }),
	  getOfficialTemplates: builder.query<OfficialTemplateRecord[], void>({
		query: () => '/settings/templates/',
		providesTags: ['Workflow'],
	  }),
	  updateOfficialTemplate: builder.mutation<any, { code: string; data: FormData }>({
		query: ({ code, data }) => ({ url: `/settings/templates/${code}/`, method: 'PATCH', body: data }),
		invalidatesTags: ['Workflow'],
	  }),
	}),
  })
  
  export const {
	useRetrieveUserQuery,
	useGetUserRoleMutation,
	useLogoutMutation,
	
	useGetFacultyQuery,
	useGetAdminFacultyQuery,
	useCreateFacultyMutation,
	useUpdateFacultyMutation,
	useDeleteFacultyMutation,
	useApplicationGenerateMutation,
	useProposalGenerateMutation,
	useFinalGenerateMutation,
	usePanelGenerateMutation,
	useAdminUpdateApplicationTemplateMutation,
	useAdminUpdatePanelTemplateMutation,

	useManuscriptSubmissionMutation,
	useSearchManuscriptsQuery,
	useGetRepositoryManuscriptQuery,
	useGetRelatedManuscriptsQuery,
	useGetBookmarksQuery,
	useAddBookmarkMutation,
	useRemoveBookmarkMutation,
	useGetFacultyQueueQuery,
	useReviewFacultyApplicationMutation,
	useGetAdminManuscriptsQuery,
	useReviewManuscriptMutation,
  
	useGetDocumentCountQuery,
	useListFilesQuery,
	useGetAuditLogsQuery,
	useListUsersQuery,
	useAddUserMutation,
	useAssignUserRoleMutation,
	useRevokeUserRoleMutation,
	useUpdateUserMutation,
	useDeleteUserMutation,
	useSendAccountActivationMutation,
	useBulkDeleteAccountsMutation,
	useGetAccountTemplateQuery,
	useLazyGetAccountTemplateQuery,
	usePreviewAccountImportMutation,
	useImportAccountsMutation,
	useGetEndorsementQuery,
	useSetEndorsementMutation,
	useGetRubricsQuery,
	useCreateRubricMutation,
	useGetRevisionItemsQuery,
	useCreateRevisionItemMutation,
	useActOnRevisionItemMutation,
	useGetUserProfileQuery,
	useGetProfileQuery,
	useUpdateProfileMutation,
	useUploadProfileSignatureMutation,
	useDeleteProfileSignatureMutation,
	useLazyGetProfileSignatureImageQuery,
	useGetWorkflowStatusQuery,
	useGetPanelNominationsQuery,
	useGetRosterGroupsQuery,
	useUpdateRosterMutation,
	useGetPanelNominationQuery,
	useCreatePanelNominationMutation,
	useUpdatePanelNominationMutation,
	useSubmitPanelNominationMutation,
	useRevisePanelNominationMutation,
	useReviewNominationAsAdviserMutation,
	useReviewNominationAsDepartmentHeadMutation,
	useGetStudentRegistrationQuery,
	useGetAssignedStudentRegistrationsQuery,
	useGetDepartmentStudentMonitorQuery,
	useSubmitStudentRegistrationMutation,
	useReviewStudentRegistrationMutation,
	useGetPanelRegistrationQuery,
	useGetDepartmentPanelRegistrationsQuery,
	useSubmitPanelRegistrationMutation,
	useReviewPanelRegistrationMutation,
	useLazyGetPanelRegistrationSignatureQuery,
	useGetPublicDepartmentsQuery,
	useGetPublicAdvisersQuery,
	useGetPendingStudentQueueQuery,
	useReviewPendingStudentRegistrationMutation,
	useGetPendingPanelQueueQuery,
	useReviewPendingPanelRegistrationMutation,
	useLazyGetPendingPanelSignatureQuery,
	useGetPanelStudentsQuery,
	useGetPanelStudentDetailQuery,
    useGetDirectoryGroupQuery,
    useUpdateProponentsMutation,
	useGetPanelEvaluationsQuery,
	useGetNotificationPageQuery,
	useMarkAllNotificationsReadMutation,
	useDismissNotificationMutation,
	useClearNotificationsMutation,
	useChangePasswordMutation,
	useGetApplicationsQuery,
	useGetApplicationQuery,
	useCreateApplicationMutation,
	useUpdateApplicationMutation,
	useSubmitApplicationMutation,
	useReviseApplicationMutation,
	useEndorseApplicationMutation,
	useRecommendApplicationMutation,
	useDeanFinalApproveApplicationMutation,
	useLazyGetApprovalSignatureQuery,
	useLazyGetFinalApprovalSignatureQuery,
	useLazyGetApprovalRecordSignatureQuery,
	useGetPanelAssignmentsQuery,
	useAssignPanelistMutation,
	useRemovePanelistMutation,
	useReplaceApplicationAssignmentMutation,
	useReplaceNominationAssignmentMutation,
	useUnlockPanelCorrectionMutation,
	useGetPanelInvitationsQuery,
	useGetReviewQueueCountsQuery,
	useGetFacultyWorkloadQuery,
	useRemindAdviserMutation,
	useGetReviewVisibilityQuery,
	useSetReviewVisibilityMutation,
	useLazyGetReviewDocumentQuery,
	useGetPanelRegistrationReconciliationQuery,
	useApplyPanelRegistrationReconciliationMutation,
	useRespondAssignmentMutation,
	useDecideApplicationMutation,
	useGetSignedFormQuery,
	useLazyGetSignedFormQuery,
	useGetApplicationScheduleQuery,
	useCheckScheduleMutation,
	useRescheduleMutation,
	useAuthorizeReissueMutation,
	useGetPanelSchedulesQuery,
    useGetStaffCalendarQuery,
    useGetPeriodsQuery, useSavePeriodMutation,
    useGetVenuesQuery, useSaveVenueMutation, useGetBlocksQuery, useAddBlockMutation, useRemoveBlockMutation,
	useGetMyGroupsQuery,
	useGetNotificationsQuery,
	useMarkNotificationReadMutation,
	useGetDepartmentsQuery,
	useCreateDepartmentMutation,
	useUpdateDepartmentMutation,
	useDeleteDepartmentMutation,
	useGetSystemSettingsQuery,
	useUpdateSystemSettingsMutation,
	useGetOfficialTemplatesQuery,
	useUpdateOfficialTemplateMutation,
  } = authApiSlice;
