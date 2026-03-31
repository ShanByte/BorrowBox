import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileImage, Loader2, ShieldAlert, ShieldCheck, UploadCloud } from "lucide-react";
import toast from "react-hot-toast";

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
        selfieUrl: selfieUpload?.url
      });
    },
    onSuccess: async () => {
      toast.success("KYC submitted for admin review");
      setDocNumber("");
      setFrontFile(null);
      setBackFile(null);
      setSelfieFile(null);
      await queryClient.invalidateQueries({ queryKey: ["member", "kyc"] });
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      const fallbackMessage =
        error instanceof Error ? error.message : "Could not submit KYC";
      toast.error(axiosError.response?.data?.message || fallbackMessage);
    }
  });

  const canSubmit =
    !submitMutation.isPending &&
    docNumber.trim().length > 0 &&
    Boolean(frontFile) &&
    kycQuery.data?.canSubmit !== false;

  function renderFileInput(
    label: string,
    file: File | null,
    previewUrl: string | null,
    onChange: (file: File | null) => void,
    required?: boolean
  ) {
    return (
      <label className="block">
        <span className="text-sm font-medium text-slate-700">
          {label}
          {required ? " *" : ""}
        </span>
        <div className="mt-2 rounded-[24px] border border-dashed border-slate-300 bg-slate-50 p-4">
          <div className="flex items-start gap-3">
            <div className="rounded-2xl bg-white p-3 text-primary shadow-sm ring-1 ring-inset ring-slate-200">
              <UploadCloud className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-slate-900">
                {file ? file.name : "Choose an image"}
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                JPG, PNG, or WEBP up to 5 MB. This file will be uploaded securely and linked to
                your KYC submission.
              </p>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(event) => onChange(event.target.files?.[0] ?? null)}
                className="mt-3 block w-full text-sm text-slate-600 file:mr-4 file:rounded-2xl file:border-0 file:bg-primary file:px-4 file:py-2.5 file:text-sm file:font-medium file:text-white hover:file:bg-blue-700"
              />
            </div>
          </div>

          {previewUrl && (
            <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <img
                src={previewUrl}
                alt={label}
                className="h-44 w-full object-cover"
              />
            </div>
          )}
        </div>
      </label>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
          Verification
        </p>
        <h2 className="mt-2 text-3xl font-bold text-slate-900">Manage KYC documents</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
          Renters can submit KYC directly from the member app, and admins can continue reviewing
          those documents from the existing admin console.
        </p>
      </section>

      <div className="grid gap-6 xl:grid-cols-[420px_minmax(0,1fr)]">
        <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          {kycQuery.isPending ? (
            <div className="space-y-4">
              <div className="h-28 animate-pulse rounded-3xl bg-slate-100" />
              <div className="h-28 animate-pulse rounded-3xl bg-slate-100" />
            </div>
          ) : (
            <>
              <div className="flex items-start gap-4 rounded-[28px] bg-slate-50 p-5">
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
                  <p className="text-sm font-semibold text-slate-900">
                    Latest status: {formatStatusLabel(kycQuery.data?.latestStatus ?? "NOT_SUBMITTED")}
                  </p>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    {kycQuery.data?.requiredForRenting
                      ? "This platform currently requires KYC approval before renters can place an order."
                      : "KYC is optional right now, but verified members build more trust."}
                  </p>
                </div>
              </div>

              {kycQuery.data?.latestDocument?.rejectionReason && (
                <div className="mt-4 rounded-[28px] border border-red-200 bg-red-50 p-5">
                  <p className="text-sm font-semibold text-red-700">Last rejection reason</p>
                  <p className="mt-2 text-sm leading-6 text-red-900">
                    {kycQuery.data.latestDocument.rejectionReason}
                  </p>
                </div>
              )}

              <div className="mt-6 space-y-3">
                {kycQuery.data?.items.map((document) => (
                  <article
                    key={document.id}
                    className="rounded-[28px] border border-slate-200 bg-slate-50 p-4"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {formatStatusLabel(document.docType)}
                        </p>
                        <p className="mt-1 text-sm text-slate-500">
                          Submitted {formatDateTime(document.createdAt)}
                        </p>
                      </div>
                      <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary ring-1 ring-inset ring-blue-100">
                        {formatStatusLabel(document.status)}
                      </span>
                    </div>
                  </article>
                ))}

                {!kycQuery.data?.items.length && (
                  <div className="rounded-[28px] border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-500">
                    No KYC documents submitted yet.
                  </div>
                )}
              </div>
            </>
          )}
        </section>

        <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              New submission
            </p>
            <h3 className="mt-2 text-2xl font-semibold text-slate-900">Submit your KYC</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Upload your document images directly here. BorrowBox stores the uploaded image links
              for the admin review flow you already have in the backend and admin console.
            </p>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="text-sm font-medium text-slate-700">Document type</span>
              <select
                value={docType}
                onChange={(event) =>
                  setDocType(event.target.value as (typeof documentTypes)[number]["value"])
                }
                className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
              >
                {documentTypes.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-700">Document number</span>
              <input
                value={docNumber}
                onChange={(event) => setDocNumber(event.target.value)}
                className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
              />
            </label>

            <div className="md:col-span-2">
              {renderFileInput("Front image", frontFile, frontPreviewUrl, setFrontFile, true)}
            </div>

            {renderFileInput("Back image", backFile, backPreviewUrl, setBackFile)}
            {renderFileInput("Selfie image", selfieFile, selfiePreviewUrl, setSelfieFile)}
          </div>

          <div className="mt-4 rounded-[24px] border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-start gap-3">
              <div className="rounded-2xl bg-white p-3 text-slate-500 ring-1 ring-inset ring-slate-200">
                <FileImage className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">What gets saved</p>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  BorrowBox uploads the selected images first, then stores those secure image
                  links in the backend KYC record so admins can review them from the existing admin
                  console.
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => submitMutation.mutate()}
            className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Submit KYC
          </button>
        </section>
      </div>
    </div>
  );
}
