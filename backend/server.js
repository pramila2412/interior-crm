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

const app = express();
app.use(cors());
app.use(express.json());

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
        role: 'Superadmin'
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
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (user.password !== password) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (user.role !== 'Superadmin' && user.role !== 'Admin') {
      return res.status(403).json({ error: 'Access denied. Admins only.' });
    }

    res.json({ message: 'Login successful', user: { id: user._id, name: user.name, role: user.role } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Generic Routes Factory
const createRoutes = (Model, path) => {
  // GET all
  app.get(path, async (req, res) => {
    try {
      const items = await Model.find().sort({ createdAt: -1 });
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
      const newItem = new Model(req.body);
      const saved = await newItem.save();
      res.status(201).json(saved);
    } catch (err) {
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
      const updated = await Model.findByIdAndUpdate(req.params.id, req.body, { new: true });
      if (!updated) return res.status(404).json({ error: 'Not found' });

      // BUSINESS LOGIC PIPELINE
      if (path === '/api/quotations' && oldDoc.status !== 'SENT' && updated.status === 'SENT') {
        // Advance Project and Customer to Estimate stage if they are early in the pipeline
        const Project = require('./models/Project');
        const Customer = require('./models/Customer');
        const project = await Project.findById(updated.projectId);
        if (project && (project.status === 'Enquiry' || project.status === 'Measurement')) {
          await Project.findByIdAndUpdate(updated.projectId, { status: 'Estimate' });
          if (updated.customerName) {
            await Customer.findOneAndUpdate({ name: updated.customerName }, { status: 'Estimate' });
          }
        }
      }

      if (path === '/api/quotations' && oldDoc.status !== 'APPROVED' && updated.status === 'APPROVED') {
        // Automatically create a Draft Purchase Order
        const Order = require('./models/Order');
        await Order.create({
          poNumber: `PO-${Date.now().toString().slice(-6)}`,
          projectId: updated.projectId,
          projectName: updated.projectName,
          customerName: updated.customerName,
          itemsCount: updated.items ? updated.items.length : 1,
          vendor: 'Pending Assignment',
          date: new Date().toISOString().split('T')[0],
          amount: updated.total * 0.4, // Estimate 40% material cost
          status: 'PROCESSING', // Use processing instead of DRAFT to match OrderStatus
          expectedDelivery: new Date(Date.now() + 7*24*60*60*1000).toISOString().split('T')[0]
        });
      }

      if (path === '/api/projects' && oldDoc.status !== updated.status) {
        // Automatically update the related Customer's status to match the Project
        if (updated.customerName) {
          const Customer = require('./models/Customer');
          await Customer.findOneAndUpdate(
            { name: updated.customerName },
            { status: updated.status }
          );
        }
      }

      if (path === '/api/customers' && oldDoc.status !== updated.status) {
        // Automatically update the related Project's status to match the Customer
        const Project = require('./models/Project');
        await Project.updateMany(
          { customerName: updated.name },
          { status: updated.status }
        );
      }

      if (path === '/api/orders' && oldDoc.status !== 'DELIVERED' && updated.status === 'DELIVERED') {
        // Automatically push to Production when materials arrive
        const ProductionJob = require('./models/ProductionJob');
        const Project = require('./models/Project');
        const existingJob = await ProductionJob.findOne({ projectId: updated.projectId });
        if (!existingJob) {
          await ProductionJob.create({
            jobName: `${updated.projectName} Fabrication`,
            projectId: updated.projectId,
            projectName: updated.projectName,
            customerName: updated.customerName || 'Unknown Customer',
            stage: 'IN_PROGRESS',
            priority: 'High',
            startDate: new Date().toISOString().split('T')[0],
            deadline: new Date(Date.now() + 14*24*60*60*1000).toISOString().split('T')[0]
          });
        }
        // Advance Project to Production stage
        await Project.findByIdAndUpdate(updated.projectId, { status: 'Production' });
      }

      if (path === '/api/production' && oldDoc.stage !== 'COMPLETED' && updated.stage === 'COMPLETED') {
        // Automatically push to Installation Calendar
        const CalendarEvent = require('./models/CalendarEvent');
        const Installation = require('./models/Installation');
        const Project = require('./models/Project');
        
        await Installation.create({
          projectId: updated.projectId,
          projectName: updated.projectName,
          customerName: updated.customerName,
          status: 'SCHEDULED',
          scheduledDate: new Date(Date.now() + 2*24*60*60*1000).toISOString().split('T')[0],
          completedDate: '',
          assignedTeam: 'Unassigned',
          notes: 'Auto-generated from Production completion.'
        });

        await CalendarEvent.create({
          title: `Installation: ${updated.projectName}`,
          description: `Automatically scheduled installation for ${updated.customerName}`,
          date: new Date(Date.now() + 2*24*60*60*1000).toISOString(),
          type: 'installation',
          projectId: updated.projectId,
          customerId: ''
        });

        // Advance Project to Installation stage
        await Project.findByIdAndUpdate(updated.projectId, { status: 'Installation' });
      }

      if (path === '/api/payments' && oldDoc.status !== 'COMPLETED' && updated.status === 'COMPLETED' && !updated.paidAt) {
        const PaymentModel = require('./models/Payment');
        const paidAt = new Date().toISOString();
        await PaymentModel.findByIdAndUpdate(updated._id, { paidAt });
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

// Public Client Portal endpoint (safe customer-facing project bundle)
app.get('/api/portal/:id', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });

    const [customer, quotations, orders, productionJobs, installations, payments] = await Promise.all([
      Customer.findOne({ name: project.customerName }),
      Quotation.find({ projectId: project._id.toString(), status: { $in: ['SENT', 'APPROVED'] } }).sort({ createdAt: -1 }),
      Order.find({ projectId: project._id.toString() }).sort({ createdAt: -1 }),
      ProductionJob.find({ projectId: project._id.toString() }).sort({ createdAt: -1 }),
      Installation.find({ projectId: project._id.toString() }).sort({ createdAt: -1 }),
      Payment.find({ projectId: project._id.toString() }).sort({ createdAt: 1 }),
    ]);

    res.json({
      project,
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
