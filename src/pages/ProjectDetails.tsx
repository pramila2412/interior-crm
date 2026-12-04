import { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  getProjectFullDetails,
  updateProjectStatus,
  updateProjectDetails,
  addProjectLog,
  addProjectMeasurement,
  deleteProjectMeasurement,
  getUsers,
} from '../api/services';
import type {
  Project,
  ProjectStatus,
  Quotation,
  Order,
  ProductionJob,
  Installation,
  InstallationPhoto,
  Payment,
  Task,
  Customer,
  User,
  ProjectTimelineLog,
  SelectionImage,
  MeasurementImage,
  TimelineLogType,
} from '../api/db';
import {
  ArrowLeft,
  Calendar,
  IndianRupee,
  Activity,
  FolderKanban,
  Briefcase,
  Link as LinkIcon,
  Check,
  ExternalLink,
  ImagePlus,
  Store,
  UserCheck,
  UserX,
  Phone,
  MapPin,
  MessageCircle,
  Ruler,
  Plus,
  Trash2,
  FileText,
  ShoppingCart,
  Hammer,
  Truck,
  CreditCard,
  MessageSquare,
  CheckCircle2,
  Download,
  ArrowUpDown,
  Camera,
  Save,
  X,
  ZoomIn,
  AlertTriangle,
} from 'lucide-react';
import { SelectInput } from '../components/ui/SelectInput';
import { Modal } from '../components/ui/Modal';
import { MaterialSelectionsGallery } from '../components/MaterialSelectionsGallery';
import { compressImageFile } from '../lib/imageUtils';
import { getStoredUser } from '../lib/auth';
import { downloadQuotationPdf } from '../lib/quotationPdf';

const STATUSES: ProjectStatus[] = ['Enquiry', 'Measurement', 'Estimate', 'Production', 'Installation'];

