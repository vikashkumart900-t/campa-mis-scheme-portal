export const proposalSteps = [
  {
    id: "basicInfo",
    label: "Basic Info",
    fields: [
      "schemeName",
      "organizationName",
      "officerName",
      "designation",
      "email",
      "mobile",
      "aadhaarNumber",
      "dateOfProposal",
      "expectedCompletionDate",
      "proposedFinancialOutlay",
      "schemeDuration",
      "objectivesFunding.hasStateComponents",
      "objectivesFunding.stateBoardAgreement",
      "objectivesFunding.hasOtherFundingAgency",
      "objectivesFunding.stateAgreementDocument",
      "objectivesFunding.otherFundingAgencyDocument"
    ]
  },
  {
    id: "objectivesFunding",
    label: "Objectives & Deliverables",
    fields: []
  },
  { id: "deliverables", label: "Deliverables", fields: [] },
  {
    id: "evaluationResearch",
    label: "Evaluation & Research",
    fields: [
      "evaluationResearch.monitoringAnnually",
      "evaluationResearch.midtermEvaluation",
      "evaluationResearch.researchAspects"
    ]
  },
  {
    id: "documentsEmployment",
    label: "Documents & Employment",
    fields: []
  },
  {
    id: "techExitDeclaration",
    label: "Tech, Exit & Declaration",
    fields: [
      "techExitDeclaration.technologyIntervention",
      "techExitDeclaration.exitProtocol",
      "techExitDeclaration.declaration1",
      "techExitDeclaration.declaration2"
    ]
  },
  { id: "installment", label: "Bank Details", fields: [] },
  { id: "componentActivity", label: "Component & Activities", fields: [] },
  { id: "reviewSubmission", label: "Review & Final Submission", fields: ["reviewSubmission.declarationAccepted"] }
];