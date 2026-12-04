require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

// Import Models
const Customer = require('./models/Customer');
const User = require('./models/User');
const Project = require('./models/Project');
const Task = require('./models/Task');
const Quotation = require('./models/Quotation');
const Order = require('./models/Order');
const ProductionJob = require('./models/ProductionJob');
const Installation = require('./models/Installation');
const InventoryItem = require('./models/InventoryItem');
const Payment = require('./models/Payment');
const PublicService = require('./models/PublicService');
const CalendarEvent = require('./models/CalendarEvent');
const Leave = require('./models/Leave');

const app = express();
app.use(cors());
app.use(express.json({ limit: '15mb' }));

if (process.env.MONGODB_URI) {
  mongoose.connect(process.env.MONGODB_URI)
  .then(async () => {
    console.log('MongoDB connected');
    // Seed default admin if none exists
    const adminCount = await User.countDocuments({ role: 'Superadmin' });
    if (adminCount === 0) {
      await User.create({
        name: 'Super Admin',
        email: 'admin@example.com',
        password: 'admin',
        role: 'Superadmin',
        shop: 'Both'
      });
      console.log('Default super admin created (admin@example.com / admin)');
    }
  })
  .catch(err => console.error('MongoDB connection error:', err));
} else {
  console.error('CRITICAL: MONGODB_URI environment variable is missing!');
}

// Root Health Check Route
app.get('/', (req, res) => {
  res.send('Interior CRM API is running!');
});