export function ProjectDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const currentUser = getStoredUser();
  const isMeasurementUser = currentUser?.role === 'Measurement';
  const canManageProjectAdmin = currentUser?.role === 'Superadmin' || currentUser?.role === 'Admin';
  const canEditMeasurements = isMeasurementUser || canManageProjectAdmin;

  const [project, setProject] = useState<Project | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [productionJobs, setProductionJobs] = useState<ProductionJob[]>([]);
  const [installations, setInstallations] = useState<Installation[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [staffUsers, setStaffUsers] = useState<User[]>([]);

  const [loading, setLoading] = useState(true);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [zoomInstallPhoto, setZoomInstallPhoto] = useState<InstallationPhoto | null>(null);

  // Room measurement composer + site measurement sheet / notes state
  const [showMeasureForm, setShowMeasureForm] = useState(false);
  const [measureRoom, setMeasureRoom] = useState('');
  const [measureDimensions, setMeasureDimensions] = useState('');
  const [measureMountType, setMeasureMountType] = useState('');
  const [measureDetails, setMeasureDetails] = useState('');
  const [savingMeasure, setSavingMeasure] = useState(false);

  const [siteAddressDraft, setSiteAddressDraft] = useState('');
  const [measurementDateDraft, setMeasurementDateDraft] = useState('');
  const [measurementNotesDraft, setMeasurementNotesDraft] = useState('');
  const [siteConditionsDraft, setSiteConditionsDraft] = useState('');
  const [savingMeasureNotes, setSavingMeasureNotes] = useState(false);
  const [uploadingMeasurePhoto, setUploadingMeasurePhoto] = useState(false);
  const [zoomMeasureImg, setZoomMeasureImg] = useState<MeasurementImage | null>(null);

  // Activity Timeline Log Composer (WaWCRM style)
  const [newLogContent, setNewLogContent] = useState('');
  const [newLogType, setNewLogType] = useState<TimelineLogType>('NOTE');
  const [postingLog, setPostingLog] = useState(false);
  const [timelineOrder, setTimelineOrder] = useState<'asc' | 'desc'>('asc');

  const portalUrl = project ? `${window.location.origin}/portal/${project.id}` : '';

  useEffect(() => {
    if (id) {
      loadProject(id);
    }
  }, [id]);

  const loadProject = async (projectId: string) => {
    setLoading(true);
    try {
      const [fullData, usersData] = await Promise.all([
        getProjectFullDetails(projectId),
        getUsers().catch(() => [] as User[]),
      ]);
      setProject(fullData.project);
      setCustomer(fullData.customer || null);
      setQuotations(fullData.quotations || []);
      setOrders(fullData.orders || []);
      setProductionJobs(fullData.productionJobs || []);
      setInstallations(fullData.installations || []);
      setPayments(fullData.payments || []);
      setTasks(fullData.tasks || []);
      setStaffUsers(usersData);

      setSiteAddressDraft(fullData.customer?.address || fullData.project.customerAddress || '');
      setMeasurementDateDraft(fullData.project.measurementDate || fullData.customer?.measurementDate || '');
      setMeasurementNotesDraft(fullData.project.measurementNotes || fullData.customer?.measurements || '');
      setSiteConditionsDraft(fullData.project.siteConditions || '');
    } catch {
      setProject(null);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (newStatus: ProjectStatus) => {
    if (!project) return;
    setProject({
      ...project,
      status: newStatus,
      progress: newStatus === 'Installation' ? 100 : project.progress,
    });
    await updateProjectStatus(project.id, newStatus);
    await loadProject(project.id);
  };

  const handleAssignCoordinator = async (staffName: string) => {
    if (!project) return;
    const updated = await updateProjectDetails(project.id, { assignedTo: staffName });
    setProject(updated);
    await loadProject(project.id);
  };

  const handleAssignMeasurer = async (measurerName: string) => {
    if (!project) return;
    const updated = await updateProjectDetails(project.id, { measurementAssignee: measurerName });
    setProject(updated);
    await loadProject(project.id);
  };

  const handleUploadMeasurementPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!project) return;
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingMeasurePhoto(true);
    try {
      const uploaded: MeasurementImage[] = await Promise.all(
        files.map(async (file, idx) => ({
          id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          url: await compressImageFile(file),
          caption: '',
          uploadedBy: currentUser?.name || 'Measurement Team',
          createdAt: new Date().toISOString(),
        }))
      );
      const nextImages = [...(project.measurementImages || []), ...uploaded];
      const updated = await updateProjectDetails(project.id, {
        measurementImages: nextImages,
        measurementStatus:
          project.measurementStatus === 'COMPLETED' ? 'COMPLETED' : 'IN_PROGRESS',
        measurementAssignee: project.measurementAssignee || (isMeasurementUser ? currentUser?.name : undefined),
      });
      setProject(updated);
      await loadProject(project.id);
    } finally {
      setUploadingMeasurePhoto(false);
      e.target.value = '';
    }
  };

  const handleDeleteMeasurementPhoto = async (photoId: string) => {
    if (!project) return;
    const nextImages = (project.measurementImages || []).filter((img) => img.id !== photoId);
    const updated = await updateProjectDetails(project.id, { measurementImages: nextImages });
    setProject(updated);
  };

  const handleSaveSiteMeasurementNotes = async (markCompleted = false) => {
    if (!project) return;
    setSavingMeasureNotes(true);
    try {
      const updates: Partial<Project> = {
        customerAddress: siteAddressDraft.trim(),
        measurementDate: measurementDateDraft || new Date().toISOString().split('T')[0],
        measurementNotes: measurementNotesDraft.trim(),
        siteConditions: siteConditionsDraft.trim(),
        measurementAssignee: project.measurementAssignee || (isMeasurementUser ? currentUser?.name : undefined),
        measurementStatus: markCompleted
          ? 'COMPLETED'
          : project.measurementStatus === 'COMPLETED'
          ? 'COMPLETED'
          : 'IN_PROGRESS',
      };
      if (project.status === 'Enquiry') {
        updates.status = 'Measurement';
        updates.progress = 25;
      }
      await updateProjectDetails(project.id, updates);
      await loadProject(project.id);
    } finally {
      setSavingMeasureNotes(false);
    }
  };

  const handleUploadMoreImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!project) return;
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    try {
      const uploaded: SelectionImage[] = await Promise.all(
        files.map(async (file, idx) => ({
          id: `${Date.now()}-${idx}`,
          url: await compressImageFile(file),
          code: project.materialCode || '',
          description: '',
        }))
      );
      const nextImages = [...(project.selectionImages || []), ...uploaded];
      const updated = await updateProjectDetails(project.id, { selectionImages: nextImages });
      setProject(updated);
    } catch (err) {
      console.error('Failed to upload image', err);
    } finally {
      e.target.value = '';
    }
  };

  const handleAddMeasurement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !measureRoom.trim() || (!measureDetails.trim() && !measureDimensions.trim())) return;
    setSavingMeasure(true);
    try {
      await addProjectMeasurement(project.id, {
        room: measureRoom.trim(),
        dimensions: measureDimensions.trim(),
        mountType: measureMountType.trim(),
        details: measureDetails.trim() || measureDimensions.trim(),
        recordedBy: currentUser?.name || 'Measurement Team',
      });
      setMeasureRoom('');
      setMeasureDimensions('');
      setMeasureMountType('');
      setMeasureDetails('');
      setShowMeasureForm(false);
      await loadProject(project.id);
    } finally {
      setSavingMeasure(false);
    }
  };

  const handleDeleteMeasurement = async (measurementId: string) => {
    if (!project) return;
    await deleteProjectMeasurement(project.id, measurementId);
    await loadProject(project.id);
  };

  const handlePostLog = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!project || !newLogContent.trim()) return;
    setPostingLog(true);
    try {
      await addProjectLog(project.id, {
        type: newLogType,
        content: newLogContent.trim(),
        actorName: currentUser?.name || 'Super Admin',
      });
      setNewLogContent('');
      setNewLogType('NOTE');
      await loadProject(project.id);
    } finally {
      setPostingLog(false);
    }
  };

  // Unified Chronological Timeline combining stored timelineLogs + historical record milestones
  const unifiedTimeline = useMemo(() => {
    if (!project) return [];

    const events: ProjectTimelineLog[] = [...(project.timelineLogs || [])];
    const hasLogWith = (needle: string) =>
      events.some((e) => `${e.title || ''} ${e.content}`.toLowerCase().includes(needle.toLowerCase()));

    // 1. Project Enquiry Created milestone
    if (!hasLogWith('enquiry')) {
      const enquiryDate = project.createdAt || project.startDate || customer?.dateAdded || new Date().toISOString();
      events.push({
        id: `hist-enquiry-${project.id}`,
        type: 'SYSTEM_EVENT',
        title: 'Project Enquiry Made',
        content: `Enquiry logged for ${project.customerName} (${project.category})${
          project.salesPersonName ? ` · Attended by ${project.salesPersonName}` : ''
        }.`,
        actorName: project.salesPersonName || 'Sales Desk',
        createdAt: enquiryDate,
      });
    }

    // 2. Customer profile Measurement Date / Measurements milestone
    if ((customer?.measurementDate || customer?.measurements) && !hasLogWith('measurement')) {
      events.push({
        id: `hist-cust-meas-${customer.id}`,
        type: 'MEASUREMENT',
        title: 'Measurement Taken',
        content:
          [
            customer.measurementDate ? `Date: ${customer.measurementDate}` : null,
            customer.measurements ? `Details: ${customer.measurements}` : null,
          ]
            .filter(Boolean)
            .join(' · ') || 'Site measurements recorded.',
        actorName: 'Measurement Team',
        createdAt: customer.measurementDate || customer.updatedAt || customer.createdAt || new Date().toISOString(),
      });
    }

    // 3. Project Room Measurements (fallback if not already in timelineLogs)
    (project.measurements || []).forEach((m) => {
      if (!hasLogWith(m.room)) {
        events.push({
          id: `hist-meas-${m.id}`,
          type: 'MEASUREMENT',
          title: `Measurement Taken: ${m.room}`,
          content: m.details,
          actorName: m.recordedBy || 'Team',
          createdAt: m.createdAt || project.updatedAt || new Date().toISOString(),
        });
      }
    });

    // 4. Quotations milestones
    quotations.forEach((q) => {
      if (!hasLogWith(q.total.toLocaleString('en-IN')) && !hasLogWith('quotation')) {
        events.push({
          id: `hist-quote-${q.id}`,
          type: 'QUOTATION',
          title: `Estimate ${q.status}`,
          content: `Quotation for ₹${q.total.toLocaleString('en-IN')} (${q.items?.length || 0} items) — Status: ${q.status}.`,
          actorName: 'Estimator',
          createdAt: q.createdAt || q.date || project.createdAt || new Date().toISOString(),
        });
      }
    });

    // 5. Purchase Orders milestones
    orders.forEach((o) => {
      if (!hasLogWith(o.poNumber || o.id)) {
        events.push({
          id: `hist-order-${o.id}`,
          type: 'SYSTEM_EVENT',
          title: `Purchase Order (${o.status})`,
          content: `${o.poNumber || 'PO'} · Vendor: ${o.vendor || 'Assigned'} · ₹${o.amount.toLocaleString('en-IN')}.`,
          actorName: 'Procurement',
          createdAt: o.createdAt || o.date || new Date().toISOString(),
        });
      }
    });

    // 6. Production Floor milestones
    productionJobs.forEach((j) => {
      if (!hasLogWith('production')) {
        events.push({
          id: `hist-prod-${j.id}`,
          type: 'PRODUCTION',
          title: `Production ${j.stage.replace(/_/g, ' ')}`,
          content: `${j.jobName || 'Fabrication job'} — Assigned to: ${j.assigneeName || 'Unassigned'}.`,
          actorName: j.assigneeName || 'Production Floor',
          createdAt: j.createdAt || j.startDate || new Date().toISOString(),
        });
      }
    });

    // 7. Installations milestones
    installations.forEach((inst) => {
      if (!hasLogWith('installation scheduled') && !hasLogWith('installation completed')) {
        events.push({
          id: `hist-inst-${inst.id}`,
          type: 'INSTALLATION',
          title: `Installation ${inst.status.replace(/_/g, ' ')}`,
          content: `Scheduled: ${inst.scheduledDate?.split('T')[0] || 'TBD'} · Assigned: ${
            inst.assigneeName || 'Unassigned'
          }${inst.pendingNotes ? ` · Pending: ${inst.pendingNotes}` : ''}`,
          actorName: inst.assigneeName || 'Installation Team',
          createdAt: inst.completedAt || inst.createdAt || inst.scheduledDate || new Date().toISOString(),
        });
      }
    });

    // 8. Payments milestones
    payments.forEach((p) => {
      if (!hasLogWith(p.amount.toLocaleString('en-IN'))) {
        events.push({
          id: `hist-pay-${p.id}`,
          type: 'PAYMENT',
          title: `${p.type === 'ADVANCE' ? 'Advance' : 'Final'} Payment (${p.status})`,
          content: `₹${p.amount.toLocaleString('en-IN')} · ${
            p.status === 'COMPLETED' && p.paidAt ? `Paid on ${p.paidAt.split('T')[0]}` : `Due ${p.dueDate || 'TBD'}`
          }`,
          actorName: 'Accounts',
          createdAt: p.paidAt || p.createdAt || p.dueDate || new Date().toISOString(),
        });
      }
    });

    // 9. Tasks milestones
    tasks.forEach((t) => {
      if (!hasLogWith(t.title)) {
        events.push({
          id: `hist-task-${t.id}`,
          type: 'TASK',
          title: `Task: ${t.title}`,
          content: `Status: ${t.status} · Priority: ${t.priority} · Assigned to: ${t.assigneeName || 'Unassigned'}`,
          actorName: t.assigneeName || 'Team',
          createdAt: t.createdAt || t.dueDate || new Date().toISOString(),
        });
      }
    });

    return events.sort((a, b) => {
      const tA = new Date(a.createdAt).getTime() || 0;
      const tB = new Date(b.createdAt).getTime() || 0;
      return timelineOrder === 'asc' ? tA - tB : tB - tA;
    });
  }, [project, customer, quotations, orders, productionJobs, installations, payments, tasks, timelineOrder]);

  if (loading) {
    return <div className="text-center py-10 text-muted">Loading complete project workspace...</div>;
  }

  if (!project) {
    return (
      <div className="text-center py-10">
        <h2 className="text-2xl font-bold text-primary mb-2">Project Not Found</h2>
        <button onClick={() => navigate('/admin/projects')} className="text-accent hover:underline">
          Return to Projects
        </button>
      </div>
    );
  }

  // Derive assignment statuses cleanly
  const salesAssignee = project.salesPersonName || customer?.salesPersonName || '';
  const taskAssignees = Array.from(new Set(tasks.map((t) => t.assigneeName).filter(Boolean))) as string[];
  const productionAssignees = Array.from(
    new Set(productionJobs.map((j) => j.assigneeName).filter(Boolean))
  ) as string[];
  const installationAssignees = Array.from(
    new Set(
      installations
        .flatMap((i) =>
          i.assignees && i.assignees.length > 0
            ? i.assignees.map((a) => a.name)
            : (i.assigneeName || '')
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
        )
        .filter(Boolean)
    )
  );

  const assignmentRows = [
    { label: 'Sales Person', assignee: salesAssignee },
    { label: 'Project Lead', assignee: project.assignedTo || '' },
    { label: 'Measurement Team', assignee: project.measurementAssignee || '' },
    { label: 'Task Assignees', assignee: taskAssignees.join(', ') },
    { label: 'Production Floor', assignee: productionAssignees.join(', ') },
    { label: 'Installation Team', assignee: installationAssignees.join(', ') },
  ];

  const measurers = staffUsers.filter((u) => u.role === 'Measurement');
  const visibleTimeline = isMeasurementUser
    ? unifiedTimeline.filter((ev) =>
        ['SYSTEM_EVENT', 'MEASUREMENT', 'NOTE', 'CALL', 'ASSIGNMENT', 'STAGE_CHANGE'].includes(ev.type)
      )
    : unifiedTimeline;

  const customerPhone = customer?.phone || project.customerPhone || '';
  const customerAddress = customer?.address || project.customerAddress || '';

  const getTimelineIconStyle = (type: TimelineLogType) => {
    switch (type) {
      case 'STAGE_CHANGE':
      case 'SYSTEM_EVENT':
        return { icon: Activity, cls: 'bg-emerald-100 text-emerald-700' };
      case 'MEASUREMENT':
        return { icon: Ruler, cls: 'bg-blue-100 text-blue-700' };
      case 'QUOTATION':
        return { icon: FileText, cls: 'bg-amber-100 text-amber-700' };
      case 'PRODUCTION':
        return { icon: Hammer, cls: 'bg-orange-100 text-orange-700' };
      case 'INSTALLATION':
        return { icon: Truck, cls: 'bg-purple-100 text-purple-700' };
      case 'PAYMENT':
        return { icon: IndianRupee, cls: 'bg-green-100 text-green-700' };
      case 'ASSIGNMENT':
        return { icon: UserCheck, cls: 'bg-indigo-100 text-indigo-700' };
      case 'TASK':
        return { icon: CheckCircle2, cls: 'bg-violet-100 text-violet-700' };
      case 'CALL':
        return { icon: Phone, cls: 'bg-sky-100 text-sky-700' };
      default:
        return { icon: MessageSquare, cls: 'bg-stone-100 text-stone-700' };
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/admin/projects')}
            className="p-2 bg-card border border-border rounded-lg hover:bg-secondary transition-colors shrink-0"
          >
            <ArrowLeft className="w-5 h-5 text-foreground" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-semibold text-primary">{project.projectName}</h1>
              {project.shop && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-secondary text-foreground text-xs font-semibold border border-border">
                  <Store className="w-3 h-3 text-primary" />
                  {project.shop}
                </span>
              )}
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-bold">
                Stage: {project.status}
              </span>
            </div>
            <p className="text-muted mt-1 text-sm">
              Customer: <span className="font-medium text-foreground">{project.customerName}</span>
              {customerPhone ? ` · ${customerPhone}` : ''}
              {salesAssignee ? ` · Sales: ${salesAssignee}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {!isMeasurementUser && (
            <button
              onClick={() => {
                navigator.clipboard.writeText(portalUrl);
                setCopiedLink(true);
                setTimeout(() => setCopiedLink(false), 2000);
                setShowLinkModal(true);
              }}
              className={`flex items-center gap-2 px-3 py-1.5 text-sm border rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                copiedLink
                  ? 'bg-green-50 text-green-700 border-green-200'
                  : 'bg-card border-border text-muted hover:text-foreground'
              }`}
            >
              {copiedLink ? <Check className="w-4 h-4 shrink-0" /> : <LinkIcon className="w-4 h-4 shrink-0" />}
              {copiedLink ? 'Copied Link' : 'Share Portal'}
            </button>
          )}

          {canManageProjectAdmin && (
            <>
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-muted whitespace-nowrap">Measurer:</span>
                <SelectInput
                  value={project.measurementAssignee || ''}
                  onChange={(e) => handleAssignMeasurer(e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {measurers.map((u) => (
                    <option key={u.id} value={u.name}>
                      {u.name}
                    </option>
                  ))}
                </SelectInput>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-muted whitespace-nowrap">Lead:</span>
                <SelectInput
                  value={project.assignedTo || ''}
                  onChange={(e) => handleAssignCoordinator(e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {staffUsers.map((u) => (
                    <option key={u.id} value={u.name}>
                      {u.name} ({u.role})
                    </option>
                  ))}
                </SelectInput>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-muted whitespace-nowrap">Stage:</span>
                <SelectInput
                  value={project.status}
                  onChange={(e) => handleStatusChange(e.target.value as ProjectStatus)}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </SelectInput>
              </div>
            </>
          )}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-card p-5 rounded-2xl border border-border shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
            <FolderKanban className="w-5 h-5 text-primary" />
          </div>
          <div>
            <p className="text-xs text-muted mb-0.5">Category &amp; Shop</p>
            <p className="font-semibold text-foreground text-sm">
              {project.category} · {project.shop || 'Weaves'}
            </p>
          </div>
        </div>

        {!isMeasurementUser ? (
          <div className="bg-card p-5 rounded-2xl border border-border shadow-sm flex items-center gap-4">
            <div className="w-11 h-11 rounded-full bg-accent/10 flex items-center justify-center shrink-0">
              <IndianRupee className="w-5 h-5 text-accent" />
            </div>
            <div>
              <p className="text-xs text-muted mb-0.5">Total Budget</p>
              <p className="font-semibold text-foreground flex items-center">
                <IndianRupee className="w-4 h-4 mr-0.5" />
                {project.budget.toLocaleString('en-IN')}
              </p>
            </div>
          </div>
        ) : (
          <div className="bg-card p-5 rounded-2xl border border-border shadow-sm flex items-center gap-4">
            <div className="w-11 h-11 rounded-full bg-blue-50 flex items-center justify-center shrink-0">
              <Ruler className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-xs text-muted mb-0.5">Measurement Status</p>
              <p className="font-semibold text-foreground text-sm">
                {project.measurementStatus || 'PENDING'} ({project.measurementImages?.length || 0} photos)
              </p>
            </div>
          </div>
        )}

        <div className="bg-card p-5 rounded-2xl border border-border shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-[#10b981]/10 flex items-center justify-center shrink-0">
            <Activity className="w-5 h-5 text-[#10b981]" />
          </div>
          <div className="w-full">
            <div className="flex justify-between items-center mb-1">
              <p className="text-xs text-muted">Stage Progress</p>
              <span className="text-xs font-bold text-[#10b981]">{project.progress}%</span>
            </div>
            <div className="w-full bg-secondary/50 rounded-full h-1.5 mt-1">
              <div
                className="bg-[#10b981] h-1.5 rounded-full transition-all duration-500"
                style={{ width: `${project.progress}%` }}
              />
            </div>
          </div>
        </div>

        <div className="bg-card p-5 rounded-2xl border border-border shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-[#8b5cf6]/10 flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5 text-[#8b5cf6]" />
          </div>
          <div>
            <p className="text-xs text-muted mb-0.5">Schedule</p>
            <p className="font-semibold text-foreground text-xs sm:text-sm">
              {project.startDate} to {project.endDate}
            </p>
          </div>
        </div>
      </div>

      {/* Team & Assignment Status Card — Who is assigned / Unassigned across every role */}
      <div className="bg-card p-6 rounded-2xl border border-border shadow-sm">
        <h2 className="text-base font-semibold text-foreground mb-4 flex items-center gap-2">
          <UserCheck className="w-5 h-5 text-primary" />
          Team &amp; Assignment Overview
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          {assignmentRows.map((row) => {
            const isAssigned = Boolean(row.assignee);
            return (
              <div
                key={row.label}
                className={`p-3.5 rounded-xl border ${
                  isAssigned
                    ? 'bg-emerald-50/40 border-emerald-200/80'
                    : 'bg-amber-50/40 border-amber-200/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-medium text-muted">{row.label}</span>
                  {isAssigned ? (
                    <UserCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <UserX className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  )}
                </div>
                <p
                  className={`text-sm font-semibold truncate ${
                    isAssigned ? 'text-foreground' : 'text-amber-700'
                  }`}
                  title={row.assignee || 'Not assigned yet'}
                >
                  {row.assignee || 'Unassigned'}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns */}
        <div className="lg:col-span-2 space-y-6">
          {/* Showroom Material Selections & Photos */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                Showroom Selections &amp; Reference
              </span>
              {!isMeasurementUser && (
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 text-xs font-semibold cursor-pointer transition-colors">
                  <ImagePlus className="w-3.5 h-3.5" />
                  Add Material Photos
                  <input type="file" accept="image/*" multiple onChange={handleUploadMoreImages} className="hidden" />
                </label>
              )}
            </div>
            <MaterialSelectionsGallery
              images={project.selectionImages}
              materialCode={project.materialCode}
              selectionNotes={project.selectionNotes}
              title="Selected Materials, Codes & Showroom Photos"
            />
            {(!project.selectionImages || project.selectionImages.length === 0) &&
              !project.materialCode &&
              !project.selectionNotes && (
                <div className="bg-card p-5 rounded-2xl border border-dashed border-border text-sm text-muted text-center">
                  No material images or showroom notes uploaded for this project yet.
                </div>
              )}
          </div>

          {/* Site Measurements, Paper Photos & Notes */}
          <div className="bg-card p-6 rounded-2xl border border-border shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold flex items-center gap-2 text-foreground">
                  <Ruler className="w-5 h-5 text-primary" />
                  Site Measurements &amp; Paper Photos
                </h2>
                <p className="text-xs text-muted mt-0.5">
                  Status: <strong className="text-foreground">{project.measurementStatus || 'PENDING'}</strong>
                  {project.measurementAssignee ? ` · Assigned: ${project.measurementAssignee}` : ' · Unassigned'}
                </p>
              </div>
              {canEditMeasurements && (
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 text-primary hover:bg-primary/20 rounded-lg text-xs font-semibold cursor-pointer transition-colors">
                    <Camera className="w-3.5 h-3.5" />
                    {uploadingMeasurePhoto ? 'Uploading...' : 'Upload Paper Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleUploadMeasurementPhotos}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowMeasureForm((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-secondary/70 text-foreground hover:bg-secondary rounded-lg text-xs font-semibold transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {showMeasureForm ? 'Close Room Form' : 'Add Room'}
                  </button>
                </div>
              )}
            </div>

            {/* Uploaded Paper Measurement Photos */}
            {project.measurementImages && project.measurementImages.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Uploaded Measurement Paper Sheets ({project.measurementImages.length})
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {project.measurementImages.map((img, idx) => (
                    <div
                      key={img.id || idx}
                      className="group relative rounded-xl border border-border overflow-hidden bg-background"
                    >
                      <div
                        className="h-32 overflow-hidden cursor-pointer relative"
                        onClick={() => setZoomMeasureImg(img)}
                      >
                        <img
                          src={img.url}
                          alt={img.caption || `Measurement paper ${idx + 1}`}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute top-2 left-2 w-6 h-6 rounded-full bg-black/50 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <ZoomIn className="w-3.5 h-3.5" />
                        </div>
                      </div>
                      {canEditMeasurements && (
                        <button
                          type="button"
                          onClick={() => handleDeleteMeasurementPhoto(img.id)}
                          className="absolute top-2 right-2 p-1 rounded-full bg-black/60 text-white hover:bg-red-600 transition-colors"
                          title="Delete photo"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                      <div className="p-2 text-xs">
                        <p className="font-medium text-foreground truncate">
                          {img.caption || `Paper Sheet #${idx + 1}`}
                        </p>
                        {img.uploadedBy && <p className="text-[11px] text-muted truncate">By {img.uploadedBy}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Editable Measurement Notes, Site Address, Conditions & Date */}
            {canEditMeasurements ? (
              <div className="p-4 bg-background border border-border rounded-xl space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-muted mb-1">Measurement Date</label>
                    <input
                      type="date"
                      value={measurementDateDraft}
                      onChange={(e) => setMeasurementDateDraft(e.target.value)}
                      className="w-full px-3 py-1.5 bg-card border border-border rounded-lg text-xs text-foreground focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-muted mb-1">Site Address</label>
                    <input
                      type="text"
                      value={siteAddressDraft}
                      onChange={(e) => setSiteAddressDraft(e.target.value)}
                      placeholder="Confirm or enter customer site address..."
                      className="w-full px-3 py-1.5 bg-card border border-border rounded-lg text-xs text-foreground focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-muted mb-1">Measurement Notes</label>
                    <textarea
                      value={measurementNotesDraft}
                      onChange={(e) => setMeasurementNotesDraft(e.target.value)}
                      placeholder="Write measurement summary, sizes, rod/track notes..."
                      className="w-full px-3 py-2 bg-card border border-border rounded-lg text-xs text-foreground h-20 resize-y focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted mb-1">Site Conditions / Obstructions</label>
                    <textarea
                      value={siteConditionsDraft}
                      onChange={(e) => setSiteConditionsDraft(e.target.value)}
                      placeholder="Ceiling strength, AC duct clearance, electrical points, lift access..."
                      className="w-full px-3 py-2 bg-card border border-border rounded-lg text-xs text-foreground h-20 resize-y focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    disabled={savingMeasureNotes}
                    onClick={() => handleSaveSiteMeasurementNotes(false)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-card border border-border text-foreground rounded-lg text-xs font-semibold hover:bg-secondary disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {savingMeasureNotes ? 'Saving...' : 'Save Notes'}
                  </button>
                  {project.measurementStatus !== 'COMPLETED' && (
                    <button
                      type="button"
                      disabled={savingMeasureNotes}
                      onClick={() => handleSaveSiteMeasurementNotes(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Measurement Completed
                    </button>
                  )}
                </div>
              </div>
            ) : (
              (project.measurementNotes || project.siteConditions) && (
                <div className="p-3.5 bg-background border border-border rounded-xl text-xs space-y-1">
                  {project.measurementNotes && <p className="text-foreground">{project.measurementNotes}</p>}
                  {project.siteConditions && <p className="text-muted">Site Conditions: {project.siteConditions}</p>}
                </div>
              )
            )}

            {showMeasureForm && canEditMeasurements && (
              <form
                onSubmit={handleAddMeasurement}
                className="p-4 bg-background border border-border rounded-xl space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    required
                    type="text"
                    value={measureRoom}
                    onChange={(e) => setMeasureRoom(e.target.value)}
                    placeholder="Room / Area (e.g. Master Bedroom)"
                    className="px-3 py-2 bg-card border border-border rounded-lg text-sm focus:outline-none focus:border-primary"
                  />
                  <input
                    type="text"
                    value={measureDimensions}
                    onChange={(e) => setMeasureDimensions(e.target.value)}
                    placeholder="Dimensions (e.g. 96 x 84 in)"
                    className="px-3 py-2 bg-card border border-border rounded-lg text-sm focus:outline-none focus:border-primary"
                  />
                  <input
                    type="text"
                    value={measureMountType}
                    onChange={(e) => setMeasureMountType(e.target.value)}
                    placeholder="Mount / Hardware (e.g. Ceiling Track)"
                    className="px-3 py-2 bg-card border border-border rounded-lg text-sm focus:outline-none focus:border-primary"
                  />
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={measureDetails}
                    onChange={(e) => setMeasureDetails(e.target.value)}
                    placeholder="Notes (pleat style, clearance, quantity...)"
                    className="flex-1 px-3 py-2 bg-card border border-border rounded-lg text-sm focus:outline-none focus:border-primary"
                  />
                  <button
                    type="submit"
                    disabled={savingMeasure}
                    className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-xs font-semibold hover:bg-primary/90 disabled:opacity-50"
                  >
                    {savingMeasure ? 'Saving...' : 'Save Room Entry'}
                  </button>
                </div>
              </form>
            )}

            {project.measurements && project.measurements.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {project.measurements.map((m) => (
                  <div key={m.id} className="p-4 bg-background border border-border rounded-xl flex justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <span className="inline-block text-xs font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                        {m.room}
                      </span>
                      {(m.dimensions || m.mountType) && (
                        <p className="text-xs font-semibold text-foreground">
                          {[m.dimensions, m.mountType].filter(Boolean).join(' · ')}
                        </p>
                      )}
                      {m.details && m.details !== m.dimensions && (
                        <p className="text-xs text-muted">{m.details}</p>
                      )}
                      <p className="text-[11px] text-muted">
                        By {m.recordedBy || 'Team'}
                        {m.createdAt ? ` · ${new Date(m.createdAt).toLocaleDateString('en-IN')}` : ''}
                      </p>
                    </div>
                    {canEditMeasurements && (
                      <button
                        type="button"
                        onClick={() => handleDeleteMeasurement(m.id)}
                        className="text-muted hover:text-destructive p-1 h-fit"
                        title="Delete measurement"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Complete Project Pipeline — Hidden from Measurement Role */}
          {!isMeasurementUser && (
            <div className="bg-card p-6 rounded-2xl border border-border shadow-sm">
            <h2 className="text-xl font-semibold mb-6 flex items-center gap-2 text-foreground">
              <Activity className="w-5 h-5 text-primary" />
              Complete Project Pipeline
            </h2>

            <div className="space-y-4">
              {/* 1. Quotations */}
              <div className="p-4 bg-secondary/30 rounded-xl border border-border/50">
                <h3 className="font-semibold mb-3 text-xs uppercase tracking-wider text-muted flex items-center gap-2">
                  <FileText className="w-3.5 h-3.5 text-primary" />
                  1. Quotations ({quotations.length})
                </h3>
                {quotations.length === 0 ? (
                  <p className="text-sm text-muted">No quotations generated yet.</p>
                ) : (
                  <div className="space-y-2">
                    {quotations.map((q) => (
                      <div
                        key={q.id}
                        className="flex flex-wrap justify-between items-center gap-2 bg-background p-3 rounded-lg border border-border shadow-sm"
                      >
                        <div>
                          <span className="font-semibold text-sm text-foreground">
                            ₹{q.total.toLocaleString('en-IN')}
                          </span>
                          <span className="text-xs text-muted ml-2">
                            ({q.items?.length || 0} items · {q.date || 'N/A'})
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => downloadQuotationPdf(q, customer || undefined)}
                            className="p-1.5 rounded border border-border text-muted hover:text-primary"
                            title="Download PDF"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                              q.status === 'APPROVED'
                                ? 'bg-[#10b981]/10 text-[#10b981]'
                                : 'bg-amber-500/10 text-amber-700'
                            }`}
                          >
                            {q.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 2. Purchase Orders */}
              <div className="p-4 bg-secondary/30 rounded-xl border border-border/50">
                <h3 className="font-semibold mb-3 text-xs uppercase tracking-wider text-muted flex items-center gap-2">
                  <ShoppingCart className="w-3.5 h-3.5 text-primary" />
                  2. Purchase Orders ({orders.length})
                </h3>
                {orders.length === 0 ? (
                  <p className="text-sm text-muted">No orders placed yet.</p>
                ) : (
                  <div className="space-y-2">
                    {orders.map((o) => (
                      <div
                        key={o.id}
                        className="flex flex-wrap justify-between items-center gap-2 bg-background p-3 rounded-lg border border-border shadow-sm"
                      >
                        <div>
                          <span className="font-medium text-sm text-foreground">
                            {o.poNumber || `Order #${o.id.slice(-6).toUpperCase()}`}
                          </span>
                          <span className="text-xs text-muted ml-2">
                            {o.vendor || 'Pending Vendor'} · ₹{Number(o.amount || 0).toLocaleString('en-IN')}
                          </span>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            o.status === 'DELIVERED' || o.status === 'READY'
                              ? 'bg-[#10b981]/10 text-[#10b981]'
                              : 'bg-blue-500/10 text-blue-600'
                          }`}
                        >
                          {o.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 3. Production */}
              <div className="p-4 bg-secondary/30 rounded-xl border border-border/50">
                <h3 className="font-semibold mb-3 text-xs uppercase tracking-wider text-muted flex items-center gap-2">
                  <Hammer className="w-3.5 h-3.5 text-primary" />
                  3. Production Floor ({productionJobs.length})
                </h3>
                {productionJobs.length === 0 ? (
                  <p className="text-sm text-muted">Not pushed to production yet.</p>
                ) : (
                  <div className="space-y-2">
                    {productionJobs.map((j) => (
                      <div
                        key={j.id}
                        className="flex flex-wrap justify-between items-center gap-2 bg-background p-3 rounded-lg border border-border shadow-sm"
                      >
                        <div>
                          <span className="font-medium text-sm text-foreground">
                            {j.jobName || 'Factory Fabrication'}
                          </span>
                          <span className="text-xs text-muted ml-2">
                            Assigned:{' '}
                            <strong className={j.assigneeName ? 'text-foreground' : 'text-amber-700'}>
                              {j.assigneeName || 'Unassigned'}
                            </strong>
                            {j.deadline ? ` · Due ${j.deadline}` : ''}
                          </span>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            j.stage === 'COMPLETED'
                              ? 'bg-[#10b981]/10 text-[#10b981]'
                              : 'bg-amber-500/10 text-amber-600'
                          }`}
                        >
                          {j.stage}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 4. Installations */}
              <div className="p-4 bg-secondary/30 rounded-xl border border-border/50">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h3 className="font-semibold text-xs uppercase tracking-wider text-muted flex items-center gap-2">
                    <Truck className="w-3.5 h-3.5 text-primary" />
                    4. Installation ({installations.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => navigate('/admin/installations')}
                    className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
                  >
                    Manage / Configure Work Plan
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>
                {installations.length === 0 ? (
                  <p className="text-sm text-muted">No installation scheduled yet.</p>
                ) : (
                  <div className="space-y-3">
                    {installations.map((i) => {
                      const steps = [...(i.checklist || [])].sort((a, b) => (a.order || 0) - (b.order || 0));
                      const doneCount = steps.filter((s) => s.status === 'COMPLETED').length;
                      const siteImgs = i.siteImages || [];

                      return (
                        <div
                          key={i.id}
                          className="bg-background p-3.5 rounded-lg border border-border shadow-sm space-y-3"
                        >
                          <div className="flex flex-wrap justify-between items-center gap-2">
                            <div>
                              <span className="font-medium text-sm text-foreground">
                                Date: {(i.scheduledDate || '').split('T')[0]}
                                {i.timeSlot ? ` (${i.timeSlot})` : ''}
                              </span>
                              <span className="text-xs text-muted ml-2">
                                Team:{' '}
                                <strong className={i.assigneeName ? 'text-foreground' : 'text-amber-700'}>
                                  {i.assigneeName || 'Unassigned'}
                                </strong>
                              </span>
                              {steps.length > 0 && (
                                <span className="text-xs text-muted ml-2">
                                  Progress: <strong className="text-foreground">{doneCount}/{steps.length}</strong> steps done
                                </span>
                              )}
                            </div>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                i.status === 'COMPLETED'
                                  ? 'bg-[#10b981]/10 text-[#10b981]'
                                  : i.status === 'PENDING'
                                  ? 'bg-amber-500/15 text-amber-800 border border-amber-300'
                                  : i.status === 'IN_PROGRESS'
                                  ? 'bg-blue-500/10 text-blue-700'
                                  : 'bg-purple-500/10 text-purple-600'
                              }`}
                            >
                              {i.status.replace('_', ' ')}
                            </span>
                          </div>

                          {i.status === 'PENDING' && (
                            <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                              <div>
                                <span className="font-semibold">Marked Pending by Installer:</span>{' '}
                                {i.pendingNotes || 'No blocker note provided.'}
                              </div>
                            </div>
                          )}

                          {steps.length > 0 && (
                            <div className="space-y-1.5">
                              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                                Priority Installation Checklist
                              </div>
                              {steps.map((step) => (
                                <div
                                  key={step.id}
                                  className={`p-2.5 rounded-lg border text-xs ${
                                    step.status === 'COMPLETED'
                                      ? 'bg-emerald-50/50 border-emerald-200'
                                      : 'bg-secondary/20 border-border'
                                  }`}
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                      <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center text-[10px]">
                                        {step.order}
                                      </span>
                                      <span className="font-semibold text-foreground">{step.title}</span>
                                    </div>
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                        step.status === 'COMPLETED'
                                          ? 'bg-emerald-100 text-emerald-800'
                                          : 'bg-amber-100 text-amber-800'
                                      }`}
                                    >
                                      {step.status}
                                    </span>
                                  </div>
                                  {step.instructions && (
                                    <p className="text-muted mt-1 ml-7">{step.instructions}</p>
                                  )}
                                  {step.installerNotes && (
                                    <p className="text-foreground mt-1 ml-7 bg-background/80 px-2 py-1 rounded border border-border/60">
                                      <span className="text-muted font-medium">Installer note:</span> {step.installerNotes}
                                    </p>
                                  )}
                                  {step.photos && step.photos.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5 mt-2 ml-7">
                                      {step.photos.map((photo) => (
                                        <button
                                          key={photo.id}
                                          type="button"
                                          onClick={() => setZoomInstallPhoto(photo)}
                                          className="relative group rounded-md overflow-hidden border border-border w-14 h-14 bg-black/5"
                                          title={photo.caption || 'View installation photo'}
                                        >
                                          <img
                                            src={photo.url}
                                            alt={photo.caption || 'Step photo'}
                                            className="w-full h-full object-cover"
                                          />
                                          <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                            <ZoomIn className="w-4 h-4 text-white" />
                                          </span>
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}

                          {siteImgs.length > 0 && (
                            <div>
                              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted mb-1.5 flex items-center gap-1">
                                <Camera className="w-3 h-3" />
                                Overall Site Photos ({siteImgs.length})
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {siteImgs.map((photo) => (
                                  <button
                                    key={photo.id}
                                    type="button"
                                    onClick={() => setZoomInstallPhoto(photo)}
                                    className="relative group rounded-lg overflow-hidden border border-border w-16 h-16 bg-black/5"
                                    title={photo.caption || `${photo.kind || 'SITE'} photo`}
                                  >
                                    <img
                                      src={photo.url}
                                      alt={photo.caption || 'Site photo'}
                                      className="w-full h-full object-cover"
                                    />
                                    <span className="absolute bottom-0 inset-x-0 bg-black/65 text-white text-[9px] px-1 py-0.5 truncate">
                                      {photo.kind || 'SITE'}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 5. Payments */}
              <div className="p-4 bg-secondary/30 rounded-xl border border-border/50">
                <h3 className="font-semibold mb-3 text-xs uppercase tracking-wider text-muted flex items-center gap-2">
                  <CreditCard className="w-3.5 h-3.5 text-primary" />
                  5. Payments ({payments.length})
                </h3>
                {payments.length === 0 ? (
                  <p className="text-sm text-muted">No payment milestones recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {payments.map((p) => (
                      <div
                        key={p.id}
                        className="flex flex-wrap justify-between items-center gap-2 bg-background p-3 rounded-lg border border-border shadow-sm"
                      >
                        <div>
                          <span className="font-medium text-sm text-foreground">
                            {p.type === 'ADVANCE' ? 'Advance' : 'Final'} — ₹{p.amount.toLocaleString('en-IN')}
                          </span>
                          <span className="text-xs text-muted ml-2">
                            {p.status === 'COMPLETED' && p.paidAt
                              ? `Paid ${p.paidAt.split('T')[0]}`
                              : `Due ${p.dueDate || 'TBD'}`}
                          </span>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            p.status === 'COMPLETED'
                              ? 'bg-emerald-50 text-emerald-700'
                              : p.status === 'OVERDUE'
                              ? 'bg-red-50 text-red-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {p.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            </div>
          )}
        </div>

        {/* Right Sidebar — Customer Details & Quick Actions */}
        <div className="space-y-6">
          <div className="bg-card p-6 rounded-2xl border border-border shadow-sm space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted border-b border-border pb-2">
              Customer Details
            </h2>
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-primary/15 text-primary font-bold flex items-center justify-center shrink-0">
                {project.customerName.charAt(0).toUpperCase()}
              </div>
              <div>
                <h3 className="font-semibold text-foreground">{project.customerName}</h3>
                <p className="text-xs text-muted">{customer?.service || project.category}</p>
              </div>
            </div>

            <div className="space-y-3 text-sm pt-2">
              {customerPhone && (
                <div className="flex items-center justify-between gap-2">
                  <a
                    href={`tel:${customerPhone}`}
                    className="flex items-center gap-2 text-foreground hover:text-primary font-medium"
                  >
                    <Phone className="w-4 h-4 text-primary" />
                    {customerPhone}
                  </a>
                  <a
                    href={`https://wa.me/${customerPhone.replace(/[^0-9]/g, '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1.5 rounded-md border border-border text-muted hover:text-[#25D366]"
                    title="WhatsApp Customer"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </a>
                </div>
              )}

              <div className="flex items-start gap-2 text-muted">
                <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                <span className={customerAddress ? 'text-foreground' : 'text-amber-700 italic'}>
                  {customerAddress || 'Address not entered yet'}
                </span>
              </div>

              {customer?.notes && (
                <div className="p-3 bg-background rounded-xl border border-border/70 text-xs text-muted whitespace-pre-wrap">
                  {customer.notes}
                </div>
              )}

              {customer && !isMeasurementUser && (
                <button
                  type="button"
                  onClick={() => navigate(`/admin/customers/${customer.id}`)}
                  className="w-full py-2 text-xs font-semibold text-primary bg-primary/10 hover:bg-primary/20 rounded-lg transition-colors"
                >
                  Open Full Customer Profile
                </button>
              )}
            </div>
          </div>

          <div className="bg-card p-6 rounded-2xl border border-border shadow-sm">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2 text-foreground">
              <Briefcase className="w-5 h-5 text-primary" />
              Quick Actions
            </h2>
            <div className="space-y-2.5">
              {isMeasurementUser ? (
                <>
                  <button
                    onClick={() => navigate('/admin/measurements')}
                    className="w-full py-2.5 bg-primary/10 text-primary font-medium rounded-lg hover:bg-primary/20 transition-colors border border-primary/20 text-sm"
                  >
                    Site Measurements Queue
                  </button>
                  <button
                    onClick={() => navigate('/admin/calendar')}
                    className="w-full py-2.5 bg-background text-foreground font-medium rounded-lg border border-border hover:bg-secondary transition-colors text-sm"
                  >
                    View Schedule Calendar
                  </button>
                  <button
                    onClick={() => navigate('/admin/leaves')}
                    className="w-full py-2.5 bg-background text-foreground font-medium rounded-lg border border-border hover:bg-secondary transition-colors text-sm"
                  >
                    My Leaves
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => navigate('/admin/quotations')}
                    className="w-full py-2.5 bg-primary/10 text-primary font-medium rounded-lg hover:bg-primary/20 transition-colors border border-primary/20 text-sm"
                  >
                    Create / View Quotation
                  </button>
                  <button
                    onClick={() => navigate('/admin/installations')}
                    className="w-full py-2.5 bg-background text-foreground font-medium rounded-lg border border-border hover:bg-secondary transition-colors text-sm"
                  >
                    Manage Installations
                  </button>
                  <button
                    onClick={() => navigate('/admin/payments')}
                    className="w-full py-2.5 bg-background text-foreground font-medium rounded-lg border border-border hover:bg-secondary transition-colors text-sm"
                  >
                    Record Payment
                  </button>
                  <button
                    onClick={() => navigate('/admin/calendar')}
                    className="w-full py-2.5 bg-background text-foreground font-medium rounded-lg border border-border hover:bg-secondary transition-colors text-sm"
                  >
                    Log Site Visit
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Section: Complete Project Timeline & Note Composer (WaWCRM style) */}
      <div className="bg-card p-6 sm:p-8 rounded-2xl border border-border shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
              <Activity className="w-5 h-5 text-primary" />
              Complete Project Activity Timeline
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Full chronological history from enquiry, measurements, assignments, estimates, and production to installation.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setTimelineOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-background text-xs font-medium text-foreground hover:bg-secondary transition-colors w-fit"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-primary" />
            {timelineOrder === 'asc' ? 'Chronological (Enquiry → Latest)' : 'Latest First'}
          </button>
        </div>

        {/* Note / Call / Task Composer */}
        <form onSubmit={handlePostLog} className="bg-background p-4 rounded-xl border border-border space-y-3">
          <input
            type="text"
            placeholder="Add an internal note, log a customer call, or create a project task..."
            value={newLogContent}
            onChange={(e) => setNewLogContent(e.target.value)}
            className="w-full bg-transparent text-sm text-foreground placeholder:text-muted focus:outline-none"
          />
          <div className="flex flex-wrap justify-between items-center gap-2 pt-2 border-t border-border/60">
            <div className="flex gap-1.5">
              {(
                [
                  { id: 'NOTE', label: 'Note' },
                  { id: 'CALL', label: 'Call' },
                  { id: 'TASK', label: 'Task' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setNewLogType(t.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    newLogType === t.id
                      ? 'bg-primary/15 text-primary'
                      : 'text-muted hover:bg-secondary hover:text-foreground'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <button
              type="submit"
              disabled={!newLogContent.trim() || postingLog}
              className="px-4 py-1.5 bg-primary text-primary-foreground rounded-lg text-xs font-semibold hover:bg-primary/90 disabled:opacity-50"
            >
              {postingLog ? 'Posting...' : 'Post Update'}
            </button>
          </div>
        </form>

        {/* Vertical Timeline */}
        {visibleTimeline.length === 0 ? (
          <p className="text-sm text-muted text-center py-6">No timeline activity recorded yet.</p>
        ) : (
          <div className="relative pl-6 sm:pl-8 space-y-5 before:absolute before:left-3 sm:before:left-4 before:top-2 before:bottom-2 before:w-0.5 before:bg-border">
            {visibleTimeline.map((event) => {
              const { icon: Icon, cls } = getTimelineIconStyle(event.type);
              const dateObj = new Date(event.createdAt);
              const dateLabel = Number.isNaN(dateObj.getTime())
                ? event.createdAt
                : dateObj.toLocaleString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                    hour12: true,
                  });

              return (
                <div key={event.id} className="relative">
                  <div
                    className={`absolute -left-6 sm:-left-8 top-0.5 w-6 h-6 sm:w-8 sm:h-8 rounded-full border-2 border-card shadow-sm flex items-center justify-center ${cls}`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="bg-background rounded-xl border border-border/80 p-4 ml-2 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-foreground">
                          {event.title || event.type.replace(/_/g, ' ')}
                        </span>
                        {event.actorName && (
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-secondary text-muted">
                            {event.actorName}
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-muted">{dateLabel}</span>
                    </div>
                    <p className="text-sm text-muted">{event.content}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Portal Link Copied Modal */}
      <Modal
        isOpen={showLinkModal}
        onClose={() => setShowLinkModal(false)}
        title="Client Portal Link Copied"
      >
        <div className="space-y-4">
          <p className="text-muted text-sm">
            The public client portal link has been copied to your clipboard. Share it via WhatsApp or email so
            your client can track live status, download quotation PDFs, approve estimates, and pay online.
          </p>
          <div className="p-3 bg-secondary/40 border border-border rounded-lg text-xs font-mono text-foreground break-all">
            {portalUrl}
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <a
              href={`/portal/${project.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 border border-border bg-background text-foreground font-medium rounded-lg hover:bg-secondary transition-colors text-sm"
            >
              <ExternalLink className="w-4 h-4" />
              Open Portal
            </a>
            <button
              onClick={() => setShowLinkModal(false)}
              className="px-6 py-2 bg-primary text-primary-foreground font-medium rounded-lg hover:bg-primary/90 transition-colors shadow-sm text-sm"
            >
              Done
            </button>
          </div>
        </div>
      </Modal>

      {/* Measurement Paper Photo Lightbox */}
      {zoomMeasureImg && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setZoomMeasureImg(null)}
        >
          <div
            className="bg-card rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-border"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <span className="text-sm font-semibold text-foreground">
                {zoomMeasureImg.caption || 'Measurement Paper Sheet'}
              </span>
              <button onClick={() => setZoomMeasureImg(null)} className="text-muted hover:text-foreground p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center max-h-[75vh]">
              <img
                src={zoomMeasureImg.url}
                alt={zoomMeasureImg.caption || 'Measurement paper'}
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}

      {/* Installation Photo Lightbox */}
      {zoomInstallPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setZoomInstallPhoto(null)}
        >
          <div
            className="bg-card rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-border"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <div className="min-w-0">
                <span className="text-sm font-semibold text-foreground block truncate">
                  {zoomInstallPhoto.caption || 'Installation Photo'}
                </span>
                {(zoomInstallPhoto.uploadedBy || zoomInstallPhoto.kind) && (
                  <span className="text-xs text-muted">
                    {zoomInstallPhoto.kind ? `${zoomInstallPhoto.kind} ` : ''}
                    {zoomInstallPhoto.uploadedBy ? `by ${zoomInstallPhoto.uploadedBy}` : ''}
                  </span>
                )}
              </div>
              <button onClick={() => setZoomInstallPhoto(null)} className="text-muted hover:text-foreground p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center max-h-[75vh]">
              <img
                src={zoomInstallPhoto.url}
                alt={zoomInstallPhoto.caption || 'Installation site photo'}
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
