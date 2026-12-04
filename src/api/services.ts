import type {
  Customer,
  CustomerStatus,
  User,
  PublicService,
  Project,
  ProjectStatus,
  Task,
  TaskStatus,
  Quotation,
  QuotationStatus,
  Order,
  OrderStatus,
  ProductionJob,
  ProductionStage,
  Installation,
  InstallationStatus,
  InventoryItem,
  Payment,
  PaymentStatus,
  CalendarEvent,
  PortalData,
  LeaveRequest,
  LeaveStatus,
  ShopName,
  SelectionImage,
  ProjectFullData,
  ProjectMeasurement,
  ProjectTimelineLog,
} from './db';
import { filterByShopScope, getDefaultShopForCreation, getStoredUser } from '../lib/auth';

// Use Render backend in production, fallback to localhost for local development
const API_URL = import.meta.env.PROD
  ? 'https://interior-crm-g0k5.onrender.com/api'
  : 'http://localhost:5000/api';

const fetchAPI = async (endpoint: string, options: RequestInit = {}) => {
  const res = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!res.ok) {
    let errorMessage = `API Error: ${res.statusText}`;
    try {
      const errorData = await res.json();
      if (errorData.error) {
        errorMessage = errorData.error;
      }
    } catch {
      // Ignore JSON parse errors for non-JSON error responses
    }
    throw new Error(errorMessage);
  }

  return res.json();
};

export const getPublicServices = async (): Promise<PublicService[]> => fetchAPI('/public-services');
export const addPublicService = async (service: Omit<PublicService, 'id'>): Promise<PublicService> =>
  fetchAPI('/public-services', { method: 'POST', body: JSON.stringify(service) });
export const deletePublicService = async (id: string): Promise<void> =>
  fetchAPI(`/public-services/${id}`, { method: 'DELETE' });

export const getUsers = async (): Promise<User[]> => fetchAPI('/users');
export const addUser = async (user: Omit<User, 'id'>): Promise<User> =>
  fetchAPI('/users', { method: 'POST', body: JSON.stringify(user) });
export const updateUser = async (id: string, updates: Partial<User>): Promise<User> =>
  fetchAPI(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(updates) });
export const deleteUser = async (id: string): Promise<void> =>
  fetchAPI(`/users/${id}`, { method: 'DELETE' });

export const loginUser = async (credentials: { email: string; password: string }) => {
  return fetchAPI('/login', { method: 'POST', body: JSON.stringify(credentials) });
};

// Customers
export const getCustomers = async (opts?: { skipShopFilter?: boolean }): Promise<Customer[]> => {
  const data: Customer[] = await fetchAPI('/customers');
  return opts?.skipShopFilter ? data : filterByShopScope(data);
};
export const getCustomerById = async (id: string): Promise<Customer | undefined> => fetchAPI(`/customers/${id}`);
export const updateCustomerStatus = async (id: string, newStatus: CustomerStatus): Promise<Customer | undefined> =>
  fetchAPI(`/customers/${id}`, { method: 'PATCH', body: JSON.stringify({ status: newStatus }) });
export const updateCustomerDetails = async (id: string, updates: Partial<Customer>): Promise<Customer | undefined> =>
  fetchAPI(`/customers/${id}`, { method: 'PATCH', body: JSON.stringify(updates) });
export const addCustomer = async (customer: Omit<Customer, 'id' | 'dateAdded'>): Promise<Customer> => {
  return fetchAPI('/customers', {
    method: 'POST',
    body: JSON.stringify({
      ...customer,
      shop: customer.shop || getDefaultShopForCreation(),
      dateAdded: new Date().toISOString().split('T')[0],
    }),
  });
};

