import { useEffect, useRef, useState } from "react";
import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Typography,
  FormHelperText,
  Paper
} from "@mui/material";
import { Download, Eye, FileText, Info, X } from "lucide-react";
import { Controller, useFormContext } from "react-hook-form";
import { apiUrls } from "../../../api/urls";
import { fetchProposalPdf, openProposalPdfPreview } from "../../../api/proposalPdf";
 
function base64ToFile(fileName, fileData) {
  if (!fileData) return null;

  const dataUrlMatch = fileData.match(/^data:([^;,]+)?;base64,([\s\S]*)$/);
  let base64 = (dataUrlMatch ? dataUrlMatch[2] : fileData)
    .replace(/\s/g, "")
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  while (base64.length % 4) base64 += "=";

  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  const extension = fileName.split(".").pop()?.toLowerCase();
  const mimeType = dataUrlMatch?.[1] || ({
    pdf: "application/pdf",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg"
  })[extension] || "application/octet-stream";

  return new File([bytes], fileName, { type: mimeType });
}

function FileUploadRow({ label, fieldName, optional = false, info = false, error }) {
  const { register, watch } = useFormContext();
  const inputId = `${fieldName}-upload`;
  const fileList = watch(fieldName);
  const fileName = fileList?.[0]?.name || "";

  return (
    <Box sx={{ minWidth: 0 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.75 }}>
        <Typography component="label" htmlFor={inputId} sx={{ fontSize: 10, fontWeight: 700, color: "#344457", textTransform: "uppercase" }}>
          {label}
          {!optional && <Box component="span" sx={{ color: "#d32f2f" }}> *</Box>}
        </Typography>
        {optional ? (
          <Typography component="span" sx={{ fontSize: 10, color: "#4d5764" }}>(optional)</Typography>
        ) : null}
        {info ? (
          <Box
            component="span"
            title={
              label === "Upload Signature"
                ? "Upload your signature in PNG format (max 40 MB)"
                : "Upload supported files (.pdf, .doc, .docx, images; max 40 MB)"
            }
            sx={{
              width: 16,
              height: 16,
              borderRadius: "50%",
              bgcolor: "#eaf4ff",
              color: "#1e88e5",
              display: "grid",
              placeItems: "center",
              cursor: "help"
            }}
          >
            <Info size={10} />
          </Box>
        ) : null}
      </Box>

      <Box
        sx={{
          display: "flex",
          minHeight: 40,
          minWidth: 0,
          alignItems: "center",
          overflow: "hidden",
          border: `1px solid ${error ? "#d32f2f" : "#cfd7e2"}`,
          borderRadius: 1,
          bgcolor: "#fff"
        }}
      >
        <Button
          component="label"
          htmlFor={inputId}
          sx={{
            height: 40,
            px: 1.5,
            borderRight: `1px solid ${error ? "#d32f2f" : "#cfd7e2"}`,
            borderRadius: 0,
            color: "#132e4c",
            bgcolor: "#f1f4f8",
            fontSize: 11,
            textTransform: "none",
            whiteSpace: "nowrap"
          }}
        >
          Choose File
          <input
            id={inputId}
            type="file"
            hidden
            {...register(fieldName, {
              required: !optional ? `${label} is required.` : false,
              validate: (files) =>
                !files?.[0] ||
                files[0].size <= 40 * 1024 * 1024 ||
                "File must be 40 MB or smaller."
            })}
          />
        </Button>
        <Typography
          aria-live="polite"
          sx={{
            overflow: "hidden",
            minWidth: 0,
            px: 1.25,
            color: "#344457",
            fontSize: 11,
            textOverflow: "ellipsis",
            whiteSpace: "nowrap"
          }}
        >
          {fileName || "No file chosen"}
        </Typography>
      </Box>
      {error && <FormHelperText error>{error.message}</FormHelperText>}
    </Box>
  );
}

