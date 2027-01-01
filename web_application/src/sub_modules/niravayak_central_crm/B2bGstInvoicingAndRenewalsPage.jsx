import React, { useState, useEffect } from "react";
import {
  FileSpreadsheet,
  Search,
  PlusCircle,
} from "lucide-react";

export function B2bGstInvoicingAndRenewalsPage() {
  const [b2bInvoiceRecords, setB2bInvoiceRecords] = useState([]);
  const [societyClients, setSocietyClients] = useState([]);
  const [isLoadingInvoices, setIsLoadingInvoices] = useState(true);
  const [searchFilterKeyword, setSearchFilterKeyword] = useState("");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedSocietyId, setSelectedSocietyId] = useState("");
  const [baseAmountInr, setBaseAmountInr] = useState("19999");
  const [billedFlatsCount, setBilledFlatsCount] = useState("");
  const [perFlatRateInr, setPerFlatRateInr] = useState("");
  const [billingStart, setBillingStart] = useState("2026-04-01");
  const [billingEnd, setBillingEnd] = useState("2027-03-31");
  const [submittingInvoice, setSubmittingInvoice] = useState(false);

  const applySocietyPlanDefaults = (societyRecord) => {
    if (!societyRecord) return;
    if (societyRecord.pricing_model === "PER_FLAT") {
      const flatsCount = Number(societyRecord.billable_flats_count || 0);
      const flatRate = Number(societyRecord.per_flat_monthly_price_inr || 0);
      const cycleMonths =
        societyRecord.billing_cycle === "MONTHLY"
          ? 1
          : societyRecord.billing_cycle === "QUARTERLY"
          ? 3
          : 12;
      const computedAmount = Math.round(flatRate * flatsCount * cycleMonths * 100) / 100;
      setBilledFlatsCount(flatsCount > 0 ? String(flatsCount) : "");
      setPerFlatRateInr(flatRate > 0 ? String(flatRate) : "");
      setBaseAmountInr(computedAmount > 0 ? String(computedAmount) : "");
    } else {
      setBilledFlatsCount("");
      setPerFlatRateInr("");
      setBaseAmountInr(String(societyRecord.base_price_inr ?? "19999"));
    }
  };

  const fetchInvoices = async () => {
    setIsLoadingInvoices(true);
    try {
      const storedAuthToken = localStorage.getItem("smart_nivas_auth_token");
      const [invRes, clientsRes] = await Promise.all([
        fetch("/api/central/invoices", {
          headers: { Authorization: `Bearer ${storedAuthToken}` },
        }),
        fetch("/api/central/clients", {
          headers: { Authorization: `Bearer ${storedAuthToken}` },
        }),
      ]);
      const responseJsonData = await invRes.json();
      if (responseJsonData.success) {
        setB2bInvoiceRecords(responseJsonData.data);
      }
      const clientsJson = await clientsRes.json();
      if (clientsJson.success && Array.isArray(clientsJson.data)) {
        setSocietyClients(clientsJson.data);
        if (clientsJson.data.length > 0) {
          setSelectedSocietyId((prev) => {
            if (!prev) {
              applySocietyPlanDefaults(clientsJson.data[0]);
              return String(clientsJson.data[0].society_id);
            }
            return prev;
          });
        }
      }
    } catch (networkFetchError) {
      console.error("Failed to load invoices:", networkFetchError);
    } finally {
      setIsLoadingInvoices(false);
    }
  };

  const handleGenerateManualInvoice = async (submitEvent) => {
    submitEvent.preventDefault();
    if (!selectedSocietyId) return;
    setSubmittingInvoice(true);
    try {
      const storedAuthToken = localStorage.getItem("smart_nivas_auth_token");
      const res = await fetch("/api/central/invoices", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${storedAuthToken}`,
        },
        body: JSON.stringify({
          society_id: Number(selectedSocietyId),
          base_amount_inr: parseFloat(baseAmountInr),
          billed_flats_count: billedFlatsCount ? Number(billedFlatsCount) : null,
          per_flat_rate_inr: perFlatRateInr ? parseFloat(perFlatRateInr) : null,
          billing_period_start: billingStart,
          billing_period_end: billingEnd,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setIsCreateModalOpen(false);
        fetchInvoices();
      }
    } catch (err) {
      console.error("Failed to create B2B invoice:", err);
    } finally {
      setSubmittingInvoice(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, []);

  const handleUpdatePaymentStatus = async (targetInvoiceId, nextPaymentStatus) => {
    try {
      const storedAuthToken = localStorage.getItem("smart_nivas_auth_token");
      const httpApiResponse = await fetch(
        `/api/central/invoices/${targetInvoiceId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${storedAuthToken}`,
          },
          body: JSON.stringify({ payment_status: nextPaymentStatus }),
        }
      );
      const responseJsonData = await httpApiResponse.json();
      if (responseJsonData.success) {
        fetchInvoices();
      }
    } catch (updateError) {
      console.error("Failed to update invoice payment status:", updateError);
    }
  };

  const filteredInvoicesList = b2bInvoiceRecords.filter((invoiceItem) => {
    const searchTarget = `${invoiceItem.invoice_number} ${invoiceItem.society_legal_name} ${invoiceItem.society_unique_code}`.toLowerCase();
    return searchTarget.includes(searchFilterKeyword.toLowerCase());
  });

  const totalRevenueCollectedInr = b2bInvoiceRecords
    .filter((invoiceItem) => invoiceItem.payment_status === "PAID")
    .reduce((runningSum, invoiceItem) => runningSum + Number(invoiceItem.total_amount_inr), 0);

  return (
    <div data-testid="b2b-invoices-page" className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#0F172A] font-heading flex items-center gap-2">
            <FileSpreadsheet className="w-6 h-6 text-blue-600" />
            B2B GST Invoicing & Client Renewals
          </h2>
          <p className="text-sm text-[#64748B] mt-0.5">
            Automated 18% GST tax invoices generated upon society client conversion and renewals.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            data-testid="generate-b2b-invoice-btn"
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2.5 rounded-md shadow-sm text-sm"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Generate Renewal Invoice</span>
          </button>
          <div className="bg-white border border-[#E2E8F0] rounded-lg px-5 py-3 text-right shadow-[0_1px_3px_0_rgba(15,23,42,0.04)]">
            <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider block">
              TOTAL REALIZED REVENUE
            </span>
            <p
              data-testid="b2b-total-realized-revenue"
              className="text-xl font-bold text-emerald-700 font-heading"
            >
              ₹{totalRevenueCollectedInr.toLocaleString("en-IN")}
            </p>
          </div>
        </div>
      </div>

      {/* Invoices Table Container (Enterprise Light Resting Card) */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden shadow-[0_1px_3px_0_rgba(15,23,42,0.04)]">
        <div className="p-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between">
          <div className="relative w-80">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5" />
            <input
              data-testid="b2b-invoice-search-input"
              type="text"
              placeholder="Search by invoice number or society..."
              value={searchFilterKeyword}
              onChange={(event) => setSearchFilterKeyword(event.target.value)}
              className="w-full bg-white border border-[#CBD5E1] rounded-sm pl-9 pr-3.5 py-1.5 text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>
          <span className="text-xs text-[#64748B]">
            Compliant with Indian Goods and Services Tax (GST) Act
          </span>
        </div>

        <div className="overflow-x-auto">
          <table data-testid="b2b-invoices-table" className="w-full text-left text-sm">
            <thead className="bg-[#F8FAFC] text-[#64748B] font-semibold uppercase text-[11px] tracking-wider border-b border-[#E2E8F0]">
              <tr>
                <th className="px-6 py-3.5">Invoice # & Date</th>
                <th className="px-6 py-3.5">Society Client</th>
                <th className="px-6 py-3.5">Base Amount</th>
                <th className="px-6 py-3.5">GST (18%)</th>
                <th className="px-6 py-3.5">Total Amount</th>
                <th className="px-6 py-3.5">Payment Status</th>
                <th className="px-6 py-3.5 text-right">Update Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-[#334155] font-medium">
              {isLoadingInvoices ? (
                <tr data-testid="b2b-invoices-loading-row">
                  <td colSpan="7" className="text-center py-12 text-[#94A3B8]">
                    Loading invoices...
                  </td>
                </tr>
              ) : filteredInvoicesList.length === 0 ? (
                <tr data-testid="b2b-invoices-empty-row">
                  <td colSpan="7" className="text-center py-12 text-[#94A3B8] italic">
                    No matching B2B invoices found.
                  </td>
                </tr>
              ) : (
                filteredInvoicesList.map((invoiceRecord) => (
                  <tr
                    key={invoiceRecord.invoice_id}
                    data-testid={`b2b-invoice-row-${invoiceRecord.invoice_id}`}
                    className="hover:bg-[#F8FAFC] transition-colors"
                  >
                    <td className="px-6 py-4">
                      <div className="font-mono font-bold text-[#0F172A]">
                        {invoiceRecord.invoice_number}
                      </div>
                      <div className="text-[11px] text-[#64748B] mt-0.5">
                        {new Date(invoiceRecord.created_at).toLocaleDateString("en-IN", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <div className="font-bold text-[#0F172A] font-heading">
                        {invoiceRecord.society_legal_name}
                      </div>
                      <div className="text-xs text-blue-600 font-mono">
                        {invoiceRecord.society_unique_code}
                      </div>
                    </td>

                    <td className="px-6 py-4 text-[#334155]">
                      ₹{Number(invoiceRecord.base_amount_inr).toLocaleString("en-IN")}
                    </td>

                    <td className="px-6 py-4 text-amber-700 text-xs font-semibold">
                      ₹{Number(invoiceRecord.gst_amount_inr).toLocaleString("en-IN")}
                    </td>

                    <td className="px-6 py-4 font-bold text-[#0F172A] text-base font-heading">
                      ₹{Number(invoiceRecord.total_amount_inr).toLocaleString("en-IN")}
                    </td>

                    <td className="px-6 py-4">
                      <span
                        data-testid={`b2b-invoice-status-badge-${invoiceRecord.invoice_id}`}
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          invoiceRecord.payment_status === "PAID"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : invoiceRecord.payment_status === "UNPAID"
                            ? "bg-amber-50 text-amber-700 border-amber-200"
                            : "bg-rose-50 text-rose-700 border-rose-200"
                        }`}
                      >
                        {invoiceRecord.payment_status}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-right">
                      <select
                        data-testid={`b2b-invoice-status-select-${invoiceRecord.invoice_id}`}
                        value={invoiceRecord.payment_status}
                        onChange={(selectEvent) =>
                          handleUpdatePaymentStatus(
                            invoiceRecord.invoice_id,
                            selectEvent.target.value
                          )
                        }
                        className="bg-white border border-[#CBD5E1] text-xs text-[#0F172A] rounded-sm px-2.5 py-1 focus:outline-none focus:border-blue-600 font-medium"
                      >
                        <option value="PAID">Mark PAID</option>
                        <option value="UNPAID">Mark UNPAID</option>
                        <option value="CANCELLED">Mark CANCELLED</option>
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isCreateModalOpen && (
        <div
          data-testid="b2b-invoice-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4"
        >
          <div className="bg-white border border-[#CBD5E1] rounded-lg w-full max-w-md p-6 shadow-xl">
            <h3 className="text-lg font-bold text-[#0F172A] mb-4 font-heading">
              Generate B2B GST Renewal Invoice
            </h3>
            <form onSubmit={handleGenerateManualInvoice} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Society Client
                </label>
                <select
                  data-testid="b2b-invoice-society-select"
                  value={selectedSocietyId}
                  onChange={(changeEvent) => {
                    const nextSocietyId = changeEvent.target.value;
                    setSelectedSocietyId(nextSocietyId);
                    const matchedSociety = societyClients.find(
                      (societyItem) => String(societyItem.society_id) === String(nextSocietyId)
                    );
                    applySocietyPlanDefaults(matchedSociety);
                  }}
                  className="w-full border border-[#CBD5E1] rounded-md px-3 py-2 text-sm"
                  required
                >
                  {societyClients.map((societyItem) => (
                    <option key={societyItem.society_id} value={societyItem.society_id}>
                      {societyItem.society_legal_name} ({societyItem.society_unique_code})
                    </option>
                  ))}
                </select>
              </div>
              {(() => {
                const selectedSociety = societyClients.find(
                  (societyItem) => String(societyItem.society_id) === String(selectedSocietyId)
                );
                if (!selectedSociety || selectedSociety.pricing_model !== "PER_FLAT") {
                  return null;
                }
                const cycleMonths =
                  selectedSociety.billing_cycle === "MONTHLY"
                    ? 1
                    : selectedSociety.billing_cycle === "QUARTERLY"
                    ? 3
                    : 12;
                return (
                  <div
                    data-testid="b2b-invoice-per-flat-banner"
                    className="bg-blue-50 border border-blue-200 rounded-md p-2.5 text-xs text-blue-900"
                  >
                    <strong>{selectedSociety.plan_name}</strong>: ₹
                    {Number(selectedSociety.per_flat_monthly_price_inr || 0).toLocaleString("en-IN")}/flat/mo ×{" "}
                    {selectedSociety.billable_flats_count || 0} flats × {cycleMonths} mo ({selectedSociety.billing_cycle})
                  </div>
                );
              })()}
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Base Amount (INR, +18% GST auto-calculated)
                </label>
                <input
                  data-testid="b2b-invoice-base-amount-input"
                  type="number"
                  min="1"
                  step="0.01"
                  value={baseAmountInr}
                  onChange={(e) => setBaseAmountInr(e.target.value)}
                  className="w-full border border-[#CBD5E1] rounded-md px-3 py-2 text-sm"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">
                    Period Start
                  </label>
                  <input
                    data-testid="b2b-invoice-start-date-input"
                    type="date"
                    value={billingStart}
                    onChange={(e) => setBillingStart(e.target.value)}
                    className="w-full border border-[#CBD5E1] rounded-md px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">
                    Period End
                  </label>
                  <input
                    data-testid="b2b-invoice-end-date-input"
                    type="date"
                    value={billingEnd}
                    onChange={(e) => setBillingEnd(e.target.value)}
                    className="w-full border border-[#CBD5E1] rounded-md px-3 py-2 text-sm"
                    required
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  data-testid="b2b-invoice-cancel-btn"
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 text-sm border border-[#E2E8F0] rounded-md text-[#334155]"
                >
                  Cancel
                </button>
                <button
                  data-testid="b2b-invoice-submit-btn"
                  type="submit"
                  disabled={submittingInvoice}
                  className="px-4 py-2 text-sm bg-blue-600 text-white font-semibold rounded-md hover:bg-blue-700"
                >
                  {submittingInvoice ? "Generating..." : "Create Invoice"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
