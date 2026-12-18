import { registerApplicantAdmissionPaths } from "./applicant/admissions.ts";
import { registerAcademicYearsPaths } from "./admin/academic-years.ts";
import { registerAdmissionPaths } from "./admin/admissions.ts";
import { registerImpersonationPaths } from "./admin/impersonations.ts";
import { registerInstitutionPaths } from "./admin/institution.ts";
import { registerProgramsPaths } from "./admin/programs.ts";
import { registerSectionsPaths } from "./admin/sections.ts";
import { registerSubjectPaths } from "./admin/subjects.ts";
import { registerTeachingPaths } from "./admin/teaching.ts";
import { registerAdminUserPaths } from "./admin/users.ts";
import { registerAuthPaths } from "./auth/index.ts";
import { registerHealthPath } from "./health.ts";
import { registerPublicAdmissionPaths } from "./public/admissions.ts";
import { registerStudentAssignmentPaths } from "./student/assignments.ts";
import { registerTeacherAssignmentPaths } from "./teacher/assignments.ts";
import { registerTeacherGradingPaths } from "./teacher/grading.ts";

export function registerPaths() {
  registerHealthPath();
  registerAuthPaths();
  registerAdminUserPaths();
  registerImpersonationPaths();
  registerInstitutionPaths();
  registerAcademicYearsPaths();
  registerProgramsPaths();
  registerSubjectPaths();
  registerSectionsPaths();
  registerTeachingPaths();
  registerAdmissionPaths();
  registerPublicAdmissionPaths();
  registerApplicantAdmissionPaths();
  registerTeacherAssignmentPaths();
  registerTeacherGradingPaths();
  registerStudentAssignmentPaths();
}
