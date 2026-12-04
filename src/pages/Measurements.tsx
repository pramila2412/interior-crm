import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getProjects,
  getCustomers,
  getUsers,
  updateProjectDetails,
  addProjectMeasurement,
} from '../api/services';
import type { Project, Customer, User, MeasurementImage } from '../api/db';
import { getStoredUser } from '../lib/auth';
import { compressImageFile } from '../lib/imageUtils';
import {
  Ruler,
  MapPin,
  Phone,
  Upload,
  Camera,
  CheckCircle2,
  Clock,
  Store,
  UserCheck,
  X,
  Plus,
  Trash2,
  ExternalLink,
  ZoomIn,
  FileText,
} from 'lucide-react';
import { SelectInput } from '../components/ui/SelectInput';
import { DateInput } from '../components/ui/DateInput';

export function Measurements() {
  const navigate = useNavigate();
  const currentUser = getStoredUser();
  const isMeasurementUser = currentUser?.role === 'Measurement';
  const canAssign = currentUser?.role === 'Superadmin' || currentUser?.role === 'Admin';

  const [projects, setProjects] = useState<Project[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [measurers, setMeasurers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const [filterMode, setFilterMode] = useState<'ACTIVE' | 'COMPLETED' | 'ALL'>('ACTIVE');
  const [onlyMine, setOnlyMine] = useState(false);

  // Field Upload / Measurement Modal State
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const [addressDraft, setAddressDraft] = useState('');
  const [measureDateDraft, setMeasureDateDraft] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [siteConditionsDraft, setSiteConditionsDraft] = useState('');
  const [sheetImages, setSheetImages] = useState<MeasurementImage[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [savingSheet, setSavingSheet] = useState(false);

  // Quick Room Entry inside Modal
  const [roomName, setRoomName] = useState('');
  const [roomDimensions, setRoomDimensions] = useState('');
  const [roomMountType, setRoomMountType] = useState('');
  const [roomQty, setRoomQty] = useState('');
  const [roomNotes, setRoomNotes] = useState('');
  const [addingRoom, setAddingRoom] = useState(false);

  // Image Lightbox
  const [zoomImg, setZoomImg] = useState<MeasurementImage | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    const [projData, custData, usersData] = await Promise.all([
      getProjects(),
      getCustomers({ skipShopFilter: true }).catch(() => [] as Customer[]),
      getUsers().catch(() => [] as User[]),
    ]);
    setProjects(projData);
    setCustomers(custData);
    setMeasurers(usersData.filter((u) => u.role === 'Measurement'));
    setLoading(false);
  };

  const resolveCustomer = (proj: Project) =>
    customers.find((c) => c.name === proj.customerName);

  const resolvePhone = (proj: Project) =>
    proj.customerPhone || resolveCustomer(proj)?.phone || '';

  const resolveAddress = (proj: Project) =>
    proj.customerAddress || resolveCustomer(proj)?.address || '';

  const openMeasurementModal = (proj: Project) => {
    setActiveProject(proj);
    setAddressDraft(resolveAddress(proj));
    setMeasureDateDraft(proj.measurementDate || new Date().toISOString().split('T')[0]);
    setNotesDraft(proj.measurementNotes || '');
    setSiteConditionsDraft(proj.siteConditions || '');
    setSheetImages(proj.measurementImages || []);
    setRoomName('');
    setRoomDimensions('');
    setRoomMountType('');
    setRoomQty('');
    setRoomNotes('');
  };

  const handleAssignMeasurer = async (projectId: string, assigneeName: string) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? { ...p, measurementAssignee: assigneeName } : p))
    );
    await updateProjectDetails(projectId, {
      measurementAssignee: assigneeName,
    });
  };

  const handleUploadPaperPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingPhoto(true);
    try {
      const processed: MeasurementImage[] = await Promise.all(
        files.map(async (file, idx) => ({
          id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          url: await compressImageFile(file),
          caption: '',
          uploadedBy: currentUser?.name || 'Measurement Team',
          createdAt: new Date().toISOString(),
        }))
      );
      setSheetImages((prev) => [...prev, ...processed]);
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const updatePhotoCaption = (id: string, caption: string) => {
    setSheetImages((prev) => prev.map((img) => (img.id === id ? { ...img, caption } : img)));
  };

  const removePhoto = (id: string) => {
    setSheetImages((prev) => prev.filter((img) => img.id !== id));
  };

  const handleAddRoomEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !roomName.trim() || (!roomDimensions.trim() && !roomNotes.trim())) return;
    setAddingRoom(true);
    try {
      const created = await addProjectMeasurement(activeProject.id, {
        room: roomName.trim(),
        dimensions: roomDimensions.trim(),
        mountType: roomMountType.trim(),
        quantity: roomQty.trim(),
        details: roomNotes.trim() || roomDimensions.trim(),
        recordedBy: currentUser?.name || 'Measurement Team',
      });
      setActiveProject((prev) =>
        prev ? { ...prev, measurements: [...(prev.measurements || []), created] } : prev
      );
      setRoomName('');
      setRoomDimensions('');
      setRoomMountType('');
      setRoomQty('');
      setRoomNotes('');
      await loadData();
    } finally {
      setAddingRoom(false);
    }
  };

  const handleSaveMeasurements = async (markCompleted: boolean) => {
    if (!activeProject) return;
    setSavingSheet(true);
    try {
      const nextStatus = markCompleted
        ? 'COMPLETED'
        : sheetImages.length > 0 || notesDraft.trim() || (activeProject.measurements?.length || 0) > 0
        ? 'IN_PROGRESS'
        : activeProject.measurementStatus || 'PENDING';

      const payload: Partial<Project> = {
        customerAddress: addressDraft.trim(),
        measurementDate: measureDateDraft,
        measurementNotes: notesDraft.trim(),
        siteConditions: siteConditionsDraft.trim(),
        measurementImages: sheetImages,
        measurementStatus: nextStatus,
        measurementAssignee: activeProject.measurementAssignee || currentUser?.name || '',
      };

      // Move stage from Enquiry -> Measurement automatically when measurements are saved/completed
      if (activeProject.status === 'Enquiry') {
        payload.status = 'Measurement';
        payload.progress = 25;
      }

      await updateProjectDetails(activeProject.id, payload);
      setActiveProject(null);
      await loadData();
    } finally {
      setSavingSheet(false);
    }
  };

  const filteredProjects = projects
    .filter((p) => {
      if (filterMode === 'ACTIVE') {
        return p.measurementStatus !== 'COMPLETED' && (p.status === 'Enquiry' || p.status === 'Measurement');
      }
      if (filterMode === 'COMPLETED') {
        return p.measurementStatus === 'COMPLETED' || (p.measurements && p.measurements.length > 0) || (p.measurementImages && p.measurementImages.length > 0);
      }
      return true;
    })
    .filter((p) => {
      if (!onlyMine || !currentUser) return true;
      return (p.measurementAssignee || '').toLowerCase() === currentUser.name.toLowerCase();
    });

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-primary">
            {isMeasurementUser ? 'Site Measurements Workspace' : 'Measurements Queue'}
          </h1>
          <p className="text-sm text-muted mt-1">
            Upload handwritten paper measurement photos, record room dimensions, site constraints, and field notes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isMeasurementUser && (
            <button
              type="button"
              onClick={() => setOnlyMine((prev) => !prev)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                onlyMine
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-card text-muted border-border hover:text-foreground'
              }`}
            >
              {onlyMine ? 'Showing: Assigned to Me' : 'Filter: Assigned to Me'}
            </button>
          )}
          <div className="flex bg-card border border-border rounded-lg p-1">
            {(
              [
                { id: 'ACTIVE', label: 'Pending / Active' },
                { id: 'COMPLETED', label: 'Measured' },
                { id: 'ALL', label: 'All Projects' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilterMode(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  filterMode === tab.id
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted hover:text-foreground'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-10 text-muted">Loading projects for measurement...</div>
      ) : filteredProjects.length === 0 ? (
        <div className="bg-card rounded-2xl border border-dashed border-border p-12 text-center text-muted">
          No projects found in this measurement filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredProjects.map((proj) => {
            const phone = resolvePhone(proj);
            const addr = resolveAddress(proj);
            const photoCount = proj.measurementImages?.length || 0;
            const roomCount = proj.measurements?.length || 0;
            const mStatus = proj.measurementStatus || 'PENDING';

            return (
              <div
                key={proj.id}
                className="bg-card rounded-2xl border border-border p-6 shadow-sm flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary text-foreground text-xs font-semibold">
                          <Store className="w-3 h-3 text-primary" />
                          {proj.shop || 'Weaves'}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-semibold">
                          Stage: {proj.status}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            mStatus === 'COMPLETED'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : mStatus === 'IN_PROGRESS'
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {mStatus === 'COMPLETED' ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <Clock className="w-3 h-3" />
                          )}
                          {mStatus}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-foreground">{proj.projectName}</h3>
                      <p className="text-xs text-muted">{proj.category}</p>
                    </div>

                    {canAssign && (
                      <div className="w-40 shrink-0">
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-muted mb-1">
                          Assigned To
                        </label>
                        <SelectInput
                          value={proj.measurementAssignee || ''}
                          onChange={(e) => handleAssignMeasurer(proj.id, e.target.value)}
                        >
                          <option value="">Unassigned</option>
                          {measurers.map((m) => (
                            <option key={m.id} value={m.name}>
                              {m.name}
                            </option>
                          ))}
                        </SelectInput>
                      </div>
                    )}
                  </div>

                  {/* Customer Contact & Site Location */}
                  <div className="bg-background/70 border border-border/70 rounded-xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs text-muted">Customer</p>
                        <p className="font-semibold text-foreground text-sm">{proj.customerName}</p>
                      </div>
                      {phone && (
                        <a
                          href={`tel:${phone}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1 bg-primary/10 text-primary hover:bg-primary/20 rounded-lg text-xs font-semibold"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          {phone}
                        </a>
                      )}
                    </div>
                    <div className="flex items-start gap-2 text-xs text-muted pt-1.5 border-t border-border/60">
                      <MapPin className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                      <span className={addr ? 'text-foreground' : 'text-amber-700 italic'}>
                        {addr || 'Address not entered yet — update after site visit'}
                      </span>
                    </div>
                  </div>

                  {/* Measurement Stats & Preview */}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-secondary/60 text-foreground font-medium">
                      <Camera className="w-3.5 h-3.5 text-primary" />
                      {photoCount} Paper {photoCount === 1 ? 'Photo' : 'Photos'}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-secondary/60 text-foreground font-medium">
                      <Ruler className="w-3.5 h-3.5 text-primary" />
                      {roomCount} Room {roomCount === 1 ? 'Entry' : 'Entries'}
                    </span>
                    {proj.measurementAssignee && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-medium">
                        <UserCheck className="w-3.5 h-3.5" />
                        {proj.measurementAssignee}
                      </span>
                    )}
                  </div>

                  {proj.measurementNotes && (
                    <div className="text-xs text-muted bg-secondary/30 rounded-lg px-3 py-2 flex items-start gap-2">
                      <FileText className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                      <span className="line-clamp-2">{proj.measurementNotes}</span>
                    </div>
                  )}

                  {photoCount > 0 && (
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {proj.measurementImages!.slice(0, 4).map((img) => (
                        <img
                          key={img.id}
                          src={img.url}
                          alt={img.caption || 'Measurement paper'}
                          onClick={() => setZoomImg(img)}
                          className="w-16 h-16 object-cover rounded-lg border border-border cursor-pointer hover:opacity-90 shrink-0"
                        />
                      ))}
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="pt-3 border-t border-border flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openMeasurementModal(proj)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold shadow-sm transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Upload Paper Photos &amp; Notes
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/admin/projects/${proj.id}`)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-background border border-border text-foreground hover:bg-secondary text-xs font-medium transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open Project
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Upload Paper Photos, Notes & Room Dimensions Modal */}
      {activeProject && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 p-4 overflow-y-auto">
          <div className="min-h-full flex items-center justify-center py-6">
            <div className="bg-card w-full max-w-3xl rounded-2xl shadow-xl border border-border flex flex-col">
              <div className="flex justify-between items-center p-6 border-b border-border">
                <div>
                  <h2 className="text-xl font-bold text-foreground">
                    Site Measurements — {activeProject.projectName}
                  </h2>
                  <p className="text-xs text-muted mt-0.5">
                    Customer: {activeProject.customerName} ({activeProject.shop || 'Weaves'})
                  </p>
                </div>
                <button
                  onClick={() => setActiveProject(null)}
                  className="text-muted hover:text-foreground p-1 rounded-md hover:bg-secondary"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
                {/* 1. Site Visit Date & Address */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-muted mb-1">Measurement Date</label>
                    <DateInput
                      value={measureDateDraft}
                      onChange={(e) => setMeasureDateDraft(e.target.value)}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-sm font-medium text-muted mb-1">
                      Site Address <span className="text-xs font-normal">(enter or confirm at site)</span>
                    </label>
                    <input
                      type="text"
                      value={addressDraft}
                      onChange={(e) => setAddressDraft(e.target.value)}
                      placeholder="Enter complete site address..."
                      className="w-full px-3 py-2 bg-background border border-border rounded-md text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                </div>

                {/* 2. Upload Paper Measurement Sheet Photos */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-semibold text-foreground flex items-center gap-2">
                      <Camera className="w-4 h-4 text-primary" />
                      Measurement Paper Photos ({sheetImages.length})
                    </label>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 text-primary hover:bg-primary/20 rounded-lg text-xs font-semibold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingPhoto ? 'Processing...' : 'Upload Paper Photo(s)'}
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleUploadPaperPhotos}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {sheetImages.length === 0 ? (
                    <label className="border-2 border-dashed border-border rounded-xl p-6 flex flex-col items-center justify-center text-center cursor-pointer hover:border-primary/40 hover:bg-secondary/20 transition-colors">
                      <Camera className="w-7 h-7 text-muted mb-2" />
                      <p className="text-sm font-medium text-foreground">
                        Upload photos of paper measurement notes / rough sketches
                      </p>
                      <p className="text-xs text-muted mt-0.5">
                        Supports one or multiple photos directly from mobile camera or gallery
                      </p>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleUploadPaperPhotos}
                        className="hidden"
                      />
                    </label>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {sheetImages.map((img, i) => (
                        <div
                          key={img.id}
                          className="flex gap-3 p-2.5 bg-background border border-border rounded-xl items-start"
                        >
                          <div className="relative group shrink-0">
                            <img
                              src={img.url}
                              alt={img.caption || `Measurement sheet ${i + 1}`}
                              onClick={() => setZoomImg(img)}
                              className="w-20 h-20 object-cover rounded-lg border border-border cursor-pointer"
                            />
                            <ZoomIn className="w-3.5 h-3.5 text-white absolute bottom-1 right-1 opacity-80 pointer-events-none" />
                          </div>
                          <div className="flex-1 space-y-1.5 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-foreground">Sheet #{i + 1}</span>
                              <button
                                type="button"
                                onClick={() => removePhoto(img.id)}
                                className="text-muted hover:text-destructive p-1"
                                title="Remove photo"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <input
                              type="text"
                              value={img.caption || ''}
                              onChange={(e) => updatePhotoCaption(img.id, e.target.value)}
                              placeholder="Caption (e.g. Living & Master Bedroom)..."
                              className="w-full px-2 py-1 bg-card border border-border rounded text-xs focus:outline-none focus:border-primary"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 3. Field Notes & Site Conditions */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-muted mb-1">
                      Measurement Notes (Written Summary)
                    </label>
                    <textarea
                      value={notesDraft}
                      onChange={(e) => setNotesDraft(e.target.value)}
                      placeholder="Write window/wall measurements, rod/track style, ceiling drop, kitchen cabinet specs..."
                      className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm text-foreground h-28 resize-y focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-muted mb-1">
                      Site Conditions &amp; Access Constraints
                    </label>
                    <textarea
                      value={siteConditionsDraft}
                      onChange={(e) => setSiteConditionsDraft(e.target.value)}
                      placeholder="e.g. Gypsum ceiling needs heavy-duty anchors, AC duct clearance 4 in, service lift available..."
                      className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm text-foreground h-28 resize-y focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                </div>

                {/* 4. Optional Structured Room-by-Room Entries */}
                <div className="p-4 bg-secondary/20 border border-border rounded-xl space-y-3">
                  <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <Ruler className="w-4 h-4 text-primary" />
                    Quick Room-by-Room Entries ({activeProject.measurements?.length || 0})
                  </h4>
                  <form onSubmit={handleAddRoomEntry} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                    <input
                      type="text"
                      value={roomName}
                      onChange={(e) => setRoomName(e.target.value)}
                      placeholder="Room / Area *"
                      className="px-2.5 py-1.5 bg-card border border-border rounded-md text-xs"
                    />
                    <input
                      type="text"
                      value={roomDimensions}
                      onChange={(e) => setRoomDimensions(e.target.value)}
                      placeholder="W x H (e.g. 96 x 84 in)"
                      className="px-2.5 py-1.5 bg-card border border-border rounded-md text-xs"
                    />
                    <input
                      type="text"
                      value={roomMountType}
                      onChange={(e) => setRoomMountType(e.target.value)}
                      placeholder="Mount / Spec (Track/Rod)"
                      className="px-2.5 py-1.5 bg-card border border-border rounded-md text-xs"
                    />
                    <input
                      type="text"
                      value={roomQty}
                      onChange={(e) => setRoomQty(e.target.value)}
                      placeholder="Qty (e.g. 2)"
                      className="px-2.5 py-1.5 bg-card border border-border rounded-md text-xs"
                    />
                    <button
                      type="submit"
                      disabled={addingRoom || !roomName.trim() || (!roomDimensions.trim() && !roomNotes.trim())}
                      className="inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-primary text-primary-foreground rounded-md text-xs font-semibold hover:bg-primary/90 disabled:opacity-50"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Room
                    </button>
                  </form>
                  <input
                    type="text"
                    value={roomNotes}
                    onChange={(e) => setRoomNotes(e.target.value)}
                    placeholder="Additional room notes (optional)..."
                    className="w-full px-2.5 py-1.5 bg-card border border-border rounded-md text-xs"
                  />

                  {activeProject.measurements && activeProject.measurements.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {activeProject.measurements.map((m) => (
                        <div key={m.id} className="bg-card border border-border rounded-lg p-2.5 text-xs">
                          <div className="font-semibold text-foreground">{m.room}</div>
                          <div className="text-muted mt-0.5">
                            {[m.dimensions, m.mountType, m.quantity ? `Qty: ${m.quantity}` : null]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                          {m.details && m.details !== m.dimensions && (
                            <div className="text-muted mt-0.5">{m.details}</div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="p-6 border-t border-border bg-secondary/20 rounded-b-2xl flex flex-wrap justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setActiveProject(null)}
                  className="px-4 py-2 text-sm font-medium text-muted hover:text-foreground"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingSheet || uploadingPhoto}
                  onClick={() => handleSaveMeasurements(false)}
                  className="px-5 py-2 bg-card border border-border text-foreground text-sm font-semibold rounded-lg hover:bg-secondary disabled:opacity-50"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={savingSheet || uploadingPhoto}
                  onClick={() => handleSaveMeasurements(true)}
                  className="px-6 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg shadow-sm disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {savingSheet ? 'Saving...' : 'Complete Measurement & Ready for Estimate'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Paper Photo Lightbox */}
      {zoomImg && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setZoomImg(null)}
        >
          <div
            className="bg-card rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-border"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <span className="text-sm font-semibold text-foreground">
                {zoomImg.caption || 'Measurement Paper Sheet'}
              </span>
              <button onClick={() => setZoomImg(null)} className="text-muted hover:text-foreground p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center max-h-[75vh]">
              <img
                src={zoomImg.url}
                alt={zoomImg.caption || 'Measurement sheet'}
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
