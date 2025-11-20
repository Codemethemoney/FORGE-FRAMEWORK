// package.json
{
  "name": "inventory-management-dashboard",
  "version": "1.0.0",
  "description": "Real-time inventory management dashboard for e-commerce",
  "main": "server.js",
  "type": "module",
  "scripts": {
    "start": "node server.js",
    "dev": "node --watch server.js"
  },
  "dependencies": {
    "express": "^4.18.2",
    "cors": "^2.8.5",
    "helmet": "^7.1.0",
    "bcryptjs": "^2.4.3",
    "jsonwebtoken": "^9.0.2",
    "express-rate-limit": "^7.1.5",
    "uuid": "^9.0.1"
  }
}

// server.js
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { fileURLToPath } from 'url';
import { createAuthRoutes } from './routes/auth.js';
import { createProductRoutes } from './routes/products.js';
import { createSupplierRoutes } from './routes/suppliers.js';
import { createOrderRoutes } from './routes/orders.js';
import { authenticateToken } from './middleware/auth.js';
import { simulateRealTimeUpdates } from './services/simulator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:"],
      connectSrc: ["'self'"]
    }
  }
}));

app.use(cors());

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use(limiter);

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Routes
app.use('/api/auth', createAuthRoutes());
app.use('/api/products', authenticateToken, createProductRoutes());
app.use('/api/suppliers', authenticateToken, createSupplierRoutes());
app.use('/api/orders', authenticateToken, createOrderRoutes());

// Start real-time simulation
simulateRealTimeUpdates();

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// middleware/auth.js
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

export const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.sendStatus(401);
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.sendStatus(403);
    req.user = user;
    next();
  });
};

// routes/auth.js
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// Mock user database
const users = [
  {
    id: 1,
    username: 'admin',
    password: '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', // password
    role: 'admin'
  }
];

