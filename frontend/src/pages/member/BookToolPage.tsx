import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, CheckCircle2, Clock3, Loader2, Wallet } from "lucide-react";
import toast from "react-hot-toast";
import { Link, useParams, useSearchParams } from "react-router-dom";

import { WorkspaceChip, WorkspaceHero, WorkspacePanel } from "../../components/member/WorkspacePrimitives";
import { createRentalOrder, getMyKyc, getPublicTool } from "../../services/member.service";
import { getPublicToolAvailability, type PublicToolAvailabilityResponse } from "../../services/publicTool.service";
import { getRenterProfile, initiateRenterPayment, previewRentalOrder, verifyGatewayPayment } from "../../services/renter.service";
import { useAuthStore } from "../../store/authStore";
import {
  calculateHourlyDuration,
  calculateInclusiveDays,
  formatPricingModeLabel,
  type PricingMode,
  type RentalOrderPayload,
  type SlotKey
} from "../../utils/rentalModes";
import { formatCurrency, formatDateTime, formatStatusLabel, toDateTimeLocalValue, toIsoFromLocalDateTime } from "../../utils/memberUi";
import { openRazorpayCheckout, RazorpayCheckoutDismissedError } from "../../utils/razorpay";

function buildDateInputValue(offsetDays: number) {
  const value = new Date();
  value.setDate(value.getDate() + offsetDays);
  const offsetMs = value.getTimezoneOffset() * 60000;
  return new Date(value.getTime() - offsetMs).toISOString().slice(0, 10);
}

function buildDateTimeInputValue(offsetDays: number, hour: number) {
  const value = new Date();
  value.setDate(value.getDate() + offsetDays);
  value.setHours(hour, 0, 0, 0);
  return toDateTimeLocalValue(value);
}

function isPricingMode(value: string | null): value is PricingMode {
  return value === "DAILY" || value === "HOURLY" || value === "SLOT_BASED";
}

function isSlotKey(value: string | null): value is SlotKey {
  return value === "MORNING" || value === "AFTERNOON" || value === "EVENING";
}

function getEnabledPricingModes(pricing: {
  day: { enabled: boolean };
  hour: { enabled: boolean };
  slot: { enabled: boolean };
}) {
  return [
    pricing.day.enabled ? "DAILY" : null,
    pricing.hour.enabled ? "HOURLY" : null,
    pricing.slot.enabled ? "SLOT_BASED" : null
  ].filter((value): value is PricingMode => value !== null);
}

function getModeRate(
  pricing: {
    day: { rate: number | null };
    hour: { rate: number | null };
    slot: { rate: number | null };
  },
  mode: PricingMode
) {
  if (mode === "HOURLY") {
    return pricing.hour.rate ?? 0;
  }

  if (mode === "SLOT_BASED") {
    return pricing.slot.rate ?? 0;
  }

  return pricing.day.rate ?? 0;
}

function getStatusTone(status: "AVAILABLE" | "PARTIAL" | "UNAVAILABLE") {
  if (status === "AVAILABLE") return "success" as const;
  if (status === "PARTIAL") return "gold" as const;
  return "danger" as const;
}

function getSelectedAvailability(
  availability: PublicToolAvailabilityResponse | undefined,
  mode: PricingMode,
  hourlyStart: string,
  hourlyEnd: string,
  slotKey: SlotKey
) {
  if (!availability) {
    return {
      status: "AVAILABLE" as const,
      reason: "Choose a date to load live availability."
    };
  }

  if (mode === "HOURLY") {
    const start = new Date(toIsoFromLocalDateTime(hourlyStart));
    const end = new Date(toIsoFromLocalDateTime(hourlyEnd));
    const blockedHour = availability.hourly.find((hourWindow) => {
      const hourStart = new Date(hourWindow.startDatetime);
      const hourEnd = new Date(hourWindow.endDatetime);
      return start < hourEnd && end > hourStart && !hourWindow.bookable;
    });

    if (blockedHour) {
      return {
        status: "UNAVAILABLE" as const,
        reason: blockedHour.reason ?? "Part of the selected hourly range is blocked."
      };
    }

    return {
      status: "AVAILABLE" as const,
      reason: "The selected hourly range is currently open."
    };
  }

  if (mode === "SLOT_BASED") {
    const slot = availability.slots.find((item) => item.key === slotKey);
    return {
      status: slot?.status ?? "AVAILABLE",
      reason:
        slot?.reason ??
        (slot?.bookable ? "The selected slot is currently open." : "The selected slot is not available.")
    };
  }

  return {
    status: availability.day.status,
    reason:
      availability.day.reason ??
      (availability.day.bookable ? "This date is open for a full day booking." : "This date is not open for a full day booking.")
  };
}

