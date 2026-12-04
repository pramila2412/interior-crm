import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  getPortalProject,
  approvePortalQuotation,
  updatePaymentStatus,
} from '../api/services';
import type { PortalData, Payment, Quotation, SelectionImage } from '../api/db';
import { downloadQuotationPdf } from '../lib/quotationPdf';
import {
  FileText,
  Ruler,
  Scissors,
  Truck,
  CheckCircle2,
  ChevronRight,
  ChevronDown,
  Download,
  Package,
  CreditCard,
  Clock,
  Phone,
  Mail,
  X,
  ShieldCheck,
  Smartphone,
  Building2,
  Image as ImageIcon,
  ZoomIn,
  Tag,
} from 'lucide-react';

const STAGES = [
  { id: 'Enquiry', label: 'Enquiry', icon: FileText },
  { id: 'Measurement', label: 'Measurement', icon: Ruler },
  { id: 'Estimate', label: 'Estimate', icon: FileText },
  { id: 'Production', label: 'Production', icon: Scissors },
  { id: 'Installation', label: 'Installation', icon: Truck },
  { id: 'Completed', label: 'Completed', icon: CheckCircle2 },
] as const;

const BRAND_ACCENT = '#A1845C';

export function TrackProject() {
  const { id } = useParams<{ id: string }>();
  const [portal, setPortal] = useState<PortalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [approvingQuoteId, setApprovingQuoteId] = useState<string | null>(null);
  const [expandedQuoteId, setExpandedQuoteId] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<SelectionImage | null>(null);

  // Payment Checkout Modal State
  const [activePayment, setActivePayment] = useState<Payment | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'CARD' | 'NETBANKING'>('UPI');
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    loadData();
  }, [id]);

  useEffect(() => {
    if (!portal) return;
    document.title = `${portal.studio.name} | Client Portal`;
    return () => {
      document.title = 'AuraDesign CRM';
    };
  }, [portal]);

  const loadData = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getPortalProject(id);
      setPortal(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Project not found';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleApproveQuote = async (quote: Quotation) => {
    if (!portal) return;
    setApprovingQuoteId(quote.id);
    try {
      await approvePortalQuotation(portal.project.id, quote.id);
      setActionBanner('Estimate approved! Our studio has been notified and your material order is being prepared.');
      await loadData();
    } catch (err) {
      console.error('Failed to approve quotation:', err);
    } finally {
      setApprovingQuoteId(null);
    }
  };

  const handleConfirmPayment = async () => {
    if (!activePayment) return;
    setPaying(true);
    try {
      await updatePaymentStatus(activePayment.id, 'COMPLETED');
      setActionBanner(
        `Payment of ₹${activePayment.amount.toLocaleString('en-IN')} confirmed via ${paymentMethod}. Thank you!`
      );
      setActivePayment(null);
      await loadData();
    } catch (err) {
      console.error('Payment failed:', err);
    } finally {
      setPaying(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F7F5] flex items-center justify-center font-sans">
        <div className="animate-pulse flex flex-col items-center">
          <div className="w-12 h-12 rounded-full bg-gray-200 mb-4" />
          <p className="text-gray-500 font-medium">Loading your project...</p>
        </div>
      </div>
    );
  }

  if (error || !portal) {
    return (
      <div className="min-h-screen bg-[#F7F7F5] flex items-center justify-center p-6 font-sans">
        <div className="bg-white p-8 rounded-2xl shadow-sm text-center max-w-md w-full border border-gray-100">
          <Package className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-[#111111] mb-2">Project Not Found</h2>
          <p className="text-gray-500 text-sm">
            The link you followed might be invalid or the project has been archived. Please contact your consultant.
          </p>
        </div>
      </div>
    );
  }

  const { project, customer, studio, quotations, orders, productionJobs, installations, payments } = portal;

  let currentStageIndex = STAGES.findIndex((s) => s.id === project.status);
  if (currentStageIndex < 0) currentStageIndex = 0;

  if (currentStageIndex < 2 && quotations.some((q) => q.status === 'SENT' || q.status === 'APPROVED')) {
    currentStageIndex = 2; // Estimate
  }
  if (installations.some((i) => i.status === 'COMPLETED')) {
    currentStageIndex = 5; // Completed
  }

  const activeQuote = quotations[0];
  const otherQuotes = quotations.slice(1);
  const activeProduction = productionJobs[0];
  const activeOrder = orders[0];
  const activeInstallation = installations[0];

  const totalPaid = payments
    .filter((p) => p.status === 'COMPLETED')
    .reduce((sum, p) => sum + (p.amount || 0), 0);
  const totalDue = payments
    .filter((p) => p.status !== 'COMPLETED')
    .reduce((sum, p) => sum + (p.amount || 0), 0);

  const formatDate = (value?: string) => {
    if (!value || value === 'TBD') return 'TBD';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return value;
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  return (
    <div
      className="min-h-screen bg-[#F7F7F5] font-sans text-[#111111]"
      style={{ '--portal-accent': BRAND_ACCENT } as React.CSSProperties}
    >
      {/* Top Navbar */}
      <nav className="bg-white border-b border-gray-200/80 px-6 py-4 sticky top-0 z-40">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-bold text-sm shadow-sm"
              style={{ backgroundColor: BRAND_ACCENT }}
            >
              AD
            </div>
            <div>
              <span className="text-base font-bold text-[#111111] tracking-tight block leading-none">
                {studio.name}
              </span>
              <span className="text-[11px] text-gray-400 font-medium">Interiors & Bespoke Living</span>
            </div>
          </div>
          <div className="text-sm font-medium text-gray-500">Client Portal</div>
        </div>
      </nav>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
        {/* Feedback Banner */}
        {actionBanner && (
          <div className="mb-6 bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-2xl flex items-center justify-between gap-3 text-sm shadow-sm">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span className="font-medium">{actionBanner}</span>
            </div>
            <button
              onClick={() => setActionBanner(null)}
              className="text-emerald-600 hover:text-emerald-900 p-1"
              aria-label="Dismiss message"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Header Section */}
        <div className="mb-10 text-center md:text-left">
          <div
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white shadow-sm border border-gray-200 text-xs font-semibold mb-4"
            style={{ color: BRAND_ACCENT }}
          >
            <span>Order #{project.id.slice(-8).toUpperCase()}</span>
            {project.category && (
              <>
                <span className="text-gray-300">•</span>
                <span className="text-gray-600">{project.category}</span>
              </>
            )}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#111111] tracking-tight mb-2">
            {project.projectName}
          </h1>
          <p className="text-base sm:text-lg text-gray-500">
            Prepared for{' '}
            <span className="font-semibold text-gray-900">{customer.name || project.customerName}</span>
            {customer.address ? <span className="text-sm text-gray-400"> · {customer.address}</span> : null}
          </p>
        </div>

        {/* Live Project Tracker */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 md:p-12 shadow-sm border border-gray-100 mb-8 overflow-hidden relative">
          <div
            className="absolute top-0 left-0 w-full h-1 opacity-25"
            style={{ background: `linear-gradient(to right, ${BRAND_ACCENT}, transparent)` }}
          />
          <h2 className="text-lg font-bold text-[#111111] mb-8 flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse" />
            Live Project Status
          </h2>

          <div className="relative">
            {/* Desktop Connecting Line */}
            <div className="absolute top-6 left-8 right-8 h-0.5 bg-gray-100 rounded-full hidden md:block" />
            <div
              className="absolute top-6 left-8 h-0.5 rounded-full transition-all duration-1000 hidden md:block"
              style={{
                width:
                  currentStageIndex === 0
                    ? '0px'
                    : `calc(${(currentStageIndex / (STAGES.length - 1)) * 100}% - 4rem)`,
                maxWidth: 'calc(100% - 4rem)',
                backgroundColor: BRAND_ACCENT,
              }}
            />

            <div className="flex flex-col md:flex-row justify-between relative z-10 gap-6 md:gap-0">
              {STAGES.map((stage, idx) => {
                const isCompleted =
                  idx < currentStageIndex ||
                  (currentStageIndex === STAGES.length - 1 && idx === STAGES.length - 1);
                const isCurrent = idx === currentStageIndex && currentStageIndex < STAGES.length - 1;
                const Icon = stage.icon;

                return (
                  <div
                    key={stage.id}
                    className="flex md:flex-col items-center gap-4 md:gap-3 relative"
                  >
                    {/* Vertical Line for Mobile */}
                    {idx < STAGES.length - 1 && (
                      <div
                        className="absolute left-6 top-12 w-0.5 h-6 md:hidden"
                        style={{ backgroundColor: idx < currentStageIndex ? BRAND_ACCENT : '#f3f4f6' }}
                      />
                    )}

                    {/* Circle */}
                    <div
                      className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 border-4 transition-all duration-300 ${
                        isCurrent ? 'scale-110' : ''
                      }`}
                      style={{
                        backgroundColor: isCompleted ? BRAND_ACCENT : isCurrent ? '#ffffff' : '#f9fafb',
                        borderColor: isCompleted ? '#ffffff' : isCurrent ? BRAND_ACCENT : '#ffffff',
                        color: isCompleted ? '#ffffff' : isCurrent ? BRAND_ACCENT : '#d1d5db',
                        boxShadow: isCurrent
                          ? `0 10px 15px -3px ${BRAND_ACCENT}33`
                          : isCompleted
                          ? '0 4px 6px -1px rgba(0,0,0,0.1)'
                          : 'none',
                      }}
                    >
                      <Icon className="w-5 h-5" />
                    </div>

                    {/* Label */}
                    <div className="md:text-center">
                      <p
                        className={`font-semibold text-sm ${
                          isCurrent ? 'text-[#111111]' : isCompleted ? 'text-gray-700' : 'text-gray-400'
                        }`}
                      >
                        {stage.label}
                      </p>
                      {isCurrent && (
                        <p className="text-xs font-medium mt-0.5" style={{ color: BRAND_ACCENT }}>
                          In Progress
                        </p>
                      )}
                      {idx === STAGES.length - 1 && isCompleted && (
                        <p className="text-xs font-medium mt-0.5 text-green-600">Handed Over</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Details Grid */}
        <div className="grid md:grid-cols-2 gap-8">
          {/* Documents & Estimates */}
          <div className="space-y-6">
            <h3 className="text-xl font-bold text-[#111111]">Documents & Estimates</h3>

            {activeQuote ? (
              <div className="space-y-4">
                {[activeQuote, ...otherQuotes].map((quote, idx) => {
                  const isExpanded =
                    expandedQuoteId === quote.id || (idx === 0 && expandedQuoteId !== `${quote.id}:closed`);
                  const showToggle = (quote.items?.length ?? 0) > 0;

                  return (
                    <div
                      key={quote.id}
                      className="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-sm transition-all hover:border-[#A1845C]"
                    >
                      <div className="flex justify-between items-start mb-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                            <FileText className="w-5 h-5" />
                          </div>
                          <div>
                            <h4 className="font-semibold text-[#111111]">
                              {idx === 0
                                ? 'Active Quotation'
                                : `Quotation #${quote.id.slice(-6).toUpperCase()}`}
                            </h4>
                            <p className="text-xs text-gray-500">Generated {formatDate(quote.date)}</p>
                          </div>
                        </div>
                        <span
                          className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                            quote.status === 'APPROVED'
                              ? 'bg-green-50 text-green-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {quote.status}
                        </span>
                      </div>

                      <div className="bg-gray-50 rounded-xl p-4 mb-4 flex items-center justify-between">
                        <div>
                          <div className="text-sm text-gray-500 mb-0.5">Total Estimate</div>
                          <div className="text-2xl font-bold text-[#111111]">
                            ₹{quote.total.toLocaleString('en-IN')}
                          </div>
                        </div>
                        {showToggle && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedQuoteId(isExpanded ? `${quote.id}:closed` : quote.id)
                            }
                            className="text-xs font-medium text-gray-600 hover:text-[#111111] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-gray-200"
                          >
                            {quote.items.length} {quote.items.length === 1 ? 'item' : 'items'}
                            <ChevronDown
                              className={`w-3.5 h-3.5 transition-transform ${
                                isExpanded ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                        )}
                      </div>

                      {/* Expandable Itemized Breakdown */}
                      {isExpanded && quote.items && quote.items.length > 0 && (
                        <div className="mb-4 border border-gray-100 rounded-xl overflow-hidden">
                          <div className="divide-y divide-gray-100">
                            {quote.items.map((item, i) => (
                              <div key={item.id || i} className="px-3.5 py-2.5 flex justify-between gap-3 text-xs">
                                <div>
                                  <p className="font-semibold text-gray-800">{item.item}</p>
                                  {item.description && (
                                    <p className="text-gray-500 mt-0.5">{item.description}</p>
                                  )}
                                  <p className="text-gray-400 mt-0.5">
                                    Qty: {item.qty} × ₹{item.rate.toLocaleString('en-IN')}
                                  </p>
                                </div>
                                <div className="font-semibold text-gray-900 whitespace-nowrap">
                                  ₹{(item.qty * item.rate).toLocaleString('en-IN')}
                                </div>
                              </div>
                            ))}
                          </div>
                          <div className="bg-gray-50/70 px-3.5 py-2 border-t border-gray-100 flex justify-between text-xs text-gray-500">
                            <span>Subtotal: ₹{quote.subtotal.toLocaleString('en-IN')}</span>
                            <span>GST (18%): ₹{quote.tax.toLocaleString('en-IN')}</span>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row gap-3">
                        <button
                          type="button"
                          onClick={() => downloadQuotationPdf(quote, customer, studio)}
                          className="flex-1 inline-flex items-center justify-center px-4 py-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-sm font-semibold transition-colors"
                          style={{ color: BRAND_ACCENT }}
                        >
                          <Download className="w-4 h-4 mr-2" />
                          Download PDF
                        </button>

                        {(quote.status === 'SENT' || quote.status === 'DRAFT') && (
                          <button
                            type="button"
                            onClick={() => handleApproveQuote(quote)}
                            disabled={approvingQuoteId === quote.id}
                            className="flex-1 inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-green-600 hover:bg-green-700 text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-60"
                          >
                            <CheckCircle2 className="w-4 h-4 mr-2" />
                            {approvingQuoteId === quote.id ? 'Approving...' : 'Approve Estimate'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white rounded-2xl p-8 border border-dashed border-gray-200 text-center">
                <p className="text-gray-500 text-sm">No estimates have been generated yet.</p>
              </div>
            )}
          </div>

          {/* Production Updates & Support */}
          <div className="space-y-6">
            <h3 className="text-xl font-bold text-[#111111]">Production Updates</h3>

            <div className="space-y-4">
              {(activeProduction || activeOrder) && (
                <div className="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-sm flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                      <Scissors className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-[#111111]">Manufacturing</h4>
                      <p className="text-sm text-gray-500 capitalize">
                        {activeProduction
                          ? activeProduction.stage.replace(/_/g, ' ').toLowerCase()
                          : activeOrder?.status.replace(/_/g, ' ').toLowerCase()}
                      </p>
                      {activeProduction?.deadline && (
                        <p className="text-xs text-gray-400 mt-0.5">
                          Target Completion: {formatDate(activeProduction.deadline)}
                        </p>
                      )}
                      {!activeProduction && activeOrder?.expectedDelivery && (
                        <p className="text-xs text-gray-400 mt-0.5">
                          Expected Material Delivery: {formatDate(activeOrder.expectedDelivery)}
                        </p>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-300 shrink-0" />
                </div>
              )}

              {activeInstallation && (
                <div className="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-sm flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                      <Truck className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-[#111111]">Installation</h4>
                      <p className="text-sm text-gray-500">
                        {activeInstallation.status === 'COMPLETED'
                          ? `Completed (${formatDate(activeInstallation.scheduledDate)})`
                          : `Scheduled for ${formatDate(activeInstallation.scheduledDate)}`}
                      </p>
                      {(activeInstallation.timeSlot ||
                        activeInstallation.teamLead ||
                        activeInstallation.assigneeName) && (
                        <p className="text-xs text-gray-400 mt-0.5">
                          {[
                            activeInstallation.timeSlot,
                            activeInstallation.teamLead || activeInstallation.assigneeName
                              ? `Lead: ${activeInstallation.teamLead || activeInstallation.assigneeName}`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-300 shrink-0" />
                </div>
              )}

              {!activeProduction && !activeOrder && !activeInstallation && (
                <div className="bg-white rounded-2xl p-8 border border-dashed border-gray-200 text-center">
                  <p className="text-gray-500 text-sm">
                    Production hasn&apos;t started yet. We&apos;ll update you here soon!
                  </p>
                </div>
              )}
            </div>

            {/* Support Box */}
            <div className="bg-[#111111] text-white rounded-2xl p-6 mt-6 shadow-xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white opacity-5 rounded-full -mr-16 -mt-16" />
              <h4 className="font-semibold text-base mb-1.5">Need assistance?</h4>
              <p className="text-sm text-gray-400 mb-5">
                Your dedicated consultant is available to answer any questions.
              </p>
              <div className="space-y-2.5 relative z-10">
                <a
                  href={`tel:${studio.phone.replace(/\s+/g, '')}`}
                  className="flex items-center justify-center gap-2 w-full bg-white text-[#111111] hover:bg-gray-100 font-semibold text-sm rounded-xl px-4 py-2.5 transition-colors"
                >
                  <Phone className="w-4 h-4" />
                  Call {studio.phone}
                </a>
                <a
                  href={`mailto:${studio.email}`}
                  className="flex items-center justify-center gap-2 w-full bg-white/10 hover:bg-white/20 text-white font-semibold text-sm rounded-xl px-4 py-2.5 transition-colors"
                >
                  <Mail className="w-4 h-4" />
                  Email {studio.email}
                </a>
              </div>
            </div>
          </div>

          {/* Selected Materials & Finish Photos (Shown to Customer) */}
          {((project.selectionImages && project.selectionImages.length > 0) ||
            project.materialCode ||
            project.selectionNotes) && (
            <div className="md:col-span-2 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xl font-bold text-[#111111] flex items-center gap-2">
                  <ImageIcon className="w-5 h-5" style={{ color: BRAND_ACCENT }} />
                  Your Selected Materials &amp; Finishes
                </h3>
                {project.materialCode && (
                  <span
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-gray-200 text-xs font-mono font-semibold shadow-sm"
                    style={{ color: BRAND_ACCENT }}
                  >
                    <Tag className="w-3.5 h-3.5" />
                    Code: {project.materialCode}
                  </span>
                )}
              </div>

              <div className="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-sm space-y-4">
                {project.selectionNotes && (
                  <p className="text-sm text-gray-600 bg-gray-50 rounded-xl p-4 whitespace-pre-wrap">
                    {project.selectionNotes}
                  </p>
                )}

                {project.selectionImages && project.selectionImages.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                    {project.selectionImages.map((img, idx) => (
                      <div
                        key={img.id || idx}
                        onClick={() => setPreviewImage(img)}
                        className="group relative rounded-xl border border-gray-200 overflow-hidden bg-gray-50 cursor-pointer hover:border-[#A1845C] transition-all"
                      >
                        <div className="h-32 overflow-hidden">
                          <img
                            src={img.url}
                            alt={img.code || `Selected material ${idx + 1}`}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        </div>
                        <div className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/50 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <ZoomIn className="w-3.5 h-3.5" />
                        </div>
                        {(img.code || img.description) && (
                          <div className="p-2.5 bg-white text-xs space-y-0.5 border-t border-gray-100">
                            {img.code && (
                              <p className="font-mono font-semibold" style={{ color: BRAND_ACCENT }}>
                                {img.code}
                              </p>
                            )}
                            {img.description && (
                              <p className="text-gray-500 line-clamp-2">{img.description}</p>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Payments — full width below the two columns */}
          {payments.length > 0 && (
            <div className="md:col-span-2 space-y-4">
              <h3 className="text-xl font-bold text-[#111111]">Payments</h3>

              {/* Summary strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-sm flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-green-50 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Amount Paid</p>
                    <p className="text-lg font-bold text-green-700">₹{totalPaid.toLocaleString('en-IN')}</p>
                  </div>
                </div>
                <div className="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-sm flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5 text-amber-600" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Amount Due</p>
                    <p className="text-lg font-bold text-amber-700">₹{totalDue.toLocaleString('en-IN')}</p>
                  </div>
                </div>
              </div>

              {/* Individual payment rows */}
              <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden">
                {payments.map((payment, index) => (
                  <div
                    key={payment.id}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 py-4 ${
                      index !== 0 ? 'border-t border-gray-100' : ''
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                          payment.status === 'COMPLETED' ? 'bg-green-50' : 'bg-amber-50'
                        }`}
                      >
                        <CreditCard
                          className={`w-4 h-4 ${
                            payment.status === 'COMPLETED' ? 'text-green-600' : 'text-amber-600'
                          }`}
                        />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-[#111111]">
                          {payment.type === 'ADVANCE' ? 'Advance Payment' : 'Final Payment'}
                        </p>
                        {payment.dueDate && payment.status !== 'COMPLETED' && (
                          <p className="text-xs text-gray-400">Due {formatDate(payment.dueDate)}</p>
                        )}
                        {payment.status === 'COMPLETED' && (
                          <p className="text-xs text-green-600">
                            Paid {payment.paidAt ? `on ${formatDate(payment.paidAt)}` : ''}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3">
                      <p className="text-sm font-bold text-[#111111]">
                        ₹{payment.amount.toLocaleString('en-IN')}
                      </p>
                      <span
                        className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                          payment.status === 'COMPLETED'
                            ? 'bg-green-100 text-green-700'
                            : payment.status === 'OVERDUE'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {payment.status === 'COMPLETED'
                          ? 'Paid'
                          : payment.status === 'OVERDUE'
                          ? 'Overdue'
                          : 'Pending'}
                      </span>
                      {payment.status !== 'COMPLETED' && (
                        <button
                          type="button"
                          onClick={() => setActivePayment(payment)}
                          className="inline-flex items-center px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white shadow-sm hover:opacity-90 transition-opacity"
                          style={{ backgroundColor: BRAND_ACCENT }}
                        >
                          <CreditCard className="w-3.5 h-3.5 mr-1.5" />
                          Pay Now
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="text-center py-8 text-gray-400 text-sm">
        <p>Powered by {studio.name}</p>
      </footer>

      {/* Online Payment Checkout Modal */}
      {activePayment && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-gray-100">
            <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between bg-[#F7F7F5]">
              <div>
                <p
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: BRAND_ACCENT }}
                >
                  {studio.name} Checkout
                </p>
                <h3 className="text-lg font-bold text-[#111111]">
                  {activePayment.type === 'ADVANCE' ? 'Advance Payment' : 'Final Payment'}
                </h3>
              </div>
              <button
                onClick={() => setActivePayment(null)}
                className="p-1.5 rounded-full hover:bg-gray-200/70 text-gray-500 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="bg-gray-50 rounded-2xl p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500">{project.projectName}</p>
                  <p className="text-sm font-medium text-gray-800">
                    {customer.name || project.customerName}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-gray-500">Payable Amount</p>
                  <p className="text-2xl font-bold text-[#111111]">
                    ₹{activePayment.amount.toLocaleString('en-IN')}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Select Payment Method
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'UPI' as const, label: 'UPI / QR', icon: Smartphone },
                    { id: 'CARD' as const, label: 'Card', icon: CreditCard },
                    { id: 'NETBANKING' as const, label: 'NetBanking', icon: Building2 },
                  ].map((method) => {
                    const MethodIcon = method.icon;
                    const selected = paymentMethod === method.id;
                    return (
                      <button
                        key={method.id}
                        type="button"
                        onClick={() => setPaymentMethod(method.id)}
                        className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center gap-1.5 ${
                          selected
                            ? 'border-[#A1845C] bg-[#A1845C]/10 text-[#111111] font-semibold'
                            : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                        }`}
                      >
                        <MethodIcon
                          className="w-4 h-4"
                          style={selected ? { color: BRAND_ACCENT } : undefined}
                        />
                        <span className="text-xs">{method.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {paymentMethod === 'UPI' && (
                <div className="rounded-2xl border border-gray-200 p-4 text-sm space-y-1 bg-gray-50/50">
                  <p className="text-xs text-gray-500">Studio UPI ID</p>
                  <p className="font-mono font-semibold text-[#111111]">auradesign.interiors@okaxis</p>
                  <p className="text-xs text-gray-400">
                    Scan or pay via Google Pay, PhonePe, or Paytm, then confirm below.
                  </p>
                </div>
              )}

              {paymentMethod === 'CARD' && (
                <div className="rounded-2xl border border-gray-200 p-4 text-xs text-gray-500 bg-gray-50/50">
                  Secure Visa / Mastercard / RuPay checkout enabled for {project.projectName}.
                </div>
              )}

              {paymentMethod === 'NETBANKING' && (
                <div className="rounded-2xl border border-gray-200 p-4 text-sm space-y-1 bg-gray-50/50">
                  <p className="text-xs text-gray-500">NEFT / IMPS Transfer</p>
                  <p className="font-medium text-[#111111]">
                    AuraDesign Studio Pvt. Ltd. · HDFC Ernakulam
                  </p>
                  <p className="font-mono text-xs text-gray-500">
                    IFSC: HDFC0001420 · A/C: 50200048192011
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={handleConfirmPayment}
                disabled={paying}
                className="w-full py-3 rounded-xl text-white font-semibold text-sm shadow-sm hover:opacity-95 transition-opacity disabled:opacity-60 flex items-center justify-center gap-2"
                style={{ backgroundColor: BRAND_ACCENT }}
              >
                <ShieldCheck className="w-4 h-4" />
                {paying
                  ? 'Confirming Payment...'
                  : `Pay ₹${activePayment.amount.toLocaleString('en-IN')}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Material Image Preview Modal */}
      {previewImage && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {previewImage.code && (
                  <span
                    className="text-xs font-mono font-semibold px-2.5 py-0.5 rounded-full bg-gray-100"
                    style={{ color: BRAND_ACCENT }}
                  >
                    {previewImage.code}
                  </span>
                )}
                <span className="text-sm font-medium text-[#111111]">
                  {previewImage.description || 'Selected Material'}
                </span>
              </div>
              <button
                onClick={() => setPreviewImage(null)}
                className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center max-h-[75vh]">
              <img
                src={previewImage.url}
                alt={previewImage.code || 'Material preview'}
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
