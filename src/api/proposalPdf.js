import { apiUrls } from "./urls";

async function fetchPdf(url, schemeId, officeId) {
  const selectedSchemeId = Number(schemeId);
  if (!Number.isSafeInteger(selectedSchemeId) || selectedSchemeId <= 0) {
    throw new Error("The selected scheme is missing a valid scheme ID.");
  }

  if (officeId !== undefined) {
    const selectedOfficeId = Number(officeId);
    if (!Number.isSafeInteger(selectedOfficeId) || selectedOfficeId <= 0) {
      throw new Error("The selected APO is missing a valid office ID.");
    }
  }

  const accessToken = sessionStorage.getItem("campaJwt")?.trim();
  if (!accessToken || accessToken.toLowerCase() === "authenticated") {
    throw new Error("Your session is missing an access token. Please sign in again.");
  }

  const authorization = /^Bearer\s/i.test(accessToken) ? accessToken : `Bearer ${accessToken}`;
  const response = await fetch(url(selectedSchemeId, officeId), {
    headers: { Authorization: authorization }
  });

  if (!response.ok) {
    const responseText = await response.text();
    throw new Error(responseText || `Unable to generate PDF (status ${response.status}).`);
  }

  const blob = await response.blob();
  if (!blob.size) {
    throw new Error("The PDF service returned an empty file.");
  }
  return blob;
}

export async function fetchProposalPdf(schemeId) {
  return fetchPdf(apiUrls.misGeneratePdf, schemeId);
}

export async function fetchApoPdf(schemeId, officeId) {
  return fetchPdf(apiUrls.apoPdf, schemeId, officeId);
}

export async function fetchCentralApoPdf(schemeId, organizationId) {
  return fetchPdf(apiUrls.centralApoPdf, schemeId, organizationId);
}

async function openPdfPreview(loadPdf) {
  const previewWindow = window.open("", "_blank");
  if (!previewWindow) {
    throw new Error("Your browser blocked the PDF preview window. Please allow pop-ups and try again.");
  }

  try {
    const blob = await loadPdf();
    const objectUrl = URL.createObjectURL(blob);
    previewWindow.location.href = objectUrl;
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  } catch (error) {
    if (!previewWindow.closed) previewWindow.close();
    throw error;
  }
}

export async function openProposalPdfPreview(schemeId) {
  return openPdfPreview(() => fetchProposalPdf(schemeId));
}

export async function openApoPdfPreview(schemeId, officeId) {
  return openPdfPreview(() => fetchApoPdf(schemeId, officeId));
}

export async function openCentralApoPdfPreview(schemeId, organizationId) {
  return openPdfPreview(() => fetchCentralApoPdf(schemeId, organizationId));
}