// Projects
export const getProjects = async (opts?: { skipShopFilter?: boolean }): Promise<Project[]> => {
  const data: Project[] = await fetchAPI('/projects');
  return opts?.skipShopFilter ? data : filterByShopScope(data);
};
export const getProjectById = async (id: string): Promise<Project | undefined> => fetchAPI(`/projects/${id}`);
export const updateProjectStatus = async (id: string, status: ProjectStatus): Promise<void> => {
  await fetchAPI(`/projects/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status, progress: status === 'Installation' ? 100 : undefined }),
  });
};
export const updateProjectDetails = async (id: string, updates: Partial<Project>): Promise<Project> => {
  return fetchAPI(`/projects/${id}`, { method: 'PATCH', body: JSON.stringify(updates) });
};
export const addProject = async (project: Omit<Project, 'id' | 'progress'>): Promise<Project> => {
  return fetchAPI('/projects', {
    method: 'POST',
    body: JSON.stringify({
      ...project,
      shop: project.shop || getDefaultShopForCreation(),
      progress: 0,
    }),
  });
};

export const getProjectFullDetails = async (id: string): Promise<ProjectFullData> => {
  try {
    return await fetchAPI(`/projects/${id}/full`);
  } catch {
    const project = await getProjectById(id);
    if (!project) throw new Error('Project not found');

    const [customers, quotations, orders, productionJobs, installations, payments, tasks, calendarEvents] =
      await Promise.all([
        getCustomers({ skipShopFilter: true }).catch(() => [] as Customer[]),
        getQuotations({ skipShopFilter: true }).catch(() => [] as Quotation[]),
        getOrders({ skipShopFilter: true }).catch(() => [] as Order[]),
        getProductionJobs({ skipShopFilter: true }).catch(() => [] as ProductionJob[]),
        getInstallations({ skipShopFilter: true }).catch(() => [] as Installation[]),
        getPayments({ skipShopFilter: true }).catch(() => [] as Payment[]),
        getTasks().catch(() => [] as Task[]),
        getCalendarEvents().catch(() => [] as CalendarEvent[]),
      ]);

    const customer = customers.find((c) => c.name === project.customerName) || null;
    return {
      project,
      customer,
      quotations: quotations.filter((q) => q.projectId === id),
      orders: orders.filter((o) => o.projectId === id),
      productionJobs: productionJobs.filter((j) => j.projectId === id),
      installations: installations.filter((i) => i.projectId === id),
      payments: payments.filter((p) => p.projectId === id),
      tasks: tasks.filter((t) => t.projectId === id),
      calendarEvents: calendarEvents.filter((e) => e.projectId === id),
    };
  }
};

export const addProjectLog = async (
  projectId: string,
  payload: { type: ProjectTimelineLog['type']; content: string; actorName?: string }
): Promise<ProjectTimelineLog> => {
  return fetchAPI(`/projects/${projectId}/logs`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
};

export const addProjectMeasurement = async (
  projectId: string,
  payload: {
    room: string;
    dimensions?: string;
    mountType?: string;
    quantity?: string;
    details: string;
    recordedBy?: string;
  }
): Promise<ProjectMeasurement> => {
  return fetchAPI(`/projects/${projectId}/measurements`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
};

export const deleteProjectMeasurement = async (
  projectId: string,
  measurementId: string
): Promise<void> => {
  await fetchAPI(`/projects/${projectId}/measurements/${measurementId}`, { method: 'DELETE' });
};

// Sales Walk-In Enquiry (creates customer & enquiry project with showroom material selections & images)
export const createSalesEnquiry = async (payload: {
  customerName: string;
  customerPhone: string;
  customerAddress?: string;
  shop: ShopName;
  category: string;
  projectName?: string;
  budget?: number;
  materialCode?: string;
  selectionNotes?: string;
  selectionImages: SelectionImage[];
  salesPersonName?: string;
}): Promise<{ customer: Customer; project: Project }> => {
  try {
    return await fetchAPI('/sales-enquiry', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  } catch {
    const customer = await addCustomer({
      name: payload.customerName,
      phone: payload.customerPhone,
      address: payload.customerAddress || '',
      service: payload.category,
      category: payload.category,
      shop: payload.shop,
      salesPersonName: payload.salesPersonName,
      status: 'Enquiry',
      fabricDetails: payload.selectionNotes,
      materialCode: payload.materialCode,
      selectionImages: payload.selectionImages,
      notes: [
        payload.materialCode ? `Material Code: ${payload.materialCode}` : null,
        payload.selectionNotes ? `Walk-in Notes: ${payload.selectionNotes}` : null,
        payload.salesPersonName ? `Attended by: ${payload.salesPersonName}` : null,
      ]
        .filter(Boolean)
        .join('\n'),
    });

    const project = await addProject({
      projectName: payload.projectName || `${payload.category} - ${payload.customerName}`,
      customerName: payload.customerName,
      customerPhone: payload.customerPhone,
      customerAddress: payload.customerAddress || '',
      shop: payload.shop,
      salesPersonName: payload.salesPersonName,
      category: payload.category,
      budget: Number(payload.budget) || 0,
      status: 'Enquiry',
      startDate: new Date().toISOString().split('T')[0],
      endDate: 'TBD',
      materialCode: payload.materialCode,
      selectionNotes: payload.selectionNotes,
      selectionImages: payload.selectionImages,
    });

    return { customer, project };
  }
};

// Tasks
export const getTasks = async (): Promise<Task[]> => {
  const data: Task[] = await fetchAPI('/tasks');
  return filterByShopScope(data);
};
export const getTaskById = async (id: string): Promise<Task | undefined> => fetchAPI(`/tasks/${id}`);
export const updateTaskStatus = async (id: string, status: TaskStatus): Promise<void> => {
  await fetchAPI(`/tasks/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
};
export const addTask = async (task: Omit<Task, 'id'>): Promise<void> => {
  await fetchAPI('/tasks', {
    method: 'POST',
    body: JSON.stringify({ ...task, shop: task.shop || getDefaultShopForCreation() }),
  });
};

// Quotations
export const getQuotations = async (opts?: { skipShopFilter?: boolean }): Promise<Quotation[]> => {
  const data: Quotation[] = await fetchAPI('/quotations');
  return opts?.skipShopFilter ? data : filterByShopScope(data);
};
export const getQuotationById = async (id: string): Promise<Quotation | undefined> => fetchAPI(`/quotations/${id}`);
export const addQuotation = async (quotation: Omit<Quotation, 'id'>): Promise<void> => {
  await fetchAPI('/quotations', {
    method: 'POST',
    body: JSON.stringify({ ...quotation, shop: quotation.shop || getDefaultShopForCreation() }),
  });
};
export const updateQuotation = async (id: string, updates: Partial<Quotation>): Promise<void> => {
  await fetchAPI(`/quotations/${id}`, { method: 'PATCH', body: JSON.stringify(updates) });
};
export const updateQuotationStatus = async (id: string, status: QuotationStatus): Promise<void> => {
  await fetchAPI(`/quotations/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
};

// Orders
export const getOrders = async (opts?: { skipShopFilter?: boolean }): Promise<Order[]> => {
  const data: Order[] = await fetchAPI('/orders');
  return opts?.skipShopFilter ? data : filterByShopScope(data);
};
export const addOrder = async (order: Omit<Order, 'id'>): Promise<void> => {
  await fetchAPI('/orders', {
    method: 'POST',
    body: JSON.stringify({ ...order, shop: order.shop || getDefaultShopForCreation() }),
  });
};
export const updateOrderStatus = async (id: string, status: OrderStatus): Promise<void> => {
  await fetchAPI(`/orders/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
};

// Production
export const getProductionJobs = async (opts?: { skipShopFilter?: boolean }): Promise<ProductionJob[]> => {
  const data: ProductionJob[] = await fetchAPI('/production');
  return opts?.skipShopFilter ? data : filterByShopScope(data);
};
export const updateProductionStage = async (id: string, stage: ProductionStage): Promise<void> => {
  await fetchAPI(`/production/${id}`, { method: 'PATCH', body: JSON.stringify({ stage }) });
};

// Installations
export const getInstallations = async (opts?: { skipShopFilter?: boolean }): Promise<Installation[]> => {
  const data: Installation[] = await fetchAPI('/installations');
  const currentUser = getStoredUser();
  // Installation persons work across both Weaves & CFC
  if (opts?.skipShopFilter || currentUser?.role === 'Installation') {
    return data;
  }
  // Ensure every installation resolves shop from its linked project if shop wasn't explicitly set
  const needsProjectLookup = data.some((i) => !i.shop && i.projectId);
  if (needsProjectLookup) {
    const allProjects: Project[] = await fetchAPI('/projects').catch(() => []);
    const projShopMap = new Map(allProjects.map((p) => [p.id, p.shop]));
    const enriched = data.map((i) => ({
      ...i,
      shop: i.shop || projShopMap.get(i.projectId) || 'Weaves',
    }));
    return filterByShopScope(enriched);
  }
  return filterByShopScope(data);
};
export const addInstallation = async (installation: Omit<Installation, 'id'>): Promise<Installation> => {
  return fetchAPI('/installations', {
    method: 'POST',
    body: JSON.stringify({ ...installation, shop: installation.shop || getDefaultShopForCreation() }),
  });
};
export const updateInstallation = async (id: string, updates: Partial<Installation>): Promise<Installation> => {
  return fetchAPI(`/installations/${id}`, { method: 'PATCH', body: JSON.stringify(updates) });
};
export const updateInstallationStatus = async (id: string, status: InstallationStatus): Promise<void> => {
  await fetchAPI(`/installations/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
};

export const getAvailableInstallers = async (
  dateStr: string
): Promise<{ availableInstallers: User[]; onLeaveIds: string[] }> => {
  const targetDate = (dateStr || '').split('T')[0];
  try {
    return await fetchAPI(`/installations/available-installers?date=${encodeURIComponent(targetDate)}`);
  } catch {
    const [users, leaves] = await Promise.all([getUsers(), getLeaves().catch(() => [] as LeaveRequest[])]);
    const installers = users.filter((u) => u.role === 'Installation');
    if (!targetDate) {
      return { availableInstallers: installers, onLeaveIds: [] };
    }
    const onLeaveIds = leaves
      .filter((l) => l.status !== 'REJECTED' && l.startDate <= targetDate && l.endDate >= targetDate)
      .map((l) => l.userId);
    const onLeaveSet = new Set(onLeaveIds);
    return {
      availableInstallers: installers.filter((u) => !onLeaveSet.has(u.id)),
      onLeaveIds,
    };
  }
};

// Leaves (HR & Installation Staff Leave Management)
export const getLeaves = async (): Promise<LeaveRequest[]> => fetchAPI('/leaves');
export const addLeave = async (leave: Omit<LeaveRequest, 'id'>): Promise<LeaveRequest> =>
  fetchAPI('/leaves', { method: 'POST', body: JSON.stringify(leave) });
export const updateLeaveStatus = async (
  id: string,
  status: LeaveStatus,
  reviewedBy?: string
): Promise<LeaveRequest> =>
  fetchAPI(`/leaves/${id}`, { method: 'PATCH', body: JSON.stringify({ status, reviewedBy }) });
export const deleteLeave = async (id: string): Promise<void> =>
  fetchAPI(`/leaves/${id}`, { method: 'DELETE' });

// Inventory
export const getInventory = async (): Promise<InventoryItem[]> => fetchAPI('/inventory');
export const addInventoryItem = async (item: Omit<InventoryItem, 'id'>): Promise<void> => {
  await fetchAPI('/inventory', { method: 'POST', body: JSON.stringify(item) });
};

// Payments
export const getPayments = async (opts?: { skipShopFilter?: boolean }): Promise<Payment[]> => {
  const data: Payment[] = await fetchAPI('/payments');
  return opts?.skipShopFilter ? data : filterByShopScope(data);
};
export const addPayment = async (payment: Omit<Payment, 'id'>): Promise<Payment> =>
  fetchAPI('/payments', {
    method: 'POST',
    body: JSON.stringify({ ...payment, shop: payment.shop || getDefaultShopForCreation() }),
  });
export const updatePaymentStatus = async (id: string, status: PaymentStatus): Promise<Payment> =>
  fetchAPI(`/payments/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
export const deletePayment = async (id: string): Promise<void> =>
  fetchAPI(`/payments/${id}`, { method: 'DELETE' });

// Calendar
export const getCalendarEvents = async (): Promise<CalendarEvent[]> => {
  const data: CalendarEvent[] = await fetchAPI('/calendar');
  const currentUser = getStoredUser();
  if (currentUser?.role === 'Installation' || currentUser?.role === 'HR') {
    return data;
  }
  return filterByShopScope(data);
};
export const addCalendarEvent = async (event: Omit<CalendarEvent, 'id'>): Promise<CalendarEvent> =>
  fetchAPI('/calendar', {
    method: 'POST',
    body: JSON.stringify({ ...event, shop: event.shop || getDefaultShopForCreation() }),
  });
export const updateCalendarEvent = async (id: string, event: Partial<CalendarEvent>): Promise<CalendarEvent> =>
  fetchAPI(`/calendar/${id}`, { method: 'PATCH', body: JSON.stringify(event) });
export const deleteCalendarEvent = async (id: string): Promise<void> =>
  fetchAPI(`/calendar/${id}`, { method: 'DELETE' });

const DEFAULT_STUDIO = {
  name: 'AuraDesign',
  phone: '+91 98765 43210',
  email: 'hello@auradesign.in',
  address: 'MG Road, Ernakulam, Kerala 682016',
};

export const getPortalProject = async (id: string): Promise<PortalData> => {
  try {
    const data: PortalData = await fetchAPI(`/portal/${id}`);
    // If backend hasn't redeployed yet and filtered out DRAFT quotes, top up from /quotations
    if (!data.quotations || data.quotations.length === 0) {
      const allQuotes = await getQuotations({ skipShopFilter: true }).catch(() => [] as Quotation[]);
      const matchedQuotes = allQuotes.filter(
        (q) => q.projectId === id || (q.projectName === data.project.projectName && q.customerName === data.project.customerName)
      );
      if (matchedQuotes.length > 0) {
        data.quotations = matchedQuotes;
      }
    }
    return data;
  } catch {
    const project = await getProjectById(id);
    if (!project) {
      throw new Error('Project not found');
    }
    const [customers, quotations, orders, productionJobs, installations, payments] = await Promise.all([
      getCustomers({ skipShopFilter: true }).catch(() => [] as Customer[]),
      getQuotations({ skipShopFilter: true }).catch(() => [] as Quotation[]),
      getOrders({ skipShopFilter: true }).catch(() => [] as Order[]),
      getProductionJobs({ skipShopFilter: true }).catch(() => [] as ProductionJob[]),
      getInstallations({ skipShopFilter: true }).catch(() => [] as Installation[]),
      getPayments({ skipShopFilter: true }).catch(() => [] as Payment[]),
    ]);
    const matchedCustomer = customers.find((c) => c.name === project.customerName);
    const mergedProject: Project = {
      ...project,
      selectionImages:
        project.selectionImages && project.selectionImages.length > 0
          ? project.selectionImages
          : matchedCustomer?.selectionImages || [],
      materialCode: project.materialCode || matchedCustomer?.materialCode,
      selectionNotes: project.selectionNotes || matchedCustomer?.fabricDetails,
    };
    return {
      project: mergedProject,
      customer: matchedCustomer
        ? {
            name: matchedCustomer.name,
            phone: matchedCustomer.phone,
            address: matchedCustomer.address,
            service: matchedCustomer.service,
          }
        : { name: project.customerName, service: project.category },
      studio: DEFAULT_STUDIO,
      quotations: quotations.filter(
        (q) => q.projectId === id || (q.projectName === project.projectName && q.customerName === project.customerName)
      ),
      orders: orders.filter((o) => o.projectId === id),
      productionJobs: productionJobs.filter((j) => j.projectId === id),
      installations: installations.filter((i) => i.projectId === id),
      payments: payments.filter((p) => p.projectId === id),
    };
  }
};

export const approvePortalQuotation = async (projectId: string, quoteId: string): Promise<void> => {
  try {
    await fetchAPI(`/portal/${projectId}/quotations/${quoteId}/approve`, { method: 'PATCH' });
  } catch {
    await updateQuotationStatus(quoteId, 'APPROVED');
  }
};
