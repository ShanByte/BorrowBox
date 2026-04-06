import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileImage, Loader2, ShieldAlert, ShieldCheck, UploadCloud } from "lucide-react";
import toast from "react-hot-toast";

import { WorkspaceChip, WorkspaceHero, WorkspacePanel } from "../../components/member/WorkspacePrimitives";
import { getMyKyc, submitMyKyc, uploadKycImage } from "../../services/member.service";
import { formatDateTime, formatStatusLabel } from "../../utils/memberUi";

const documentTypes = [
  { value: "AADHAAR", label: "Aadhaar" },
  { value: "PAN", label: "PAN" },
  { value: "DRIVING_LICENSE", label: "Driving License" },
  { value: "PASSPORT", label: "Passport" }
] as const;

export function KycPage() {
  const queryClient = useQueryClient();
  const [docType, setDocType] = useState<(typeof documentTypes)[number]["value"]>("AADHAAR");
  const [docNumber, setDocNumber] = useState("");
  const [frontFile, setFrontFile] = useState<File | null>(null);
  const [backFile, setBackFile] = useState<File | null>(null);
  const [selfieFile, setSelfieFile] = useState<File | null>(null);
  const [frontPreviewUrl, setFrontPreviewUrl] = useState<string | null>(null);
  const [backPreviewUrl, setBackPreviewUrl] = useState<string | null>(null);
  const [selfiePreviewUrl, setSelfiePreviewUrl] = useState<string | null>(null);
  const [showNewSubmissionForm, setShowNewSubmissionForm] = useState(false);

  const kycQuery = useQuery({
    queryKey: ["member", "kyc", "page"],
    queryFn: getMyKyc
  });

  useEffect(() => {
    if (!frontFile) {
      setFrontPreviewUrl(null);
      return;
    }

    const nextUrl = URL.createObjectURL(frontFile);
    setFrontPreviewUrl(nextUrl);
    return () => URL.revokeObjectURL(nextUrl);
  }, [frontFile]);

  useEffect(() => {
    if (!backFile) {
      setBackPreviewUrl(null);
      return;
    }

    const nextUrl = URL.createObjectURL(backFile);
    setBackPreviewUrl(nextUrl);
    return () => URL.revokeObjectURL(nextUrl);
  }, [backFile]);

  useEffect(() => {
    if (!selfieFile) {
      setSelfiePreviewUrl(null);
      return;
    }

    const nextUrl = URL.createObjectURL(selfieFile);
    setSelfiePreviewUrl(nextUrl);
    return () => URL.revokeObjectURL(nextUrl);
  }, [selfieFile]);

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!frontFile) {
        throw new Error("Front image is required");
      }

      const [frontUpload, backUpload, selfieUpload] = await Promise.all([
        uploadKycImage(frontFile),
        backFile ? uploadKycImage(backFile) : Promise.resolve(null),
        selfieFile ? uploadKycImage(selfieFile) : Promise.resolve(null)
      ]);

      return submitMyKyc({
        docType,
        docNumber: docNumber.trim(),
        frontUrl: frontUpload.url,
        backUrl: backUpload?.url,
        selfieUrl: selfieUpload?.url,
        resubmit: kycQuery.data?.latestStatus === "APPROVED" && showNewSubmissionForm
      });
    },
    onSuccess: async () => {
      toast.success("KYC submitted for review");
      setDocNumber("");
      setFrontFile(null);
      setBackFile(null);
      setSelfieFile(null);
      setShowNewSubmissionForm(false);
      await queryClient.invalidateQueries({ queryKey: ["member", "kyc"] });
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      const fallbackMessage = error instanceof Error ? error.message : "Could not submit KYC";
      toast.error(axiosError.response?.data?.message || fallbackMessage);
    }
  });

  const canSubmit =
    !submitMutation.isPending &&
    docNumber.trim().length > 0 &&
    Boolean(frontFile) &&
    (
      kycQuery.data?.latestStatus === "APPROVED"
        ? showNewSubmissionForm
        : kycQuery.data?.canSubmit !== false
    );
  const isApproved = kycQuery.data?.latestStatus === "APPROVED";
  const shouldShowSubmissionForm = !isApproved || showNewSubmissionForm;

  function renderFileInput(
    label: string,
    file: File | null,
    previewUrl: string | null,
    onChange: (file: File | null) => void,
    required?: boolean
  ) {
    return (
      <label className="block">
        <span className="text-sm font-semibold text-ink">
          {label}
          {required ? " *" : ""}
        </span>
        <div className="mt-2 rounded-card border border-dashed border-slate-300 bg-slate-50 p-4">
          <div className="flex items-start gap-3">
            <div className="rounded-2xl bg-white p-3 text-primary shadow-sm ring-1 ring-inset ring-slate-200">
              <UploadCloud className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">{file ? file.name : "Choose an image"}</p>
              <p className="mt-1 text-xs leading-5 text-muted">
                JPG, PNG, or WEBP up to 5 MB. This file will be uploaded securely and linked to your KYC submission.
              </p>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(event) => onChange(event.target.files?.[0] ?? null)}
                className="mt-3 block w-full text-sm text-slate-600 file:mr-4 file:rounded-xl file:border-0 file:bg-accent file:px-4 file:py-2.5 file:text-sm file:font-semibold file:text-white hover:file:bg-accent-700"
              />
            </div>
          </div>

          {previewUrl ? (
            <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <img src={previewUrl} alt={label} className="h-44 w-full object-cover" />
            </div>
          ) : null}
        </div>
      </label>
    );
  }

  return (
    <div className="space-y-6">
      <WorkspaceHero
        kicker="Verification"
        title="Manage KYC documents from one place."
        description="Upload documents directly here, keep track of the latest review state, and make it easier for admins to verify your account quickly."
        stats={[
          { label: "Status", value: formatStatusLabel(kycQuery.data?.latestStatus ?? "NOT_SUBMITTED"), detail: "Current review state" },
          { label: "Requirement", value: kycQuery.data?.requiredForRenting ? "Required" : "Optional", detail: "Before renter checkout" }
        ]}
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <WorkspacePanel
          kicker="History"
          title="Previous submissions"
          description="Review the latest KYC state and past submissions without leaving the member area."
        >
          {kycQuery.isPending ? (
            <div className="space-y-4">
              <div className="h-28 animate-pulse rounded-card bg-slate-200/80" />
              <div className="h-28 animate-pulse rounded-card bg-slate-200/80" />
            </div>
          ) : (
            <>
              <div className="flex items-start gap-4 rounded-card bg-slate-50 p-5">
                <div
                  className={`rounded-2xl p-3 ${
                    kycQuery.data?.latestStatus === "APPROVED"
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-amber-100 text-amber-700"
                  }`}
                >
                  {kycQuery.data?.latestStatus === "APPROVED" ? (
                    <ShieldCheck className="h-5 w-5" />
                  ) : (
                    <ShieldAlert className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">
                    Latest status: {formatStatusLabel(kycQuery.data?.latestStatus ?? "NOT_SUBMITTED")}
                  </p>
                  <p className="mt-2 text-sm leading-6 text-muted">
                    {kycQuery.data?.requiredForRenting
                      ? "This platform currently requires KYC approval before renters can place an order."
                      : "KYC is optional right now, but verified members still build more trust."}
                  </p>
                </div>
              </div>

              {kycQuery.data?.latestDocument?.rejectionReason ? (
                <div className="mt-4 rounded-card border border-red-200 bg-red-50 p-5">
                  <p className="text-sm font-semibold text-red-700">Last rejection reason</p>
                  <p className="mt-2 text-sm leading-6 text-red-900">
                    {kycQuery.data.latestDocument.rejectionReason}
                  </p>
                </div>
              ) : null}

              <div className="mt-6 grid gap-3 md:grid-cols-2">
                {kycQuery.data?.items.map((document) => (
                  <article key={document.id} className="rounded-card border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-ink">{formatStatusLabel(document.docType)}</p>
                        <p className="mt-1 text-sm text-muted">Submitted {formatDateTime(document.createdAt)}</p>
                      </div>
                      <WorkspaceChip tone="navy">{formatStatusLabel(document.status)}</WorkspaceChip>
                    </div>
                  </article>
                ))}

                {!kycQuery.data?.items.length ? (
                  <div className="rounded-card border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-muted">
                    No KYC documents submitted yet.
                  </div>
                ) : null}
              </div>
            </>
          )}
        </WorkspacePanel>

        {shouldShowSubmissionForm ? (
          <WorkspacePanel
            kicker={isApproved ? "Create New KYC" : "New submission"}
            title="Submit your KYC"
            description="Upload document images directly here. BorrowBox stores the uploaded image links for the admin review flow you already have in the backend and admin console."
          >
            <div className="grid gap-4 md:grid-cols-2">
              <label className="block">
                <span className="text-sm font-semibold text-ink">Document type</span>
                <select
                  value={docType}
                  onChange={(event) => setDocType(event.target.value as (typeof documentTypes)[number]["value"])}
                  className="input-shell mt-2 bg-white text-sm text-ink outline-none"
                >
                  {documentTypes.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-sm font-semibold text-ink">Document number</span>
                <div className="input-shell mt-2">
                  <input
                    value={docNumber}
                    onChange={(event) => setDocNumber(event.target.value)}
                    className="w-full bg-transparent text-sm text-ink outline-none"
                  />
                </div>
              </label>

              <div className="md:col-span-2">
                {renderFileInput("Front image", frontFile, frontPreviewUrl, setFrontFile, true)}
              </div>

              {renderFileInput("Back image", backFile, backPreviewUrl, setBackFile)}
              {renderFileInput("Selfie image", selfieFile, selfiePreviewUrl, setSelfieFile)}
            </div>

            <div className="mt-4 rounded-card border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-start gap-3">
                <div className="rounded-2xl bg-white p-3 text-slate-500 ring-1 ring-inset ring-slate-200">
                  <FileImage className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">What gets saved</p>
                  <p className="mt-1 text-sm leading-6 text-muted">
                    BorrowBox uploads the selected images first, then stores those secure image links in the backend KYC record so admins can review them from the existing admin console.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={!canSubmit}
                onClick={() => submitMutation.mutate()}
                className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white transition-all hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {isApproved ? "Submit new KYC" : "Submit KYC"}
              </button>
              {isApproved ? (
                <button
                  type="button"
                  onClick={() => setShowNewSubmissionForm(false)}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-primary transition-all hover:border-primary"
                >
                  Cancel
                </button>
              ) : null}
            </div>
          </WorkspacePanel>
        ) : (
          <WorkspacePanel
            kicker="Approved"
            title="KYC already approved"
            description="Your latest verification is approved, so the submit form is hidden until you explicitly start a new KYC submission."
          >
            <div className="rounded-card border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
              Your current KYC is approved. Create a new submission only if you need to replace the
              document on file.
            </div>
            {kycQuery.data?.canCreateNewSubmission ? (
              <button
                type="button"
                onClick={() => setShowNewSubmissionForm(true)}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white transition-all hover:bg-accent-700"
              >
                Create New KYC
              </button>
            ) : null}
          </WorkspacePanel>
        )}
      </div>
    </div>
  );
}