const steps = [
  { id: 1, label: "Mode & Schedule" },
  { id: 2, label: "Delivery" },
  { id: 3, label: "Review" }
] as const;

export function BookToolPage() {
  const { toolId = "" } = useParams();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const initialModeParam = searchParams.get("mode");
  const initialSlotKeyParam = searchParams.get("slotKey");
  const [step, setStep] = useState<(typeof steps)[number]["id"]>(1);
  const [mode, setMode] = useState<PricingMode>(isPricingMode(initialModeParam) ? initialModeParam : "DAILY");
  const [dayStartDate, setDayStartDate] = useState(searchParams.get("startDate") ?? buildDateInputValue(1));
  const [dayEndDate, setDayEndDate] = useState(searchParams.get("endDate") ?? buildDateInputValue(2));
  const [hourlyStartDatetime, setHourlyStartDatetime] = useState(searchParams.get("startDatetime") ?? buildDateTimeInputValue(1, 9));
  const [hourlyEndDatetime, setHourlyEndDatetime] = useState(searchParams.get("endDatetime") ?? buildDateTimeInputValue(1, 13));
  const [slotStartDate, setSlotStartDate] = useState(searchParams.get("startDate") ?? buildDateInputValue(1));
  const [slotEndDate, setSlotEndDate] = useState(searchParams.get("endDate") ?? buildDateInputValue(1));
  const [slotKey, setSlotKey] = useState<SlotKey>(isSlotKey(initialSlotKeyParam) ? initialSlotKeyParam : "MORNING");
  const [quantity, setQuantity] = useState("1");
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryCity, setDeliveryCity] = useState("");
  const [deliveryPincode, setDeliveryPincode] = useState("");
  const [deliveryNotes, setDeliveryNotes] = useState("");
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [paymentCompleted, setPaymentCompleted] = useState(false);

  const toolQuery = useQuery({
    queryKey: ["renter", "book-tool", toolId],
    queryFn: () => getPublicTool(toolId),
    enabled: Boolean(toolId)
  });

  const profileQuery = useQuery({
    queryKey: ["renter", "profile", "book-tool"],
    queryFn: getRenterProfile
  });

  const kycQuery = useQuery({
    queryKey: ["member", "kyc", "book-tool"],
    queryFn: getMyKyc
  });

  useEffect(() => {
    const defaultAddress = profileQuery.data?.savedAddresses.find((address) => address.isDefault);
    if (!defaultAddress || selectedAddressId) return;
    setSelectedAddressId(defaultAddress.id);
    setDeliveryAddress(defaultAddress.addressText);
    setDeliveryCity(defaultAddress.city ?? "");
    setDeliveryPincode(defaultAddress.pincode ?? "");
    setDeliveryNotes(defaultAddress.deliveryNotes ?? "");
  }, [profileQuery.data, selectedAddressId]);

  useEffect(() => {
    if (!toolQuery.data) return;
    const enabledModes = getEnabledPricingModes(toolQuery.data.pricing);
    if (!enabledModes.includes(mode)) setMode(toolQuery.data.pricing.preferredMode);
  }, [mode, toolQuery.data]);

  const enabledModes = useMemo(
    () => (toolQuery.data ? getEnabledPricingModes(toolQuery.data.pricing) : []),
    [toolQuery.data]
  );

  const selectedDateForAvailability =
    mode === "HOURLY" ? hourlyStartDatetime.slice(0, 10) : mode === "SLOT_BASED" ? slotStartDate : dayStartDate;

  const availabilityQuery = useQuery({
    queryKey: ["public", "tool-availability", toolId, selectedDateForAvailability],
    queryFn: () => getPublicToolAvailability(toolId, { date: selectedDateForAvailability, lookaheadDays: 10 }),
    enabled: Boolean(toolId) && Boolean(selectedDateForAvailability)
  });

  const parsedQuantity = Number(quantity);
  const scheduleReady = useMemo(() => {
    if (mode === "HOURLY") {
      return Boolean(hourlyStartDatetime) &&
        Boolean(hourlyEndDatetime) &&
        hourlyStartDatetime.slice(0, 10) === hourlyEndDatetime.slice(0, 10) &&
        new Date(hourlyEndDatetime).getTime() > new Date(hourlyStartDatetime).getTime();
    }

    if (mode === "SLOT_BASED") {
      return Boolean(slotStartDate) && Boolean(slotEndDate) && slotEndDate >= slotStartDate;
    }

    return Boolean(dayStartDate) && Boolean(dayEndDate) && dayEndDate >= dayStartDate;
  }, [dayEndDate, dayStartDate, hourlyEndDatetime, hourlyStartDatetime, mode, slotEndDate, slotStartDate]);

  const deliveryReady =
    deliveryAddress.trim().length >= 3 &&
    deliveryCity.trim().length >= 2 &&
    /^\d{6}$/.test(deliveryPincode.trim());

  const rentalPayload: RentalOrderPayload | null = useMemo(() => {
    if (!scheduleReady) return null;

    if (mode === "HOURLY") {
      return {
        pricingMode: "HOURLY",
        startDatetime: toIsoFromLocalDateTime(hourlyStartDatetime),
        endDatetime: toIsoFromLocalDateTime(hourlyEndDatetime)
      };
    }

    if (mode === "SLOT_BASED") {
      return {
        pricingMode: "SLOT_BASED",
        startDate: slotStartDate,
        endDate: slotEndDate,
        slotKey
      };
    }

    return {
      pricingMode: "DAILY",
      startDate: dayStartDate,
      endDate: dayEndDate
    };
  }, [dayEndDate, dayStartDate, hourlyEndDatetime, hourlyStartDatetime, mode, scheduleReady, slotEndDate, slotKey, slotStartDate]);

  const previewPayload = useMemo(() => {
    if (!rentalPayload || !deliveryReady || !Number.isFinite(parsedQuantity) || parsedQuantity <= 0) {
      return null;
    }

    return {
      toolId,
      quantity: parsedQuantity,
      deliveryAddress: deliveryAddress.trim(),
      deliveryCity: deliveryCity.trim(),
      deliveryPincode: deliveryPincode.trim(),
      deliveryNotes: deliveryNotes.trim() || undefined,
      ...rentalPayload
    };
  }, [deliveryAddress, deliveryCity, deliveryNotes, deliveryPincode, deliveryReady, parsedQuantity, rentalPayload, toolId]);

  const previewQuery = useQuery({
    queryKey: ["renter", "order-preview", previewPayload],
    queryFn: () => previewRentalOrder(previewPayload!),
    enabled: step === 3 && Boolean(previewPayload),
    retry: false
  });

  const createOrderMutation = useMutation({
    mutationFn: () => createRentalOrder(previewPayload!),
    onSuccess: async (result) => {
      toast.success("Order created successfully");
      setCreatedOrderId(result.id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "orders"] }),
        queryClient.invalidateQueries({ queryKey: ["renter", "orders"] })
      ]);
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { status?: number; data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not create the order");
      if (axiosError.response?.status === 403) setStep(2);
    }
  });

  const paymentMutation = useMutation({
    mutationFn: async () => {
      const paymentIntent = await initiateRenterPayment(createdOrderId!, user!.id);
      if (paymentIntent.alreadyPaid) return { alreadyPaid: true };

      const checkoutResult = await openRazorpayCheckout({
        keyId: paymentIntent.keyId,
        amountPaise: paymentIntent.amountPaise,
        currency: paymentIntent.currency,
        razorpayOrderId: paymentIntent.razorpayOrderId,
        name: "BorrowBox",
        description: `Advance payment for ${toolQuery.data?.name ?? "your booking"}`,
        prefill: {
          name: user?.name,
          email: user?.email
        }
      });

      await verifyGatewayPayment({
        razorpayOrderId: checkoutResult.razorpayOrderId,
        razorpayPaymentId: checkoutResult.razorpayPaymentId,
        razorpaySignature: checkoutResult.razorpaySignature
      });

      return { alreadyPaid: false };
    },
    onSuccess: async (result) => {
      setPaymentCompleted(true);
      toast.success(result.alreadyPaid ? "This booking is already paid" : "Payment completed successfully");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "orders"] }),
        queryClient.invalidateQueries({ queryKey: ["renter", "orders"] }),
        createdOrderId ? queryClient.invalidateQueries({ queryKey: ["renter", "order", createdOrderId] }) : Promise.resolve()
      ]);
    },
    onError: (error: unknown) => {
      if (error instanceof RazorpayCheckoutDismissedError) {
        toast("Checkout cancelled before payment completed");
        return;
      }

      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || (error as Error).message || "Payment could not be completed right now");
    }
  });

  const selectedAvailability = getSelectedAvailability(availabilityQuery.data, mode, hourlyStartDatetime, hourlyEndDatetime, slotKey);
  const checkoutBlocked = kycQuery.data?.requiredForRenting && kycQuery.data.latestStatus !== "APPROVED";
  const selectedAddress = profileQuery.data?.savedAddresses.find((address) => address.id === selectedAddressId);

  const localEstimate = useMemo(() => {
    if (!toolQuery.data) return null;

    if (mode === "HOURLY") {
      const hours = calculateHourlyDuration(hourlyStartDatetime, hourlyEndDatetime);
      const rate = getModeRate(toolQuery.data.pricing, mode);
      return {
        summary: `${hours} hour${hours === 1 ? "" : "s"} x ${formatCurrency(rate)}`,
        toolPrice: hours * rate,
        total: hours * rate + toolQuery.data.securityDeposit
      };
    }

    if (mode === "SLOT_BASED") {
      const slotCount = calculateInclusiveDays(slotStartDate, slotEndDate);
      const rate = getModeRate(toolQuery.data.pricing, mode);
      return {
        summary: `${slotCount} slot${slotCount === 1 ? "" : "s"} x ${formatCurrency(rate)}`,
        toolPrice: slotCount * rate,
        total: slotCount * rate + toolQuery.data.securityDeposit
      };
    }

    const days = calculateInclusiveDays(dayStartDate, dayEndDate);
    const rate = getModeRate(toolQuery.data.pricing, mode);
    return {
      summary: `${days} day${days === 1 ? "" : "s"} x ${formatCurrency(rate)}`,
      toolPrice: days * rate,
      total: days * rate + toolQuery.data.securityDeposit
    };
  }, [dayEndDate, dayStartDate, hourlyEndDatetime, hourlyStartDatetime, mode, slotEndDate, slotStartDate, toolQuery.data]);

  if (!toolQuery.data) {
    return (
      <section className="rounded-[28px] border border-slate-200 bg-white p-8 text-sm text-slate-500 shadow-sm">
        Loading booking flow...
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <WorkspaceHero
        kicker="Booking wizard"
        title={`Book ${toolQuery.data.name} with the right rental mode`}
        description="Choose daily, hourly, or slot pricing, review the live availability for the selected date, then create the order with the same server-side quote logic used in checkout."
        actions={
          <div className="flex flex-wrap gap-2">
            {steps.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id <= step || (item.id === 2 && scheduleReady) || (item.id === 3 && scheduleReady && deliveryReady)) {
                    setStep(item.id);
                  }
                }}
                className={`rounded-full px-4 py-2 text-sm font-medium transition ${step === item.id ? "bg-accent text-white" : "bg-white/10 text-white hover:bg-white/20"}`}
              >
                {item.id}. {item.label}
              </button>
            ))}
          </div>
        }
        stats={[
          { label: "Mode", value: formatPricingModeLabel(mode), detail: "Current selection" },
          { label: "Starting price", value: formatCurrency(toolQuery.data.pricing.startingPrice), detail: "Lowest enabled rate" },
          { label: "Availability", value: selectedAvailability.status, detail: selectedDateForAvailability },
          { label: "Estimate", value: formatCurrency(localEstimate?.total ?? 0), detail: "Includes deposit" }
        ]}
      />

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <section className="space-y-6">
          {step === 1 && (
            <WorkspacePanel
              kicker="Step 1"
              title="Choose your rental mode"
              description="Only the enabled pricing modes for this listing appear here. BorrowBox translates the same bookings across day, hour, and slot availability."
            >
              <div className="grid gap-4 lg:grid-cols-3">
                {enabledModes.map((pricingMode) => (
                  <button
                    key={pricingMode}
                    type="button"
                    onClick={() => setMode(pricingMode)}
                    className={`rounded-card border p-5 text-left transition-all ${mode === pricingMode ? "border-accent bg-[#eef8f5] shadow-card-hover" : "border-slate-200 bg-white hover:-translate-y-1 hover:shadow-card-hover"}`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="section-kicker">{formatPricingModeLabel(pricingMode)}</p>
                        <h3 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
                          {formatCurrency(getModeRate(toolQuery.data.pricing, pricingMode))}/{pricingMode === "HOURLY" ? "hour" : pricingMode === "SLOT_BASED" ? "slot" : "day"}
                        </h3>
                      </div>
                      <div className="rounded-2xl bg-slate-100 p-3 text-primary">
                        {pricingMode === "HOURLY" ? <Clock3 className="h-5 w-5" /> : <CalendarDays className="h-5 w-5" />}
                      </div>
                    </div>
                    <span className={`mt-5 inline-flex rounded-xl px-4 py-2 text-sm font-semibold ${mode === pricingMode ? "bg-accent text-white" : "border border-slate-200 text-primary"}`}>
                      {mode === pricingMode ? "Selected" : "Select"}
                    </span>
                  </button>
                ))}
              </div>

              <div className="mt-6 rounded-card border border-slate-200 bg-slate-50 p-5">
                {mode === "DAILY" ? (
                  <div className="grid gap-4 md:grid-cols-3">
                    <label className="block">
                      <span className="text-sm font-medium text-slate-700">Start date</span>
                      <input type="date" value={dayStartDate} onChange={(event) => setDayStartDate(event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-accent" />
                    </label>
                    <label className="block">
                      <span className="text-sm font-medium text-slate-700">End date</span>
                      <input type="date" value={dayEndDate} min={dayStartDate} onChange={(event) => setDayEndDate(event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-accent" />
                    </label>
                    <label className="block">
                      <span className="text-sm font-medium text-slate-700">Quantity</span>
                      <input type="number" min="1" max="20" value={quantity} onChange={(event) => setQuantity(event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-accent" />
                    </label>
                  </div>
                ) : null}

                {mode === "HOURLY" ? (
                  <div className="grid gap-4 md:grid-cols-3">
                    <label className="block">
                      <span className="text-sm font-medium text-slate-700">Start time</span>
                      <input type="datetime-local" value={hourlyStartDatetime} onChange={(event) => setHourlyStartDatetime(event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-accent" />
                    </label>
                    <label className="block">
                      <span className="text-sm font-medium text-slate-700">End time</span>
                      <input type="datetime-local" value={hourlyEndDatetime} onChange={(event) => setHourlyEndDatetime(event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-accent" />
                    </label>
                    <label className="block">
                      <span className="text-sm font-medium text-slate-700">Quantity</span>
                      <input type="number" min="1" max="20" value={quantity} onChange={(event) => setQuantity(event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-accent" />
                    </label>
                  </div>
                ) : null}

                {mode === "SLOT_BASED" ? (
                  <div className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-3">
                      <label className="block">
                        <span className="text-sm font-medium text-slate-700">Start date</span>
                        <input type="date" value={slotStartDate} onChange={(event) => setSlotStartDate(event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-accent" />
                      </label>
                      <label className="block">
                        <span className="text-sm font-medium text-slate-700">End date</span>
                        <input type="date" value={slotEndDate} min={slotStartDate} onChange={(event) => setSlotEndDate(event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-accent" />
                      </label>
                      <label className="block">
                        <span className="text-sm font-medium text-slate-700">Quantity</span>
                        <input type="number" min="1" max="20" value={quantity} onChange={(event) => setQuantity(event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-accent" />
                      </label>
                    </div>
                    <div className="grid gap-3 md:grid-cols-3">
                      {toolQuery.data.pricing.slot.slots.map((slot) => (
                        <button
                          key={slot.key}
                          type="button"
                          onClick={() => setSlotKey(slot.key)}
                          className={`rounded-2xl border p-4 text-left transition ${slotKey === slot.key ? "border-accent bg-[#eef8f5]" : "border-slate-200 bg-white hover:border-primary"}`}
                        >
                          <p className="text-sm font-semibold text-ink">{slot.label}</p>
                          <p className="mt-2 text-sm text-muted">{String(slot.startHour).padStart(2, "0")}:00 to {String(slot.endHour).padStart(2, "0")}:00</p>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="mt-6 rounded-card border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="section-kicker">Availability snapshot</p>
                    <h3 className="mt-2 text-xl font-extrabold tracking-tight text-ink">{selectedDateForAvailability}</h3>
                  </div>
                  <WorkspaceChip tone={getStatusTone(selectedAvailability.status)}>{selectedAvailability.status}</WorkspaceChip>
                </div>
                <p className="mt-3 text-sm leading-6 text-muted">{selectedAvailability.reason}</p>

                {availabilityQuery.isPending ? (
                  <div className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading live availability...
                  </div>
                ) : availabilityQuery.data ? (
                  <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
                    {availabilityQuery.data.calendar.map((day) => (
                      <div key={day.date} className={`rounded-2xl border px-3 py-3 text-center ${day.status === "AVAILABLE" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : day.status === "PARTIAL" ? "border-amber-200 bg-amber-50 text-amber-700" : "border-red-200 bg-red-50 text-red-700"}`}>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.16em]">{day.date.slice(5)}</p>
                        <p className="mt-1 text-sm font-bold">{day.status}</p>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>

              <button type="button" disabled={!scheduleReady} onClick={() => setStep(2)} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white transition hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-60">
                Continue to delivery
                <ArrowRight className="h-4 w-4" />
              </button>
            </WorkspacePanel>
          )}

          {step === 2 ? (
            <WorkspacePanel
              kicker="Step 2"
              title="Delivery details"
              description="Use a saved address or enter a new one. BorrowBox estimates the route from the written address, city, and pincode."
            >
              {profileQuery.data?.savedAddresses.length ? (
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Saved address</span>
                  <select
                    value={selectedAddressId}
                    onChange={(event) => {
                      const nextAddress = profileQuery.data.savedAddresses.find((address) => address.id === event.target.value);
                      setSelectedAddressId(event.target.value);
                      if (nextAddress) {
                        setDeliveryAddress(nextAddress.addressText);
                        setDeliveryCity(nextAddress.city ?? "");
                        setDeliveryPincode(nextAddress.pincode ?? "");
                        setDeliveryNotes(nextAddress.deliveryNotes ?? "");
                      }
                    }}
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-accent"
                  >
                    <option value="">Select a saved address</option>
                    {profileQuery.data.savedAddresses.map((address) => (
                      <option key={address.id} value={address.id}>
                        {address.label} {address.isDefault ? "(Default)" : ""}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              <div className="mt-6 grid gap-4">
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Delivery address</span>
                  <textarea rows={3} value={deliveryAddress} onChange={(event) => setDeliveryAddress(event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-accent" />
                </label>
                <div className="grid gap-4 md:grid-cols-2">
                  <label className="block">
                    <span className="text-sm font-medium text-slate-700">City</span>
                    <input value={deliveryCity} onChange={(event) => setDeliveryCity(event.target.value)} className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-accent" />
                  </label>
                  <label className="block">
                    <span className="text-sm font-medium text-slate-700">Pincode</span>
                    <input inputMode="numeric" maxLength={6} value={deliveryPincode} onChange={(event) => setDeliveryPincode(event.target.value.replace(/\D/g, "").slice(0, 6))} className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-accent" />
                  </label>
                </div>
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Delivery notes</span>
                  <textarea rows={2} value={deliveryNotes} onChange={(event) => setDeliveryNotes(event.target.value)} placeholder="Gate number, floor, or landmark details." className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-accent" />
                </label>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button type="button" onClick={() => setStep(1)} className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-primary transition hover:border-primary">
                  Back
                </button>
                <button type="button" disabled={!deliveryReady} onClick={() => setStep(3)} className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white transition hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-60">
                  Continue to review
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
              {!deliveryReady ? (
                <p className="mt-3 text-sm text-amber-700">
                  Add a short delivery address, city, and 6-digit pincode to continue.
                </p>
              ) : null}
            </WorkspacePanel>
          ) : null}

          {step === 3 ? (
            <WorkspacePanel
              kicker="Step 3"
              title="Review the live quote"
              description="This preview uses the same mode-aware pricing and availability checks as real order creation."
            >
              {checkoutBlocked ? (
                <div className="rounded-[28px] border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
                  KYC status is {formatStatusLabel(kycQuery.data?.latestStatus ?? "NOT_SUBMITTED")}. Approved KYC is required before checkout.
                  <div className="mt-3">
                    <Link to="/app/kyc" className="font-semibold text-amber-900 underline">Open KYC page</Link>
                  </div>
                </div>
              ) : null}

              {previewQuery.isFetching ? (
                <div className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Calculating the live quote...
                </div>
              ) : previewQuery.data ? (
                <div className="space-y-5">
                  <div className="rounded-3xl bg-slate-50 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium text-slate-500">Rental mode</p>
                        <p className="mt-2 text-lg font-semibold text-ink">
                          {formatPricingModeLabel(previewQuery.data.pricingMode)}
                          {previewQuery.data.slotLabel ? ` - ${previewQuery.data.slotLabel}` : ""}
                        </p>
                        <p className="mt-2 text-sm text-muted">
                          {formatDateTime(previewQuery.data.rentalWindow.startDatetime)} to {formatDateTime(previewQuery.data.rentalWindow.endDatetime)}
                        </p>
                      </div>
                      <WorkspaceChip tone="navy">
                        {formatCurrency(previewQuery.data.priceBreakdown.unitRate)}/{previewQuery.data.priceBreakdown.unitLabel}
                      </WorkspaceChip>
                    </div>
                  </div>

                  <div className="rounded-3xl bg-slate-950 p-5 text-white">
                    <div className="space-y-3 text-sm">
                      <div className="flex items-center justify-between gap-3">
                        <span>Tool price</span>
                        <span>{formatCurrency(previewQuery.data.priceBreakdown.toolPrice)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span>Delivery charge</span>
                        <span>{formatCurrency(previewQuery.data.priceBreakdown.deliveryCharge)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span>Platform fee</span>
                        <span>{formatCurrency(previewQuery.data.priceBreakdown.platformFeeRenter)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span>Security deposit</span>
                        <span>{formatCurrency(previewQuery.data.priceBreakdown.securityDeposit)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-3 border-t border-white/15 pt-3 font-semibold">
                        <span>Total amount</span>
                        <span>{formatCurrency(previewQuery.data.priceBreakdown.totalAmount)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : previewQuery.error ? (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                  {(previewQuery.error as { response?: { data?: { message?: string } } }).response?.data?.message ?? "The booking preview could not be calculated."}
                </div>
              ) : null}

              <div className="mt-6 flex flex-wrap gap-3">
                <button type="button" onClick={() => setStep(2)} className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-primary transition hover:border-primary">
                  Back
                </button>
                <button type="button" disabled={createOrderMutation.isPending || !previewQuery.data || checkoutBlocked} onClick={() => createOrderMutation.mutate()} className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white transition hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-60">
                  {createOrderMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Create order
                </button>
              </div>
            </WorkspacePanel>
          ) : null}
        </section>
        <section className="space-y-6">
          <article className="product-card border border-slate-200 p-6">
            <h3 className="text-2xl font-extrabold tracking-tight text-ink">{toolQuery.data.name}</h3>
            <p className="mt-2 text-sm leading-6 text-muted">
              {toolQuery.data.description || "This tool is ready to rent from the BorrowBox marketplace."}
            </p>

            <div className="mt-5 flex flex-wrap gap-2">
              {enabledModes.map((pricingMode) => (
                <WorkspaceChip key={pricingMode} tone={pricingMode === mode ? "accent" : "default"}>
                  {formatPricingModeLabel(pricingMode)} {formatCurrency(getModeRate(toolQuery.data.pricing, pricingMode))}
                </WorkspaceChip>
              ))}
            </div>

            <div className="mt-5 space-y-3 text-sm text-slate-600">
              <div className="flex items-center justify-between gap-3">
                <span>Current mode</span>
                <span>{formatPricingModeLabel(mode)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span>Deposit</span>
                <span>{formatCurrency(toolQuery.data.securityDeposit)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span>Availability</span>
                <WorkspaceChip tone={getStatusTone(selectedAvailability.status)}>{selectedAvailability.status}</WorkspaceChip>
              </div>
            </div>
          </article>

          <article className="product-card border border-slate-200 p-6">
            <h3 className="text-2xl font-extrabold tracking-tight text-ink">Live calculator</h3>
            <div className="mt-5 rounded-3xl bg-slate-50 p-5">
              <div className="space-y-3 text-sm text-slate-600">
                <div className="flex items-center justify-between gap-3">
                  <span>{localEstimate?.summary ?? "Choose a valid rental window"}</span>
                  <span>{formatCurrency(localEstimate?.toolPrice ?? 0)}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span>Refundable deposit</span>
                  <span>{formatCurrency(toolQuery.data.securityDeposit)}</span>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-3 font-semibold text-slate-900">
                  <span>Estimated total</span>
                  <span>{formatCurrency(localEstimate?.total ?? 0)}</span>
                </div>
              </div>
            </div>
            <p className="mt-4 text-sm leading-6 text-muted">
              Delivery and platform fees are confirmed in the review step so the final quote stays aligned with checkout.
            </p>
          </article>

          {createdOrderId ? (
            <article className="product-card border border-emerald-200 bg-emerald-50 p-6">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-1 h-5 w-5 text-emerald-700" />
                <div>
                  <h3 className="text-xl font-semibold text-emerald-900">Order created</h3>
                  <p className="mt-2 text-sm text-emerald-900">
                    Your booking is saved with order id <span className="font-semibold">{createdOrderId}</span>.
                  </p>
                </div>
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link to={`/my-orders/${createdOrderId}`} className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800">
                  Open order detail
                </Link>
                {!paymentCompleted ? (
                  <button type="button" disabled={paymentMutation.isPending} onClick={() => paymentMutation.mutate()} className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-900 transition hover:border-emerald-300">
                    {paymentMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wallet className="h-4 w-4" />}
                    Pay now
                  </button>
                ) : null}
              </div>
            </article>
          ) : (
            <article className="product-card border border-slate-200 p-6">
              <p className="text-sm font-medium text-slate-700">Checkout readiness</p>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                {checkoutBlocked ? "Complete KYC before the final order submission step." : "Once you review the quote, BorrowBox will create the order using the selected rental mode."}
              </p>
              {selectedAddress ? (
                <div className="mt-4 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
                  <p className="font-semibold text-ink">{selectedAddress.label}</p>
                  <p className="mt-2">{selectedAddress.addressText}</p>
                </div>
              ) : null}
            </article>
          )}
        </section>
      </div>
    </div>
  );
}