function ReviewSubmissionStep({ schemeId }) {
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const [finalDocumentsLoadError, setFinalDocumentsLoadError] = useState("");
  const [declarationOpen, setDeclarationOpen] = useState(false);
  const declarationChanged = useRef(false);
  const { control, getValues, getFieldState, setValue, resetField, clearErrors, formState: { errors } } = useFormContext();

  useEffect(() => {
    if (!schemeId || schemeId === "authenticated") return undefined;

    const controller = new AbortController();
    const loadFinalDocuments = async () => {
      try {
        const accessToken = sessionStorage.getItem("campaJwt")?.trim();
        if (!accessToken || accessToken.toLowerCase() === "authenticated") {
          throw new Error("Your session is missing an access token. Please sign in again.");
        }

        const authorization = /^Bearer\s/i.test(accessToken) ? accessToken : `Bearer ${accessToken}`;
        const response = await fetch(apiUrls.finalDocuments(schemeId), {
          signal: controller.signal,
          headers: { Authorization: authorization }
        });
        if (!response.ok) {
          throw new Error((await response.text()) || `Request failed with status ${response.status}`);
        }

        const data = await response.json();
        if (!data || typeof data !== "object" || Array.isArray(data)) {
          throw new Error("The final documents API returned unexpected data.");
        }
        if (controller.signal.aborted) return;

        const signatureFile = base64ToFile(data.signatureFileName || "signature", data.signatureFileData);
        const supportingDocument = base64ToFile(data.supportingDocumentName || "supporting-document", data.supportingDocumentData);
        if (signatureFile && !getValues("signatureFile")?.length) {
          setValue("signatureFile", [signatureFile], { shouldDirty: false });
        }
        if (supportingDocument && !getValues("supportingDocument")?.length) {
          setValue("supportingDocument", [supportingDocument], { shouldDirty: false });
        }
        if (
          (data.declaration === "true" || data.declaration === "false") &&
          !declarationChanged.current &&
          !getFieldState("reviewSubmission.declarationAccepted").isDirty
        ) {
          const declarationAccepted = data.declaration === "true";
          resetField("reviewSubmission.declarationAccepted", {
            defaultValue: declarationAccepted,
            keepError: true,
            keepTouched: true
          });
          if (declarationAccepted) clearErrors("reviewSubmission.declarationAccepted");
        }
        setFinalDocumentsLoadError("");
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Error fetching final documents:", error);
          setFinalDocumentsLoadError(`Unable to load final documents: ${error.message}`);
        }
      }
    };

    loadFinalDocuments();
    return () => controller.abort();
  }, [clearErrors, getFieldState, getValues, resetField, schemeId, setValue]);

  const openPdfPreview = async () => {
    setPdfError("");
    setPdfLoading(true);
    try {
      await openProposalPdfPreview(schemeId);
    } catch (error) {
      setPdfError(error.message);
    } finally {
      setPdfLoading(false);
    }
  };

  const downloadPdf = async () => {
    setPdfError("");
    setPdfLoading(true);
    try {
      const blob = await fetchProposalPdf(schemeId);
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = "Proposal_DPR_Preview.pdf";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    } catch (error) {
      setPdfError(error.message);
    } finally {
      setPdfLoading(false);
    }
  };

  return (
    <Box sx={{ width: "100%" }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, mb: 1.5 }}>
        <Box
          sx={{
            width: 18,
            height: 18,
            borderRadius: "50%",
            background: "#e7f5ef",
            border: "1.5px solid #1f8d68",
            display: "grid",
            placeItems: "center",
            flexShrink: 0
          }}
        >
          <Box sx={{ width: 6, height: 6, borderRadius: "50%", background: "#1f8d68" }} />
        </Box>
        <Typography sx={{ fontSize: 14, fontWeight: 700, color: "#132e4c", lineHeight: 1.2 }}>
          Review & Final Submission
        </Typography>
      </Box>

      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1, mb: 2, p: 1.5, borderRadius: 2, bgcolor: "#edf7f3", color: "#1f6b55" }}>
        <Box sx={{ display: "flex", pt: 0.25, flexShrink: 0 }}><Info size={16} /></Box>
        <Typography sx={{ fontSize: 12, lineHeight: 1.6 }}>
          Please review all the entries before submitting. Use the "Previous" button to visit previous sections if any corrections are needed.
        </Typography>
      </Box>

      <Paper elevation={0} sx={{ mb: 1.5, p: { xs: 2, md: 2.5 }, border: "1px solid #e0e4ea", borderRadius: 2, bgcolor: "#f9fafb" }}>
        <Typography component="h2" sx={{ mb: 1.5, color: "#132e4c", fontSize: 14, fontWeight: 700 }}>
          Proposal Preview
        </Typography>
        <Box sx={{ p: 2, border: "1px solid #e0e4ea", borderRadius: 2, bgcolor: "#fff" }}>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1.5,
              mb: 1.5
            }}
          >
            <Box
              sx={{
                width: 44,
                height: 48,
                borderRadius: 1.5,
                background: "#e7f5ef",
                display: "grid",
                placeItems: "center",
                flexShrink: 0
              }}
            >
              <FileText size={25} color="#29864d" strokeWidth={1.8} />
            </Box>

            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontSize: 13, fontWeight: 700, color: "#26384a", lineHeight: 1.4, overflowWrap: "anywhere" }}>
                Scheme_Proposal_Preview.pdf
              </Typography>
              <Typography sx={{ mt: 0.5, fontSize: 11, color: "#6b7785", lineHeight: 1.4 }}>
                Open or download your proposal for review.
              </Typography>
            </Box>
          </Box>

          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
            <Button
              type="button"
              onClick={openPdfPreview}
              disabled={pdfLoading}
              startIcon={<Eye size={14} />}
              sx={{
                minHeight: 36,
                px: 1.5,
                border: "1.5px solid #1f7b67",
                borderRadius: 1,
                color: "#1f7b67",
                background: "#fff",
                fontSize: 11,
                fontWeight: 700,
                textTransform: "none",
                whiteSpace: "nowrap",
                "&:hover": { border: "1.5px solid #195d51", background: "#f4faf8" }
              }}
            >
              {pdfLoading ? "Loading PDF..." : "Open PDF Preview"}
            </Button>
            <Button
              type="button"
              onClick={downloadPdf}
              disabled={pdfLoading}
              startIcon={<Download size={14} />}
              sx={{
                minHeight: 36,
                px: 1.5,
                borderRadius: 1,
                background: "#075c3a",
                color: "#fff",
                fontSize: 11,
                fontWeight: 700,
                textTransform: "none",
                whiteSpace: "nowrap",
                "&:hover": { background: "#064a30" }
              }}
            >
              Download PDF
            </Button>
          </Box>
          {pdfError ? (
            <Typography role="alert" sx={{ mt: 1, fontSize: 11, color: "error.main" }}>
              {pdfError}
            </Typography>
          ) : null}
        </Box>
      </Paper>

      <Paper elevation={0} sx={{ mb: 1.5, p: { xs: 2, md: 2.5 }, border: "1px solid #e0e4ea", borderRadius: 2, bgcolor: "#f9fafb" }}>
        <Typography component="h2" sx={{ mb: 0.5, color: "#132e4c", fontSize: 14, fontWeight: 700 }}>
          Final Documents
        </Typography>
        <Typography sx={{ mb: 2, color: "#6b7785", fontSize: 11, lineHeight: 1.5 }}>
          Upload your signature and any supporting document.
        </Typography>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" }, gap: 2 }}>
          <FileUploadRow
            label="Upload Signature"
            fieldName="signatureFile"
            info
            error={errors.signatureFile}
          />
          <FileUploadRow
            label="Upload Supporting Document"
            fieldName="supportingDocument"
            optional
            info
            error={errors.supportingDocument}
          />
        </Box>
        {finalDocumentsLoadError && (
          <Typography role="alert" sx={{ mt: 1, fontSize: 11, color: "error.main" }}>
            {finalDocumentsLoadError}
          </Typography>
        )}
      </Paper>

      <Paper elevation={0} sx={{ p: { xs: 2, md: 2.5 }, border: "1px solid #cfe5da", borderRadius: 2, bgcolor: "#f4faf7" }}>
        <Typography component="h2" sx={{ mb: 1, color: "#132e4c", fontSize: 14, fontWeight: 700 }}>
          Declaration <Box component="span" sx={{ color: "#d32f2f" }}>*</Box>
        </Typography>
        <Controller
          name="reviewSubmission.declarationAccepted"
          control={control}
          defaultValue={false}
          rules={{ required: "Please accept the declaration before submitting." }}
          render={({ field }) => (
            <Box>
              <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                <Checkbox
                  size="small"
                  name={field.name}
                  checked={Boolean(field.value)}
                  disabled={!field.value}
                  onBlur={field.onBlur}
                  onChange={(event) => {
                    declarationChanged.current = true;
                    field.onChange(event.target.checked);
                    if (event.target.checked) clearErrors(field.name);
                  }}
                  inputRef={field.ref}
                  slotProps={{ input: {
                    required: true,
                    "aria-invalid": Boolean(errors?.reviewSubmission?.declarationAccepted),
                    "aria-describedby": errors?.reviewSubmission?.declarationAccepted ? "declaration-error" : undefined
                  } }}
                  sx={{ p: 0.5, color: "#808080", "&.Mui-checked": { color: "#0b6037" } }}
                />
                <Box sx={{ minWidth: 0 }}>
                  <Button
                    type="button"
                    variant="text"
                    onClick={() => setDeclarationOpen(true)}
                    sx={{
                      px: 0,
                      minWidth: 0,
                      color: "#0b6037",
                      fontSize: 12,
                      fontWeight: 700,
                      textTransform: "none",
                      textDecoration: "underline",
                      textUnderlineOffset: 3
                    }}
                  >
                    View Consent &amp; Declaration
                  </Button>
                </Box>
              </Box>

              <Dialog
                open={declarationOpen}
                onClose={() => setDeclarationOpen(false)}
                maxWidth="md"
                fullWidth
                aria-labelledby="proposal-declaration-title"
                slotProps={{ paper: { sx: { borderRadius: 3, overflow: "hidden" } } }}
              >
                <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.5, px: { xs: 2, sm: 3 }, py: 2, background: "linear-gradient(135deg, #174b35 0%, #286347 100%)", color: "#fff" }}>
                  <Box sx={{ flexGrow: 1 }}>
                    <Typography sx={{ color: "#c5e1cc", fontSize: 10, fontWeight: 700, letterSpacing: 1.2 }}>
                      FINAL CONFIRMATION
                    </Typography>
                    <DialogTitle id="proposal-declaration-title" sx={{ p: 0, pt: 0.5, fontSize: 19, fontWeight: 700 }}>
                      Consent &amp; Declaration
                    </DialogTitle>
                  </Box>
                  <IconButton
                    aria-label="Close declaration"
                    onClick={() => setDeclarationOpen(false)}
                    sx={{ color: "inherit", mt: -0.75, mr: -0.75, "&:hover": { bgcolor: "rgba(255,255,255,0.12)" } }}
                  >
                    <X size={20} />
                  </IconButton>
                </Box>

                <DialogContent sx={{ px: { xs: 2, sm: 3 }, py: 2.5 }}>
                  <Box sx={{ fontSize: 13, lineHeight: 1.75, color: "#244056" }}>
                    <Box sx={{ mb: 2.5, p: 2, border: "1px solid #dce8df", borderRadius: 2, bgcolor: "#f7faf8" }}>
                      <Typography component="h3" sx={{ m: 0, mb: 0.75, color: "#174b35", fontSize: 13, fontWeight: 800 }}>
                        Consent of the State
                      </Typography>
                      <Typography sx={{ m: 0, mb: 0.75, fontSize: "inherit", fontWeight: 700 }}>
                        The Implementation Agency hereby confirms that:
                      </Typography>
                      <Box component="ol" sx={{ m: 0, pl: 2.5 }}>
                        <li>All activity-related fields have been duly completed in accordance with the approved Schedule of Rates applicable to the respective State ([State Name]).</li>
                        <li>Expenditure on the approved activities shall be incurred in accordance with the financial rules and regulations applicable to the respective State ([State Name]).</li>
                        <li>The quantities proposed for the various activities have been verified through field inspection and/or based on information available with relevant institutions or entities, such as WII or IFRC.</li>
                      </Box>
                    </Box>

                    <Box sx={{ p: 2, border: "1px solid #dce8df", borderRadius: 2, bgcolor: "#fff" }}>
                      <Typography component="h3" sx={{ m: 0, mb: 0.75, color: "#174b35", fontSize: 13, fontWeight: 800 }}>
                        Declaration by the Implementation Agency
                      </Typography>
                      <Typography sx={{ m: 0, mb: 0.75, fontSize: "inherit", fontWeight: 700 }}>
                        The Implementation Agency hereby declares that:
                      </Typography>
                      <Box component="ol" sx={{ m: 0, mb: 1.5, pl: 2.5 }}>
                        <li>All information and details furnished in this proposal are true, correct and complete to the best of its knowledge and belief.</li>
                        <li>The Implementation Agency shall comply with the provisions of the General Financial Rules, 2017, and the Government Accounting Rules, 1990, including the guidelines issued by the Department of Expenditure in letter No. 24(35) PF-II/2012 dated 5 August 2016.</li>
                        <li>The Implementation Agency shall comply with all applicable State Government rules, regulations, guidelines and instructions governing the implementation of the proposed activities.</li>
                      </Box>
                      <Box sx={{ display: "flex", alignItems: "flex-start" }}>
                        <Checkbox
                          size="small"
                          name={`${field.name}-modal`}
                          checked={Boolean(field.value)}
                          onChange={(event) => {
                            declarationChanged.current = true;
                            field.onChange(event.target.checked);
                            if (event.target.checked) clearErrors(field.name);
                          }}
                          sx={{ mt: -0.5, ml: -1, mr: 0.5, color: "#808080", "&.Mui-checked": { color: "#0b6037" } }}
                        />
                        <Typography sx={{ m: 0, fontSize: "inherit", fontWeight: 600 }}>
                          By submitting this proposal, the Implementation Agency confirms that it has read, understood and agreed to the above conditions and declarations.
                        </Typography>
                      </Box>
                    </Box>
                  </Box>
                </DialogContent>

                <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: 1.5, borderTop: "1px solid #edf1ed", justifyContent: "flex-end" }}>
                  <Button
                    onClick={() => setDeclarationOpen(false)}
                    sx={{ color: "#5d6b7a", textTransform: "none", fontWeight: 700 }}
                  >
                    Close
                  </Button>
                </DialogActions>
              </Dialog>
            </Box>
          )}
        />
        {errors?.reviewSubmission?.declarationAccepted && (
          <FormHelperText id="declaration-error" error role="alert">
            {errors.reviewSubmission.declarationAccepted.message}
          </FormHelperText>
        )}
      </Paper>
    </Box>
  );
}

export default ReviewSubmissionStep;