export const createAuthRoutes = () => {
  const router = express.Router();

  router.post('/login', async (req, res) => {
    try {
      const { username, password } = req.body;
      
      const user = users.find(u => u.username === username);
      if (!user) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const validPassword = await bcrypt.compare(password, user.password);
      if (!validPassword) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const token = jwt.sign(
        { id: user.id, username: user.username, role: user.role },
        JWT_SECRET,
        { expiresIn: '24h' }
      );

      res.json({ token, user: { id: user.id, username: user.username, role: user.role } });
    } catch (error) {
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return router;
};

// routes/products.js
import express from 'express';
import { getProducts, getProductById, updateProduct, addProduct } from '../data/products.js';

export const createProductRoutes = () => {
  const router = express.Router();

  router.get('/', (req, res) => {
    const products = getProducts();
    res.json(products);
  });

  router.get('/:id', (req, res) => {
    const product = getProductById(parseInt(req.params.id));
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }
    res.json(product);
  });

  router.put('/:id', (req, res) => {
    const updatedProduct = updateProduct(parseInt(req.params.id), req.body);
    if (!updatedProduct) {
      return res.status(404).json({ error: 'Product not found' });
    }
    res.json(updatedProduct);
  });

  router.post('/', (req, res) => {
    const newProduct = addProduct(req.body);
    res.status(201).json(newProduct);
  });

  return router;
};

// routes/suppliers.js
import express from 'express';
import { getSuppliers } from '../data/suppliers.js';

export const createSupplierRoutes = () => {
  const router = express.Router();

  router.get('/', (req, res) => {
    const suppliers = getSuppliers();
    res.json(suppliers);
  });

  return router;
};

// routes/orders.js
import express from 'express';
import { getOrders, addOrder } from '../data/orders.js';

export const createOrderRoutes = () => {
  const router = express.Router();

  router.get('/', (req, res) => {
    const orders = getOrders();
    res.json(orders);
  });

  router.post('/', (req, res) => {
    const newOrder = addOrder(req.body);
    res.status(201).json(newOrder);
  });

  return router;
};

// data/products.js
import { v4 as uuidv4 } from 'uuid';

let products = [
  {
    id: 1,
    name: 'Wireless Bluetooth Headphones',
    sku: 'WBH-001',
    category: 'Electronics',
    quantity: 45,
    minStockLevel: 10,
    price: 79.99,
    cost: 35.00,
    supplierId: 1,
    lastUpdated: new Date().toISOString(),
    description: 'High-quality wireless headphones with noise cancellation'
  },
  {
    id: 2,
    name: 'Gaming Mechanical Keyboard',
    sku: 'GMK-002',
    category: 'Electronics',
    quantity: 8,
    minStockLevel: 15,
    price: 129.99,
    cost: 65.00,
    supplierId: 2,
    lastUpdated: new Date().toISOString(),
    description: 'RGB mechanical keyboard with blue switches'
  },
  {
    id: 3,
    name: 'Ergonomic Office Chair',
    sku: 'EOC-003',
    category: 'Furniture',
    quantity: 23,
    minStockLevel: 5,
    price: 299.99,
    cost: 150.00,
    supplierId: 3,
    lastUpdated: new Date().toISOString(),
    description: 'Comfortable office chair with lumbar support'
  },
  {
    id: 4,
    name: 'Smartphone Case',
    sku: 'SPC-004',
    category: 'Accessories',
    quantity: 3,
    minStockLevel: 20,
    price: 24.99,
    cost: 8.00,
    supplierId: 1,
    lastUpdated: new Date().toISOString(),
    description: 'Protective case for latest smartphone models'
  },
  {
    id: 5,
    name: '4K USB Webcam',
    sku: 'UWC-005',
    category: 'Electronics',
    quantity: 67,
    minStockLevel: 25,
    price: 89.99,
    cost: 45.00,
    supplierId: 2,
    lastUpdated: new Date().toISOString(),
    description: '4K resolution webcam with auto-focus'
  }
];

export const getProducts = () => products;

export const getProductById = (id) => products.find(p => p.id === id);

export const updateProduct = (id, updates) => {
  const index = products.findIndex(p => p.id === id);
  if (index === -1) return null;
  
  products[index] = { 
    ...products[index], 
    ...updates, 
    lastUpdated: new Date().toISOString() 
  };
  return products[index];
};

export const addProduct = (productData) => {
  const newProduct = {
    id: Date.now(),
    ...productData,
    lastUpdated: new Date().toISOString()
  };
  products.push(newProduct);
  return newProduct;
};

export const getLowStockProducts = () => 
  products.filter(product => product.quantity <= product.minStockLevel);

// data/suppliers.js
const suppliers = [
  {
    id: 1,
    name: 'TechPro Electronics',
    contactName: 'John Smith',
    email: 'john@techpro.com',
    phone: '+1-555-0123',
    address: '123 Tech Street, Silicon Valley, CA 94000',
    rating: 4.8,
    paymentTerms: 'Net 30'
  },
  {
    id: 2,
    name: 'Global Gadgets Inc',
    contactName: 'Sarah Johnson',
    email: 'sarah@globalgadgets.com',
    phone: '+1-555-0456',
    address: '456 Innovation Blvd, Austin, TX 78701',
    rating: 4.5,
    paymentTerms: 'Net 45'
  },
  {
    id: 3,
    name: 'Premium Furniture Co',
    contactName: 'Mike Wilson',
    email: 'mike@premiumfurniture.com',
    phone: '+1-555-0789',
    address: '789 Design Ave, New York, NY 10001',
    rating: 4.2,
    paymentTerms: 'Net 60'
  }
];

export const getSuppliers = () => suppliers;

export const getSupplierById = (id) => suppliers.find(s => s.id === id);

// data/orders.js
import { v4 as uuidv4 } from 'uuid';
import { updateProduct, getProductById } from './products.js';

let orders = [
  {
    id: 'ORD-001',
    customerId: 'CUST-001',
    customerName: 'Alice Cooper',
    items: [
      { productId: 1, quantity: 2, price: 79.99 },
      { productId: 4, quantity: 1, price: 24.99 }
    ],
    total: 184.97,
    status: 'completed',
    orderDate: new Date(Date.now() - 3600000).toISOString(),
    shippingAddress: '123 Main St, Anytown, CA 90210'
  },
  {
    id: 'ORD-002',
    customerId: 'CUST-002',
    customerName: 'Bob Johnson',
    items: [
      { productId: 2, quantity: 1, price: 129.99 }
    ],
    total: 129.99,
    status: 'processing',
    orderDate: new Date(Date.now() - 1800000).toISOString(),
    shippingAddress: '456 Oak Ave, Another City, TX 75001'
  },
  {
    id: 'ORD-003',
    customerId: 'CUST-003',
    customerName: 'Carol Davis',
    items: [
      { productId: 3, quantity: 1, price: 299.99 },
      { productId: 5, quantity: 2, price: 89.99 }
    ],
    total: 479.97,
    status: 'shipped',
    orderDate: new Date(Date.now() - 900000).toISOString(),
    shippingAddress: '789 Pine St, Third Town, FL 33101'
  }
];

export const getOrders = () => orders.sort((a, b) => new Date(b.orderDate) - new Date(a.orderDate));

export const addOrder = (orderData) => {
  const newOrder = {
    id: `ORD-${String(orders.length + 1).padStart(3, '0')}`,
    ...orderData,
    orderDate: new Date().toISOString(),
    status: 'processing'
  };
  
  // Update inventory quantities
  newOrder.items.forEach(item => {
    const product = getProductById(item.productId);
    if (product && product.quantity >= item.quantity) {
      updateProduct(item.productId, { 
        quantity: product.quantity - item.quantity 
      });
    }
  });
  
  orders.push(newOrder);
  return newOrder;
};

// services/simulator.js
import { getProducts, updateProduct } from '../data/products.js';
import { addOrder } from '../data/orders.js';

// Simulate random inventory changes and new orders
export const simulateRealTimeUpdates = () => {
  setInterval(() => {
    const products = getProducts();
    
    // Randomly adjust inventory levels (simulate sales, restocking, etc.)
    if (Math.random() > 0.7) {
      const randomProduct = products[Math.floor(Math.random() * products.length)];
      const change = Math.floor(Math.random() * 10) - 5; // -5 to +4
      const newQuantity = Math.max(0, randomProduct.quantity + change);
      
      updateProduct(randomProduct.id, { quantity: newQuantity });
    }
    
    // Occasionally generate new orders
    if (Math.random() > 0.9) {
      const customerNames = ['David Wilson', 'Emma Brown', 'Frank Miller', 'Grace Taylor', 'Henry Lee'];
      const randomCustomer = customerNames[Math.floor(Math.random() * customerNames.length)];
      const availableProducts = products.filter(p => p.quantity > 0);
      
      if (availableProducts.length > 0) {
        const randomProduct = availableProducts[Math.floor(Math.random() * availableProducts.length)];
        const quantity = Math.min(Math.floor(Math.random() * 3) + 1, randomProduct.quantity);
        
        addOrder({
          customerId: `CUST-${Date.now()}`,
          customerName: randomCustomer,
          items: [{ productId: randomProduct.id, quantity, price: randomProduct.price }],
          total: quantity * randomProduct.price,
          shippingAddress: `${Math.floor(Math.random() * 9999)} Random St, City, State 12345`
        });
      }
    }
  }, 30000); // Every 30 seconds
};

// public/index.html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Inventory Management Dashboard</title>
    <link rel="stylesheet" href="styles.css">
</head>
<body>
    <div id="app">
        <div id="login-screen" class="login-container">
            <div class="login-form">
                <h1>Inventory Management</h1>
                <form id="login-form">
                    <div class="form-group">
                        <label for="username">Username</label>
                        <input type="text" id="username" required>
                    </div>
                    <div class="form-group">
                        <label for="password">Password</label>
                        <input type="password" id="password" required>
                    </div>
                    <button type="submit" class="btn btn-primary">Login</button>
                </form>
                <p class="login-hint">Use username: <strong>admin</strong>, password: <strong>password</strong></p>
            </div>
        </div>

        <div id="dashboard" class="dashboard" style="display: none;">
            <header class="header">
                <h1>Inventory Dashboard</h1>
                <div class="user-info">
                    <span id="user-name"></span>
                    <button id="logout-btn" class="btn btn-secondary">Logout</button>
                </div>
            </header>

            <div class="dashboard-content">
                <div class="stats-grid">
                    <div class="stat-card">
                        <h3>Total Products</h3>
                        <div class="stat-value" id="total-products">0</div>
                    </div>
                    <div class="stat-card">
                        <h3>Low Stock Items</h3>
                        <div class="stat-value low-stock" id="low-stock-count">0</div>
                    </div>
                    <div class="stat-card">
                        <h3>Total Inventory Value</h3>
                        <div class="stat-value" id="inventory-value">$0</div>
                    </div>
                    <div class="stat-card">
                        <h3>Recent Orders</h3>
                        <div class="stat-value" id="recent-orders-count">0</div>
                    </div>
                </div>

                <div class="content-grid">
                    <div class="panel">
                        <div class="panel-header">
                            <h2>Products</h2>
                            <button id="add-product-btn" class="btn btn-primary">Add Product</button>
                        </div>
                        <div class="table-container">
                            <table id="products-table">
                                <thead>
                                    <tr>
                                        <th>Name</th>
                                        <th>SKU</th>
                                        <th>Category</th>
                                        <th>Quantity</th>
                                        <th>Price</th>
                                        <th>Status</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody></tbody>
                            </table>
                        </div>
                    </div>

                    <div class="panel">
                        <div class="panel-header">
                            <h2>Low Stock Alerts</h2>
                        </div>
                        <div id="low-stock-alerts"></div>
                    </div>

                    <div class="panel">
                        <div class="panel-header">
                            <h2>Recent Orders</h2>
                        </div>
                        <div id="recent-orders"></div>
                    </div>

                    <div class="panel">
                        <div class="panel-header">
                            <h2>Suppliers</h2>
                        </div>
                        <div id="suppliers-list"></div>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <!-- Modal for editing products -->
    <div id="product-modal" class="modal" style="display: none;">
        <div class="modal-content">
            <div class="modal-header">
                <h2 id="modal-title">Edit Product</h2>
                <span class="close">&times;</span>
            </div>
            <form id="product-form">
                <div class="form-group">
                    <label for="product-name">Name</label>
                    <input type="text" id="product-name" required>
                </div>
                <div class="form-group">
                    <label for="product-sku">SKU</label>
                    <input type="text" id="product-sku" required>
                </div>
                <div class="form-group">
                    <label for="product-category">Category</label>
                    <input type="text" id="product-category" required>
                </div>
                <div class="form-group">
                    <label for="product-quantity">Quantity</label>
                    <input type="number" id="product-quantity" min="0" required>
                </div>
                <div class="form-group">
                    <label for="product-price">Price</label>
                    <input type="number" id="product-price" min="0" step="0.01" required>
                </div>
                <div class="form-group">
                    <label for="product-min-stock">Min Stock Level</label>
                    <input type="number" id="product-min-stock" min="0" required>
                </div>
                <div class="form-actions">
                    <button type="button" class="btn btn-secondary" id="cancel-btn">Cancel</button>
                    <button type="submit" class="btn btn-primary">Save</button>
                </div>
            </form>
        </div>
    </div>

    <script type="module" src="app.js"></script>
</body>
</html>

// public/styles.css
* {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
}

body {
    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
    background-color: #f5f7fa;
    color: #333;
    line-height: 1.6;
}

.login-container {
    display: flex;
    justify-content: center;
    align-items: center;
    min-height: 100vh;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.login-form {
    background: white;
    padding: 2rem;
    border-radius: 10px;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.2);
    width: 100%;
    max-width: 400px;
}

.login-form h1 {
    text-align: center;
    margin-bottom: 2rem;
    color: #333;
}

.form-group {
    margin-bottom: 1rem;
}

.form-group label {
    display: block;
    margin-bottom: 0.5rem;
    font-weight: 600;
    color: #555;
}

.form-group input {
    width: 100%;
    padding: 0.75rem;
    border: 2px solid #e1e5e9;
    border-radius: 5px;
    font-size: 1rem;
    transition: border-color 0.3s;
}

.form-group input:focus {
    outline: none;
    border-color: #667eea;
}

.btn {
    padding: 0.75rem 1.5rem;
    border: none;
    border-radius: 5px;
    cursor: pointer;
    font-size: 1rem;
    font-weight: 600;
    transition: all 0.3s;
    text-decoration: none;
    display: inline-block;
    text-align: center;
}

.btn-primary {
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    color: white;
    width: 100%;
}

.btn-primary:hover {
    transform: translateY(-2px);
    box-shadow: 0 5px 15px rgba(102, 126, 234, 0.3);
}

.btn-secondary {
    background: #6c757d;
    color: white;
}

.btn-secondary:hover {
    background: #5a6268;
}

.btn-danger {
    background: #dc3545;
    color: white;
    padding: 0.5rem 1rem;
    font-size: 0.875rem;
}

.btn-danger:hover {
    background: #c82333;
}

.login-hint {
    text-align: center;
    margin-top: 1rem;
    font-size: 0.875rem;
    color: #666;
}

.header {
    background: white;
    padding: 1rem 2rem;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.header h1 {
    color: #333;
    font-size: 1.5rem;
}

.user-info {
    display: flex;
    align-items: center;
    gap: 1rem;
}

.user-info span {
    font-weight: 600;
    color: #555;
}

.dashboard-content {
    padding: 2rem;
}

.stats-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
    gap: 1.5rem;
    margin-bottom: 2rem;
}

.stat-card {
    background: white;
    padding: 1.5rem;
    border-radius: 10px;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
    text-align: center;
}

.stat-card h3 {
    color: #666;
    font-size: 0.875rem;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin-bottom: 0.5rem;
}

.stat-value {
    font-size: 2rem;
    font-weight: bold;
    color: #333;
}

.stat-value.low-stock {
    color: #dc3545;
}

.content-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(500px, 1fr));
    gap: 1.5rem;
}

