import { useEffect, useState } from 'react';
import { getLeaves, addLeave, updateLeaveStatus, deleteLeave, getUsers } from '../api/services';
import type { LeaveRequest, LeaveStatus, User } from '../api/db';
import { getStoredUser } from '../lib/auth';
import { CalendarOff, Plus, CheckCircle2, XCircle, Clock, Trash2 } from 'lucide-react';
import { SelectInput } from '../components/ui/SelectInput';
import { DateInput } from '../components/ui/DateInput';

export function Leaves() {
  const currentUser = getStoredUser();
  const isHRorSuper = currentUser?.role === 'HR' || currentUser?.role === 'Superadmin' || currentUser?.role === 'Admin';
  const isInstaller = currentUser?.role === 'Installation';

  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [staff, setStaff] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ALL' | LeaveStatus>('ALL');

  // Form State
  const [selectedUserId, setSelectedUserId] = useState(currentUser?.id || '');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    const [leavesData, usersData] = await Promise.all([
      getLeaves().catch(() => [] as LeaveRequest[]),
      getUsers().catch(() => [] as User[]),
    ]);
    setLeaves(leavesData);
    setStaff(usersData);
    if (isHRorSuper && !selectedUserId) {
      const firstInstaller = usersData.find((u) => u.role === 'Installation');
      if (firstInstaller) setSelectedUserId(firstInstaller.id);
    }
    setLoading(false);
  };

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate) return;

    const targetUser = isHRorSuper
      ? staff.find((u) => u.id === selectedUserId) || currentUser
      : currentUser;

    if (!targetUser) return;

    setSubmitting(true);
    try {
      await addLeave({
        userId: targetUser.id,
        userName: targetUser.name,
        userRole: targetUser.role,
        shop: targetUser.shop || 'Both',
        startDate,
        endDate: endDate || startDate,
        reason,
        status: isHRorSuper ? 'APPROVED' : 'PENDING',
        reviewedBy: isHRorSuper ? currentUser?.name : undefined,
      });
      setStartDate('');
      setEndDate('');
      setReason('');
      await loadData();
    } finally {
      setSubmitting(false);
    }
  };

  const handleReview = async (id: string, status: LeaveStatus) => {
    await updateLeaveStatus(id, status, currentUser?.name);
    await loadData();
  };

  const handleDelete = async (id: string) => {
    await deleteLeave(id);
    await loadData();
  };

  const visibleLeaves = leaves
    .filter((l) => (isInstaller ? l.userId === currentUser?.id || l.userName === currentUser?.name : true))
    .filter((l) => (statusFilter === 'ALL' ? true : l.status === statusFilter));

  const getBadgeStyle = (status: LeaveStatus) => {
    switch (status) {
      case 'APPROVED':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'REJECTED':
        return 'bg-red-50 text-red-700 border-red-200';
      default:
        return 'bg-amber-50 text-amber-700 border-amber-200';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-primary">
            {isHRorSuper ? 'Leave & Availability Management' : 'My Leaves'}
          </h1>
          <p className="text-sm text-muted mt-1">
            {isHRorSuper
              ? 'Manage staff leave requests. Installation persons on leave are automatically excluded from assignment dropdowns on those dates.'
              : 'Apply for leave — dates marked as leave will automatically exclude you from new installation assignments.'}
          </p>
        </div>

        <div className="flex items-center gap-2 bg-card border border-border rounded-lg p-1">
          {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                statusFilter === status
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              {status === 'ALL' ? 'All' : status}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Apply / Record Leave Form */}
        <div className="bg-card p-6 rounded-2xl border border-border shadow-sm h-fit">
          <h2 className="text-xl font-semibold mb-4 text-foreground flex items-center gap-2">
            <CalendarOff className="w-5 h-5 text-primary" />
            {isHRorSuper ? 'Record / Approve Leave' : 'Apply for Leave'}
          </h2>
          <form onSubmit={handleApplyLeave} className="space-y-4">
            {isHRorSuper && (
              <div>
                <label className="block text-sm font-medium text-muted mb-1">Staff Member</label>
                <SelectInput
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  required
                >
                  <option value="">Select staff...</option>
                  {staff.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.role}{u.shop && u.shop !== 'Both' ? ` - ${u.shop}` : ''})
                    </option>
                  ))}
                </SelectInput>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-muted mb-1">From Date</label>
                <DateInput
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    if (!endDate || endDate < e.target.value) setEndDate(e.target.value);
                  }}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-muted mb-1">To Date</label>
                <DateInput
                  value={endDate || startDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-muted mb-1">Reason</label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Personal leave, medical, family function..."
                className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary/20 text-foreground resize-none h-24 text-sm"
                required
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !startDate}
              className="w-full bg-primary text-primary-foreground flex items-center justify-center gap-2 py-2.5 rounded-lg hover:bg-primary/90 transition-colors font-medium text-sm disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              {submitting ? 'Submitting...' : isHRorSuper ? 'Add Approved Leave' : 'Submit Leave Request'}
            </button>
          </form>
        </div>

        {/* Leave Requests List */}
        <div className="lg:col-span-2 bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-secondary/50 border-b border-border text-sm text-foreground">
                  <th className="p-4 font-semibold">Staff</th>
                  <th className="p-4 font-semibold">Dates</th>
                  <th className="p-4 font-semibold">Reason</th>
                  <th className="p-4 font-semibold">Status</th>
                  <th className="p-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-muted">
                      Loading leave records...
                    </td>
                  </tr>
                ) : visibleLeaves.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-muted">
                      No leave records found.
                    </td>
                  </tr>
                ) : (
                  visibleLeaves.map((leave) => (
                    <tr key={leave.id} className="border-b border-border last:border-0 hover:bg-secondary/20 transition-colors">
                      <td className="p-4">
                        <div className="font-medium text-foreground">{leave.userName}</div>
                        <div className="text-xs text-muted">{leave.userRole || 'Staff'}</div>
                      </td>
                      <td className="p-4 text-foreground whitespace-nowrap">
                        {leave.startDate === leave.endDate
                          ? leave.startDate
                          : `${leave.startDate} to ${leave.endDate}`}
                      </td>
                      <td className="p-4 text-muted max-w-xs">{leave.reason || '-'}</td>
                      <td className="p-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getBadgeStyle(
                            leave.status
                          )}`}
                        >
                          {leave.status === 'PENDING' && <Clock className="w-3 h-3" />}
                          {leave.status === 'APPROVED' && <CheckCircle2 className="w-3 h-3" />}
                          {leave.status === 'REJECTED' && <XCircle className="w-3 h-3" />}
                          {leave.status}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex justify-end gap-1.5">
                          {isHRorSuper && leave.status !== 'APPROVED' && (
                            <button
                              onClick={() => handleReview(leave.id, 'APPROVED')}
                              className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-md transition-colors"
                              title="Approve Leave"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}
                          {isHRorSuper && leave.status !== 'REJECTED' && (
                            <button
                              onClick={() => handleReview(leave.id, 'REJECTED')}
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded-md transition-colors"
                              title="Reject Leave"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          )}
                          {(isHRorSuper || leave.status === 'PENDING') && (
                            <button
                              onClick={() => handleDelete(leave.id)}
                              className="p-1.5 text-muted hover:text-destructive rounded-md hover:bg-destructive/10 transition-colors"
                              title="Delete Leave"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
