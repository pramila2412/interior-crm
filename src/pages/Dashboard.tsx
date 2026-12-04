import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCustomers, getUsers, getInstallations } from '../api/services';
import { type Customer, type User, type Installation } from '../api/db';
import { Users, ClipboardList, Ruler, Hammer, Truck, FileText, FolderKanban, Sparkles, AlertTriangle, CheckCircle2, Camera, ExternalLink } from 'lucide-react';
import { WalkInEnquiryModal } from '../components/WalkInEnquiryModal';
import { getActiveShopScope, getStoredUser } from '../lib/auth';

export function Dashboard() {
  const navigate = useNavigate();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [installations, setInstallations] = useState<Installation[]>([]);
  const [isEnquiryOpen, setIsEnquiryOpen] = useState(false);

  const user = getStoredUser();
  const shopScope = getActiveShopScope(user);

  const loadData = () => {
    getCustomers().then(setCustomers);
    getUsers().then(setUsers);
    getInstallations().then(setInstallations).catch(() => setInstallations([]));
  };

  useEffect(() => {
    loadData();
  }, []);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  const stats = [
    { label: 'Total Enquiries', value: customers.filter(c => c.status === 'Enquiry').length, icon: ClipboardList, bg: 'bg-primary/10', color: 'text-primary' },
    { label: 'In Measurement', value: customers.filter(c => c.status === 'Measurement').length, icon: Ruler, bg: 'bg-pink-50', color: 'text-pink-600' },
    { label: 'In Estimate', value: customers.filter(c => c.status === 'Estimate').length, icon: ClipboardList, bg: 'bg-blue-50', color: 'text-blue-600' },
    { label: 'In Production', value: customers.filter(c => c.status === 'Production').length, icon: Hammer, bg: 'bg-amber-50', color: 'text-amber-600' },
    { label: 'In Installation', value: customers.filter(c => c.status === 'Installation').length, icon: Truck, bg: 'bg-purple-50', color: 'text-purple-600' },
    { label: 'Total Staff', value: users.length, icon: Users, bg: 'bg-emerald-50', color: 'text-emerald-600' },
  ];

  return (
    <div className="space-y-8">
      {/* Header with Greeting & Quick Actions */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            {getGreeting()}, {user?.name || 'there'}
          </h1>
          <p className="text-muted mt-1 text-sm">
            Welcome back. Showing live overview for <span className="font-semibold text-foreground">{shopScope === 'All' ? 'Weaves & CFC' : `${shopScope} Shop`}</span>.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => setIsEnquiryOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-card border border-primary/40 text-primary hover:bg-primary/5 rounded-lg transition-colors text-sm font-semibold shadow-sm"
          >
            <Sparkles className="w-4 h-4" />
            Add Enquiry
          </button>
          <button
            onClick={() => navigate('/admin/projects')}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors text-sm font-medium shadow-soft"
          >
            <FolderKanban className="w-4 h-4" />
            Projects
          </button>
          <button
            onClick={() => navigate('/admin/quotations')}
            className="flex items-center gap-2 px-4 py-2 bg-card border border-primary/30 text-primary hover:bg-primary/5 rounded-lg transition-colors text-sm font-medium shadow-sm"
          >
            <FileText className="w-4 h-4" />
            Quotations
          </button>
          <button
            onClick={() => navigate('/admin/customers')}
            className="flex items-center gap-2 px-4 py-2 bg-card border border-border text-foreground hover:bg-black/5 rounded-lg transition-colors text-sm font-medium shadow-sm"
          >
            <Users className="w-4 h-4" />
            Customers
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {stats.map((stat) => (
          <div key={stat.label} className="bg-card p-5 rounded-xl border border-border shadow-soft flex flex-col justify-between gap-4">
            <div className="flex justify-between items-start">
              <h3 className="text-muted font-medium text-xs uppercase tracking-wider">{stat.label}</h3>
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${stat.bg}`}>
                <stat.icon className={`w-4 h-4 ${stat.color}`} />
              </div>
            </div>
            <p className="text-2xl font-bold text-foreground">{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Live Installation Alerts & Site Progress */}
      {(() => {
        const pendingInstalls = installations.filter((i) => i.status === 'PENDING');
        const activeInstalls = [
          ...pendingInstalls,
          ...installations.filter((i) => i.status === 'IN_PROGRESS' || i.status === 'SCHEDULED'),
        ].slice(0, 6);

        if (installations.length === 0) return null;

        return (
          <div className={`bg-card rounded-xl border shadow-soft overflow-hidden ${pendingInstalls.length > 0 ? 'border-amber-300' : 'border-border'}`}>
            <div className={`px-6 py-4 border-b flex flex-wrap justify-between items-center gap-3 ${pendingInstalls.length > 0 ? 'bg-amber-50/70 border-amber-200' : 'border-border'}`}>
              <div className="flex items-center gap-2.5">
                {pendingInstalls.length > 0 ? (
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                ) : (
                  <Truck className="w-5 h-5 text-primary shrink-0" />
                )}
                <div>
                  <h2 className="text-base font-semibold text-foreground">
                    Installation Site Status {pendingInstalls.length > 0 ? `(${pendingInstalls.length} Pending)` : ''}
                  </h2>
                  <p className="text-xs text-muted">
                    Live installer updates, pending issues, step completion, and uploaded site photos
                  </p>
                </div>
              </div>
              <button
                onClick={() => navigate('/admin/installations')}
                className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
              >
                Manage All Installations
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="divide-y divide-border">
              {activeInstalls.length === 0 ? (
                <div className="p-5 text-sm text-muted flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  All scheduled installations are currently completed.
                </div>
              ) : (
                activeInstalls.map((inst) => {
                  const steps = [...(inst.checklist || [])].sort((a, b) => (a.order || 0) - (b.order || 0));
                  const doneCount = steps.filter((s) => s.status === 'COMPLETED').length;
                  const nextPendingStep = steps.find((s) => s.status !== 'COMPLETED');
                  const totalPhotos =
                    (inst.siteImages?.length || 0) +
                    steps.reduce((sum, s) => sum + (s.photos?.length || 0), 0);

                  return (
                    <div
                      key={inst.id}
                      onClick={() => navigate(inst.projectId ? `/admin/projects/${inst.projectId}` : '/admin/installations')}
                      className="px-6 py-3.5 hover:bg-black/5 transition-colors cursor-pointer flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm text-foreground">{inst.projectName}</span>
                          <span className="text-xs text-muted">({inst.customerName})</span>
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded border border-border bg-secondary/50 text-foreground">
                            {inst.shop || 'Weaves'}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              inst.status === 'PENDING'
                                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                : inst.status === 'IN_PROGRESS'
                                ? 'bg-blue-100 text-blue-700'
                                : 'bg-purple-100 text-purple-700'
                            }`}
                          >
                            {inst.status.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                          <span>Installer: <strong className="text-foreground">{inst.assigneeName || 'Unassigned'}</strong></span>
                          {steps.length > 0 && (
                            <span className="font-medium text-foreground">
                              Steps: {doneCount}/{steps.length} done
                              {nextPendingStep ? ` (Next #${nextPendingStep.order}: ${nextPendingStep.title})` : ''}
                            </span>
                          )}
                          {totalPhotos > 0 && (
                            <span className="inline-flex items-center gap-1 text-primary font-medium">
                              <Camera className="w-3.5 h-3.5" />
                              {totalPhotos} photo{totalPhotos > 1 ? 's' : ''}
                            </span>
                          )}
                        </div>
                        {inst.status === 'PENDING' && inst.pendingNotes && (
                          <p className="text-xs text-amber-800 font-medium bg-amber-50 border border-amber-200 rounded px-2 py-1 inline-block">
                            Pending reason: {inst.pendingNotes}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate('/admin/installations');
                        }}
                        className="px-3 py-1.5 rounded-lg border border-border text-xs font-medium hover:bg-secondary text-foreground shrink-0"
                      >
                        Inspect Work
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })()}

      {/* Recent Customers Card */}
      <div className="bg-card rounded-xl border border-border shadow-soft overflow-hidden">
        <div className="p-6 border-b border-border flex justify-between items-center">
          <h2 className="text-lg font-semibold text-foreground">Recent Customers</h2>
          <button
            onClick={() => navigate('/admin/customers')}
            className="text-xs font-medium text-primary hover:underline"
          >
            View all
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-background/50 border-b border-border text-xs uppercase tracking-wider text-muted font-semibold">
                <th className="p-4">Name</th>
                <th className="p-4">Service</th>
                <th className="p-4">Status</th>
                <th className="p-4">Date Added</th>
              </tr>
            </thead>
            <tbody>
              {customers.slice(0, 5).map((customer) => (
                <tr 
                  key={customer.id} 
                  onClick={() => navigate(`/admin/customers/${customer.id}`)}
                  className="border-b border-border last:border-0 text-sm hover:bg-black/5 transition-colors cursor-pointer"
                >
                  <td className="p-4 font-medium text-foreground">{customer.name}</td>
                  <td className="p-4 text-muted">{customer.service}</td>
                  <td className="p-4">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary">
                      {customer.status}
                    </span>
                  </td>
                  <td className="p-4 text-muted">{customer.dateAdded}</td>
                </tr>
              ))}
              {customers.length === 0 && (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-sm text-muted">
                    No customers found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <WalkInEnquiryModal
        isOpen={isEnquiryOpen}
        onClose={() => setIsEnquiryOpen(false)}
        onSuccess={loadData}
      />
    </div>
  );
}
