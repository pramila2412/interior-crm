import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DragDropContext, Droppable, Draggable, type DropResult } from '@hello-pangea/dnd';
import { getProjects, updateProjectStatus, addProject, getPublicServices, getCustomers, getInstallations } from '../api/services';
import { type Project, type ProjectStatus, type PublicService, type Customer, type Installation } from '../api/db';
import { LayoutList, KanbanSquare, Plus, X, IndianRupee, Image as ImageIcon, Store, Sparkles, AlertTriangle, Truck } from 'lucide-react';
import { SelectInput } from '../components/ui/SelectInput';
import { WalkInEnquiryModal } from '../components/WalkInEnquiryModal';
import { getDefaultShopForCreation, getStoredUser } from '../lib/auth';
import type { ShopName } from '../api/db';

const STATUSES: ProjectStatus[] = ['Enquiry', 'Measurement', 'Estimate', 'Production', 'Installation'];

export function Projects() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [services, setServices] = useState<PublicService[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [installations, setInstallations] = useState<Installation[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'kanban' | 'list'>('kanban');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEnquiryOpen, setIsEnquiryOpen] = useState(false);

  const currentUser = getStoredUser();
  const isMeasurementUser = currentUser?.role === 'Measurement';

  // Form State
  const [projectName, setProjectName] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [category, setCategory] = useState('');
  const [budget, setBudget] = useState<number | ''>('');
  const [shop, setShop] = useState<ShopName>(() => getDefaultShopForCreation(currentUser));

  useEffect(() => {
    loadProjects();
  }, []);

  const loadProjects = async () => {
    setLoading(true);
    const [data, servicesData, customersData, installData] = await Promise.all([
      getProjects(),
      getPublicServices(),
      getCustomers(),
      isMeasurementUser ? Promise.resolve([] as Installation[]) : getInstallations().catch(() => [] as Installation[]),
    ]);
    setProjects(data);
    setServices(servicesData);
    setCustomers(customersData);
    setInstallations(installData);
    setLoading(false);
  };

  const getPrimaryInstallation = (projectId: string): Installation | undefined => {
    const list = installations.filter((i) => i.projectId === projectId);
    if (list.length === 0) return undefined;
    return (
      list.find((i) => i.status === 'PENDING') ||
      list.find((i) => i.status === 'IN_PROGRESS') ||
      list.find((i) => i.status === 'SCHEDULED') ||
      list[0]
    );
  };

  const handleDragEnd = async (result: DropResult) => {
    if (isMeasurementUser) return;
    if (!result.destination) return;

    const { source, destination, draggableId } = result;
    if (source.droppableId === destination.droppableId) return;

    const newStatus = destination.droppableId as ProjectStatus;
    
    // Optimistic update
    setProjects(prev => 
      prev.map(p => p.id === draggableId ? { 
        ...p, 
        status: newStatus,
        progress: newStatus === 'Installation' ? 100 : p.progress 
      } : p)
    );

    // Actual API call
    await updateProjectStatus(draggableId, newStatus);
  };

  const handleStatusChange = async (id: string, newStatus: ProjectStatus) => {
    // Optimistic update
    setProjects(prev => 
      prev.map(p => p.id === id ? { 
        ...p, 
        status: newStatus,
        progress: newStatus === 'Installation' ? 100 : p.progress
      } : p)
    );
    // Actual API call
    await updateProjectStatus(id, newStatus);
  };

  const handleAddProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName) { alert('Please select a customer.'); return; }
    if (!category) { alert('Please select a category.'); return; }
    if (!projectName) return;
    await addProject({
      projectName,
      customerName,
      shop,
      category,
      budget: Number(budget),
      status: 'Enquiry',
      startDate: new Date().toISOString().split('T')[0],
      endDate: new Date(Date.now() + 30*24*60*60*1000).toISOString().split('T')[0],
    });
    
    setIsModalOpen(false);
    setProjectName('');
    setCustomerName('');
    setCategory('');
    setBudget('');
    await loadProjects();
  };

  const ProjectCard = ({ project }: { project: Project }) => (
    <div 
      onClick={() => navigate(`/admin/projects/${project.id}`)}
      className="bg-card border border-border/70 p-4 rounded-xl shadow-soft hover:shadow-md transition-shadow cursor-pointer"
    >
      <div className="flex justify-between items-start gap-2 mb-1">
        <h4 className="font-semibold text-foreground text-sm">{project.projectName}</h4>
        {project.shop && (
          <span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-secondary text-foreground border border-border/60">
            {project.shop}
          </span>
        )}
      </div>
      <p className="text-xs text-muted mb-2">{project.category}</p>
      
      <div className="flex items-center flex-wrap gap-1.5 text-xs text-muted mb-3 font-medium">
        <span className="bg-primary/10 text-primary px-2 py-0.5 rounded-md font-medium">{project.customerName}</span>
        {project.selectionImages && project.selectionImages.length > 0 && (
          <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-700 border border-amber-200 px-1.5 py-0.5 rounded-md text-[10px] font-semibold">
            <ImageIcon className="w-3 h-3" />
            {project.selectionImages.length}
          </span>
        )}
        {(() => {
          const inst = getPrimaryInstallation(project.id);
          if (!inst) return null;
          const totalSteps = inst.checklist?.length || 0;
          const doneSteps = inst.checklist?.filter((s) => s.status === 'COMPLETED').length || 0;
          if (inst.status === 'PENDING') {
            return (
              <span
                title={inst.pendingNotes ? `Pending: ${inst.pendingNotes}` : 'Installation marked pending'}
                className="inline-flex items-center gap-1 bg-amber-100 text-amber-800 border border-amber-300 px-1.5 py-0.5 rounded-md text-[10px] font-bold"
              >
                <AlertTriangle className="w-3 h-3" />
                Install Pending{totalSteps > 0 ? ` (${doneSteps}/${totalSteps})` : ''}
              </span>
            );
          }
          if (totalSteps > 0 && inst.status !== 'COMPLETED') {
            return (
              <span className="inline-flex items-center gap-1 bg-purple-50 text-purple-700 border border-purple-200 px-1.5 py-0.5 rounded-md text-[10px] font-semibold">
                <Truck className="w-3 h-3" />
                {doneSteps}/{totalSteps} steps
              </span>
            );
          }
          return null;
        })()}
      </div>
      
      <div className="flex justify-between items-center mt-3 pt-3 border-t border-border/70">
        {!isMeasurementUser ? (
          <span className="text-xs font-semibold text-foreground flex items-center">
            <IndianRupee className="w-3 h-3 mr-0.5" />
            {project.budget.toLocaleString()}
          </span>
        ) : (
          <span className="text-[11px] font-medium text-muted">
            {project.measurementImages?.length ? `${project.measurementImages.length} sheet photos` : 'Tap to measure'}
          </span>
        )}
        {project.materialCode && (
          <span className="text-[10px] font-mono text-muted">{project.materialCode}</span>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-6 flex flex-col h-full relative">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <h1 className="text-3xl font-semibold text-primary">Projects Management</h1>
        <div className="flex flex-wrap items-center gap-3">
          {!isMeasurementUser && (
            <>
              <button
                onClick={() => setIsEnquiryOpen(true)}
                className="flex items-center gap-2 px-4 py-2 bg-card border border-primary/40 text-primary rounded-lg hover:bg-primary/5 transition-colors text-sm font-semibold shadow-sm"
              >
                <Sparkles className="w-4 h-4" />
                Add Enquiry
              </button>

              <button 
                onClick={() => setIsModalOpen(true)}
                className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors text-sm font-medium shadow-sm"
              >
                <Plus className="w-4 h-4" />
                New Project
              </button>
            </>
          )}
          
          <div className="flex bg-card border border-border rounded-lg p-1">
            <button 
              onClick={() => setView('kanban')}
              className={`p-2 rounded-md transition-colors flex items-center gap-2 text-sm font-medium ${view === 'kanban' ? 'bg-primary text-primary-foreground shadow' : 'text-muted hover:text-foreground'}`}
            >
              <KanbanSquare className="w-4 h-4" />
              <span className="hidden sm:inline">Board</span>
            </button>
            <button 
              onClick={() => setView('list')}
              className={`p-2 rounded-md transition-colors flex items-center gap-2 text-sm font-medium ${view === 'list' ? 'bg-primary text-primary-foreground shadow' : 'text-muted hover:text-foreground'}`}
            >
              <LayoutList className="w-4 h-4" />
              <span className="hidden sm:inline">List</span>
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-10 text-muted">Loading projects...</div>
      ) : view === 'kanban' ? (
        <DragDropContext onDragEnd={handleDragEnd}>
          <div className="flex gap-4 overflow-x-auto pb-4 flex-1 items-stretch h-[calc(100vh-210px)] min-h-[500px]">
            {STATUSES.map(status => (
              <div 
                key={status} 
                className="w-72 sm:w-80 shrink-0 bg-black/[0.03] rounded-2xl p-4 flex flex-col h-full border border-border/70 shadow-sm overflow-hidden"
              >
                <div className="flex items-center justify-between mb-3 px-1 shrink-0">
                  <h3 className="font-semibold text-foreground text-sm tracking-tight">{status}</h3>
                  <span className="bg-card border border-border/60 text-muted text-xs font-semibold px-2.5 py-0.5 rounded-full shadow-sm">
                    {projects.filter(p => p.status === status).length}
                  </span>
                </div>
                
                <Droppable droppableId={status}>
                  {(provided, snapshot) => (
                    <div 
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`flex-1 overflow-y-auto pr-1 min-h-0 space-y-3 rounded-xl transition-colors ${snapshot.isDraggingOver ? 'bg-primary/5 ring-1 ring-primary/20' : ''}`}
                    >
                      {projects.filter(p => p.status === status).map((project, index) => (
                        <Draggable key={project.id} draggableId={project.id} index={index} isDragDisabled={isMeasurementUser}>
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              style={{ ...provided.draggableProps.style }}
                              className={snapshot.isDragging ? 'opacity-80' : ''}
                            >
                              <ProjectCard project={project} />
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </div>
            ))}
          </div>
        </DragDropContext>
      ) : (
        <div className="bg-card rounded-xl border border-border overflow-visible shadow-sm">
          <div className="overflow-visible">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-secondary/50 text-foreground text-sm border-b border-border">
                  <th className="p-4 font-semibold">Project Name</th>
                  <th className="p-4 font-semibold">Customer</th>
                  <th className="p-4 font-semibold">Category</th>
                  {!isMeasurementUser && <th className="p-4 font-semibold">Budget</th>}
                  <th className="p-4 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {projects.map(project => (
                  <tr
                    key={project.id}
                    onClick={() => navigate(`/admin/projects/${project.id}`)}
                    className="border-b border-border hover:bg-secondary/20 transition-colors cursor-pointer"
                  >
                    <td className="p-4">
                      <div className="font-medium text-foreground">{project.projectName}</div>
                      {(() => {
                        const inst = getPrimaryInstallation(project.id);
                        if (!inst || inst.status !== 'PENDING') return null;
                        return (
                          <span className="mt-1 inline-flex items-center gap-1 bg-amber-100 text-amber-800 border border-amber-300 px-1.5 py-0.5 rounded text-[10px] font-bold">
                            <AlertTriangle className="w-3 h-3" />
                            Install Pending{inst.pendingNotes ? `: ${inst.pendingNotes}` : ''}
                          </span>
                        );
                      })()}
                    </td>
                    <td className="p-4">
                      <div className="text-muted font-medium">{project.customerName}</div>
                    </td>
                    <td className="p-4 text-muted">{project.category}</td>
                    {!isMeasurementUser && (
                      <td className="p-4 text-foreground font-semibold flex items-center">
                        <IndianRupee className="w-3.5 h-3.5 mr-0.5" />
                        {project.budget.toLocaleString()}
                      </td>
                    )}
                    <td className="p-4" onClick={(e) => e.stopPropagation()}>
                      {isMeasurementUser ? (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary">
                          {project.status}
                        </span>
                      ) : (
                        <SelectInput 
                          value={project.status}
                          onChange={(e) => handleStatusChange(project.id, e.target.value as ProjectStatus)}
                        >
                        {STATUSES.map(s => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                        </SelectInput>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Project Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 p-4 overflow-y-auto">
          <div className="min-h-full flex items-center justify-center py-8">
            <div className="bg-card w-full max-w-md rounded-2xl shadow-xl border border-border flex flex-col">
              <div className="flex justify-between items-center p-6 border-b border-border">
                <h2 className="text-xl font-bold text-foreground">New Project</h2>
                <button 
                  onClick={() => setIsModalOpen(false)}
                  className="text-muted hover:text-foreground transition-colors p-1 rounded-md hover:bg-secondary"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="p-6 overflow-visible">
                <form id="add-project-form" onSubmit={handleAddProject} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-muted mb-1">Project Name</label>
                  <input 
                    required
                    type="text" 
                    value={projectName}
                    onChange={e => setProjectName(e.target.value)}
                    className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary/20 text-foreground"
                    placeholder="e.g. Skyline Penthouse"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted mb-1">Customer</label>
                  <SelectInput 
                    required
                    value={customerName}
                    onChange={e => setCustomerName(e.target.value)}
                  >
                    <option value="" disabled>Select a customer...</option>
                    {customers.map(c => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </SelectInput>
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted mb-1">Category</label>
                  <SelectInput 
                    required
                    value={category}
                    onChange={e => setCategory(e.target.value)}
                  >
                    <option value="">Select category...</option>
                    {services.map(s => (
                      <option key={s.id} value={s.title}>{s.title}</option>
                    ))}
                  </SelectInput>
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted mb-1">Shop</label>
                  {currentUser?.role === 'Superadmin' ? (
                    <SelectInput value={shop} onChange={(e) => setShop(e.target.value as ShopName)}>
                      <option value="Weaves">Weaves</option>
                      <option value="CFC">CFC</option>
                    </SelectInput>
                  ) : (
                    <div className="px-3 py-2 bg-secondary/40 border border-border rounded-md text-sm font-medium text-foreground flex items-center gap-2">
                      <Store className="w-4 h-4 text-primary" />
                      {shop}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted mb-1">Budget (₹)</label>
                  <input 
                    required
                    type="number"
                    min="0"
                    step="1000"
                    value={budget}
                    onChange={e => setBudget(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary/20 text-foreground"
                    placeholder="0"
                  />
                </div>
              </form>
            </div>

            <div className="p-6 border-t border-border bg-secondary/20 rounded-b-2xl flex justify-end gap-3">
              <button 
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 text-sm font-medium text-muted hover:text-foreground transition-colors"
              >
                Cancel
              </button>
              <button 
                type="submit"
                form="add-project-form"
                className="px-6 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors shadow-sm"
              >
                Create Project
              </button>
            </div>
            </div>
          </div>
        </div>
      )}

      <WalkInEnquiryModal
        isOpen={isEnquiryOpen}
        onClose={() => setIsEnquiryOpen(false)}
        onSuccess={loadProjects}
      />
    </div>
  );
}
