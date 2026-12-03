import { useEffect, useState } from 'react';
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
} from 'lucide-react';
import { SelectInput } from '../components/ui/SelectInput';
import { DateInput } from '../components/ui/DateInput';
import { getStoredUser } from '../lib/auth';
import { MaterialSelectionsGallery } from '../components/MaterialSelectionsGallery';

export function Installations() {
  const currentUser = getStoredUser();
  const isInstaller = currentUser?.role === 'Installation';

  const [installations, setInstallations] = useState<Installation[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter state (particularly useful for Installation persons viewing work by date)
  const [filterDate, setFilterDate] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | InstallationStatus>('ALL');

  // Schedule / Assign Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [assigningInstall, setAssigningInstall] = useState<Installation | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [timeSlot, setTimeSlot] = useState('10:00 AM - 01:00 PM');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  // Leave-filtered installers (1 or 2 persons)
  const [availableInstallers, setAvailableInstallers] = useState<User[]>([]);
  const [onLeaveCount, setOnLeaveCount] = useState(0);
  const [loadingInstallers, setLoadingInstallers] = useState(false);
  const [installer1Id, setInstaller1Id] = useState('');
  const [installer2Id, setInstaller2Id] = useState('');

  // Field Installer Action Modals (Address entry, Pending reason, Material Preview)
  const [addressModalInst, setAddressModalInst] = useState<Installation | null>(null);
  const [addressDraft, setAddressDraft] = useState('');
  const [savingAddress, setSavingAddress] = useState(false);

  const [pendingModalInst, setPendingModalInst] = useState<Installation | null>(null);
  const [pendingNotesDraft, setPendingNotesDraft] = useState('');
  const [savingPending, setSavingPending] = useState(false);

  const [materialsModalProject, setMaterialsModalProject] = useState<Project | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  // Re-fetch available installers whenever scheduledDate changes (excludes installers on leave on that date)
  useEffect(() => {
    if (!isModalOpen && !assigningInstall) return;
    const targetDate = (scheduledDate || '').split('T')[0];
    setLoadingInstallers(true);
    getAvailableInstallers(targetDate)
      .then((res) => {
        setAvailableInstallers(res.availableInstallers);
        setOnLeaveCount(res.onLeaveIds.length);
        // Clear selected installer if they turned out to be on leave for the newly picked date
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
    setIsModalOpen(true);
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

    if (assigningInstall) {
      await updateInstallation(assigningInstall.id, {
        scheduledDate,
        timeSlot,
        address,
        notes,
        assignees,
        assigneeName: assigneeNamesJoined,
        teamLead: assignees[0].name,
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

  const handleMarkPendingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingModalInst) return;
    setSavingPending(true);
    try {
      await updateInstallation(pendingModalInst.id, {
        status: 'PENDING',
        pendingNotes: pendingNotesDraft.trim(),
      });
      setPendingModalInst(null);
      setPendingNotesDraft('');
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
              ? 'View your assigned jobs across Weaves & CFC, enter missing customer addresses, and update completion status.'
              : 'Schedule installations and assign 1–2 available technicians (automatically excludes staff on leave)'}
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
            <option value="SCHEDULED">Scheduled</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="PENDING">Pending Work</option>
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

      {loading ? (
        <div className="text-center py-10 text-muted">Loading installations...</div>
      ) : isInstaller ? (
        /* ── Field Installation Person Card View ───────────────────────────── */
        filteredInstallations.length === 0 ? (
          <div className="bg-card rounded-2xl border border-dashed border-border p-12 text-center text-muted">
            No installations assigned to you{filterDate ? ` for ${filterDate}` : ''}.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredInstallations.map((inst) => {
              const phone = resolveCustomerPhone(inst);
              const addr = resolveAddress(inst);
              const linkedProject = projects.find((p) => p.id === inst.projectId);
              const hasMaterials =
                (linkedProject?.selectionImages?.length ?? 0) > 0 ||
                Boolean(linkedProject?.selectionNotes);

              return (
                <div
                  key={inst.id}
                  className="bg-card rounded-2xl border border-border p-6 shadow-sm flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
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

                      {/* Address + Add/Edit Address for Billing / Site lookup */}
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

                    {/* Team Assigned */}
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
                        Note: {inst.notes}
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
                      {inst.status !== 'PENDING' && (
                        <button
                          type="button"
                          onClick={() => {
                            setPendingModalInst(inst);
                            setPendingNotesDraft(inst.pendingNotes || '');
                          }}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 text-xs font-semibold transition-colors"
                        >
                          <Clock className="w-4 h-4" />
                          Mark Pending
                        </button>
                      )}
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
                  <th className="p-4 font-semibold">Assigned Team (1–2)</th>
                  <th className="p-4 font-semibold">Date &amp; Time</th>
                  <th className="p-4 font-semibold">Status</th>
                  <th className="p-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {filteredInstallations.map((inst) => {
                  const phone = resolveCustomerPhone(inst);
                  const addr = resolveAddress(inst);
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
                          <div className="text-xs text-amber-700 mt-1">Pending: {inst.pendingNotes}</div>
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
                        <button
                          type="button"
                          onClick={() => openAssignTeamModal(inst)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-background border border-border rounded-lg text-xs font-medium text-foreground hover:bg-secondary transition-colors"
                        >
                          <UserPlus className="w-3.5 h-3.5 text-primary" />
                          Assign Team
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filteredInstallations.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-muted">
                      No installations found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Schedule / Assign 1–2 Installers Modal (Leave-Filtered) */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 p-4 overflow-y-auto">
          <div className="min-h-full flex items-center justify-center py-8">
            <div className="bg-card w-full max-w-md rounded-2xl shadow-xl border border-border flex flex-col">
              <div className="flex justify-between items-center p-6 border-b border-border">
                <h2 className="text-xl font-bold text-foreground">
                  {assigningInstall ? 'Assign Installation Team' : 'Schedule Installation'}
                </h2>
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

              <div className="p-6 overflow-visible">
                <form id="schedule-form" onSubmit={handleSaveScheduleOrAssign} className="space-y-4">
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

                  <div>
                    <label className="block text-sm font-medium text-muted mb-1">
                      Site Address <span className="text-xs font-normal">(optional if installer gets at site)</span>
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
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Special instructions for site team..."
                      className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary/20 text-foreground text-sm h-20 resize-none"
                    />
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
                  {assigningInstall ? 'Save Assignment' : 'Schedule Installation'}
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

      {/* Installer Mark Pending Work Modal */}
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
                Describe the remaining work for <strong className="text-foreground">{pendingModalInst.projectName}</strong>{' '}
                so it can be completed in the next visit.
              </p>
              <textarea
                required
                value={pendingNotesDraft}
                onChange={(e) => setPendingNotesDraft(e.target.value)}
                placeholder="e.g. Guest room sheer rod height adjustment remaining..."
                className="w-full px-3 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 text-foreground text-sm h-28"
              />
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
    </div>
  );
}