// Auth Route
app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // Find user (in a real app, hash passwords!)
    const user = await User.findOne({ email: email.trim().toLowerCase() }) || await User.findOne({ email: email.trim() });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (user.password !== password) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const allowedRoles = ['Superadmin', 'Admin', 'HR', 'Sales', 'Measurement', 'Installation', 'Manager', 'Staff'];
    if (!allowedRoles.includes(user.role)) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    res.json({
      message: 'Login successful',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        shop: user.shop || (user.role === 'Admin' || user.role === 'Sales' ? 'Weaves' : 'Both'),
        phone: user.phone || ''
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Helper to append chronological timeline events onto a Project
async function pushProjectTimeline(projectId, { type = 'SYSTEM_EVENT', title = '', content, actorName = 'System' }) {
  if (!projectId || !content) return;
  try {
    await Project.findByIdAndUpdate(projectId, {
      $push: {
        timelineLogs: {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          type,
          title,
          content,
          actorName,
          createdAt: new Date()
        }
      }
    });
  } catch (err) {
    console.error('Failed to push project timeline log:', err.message);
  }
}

// Generic Routes Factory
const createRoutes = (Model, path) => {
  // GET all (supports optional ?shop=Weaves or ?shop=CFC filter)
  app.get(path, async (req, res) => {
    try {
      const filter = {};
      if (req.query.shop && ['Weaves', 'CFC'].includes(req.query.shop)) {
        filter.shop = req.query.shop;
      }
      const items = await Model.find(filter).sort({ createdAt: -1 });
      res.json(items);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET by id
  app.get(`${path}/:id`, async (req, res) => {
    try {
      const item = await Model.findById(req.params.id);
      if (!item) return res.status(404).json({ error: 'Not found' });
      res.json(item);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST create
  app.post(path, async (req, res) => {
    try {
      const payload = { ...req.body };

      // Enforce unique normalized email and single Superadmin rule
      if (path === '/api/users') {
        if (payload.role === 'Superadmin') {
          const existingSuperadmin = await User.findOne({ role: 'Superadmin' });
          if (existingSuperadmin) {
            return res.status(400).json({ error: 'Only one Superadmin account is allowed.' });
          }
        }
        if (payload.email) {
          const normalizedEmail = payload.email.trim().toLowerCase();
          payload.email = normalizedEmail;
          const existing = await User.findOne({ email: normalizedEmail });
          if (existing) {
            return res.status(409).json({ error: 'A staff account with this email already exists.' });
          }
        }
      }

      // Auto-sync installation assignees, customer phone & address
      if (path === '/api/installations') {
        if (Array.isArray(payload.assignees) && payload.assignees.length > 0) {
          payload.assigneeName = payload.assignees.map(a => a.name).join(', ');
          payload.teamLead = payload.assignees[0]?.name || payload.teamLead || '';
        }
        if (payload.projectId && (!payload.shop || !payload.customerPhone || !payload.address)) {
          const proj = await Project.findById(payload.projectId);
          const cust = await Customer.findOne({ name: payload.customerName || proj?.customerName });
          if (proj && !payload.shop) payload.shop = proj.shop || 'Weaves';
          if (!payload.customerPhone) payload.customerPhone = proj?.customerPhone || cust?.phone || '';
          if (!payload.address) payload.address = proj?.customerAddress || cust?.address || '';
        }
      }

      const newItem = new Model(payload);
      const saved = await newItem.save();

      // Log creation events to project timeline
      if (path === '/api/projects') {
        await pushProjectTimeline(saved._id.toString(), {
          type: 'SYSTEM_EVENT',
          title: 'Project Enquiry Created',
          content: `Project "${saved.projectName}" created in ${saved.status || 'Enquiry'} stage (${saved.shop || 'Weaves'}).`,
          actorName: saved.salesPersonName || 'System'
        });
      } else if (path === '/api/quotations' && saved.projectId) {
        await pushProjectTimeline(saved.projectId, {
          type: 'QUOTATION',
          title: 'Quotation Created',
          content: `Quotation generated (${saved.status}) for ₹${Number(saved.total || 0).toLocaleString('en-IN')}.`,
          actorName: 'Estimator'
        });
      } else if (path === '/api/orders' && saved.projectId) {
        await pushProjectTimeline(saved.projectId, {
          type: 'SYSTEM_EVENT',
          title: 'Purchase Order Placed',
          content: `PO ${saved.poNumber || ''} created for ${saved.vendor || 'Vendor'} (₹${Number(saved.amount || 0).toLocaleString('en-IN')}).`,
          actorName: 'Operations'
        });
      } else if (path === '/api/installations' && saved.projectId) {
        const who = saved.assigneeName ? `Assigned to ${saved.assigneeName}` : 'Unassigned';
        await pushProjectTimeline(saved.projectId, {
          type: 'INSTALLATION',
          title: 'Installation Scheduled',
          content: `Scheduled for ${saved.scheduledDate || 'TBD'} (${who}).`,
          actorName: 'Admin'
        });
      } else if (path === '/api/payments' && saved.projectId) {
        await pushProjectTimeline(saved.projectId, {
          type: 'PAYMENT',
          title: 'Payment Milestone Added',
          content: `${saved.type || 'ADVANCE'} payment of ₹${Number(saved.amount || 0).toLocaleString('en-IN')} (${saved.status || 'PENDING'}).`,
          actorName: 'Accounts'
        });
      } else if (path === '/api/tasks' && saved.projectId) {
        const who = saved.assigneeName ? `assigned to ${saved.assigneeName}` : 'currently unassigned';
        await pushProjectTimeline(saved.projectId, {
          type: 'TASK',
          title: 'Task Created',
          content: `Task "${saved.title}" (${saved.priority || 'MEDIUM'}) ${who}.`,
          actorName: 'Team'
        });
      }

      res.status(201).json(saved);
    } catch (err) {
      if (err.code === 11000) {
        return res.status(409).json({ error: 'A staff account with this email already exists.' });
      }
      res.status(400).json({ error: err.message });
    }
  });

  // PUT update
  app.put(`${path}/:id`, async (req, res) => {
    try {
      const updated = await Model.findByIdAndUpdate(req.params.id, req.body, { new: true });
      if (!updated) return res.status(404).json({ error: 'Not found' });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // PATCH partial update
  app.patch(`${path}/:id`, async (req, res) => {
    try {
      const oldDoc = await Model.findById(req.params.id);
      if (!oldDoc) return res.status(404).json({ error: 'Not found' });

      const patchBody = { ...req.body };

      // Keep installation assigneeName / teamLead synced with assignees array
      if (path === '/api/installations') {
        if (Array.isArray(patchBody.assignees)) {
          patchBody.assigneeName = patchBody.assignees.map(a => a.name).join(', ');
          patchBody.teamLead = patchBody.assignees[0]?.name || patchBody.teamLead || '';
        }
        if (patchBody.status === 'COMPLETED' && !patchBody.completedAt) {
          patchBody.completedAt = new Date().toISOString();
        }
      }

      const updated = await Model.findByIdAndUpdate(req.params.id, patchBody, { new: true });
      if (!updated) return res.status(404).json({ error: 'Not found' });

      // Sync customer/project address when updated by installation person or admin
      if (path === '/api/installations' && patchBody.address !== undefined) {
        if (updated.customerName) {
          await Customer.findOneAndUpdate(
            { name: updated.customerName },
            { address: patchBody.address }
          );
        }
        if (updated.projectId) {
          await Project.findByIdAndUpdate(updated.projectId, {
            customerAddress: patchBody.address
          });
          if (oldDoc.address !== updated.address && updated.address) {
            await pushProjectTimeline(updated.projectId, {
              type: 'INSTALLATION',
              title: 'Site Address Updated',
              content: `Customer site address updated to: ${updated.address}`,
              actorName: updated.assigneeName || 'Installation Team'
            });
          }
        }
      }

      if (path === '/api/installations') {
        if (patchBody.assignees !== undefined && oldDoc.assigneeName !== updated.assigneeName && updated.projectId) {
          await pushProjectTimeline(updated.projectId, {
            type: 'ASSIGNMENT',
            title: 'Installation Team Updated',
            content: updated.assigneeName
              ? `Installation assigned to: ${updated.assigneeName}`
              : 'Installation assignment cleared (Unassigned).',
            actorName: 'Admin'
          });
        }
        if (oldDoc.status !== updated.status && updated.projectId) {
          await pushProjectTimeline(updated.projectId, {
            type: 'INSTALLATION',
            title: `Installation ${updated.status.replace(/_/g, ' ')}`,
            content:
              updated.status === 'PENDING' && updated.pendingNotes
                ? `Marked PENDING: ${updated.pendingNotes}`
                : `Installation status changed from ${oldDoc.status} to ${updated.status}.`,
            actorName: updated.assigneeName || 'Installation Team'
          });
        }
        if (Array.isArray(patchBody.checklist) && updated.projectId) {
          const total = patchBody.checklist.length;
          const done = patchBody.checklist.filter(c => c.status === 'COMPLETED').length;
          const prevDone = (oldDoc.checklist || []).filter(c => c.status === 'COMPLETED').length;
          if (done !== prevDone) {
            await pushProjectTimeline(updated.projectId, {
              type: 'INSTALLATION',
              title: 'Installation Step Progress',
              content: `${done}/${total} installation work steps marked completed.`,
              actorName: updated.assigneeName || 'Installation Team'
            });
          }
        }
        if (Array.isArray(patchBody.siteImages) && patchBody.siteImages.length > (oldDoc.siteImages?.length || 0) && updated.projectId) {
          await pushProjectTimeline(updated.projectId, {
            type: 'INSTALLATION',
            title: 'Installation Site Photo Uploaded',
            content: `Uploaded ${patchBody.siteImages.length - (oldDoc.siteImages?.length || 0)} site photo(s) (${updated.status}).`,
            actorName: updated.assigneeName || 'Installation Team'
          });
        }
      }

      // BUSINESS LOGIC PIPELINE
      if (path === '/api/quotations' && oldDoc.status !== updated.status && updated.projectId) {
        await pushProjectTimeline(updated.projectId, {
          type: 'QUOTATION',
          title: `Quotation ${updated.status}`,
          content: `Estimate (₹${Number(updated.total || 0).toLocaleString('en-IN')}) marked ${updated.status}.`,
          actorName: updated.status === 'APPROVED' ? updated.customerName || 'Client' : 'Team'
        });
      }

      if (path === '/api/quotations' && oldDoc.status !== 'SENT' && updated.status === 'SENT') {
        const project = await Project.findById(updated.projectId);
        if (project && (project.status === 'Enquiry' || project.status === 'Measurement')) {
          await Project.findByIdAndUpdate(updated.projectId, { status: 'Estimate' });
          if (updated.customerName) {
            await Customer.findOneAndUpdate({ name: updated.customerName }, { status: 'Estimate' });
          }
          await pushProjectTimeline(updated.projectId, {
            type: 'STAGE_CHANGE',
            title: 'Stage Moved to Estimate',
            content: `Project automatically advanced from ${project.status} to Estimate after quotation sent.`,
            actorName: 'System'
          });
        }
      }

      if (path === '/api/quotations' && oldDoc.status !== 'APPROVED' && updated.status === 'APPROVED') {
        const po = await Order.create({
          poNumber: `PO-${Date.now().toString().slice(-6)}`,
          projectId: updated.projectId,
          projectName: updated.projectName,
          shop: updated.shop || 'Weaves',
          customerName: updated.customerName,
          itemsCount: updated.items ? updated.items.length : 1,
          vendor: 'Pending Assignment',
          date: new Date().toISOString().split('T')[0],
          amount: updated.total * 0.4,
          status: 'PROCESSING',
          expectedDelivery: new Date(Date.now() + 7*24*60*60*1000).toISOString().split('T')[0]
        });
        await pushProjectTimeline(updated.projectId, {
          type: 'SYSTEM_EVENT',
          title: 'Draft Purchase Order Created',
          content: `Auto-generated Purchase Order ${po.poNumber} upon estimate approval.`,
          actorName: 'System'
        });
      }

      if (path === '/api/projects') {
        if (oldDoc.status !== updated.status) {
          if (updated.customerName) {
            await Customer.findOneAndUpdate(
              { name: updated.customerName },
              { status: updated.status }
            );
          }
          await pushProjectTimeline(updated._id.toString(), {
            type: 'STAGE_CHANGE',
            title: `Stage Changed: ${updated.status}`,
            content: `Project moved from ${oldDoc.status} to ${updated.status}.`,
            actorName: 'Admin'
          });
        }
        if (patchBody.assignedTo !== undefined && oldDoc.assignedTo !== updated.assignedTo) {
          await pushProjectTimeline(updated._id.toString(), {
            type: 'ASSIGNMENT',
            title: 'Project Coordinator Updated',
            content: updated.assignedTo
              ? `Project assigned to ${updated.assignedTo}.`
              : 'Project coordinator unassigned.',
            actorName: 'Superadmin'
          });
        }
        if (patchBody.measurementAssignee !== undefined && oldDoc.measurementAssignee !== updated.measurementAssignee) {
          await pushProjectTimeline(updated._id.toString(), {
            type: 'ASSIGNMENT',
            title: 'Measurement Team Assigned',
            content: updated.measurementAssignee
              ? `Measurement assigned to ${updated.measurementAssignee}.`
              : 'Measurement assignee cleared.',
            actorName: 'Admin'
          });
        }
        if (patchBody.customerAddress !== undefined && oldDoc.customerAddress !== updated.customerAddress && updated.customerName) {
          await Customer.findOneAndUpdate(
            { name: updated.customerName },
            { address: updated.customerAddress }
          );
          await pushProjectTimeline(updated._id.toString(), {
            type: 'MEASUREMENT',
            title: 'Site Address Updated',
            content: `Address updated to: ${updated.customerAddress}`,
            actorName: updated.measurementAssignee || 'Measurement Team'
          });
        }
        if (Array.isArray(patchBody.measurementImages) && patchBody.measurementImages.length > (oldDoc.measurementImages?.length || 0)) {
          const addedCount = patchBody.measurementImages.length - (oldDoc.measurementImages?.length || 0);
          await pushProjectTimeline(updated._id.toString(), {
            type: 'MEASUREMENT',
            title: 'Measurement Sheet Photo Uploaded',
            content: `Uploaded ${addedCount} measurement sheet photo(s).`,
            actorName: updated.measurementAssignee || 'Measurement Team'
          });
        }
        if (patchBody.measurementNotes !== undefined && patchBody.measurementNotes !== oldDoc.measurementNotes) {
          if (updated.customerName) {
            await Customer.findOneAndUpdate(
              { name: updated.customerName },
              {
                measurements: updated.measurementNotes,
                measurementDate: updated.measurementDate || new Date().toISOString().split('T')[0]
              }
            );
          }
          await pushProjectTimeline(updated._id.toString(), {
            type: 'MEASUREMENT',
            title: 'Site Measurement Notes Updated',
            content: updated.measurementNotes || 'Measurement notes updated.',
            actorName: updated.measurementAssignee || 'Measurement Team'
          });
        }
        if (patchBody.measurementStatus === 'COMPLETED' && oldDoc.measurementStatus !== 'COMPLETED') {
          await pushProjectTimeline(updated._id.toString(), {
            type: 'MEASUREMENT',
            title: 'Site Measurement Completed',
            content: `Site measurements completed${updated.measurementAssignee ? ` by ${updated.measurementAssignee}` : ''} and ready for Estimation.`,
            actorName: updated.measurementAssignee || 'Measurement Team'
          });
        }
      }

      if (path === '/api/customers') {
        if (oldDoc.status !== updated.status) {
          await Project.updateMany(
            { customerName: updated.name },
            { status: updated.status }
          );
        }
        if (
          (patchBody.measurements && patchBody.measurements !== oldDoc.measurements) ||
          (patchBody.measurementDate && patchBody.measurementDate !== oldDoc.measurementDate)
        ) {
          const linkedProjects = await Project.find({ customerName: updated.name });
          for (const lp of linkedProjects) {
            await pushProjectTimeline(lp._id.toString(), {
              type: 'MEASUREMENT',
              title: 'Site Measurement Recorded',
              content: [
                updated.measurementDate ? `Date: ${updated.measurementDate}` : null,
                updated.measurements ? `Details: ${updated.measurements}` : null
              ].filter(Boolean).join(' · ') || 'Measurement details updated on customer profile.',
              actorName: 'Team'
            });
          }
        }
      }

      if (path === '/api/orders' && oldDoc.status !== updated.status && updated.projectId) {
        await pushProjectTimeline(updated.projectId, {
          type: 'SYSTEM_EVENT',
          title: `Order ${updated.status}`,
          content: `Purchase Order ${updated.poNumber || ''} updated to ${updated.status}.`,
          actorName: 'Operations'
        });
      }

      if (path === '/api/orders' && oldDoc.status !== 'DELIVERED' && updated.status === 'DELIVERED') {
        const existingJob = await ProductionJob.findOne({ projectId: updated.projectId });
        if (!existingJob) {
          await ProductionJob.create({
            jobName: `${updated.projectName} Fabrication`,
            projectId: updated.projectId,
            projectName: updated.projectName,
            shop: updated.shop || 'Weaves',
            customerName: updated.customerName || 'Unknown Customer',
            stage: 'IN_PROGRESS',
            priority: 'High',
            startDate: new Date().toISOString().split('T')[0],
            deadline: new Date(Date.now() + 14*24*60*60*1000).toISOString().split('T')[0]
          });
        }
        await Project.findByIdAndUpdate(updated.projectId, { status: 'Production' });
        await pushProjectTimeline(updated.projectId, {
          type: 'PRODUCTION',
          title: 'Pushed to Production Floor',
          content: `Materials delivered; project moved to Production stage.`,
          actorName: 'System'
        });
      }

      if (path === '/api/production' && oldDoc.stage !== 'COMPLETED' && updated.stage === 'COMPLETED') {
        const proj = await Project.findById(updated.projectId);
        const cust = await Customer.findOne({ name: updated.customerName });
        const shop = updated.shop || proj?.shop || 'Weaves';

        await Installation.create({
          projectId: updated.projectId,
          projectName: updated.projectName,
          shop,
          customerName: updated.customerName,
          customerPhone: proj?.customerPhone || cust?.phone || '',
          address: proj?.customerAddress || cust?.address || '',
          status: 'SCHEDULED',
          scheduledDate: new Date(Date.now() + 2*24*60*60*1000).toISOString().split('T')[0],
          assigneeName: '',
          assignees: [],
          notes: 'Auto-generated from Production completion.'
        });

        await CalendarEvent.create({
          title: `Installation: ${updated.projectName}`,
          description: `Automatically scheduled installation for ${updated.customerName}`,
          date: new Date(Date.now() + 2*24*60*60*1000).toISOString(),
          type: 'installation',
          projectId: updated.projectId,
          customerId: '',
          shop
        });

        await Project.findByIdAndUpdate(updated.projectId, { status: 'Installation' });
        await pushProjectTimeline(updated.projectId, {
          type: 'PRODUCTION',
          title: 'Production Completed & Installation Scheduled',
          content: `Production job completed and queued for Installation.`,
          actorName: updated.assigneeName || 'Production Floor'
        });
      }

      if (path === '/api/payments' && oldDoc.status !== updated.status && updated.projectId) {
        await pushProjectTimeline(updated.projectId, {
          type: 'PAYMENT',
          title: `Payment ${updated.status}`,
          content: `${updated.type || 'ADVANCE'} payment of ₹${Number(updated.amount || 0).toLocaleString('en-IN')} marked ${updated.status}.`,
          actorName: 'Accounts'
        });
      }

      if (path === '/api/payments' && oldDoc.status !== 'COMPLETED' && updated.status === 'COMPLETED' && !updated.paidAt) {
        const paidAt = new Date().toISOString();
        await Payment.findByIdAndUpdate(updated._id, { paidAt });
        updated.paidAt = paidAt;
      }

      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // DELETE
  app.delete(`${path}/:id`, async (req, res) => {
    try {
      const deleted = await Model.findByIdAndDelete(req.params.id);
      if (!deleted) return res.status(404).json({ error: 'Not found' });
      res.json({ message: 'Deleted successfully' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
};

// Available installers on a given date (excludes installers on leave on that date)
app.get('/api/installations/available-installers', async (req, res) => {
  try {
    const dateParam = (req.query.date || '').toString().split('T')[0];
    const installers = await User.find({ role: 'Installation' }).sort({ name: 1 });

    if (!dateParam) {
      return res.json({ availableInstallers: installers, onLeaveIds: [] });
    }

    const leaves = await Leave.find({
      status: { $ne: 'REJECTED' },
      startDate: { $lte: dateParam },
      endDate: { $gte: dateParam }
    });

    const onLeaveIds = new Set(leaves.map(l => l.userId.toString()));
    const availableInstallers = installers.filter(u => !onLeaveIds.has(u._id.toString()));

    res.json({
      availableInstallers,
      onLeaveIds: Array.from(onLeaveIds)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Sales Walk-In Enquiry endpoint (creates Customer + Project in Enquiry stage atomically)
app.post('/api/sales-enquiry', async (req, res) => {
  try {
    const {
      customerName,
      customerPhone,
      customerAddress = '',
      shop = 'Weaves',
      category,
      projectName,
      budget = 0,
      materialCode = '',
      selectionNotes = '',
      selectionImages = [],
      salesPersonName = ''
    } = req.body;

    if (!customerName || !customerPhone || !category) {
      return res.status(400).json({ error: 'Customer name, phone, and service category are required.' });
    }

    const customer = await Customer.create({
      name: customerName,
      phone: customerPhone,
      address: customerAddress,
      service: category,
      category,
      shop,
      salesPersonName,
      status: 'Enquiry',
      dateAdded: new Date().toISOString().split('T')[0],
      fabricDetails: selectionNotes,
      materialCode,
      selectionImages,
      notes: [
        materialCode ? `Material Code: ${materialCode}` : null,
        selectionNotes ? `Walk-in Notes: ${selectionNotes}` : null,
        salesPersonName ? `Attended by: ${salesPersonName}` : null
      ].filter(Boolean).join('\n')
    });

    const project = await Project.create({
      projectName: projectName || `${category} - ${customerName}`,
      customerName,
      customerPhone,
      customerAddress,
      shop,
      salesPersonName,
      category,
      status: 'Enquiry',
      startDate: new Date().toISOString().split('T')[0],
      endDate: 'TBD',
      budget: Number(budget) || 0,
      progress: 10,
      materialCode,
      selectionNotes,
      selectionImages,
      timelineLogs: [
        {
          id: `${Date.now()}-enq`,
          type: 'SYSTEM_EVENT',
          title: 'Walk-In Enquiry Logged',
          content: `Walk-in enquiry created at ${shop} shop for ${category}${materialCode ? ` (Material: ${materialCode})` : ''}.`,
          actorName: salesPersonName || 'Sales Desk',
          createdAt: new Date()
        }
      ]
    });

    res.status(201).json({ customer, project });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Project Workspace: full details + synthesized activity timeline + logs + room measurements
app.get('/api/projects/:id/full', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });

    const projId = project._id.toString();
    const [customer, quotations, orders, productionJobs, installations, payments, tasks, calendarEvents] = await Promise.all([
      Customer.findOne({ name: project.customerName }),
      Quotation.find({ projectId: projId }).sort({ createdAt: -1 }),
      Order.find({ projectId: projId }).sort({ createdAt: -1 }),
      ProductionJob.find({ projectId: projId }).sort({ createdAt: -1 }),
      Installation.find({ projectId: projId }).sort({ createdAt: -1 }),
      Payment.find({ projectId: projId }).sort({ createdAt: -1 }),
      Task.find({ projectId: projId }).sort({ createdAt: -1 }),
      CalendarEvent.find({ projectId: projId }).sort({ date: -1 })
    ]);

    res.json({
      project,
      customer,
      quotations,
      orders,
      productionJobs,
      installations,
      payments,
      tasks,
      calendarEvents
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/projects/:id/logs', async (req, res) => {
  try {
    const { type = 'NOTE', content, actorName = 'Admin' } = req.body;
    if (!content || !content.trim()) {
      return res.status(400).json({ error: 'Log content is required.' });
    }
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });

    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type,
      title: type === 'CALL' ? 'Call Logged' : type === 'TASK' ? 'Task Created' : 'Internal Note',
      content: content.trim(),
      actorName,
      createdAt: new Date()
    };

    project.timelineLogs = [...(project.timelineLogs || []), entry];
    await project.save();

    if (type === 'TASK') {
      await Task.create({
        title: content.trim(),
        projectId: project._id.toString(),
        projectName: project.projectName,
        shop: project.shop || 'Weaves',
        status: 'TODO',
        priority: 'MEDIUM',
        assigneeName: project.assignedTo || ''
      });
    }

    res.status(201).json(entry);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/projects/:id/measurements', async (req, res) => {
  try {
    const { room, dimensions = '', mountType = '', quantity = '', details, recordedBy = 'Measurement Team' } = req.body;
    if (!room || (!details && !dimensions)) {
      return res.status(400).json({ error: 'Room and measurement dimensions or details are required.' });
    }
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });

    const measurement = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      room: room.trim(),
      dimensions: dimensions.trim(),
      mountType: mountType.trim(),
      quantity: quantity.toString().trim(),
      details: (details || dimensions).trim(),
      recordedBy,
      createdAt: new Date()
    };

    const summaryParts = [
      dimensions ? `Size: ${dimensions}` : null,
      mountType ? `Spec: ${mountType}` : null,
      quantity ? `Qty: ${quantity}` : null,
      details && details !== dimensions ? details : null
    ].filter(Boolean);

    const timelineEntry = {
      id: `${Date.now()}-meas`,
      type: 'MEASUREMENT',
      title: `Measurement Taken: ${room.trim()}`,
      content: summaryParts.join(' · ') || measurement.details,
      actorName: recordedBy,
      createdAt: new Date()
    };

    project.measurements = [...(project.measurements || []), measurement];
    project.timelineLogs = [...(project.timelineLogs || []), timelineEntry];
    if (!project.measurementDate) {
      project.measurementDate = new Date().toISOString().split('T')[0];
    }
    if (project.measurementStatus === 'PENDING') {
      project.measurementStatus = 'IN_PROGRESS';
    }
    await project.save();

    res.status(201).json(measurement);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/projects/:id/measurements/:measurementId', async (req, res) => {
  try {
    const project = await Project.findByIdAndUpdate(
      req.params.id,
      { $pull: { measurements: { id: req.params.measurementId } } },
      { new: true }
    );
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Register Routes
createRoutes(Customer, '/api/customers');
createRoutes(User, '/api/users');
createRoutes(Project, '/api/projects');
createRoutes(Task, '/api/tasks');
createRoutes(Quotation, '/api/quotations');
createRoutes(Order, '/api/orders');
createRoutes(ProductionJob, '/api/production');
createRoutes(Installation, '/api/installations');
createRoutes(InventoryItem, '/api/inventory');
createRoutes(Payment, '/api/payments');
createRoutes(PublicService, '/api/public-services');
createRoutes(CalendarEvent, '/api/calendar');
createRoutes(Leave, '/api/leaves');

// Public Client Portal endpoint (safe customer-facing project bundle)
app.get('/api/portal/:id', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });

    const [customer, quotations, orders, productionJobs, installations, payments] = await Promise.all([
      Customer.findOne({ name: project.customerName }),
      Quotation.find({
        $or: [
          { projectId: project._id.toString() },
          { projectName: project.projectName, customerName: project.customerName }
        ]
      }).sort({ createdAt: -1 }),
      Order.find({ projectId: project._id.toString() }).sort({ createdAt: -1 }),
      ProductionJob.find({ projectId: project._id.toString() }).sort({ createdAt: -1 }),
      Installation.find({ projectId: project._id.toString() }).sort({ createdAt: -1 }),
      Payment.find({ projectId: project._id.toString() }).sort({ createdAt: 1 }),
    ]);

    const projectObj = project.toJSON();
    if ((!projectObj.selectionImages || projectObj.selectionImages.length === 0) && customer?.selectionImages?.length) {
      projectObj.selectionImages = customer.selectionImages;
    }
    if (!projectObj.materialCode && customer?.materialCode) {
      projectObj.materialCode = customer.materialCode;
    }
    if (!projectObj.selectionNotes && customer?.fabricDetails) {
      projectObj.selectionNotes = customer.fabricDetails;
    }

    res.json({
      project: projectObj,
      customer: customer ? {
        name: customer.name,
        phone: customer.phone,
        address: customer.address,
        service: customer.service,
      } : { name: project.customerName, phone: '', address: '', service: project.category },
      studio: {
        name: 'AuraDesign',
        phone: '+91 98765 43210',
        email: 'hello@auradesign.in',
        address: 'MG Road, Ernakulam, Kerala 682016',
      },
      quotations,
      orders,
      productionJobs,
      installations,
      payments,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/portal/:projectId/quotations/:quoteId/approve', async (req, res) => {
  try {
    const { projectId, quoteId } = req.params;
    const quote = await Quotation.findOne({ _id: quoteId, projectId });
    if (!quote) return res.status(404).json({ error: 'Quotation not found for this project' });

    const wasApproved = quote.status === 'APPROVED';
    quote.status = 'APPROVED';
    await quote.save();

    if (!wasApproved) {
      await Order.create({
        poNumber: `PO-${Date.now().toString().slice(-6)}`,
        projectId: quote.projectId,
        projectName: quote.projectName,
        shop: quote.shop || 'Weaves',
        customerName: quote.customerName,
        itemsCount: quote.items ? quote.items.length : 1,
        vendor: 'Pending Assignment',
        date: new Date().toISOString().split('T')[0],
        amount: quote.total * 0.4,
        status: 'PROCESSING',
        expectedDelivery: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      });
    }

    res.json({ success: true, quotation: quote });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
