import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  //Checkbox,
  FormControl,
  //FormControlLabel,
  FormHelperText,
  //IconButton,
  Paper,
  TextField,
  Typography
} from "@mui/material";
import { FileText, Info } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { useFormContext } from "react-hook-form";
import { apiUrls } from "../../../api/urls";
//import revisedGuidelinesPdf from "../../../assets/Revised guidelines for proposing schemes (29.12.2025).pdf";

const sectionSx = {
  mb: 1.5,
  p: { xs: 2, md: 2.5 },
  border: "1px solid #e0e4ea",
  borderRadius: 2,
  bgcolor: "#f9fafb"
};

const titleSx = {
  mb: 2,
  color: "#132e4c",
  fontSize: 14,
  fontWeight: 700
};

const inputSx = {
  "& .MuiInputBase-root": { bgcolor: "#fff", fontSize: 12 },
  "& .MuiInputBase-input": { py: 0.9, px: 1.25, fontSize: 12 },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: "#dce2e8" }
};

const uploadTitleSx = {
  display: "block",
  mb: 0.75,
  color: "#344457",
  fontSize: 10,
  fontWeight: 700,
  textTransform: "uppercase"
};

const formLabelSx = {
  fontSize: 10,
  fontWeight: 700,
  color: "#132e4c",
  textTransform: "uppercase",
  mb: 0.75
};

function validateSupportingDocument(files) {
  if (typeof File === "undefined" || !(files?.[0] instanceof File)) {
    return "A supporting document is required.";
  }
  return files[0].size <= 40 * 1024 * 1024 || "File must be 40 MB or smaller.";
}

function base64ToFile(fileName, fileData, fileType) {
  if (typeof fileData !== "string" || !fileData) return null;

  const dataUrlMatch = fileData.match(/^data:([^;,]+)?;base64,([\s\S]*)$/);
  let base64 = (dataUrlMatch ? dataUrlMatch[2] : fileData)
    .replace(/\s/g, "")
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  while (base64.length % 4) base64 += "=";

  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  const extension = fileName.split(".").pop()?.toLowerCase();
  const mimeType = dataUrlMatch?.[1] || fileType || ({
    pdf: "application/pdf",
    doc: "application/msword",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg"
  })[extension] || "application/octet-stream";

  return new File([bytes], fileName, { type: mimeType });
}

