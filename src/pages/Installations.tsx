import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getInstallations,
  addInstallation,
  updateInstallation,
  getProjects,
  getAvailableInstallers,
  getCustomers,
} from '../api/services';
import type {
  Installation,
  InstallationAssignee,
  InstallationChecklistStep,
  InstallationPhoto,
  InstallationStatus,
  Project,
  User,
  Customer,
} from '../api/db';
import {
  Calendar as CalendarIcon,
  MapPin,
  X,
  Phone,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Users,
  Edit3,
  Store,
  UserPlus,
  PlayCircle,
  Image as ImageIcon,
  Camera,
  ListChecks,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  ZoomIn,
  Eye,
  ExternalLink,
} from 'lucide-react';
import { SelectInput } from '../components/ui/SelectInput';
import { DateInput } from '../components/ui/DateInput';
import { getStoredUser } from '../lib/auth';
import { compressImageFile } from '../lib/imageUtils';
import { MaterialSelectionsGallery } from '../components/MaterialSelectionsGallery';

export function Installations() {
  const navigate = useNavigate();
  const currentUser = getStoredUser();
  const isInstaller = currentUser?.role === 'Installation';

  const [installations, setInstallations] = useState<Installation[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter state
  const [filterDate, setFilterDate] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | InstallationStatus>('ALL');

  // Schedule / Assign + Work Plan Checklist Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [assigningInstall, setAssigningInstall] = useState<Installation | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [timeSlot, setTimeSlot] = useState('10:00 AM - 01:00 PM');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  // Ordered Checklist Builder (What to complete 1st, 2nd, 3rd...)
  const [checklistDraft, setChecklistDraft] = useState<InstallationChecklistStep[]>([]);
  const [newStepTitle, setNewStepTitle] = useState('');
  const [newStepInstructions, setNewStepInstructions] = useState('');

  // Leave-filtered installers (1 or 2 persons)
  const [availableInstallers, setAvailableInstallers] = useState<User[]>([]);
  const [onLeaveCount, setOnLeaveCount] = useState(0);
  const [loadingInstallers, setLoadingInstallers] = useState(false);
  const [installer1Id, setInstaller1Id] = useState('');
  const [installer2Id, setInstaller2Id] = useState('');

  // Field Installer Action Modals
  const [addressModalInst, setAddressModalInst] = useState<Installation | null>(null);
  const [addressDraft, setAddressDraft] = useState('');
  const [savingAddress, setSavingAddress] = useState(false);

  const [pendingModalInst, setPendingModalInst] = useState<Installation | null>(null);
  const [pendingNotesDraft, setPendingNotesDraft] = useState('');
  const [pendingPhotosDraft, setPendingPhotosDraft] = useState<InstallationPhoto[]>([]);
  const [savingPending, setSavingPending] = useState(false);

  const [materialsModalProject, setMaterialsModalProject] = useState<Project | null>(null);

  // Admin Inspect Progress / Site Photos Modal + Zoom Lightbox
  const [inspectInst, setInspectInst] = useState<Installation | null>(null);
  const [zoomPhoto, setZoomPhoto] = useState<InstallationPhoto | null>(null);
  const [uploadingPhotoFor, setUploadingPhotoFor] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (!isModalOpen && !assigningInstall) return;
    const targetDate = (scheduledDate || '').split('T')[0];
    setLoadingInstallers(true);
    getAvailableInstallers(targetDate)
      .then((res) => {
        setAvailableInstallers(res.availableInstallers);
        setOnLeaveCount(res.onLeaveIds.length);
        const validIds = new Set(res.availableInstallers.map((u) => u.id));
        if (installer1Id && !validIds.has(installer1Id)) setInstaller1Id('');
        if (installer2Id && !validIds.has(installer2Id)) setInstaller2Id('');
      })
      .finally(() => setLoadingInstallers(false));
  }, [scheduledDate, isModalOpen, assigningInstall]);

  const loadData = async () => {
    setLoading(true);
    const [instData, projData, custData] = await Promise.all([
      getInstallations({ skipShopFilter: isInstaller }),
      getProjects({ skipShopFilter: isInstaller }).catch(() => [] as Project[]),
      getCustomers({ skipShopFilter: isInstaller }).catch(() => [] as Customer[]),
    ]);
    setInstallations(instData);
    setProjects(projData);
    setCustomers(custData);
    setLoading(false);
  };

  const resolveCustomerPhone = (inst: Installation) => {
    if (inst.customerPhone) return inst.customerPhone;
    const proj = projects.find((p) => p.id === inst.projectId);
    if (proj?.customerPhone) return proj.customerPhone;
    const cust = customers.find((c) => c.name === inst.customerName);
    return cust?.phone || '';
  };

  const resolveAddress = (inst: Installation) => {
    if (inst.address) return inst.address;
    const proj = projects.find((p) => p.id === inst.projectId);
    if (proj?.customerAddress) return proj.customerAddress;
    const cust = customers.find((c) => c.name === inst.customerName);
    return cust?.address || '';
  };

  const openScheduleModal = () => {
    setAssigningInstall(null);
    setSelectedProjectId('');
    setScheduledDate(new Date().toISOString().split('T')[0]);
    setTimeSlot('10:00 AM - 01:00 PM');
    setAddress('');
    setNotes('');
    setInstaller1Id('');
    setInstaller2Id('');
    setChecklistDraft([]);
    setNewStepTitle('');
    setNewStepInstructions('');
    setIsModalOpen(true);
  };

  const openAssignTeamModal = (inst: Installation) => {
    setAssigningInstall(inst);
    setScheduledDate((inst.scheduledDate || new Date().toISOString()).split('T')[0]);
    setTimeSlot(inst.timeSlot || '10:00 AM - 01:00 PM');
    setAddress(resolveAddress(inst));
    setNotes(inst.notes || '');
    setInstaller1Id(inst.assignees?.[0]?.userId || '');
    setInstaller2Id(inst.assignees?.[1]?.userId || '');
    setChecklistDraft(
      [...(inst.checklist || [])].sort((a, b) => (a.order || 0) - (b.order || 0))
    );
    setNewStepTitle('');
    setNewStepInstructions('');
    setIsModalOpen(true);
  };

  const handleAddChecklistStep = () => {
    if (!newStepTitle.trim()) return;
    setChecklistDraft((prev) => [
      ...prev,
      {
        id: `step-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        order: prev.length + 1,
        title: newStepTitle.trim(),
        instructions: newStepInstructions.trim(),
        status: 'PENDING',
        photos: [],
      },
    ]);
    setNewStepTitle('');
    setNewStepInstructions('');
  };

  const moveStep = (index: number, direction: -1 | 1) => {
    setChecklistDraft((prev) => {
      const next = [...prev];
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= next.length) return prev;
      const [item] = next.splice(index, 1);
      next.splice(targetIndex, 0, item);
      return next.map((s, idx) => ({ ...s, order: idx + 1 }));
    });
  };

  const removeStep = (id: string) => {
    setChecklistDraft((prev) =>
      prev.filter((s) => s.id !== id).map((s, idx) => ({ ...s, order: idx + 1 }))
    );
  };

  const handleProjectSelect = (projId: string) => {
    setSelectedProjectId(projId);
    const proj = projects.find((p) => p.id === projId);
    if (proj) {
      const cust = customers.find((c) => c.name === proj.customerName);
      setAddress(proj.customerAddress || cust?.address || '');
    }
  };

  const buildAssigneesPayload = (): InstallationAssignee[] => {
    const picked: InstallationAssignee[] = [];
    const u1 = availableInstallers.find((u) => u.id === installer1Id);
    const u2 = availableInstallers.find((u) => u.id === installer2Id);
    if (u1) picked.push({ userId: u1.id, name: u1.name });
    if (u2 && u2.id !== u1?.id) picked.push({ userId: u2.id, name: u2.name });
    return picked;
  };

  const handleSaveScheduleOrAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    const assignees = buildAssigneesPayload();
    if (assignees.length === 0) {
      alert('Please assign at least 1 installation person.');
      return;
    }

    const assigneeNamesJoined = assignees.map((a) => a.name).join(', ');
    const orderedChecklist = checklistDraft.map((s, idx) => ({ ...s, order: idx + 1 }));

    if (assigningInstall) {
      await updateInstallation(assigningInstall.id, {
        scheduledDate,
        timeSlot,
        address,
        notes,
        assignees,
        assigneeName: assigneeNamesJoined,
        teamLead: assignees[0].name,
        checklist: orderedChecklist,
      });
    } else {
      if (!selectedProjectId) return;
      const project = projects.find((p) => p.id === selectedProjectId);
      if (!project) return;
      const cust = customers.find((c) => c.name === project.customerName);

      await addInstallation({
        projectId: project.id,
        projectName: project.projectName,
        shop: project.shop || 'Weaves',
        customerName: project.customerName,
        customerPhone: project.customerPhone || cust?.phone || '',
        address: address || project.customerAddress || cust?.address || '',
        timeSlot,
        notes,
        assignees,
        assigneeName: assigneeNamesJoined,
        teamLead: assignees[0].name,
        scheduledDate,
        checklist: orderedChecklist,
        siteImages: [],
        status: 'SCHEDULED',
      });
    }

    setIsModalOpen(false);
    setAssigningInstall(null);
    await loadData();
  };

  const handleStatusChange = async (id: string, newStatus: InstallationStatus) => {
    setInstallations((prev) => prev.map((i) => (i.id === id ? { ...i, status: newStatus } : i)));
    await updateInstallation(id, { status: newStatus });
    await loadData();
  };

  // Installer: toggle individual checklist step Pending / Completed
  const handleToggleChecklistStep = async (inst: Installation, stepId: string) => {
    const nextChecklist = (inst.checklist || []).map((step) => {
      if (step.id !== stepId) return step;
      const nextStatus: 'PENDING' | 'COMPLETED' = step.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED';
      return {
        ...step,
        status: nextStatus,
        updatedBy: currentUser?.name || 'Installer',
        updatedAt: new Date().toISOString(),
      };
    });

    setInstallations((prev) =>
      prev.map((i) => (i.id === inst.id ? { ...i, checklist: nextChecklist } : i))
    );
    await updateInstallation(inst.id, {
      checklist: nextChecklist,
      status: inst.status === 'SCHEDULED' ? 'IN_PROGRESS' : inst.status,
    });
    await loadData();
  };

  // Installer: update step notes
  const handleSaveStepNote = async (inst: Installation, stepId: string, noteText: string) => {
    const nextChecklist = (inst.checklist || []).map((step) =>
      step.id === stepId
        ? {
            ...step,
            installerNotes: noteText,
            updatedBy: currentUser?.name || 'Installer',
            updatedAt: new Date().toISOString(),
          }
        : step
    );
    await updateInstallation(inst.id, { checklist: nextChecklist });
    await loadData();
  };

  // Installer: upload photo either for a specific checklist step OR overall installation site photo
  const handleUploadSitePhoto = async (
    inst: Installation,
    e: React.ChangeEvent<HTMLInputElement>,
    stepId?: string,
    kind: InstallationPhoto['kind'] = 'SITE'
  ) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingPhotoFor(stepId || inst.id);
    try {
      const uploaded: InstallationPhoto[] = await Promise.all(
        files.map(async (file, idx) => ({
          id: `iphoto-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
          url: await compressImageFile(file),
          caption: stepId
            ? inst.checklist?.find((s) => s.id === stepId)?.title || 'Step Photo'
            : kind === 'PENDING'
            ? 'Pending Work Proof'
            : 'Site Progress Photo',
          uploadedBy: currentUser?.name || 'Installer',
          stepId,
          kind,
          createdAt: new Date().toISOString(),
        }))
      );

      if (stepId) {
        const nextChecklist = (inst.checklist || []).map((s) =>
          s.id === stepId
            ? {
                ...s,
                photos: [...(s.photos || []), ...uploaded],
                updatedBy: currentUser?.name || 'Installer',
                updatedAt: new Date().toISOString(),
              }
            : s
        );
        await updateInstallation(inst.id, { checklist: nextChecklist });
      } else {
        const nextSiteImages = [...(inst.siteImages || []), ...uploaded];
        await updateInstallation(inst.id, { siteImages: nextSiteImages });
      }
      await loadData();
    } finally {
      setUploadingPhotoFor(null);
      e.target.value = '';
    }
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addressModalInst) return;
    setSavingAddress(true);
    try {
      await updateInstallation(addressModalInst.id, { address: addressDraft.trim() });
      setAddressModalInst(null);
      setAddressDraft('');
      await loadData();
    } finally {
      setSavingAddress(false);
    }
  };

  const handleUploadPendingModalPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const processed: InstallationPhoto[] = await Promise.all(
      files.map(async (file, idx) => ({
        id: `pend-${Date.now()}-${idx}`,
        url: await compressImageFile(file),
        caption: 'Pending Work',
        uploadedBy: currentUser?.name || 'Installer',
        kind: 'PENDING' as const,
        createdAt: new Date().toISOString(),
      }))
    );
    setPendingPhotosDraft((prev) => [...prev, ...processed]);
    e.target.value = '';
  };

  const handleMarkPendingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingModalInst) return;
    setSavingPending(true);
    try {
      const nextSiteImages = [...(pendingModalInst.siteImages || []), ...pendingPhotosDraft];
      await updateInstallation(pendingModalInst.id, {
        status: 'PENDING',
        pendingNotes: pendingNotesDraft.trim(),
        siteImages: nextSiteImages,
      });
      setPendingModalInst(null);
      setPendingNotesDraft('');
      setPendingPhotosDraft([]);
      await loadData();
    } finally {
      setSavingPending(false);
    }
  };

  // Filter installations for current user (if Installation role) + optional date & status filters
  const filteredInstallations = installations
    .filter((inst) => {
      if (!isInstaller || !currentUser) return true;
      const inArray = inst.assignees?.some(
        (a) =>
          (a.userId && a.userId === currentUser.id) ||
          a.name.toLowerCase() === currentUser.name.toLowerCase()
      );
      const inNameStr = (inst.assigneeName || '')
        .toLowerCase()
        .includes(currentUser.name.toLowerCase());
      return Boolean(inArray || inNameStr);
    })
    .filter((inst) => {
      if (!filterDate) return true;
      const instDate = (inst.scheduledDate || '').split('T')[0];
      return instDate === filterDate;
    })
    .filter((inst) => (statusFilter === 'ALL' ? true : inst.status === statusFilter));

  const pendingAlerts = installations.filter((i) => i.status === 'PENDING');

  const getStatusBadge = (status: InstallationStatus) => {
    switch (status) {
      case 'COMPLETED':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'PENDING':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'IN_PROGRESS':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      default:
        return 'bg-purple-50 text-purple-700 border-purple-200';
    }
  };

  const getChecklistStats = (inst: Installation) => {
    const steps = inst.checklist || [];
    const total = steps.length;
    const done = steps.filter((s) => s.status === 'COMPLETED').length;
    const photoCount =
      (inst.siteImages?.length || 0) +
      steps.reduce((acc, s) => acc + (s.photos?.length || 0), 0);
    return { total, done, photoCount };
  };

  const getAllInstallationPhotos = (inst: Installation): InstallationPhoto[] => [
    ...(inst.siteImages || []),
    ...(inst.checklist || []).flatMap((s) => s.photos || []),
  ];

  const todayIso = new Date().toISOString().split('T')[0];

  return (
    <div className="space-y-6 flex flex-col h-full relative pb-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-primary">
            {isInstaller ? 'My Assigned Installations' : 'Installations'}
          </h1>
          <p className="text-sm text-muted mt-1">
            {isInstaller
              ? 'Follow the ordered work steps, upload site completion/pending photos & notes, enter missing addresses, and update status.'
              : 'Assign 1–2 installers, set ordered work steps (what to finish 1st, 2nd...), and inspect live site photos & pending alerts.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Date Filter Bar */}
          <div className="flex items-center gap-2 bg-card border border-border rounded-lg px-2.5 py-1.5">
            <button
              type="button"
              onClick={() => setFilterDate(filterDate === todayIso ? '' : todayIso)}
              className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                filterDate === todayIso
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-secondary/60 text-foreground hover:bg-secondary'
              }`}
            >
              Today
            </button>
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="bg-transparent text-xs text-foreground focus:outline-none"
              title="Filter by installation date"
            />
            {filterDate && (
              <button
                type="button"
                onClick={() => setFilterDate('')}
                className="text-xs text-muted hover:text-foreground px-1"
                title="Clear date filter"
              >
                All
              </button>
            )}
          </div>

          <SelectInput
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | InstallationStatus)}
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending Work ({pendingAlerts.length})</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
          </SelectInput>

          {!isInstaller && (
            <button
              onClick={openScheduleModal}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors text-sm font-medium shadow-sm"
            >
              <CalendarIcon className="w-4 h-4" />
              Schedule Installation
            </button>
          )}
        </div>
      </div>

      {/* Prominent Pending Work Alerts Banner for Admin / Superadmin */}
      {!isInstaller && pendingAlerts.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 sm:p-5 space-y-3 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-amber-900 font-semibold text-sm">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              <span>
                Pending Installation Work Alerts ({pendingAlerts.length}) — Marked Pending by Site Team
              </span>
            </div>
            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'PENDING' ? 'ALL' : 'PENDING')}
              className="text-xs font-semibold text-amber-800 hover:underline"
            >
              {statusFilter === 'PENDING' ? 'Show All Installations' : 'Filter Pending Only'}
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pendingAlerts.map((inst) => {
              const { total, done, photoCount } = getChecklistStats(inst);
              return (
                <div
                  key={inst.id}
                  className="bg-white border border-amber-200/80 rounded-xl p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-foreground truncate">
                        {inst.projectName}
                      </span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-secondary text-foreground">
                        {inst.shop || 'Weaves'}
                      </span>
                    </div>
                    <p className="text-xs text-muted mt-0.5">
                      Team: <strong className="text-foreground">{inst.assigneeName || 'Unassigned'}</strong>
                      {total > 0 ? ` · Steps: ${done}/${total} done` : ''}
                      {photoCount > 0 ? ` · ${photoCount} photos` : ''}
                    </p>
                    {inst.pendingNotes && (
                      <p className="text-xs text-amber-800 mt-1 font-medium">
                        Pending Note: {inst.pendingNotes}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectInst(inst)}
                    className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-semibold transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Inspect
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {loading ? (
        <div className="text-center py-10 text-muted">Loading installations...</div>
      ) : isInstaller ? (
        /* ── Field Installation Person Card View ───────────────────────────── */
        filteredInstallations.length === 0 ? (
          <div className="bg-card rounded-2xl border border-dashed border-border p-12 text-center text-muted">
            No installations assigned to you{filterDate ? ` for ${filterDate}` : ''}.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {filteredInstallations.map((inst) => {
              const phone = resolveCustomerPhone(inst);
              const addr = resolveAddress(inst);
              const linkedProject = projects.find((p) => p.id === inst.projectId);
              const hasMaterials =
                (linkedProject?.selectionImages?.length ?? 0) > 0 ||
                Boolean(linkedProject?.selectionNotes);
              const orderedSteps = [...(inst.checklist || [])].sort(
                (a, b) => (a.order || 0) - (b.order || 0)
              );
              const { total, done } = getChecklistStats(inst);
              const overallPhotos = inst.siteImages || [];

              return (
                <div
                  key={inst.id}
                  className="bg-card rounded-2xl border border-border p-6 shadow-sm flex flex-col justify-between gap-4"
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1.5">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary text-foreground text-xs font-semibold">
                            <Store className="w-3 h-3 text-primary" />
                            {inst.shop || 'Weaves'}
                          </span>
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getStatusBadge(
                              inst.status
                            )}`}
                          >
                            {inst.status.replace('_', ' ')}
                          </span>
                          {total > 0 && (
                            <span className="text-xs font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                              {done}/{total} Steps Done
                            </span>
                          )}
                        </div>
                        <h3 className="text-lg font-bold text-foreground">{inst.projectName}</h3>
                      </div>

                      <div className="text-right text-xs text-muted shrink-0">
                        <div className="font-semibold text-foreground flex items-center justify-end gap-1">
                          <CalendarIcon className="w-3.5 h-3.5 text-primary" />
                          {(inst.scheduledDate || '').split('T')[0]}
                        </div>
                        {inst.timeSlot && <div className="mt-0.5">{inst.timeSlot}</div>}
                      </div>
                    </div>

                    {/* Customer Contact & Mobile */}
                    <div className="bg-background/70 border border-border/70 rounded-xl p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-xs text-muted">Customer</p>
                          <p className="font-semibold text-foreground text-sm">{inst.customerName}</p>
                        </div>
                        {phone && (
                          <a
                            href={`tel:${phone}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 text-primary hover:bg-primary/20 rounded-lg text-xs font-semibold transition-colors"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            {phone}
                          </a>
                        )}
                      </div>

                      {/* Address + Add/Edit Address */}
                      <div className="pt-2 border-t border-border/60 flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2 text-sm min-w-0">
                          <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                          {addr ? (
                            <span className="text-foreground break-words">{addr}</span>
                          ) : (
                            <span className="text-amber-700 font-medium italic">
                              Address not entered yet — collect from billing/customer
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setAddressModalInst(inst);
                            setAddressDraft(addr);
                          }}
                          className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors ${
                            !addr
                              ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                              : 'bg-card text-muted border-border hover:text-foreground'
                          }`}
                        >
                          <Edit3 className="w-3 h-3" />
                          {addr ? 'Edit' : 'Enter Address'}
                        </button>
                      </div>
                    </div>

                    {/* Priority-Ordered Installation Checklist (What to complete 1st, 2nd...) */}
                    {orderedSteps.length > 0 && (
                      <div className="bg-background border border-border/80 rounded-xl p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between text-xs font-semibold text-foreground">
                          <span className="flex items-center gap-1.5">
                            <ListChecks className="w-4 h-4 text-primary" />
                            Installation Work Plan (Priority Order)
                          </span>
                          <span className="text-muted">
                            {done}/{total} Completed
                          </span>
                        </div>
                        <div className="space-y-2">
                          {orderedSteps.map((step, sIdx) => {
                            const isStepDone = step.status === 'COMPLETED';
                            return (
                              <div
                                key={step.id}
                                className={`p-3 rounded-lg border space-y-2 ${
                                  isStepDone
                                    ? 'bg-emerald-50/40 border-emerald-200'
                                    : 'bg-card border-border/70'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-start gap-2.5 min-w-0">
                                    <button
                                      type="button"
                                      onClick={() => handleToggleChecklistStep(inst, step.id)}
                                      className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center border shrink-0 transition-colors ${
                                        isStepDone
                                          ? 'bg-emerald-600 border-emerald-600 text-white'
                                          : 'border-border hover:border-primary text-transparent'
                                      }`}
                                      title={isStepDone ? 'Mark Pending' : 'Mark Step Completed'}
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                    </button>
                                    <div className="min-w-0">
                                      <p
                                        className={`text-xs font-semibold ${
                                          isStepDone ? 'line-through text-muted' : 'text-foreground'
                                        }`}
                                      >
                                        Step {sIdx + 1}: {step.title}
                                      </p>
                                      {step.instructions && (
                                        <p className="text-[11px] text-muted mt-0.5">{step.instructions}</p>
                                      )}
                                    </div>
                                  </div>

                                  <label className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded bg-primary/10 text-primary hover:bg-primary/20 text-[11px] font-semibold cursor-pointer">
                                    <Camera className="w-3 h-3" />
                                    {uploadingPhotoFor === step.id ? '...' : 'Photo'}
                                    <input
                                      type="file"
                                      accept="image/*"
                                      multiple
                                      onChange={(e) =>
                                        handleUploadSitePhoto(
                                          inst,
                                          e,
                                          step.id,
                                          isStepDone ? 'COMPLETED' : 'PENDING'
                                        )
                                      }
                                      className="hidden"
                                    />
                                  </label>
                                </div>

                                {/* Step Photos */}
                                {step.photos && step.photos.length > 0 && (
                                  <div className="flex gap-1.5 overflow-x-auto pl-7">
                                    {step.photos.map((p) => (
                                      <img
                                        key={p.id}
                                        src={p.url}
                                        alt={p.caption || 'Step photo'}
                                        onClick={() => setZoomPhoto(p)}
                                        className="w-12 h-12 object-cover rounded border border-border cursor-pointer shrink-0"
                                      />
                                    ))}
                                  </div>
                                )}

                                {/* Step Note Input */}
                                <div className="pl-7 flex gap-2">
                                  <input
                                    type="text"
                                    defaultValue={step.installerNotes || ''}
                                    onBlur={(e) => {
                                      if (e.target.value !== (step.installerNotes || '')) {
                                        handleSaveStepNote(inst, step.id, e.target.value);
                                      }
                                    }}
                                    placeholder="Add step note (what's done or pending)..."
                                    className="w-full px-2.5 py-1 bg-background border border-border/70 rounded text-[11px] text-foreground focus:outline-none focus:border-primary"
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Overall Site Progress Photos Upload */}
                    <div className="bg-background/60 border border-border/70 rounded-xl p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                          <Camera className="w-3.5 h-3.5 text-primary" />
                          Site Photos ({overallPhotos.length})
                        </span>
                        <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-primary/10 text-primary hover:bg-primary/20 text-xs font-semibold cursor-pointer">
                          <Plus className="w-3.5 h-3.5" />
                          {uploadingPhotoFor === inst.id ? 'Uploading...' : 'Upload Site Photo'}
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            onChange={(e) =>
                              handleUploadSitePhoto(
                                inst,
                                e,
                                undefined,
                                inst.status === 'PENDING' ? 'PENDING' : 'COMPLETED'
                              )
                            }
                            className="hidden"
                          />
                        </label>
                      </div>
                      {overallPhotos.length > 0 && (
                        <div className="flex gap-2 overflow-x-auto pb-1">
                          {overallPhotos.map((p) => (
                            <img
                              key={p.id}
                              src={p.url}
                              alt={p.caption || 'Site photo'}
                              onClick={() => setZoomPhoto(p)}
                              className="w-14 h-14 object-cover rounded-lg border border-border cursor-pointer shrink-0"
                            />
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Team Assigned & Showroom Materials */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-primary" />
                        Team: <strong className="text-foreground">{inst.assigneeName || 'Assigned'}</strong>
                      </span>
                      {hasMaterials && linkedProject && (
                        <button
                          type="button"
                          onClick={() => setMaterialsModalProject(linkedProject)}
                          className="inline-flex items-center gap-1 text-primary hover:underline font-medium"
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                          View Material Photos
                        </button>
                      )}
                    </div>

                    {inst.notes && (
                      <p className="text-xs text-muted bg-secondary/30 rounded-lg px-3 py-2">
                        Admin Instructions: {inst.notes}
                      </p>
                    )}
                    {inst.status === 'PENDING' && inst.pendingNotes && (
                      <div className="text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-lg px-3 py-2 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                        <div>
                          <span className="font-semibold">Pending Work:</span> {inst.pendingNotes}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Status Actions for Field Installer */}
                  {inst.status !== 'COMPLETED' && (
                    <div className="pt-3 border-t border-border flex flex-wrap gap-2">
                      {inst.status === 'SCHEDULED' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(inst.id, 'IN_PROGRESS')}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 text-xs font-semibold transition-colors"
                        >
                          <PlayCircle className="w-4 h-4" />
                          Start Work
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setPendingModalInst(inst);
                          setPendingNotesDraft(inst.pendingNotes || '');
                          setPendingPhotosDraft([]);
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 text-xs font-semibold transition-colors"
                      >
                        <Clock className="w-4 h-4" />
                        {inst.status === 'PENDING' ? 'Update Pending Info' : 'Mark Pending'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(inst.id, 'COMPLETED')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition-colors"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Mark Completed
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : (
        /* ── Admin / Superadmin Installations Table View ───────────────────── */
        <div className="bg-card rounded-xl border border-border overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-secondary/50 text-foreground text-sm border-b border-border">
                  <th className="p-4 font-semibold">Project, Customer &amp; Phone</th>
                  <th className="p-4 font-semibold">Shop</th>
                  <th className="p-4 font-semibold">Assigned Team</th>
                  <th className="p-4 font-semibold">Work Plan &amp; Photos</th>
                  <th className="p-4 font-semibold">Date &amp; Time</th>
                  <th className="p-4 font-semibold">Status</th>
                  <th className="p-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {filteredInstallations.map((inst) => {
                  const phone = resolveCustomerPhone(inst);
                  const addr = resolveAddress(inst);
                  const { total, done, photoCount } = getChecklistStats(inst);
                  const allPhotos = getAllInstallationPhotos(inst);

                  return (
                    <tr key={inst.id} className="border-b border-border hover:bg-secondary/20 transition-colors">
                      <td className="p-4">
                        <div className="font-medium text-foreground">{inst.projectName}</div>
                        <div className="text-xs text-muted mt-0.5">
                          {inst.customerName}
                          {phone ? ` · ${phone}` : ''}
                        </div>
                        <div className="text-xs text-muted flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span className="truncate max-w-xs">{addr || 'Address pending'}</span>
                        </div>
                        {inst.status === 'PENDING' && inst.pendingNotes && (
                          <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1 mt-1.5 inline-block">
                            <strong>Pending:</strong> {inst.pendingNotes}
                          </div>
                        )}
                      </td>
                      <td className="p-4">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-secondary text-foreground">
                          {inst.shop || 'Weaves'}
                        </span>
                      </td>
                      <td className="p-4">
                        {inst.assigneeName ? (
                          <div className="flex flex-wrap gap-1.5">
                            {(inst.assignees && inst.assignees.length > 0
                              ? inst.assignees.map((a) => a.name)
                              : inst.assigneeName.split(',').map((s) => s.trim())
                            ).map((name, i) => (
                              <span
                                key={i}
                                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-medium"
                              >
                                {name}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-amber-600 text-xs font-medium">Unassigned</span>
                        )}
                      </td>
                      <td className="p-4">
                        <div className="space-y-1.5">
                          {total > 0 ? (
                            <div className="text-xs font-semibold text-foreground">
                              {done}/{total} Steps Done
                            </div>
                          ) : (
                            <div className="text-xs text-muted">No checklist yet</div>
                          )}
                          {allPhotos.length > 0 && (
                            <div className="flex items-center gap-1">
                              {allPhotos.slice(0, 3).map((p) => (
                                <img
                                  key={p.id}
                                  src={p.url}
                                  alt={p.caption || 'Site'}
                                  onClick={() => setZoomPhoto(p)}
                                  className="w-8 h-8 object-cover rounded border border-border cursor-pointer"
                                />
                              ))}
                              {photoCount > 3 && (
                                <span className="text-[11px] text-muted">+{photoCount - 3}</span>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="p-4 text-muted font-medium">
                        <div className="flex items-center gap-1.5">
                          <CalendarIcon className="w-4 h-4 text-primary/70 shrink-0" />
                          <span>
                            {new Date(inst.scheduledDate).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                        </div>
                        {inst.timeSlot && <div className="text-xs text-muted mt-0.5">{inst.timeSlot}</div>}
                      </td>
                      <td className="p-4">
                        <SelectInput
                          value={inst.status}
                          onChange={(e) => handleStatusChange(inst.id, e.target.value as InstallationStatus)}
                        >
                          <option value="SCHEDULED">Scheduled</option>
                          <option value="IN_PROGRESS">In Progress</option>
                          <option value="PENDING">Pending Work</option>
                          <option value="COMPLETED">Completed</option>
                        </SelectInput>
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setInspectInst(inst)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-background border border-border rounded-lg text-xs font-medium text-foreground hover:bg-secondary transition-colors"
                            title="Inspect Checklist & Site Photos"
                          >
                            <Eye className="w-3.5 h-3.5 text-primary" />
                            Inspect
                          </button>
                          <button
                            type="button"
                            onClick={() => openAssignTeamModal(inst)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-background border border-border rounded-lg text-xs font-medium text-foreground hover:bg-secondary transition-colors"
                          >
                            <UserPlus className="w-3.5 h-3.5 text-primary" />
                            Team &amp; Steps
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredInstallations.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-muted">
                      No installations found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Schedule / Assign Team + Ordered Work Plan Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 p-4 overflow-y-auto">
          <div className="min-h-full flex items-center justify-center py-8">
            <div className="bg-card w-full max-w-2xl rounded-2xl shadow-xl border border-border flex flex-col">
              <div className="flex justify-between items-center p-6 border-b border-border">
                <div>
                  <h2 className="text-xl font-bold text-foreground">
                    {assigningInstall ? 'Assign Team & Work Sequence' : 'Schedule Installation'}
                  </h2>
                  <p className="text-xs text-muted mt-0.5">
                    Specify 1–2 installers (leave-filtered) and the exact order of work to complete first &amp; next.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setIsModalOpen(false);
                    setAssigningInstall(null);
                  }}
                  className="text-muted hover:text-foreground transition-colors p-1 rounded-md hover:bg-secondary"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 max-h-[75vh] overflow-y-auto">
                <form id="schedule-form" onSubmit={handleSaveScheduleOrAssign} className="space-y-5">
                  {!assigningInstall && (
                    <div>
                      <label className="block text-sm font-medium text-muted mb-1">Select Project *</label>
                      <SelectInput
                        value={selectedProjectId}
                        onChange={(e) => handleProjectSelect(e.target.value)}
                        required
                      >
                        <option value="">Choose a project...</option>
                        {projects.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.projectName} ({p.customerName})
                          </option>
                        ))}
                      </SelectInput>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-muted mb-1">Installation Date *</label>
                      <DateInput
                        value={scheduledDate}
                        onChange={(e) => setScheduledDate(e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-muted mb-1">Time Slot</label>
                      <input
                        type="text"
                        value={timeSlot}
                        onChange={(e) => setTimeSlot(e.target.value)}
                        placeholder="10:00 AM - 01:00 PM"
                        className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary/20 text-foreground text-sm"
                      />
                    </div>
                  </div>

                  {/* Installer 1 & Optional Installer 2 — Filtered by Leave on scheduledDate */}
                  <div className="p-3.5 rounded-xl bg-secondary/30 border border-border/70 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-foreground">Assign 1 or 2 Installation Persons</span>
                      <span className="text-muted">
                        {loadingInstallers
                          ? 'Checking leaves...'
                          : `${availableInstallers.length} available${
                              onLeaveCount > 0 ? ` (${onLeaveCount} on leave hidden)` : ''
                            }`}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-muted mb-1">
                          Installation Person 1 (Primary) *
                        </label>
                        <SelectInput
                          value={installer1Id}
                          onChange={(e) => setInstaller1Id(e.target.value)}
                          required
                        >
                          <option value="">Select available installer...</option>
                          {availableInstallers.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.name}
                            </option>
                          ))}
                        </SelectInput>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-muted mb-1">
                          Installation Person 2 (Optional)
                        </label>
                        <SelectInput
                          value={installer2Id}
                          onChange={(e) => setInstaller2Id(e.target.value)}
                        >
                          <option value="">None (single person)</option>
                          {availableInstallers
                            .filter((u) => u.id !== installer1Id)
                            .map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.name}
                              </option>
                            ))}
                        </SelectInput>
                      </div>
                    </div>
                  </div>

                  {/* Priority-Ordered Installation Checklist (What to complete 1st, 2nd...) */}
                  <div className="p-4 rounded-xl bg-background border border-border space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                        <ListChecks className="w-4 h-4 text-primary" />
                        Work Sequence (What to Complete 1st, 2nd, ...)
                      </h4>
                      <span className="text-xs text-muted">{checklistDraft.length} steps</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                      <input
                        type="text"
                        value={newStepTitle}
                        onChange={(e) => setNewStepTitle(e.target.value)}
                        placeholder="Task title (e.g. Living Room Track Fitting)"
                        className="sm:col-span-2 px-3 py-2 bg-card border border-border rounded-md text-xs focus:outline-none focus:border-primary"
                      />
                      <input
                        type="text"
                        value={newStepInstructions}
                        onChange={(e) => setNewStepInstructions(e.target.value)}
                        placeholder="Instructions (optional)"
                        className="sm:col-span-2 px-3 py-2 bg-card border border-border rounded-md text-xs focus:outline-none focus:border-primary"
                      />
                      <button
                        type="button"
                        onClick={handleAddChecklistStep}
                        disabled={!newStepTitle.trim()}
                        className="inline-flex items-center justify-center gap-1 px-3 py-2 bg-primary/10 text-primary hover:bg-primary/20 rounded-md text-xs font-semibold disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Step
                      </button>
                    </div>

                    {checklistDraft.length > 0 && (
                      <div className="space-y-2 pt-1">
                        {checklistDraft.map((step, idx) => (
                          <div
                            key={step.id}
                            className="flex items-center justify-between gap-2 p-2.5 bg-card border border-border rounded-lg text-xs"
                          >
                            <div className="min-w-0">
                              <span className="inline-block font-bold text-primary mr-2">
                                #{idx + 1} {idx === 0 ? '(First)' : '(Next)'}
                              </span>
                              <span className="font-semibold text-foreground">{step.title}</span>
                              {step.instructions && (
                                <span className="text-muted ml-2">— {step.instructions}</span>
                              )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => moveStep(idx, -1)}
                                disabled={idx === 0}
                                className="p-1 text-muted hover:text-foreground disabled:opacity-30"
                                title="Move Up"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveStep(idx, 1)}
                                disabled={idx === checklistDraft.length - 1}
                                className="p-1 text-muted hover:text-foreground disabled:opacity-30"
                                title="Move Down"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeStep(step.id)}
                                className="p-1 text-muted hover:text-destructive"
                                title="Remove Step"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-muted mb-1">
                        Site Address <span className="text-xs font-normal">(optional)</span>
                      </label>
                      <input
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Customer address or leave blank"
                        className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary/20 text-foreground text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-muted mb-1">Installation Notes</label>
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Special instructions for site team..."
                        className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary/20 text-foreground text-sm"
                      />
                    </div>
                  </div>
                </form>
              </div>

              <div className="p-6 border-t border-border bg-secondary/20 rounded-b-2xl flex justify-end gap-3">
                <button
                  onClick={() => {
                    setIsModalOpen(false);
                    setAssigningInstall(null);
                  }}
                  className="px-4 py-2 text-sm font-medium text-muted hover:text-foreground transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="schedule-form"
                  className="px-6 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors shadow-sm disabled:opacity-50"
                  disabled={(!assigningInstall && !selectedProjectId) || !installer1Id}
                >
                  {assigningInstall ? 'Save Assignment & Steps' : 'Schedule Installation'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Admin Inspect Site Progress, Checklist & Uploaded Photos Modal */}
      {inspectInst && (
        <div
          className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 p-4 overflow-y-auto"
          onClick={() => setInspectInst(null)}
        >
          <div className="min-h-full flex items-center justify-center py-6">
            <div
              className="bg-card w-full max-w-2xl rounded-2xl shadow-xl border border-border overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center p-6 border-b border-border">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xl font-bold text-foreground">{inspectInst.projectName}</h3>
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${getStatusBadge(
                        inspectInst.status
                      )}`}
                    >
                      {inspectInst.status}
                    </span>
                  </div>
                  <p className="text-xs text-muted mt-1">
                    {inspectInst.shop || 'Weaves'} · Team: {inspectInst.assigneeName || 'Unassigned'} · Scheduled:{' '}
                    {(inspectInst.scheduledDate || '').split('T')[0]}
                  </p>
                </div>
                <button
                  onClick={() => setInspectInst(null)}
                  className="text-muted hover:text-foreground p-1 rounded-md"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
                {inspectInst.status === 'PENDING' && inspectInst.pendingNotes && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900 flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Pending Work Note from Site Team</p>
                      <p className="mt-0.5">{inspectInst.pendingNotes}</p>
                    </div>
                  </div>
                )}

                {/* Ordered Checklist Status */}
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                    <ListChecks className="w-4 h-4 text-primary" />
                    Ordered Work Checklist ({getChecklistStats(inspectInst).done}/
                    {getChecklistStats(inspectInst).total} Completed)
                  </h4>
                  {(inspectInst.checklist || []).length === 0 ? (
                    <p className="text-xs text-muted">
                      No ordered checklist configured. Click &quot;Team &amp; Steps&quot; to add steps.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {[...(inspectInst.checklist || [])]
                        .sort((a, b) => (a.order || 0) - (b.order || 0))
                        .map((step, idx) => (
                          <div
                            key={step.id}
                            className={`p-3 rounded-xl border space-y-2 ${
                              step.status === 'COMPLETED'
                                ? 'bg-emerald-50/40 border-emerald-200'
                                : 'bg-amber-50/30 border-amber-200/80'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-foreground">
                                Step {idx + 1}: {step.title}
                              </span>
                              <span
                                className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                                  step.status === 'COMPLETED'
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {step.status}
                              </span>
                            </div>
                            {step.installerNotes && (
                              <p className="text-xs text-foreground bg-background/80 rounded px-2.5 py-1.5">
                                Installer Note: {step.installerNotes}
                              </p>
                            )}
                            {step.photos && step.photos.length > 0 && (
                              <div className="flex gap-2 overflow-x-auto">
                                {step.photos.map((p) => (
                                  <img
                                    key={p.id}
                                    src={p.url}
                                    alt={p.caption || 'Step photo'}
                                    onClick={() => setZoomPhoto(p)}
                                    className="w-16 h-16 object-cover rounded-lg border border-border cursor-pointer shrink-0"
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                    </div>
                  )}
                </div>

                {/* Overall Site Photos */}
                <div className="space-y-2">
                  <h4 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                    <Camera className="w-4 h-4 text-primary" />
                    Uploaded Site Photos ({(inspectInst.siteImages || []).length})
                  </h4>
                  {(inspectInst.siteImages || []).length === 0 ? (
                    <p className="text-xs text-muted">No overall site photos uploaded yet.</p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {inspectInst.siteImages!.map((p) => (
                        <div
                          key={p.id}
                          onClick={() => setZoomPhoto(p)}
                          className="rounded-xl border border-border overflow-hidden bg-background cursor-pointer group relative"
                        >
                          <img
                            src={p.url}
                            alt={p.caption || 'Site photo'}
                            className="w-full h-28 object-cover group-hover:scale-105 transition-transform"
                          />
                          <ZoomIn className="w-4 h-4 text-white absolute top-2 right-2 opacity-80" />
                          <div className="p-2 text-[11px]">
                            <p className="font-semibold text-foreground truncate">{p.caption || p.kind}</p>
                            {p.uploadedBy && <p className="text-muted truncate">By {p.uploadedBy}</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="p-5 border-t border-border bg-secondary/20 flex justify-between items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate(`/admin/projects/${inspectInst.projectId}`)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open Full Project Details
                </button>
                <button
                  type="button"
                  onClick={() => setInspectInst(null)}
                  className="px-5 py-2 bg-primary text-primary-foreground text-xs font-semibold rounded-lg"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Installer Enter / Update Customer Address Modal */}
      {addressModalInst && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-card w-full max-w-md rounded-2xl shadow-xl border border-border overflow-hidden">
            <div className="flex justify-between items-center p-5 border-b border-border">
              <h3 className="text-lg font-bold text-foreground">Update Customer Address</h3>
              <button onClick={() => setAddressModalInst(null)} className="text-muted hover:text-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveAddress} className="p-5 space-y-4">
              <p className="text-xs text-muted">
                Enter or update the customer&apos;s delivery/site address for{' '}
                <strong className="text-foreground">{addressModalInst.customerName}</strong>. This updates both
                this installation and the customer profile.
              </p>
              <textarea
                required
                value={addressDraft}
                onChange={(e) => setAddressDraft(e.target.value)}
                placeholder="House/Flat No, Street, Landmark, City, PIN..."
                className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 text-foreground text-sm h-28"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAddressModalInst(null)}
                  className="px-4 py-2 text-sm text-muted hover:text-foreground"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAddress}
                  className="px-5 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 disabled:opacity-50"
                >
                  {savingAddress ? 'Saving...' : 'Save Address'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Installer Mark Pending Work Modal (Note + Photo Proof) */}
      {pendingModalInst && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-card w-full max-w-md rounded-2xl shadow-xl border border-border overflow-hidden">
            <div className="flex justify-between items-center p-5 border-b border-border">
              <h3 className="text-lg font-bold text-foreground">Mark Installation as Pending</h3>
              <button onClick={() => setPendingModalInst(null)} className="text-muted hover:text-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleMarkPendingSubmit} className="p-5 space-y-4">
              <p className="text-xs text-muted">
                Describe the remaining work for{' '}
                <strong className="text-foreground">{pendingModalInst.projectName}</strong> and optionally attach
                site photos so the shop admin can review right away.
              </p>
              <textarea
                required
                value={pendingNotesDraft}
                onChange={(e) => setPendingNotesDraft(e.target.value)}
                placeholder="e.g. Guest room sheer rod height adjustment remaining..."
                className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 text-foreground text-sm h-24"
              />
              <div className="space-y-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold cursor-pointer">
                  <Camera className="w-3.5 h-3.5" />
                  Attach Pending Work Photos ({pendingPhotosDraft.length})
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleUploadPendingModalPhotos}
                    className="hidden"
                  />
                </label>
                {pendingPhotosDraft.length > 0 && (
                  <div className="flex gap-2 overflow-x-auto">
                    {pendingPhotosDraft.map((p) => (
                      <img
                        key={p.id}
                        src={p.url}
                        alt="Pending proof"
                        className="w-14 h-14 object-cover rounded border border-border shrink-0"
                      />
                    ))}
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingModalInst(null)}
                  className="px-4 py-2 text-sm text-muted hover:text-foreground"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPending}
                  className="px-5 py-2 bg-amber-600 text-white text-sm font-medium rounded-lg hover:bg-amber-700 disabled:opacity-50"
                >
                  {savingPending ? 'Updating...' : 'Save as Pending'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Installer Material Reference Preview Modal */}
      {materialsModalProject && (
        <div
          className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setMaterialsModalProject(null)}
        >
          <div
            className="bg-card w-full max-w-2xl rounded-2xl shadow-xl border border-border p-6 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-foreground">
                {materialsModalProject.projectName} — Material Selections
              </h3>
              <button
                onClick={() => setMaterialsModalProject(null)}
                className="text-muted hover:text-foreground"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <MaterialSelectionsGallery
              images={materialsModalProject.selectionImages}
              materialCode={materialsModalProject.materialCode}
              selectionNotes={materialsModalProject.selectionNotes}
              title="Showroom Material Photos & Notes"
            />
          </div>
        </div>
      )}

      {/* Fullscreen Photo Lightbox */}
      {zoomPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setZoomPhoto(null)}
        >
          <div
            className="bg-card rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-border"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <div>
                <span className="text-sm font-semibold text-foreground">
                  {zoomPhoto.caption || 'Installation Photo'}
                </span>
                {zoomPhoto.uploadedBy && (
                  <span className="text-xs text-muted ml-2">By {zoomPhoto.uploadedBy}</span>
                )}
              </div>
              <button onClick={() => setZoomPhoto(null)} className="text-muted hover:text-foreground p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center max-h-[75vh]">
              <img
                src={zoomPhoto.url}
                alt={zoomPhoto.caption || 'Site photo'}
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
