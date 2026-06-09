const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_tienda_key_12345';

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Middleware: Authenticate User
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) return res.status(401).json({ message: 'Acceso no autorizado: Token no provisto.' });
  
  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ message: 'Acceso denegado: Token inválido o expirado.' });
    req.user = user;
    next();
  });
}

// Middleware: Admin check
function requireAdmin(req, res, next) {
  if (!req.user || !req.user.isAdmin) {
    return res.status(403).json({ message: 'Permiso denegado: Se requiere rol de Administrador.' });
  }
  next();
}

// --- Auth Endpoints ---

// Register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password) {
      return res.status(400).json({ message: 'Todos los campos son obligatorios.' });
    }
    
    const users = db.getUsers();
    if (users.find(u => u.email === email)) {
      return res.status(400).json({ message: 'El correo electrónico ya está registrado.' });
    }
    
    const hashedPassword = await bcrypt.hash(password, 10);
    
    // First user is Admin, others are standard users
    const isAdmin = users.length === 0;
    
    const newUser = {
      id: Date.now().toString(),
      username,
      email,
      password: hashedPassword,
      isAdmin
    };
    
    users.push(newUser);
    db.saveUsers(users);
    
    const token = jwt.sign({ id: newUser.id, username: newUser.username, email: newUser.email, isAdmin: newUser.isAdmin }, JWT_SECRET, { expiresIn: '24h' });
    
    res.status(201).json({
      token,
      user: { id: newUser.id, username: newUser.username, email: newUser.email, isAdmin: newUser.isAdmin }
    });
  } catch (err) {
    res.status(500).json({ message: 'Error en el servidor al registrar usuario.' });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Todos los campos son obligatorios.' });
    }
    
    const users = db.getUsers();
    const user = users.find(u => u.email === email);
    
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(400).json({ message: 'Credenciales incorrectas.' });
    }
    
    const token = jwt.sign({ id: user.id, username: user.username, email: user.email, isAdmin: user.isAdmin }, JWT_SECRET, { expiresIn: '24h' });
    
    res.json({
      token,
      user: { id: user.id, username: user.username, email: user.email, isAdmin: user.isAdmin }
    });
  } catch (err) {
    res.status(500).json({ message: 'Error en el servidor al iniciar sesión.' });
  }
});

// Get profile
app.get('/api/auth/profile', authenticateToken, (req, res) => {
  res.json({ user: req.user });
});

// --- Product Endpoints ---

// Get all products
app.get('/api/products', (req, res) => {
  const products = db.getProducts();
  res.json(products);
});

// Add new product (admin only)
app.post('/api/products', authenticateToken, requireAdmin, (req, res) => {
  try {
    const { name, description, price, image, category, countInStock } = req.body;
    
    if (!name || !description || !price || !category) {
      return res.status(400).json({ message: 'Campos básicos obligatorios: nombre, descripción, precio y categoría.' });
    }
    
    const products = db.getProducts();
    const newProduct = {
      id: Date.now().toString(),
      name,
      description,
      price: parseFloat(price),
      image: image || 'https://images.unsplash.com/photo-1531403009284-440f080d1e12?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3',
      category,
      rating: 5.0,
      countInStock: parseInt(countInStock) || 10
    };
    
    products.push(newProduct);
    db.saveProducts(products);
    res.status(201).json(newProduct);
  } catch (err) {
    res.status(500).json({ message: 'Error al agregar producto.' });
  }
});

// Delete product (admin only)
app.delete('/api/products/:id', authenticateToken, requireAdmin, (req, res) => {
  try {
    const products = db.getProducts();
    const updatedProducts = products.filter(p => p.id !== req.params.id);
    
    if (products.length === updatedProducts.length) {
      return res.status(404).json({ message: 'Producto no encontrado.' });
    }
    
    db.saveProducts(updatedProducts);
    res.json({ message: 'Producto eliminado exitosamente.' });
  } catch (err) {
    res.status(500).json({ message: 'Error al eliminar producto.' });
  }
});

// --- Order Endpoints ---

// Create order
app.post('/api/orders', authenticateToken, (req, res) => {
  try {
    const { orderItems, shippingAddress, totalPrice } = req.body;
    
    if (!orderItems || orderItems.length === 0) {
      return res.status(400).json({ message: 'No hay artículos en la orden.' });
    }
    
    const products = db.getProducts();
    
    // Validate stock and deduct
    for (const item of orderItems) {
      const dbProduct = products.find(p => p.id === item.id);
      if (!dbProduct) {
        return res.status(404).json({ message: `Producto ${item.name} no encontrado.` });
      }
      if (dbProduct.countInStock < item.qty) {
        return res.status(400).json({ message: `Stock insuficiente para ${item.name}.` });
      }
      dbProduct.countInStock -= item.qty;
    }
    
    // Save updated stock
    db.saveProducts(products);
    
    const orders = db.getOrders();
    const newOrder = {
      id: 'ORD-' + Math.random().toString(36).substr(2, 9).toUpperCase(),
      userId: req.user.id,
      username: req.user.username,
      orderItems,
      shippingAddress: shippingAddress || 'Retiro en Tienda',
      totalPrice: parseFloat(totalPrice),
      createdAt: new Date().toISOString(),
      status: 'Procesando'
    };
    
    orders.push(newOrder);
    db.saveOrders(orders);
    
    res.status(201).json(newOrder);
  } catch (err) {
    res.status(500).json({ message: 'Error al procesar la compra.' });
  }
});

// Get orders
app.get('/api/orders', authenticateToken, (req, res) => {
  const orders = db.getOrders();
  if (req.user.isAdmin) {
    // Admins see all orders
    res.json(orders);
  } else {
    // Standard users only see their own
    const userOrders = orders.filter(o => o.userId === req.user.id);
    res.json(userOrders);
  }
});

// Catch-all route to serve SPA
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Server
app.listen(PORT, () => {
  console.log(`Servidor de tienda online corriendo en http://localhost:${PORT}`);
});