.panel {
    background: white;
    border-radius: 10px;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
    overflow: hidden;
}

.panel-header {
    background: #f8f9fa;
    padding: 1rem 1.5rem;
    border-bottom: 1px solid #e9ecef;
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.panel-header h2 {
    color: #333;
    font-size: 1.25rem;
}

.table-container {
    overflow-x: auto;
}

table {
    width: 100%;
    border-collapse: collapse;
}

th, td {
    padding: 0.75rem;
    text-align: left;
    border-bottom: 1px solid #e9ecef;
}

th {
    background: #f8f9fa;
    font-weight: 600;
    color: #555;
    text-transform: uppercase;
    font-size: 0.875rem;
    letter-spacing: 0.5px;
}

tr:hover {
    background: #f8f9fa;
}

.status-badge {
    padding: 0.25rem 0.5rem;
    border-radius: 15px;
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.5px;
}

.status-in-stock {
    background: #d4edda;
    color: #155724;
}

.status-low-stock {
    background: #fff3cd;
    color: #856404;
}

.status-out-of-stock {
    background: #f8d7da;
    color: #721c24;
}

.alert-item {
    padding: 1rem 1.5rem;
    border-left: 4px solid #ffc107;
    background: #fff3cd;
    margin-bottom: 0.5rem;
    color: #856404;
}

.alert-item:last-child {
    margin-bottom: 0;
}

.order-item {
    padding: 1rem 1.5rem;
    border-bottom: 1px solid #e9ecef;
}

.order-item:last-child {
    border-bottom: none;
}

.order-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 0.5rem;
}

.order-id {
    font-weight: 600;
    color: #333;
}

.order-status {
    padding: 0.25rem 0.5rem;
    border-radius: 15px;
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: uppercase;
}

.order-status.completed {
    background: #d4edda;
    color: #155724;
}

.order-status.processing {
    background: #cce5ff;
    color: #0056b3;
}

.order-status.shipped {
    background: #fff3cd;
    color: #856404;
}

.order-details {
    font-size: 0.875rem;
    color: #666;
}

.supplier-item {
    padding: 1rem 1.5rem;
    border-bottom: 1px solid #e9ecef;
}

.supplier-item:last-child {
    border-bottom: none;
}

.supplier-name {
    font-weight: 600;
    color: #333;
    margin-bottom: 0.25rem;
}

.supplier-contact {
    font-size: 0.875rem;
    color: #666;
}

.modal {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    justify-content: center;
    align-items: center;
    z-index: 1000;
}

.modal-content {
    background: white;
    border-radius: 10px;