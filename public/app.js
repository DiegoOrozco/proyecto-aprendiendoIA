// --- State Management ---
let state = {
  products: [],
  cart: JSON.parse(localStorage.getItem('aura_cart')) || [],
  user: JSON.parse(localStorage.getItem('aura_user')) || null,
  token: localStorage.getItem('aura_token') || null,
  selectedCategory: 'Todos',
  searchQuery: '',
  sortBy: 'default'
};

// --- DOM Elements ---
const el = {
  productGrid: document.getElementById('product-grid'),
  categoriesContainer: document.getElementById('categories-container'),
  searchInput: document.getElementById('search-input'),
  sortSelect: document.getElementById('sort-select'),
  
  // Cart
  cartCount: document.getElementById('cart-count'),
  cartDrawer: document.getElementById('cart-drawer'),
  cartOverlay: document.getElementById('cart-drawer-overlay'),
  btnCartToggle: document.getElementById('btn-cart-toggle'),
  btnCartClose: document.getElementById('btn-cart-close'),
  cartItemsContainer: document.getElementById('cart-items-container'),
  cartTotal: document.getElementById('cart-total'),
  shippingContainer: document.getElementById('shipping-container'),
  shippingAddress: document.getElementById('shipping-address'),
  btnCheckout: document.getElementById('btn-checkout'),
  checkoutWarning: document.getElementById('checkout-warning'),

  // Auth Section & Modals
  authSection: document.getElementById('auth-section'),
  authModal: document.getElementById('auth-modal'),
  authOverlay: document.getElementById('auth-modal-overlay'),
  btnAuthClose: document.getElementById('btn-auth-close'),
  btnLoginOpen: document.getElementById('btn-login-open'),
  loginFormContainer: document.getElementById('login-form-container'),
  registerFormContainer: document.getElementById('register-form-container'),
  btnSwitchRegister: document.getElementById('btn-switch-register'),
  btnSwitchLogin: document.getElementById('btn-switch-login'),
  loginForm: document.getElementById('login-form'),
  registerForm: document.getElementById('register-form'),

  // Dashboard
  dashboardModal: document.getElementById('dashboard-modal'),
  dashboardOverlay: document.getElementById('dashboard-modal-overlay'),
  btnDashboardClose: document.getElementById('btn-dashboard-close'),
  tabOrders: document.getElementById('tab-orders'),
  tabAdmin: document.getElementById('tab-admin'),
  ordersSection: document.getElementById('dashboard-orders-section'),
  adminSection: document.getElementById('dashboard-admin-section'),
  orderListContainer: document.getElementById('order-list-container'),
  adminAddProductForm: document.getElementById('admin-add-product-form'),
  adminProductsTbody: document.getElementById('admin-products-tbody'),
  toastContainer: document.getElementById('toast-container')
};

