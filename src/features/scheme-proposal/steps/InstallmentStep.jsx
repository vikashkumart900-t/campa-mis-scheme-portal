import { useEffect, useState } from "react";
import {
  Box,
  FormControl,
  FormHelperText,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography
} from "@mui/material";
import { Info, Landmark } from "lucide-react";
import { useFieldArray, useFormContext } from "react-hook-form";
import { useSearchParams } from "react-router-dom";
import { apiUrls } from "../../../api/urls";
import { getFinancialYears } from "../utils/financialYears";

const sectionSx = {
  p: { xs: 2, md: 2.5 },
  border: "1px solid #e0e4ea",
  borderRadius: 2,
  bgcolor: "#f9fafb"
};
const inputSx = {
  "& .MuiInputBase-root": { bgcolor: "#fff", borderRadius: 1, fontSize: 12 },
  "& .MuiInputBase-input": { py: 1 },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: "#dce2e8" },
  "& .MuiOutlinedInput-root:hover .MuiOutlinedInput-notchedOutline": { borderColor: "#a9bcb4" },
  "& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: "#1f7b67" }
};
const readOnlyInputSx = {
  ...inputSx,
  "& .MuiInputBase-root": { ...inputSx["& .MuiInputBase-root"], bgcolor: "#f1f3f5" },
  "& .MuiInputBase-input": { ...inputSx["& .MuiInputBase-input"], color: "#667085", cursor: "not-allowed" }
};
const labelSx = {
  display: "block",
  mb: 0.75,
  color: "#344457",
  fontSize: 10,
  fontWeight: 700,
  textTransform: "uppercase"
};
const headerCellSx = {
  px: 1,
  py: 1,
  bgcolor: "#111",
  color: "#fff",
  borderRight: "1px solid #ffffff30",
  fontSize: 9,
  fontWeight: 700,
  textTransform: "uppercase"
};
const tableCellSx = {
  px: 0.75,
  py: 0.75,
  borderRight: "1px solid #e0e4ea",
  verticalAlign: "middle"
};
function InstallmentStep() {
  const [searchParams] = useSearchParams();
  const [bankDetailsLoadError, setBankDetailsLoadError] = useState("");
  const {
    control,
    getValues,
    register,
    setValue,
    clearErrors,
    watch,
    formState: { errors }
  } = useFormContext();
  const { fields, replace } = useFieldArray({ control, name: "installment.installments" });
  const schemeId = searchParams.get("schemeId");
  const dateOfProposal = watch("dateOfProposal");
  const expectedCompletionDate = watch("expectedCompletionDate");
  const schemeName = watch("schemeName");
  const proposedFinancialOutlay = watch("proposedFinancialOutlay");
  const installmentRows = watch("installment.installments") || [];

  useEffect(() => {
    const currentRows = getValues("installment.installments") || [];
    const nextRows = getFinancialYears(dateOfProposal, expectedCompletionDate).slice(0, 1).map((financialYear, index) => {
      const currentRow = currentRows.find((row) => row.financialYear === financialYear);
      return currentRow || {
        financialYear,
        installmentNumber: index + 1,
        duration: "",
        amount: ""
      };
    }).map((row, index) => ({ ...row, installmentNumber: index + 1 }));
    const rowsMatch = currentRows.length === nextRows.length
      && currentRows.every((row, index) => row.financialYear === nextRows[index].financialYear);
    if (!rowsMatch) replace(nextRows);
    if (nextRows.length) clearErrors("installment.installments");
  }, [clearErrors, dateOfProposal, expectedCompletionDate, getValues, replace]);

  useEffect(() => {
    if (!schemeId || schemeId === "authenticated") return undefined;

    const controller = new AbortController();
    const loadBankDetails = async () => {
      try {
        const accessToken = sessionStorage.getItem("campaJwt")?.trim();
        if (!accessToken || accessToken.toLowerCase() === "authenticated") {
          throw new Error("Your session is missing an access token. Please sign in again.");
        }

        const authorization = /^Bearer\s/i.test(accessToken) ? accessToken : `Bearer ${accessToken}`;
        const response = await fetch(apiUrls.bankDetails(schemeId), {
          signal: controller.signal,
          headers: { Authorization: authorization }
        });
        if (!response.ok) {
          throw new Error((await response.text()) || `Request failed with status ${response.status}`);
        }

        const data = await response.json();
        if (!data || typeof data !== "object" || Array.isArray(data)) {
          throw new Error("The bank details API returned unexpected data.");
        }
        if (data.installments != null && !Array.isArray(data.installments)) {
          throw new Error("The bank details API returned unexpected installment data.");
        }
        if (controller.signal.aborted) return;

        const accountNumber = String(data.accountNumber ?? "");
        setValue("installment.bankDetails.accountName", data.accountName || "", { shouldDirty: false });
        setValue("installment.bankDetails.bankName", data.bankName || "", { shouldDirty: false });
        setValue("installment.bankDetails.ifscCode", data.ifscCode || "", { shouldDirty: false });
        setValue("installment.bankDetails.branchNameAddress", data.branchNameAddress || "", { shouldDirty: false });
        setValue("installment.bankDetails.accountNumber", accountNumber, { shouldDirty: false });
        setValue("installment.bankDetails.confirmAccountNumber", accountNumber, { shouldDirty: false });
        replace((data.installments || []).map((installment, index) => ({
          financialYear: installment.financialYear || "",
          installmentNumber: Number(installment.installmentNo ?? index + 1),
          duration: installment.duration ?? "",
          amount: installment.amountInLakh == null ? "" : Number(installment.amountInLakh)
        })));
        setBankDetailsLoadError("");
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Error fetching bank details:", error);
          setBankDetailsLoadError(`Unable to load bank details: ${error.message}`);
        }
      }
    };

    loadBankDetails();
    return () => controller.abort();
  }, [schemeId, replace, setValue]);

  const totalAmount = proposedFinancialOutlay === "" || proposedFinancialOutlay == null
    || !Number.isFinite(Number(proposedFinancialOutlay))
    ? ""
    : Number(proposedFinancialOutlay).toLocaleString("en-IN", { maximumFractionDigits: 20 });

  return (
    <Box sx={{ width: "100%" }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, mb: 1.5 }}>
        <Box sx={{ width: 18, height: 18, borderRadius: "50%", border: "1.5px solid #1b8d63", bgcolor: "#dfeee5", display: "grid", placeItems: "center", flexShrink: 0 }}>
          <Box sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: "#1b8d63" }} />
        </Box>
        <Typography component="h1" sx={{ fontSize: 14, fontWeight: 700, color: "#132e4c", lineHeight: 1.2 }}>
          Bank Details
        </Typography>
      </Box>

      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1, mb: 2, p: 1.5, borderRadius: 2, bgcolor: "#edf7f3", color: "#1f6b55" }}>
        <Box sx={{ display: "flex", pt: 0.25, flexShrink: 0 }}><Info size={16} /></Box>
        <Typography sx={{ fontSize: 12, lineHeight: 1.6 }}>
          Please provide the bank details below for the scheme.
        </Typography>
      </Box>
      {bankDetailsLoadError && (
        <Typography role="alert" sx={{ mb: 1, color: "error.main", fontSize: 12 }}>
          {bankDetailsLoadError}
        </Typography>
      )}

      <Paper elevation={0} sx={{ ...sectionSx, mb: 1.5 }}>
        <Typography component="h2" sx={{ mb: 0.5, color: "#132e4c", fontSize: 14, fontWeight: 700 }}>
          Scheme Summary
        </Typography>
        <Typography sx={{ mb: 2, color: "#6b7785", fontSize: 11, lineHeight: 1.5 }}>
          Scheme details are shown from the information provided earlier.
        </Typography>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" }, gap: 2 }}>
          <Box>
            <Typography sx={labelSx}>Scheme Type</Typography>
            <TextField fullWidth size="small" value={schemeName || ""} sx={readOnlyInputSx} slotProps={{ input: { readOnly: true } }} />
          </Box>
          <Box>
            <Typography sx={labelSx}>Total Amount (in Rupees)</Typography>
            <TextField
              fullWidth
              size="small"
              value={totalAmount}
              sx={readOnlyInputSx}
              slotProps={{ input: { readOnly: true } }}
              aria-label="Total amount in rupees"
            />
          </Box>
        </Box>

        {/* <Typography component="h2" sx={{ mb: 0.75, color: "#132e4c", fontSize: 12, fontWeight: 700 }}>
          New Installments
        </Typography>
        <TableContainer sx={{ mb: 2.5, border: "1px solid #e0e4ea", borderRadius: 1, bgcolor: "#fff" }}>
          <Table size="small" aria-label="New installments">
            <TableHead>
              <TableRow>
                {["Financial Year", "Installment No.", "Duration *", "Amount (in Lakh) *"].map((heading) => (
                  <TableCell key={heading} sx={headerCellSx}>{heading}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {fields.length ? fields.map((field, index) => (
                <TableRow key={field.id}>
                  <TableCell sx={{ ...tableCellSx, minWidth: 130 }}>
                    <TextField
                      fullWidth
                      size="small"
                      value={installmentRows[index]?.financialYear || ""}
                      sx={inputSx}
                      slotProps={{ input: { readOnly: true } }}
                      aria-label={`Financial year for installment ${index + 1}`}
                    />
                  </TableCell>
                  <TableCell sx={{ ...tableCellSx, minWidth: 125 }}>
                    <TextField
                      fullWidth
                      size="small"
                      value={installmentRows[index]?.installmentNumber || index + 1}
                      sx={inputSx}
                      slotProps={{ input: { readOnly: true } }}
                      aria-label={`Installment number ${index + 1}`}
                    />
                  </TableCell>
                  <TableCell sx={{ ...tableCellSx, minWidth: 150 }}>
                    <TextField
                      fullWidth
                      size="small"
                      placeholder="Ex. 11 month"
                      sx={inputSx}
                      error={Boolean(errors?.installment?.installments?.[index]?.duration)}
                      helperText={errors?.installment?.installments?.[index]?.duration?.message}
                      {...register(`installment.installments.${index}.duration`, {
                        required: "Duration is required."
                      })}
                    />
                  </TableCell>
                  <TableCell sx={{ ...tableCellSx, minWidth: 170, borderRight: 0 }}>
                    <TextField
                      fullWidth
                      type="number"
                      size="small"
                      placeholder={`Amount for ${installmentRows[index]?.financialYear || field.financialYear}`}
                      sx={inputSx}
                      slotProps={{ htmlInput: { min: 0, step: "any" } }}
                      error={Boolean(errors?.installment?.installments?.[index]?.amount)}
                      helperText={errors?.installment?.installments?.[index]?.amount?.message}
                      {...register(`installment.installments.${index}.amount`, {
                        required: "Amount is required.",
                        setValueAs: (value) => value === "" ? "" : Number(value),
                        validate: (value) => Number.isFinite(Number(value)) && Number(value) >= 0 || "Enter a valid non-negative amount."
                      })}
                    />
                  </TableCell>
                </TableRow>
              )) : (
                <TableRow>
                  <TableCell colSpan={4} sx={{ py: 1.5, color: "#65758b", fontSize: 11 }}>
                    Enter the proposal and expected completion dates to generate installment years.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
        {errors?.installment?.installments?.message && (
          <FormHelperText error sx={{ mt: -2, mb: 1.5 }}>
            {errors.installment.installments.message}
          </FormHelperText>
        )} */}

      </Paper>

      <Paper elevation={0} sx={sectionSx}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 2 }}>
          <Box sx={{ width: 40, height: 40, borderRadius: 1.5, bgcolor: "#e7f5ef", color: "#29864d", display: "grid", placeItems: "center", flexShrink: 0 }}>
            <Landmark size={21} />
          </Box>
          <Box>
            <Typography component="h2" sx={{ color: "#132e4c", fontSize: 14, fontWeight: 700 }}>
              Bank Details
            </Typography>
            <Typography sx={{ mt: 0.25, color: "#6b7785", fontSize: 11, lineHeight: 1.5 }}>
              Enter the account details for the scheme.
            </Typography>
          </Box>
        </Box>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", md: "repeat(3, minmax(0, 1fr))" }, gap: 2 }}>
          <FormControl error={Boolean(errors?.installment?.bankDetails?.accountName)}>
            <Typography component="label" sx={labelSx}>Account Name <Box component="span" sx={{ color: "#d32f2f" }}>*</Box></Typography>
            <TextField
              fullWidth
              size="small"
              placeholder="Enter account name"
              sx={inputSx}
              error={Boolean(errors?.installment?.bankDetails?.accountName)}
              helperText={errors?.installment?.bankDetails?.accountName?.message}
              {...register("installment.bankDetails.accountName", { required: "Account name is required." })}
            />
          </FormControl>
          <FormControl error={Boolean(errors?.installment?.bankDetails?.bankName)}>
            <Typography component="label" sx={labelSx}>Bank Name <Box component="span" sx={{ color: "#d32f2f" }}>*</Box></Typography>
            <TextField
              fullWidth
              size="small"
              placeholder="Enter bank name"
              sx={inputSx}
              error={Boolean(errors?.installment?.bankDetails?.bankName)}
              helperText={errors?.installment?.bankDetails?.bankName?.message}
              {...register("installment.bankDetails.bankName", { required: "Bank name is required." })}
            />
          </FormControl>
          <FormControl error={Boolean(errors?.installment?.bankDetails?.ifscCode)}>
            <Typography component="label" sx={labelSx}>IFSC Code <Box component="span" sx={{ color: "#d32f2f" }}>*</Box></Typography>
            <TextField
              fullWidth
              size="small"
              placeholder="Ex. SBIN0001234"
              sx={inputSx}
              error={Boolean(errors?.installment?.bankDetails?.ifscCode)}
              helperText={errors?.installment?.bankDetails?.ifscCode?.message}
              {...register("installment.bankDetails.ifscCode", {
                required: "IFSC code is required.",
                setValueAs: (value) => value.trim().toUpperCase(),
                validate: (value) => /^[A-Z]{4}0[A-Z0-9]{6}$/.test(value) || "Enter a valid 11-character IFSC code."
              })}
            />
          </FormControl>
          <FormControl sx={{ gridColumn: { xs: "auto", sm: "1 / -1" } }} error={Boolean(errors?.installment?.bankDetails?.branchNameAddress)}>
            <Typography component="label" sx={labelSx}>Branch Name &amp; Address <Box component="span" sx={{ color: "#d32f2f" }}>*</Box></Typography>
            <TextField
              fullWidth
              multiline
              minRows={2}
              placeholder="Enter branch name and address"
              sx={inputSx}
              error={Boolean(errors?.installment?.bankDetails?.branchNameAddress)}
              helperText={errors?.installment?.bankDetails?.branchNameAddress?.message}
              {...register("installment.bankDetails.branchNameAddress", { required: "Branch name and address are required." })}
            />
          </FormControl>
          <FormControl error={Boolean(errors?.installment?.bankDetails?.accountNumber)}>
            <Typography component="label" sx={labelSx}>Account Number <Box component="span" sx={{ color: "#d32f2f" }}>*</Box></Typography>
            <TextField
              fullWidth
              size="small"
              placeholder="Enter account number"
              sx={inputSx}
              error={Boolean(errors?.installment?.bankDetails?.accountNumber)}
              helperText={errors?.installment?.bankDetails?.accountNumber?.message}
              {...register("installment.bankDetails.accountNumber", {
                required: "Account number is required.",
                validate: (value) => Boolean(value.trim()) || "Account number is required."
              })}
            />
          </FormControl>
          <FormControl error={Boolean(errors?.installment?.bankDetails?.confirmAccountNumber)}>
            <Typography component="label" sx={labelSx}>Confirm Account Number <Box component="span" sx={{ color: "#d32f2f" }}>*</Box></Typography>
            <TextField
              fullWidth
              size="small"
              placeholder="Re-enter account number"
              sx={inputSx}
              error={Boolean(errors?.installment?.bankDetails?.confirmAccountNumber)}
              helperText={errors?.installment?.bankDetails?.confirmAccountNumber?.message}
              {...register("installment.bankDetails.confirmAccountNumber", {
                required: "Confirm account number is required.",
                validate: (value) => value.trim() === getValues("installment.bankDetails.accountNumber")?.trim()
                  || "Account numbers do not match."
              })}
            />
          </FormControl>
        </Box>

      </Paper>
    </Box>
  );
}

export default InstallmentStep;
