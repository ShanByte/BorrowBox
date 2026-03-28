import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, ShieldCheck, ShieldAlert } from "lucide-react";
import toast from "react-hot-toast";

import { getMyKyc, submitMyKyc } from "../../services/member.service";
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
  const [frontUrl, setFrontUrl] = useState("");
  const [backUrl, setBackUrl] = useState("");
  const [selfieUrl, setSelfieUrl] = useState("");

  const kycQuery = useQuery({
    queryKey: ["member", "kyc", "page"],
    queryFn: getMyKyc
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      submitMyKyc({
        docType,
        docNumber: docNumber.trim(),
        frontUrl: frontUrl.trim(),
        backUrl: backUrl.trim() || undefined,
        selfieUrl: selfieUrl.trim() || undefined
      }),
    onSuccess: async () => {
      toast.success("KYC submitted for admin review");
      setDocNumber("");
      setFrontUrl("");
      setBackUrl("");
      setSelfieUrl("");
      await queryClient.invalidateQueries({ queryKey: ["member", "kyc"] });
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not submit KYC");
    }
  });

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
              Paste secure document URLs for now. Admins can approve or reject the submission from
              the admin console, and renters will be allowed to order once approval is complete.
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

            <label className="block md:col-span-2">
              <span className="text-sm font-medium text-slate-700">Front image URL</span>
              <input
                value={frontUrl}
                onChange={(event) => setFrontUrl(event.target.value)}
                className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
              />
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-700">Back image URL</span>
              <input
                value={backUrl}
                onChange={(event) => setBackUrl(event.target.value)}
                className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
              />
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-700">Selfie URL</span>
              <input
                value={selfieUrl}
                onChange={(event) => setSelfieUrl(event.target.value)}
                className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
              />
            </label>
          </div>

          <button
            type="button"
            disabled={
              submitMutation.isPending ||
              !docNumber.trim() ||
              !frontUrl.trim() ||
              kycQuery.data?.canSubmit === false
            }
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
