const fs = require('fs');
const path = require('path');

const DB_DIR = path.join(__dirname, 'db');
const USERS_FILE = path.join(DB_DIR, 'users.json');
const PRODUCTS_FILE = path.join(DB_DIR, 'products.json');
const ORDERS_FILE = path.join(DB_DIR, 'orders.json');

// Ensure db directory exists
if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

// Initial products helper
const defaultProducts = [
  {
    id: "1",
    name: "Audífonos Inalámbricos Pro-X",
    description: "Cancelación de ruido activa híbrida, audio espacial 3D y hasta 40 horas de reproducción continua.",
    price: 189.99,
    image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
    category: "Audio",
    rating: 4.8,
    countInStock: 15
  },
  {
    id: "2",
    name: "Reloj Inteligente Chrono Aura",
    description: "Pantalla AMOLED siempre encendida, monitor de oxígeno en sangre, GPS integrado y cuerpo de titanio.",
    price: 249.50,
    image: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
    category: "Wearables",
    rating: 4.9,
    countInStock: 8
  },
  {
    id: "3",
    name: "Teclado Mecánico Apex Neon",
    description: "Switches mecánicos ultra veloces, retroiluminación RGB por tecla personalizable y chasis de aluminio.",
    price: 129.99,
    image: "https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
    category: "Accesorios",
    rating: 4.7,
    countInStock: 20
  },
  {
    id: "4",
    name: "Cámara Streamer HD 4K",
    description: "Lente gran angular de vidrio, enfoque automático avanzado y micrófono dual con cancelación de eco.",
    price: 99.00,
    image: "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
    category: "Video",
    rating: 4.5,
    countInStock: 12
  },
  {
    id: "5",
    name: "Mochila Ergonómica Nomad",
    description: "Diseño impermeable de alta resistencia con compartimento acolchado para laptop de 16\" y puerto de carga USB.",
    price: 75.00,
    image: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
    category: "Accesorios",
    rating: 4.6,
    countInStock: 25
  },
  {
    id: "6",
    name: "Cargador Inalámbrico MagFlow 3-en-1",
    description: "Carga simultánea ultra rápida para iPhone, Apple Watch y audífonos. Diseño elegante de base metálica.",
    price: 59.99,
    image: "https://images.unsplash.com/photo-1622445262465-2481c4574875?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
    category: "Accesorios",
    rating: 4.4,
    countInStock: 30
  }
];

// Helper read/write functions
function readData(filePath, defaultVal = []) {
  try {
    if (!fs.existsSync(filePath)) {
      writeData(filePath, defaultVal);
      return defaultVal;
    }
    const content = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(content);
  } catch (err) {
    console.error(`Error reading ${filePath}:`, err);
    return defaultVal;
  }
}

function writeData(filePath, data) {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error(`Error writing ${filePath}:`, err);
  }
}

// Database interface
const db = {
  // Users
  getUsers: () => readData(USERS_FILE, []),
  saveUsers: (users) => writeData(USERS_FILE, users),
  
  // Products
  getProducts: () => readData(PRODUCTS_FILE, defaultProducts),
  saveProducts: (products) => writeData(PRODUCTS_FILE, products),
  
  // Orders
  getOrders: () => readData(ORDERS_FILE, []),
  saveOrders: (orders) => writeData(ORDERS_FILE, orders)
};

module.exports = db;