function TechExitDeclarationStep() {
  const [searchParams] = useSearchParams();
  const {
    register,
    setValue,
    trigger,
    formState: { errors }
  } = useFormContext();
  const [technologyDocumentName, setTechnologyDocumentName] = useState("");
  const [exitProtocolDocumentName, setExitProtocolDocumentName] = useState("");
  const [techExitLoading, setTechExitLoading] = useState(true);
  const [techExitError, setTechExitError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const schemeId = searchParams.get("schemeId");
    const accessToken = sessionStorage.getItem("campaJwt")?.trim();

    if (!schemeId || schemeId === "authenticated") {
      setTechExitLoading(false);
      return;
    }

    if (!accessToken || accessToken.toLowerCase() === "authenticated") {
      setTechExitLoading(false);
      return;
    }

    const authorization = /^Bearer\s/i.test(accessToken) ? accessToken : `Bearer ${accessToken}`;

    fetch(apiUrls.techExit(schemeId), {
      signal: controller.signal,
      headers: { Authorization: authorization }
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error((await response.text()) || `Request failed with status ${response.status}`);
        }
        return response.json();
      })
      .then((data) => {
        if (data) {
          if (data.technologicalInterventionDescription) {
            setValue("techExitDeclaration.technologyIntervention", data.technologicalInterventionDescription, { shouldDirty: false });
          }

          const technologicalDocument = base64ToFile(
            data.technologicalDocumentName || "technological-supporting-document",
            data.technologicalDocumentData,
            data.technologicalDocumentType
          );
          if (technologicalDocument) {
            setTechnologyDocumentName(technologicalDocument.name);
            setValue("techExitDeclaration.technologyDocument", [technologicalDocument], { shouldDirty: false });
          } else if (data.technologicalDocumentName) {
            setTechnologyDocumentName(data.technologicalDocumentName);
            setValue("techExitDeclaration.technologyDocument", null, { shouldDirty: false });
          }

          if (data.exitProtocolDescription) {
            setValue("techExitDeclaration.exitProtocol", data.exitProtocolDescription, { shouldDirty: false });
          }

          const exitProtocolDocument = base64ToFile(
            data.exitProtocolDocumentName || "exit-protocol-supporting-document",
            data.exitProtocolDocumentData,
            data.exitProtocolDocumentType
          );
          if (exitProtocolDocument) {
            setExitProtocolDocumentName(exitProtocolDocument.name);
            setValue("techExitDeclaration.exitProtocolDocument", [exitProtocolDocument], { shouldDirty: false });
          } else if (data.exitProtocolDocumentName) {
            setExitProtocolDocumentName(data.exitProtocolDocumentName);
            setValue("techExitDeclaration.exitProtocolDocument", null, { shouldDirty: false });
          }

          const missingDocumentNames = [
            data.technologicalDocumentName && !technologicalDocument,
            data.exitProtocolDocumentName && !exitProtocolDocument
          ].filter(Boolean);
          setTechExitError(missingDocumentNames.length
            ? "A saved document could not be restored. Choose the supporting document again before saving."
            : "");
        }
      })
      .catch((error) => {
        if (error.name !== "AbortError") {
          console.error("Error fetching tech exit data:", error);
          setTechExitError(`Unable to load tech exit details: ${error.message}`);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setTechExitLoading(false);
        }
      });

    return () => controller.abort();
  }, [searchParams, setValue]);

  const setFileName = (setter, event) => {
    setter(event.target.files?.[0]?.name || "");
  };

  return (
    <>
      {techExitLoading && <Alert severity="info" sx={{ mb: 1 }}>Loading tech-exit details...</Alert>}
      {techExitError && <Alert severity="error" role="alert" sx={{ mb: 1 }}>{techExitError}</Alert>}
      <Paper elevation={0} sx={sectionSx}>
        <Typography component="h1" sx={titleSx}>
          12. Technological Intervention in implementing the scheme
        </Typography>

        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1fr) 370px" }, gap: 2, alignItems: "end" }}>
          <Box>
            <Typography component="label" sx={{ ...uploadTitleSx, color: "#132e4c" }}>
              12.1 DESCRIPTION OF TECHNOLOGICAL INTERVENTION IN IMPLEMENTING THE SCHEME <Box component="span" sx={{ color: "#d32f2f" }}>*</Box>
              <Box
                component="span"
                title="Description"
                sx={{
                  ml: 0.5,
                  width: 16,
                  height: 16,
                  borderRadius: "50%",
                  bgcolor: "#eaf4ff",
                  color: "#1e88e5",
                  display: "inline-grid",
                  placeItems: "center",
                  verticalAlign: "middle",
                  position: "relative",
                  top: -2,
                  cursor: "help"
                }}
                >
                <Info size={10} />
              </Box>
            </Typography>
            <TextField
              fullWidth
              multiline
              minRows={3}
              placeholder="Describe technological interventions (max 500 words)"
              sx={inputSx}
              error={Boolean(errors?.techExitDeclaration?.technologyIntervention)}
              helperText={errors?.techExitDeclaration?.technologyIntervention?.message}
              {...register("techExitDeclaration.technologyIntervention", {
                required: "Description is required.",
                validate: (value) => {
                  const trimmedValue = value?.trim?.() || "";
                  if (!trimmedValue) return "Description is required.";
                  return trimmedValue.split(/\s+/).filter(Boolean).length <= 500 || "Description must be 500 words or fewer.";
                }
              })}
            />
          </Box>

          <Box>
            <Typography component="label" sx={uploadTitleSx}>
              UPLOAD SUPPORTING DOCUMENT<Box component="span" sx={{ color: "#d32f2f" }}>*</Box>
              <Box
                component="span"
                role="img"
                aria-label="PDF, DOC, DOCX, JPG, JPEG, PNG : Max 40 MB."
                title="PDF, DOC, DOCX, JPG, JPEG, PNG : Max 40 MB."
                tabIndex={0}
                sx={{
                  ml: 0.5,
                  width: 16,
                  height: 16,
                  borderRadius: "50%",
                  bgcolor: "#eaf4ff",
                  color: "#1e88e5",
                  display: "inline-grid",
                  placeItems: "center",
                  verticalAlign: "middle",
                  position: "relative",
                  top: -2,
                  cursor: "help"
                }}
              >
                <Info size={10} />
              </Box>
            </Typography>
            <FormControl fullWidth error={Boolean(errors?.techExitDeclaration?.technologyDocument)}>
              <Box sx={{ display: "flex", minHeight: 34, alignItems: "center", overflow: "hidden", border: "1px solid #cfd7e2", borderRadius: 1, bgcolor: "#fff" }}>
                <Button
                  component="label"
                  htmlFor="technology-document-upload"
                  sx={{ height: 34, px: 1.5, borderRight: "1px solid #cfd7e2", borderRadius: 0, color: "#132e4c", bgcolor: "#f1f4f8", fontSize: 11, textTransform: "none", whiteSpace: "nowrap" }}
                >
                  Choose File
                  <input
                    id="technology-document-upload"
                    type="file"
                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                    hidden
                    {...register("techExitDeclaration.technologyDocument", {
                      validate: validateSupportingDocument,
                      onChange: (event) => {
                        setFileName(setTechnologyDocumentName, event);
                        void trigger("techExitDeclaration.technologyDocument");
                      }
                    })}
                  />
                </Button>
                <Typography aria-live="polite" sx={{ overflow: "hidden", px: 1.25, color: "#344457", fontSize: 11, textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {technologyDocumentName || "No file chosen"}
                </Typography>
              </Box>
              {errors?.techExitDeclaration?.technologyDocument && (
                <FormHelperText sx={{ mt: 0.5, ml: 0.5 }}>{errors.techExitDeclaration.technologyDocument.message}</FormHelperText>
              )}
            </FormControl>
          </Box>
        </Box>
      </Paper>

      <Paper elevation={0} sx={sectionSx}>
        <Typography component="h2" sx={titleSx}>
          13. Exit protocol of the scheme
        </Typography>

        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1fr) 370px" }, gap: 2, alignItems: "end" }}>
          <Box>
            <Typography component="label" sx={{ ...uploadTitleSx, color: "#132e4c" }}>
              13.1 DESCRIPTION OF EXIT PROTOCOL OF THE SCHEME <Box component="span" sx={{ color: "#d32f2f" }}>*</Box>
              <Box
                component="span"
                title="Description"
                sx={{
                  ml: 0.5,
                  width: 16,
                  height: 16,
                  borderRadius: "50%",
                  bgcolor: "#eaf4ff",
                  color: "#1e88e5",
                  display: "inline-grid",
                  placeItems: "center",
                  verticalAlign: "middle",
                  position: "relative",
                  top: -2,
                  cursor: "help"
                }}
              >
                <Info size={10} />
              </Box>
            </Typography>
            <TextField
              fullWidth
              multiline
              minRows={3}
              placeholder="Describe exit protocol (minimum 250 words)"
              sx={inputSx}
              error={Boolean(errors?.techExitDeclaration?.exitProtocol)}
              helperText={errors?.techExitDeclaration?.exitProtocol?.message}
              {...register("techExitDeclaration.exitProtocol", {
                required: "Description is required.",
                validate: (value) => {
                  const trimmedValue = value?.trim?.() || "";
                  if (!trimmedValue) return "Description is required.";
                  return trimmedValue.split(/\s+/).filter(Boolean).length >= 250 || "Description must be at least 250 words.";
                }
              })}
            />
          </Box>

          <Box>
            <Typography component="label" sx={uploadTitleSx}>
              UPLOAD SUPPORTING DOCUMENT <Box component="span" sx={{ color: "#d32f2f" }}>*</Box>
              <Box
                component="span"
                role="img"
                aria-label="PDF, DOC, DOCX, JPG, JPEG, PNG : Max 40 MB."
                title="PDF, DOC, DOCX, JPG, JPEG, PNG : Max 40 MB."
                tabIndex={0}
                sx={{
                  ml: 0.5,
                  width: 16,
                  height: 16,
                  borderRadius: "50%",
                  bgcolor: "#eaf4ff",
                  color: "#1e88e5",
                  display: "inline-grid",
                  placeItems: "center",
                  verticalAlign: "middle",
                  position: "relative",
                  top: -2,
                  cursor: "help"
                }}
              >
                <Info size={10} />
              </Box>
            </Typography>
            <FormControl fullWidth error={Boolean(errors?.techExitDeclaration?.exitProtocolDocument)}>
              <Box sx={{ display: "flex", minHeight: 34, alignItems: "center", overflow: "hidden", border: "1px solid #cfd7e2", borderRadius: 1, bgcolor: "#fff" }}>
                <Button
                  component="label"
                  htmlFor="exit-protocol-document-upload"
                  sx={{ height: 34, px: 1.5, borderRight: "1px solid #cfd7e2", borderRadius: 0, color: "#132e4c", bgcolor: "#f1f4f8", fontSize: 11, textTransform: "none", whiteSpace: "nowrap" }}
                >
                  Choose File
                  <input
                    id="exit-protocol-document-upload"
                    type="file"
                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                    hidden
                    {...register("techExitDeclaration.exitProtocolDocument", {
                      validate: validateSupportingDocument,
                      onChange: (event) => {
                        setFileName(setExitProtocolDocumentName, event);
                        void trigger("techExitDeclaration.exitProtocolDocument");
                      }
                    })}
                  />
                </Button>
                <Typography aria-live="polite" sx={{ overflow: "hidden", px: 1.25, color: "#344457", fontSize: 11, textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {exitProtocolDocumentName || "No file chosen"}
                </Typography>
              </Box>
              {errors?.techExitDeclaration?.exitProtocolDocument && (
                <FormHelperText sx={{ mt: 0.5, ml: 0.5 }}>{errors.techExitDeclaration.exitProtocolDocument.message}</FormHelperText>
              )}
            </FormControl>
          </Box>
        </Box>
      </Paper>

      {/* <Paper elevation={0} sx={sectionSx}>
        <Typography component="h2" sx={{ ...titleSx, mb: 1.5 }}>
          14. Declaration
        </Typography>

        <Box sx={{ display: "grid", gap: 1.25 }}>
          <Box>
            <Typography sx={formLabelSx}>
              14.1 DECLARATION <Box component="span" sx={{ color: "#d32f2f" }}>*</Box>
            </Typography>
            <FormControl error={Boolean(errors?.techExitDeclaration?.declaration1)}>
              <Box sx={{ border: "1px solid #e0e4ea", borderRadius: 1, bgcolor: "#fff", px: 1.25, py: 0.75 }}>
                <FormControlLabel
                  sx={{ alignItems: "flex-start", width: "100%", m: 0 }}
                  control={
                    <Checkbox
                      checked={!!(errors?.techExitDeclaration?.declaration1 === undefined)}
                      size="small"
                      sx={{ mt: 0.1, color: "#808080", "&.Mui-checked": { color: "#0b6037" } }}
                      {...register("techExitDeclaration.declaration1", { required: "This declaration is required." })}
                    />
                  }
                  label={
                    <Typography sx={{ mt: 1.5, fontSize: 12, lineHeight: 1.5, color: "#244056" }}>
                      The Programme Division (PD) will ensure that the implementing Agency (IA) shall adhere to provision of GFR 2017 and Government Accounting Rules 1990.
                    </Typography>
                  }
                />
              </Box>
              {errors?.techExitDeclaration?.declaration1 && (
                <FormHelperText sx={{ mt: 0.5 }}>{errors.techExitDeclaration.declaration1.message}</FormHelperText>
              )}
            </FormControl>
          </Box>

          <Box>
            <Typography sx={{ ...formLabelSx, mt: 2 }}>
              14 DECLARATION <Box component="span" sx={{ color: "#d32f2f" }}>*</Box>
            </Typography>
            <FormControl fullWidth error={Boolean(errors?.techExitDeclaration?.declaration2)}>
              <Box sx={{ border: "1px solid #e0e4ea", borderRadius: 1, bgcolor: "#fff", px: 1.25, py: 0.75 }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, justifyContent: "space-between" }}>
                  <FormControlLabel
                    sx={{ alignItems: "flex-start", flex: 1, m: 0 }}
                    control={
                      <Checkbox
                        checked={!!(errors?.techExitDeclaration?.declaration2 === undefined)}
                        size="small"
                        sx={{ mt: 0.1, color: "#808080", "&.Mui-checked": { color: "#0b6037" } }}
                        {...register("techExitDeclaration.declaration2", { required: "This declaration is required." })}
                      />
                    }
                    label={
                      <Typography sx={{ mt: 1.5, fontSize: 12, lineHeight: 1.5, color: "#244056" }}>
                        I hereby declare that the information provided above is true and correct to the best of my knowledge and belief.
                      </Typography>
                    }
                  />
                  <IconButton
                    component="a"
                    href={revisedGuidelinesPdf}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Open revised guidelines PDF"
                    sx={{
                      width: 28,
                      height: 28,
                      border: "1px solid #e3b45d",
                      borderRadius: 1,
                      bgcolor: "#fff7dc",
                      color: "#9a6700",
                      '&:hover': { bgcolor: "#fdf1c4" }
                    }}
                  >
                    <FileText size={14} />
                  </IconButton>
                </Box>
              </Box>
              {errors?.techExitDeclaration?.declaration2 && (
                <FormHelperText sx={{ mt: 0.5 }}>{errors.techExitDeclaration.declaration2.message}</FormHelperText>
              )}
            </FormControl>
          </Box>
        </Box>
      </Paper> */}
    </>
  );
}

export default TechExitDeclarationStep;