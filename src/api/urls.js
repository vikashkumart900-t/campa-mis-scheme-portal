const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || "/api/v1").replace(/\/+$/, "");
const campaApiBaseUrl = `${apiBaseUrl}/campa`;
const afterLoginBaseUrl = `${apiBaseUrl}/mis`;

export const apiUrls = {
  activeSchemes: `${campaApiBaseUrl}/active-schemes`,
  schemeDetails: (schemeId) => `${campaApiBaseUrl}/${encodeURIComponent(schemeId)}/details`,
  roles: `${campaApiBaseUrl}/getAllRoles`,
  programDivisionOrganizations: `${campaApiBaseUrl}/program-division-organizations`,
  states: `${campaApiBaseUrl}/states`,
  registrationDropdownMetadata: `${campaApiBaseUrl}/dropdown-metadata`,
  //post apis
  createScheme: `${afterLoginBaseUrl}/createScheme`,
  bulkSendEmail: `${afterLoginBaseUrl}/bulk-send-email`,
  registrationDistricts: (stateCode) => `${campaApiBaseUrl}/districts/${encodeURIComponent(stateCode)}`,
  misObjectives: (schemeId) => `${afterLoginBaseUrl}/objective-details/${encodeURIComponent(schemeId)}`,
  misDeliverables: (schemeId) => `${afterLoginBaseUrl}/${encodeURIComponent(schemeId)}/deliverables`,
  misEvaluationResearch: (schemeId) => `${afterLoginBaseUrl}/${encodeURIComponent(schemeId)}/evaluation-research`,
  misTechExit: (schemeId) => `${afterLoginBaseUrl}/${encodeURIComponent(schemeId)}/tech-exit`,
  misBankDetails: (schemeId) => `${afterLoginBaseUrl}/${encodeURIComponent(schemeId)}/bank-details`,
  stateApo: (stateId) => `${afterLoginBaseUrl}/state-apo/${encodeURIComponent(stateId)}`,
  proposedCentralApo: (schemeId) => `${afterLoginBaseUrl}/proposed-central-apo/${encodeURIComponent(schemeId)}`,
  proposedStateApo: (schemeId) => `${afterLoginBaseUrl}/proposed-state-apo/${encodeURIComponent(schemeId)}`,
  fetchProposedCentralApo: (schemeId) => `${afterLoginBaseUrl}/fetch-proposed-central-apo/${encodeURIComponent(schemeId)}`,
  fetchProposedStateApo: (schemeId) => `${afterLoginBaseUrl}/fetch-proposed-state-apo/${encodeURIComponent(schemeId)}`,
  centralApo: (schemeId, organizationId) => `${afterLoginBaseUrl}/central-apo/${encodeURIComponent(schemeId)}/${encodeURIComponent(organizationId)}`,
  centralApoDecision: (schemeId, organizationId) => `${afterLoginBaseUrl}/central-apo/decision/${encodeURIComponent(schemeId)}/${encodeURIComponent(organizationId)}`,
  centralApoPdf: (schemeId, organizationId) => `${afterLoginBaseUrl}/central-apo-pdf/${encodeURIComponent(schemeId)}/${encodeURIComponent(organizationId)}`,
  fetchCentralApo: (schemeId, organizationId) => `${afterLoginBaseUrl}/fetch-central-apo/${encodeURIComponent(schemeId)}/${encodeURIComponent(organizationId)}`,
  fetchCentralApoListing: (schemeId, organizationId) => `${afterLoginBaseUrl}/fetch-central-apo-listing/${encodeURIComponent(schemeId)}/${encodeURIComponent(organizationId)}`,
  fetchStateApo: (schemeId, officeId) => `${afterLoginBaseUrl}/fetch-state-apo/${encodeURIComponent(schemeId)}/${encodeURIComponent(officeId)}`,
  misGeneratePdf: (schemeId) => `${afterLoginBaseUrl}/${encodeURIComponent(schemeId)}/generate-pdf`,
  misFinalDocuments: (schemeId) => `${afterLoginBaseUrl}/final-documents/${encodeURIComponent(schemeId)}`,
  misEcGbDecision: (schemeId) => `${afterLoginBaseUrl}/ec-gb-decision/${encodeURIComponent(schemeId)}`,
  //registerStateHod: `${afterLoginBaseUrl}/register-stateHod`,
  updateRoleStatus: `${afterLoginBaseUrl}/updateRoleStatus`,
  nodalOfficer: `${afterLoginBaseUrl}/basic-info`,
  //get apis
  basicInfo: (schemeId) => `${afterLoginBaseUrl}/basic-info/${encodeURIComponent(schemeId)}`,
  fetchStateApoSummary: (schemeId) => `${afterLoginBaseUrl}/fetch-dfo-apo-listing/${encodeURIComponent(schemeId)}`,
  objectives: (schemeId) => `${afterLoginBaseUrl}/objectives/${encodeURIComponent(schemeId)}`,
  deliverables: (schemeId) => `${afterLoginBaseUrl}/deliverables/${encodeURIComponent(schemeId)}`,
  evaluationResearch: (schemeId) => `${afterLoginBaseUrl}/evaluation-research/${encodeURIComponent(schemeId)}`,
  techExit: (schemeId) => `${afterLoginBaseUrl}/tech-exit/${encodeURIComponent(schemeId)}`,
  documentDetails: (schemeId) => `${afterLoginBaseUrl}/document-details/${encodeURIComponent(schemeId)}`,
  bankDetails: (schemeId) => `${afterLoginBaseUrl}/bank-details/${encodeURIComponent(schemeId)}`,
  finalDocuments: (schemeId) => `${afterLoginBaseUrl}/final-documents/${encodeURIComponent(schemeId)}`,
  ecDecision: (schemeId) => `${afterLoginBaseUrl}/ec-decision/${encodeURIComponent(schemeId)}`,
  gbDecision: (schemeId) => `${afterLoginBaseUrl}/gb-decision/${encodeURIComponent(schemeId)}`,
  stateHodStatus: (schemeId) => `${afterLoginBaseUrl}/state/hod-status/${encodeURIComponent(schemeId)}`,
  nominatedStates: (schemeId) => `${afterLoginBaseUrl}/fetch-nominated-states/${encodeURIComponent(schemeId)}`,
  fetchCwlwDfoListing: (schemeId) => `${afterLoginBaseUrl}/fetch-cwlw-listing/${encodeURIComponent(schemeId)}`,///////
  cwlwDecision: `${afterLoginBaseUrl}/state/apo/decision`,
  fetchPdCampaDfoListing: (schemeId) => `${afterLoginBaseUrl}/fetch-pd-campa-listing/${encodeURIComponent(schemeId)}`,
  apoPdf: (schemeId, officeId) => `${afterLoginBaseUrl}/apo-pdf/${encodeURIComponent(schemeId)}/${encodeURIComponent(officeId)}`,
  getListingProposalById: (schemeId) => `${afterLoginBaseUrl}/getListingProposalById/${encodeURIComponent(schemeId)}`,
  schemeRoleStatusById: (schemeId) => `${afterLoginBaseUrl}/schemeRoleStatusByID/${encodeURIComponent(schemeId)}`,
  userAccounts: (roleCode) => `${afterLoginBaseUrl}/user-accounts?roleCodes=${encodeURIComponent(roleCode)}`, // patch api activate-deactivate user account on user management page
  userAccountStatus: `${afterLoginBaseUrl}/user-account-status`, //get api for user listing on user management page
  ///////////////////////////////////////
  register: `${campaApiBaseUrl}/register`,
  forgotPassword: `${campaApiBaseUrl}/forgot-password`,
  verifyResetOtp: `${campaApiBaseUrl}/verify-reset-otp`,
  resetPassword: `${campaApiBaseUrl}/reset-password`,
  misLogout: `${afterLoginBaseUrl}/logout`,
  misLogin: `${campaApiBaseUrl}/mis/login`,
  pariveshLogin: `${campaApiBaseUrl}/parivesh/login`,
  //stateHodLogin: `${campaApiBaseUrl}/login-stateHod`
};