// --- API Service Layer ---
const API = {
  async fetchProducts() {
    try {
      const res = await fetch('/api/products');
      if (!res.ok) throw new Error('Error al cargar productos');
      state.products = await res.json();
      renderAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  },

  async login(email, password) {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Error de inicio de sesión');
      
      setSession(data.token, data.user);
      closeAllModals();
      showToast(`¡Bienvenido de nuevo, ${data.user.username}!`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  },

  async register(username, email, password) {
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Error al registrarse');
      
      setSession(data.token, data.user);
      closeAllModals();
      showToast(`¡Cuenta creada con éxito! Bienvenido, ${data.user.username}.`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  },

  async placeOrder() {
    if (!state.user) return;
    try {
      const orderData = {
        orderItems: state.cart,
        shippingAddress: el.shippingAddress.value || 'Retiro en Tienda',
        totalPrice: calculateSubtotal()
      };
      
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${state.token}`
        },
        body: JSON.stringify(orderData)
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Error al procesar el pedido');
      
      showToast(`Compra realizada. Código de Orden: ${data.id}`, 'success');
      state.cart = [];
      saveCart();
      renderCart();
      el.cartDrawer.classList.remove('active');
      el.cartOverlay.classList.remove('active');
      
      // Update inventory and refresh UI
      await API.fetchProducts();
    } catch (err) {
      showToast(err.message, 'error');
    }
  },

  async fetchOrders() {
    if (!state.user) return;
    try {
      const res = await fetch('/api/orders', {
        headers: { 'Authorization': `Bearer ${state.token}` }
      });
      if (!res.ok) throw new Error('Error al cargar órdenes');
      const orders = await res.json();
      renderOrdersList(orders);
    } catch (err) {
      showToast(err.message, 'error');
    }
  },

  async addProduct(product) {
    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${state.token}`
        },
        body: JSON.stringify(product)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Error al agregar producto');
      
      showToast(`Producto "${data.name}" agregado con éxito.`, 'success');
      await API.fetchProducts();
      el.adminAddProductForm.reset();
    } catch (err) {
      showToast(err.message, 'error');
    }
  },

  async deleteProduct(id) {
    try {
      const res = await fetch(`/api/products/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${state.token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Error al eliminar producto');
      
      showToast(data.message, 'success');
      await API.fetchProducts();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }
};

// --- Sessions & Helpers ---
function setSession(token, user) {
  state.token = token;
  state.user = user;
  localStorage.setItem('aura_token', token);
  localStorage.setItem('aura_user', JSON.stringify(user));
  updateAuthUI();
}

function clearSession() {
  state.token = null;
  state.user = null;
  localStorage.removeItem('aura_token');
  localStorage.removeItem('aura_user');
  updateAuthUI();
  showToast('Has cerrado sesión correctamente.', 'success');
}

function updateAuthUI() {
  if (state.user) {
    el.authSection.innerHTML = `
      <div class="user-menu" id="user-menu-btn">
        <i data-lucide="user"></i>
        <span>${state.user.username}</span>
      </div>
      <button class="btn btn-secondary" onclick="clearSession()"><i data-lucide="log-out"></i></button>
    `;
    
    // Add event listener to new DOM elements
    document.getElementById('user-menu-btn').addEventListener('click', openDashboard);
    
    // Show / Hide admin capabilities
    if (state.user.isAdmin) {
      el.tabAdmin.classList.remove('hidden');
    } else {
      el.tabAdmin.classList.add('hidden');
    }
    
    el.shippingContainer.classList.remove('hidden');
    el.checkoutWarning.classList.add('hidden');
  } else {
    el.authSection.innerHTML = `
      <button id="btn-login-open" class="btn btn-secondary">
        <i data-lucide="user"></i> Iniciar Sesión
      </button>
    `;
    document.getElementById('btn-login-open').addEventListener('click', () => openAuthModal('login'));
    el.tabAdmin.classList.add('hidden');
    el.shippingContainer.classList.add('hidden');
    el.checkoutWarning.classList.remove('hidden');
  }
  lucide.createIcons();
}

// --- Cart Helpers ---
function saveCart() {
  localStorage.setItem('aura_cart', JSON.stringify(state.cart));
}

function calculateSubtotal() {
  return state.cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
}

function addToCart(productId) {
  const product = state.products.find(p => p.id === productId);
  if (!product) return;
  
  if (product.countInStock <= 0) {
    showToast('El producto no cuenta con stock disponible.', 'error');
    return;
  }
  
  const existing = state.cart.find(item => item.id === productId);
  if (existing) {
    if (existing.qty < product.countInStock) {
      existing.qty++;
      showToast(`Cantidad de ${product.name} actualizada.`, 'success');
    } else {
      showToast(`Lo sentimos, no hay más unidades disponibles de este producto.`, 'warning');
      return;
    }
  } else {
    state.cart.push({
      id: product.id,
      name: product.name,
      price: product.price,
      qty: 1,
      image: product.image
    });
    showToast(`${product.name} agregado al carrito.`, 'success');
  }
  
  saveCart();
  renderCart();
  
  // Slide cart drawer open automatically for better feedback
  el.cartDrawer.classList.add('active');
  el.cartOverlay.classList.add('active');
}

function updateCartQty(productId, delta) {
  const item = state.cart.find(item => item.id === productId);
  if (!item) return;
  
  const product = state.products.find(p => p.id === productId);
  
  if (item.qty + delta <= 0) {
    state.cart = state.cart.filter(i => i.id !== productId);
  } else if (product && item.qty + delta > product.countInStock) {
    showToast('No puedes agregar más de la cantidad disponible.', 'warning');
    return;
  } else {
    item.qty += delta;
  }
  
  saveCart();
  renderCart();
}

// --- Render Functions ---
function renderCategories() {
  const categories = ['Todos', ...new Set(state.products.map(p => p.category))];
  el.categoriesContainer.innerHTML = categories.map(cat => `
    <button class="category-btn ${state.selectedCategory === cat ? 'active' : ''}" 
            onclick="setCategory('${cat}')">
      ${cat}
    </button>
  `).join('');
}

function setCategory(category) {
  state.selectedCategory = category;
  renderCategories();
  renderProducts();
}
window.setCategory = setCategory; // Expose globally

function renderProducts() {
  let filtered = [...state.products];
  
  // Category Filter
  if (state.selectedCategory !== 'Todos') {
    filtered = filtered.filter(p => p.category === state.selectedCategory);
  }
  
  // Search Filter
  if (state.searchQuery) {
    const q = state.searchQuery.toLowerCase();
    filtered = filtered.filter(p => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q));
  }
  
  // Sort
  if (state.sortBy === 'price-asc') {
    filtered.sort((a, b) => a.price - b.price);
  } else if (state.sortBy === 'price-desc') {
    filtered.sort((a, b) => b.price - a.price);
  } else if (state.sortBy === 'rating') {
    filtered.sort((a, b) => b.rating - a.rating);
  }
  
  if (filtered.length === 0) {
    el.productGrid.innerHTML = `
      <div style="grid-column: 1/-1; text-align: center; padding: 40px; color: var(--text-secondary);">
        <i data-lucide="inbox" style="width: 48px; height: 48px; margin-bottom: 12px; color: var(--text-muted);"></i>
        <p>No se encontraron productos coincidentes.</p>
      </div>
    `;
    lucide.createIcons();
    return;
  }
  
  el.productGrid.innerHTML = filtered.map(p => {
    const outOfStock = p.countInStock <= 0;
    return `
      <article class="product-card">
        <div class="product-image-container">
          <span class="product-tag">${p.category}</span>
          <img src="${p.image}" alt="${p.name}">
        </div>
        <div class="product-info">
          <div class="product-rating">
            <i data-lucide="star" style="fill: var(--warning); width: 14px; height: 14px;"></i>
            <span>${p.rating.toFixed(1)}</span>
          </div>
          <h3 class="product-name">${p.name}</h3>
          <p class="product-description">${p.description}</p>
          <div class="product-stock ${outOfStock ? 'out-of-stock' : 'in-stock'}">
            ${outOfStock ? 'Agotado' : `${p.countInStock} disponibles`}
          </div>
          <div class="product-price-row">
            <span class="product-price">$${p.price.toFixed(2)}</span>
            <button class="btn btn-primary" onclick="addToCart('${p.id}')" ${outOfStock ? 'disabled' : ''}>
              <i data-lucide="shopping-cart"></i>
              ${outOfStock ? 'Agotado' : 'Añadir'}
            </button>
          </div>
        </div>
      </article>
    `;
  }).join('');
  
  lucide.createIcons();
}
window.addToCart = addToCart; // Expose globally

function renderCart() {
  const count = state.cart.reduce((sum, item) => sum + item.qty, 0);
  el.cartCount.textContent = count;
  
  if (state.cart.length === 0) {
    el.cartItemsContainer.innerHTML = `
      <div style="text-align: center; padding: 40px 0; color: var(--text-muted);">
        <i data-lucide="shopping-bag" style="width: 40px; height: 40px; margin-bottom: 10px;"></i>
        <p>Tu carrito está vacío.</p>
      </div>
    `;
    el.cartTotal.textContent = '$0.00';
    el.btnCheckout.disabled = true;
    lucide.createIcons();
    return;
  }
  
  el.btnCheckout.disabled = false;
  el.cartItemsContainer.innerHTML = state.cart.map(item => `
    <div class="cart-item">
      <div class="cart-item-image">
        <img src="${item.image}" alt="${item.name}">
      </div>
      <div class="cart-item-details">
        <div>
          <h4 class="cart-item-name">${item.name}</h4>
          <span class="cart-item-price">$${item.price.toFixed(2)}</span>
        </div>
        <div class="cart-item-qty-row">
          <div class="qty-selector">
            <button class="qty-btn" onclick="updateCartQty('${item.id}', -1)">-</button>
            <span class="qty-num">${item.qty}</span>
            <button class="qty-btn" onclick="updateCartQty('${item.id}', 1)">+</button>
          </div>
          <button class="btn-remove-item" onclick="updateCartQty('${item.id}', -${item.qty})">
            <i data-lucide="trash" style="width: 14px; height: 14px;"></i> Eliminar
          </button>
        </div>
      </div>
    </div>
  `).join('');
  
  el.cartTotal.textContent = `$${calculateSubtotal().toFixed(2)}`;
  lucide.createIcons();
}
window.updateCartQty = updateCartQty; // Expose globally

function renderOrdersList(orders) {
  if (orders.length === 0) {
    el.orderListContainer.innerHTML = `
      <div style="text-align: center; padding: 40px; color: var(--text-muted);">
        <p>No se encontraron registros de compras.</p>
      </div>
    `;
    return;
  }
  
  el.orderListContainer.innerHTML = orders.map(order => {
    const formattedDate = new Date(order.createdAt).toLocaleDateString('es-ES', {
      year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });
    
    return `
      <div class="order-card">
        <div class="order-card-header">
          <div>
            <span class="order-id">${order.id}</span>
            <span style="font-size: 0.85rem; color: var(--text-muted); margin-left: 10px;">${formattedDate}</span>
          </div>
          <span class="order-status procesando">${order.status}</span>
        </div>
        <div class="order-items-summary">
          ${order.orderItems.map(item => `
            <div class="order-item-line">
              <span>${item.name} (x${item.qty})</span>
              <span>$${(item.price * item.qty).toFixed(2)}</span>
            </div>
          `).join('')}
          <div class="order-item-line" style="border-top: 1px solid var(--border-color); padding-top: 8px; font-weight: 700; margin-top: 8px;">
            <span>Total</span>
            <span>$${order.totalPrice.toFixed(2)}</span>
          </div>
        </div>
        <div style="font-size: 0.85rem; color: var(--text-secondary); margin-top: 10px;">
          <strong>Envío:</strong> ${order.shippingAddress} ${state.user.isAdmin ? ` | <strong>Cliente:</strong> ${order.username}` : ''}
        </div>
      </div>
    `;
  }).join('');
}

function renderAdminProductsTable() {
  el.adminProductsTbody.innerHTML = state.products.map(p => `
    <tr>
      <td>
        <div style="display: flex; align-items: center; gap: 10px;">
          <img src="${p.image}" alt="" style="width: 32px; height: 32px; border-radius: 4px; object-fit: cover;">
          <strong>${p.name}</strong>
        </div>
      </td>
      <td>$${p.price.toFixed(2)}</td>
      <td>${p.countInStock}</td>
      <td>
        <button class="btn-remove-item" onclick="deleteAdminProduct('${p.id}')">
          <i data-lucide="trash" style="width: 16px; height: 16px;"></i>
        </button>
      </td>
    </tr>
  `).join('');
  
  lucide.createIcons();
}

function deleteAdminProduct(id) {
  if (confirm('¿Estás seguro de que deseas eliminar este producto?')) {
    API.deleteProduct(id);
  }
}
window.deleteAdminProduct = deleteAdminProduct; // Expose globally

function renderAll() {
  renderCategories();
  renderProducts();
  renderCart();
  if (state.user && state.user.isAdmin) {
    renderAdminProductsTable();
  }
}

// --- Notification System ---
function showToast(message, type = 'success') {
  const container = el.toastContainer;
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  let icon = 'info';
  if (type === 'success') icon = 'check-circle';
  if (type === 'error') icon = 'alert-triangle';
  if (type === 'warning') icon = 'alert-circle';
  
  toast.innerHTML = `
    <i data-lucide="${icon}"></i>
    <span>${message}</span>
  `;
  
  container.appendChild(toast);
  lucide.createIcons();
  
  // Fade and remove
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.4s ease';
    setTimeout(() => toast.remove(), 400);
  }, 3000);
}

// --- Event Handlers & Navigation ---
function openAuthModal(tab = 'login') {
  el.authOverlay.classList.add('active');
  el.authModal.classList.add('active');
  switchAuthTab(tab);
}

function switchAuthTab(tab) {
  if (tab === 'login') {
    el.loginFormContainer.classList.remove('hidden');
    el.registerFormContainer.classList.add('hidden');
  } else {
    el.loginFormContainer.classList.add('hidden');
    el.registerFormContainer.classList.remove('hidden');
  }
}

function openDashboard() {
  if (!state.user) return;
  el.dashboardOverlay.classList.add('active');
  el.dashboardModal.classList.add('active');
  
  // Default to orders history
  switchDashboardTab('orders');
  API.fetchOrders();
}

function switchDashboardTab(tab) {
  if (tab === 'orders') {
    el.tabOrders.classList.add('active');
    el.tabAdmin.classList.remove('active');
    el.ordersSection.classList.remove('hidden');
    el.adminSection.classList.add('hidden');
    API.fetchOrders();
  } else {
    el.tabOrders.classList.remove('active');
    el.tabAdmin.classList.add('active');
    el.ordersSection.classList.add('hidden');
    el.adminSection.classList.remove('hidden');
    renderAdminProductsTable();
  }
}

function closeAllModals() {
  el.authOverlay.classList.remove('active');
  el.authModal.classList.remove('active');
  el.dashboardOverlay.classList.remove('active');
  el.dashboardModal.classList.remove('active');
}

// Setup Event Listeners
function setupEventListeners() {
  // Drawer Toggles
  el.btnCartToggle.addEventListener('click', () => {
    el.cartDrawer.classList.toggle('active');
    el.cartOverlay.classList.toggle('active');
  });
  
  el.btnCartClose.addEventListener('click', () => {
    el.cartDrawer.classList.remove('active');
    el.cartOverlay.classList.remove('active');
  });
  
  el.cartOverlay.addEventListener('click', () => {
    el.cartDrawer.classList.remove('active');
    el.cartOverlay.classList.remove('active');
  });

  // Modal Closures
  el.btnAuthClose.addEventListener('click', closeAllModals);
  el.authOverlay.addEventListener('click', closeAllModals);
  el.btnDashboardClose.addEventListener('click', closeAllModals);
  el.dashboardOverlay.addEventListener('click', closeAllModals);

  // Tab Switches
  el.btnSwitchRegister.addEventListener('click', () => switchAuthTab('register'));
  el.btnSwitchLogin.addEventListener('click', () => switchAuthTab('login'));
  el.tabOrders.addEventListener('click', () => switchDashboardTab('orders'));
  el.tabAdmin.addEventListener('click', () => switchDashboardTab('admin'));

  // Forms Submit
  el.loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    API.login(el.loginForm['login-email'].value, el.loginForm['login-password'].value);
  });

  el.registerForm.addEventListener('submit', (e) => {
    e.preventDefault();
    API.register(
      el.registerForm['reg-username'].value,
      el.registerForm['reg-email'].value,
      el.registerForm['reg-password'].value
    );
  });

  el.btnCheckout.addEventListener('click', () => {
    if (!state.user) {
      openAuthModal('login');
      showToast('Por favor, inicia sesión para completar tu compra.', 'warning');
    } else {
      API.placeOrder();
    }
  });

  el.adminAddProductForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const newProd = {
      name: document.getElementById('prod-name').value,
      description: document.getElementById('prod-desc').value,
      price: parseFloat(document.getElementById('prod-price').value),
      image: document.getElementById('prod-image').value,
      category: document.getElementById('prod-category').value,
      countInStock: parseInt(document.getElementById('prod-stock').value)
    };
    API.addProduct(newProd);
  });

  // Live Catalog Filter / Sorting
  el.searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderProducts();
  });

  el.sortSelect.addEventListener('change', (e) => {
    state.sortBy = e.target.value;
    renderProducts();
  });
  
  // Logo scroll to top/home reset
  document.getElementById('btn-logo').addEventListener('click', (e) => {
    e.preventDefault();
    state.selectedCategory = 'Todos';
    state.searchQuery = '';
    state.sortBy = 'default';
    el.searchInput.value = '';
    el.sortSelect.value = 'default';
    window.scrollTo({ top: 0, behavior: 'smooth' });
    renderAll();
  });
}

// --- App Initialization ---
window.clearSession = clearSession; // Expose globally for header onclick

setupEventListeners();
updateAuthUI();
API.fetchProducts();
