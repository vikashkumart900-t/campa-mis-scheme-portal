import { useEffect, useState } from "react";
import { Box, Button, Checkbox, FormControlLabel, Typography, FormHelperText, Paper } from "@mui/material";
import { Download, Eye, FileText, Info } from "lucide-react";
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
  const { control, getValues, setValue, clearErrors, formState: { errors } } = useFormContext();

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
  }, [getValues, schemeId, setValue]);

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
          defaultValue={true}
          rules={{ required: "Please accept the declaration before submitting." }}
          render={({ field }) => (
            <FormControlLabel
              sx={{ alignItems: "center", m: 0 }}
              control={
                <Checkbox
                  size="small"
                  name={field.name}
                  checked={field.value}
                  onBlur={field.onBlur}
                  onChange={(event) => {
                    field.onChange(event.target.checked);
                    if (event.target.checked) clearErrors(field.name);
                  }}
                  inputRef={field.ref}
                  slotProps={{ input: {
                    required: true,
                    "aria-invalid": Boolean(errors?.reviewSubmission?.declarationAccepted),
                    "aria-describedby": errors?.reviewSubmission?.declarationAccepted ? "declaration-error" : undefined
                  } }}
                  sx={{ color: "#808080", "&.Mui-checked": { color: "#0b6037" } }}
                />
              }
              label={
                <Typography sx={{ fontSize: 12, lineHeight: 1.5, color: "#244056" }}>
                  I hereby declare that the information provided above is true and correct to the best of my knowledge and belief.
                </Typography>
              }
            />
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