// ==========================================
// BREAD BROS - ADMIN DASHBOARD
// ==========================================

const STORAGE_KEY = 'breadbros_dashboard';
const SETTINGS_KEY = 'breadbros_settings';
const STATUS_FLOW = ['new', 'confirmed', 'preparing', 'ready', 'delivered'];
const STATUS_LABELS = {
    new: 'Nouvelle',
    confirmed: 'Confirmée',
    preparing: 'En préparation',
    ready: 'Prête',
    delivered: 'Livrée',
    cancelled: 'Annulée'
};

const PRODUCT_COLORS = {
    'Pain Brochette': '#E67E22',
    'Box Gourmande': '#3498DB',
    'Formule Combo': '#27AE60',
    'Extra': '#9B59B6'
};

let data = { orders: [], customers: [], notifications: [] };
let currentFilter = 'all';
let selectedOrders = new Set();

// ==========================================
// INITIALIZATION
// ==========================================

document.addEventListener('DOMContentLoaded', function () {
    loadData();
    loadSettings();
    if (data.orders.length === 0) {
        generateDemoData();
    }
    renderCurrentPage();
    updateBadges();
    setOverviewDate();
});

function loadData() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
        data = JSON.parse(stored);
    }
}

function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// ==========================================
// NAVIGATION
// ==========================================

function navigateTo(page) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-item[data-page]').forEach(n => n.classList.remove('active'));

    const targetPage = document.getElementById(`page-${page}`);
    const targetNav = document.querySelector(`.nav-item[data-page="${page}"]`);

    if (targetPage) targetPage.classList.add('active');
    if (targetNav) targetNav.classList.add('active');

    renderPage(page);

    if (window.innerWidth <= 768) {
        closeSidebar();
    }
}

function renderCurrentPage() {
    const activePage = document.querySelector('.page.active');
    if (activePage) {
        const pageId = activePage.id.replace('page-', '');
        renderPage(pageId);
    }
}

function renderPage(page) {
    switch (page) {
        case 'overview': renderOverview(); break;
        case 'orders': renderOrders(); break;
        case 'customers': renderCustomers(); break;
        case 'products': renderProducts(); break;
        case 'analytics': renderAnalytics(); break;
        case 'settings':
            setTimeout(() => {
                if (settingsMap) settingsMap.invalidateSize();
                else {
                    const lat = parseFloat(document.getElementById('setting-restaurant-lat')?.value) || 45.4765;
                    const lng = parseFloat(document.getElementById('setting-restaurant-lng')?.value) || -75.7013;
                    initSettingsMap(lat, lng);
                }
            }, 200);
            break;
    }
}

// ==========================================
// SIDEBAR
// ==========================================

function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    sidebar.classList.toggle('open');
    let overlay = document.querySelector('.sidebar-overlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.className = 'sidebar-overlay';
        overlay.onclick = closeSidebar;
        document.body.appendChild(overlay);
    }
    overlay.classList.toggle('show');
}

function closeSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    const overlay = document.querySelector('.sidebar-overlay');
    if (overlay) overlay.classList.remove('show');
}

// ==========================================
// OVERVIEW
// ==========================================

function setOverviewDate() {
    const el = document.getElementById('overview-date');
    if (el) {
        const now = new Date();
        el.textContent = now.toLocaleDateString('fr-FR', {
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
        });
    }
}

function renderOverview() {
    const period = document.getElementById('overview-period')?.value || 'week';
    const filteredOrders = filterOrdersByPeriod(data.orders, period);
    const activeOrders = filteredOrders.filter(o => o.status !== 'cancelled');

    const revenue = activeOrders.reduce((s, o) => s + o.total, 0);
    const orderCount = activeOrders.length;
    const avgOrder = orderCount > 0 ? revenue / orderCount : 0;
    const newCustomers = data.customers.filter(c => {
        const d = new Date(c.createdAt);
        return isInPeriod(d, period);
    }).length;

    document.getElementById('kpi-revenue').textContent = `$${revenue.toFixed(0)}`;
    document.getElementById('kpi-orders').textContent = orderCount;
    document.getElementById('kpi-avg-order').textContent = `$${avgOrder.toFixed(2)}`;
    document.getElementById('kpi-new-customers').textContent = newCustomers;

    document.getElementById('kpi-revenue-trend').textContent = '+12%';
    document.getElementById('kpi-revenue-trend').className = 'kpi-trend up';
    document.getElementById('kpi-orders-trend').textContent = '+8%';
    document.getElementById('kpi-orders-trend').className = 'kpi-trend up';
    document.getElementById('kpi-avg-trend').textContent = '+3%';
    document.getElementById('kpi-avg-trend').className = 'kpi-trend up';
    document.getElementById('kpi-customers-trend').textContent = '+15%';
    document.getElementById('kpi-customers-trend').className = 'kpi-trend up';

    renderRevenueChart(filteredOrders);
    renderProductDistribution(activeOrders);
    renderRecentOrdersTable();
    renderTopCustomers();
    updateBadges();
}

function updateOverviewPeriod() {
    renderOverview();
}

function renderRevenueChart(orders) {
    const container = document.getElementById('revenue-chart');
    if (!container) return;

    const dailyRevenue = {};
    const now = new Date();

    for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        const key = d.toISOString().split('T')[0];
        dailyRevenue[key] = 0;
    }

    orders.filter(o => o.status !== 'cancelled').forEach(o => {
        const key = new Date(o.createdAt).toISOString().split('T')[0];
        if (dailyRevenue[key] !== undefined) {
            dailyRevenue[key] += o.total;
        }
    });

    const maxVal = Math.max(...Object.values(dailyRevenue), 1);
    const days = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

    container.innerHTML = Object.entries(dailyRevenue).map(([date, val]) => {
        const d = new Date(date + 'T12:00:00');
        const height = (val / maxVal) * 160;
        return `
            <div class="bar-group">
                <span class="bar-value">$${val.toFixed(0)}</span>
                <div class="bar" style="height: ${Math.max(height, 4)}px" title="$${val.toFixed(2)}"></div>
                <span class="bar-label">${days[d.getDay()]}</span>
            </div>
        `;
    }).join('');
}

function renderProductDistribution(orders) {
    const container = document.getElementById('product-distribution');
    if (!container) return;

    const products = {};
    orders.forEach(o => {
        o.items.forEach(item => {
            const cat = item.type === 'extra' ? 'Extra' : item.description.split(' ').slice(0, 2).join(' ');
            products[cat] = (products[cat] || 0) + 1;
        });
    });

    const total = Object.values(products).reduce((s, v) => s + v, 0) || 1;
    const colors = ['#E67E22', '#3498DB', '#27AE60', '#9B59B6', '#E74C3C'];
    const entries = Object.entries(products).sort((a, b) => b[1] - a[1]).slice(0, 5);

    let gradientParts = [];
    let offset = 0;
    entries.forEach(([, count], i) => {
        const pct = (count / total) * 100;
        gradientParts.push(`${colors[i]} ${offset}% ${offset + pct}%`);
        offset += pct;
    });

    container.innerHTML = `
        <div class="donut-chart" style="background: conic-gradient(${gradientParts.join(', ')});">
            <div class="donut-center">
                <span class="donut-total">${total}</span>
                <span class="donut-label">articles</span>
            </div>
        </div>
        <div class="donut-legend">
            ${entries.map(([name, count], i) => `
                <div class="legend-item">
                    <span class="legend-dot" style="background:${colors[i]}"></span>
                    <span>${name}</span>
                    <span>${Math.round(count / total * 100)}%</span>
                </div>
            `).join('')}
        </div>
    `;
}

function renderRecentOrdersTable() {
    const tbody = document.getElementById('recent-orders-table');
    if (!tbody) return;

    const recent = [...data.orders].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5);

    tbody.innerHTML = recent.map(order => `
        <tr>
            <td><strong>#${order.id}</strong></td>
            <td>${order.customer.firstName} ${order.customer.lastName}</td>
            <td>${order.items.map(i => i.description).join(', ')}</td>
            <td><strong>$${order.total.toFixed(2)}</strong></td>
            <td><span class="status-badge ${order.status}">${STATUS_LABELS[order.status]}</span></td>
            <td>
                <div class="action-buttons">
                    <button class="btn-icon info" onclick="viewOrder('${order.id}')" title="Voir"><i class="fas fa-eye"></i></button>
                    ${order.status !== 'delivered' && order.status !== 'cancelled' ?
            `<button class="btn-icon success" onclick="advanceOrderStatus('${order.id}')" title="Avancer"><i class="fas fa-arrow-right"></i></button>` : ''}
                </div>
            </td>
        </tr>
    `).join('');
}

function renderTopCustomers() {
    const container = document.getElementById('top-customers-list');
    if (!container) return;

    const customerStats = getCustomerStats();
    const top = customerStats.sort((a, b) => b.totalSpent - a.totalSpent).slice(0, 5);

    container.innerHTML = top.map((c, i) => {
        const rankClass = i === 0 ? 'gold' : i === 1 ? 'silver' : i === 2 ? 'bronze' : '';
        return `
            <div class="top-list-item">
                <span class="rank ${rankClass}">${i + 1}</span>
                <div class="item-info">
                    <div class="item-name">${c.firstName} ${c.lastName}</div>
                    <div class="item-detail">${c.orderCount} commandes</div>
                </div>
                <span class="item-value">$${c.totalSpent.toFixed(0)}</span>
            </div>
        `;
    }).join('');
}

// ==========================================
// ORDERS PAGE
// ==========================================

function renderOrders() {
    updateOrderCounts();
    renderOrdersTable();
}

function updateOrderCounts() {
    const counts = { all: 0, new: 0, confirmed: 0, preparing: 0, ready: 0, delivered: 0, cancelled: 0 };
    data.orders.forEach(o => {
        counts.all++;
        counts[o.status]++;
    });

    Object.keys(counts).forEach(key => {
        const el = document.getElementById(`count-${key}`);
        if (el) el.textContent = counts[key];
    });
}

function renderOrdersTable() {
    const tbody = document.getElementById('orders-table-body');
    if (!tbody) return;

    let orders = [...data.orders];

    if (currentFilter !== 'all') {
        orders = orders.filter(o => o.status === currentFilter);
    }

    const dateFilter = document.getElementById('order-date-filter')?.value;
    if (dateFilter) {
        orders = orders.filter(o => new Date(o.createdAt).toISOString().split('T')[0] === dateFilter);
    }

    const sort = document.getElementById('order-sort')?.value || 'newest';
    switch (sort) {
        case 'newest': orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)); break;
        case 'oldest': orders.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)); break;
        case 'highest': orders.sort((a, b) => b.total - a.total); break;
        case 'lowest': orders.sort((a, b) => a.total - b.total); break;
    }

    if (orders.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="9">
                    <div class="empty-state">
                        <i class="fas fa-inbox"></i>
                        <p>Aucune commande trouv&eacute;e</p>
                    </div>
                </td>
            </tr>
        `;
        return;
    }

    const paymentIcons = { cash: 'fa-money-bill-wave', card: 'fa-credit-card', paypal: 'fa-paypal' };
    const paymentLabels = { cash: 'Comptant', card: 'Carte', paypal: 'PayPal' };

    tbody.innerHTML = orders.map(order => `
        <tr>
            <td><input type="checkbox" value="${order.id}" onchange="toggleOrderSelection(this)" ${selectedOrders.has(order.id) ? 'checked' : ''}></td>
            <td><strong>#${order.id}</strong></td>
            <td>
                <div class="customer-cell">
                    <div class="customer-avatar-sm">${(order.customer.firstName[0] + order.customer.lastName[0]).toUpperCase()}</div>
                    <span class="customer-name">${order.customer.firstName} ${order.customer.lastName}</span>
                </div>
            </td>
            <td>${order.items.map(i => i.description).join(', ')}</td>
            <td><strong>$${order.total.toFixed(2)}</strong></td>
            <td><i class="fas ${paymentIcons[order.paymentMethod] || 'fa-question'}" title="${paymentLabels[order.paymentMethod] || ''}"></i> ${paymentLabels[order.paymentMethod] || ''}</td>
            <td><span class="status-badge ${order.status}">${STATUS_LABELS[order.status]}</span></td>
            <td>${formatDate(order.createdAt)}</td>
            <td>
                <div class="action-buttons">
                    <button class="btn-icon info" onclick="viewOrder('${order.id}')" title="D&eacute;tails"><i class="fas fa-eye"></i></button>
                    ${order.status !== 'delivered' && order.status !== 'cancelled' ?
            `<button class="btn-icon success" onclick="advanceOrderStatus('${order.id}')" title="Avancer statut"><i class="fas fa-arrow-right"></i></button>
                     <button class="btn-icon danger" onclick="cancelOrder('${order.id}')" title="Annuler"><i class="fas fa-times"></i></button>` : ''}
                </div>
            </td>
        </tr>
    `).join('');
}

function filterOrders(status, btn) {
    currentFilter = status;
    document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    renderOrdersTable();
}

function sortOrders() {
    renderOrdersTable();
}

function filterByDate() {
    renderOrdersTable();
}

function toggleSelectAll(checkbox) {
    const checkboxes = document.querySelectorAll('#orders-table-body input[type="checkbox"]');
    checkboxes.forEach(cb => {
        cb.checked = checkbox.checked;
        if (checkbox.checked) selectedOrders.add(cb.value);
        else selectedOrders.delete(cb.value);
    });
    updateBulkActions();
}

function toggleOrderSelection(checkbox) {
    if (checkbox.checked) selectedOrders.add(checkbox.value);
    else selectedOrders.delete(checkbox.value);
    updateBulkActions();
}

function updateBulkActions() {
    const bulkBar = document.getElementById('bulk-actions');
    const countEl = document.getElementById('selected-count');
    if (selectedOrders.size > 0) {
        bulkBar.style.display = 'flex';
        countEl.textContent = `${selectedOrders.size} sélectionné(es)`;
    } else {
        bulkBar.style.display = 'none';
    }
}

function bulkUpdateStatus(status) {
    selectedOrders.forEach(id => {
        const order = data.orders.find(o => o.id === id);
        if (order && order.status !== 'delivered' && order.status !== 'cancelled') {
            order.status = status;
            order.statusHistory.push({ status, timestamp: new Date().toISOString() });
        }
    });
    selectedOrders.clear();
    saveData();
    renderOrders();
    updateBulkActions();
}

function advanceOrderStatus(orderId) {
    const order = data.orders.find(o => o.id === orderId);
    if (!order) return;

    const currentIndex = STATUS_FLOW.indexOf(order.status);
    if (currentIndex < STATUS_FLOW.length - 1) {
        order.status = STATUS_FLOW[currentIndex + 1];
        order.statusHistory.push({ status: order.status, timestamp: new Date().toISOString() });
        saveData();
        renderCurrentPage();
        addNotification(`Commande #${orderId} → ${STATUS_LABELS[order.status]}`);
    }
}

function cancelOrder(orderId) {
    const order = data.orders.find(o => o.id === orderId);
    if (!order) return;

    if (confirm(`Annuler la commande #${orderId} ?`)) {
        order.status = 'cancelled';
        order.statusHistory.push({ status: 'cancelled', timestamp: new Date().toISOString() });
        saveData();
        renderCurrentPage();
        addNotification(`Commande #${orderId} annulée`);
    }
}

function viewOrder(orderId) {
    const order = data.orders.find(o => o.id === orderId);
    if (!order) return;

    const modal = document.getElementById('order-modal');
    document.getElementById('modal-title').textContent = `Commande #${order.id}`;

    const body = document.getElementById('modal-body');
    body.innerHTML = `
        <div class="detail-section">
            <div class="detail-section-title">Client</div>
            <div class="detail-row">
                <span class="label">Nom</span>
                <span class="value">${order.customer.firstName} ${order.customer.lastName}</span>
            </div>
            <div class="detail-row">
                <span class="label">Email</span>
                <span class="value">${order.customer.email}</span>
            </div>
            <div class="detail-row">
                <span class="label">Téléphone</span>
                <span class="value">${order.customer.phone}</span>
            </div>
            <div class="detail-row">
                <span class="label">Carte fidélité</span>
                <span class="value"><span class="loyalty-badge">${order.customer.loyaltyNumber || 'N/A'}</span></span>
            </div>
        </div>

        <div class="detail-section">
            <div class="detail-section-title">Articles</div>
            ${order.items.map(item => `
                <div class="detail-row">
                    <span class="label">${item.description}</span>
                    <span class="value">$${item.price.toFixed(2)}</span>
                </div>
            `).join('')}
            <div class="detail-row total">
                <span class="label">Total</span>
                <span class="value">$${order.total.toFixed(2)}</span>
            </div>
        </div>

        ${order.specialNotes ? `
        <div class="detail-section">
            <div class="detail-section-title">Notes spéciales</div>
            <p style="font-size:0.85rem; color: var(--text-light);">${order.specialNotes}</p>
        </div>
        ` : ''}

        <div class="detail-section">
            <div class="detail-section-title">Suivi de commande</div>
            <div class="status-timeline">
                ${renderStatusTimeline(order)}
            </div>
        </div>
    `;

    const footer = document.getElementById('modal-footer');
    if (order.status !== 'delivered' && order.status !== 'cancelled') {
        const nextStatus = STATUS_FLOW[STATUS_FLOW.indexOf(order.status) + 1];
        footer.innerHTML = `
            <button class="btn btn-outline danger" onclick="cancelOrder('${order.id}'); closeOrderModal();">
                <i class="fas fa-times"></i> Annuler
            </button>
            <button class="btn btn-primary" onclick="advanceOrderStatus('${order.id}'); viewOrder('${order.id}');">
                <i class="fas fa-arrow-right"></i> ${nextStatus ? STATUS_LABELS[nextStatus] : ''}
            </button>
        `;
    } else {
        footer.innerHTML = `
            <button class="btn btn-outline" onclick="closeOrderModal()">Fermer</button>
        `;
    }

    modal.classList.add('show');
}

function renderStatusTimeline(order) {
    const allStatuses = [...STATUS_FLOW, 'cancelled'];
    const historyMap = {};
    order.statusHistory.forEach(h => {
        historyMap[h.status] = h.timestamp;
    });

    const currentIdx = order.status === 'cancelled' ? -1 : STATUS_FLOW.indexOf(order.status);

    let html = '';
    STATUS_FLOW.forEach((status, i) => {
        let stepClass = '';
        if (order.status === 'cancelled' && historyMap[status]) {
            stepClass = 'completed';
        } else if (i < currentIdx) {
            stepClass = 'completed';
        } else if (i === currentIdx) {
            stepClass = 'current';
        }

        html += `
            <div class="timeline-step ${stepClass}">
                <div class="timeline-dot"><i class="fas fa-check"></i></div>
                <div class="timeline-info">
                    <div class="timeline-title">${STATUS_LABELS[status]}</div>
                    <div class="timeline-time">${historyMap[status] ? formatDateTime(historyMap[status]) : '—'}</div>
                </div>
            </div>
        `;
    });

    if (order.status === 'cancelled') {
        html += `
            <div class="timeline-step current">
                <div class="timeline-dot" style="background:var(--danger);border-color:var(--danger);box-shadow:0 0 0 4px rgba(231,76,60,0.2);">
                    <i class="fas fa-times"></i>
                </div>
                <div class="timeline-info">
                    <div class="timeline-title">Annulée</div>
                    <div class="timeline-time">${historyMap['cancelled'] ? formatDateTime(historyMap['cancelled']) : '—'}</div>
                </div>
            </div>
        `;
    }

    return html;
}

function closeOrderModal() {
    document.getElementById('order-modal').classList.remove('show');
}

function closeCustomerModal() {
    document.getElementById('customer-modal').classList.remove('show');
}

function closeModal(event) {
    if (event.target.classList.contains('modal-overlay')) {
        event.target.classList.remove('show');
    }
}

function exportOrders() {
    let csv = 'ID,Client,Email,Téléphone,Produits,Total,Paiement,Statut,Date\n';
    data.orders.forEach(o => {
        csv += `${o.id},"${o.customer.firstName} ${o.customer.lastName}","${o.customer.email}","${o.customer.phone}","${o.items.map(i => i.description).join('; ')}",${o.total.toFixed(2)},${o.paymentMethod},${o.status},${formatDate(o.createdAt)}\n`;
    });
    downloadCSV(csv, 'bread-bros-commandes.csv');
}

// ==========================================
// CUSTOMERS PAGE (CRM)
// ==========================================

function renderCustomers() {
    const stats = getCustomerStats();
    const activeCount = stats.filter(c => c.orderCount > 0).length;
    const loyalCount = stats.filter(c => c.orderCount >= 3).length;
    const avgLifetime = stats.length > 0 ? stats.reduce((s, c) => s + c.totalSpent, 0) / stats.length : 0;

    document.getElementById('total-customers').textContent = data.customers.length;
    document.getElementById('active-customers').textContent = activeCount;
    document.getElementById('loyal-customers').textContent = loyalCount;
    document.getElementById('avg-lifetime-value').textContent = `$${avgLifetime.toFixed(0)}`;

    renderCustomersTable(stats);
}

function renderCustomersTable(stats) {
    const tbody = document.getElementById('customers-table-body');
    if (!tbody) return;

    const search = document.getElementById('customer-search')?.value?.toLowerCase() || '';
    let filtered = stats;

    if (search) {
        filtered = stats.filter(c =>
            `${c.firstName} ${c.lastName}`.toLowerCase().includes(search) ||
            c.email.toLowerCase().includes(search) ||
            (c.loyaltyNumber || '').toLowerCase().includes(search)
        );
    }

    const sort = document.getElementById('customer-sort')?.value || 'name';
    switch (sort) {
        case 'name': filtered.sort((a, b) => a.lastName.localeCompare(b.lastName)); break;
        case 'orders': filtered.sort((a, b) => b.orderCount - a.orderCount); break;
        case 'spent': filtered.sort((a, b) => b.totalSpent - a.totalSpent); break;
        case 'points': filtered.sort((a, b) => b.loyaltyPoints - a.loyaltyPoints); break;
        case 'recent': filtered.sort((a, b) => new Date(b.lastOrder || 0) - new Date(a.lastOrder || 0)); break;
    }

    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><i class="fas fa-users"></i><p>Aucun client trouvé</p></div></td></tr>`;
        return;
    }

    tbody.innerHTML = filtered.map(c => `
        <tr>
            <td>
                <div class="customer-cell">
                    <div class="customer-avatar-sm">${(c.firstName[0] + c.lastName[0]).toUpperCase()}</div>
                    <div>
                        <div class="customer-name">${c.firstName} ${c.lastName}</div>
                        <div style="font-size:0.75rem;color:var(--text-muted);">${c.isNew ? 'Nouveau' : 'Client fidèle'}</div>
                    </div>
                </div>
            </td>
            <td>
                <div style="font-size:0.8rem;">${c.email}</div>
                <div style="font-size:0.75rem;color:var(--text-muted);">${c.phone}</div>
            </td>
            <td><span class="loyalty-badge">${c.loyaltyNumber || '—'}</span></td>
            <td><strong>${c.loyaltyPoints}</strong> pts</td>
            <td>${c.orderCount}</td>
            <td><strong>$${c.totalSpent.toFixed(2)}</strong></td>
            <td>${c.lastOrder ? formatDate(c.lastOrder) : '—'}</td>
            <td>
                <div class="action-buttons">
                    <button class="btn-icon info" onclick="viewCustomer('${c.id}')" title="Voir profil"><i class="fas fa-user"></i></button>
                </div>
            </td>
        </tr>
    `).join('');
}

function searchCustomers(value) {
    renderCustomersTable(getCustomerStats());
}

function sortCustomers() {
    renderCustomersTable(getCustomerStats());
}

function viewCustomer(customerId) {
    const customer = data.customers.find(c => c.id === customerId);
    if (!customer) return;

    const customerOrders = data.orders.filter(o =>
        o.customer.email === customer.email
    ).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const totalSpent = customerOrders.filter(o => o.status !== 'cancelled').reduce((s, o) => s + o.total, 0);

    const modal = document.getElementById('customer-modal');
    document.getElementById('customer-modal-title').textContent = `${customer.firstName} ${customer.lastName}`;

    const body = document.getElementById('customer-modal-body');
    body.innerHTML = `
        <div class="customer-detail-header">
            <div class="customer-avatar-lg">${(customer.firstName[0] + customer.lastName[0]).toUpperCase()}</div>
            <div class="customer-detail-info">
                <h3>${customer.firstName} ${customer.lastName}</h3>
                <p>${customer.email} · ${customer.phone}</p>
                <p>Carte: <span class="loyalty-badge">${customer.loyaltyNumber || 'N/A'}</span> · ${customer.loyaltyPoints || 0} points</p>
            </div>
        </div>

        <div class="customer-stats-row" style="margin-bottom:20px;">
            <div class="stat-mini">
                <i class="fas fa-shopping-bag"></i>
                <div>
                    <span class="stat-mini-value">${customerOrders.length}</span>
                    <span class="stat-mini-label">Commandes</span>
                </div>
            </div>
            <div class="stat-mini">
                <i class="fas fa-dollar-sign"></i>
                <div>
                    <span class="stat-mini-value">$${totalSpent.toFixed(0)}</span>
                    <span class="stat-mini-label">Total dépensé</span>
                </div>
            </div>
            <div class="stat-mini">
                <i class="fas fa-receipt"></i>
                <div>
                    <span class="stat-mini-value">$${customerOrders.length > 0 ? (totalSpent / customerOrders.length).toFixed(0) : 0}</span>
                    <span class="stat-mini-label">Panier moyen</span>
                </div>
            </div>
            <div class="stat-mini">
                <i class="fas fa-calendar"></i>
                <div>
                    <span class="stat-mini-value">${customer.createdAt ? formatDate(customer.createdAt) : '—'}</span>
                    <span class="stat-mini-label">Client depuis</span>
                </div>
            </div>
        </div>

        <div class="detail-section">
            <div class="detail-section-title">Historique des commandes</div>
            <div class="customer-order-history">
                ${customerOrders.length > 0 ? `
                <table class="data-table full-width">
                    <thead>
                        <tr>
                            <th>ID</th>
                            <th>Produits</th>
                            <th>Total</th>
                            <th>Statut</th>
                            <th>Date</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${customerOrders.map(o => `
                            <tr style="cursor:pointer" onclick="closeCustomerModal(); viewOrder('${o.id}');">
                                <td><strong>#${o.id}</strong></td>
                                <td>${o.items.map(i => i.description).join(', ')}</td>
                                <td>$${o.total.toFixed(2)}</td>
                                <td><span class="status-badge ${o.status}">${STATUS_LABELS[o.status]}</span></td>
                                <td>${formatDate(o.createdAt)}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
                ` : '<p class="text-muted" style="padding:20px;text-align:center;">Aucune commande</p>'}
            </div>
        </div>
    `;

    modal.classList.add('show');
}

function exportCustomers() {
    const stats = getCustomerStats();
    let csv = 'Nom,Prénom,Email,Téléphone,Carte Fidélité,Points,Commandes,Total Dépensé,Dernière Commande\n';
    stats.forEach(c => {
        csv += `"${c.lastName}","${c.firstName}","${c.email}","${c.phone}","${c.loyaltyNumber || ''}",${c.loyaltyPoints},${c.orderCount},${c.totalSpent.toFixed(2)},${c.lastOrder ? formatDate(c.lastOrder) : ''}\n`;
    });
    downloadCSV(csv, 'bread-bros-clients.csv');
}

// ==========================================
// PRODUCTS PAGE
// ==========================================

function renderProducts() {
    renderProductCards();
    renderProductRanking();
    renderSauceRanking();
}

function renderProductCards() {
    const container = document.getElementById('products-grid');
    if (!container) return;

    const products = [
        { name: 'Pain Brochette', icon: 'fa-bread-slice', color: '#E67E22', bgColor: 'rgba(230,126,34,0.1)', prices: [15, 17] },
        { name: 'Box Gourmande', icon: 'fa-box', color: '#3498DB', bgColor: 'rgba(52,152,219,0.1)', prices: [20] },
        { name: 'Formule Combo', icon: 'fa-utensils', color: '#27AE60', bgColor: 'rgba(39,174,96,0.1)', prices: [27] },
        { name: 'Extras', icon: 'fa-plus', color: '#9B59B6', bgColor: 'rgba(155,89,182,0.1)', prices: [2, 5] },
    ];

    const activeOrders = data.orders.filter(o => o.status !== 'cancelled');
    const totalRevenue = activeOrders.reduce((s, o) => s + o.total, 0);

    container.innerHTML = products.map(prod => {
        const matchingItems = activeOrders.flatMap(o => o.items).filter(item => {
            if (prod.name === 'Extras') return item.type === 'extra';
            return item.description.startsWith(prod.name.split(' ')[0]);
        });

        const sales = matchingItems.length;
        const revenue = matchingItems.reduce((s, i) => s + i.price, 0);
        const pctRevenue = totalRevenue > 0 ? (revenue / totalRevenue * 100) : 0;

        return `
            <div class="product-card">
                <div class="product-card-header">
                    <div class="product-card-icon" style="background:${prod.bgColor};color:${prod.color};">
                        <i class="fas ${prod.icon}"></i>
                    </div>
                    <div>
                        <h4>${prod.name}</h4>
                        <div class="product-price">$${prod.prices.join(' - $')}</div>
                    </div>
                </div>
                <div class="product-card-stats">
                    <div class="product-stat">
                        <span class="product-stat-value">${sales}</span>
                        <span class="product-stat-label">Ventes</span>
                    </div>
                    <div class="product-stat">
                        <span class="product-stat-value">$${revenue.toFixed(0)}</span>
                        <span class="product-stat-label">Revenus</span>
                    </div>
                </div>
                <div class="progress-bar mt-8">
                    <div class="progress-fill" style="width:${pctRevenue}%;background:${prod.color};"></div>
                </div>
                <div style="font-size:0.7rem;color:var(--text-muted);margin-top:4px;">${pctRevenue.toFixed(1)}% du revenu total</div>
            </div>
        `;
    }).join('');
}

function renderProductRanking() {
    const tbody = document.getElementById('product-ranking-table');
    if (!tbody) return;

    const activeOrders = data.orders.filter(o => o.status !== 'cancelled');
    const allItems = activeOrders.flatMap(o => o.items);
    const totalItems = allItems.length || 1;
    const totalRevenue = allItems.reduce((s, i) => s + i.price, 0) || 1;

    const productMap = {};
    allItems.forEach(item => {
        const key = item.description;
        if (!productMap[key]) productMap[key] = { name: key, count: 0, revenue: 0 };
        productMap[key].count++;
        productMap[key].revenue += item.price;
    });

    const sorted = Object.values(productMap).sort((a, b) => b.revenue - a.revenue);
    const maxCount = sorted.length > 0 ? sorted[0].count : 1;

    tbody.innerHTML = sorted.map((p, i) => `
        <tr>
            <td><strong>${i + 1}</strong></td>
            <td>${p.name}</td>
            <td>${p.count}</td>
            <td>$${p.revenue.toFixed(2)}</td>
            <td>${(p.revenue / totalRevenue * 100).toFixed(1)}%</td>
            <td>
                <div class="progress-bar" style="width:120px;display:inline-block;">
                    <div class="progress-fill" style="width:${(p.count / maxCount * 100)}%;background:var(--primary);"></div>
                </div>
            </td>
        </tr>
    `).join('');
}

function renderSauceRanking() {
    const container = document.getElementById('sauce-ranking');
    if (!container) return;

    const sauces = {};
    data.orders.filter(o => o.status !== 'cancelled').forEach(o => {
        o.items.forEach(item => {
            if (item.options?.sauces) {
                item.options.sauces.forEach(s => {
                    sauces[s] = (sauces[s] || 0) + 1;
                });
            }
        });
    });

    const sorted = Object.entries(sauces).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const sauceNames = {
        'pink-mayo': 'Pink Mayo',
        'mayonnaise': 'Mayonnaise',
        'honey-mustard': 'Honey Mustard',
        'marinade-verte': 'Marinade verte',
        'piment-doux': 'Piment doux',
        'piment-frais': 'Piment frais',
        'arome-maggi': 'Arôme Maggi'
    };

    if (sorted.length === 0) {
        container.innerHTML = '<p class="text-muted" style="padding:20px;text-align:center;">Pas de données</p>';
        return;
    }

    container.innerHTML = sorted.map(([key, count], i) => {
        const rankClass = i === 0 ? 'gold' : i === 1 ? 'silver' : i === 2 ? 'bronze' : '';
        return `
            <div class="top-list-item">
                <span class="rank ${rankClass}">${i + 1}</span>
                <div class="item-info">
                    <div class="item-name">${sauceNames[key] || key}</div>
                </div>
                <span class="item-value">${count}x</span>
            </div>
        `;
    }).join('');
}

// ==========================================
// ANALYTICS PAGE
// ==========================================

function renderAnalytics() {
    const period = document.getElementById('analytics-period')?.value || 'month';
    const filtered = filterOrdersByPeriod(data.orders, period);
    const active = filtered.filter(o => o.status !== 'cancelled');
    const cancelled = filtered.filter(o => o.status === 'cancelled');

    const days = period === 'week' ? 7 : period === 'month' ? 30 : 90;
    const dailyAvg = active.length / days;
    const cancelRate = filtered.length > 0 ? (cancelled.length / filtered.length * 100) : 0;

    const customerEmails = new Set(active.map(o => o.customer.email));
    const repeatCustomers = [...customerEmails].filter(email =>
        active.filter(o => o.customer.email === email).length > 1
    );
    const recurringRate = customerEmails.size > 0 ? (repeatCustomers.length / customerEmails.size * 100) : 0;

    document.getElementById('analytics-conversion').textContent = '68%';
    document.getElementById('analytics-daily-orders').textContent = dailyAvg.toFixed(1);
    document.getElementById('analytics-cancel-rate').textContent = `${cancelRate.toFixed(1)}%`;
    document.getElementById('analytics-recurring').textContent = `${recurringRate.toFixed(0)}%`;

    renderAnalyticsRevenueChart(active, days);
    renderHourlyChart(active);
    renderPaymentBreakdown(active);
    renderBusiestDays(active);
    renderExtrasBreakdown(active);
}

function updateAnalytics() {
    renderAnalytics();
}

function renderAnalyticsRevenueChart(orders, days) {
    const container = document.getElementById('analytics-revenue-chart');
    if (!container) return;

    const dailyRevenue = {};
    const now = new Date();

    const numBars = Math.min(days, 14);
    for (let i = numBars - 1; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        dailyRevenue[d.toISOString().split('T')[0]] = 0;
    }

    orders.forEach(o => {
        const key = new Date(o.createdAt).toISOString().split('T')[0];
        if (dailyRevenue[key] !== undefined) {
            dailyRevenue[key] += o.total;
        }
    });

    const maxVal = Math.max(...Object.values(dailyRevenue), 1);

    container.innerHTML = Object.entries(dailyRevenue).map(([date, val]) => {
        const d = new Date(date + 'T12:00:00');
        const height = (val / maxVal) * 160;
        return `
            <div class="line-point">
                <div class="line-dot" title="$${val.toFixed(2)}"></div>
                <div class="line-bar" style="height:${Math.max(height, 2)}px;"></div>
                <span class="line-label">${d.getDate()}/${d.getMonth() + 1}</span>
            </div>
        `;
    }).join('');
}

function renderHourlyChart(orders) {
    const container = document.getElementById('hourly-orders-chart');
    if (!container) return;

    const hours = {};
    for (let h = 10; h <= 21; h++) hours[h] = 0;

    orders.forEach(o => {
        const h = new Date(o.createdAt).getHours();
        if (hours[h] !== undefined) hours[h]++;
    });

    const maxVal = Math.max(...Object.values(hours), 1);

    container.innerHTML = Object.entries(hours).map(([hour, count]) => {
        const width = (count / maxVal) * 100;
        return `
            <div class="bar-group">
                <span class="bar-label">${hour}h</span>
                <div class="bar" style="width:${Math.max(width, 2)}%;height:18px;border-radius:4px;"></div>
                <span class="bar-value">${count}</span>
            </div>
        `;
    }).join('');
}

function renderPaymentBreakdown(orders) {
    const container = document.getElementById('payment-breakdown');
    if (!container) return;

    const payments = { cash: 0, card: 0, paypal: 0 };
    orders.forEach(o => {
        payments[o.paymentMethod] = (payments[o.paymentMethod] || 0) + 1;
    });

    const total = Object.values(payments).reduce((s, v) => s + v, 0) || 1;
    const icons = { cash: 'fa-money-bill-wave', card: 'fa-credit-card', paypal: 'fa-paypal' };
    const labels = { cash: 'Comptant', card: 'Carte', paypal: 'PayPal' };
    const colors = { cash: '#27AE60', card: '#3498DB', paypal: '#9B59B6' };

    container.innerHTML = Object.entries(payments).map(([key, count]) => `
        <div class="breakdown-item">
            <div class="breakdown-icon" style="background:${colors[key]}20;color:${colors[key]};">
                <i class="fas ${icons[key]}"></i>
            </div>
            <div class="breakdown-info">
                <div class="breakdown-name">${labels[key]}</div>
                <div class="breakdown-bar">
                    <div class="breakdown-bar-fill" style="width:${count / total * 100}%;background:${colors[key]};"></div>
                </div>
            </div>
            <span class="breakdown-value">${Math.round(count / total * 100)}%</span>
        </div>
    `).join('');
}

function renderBusiestDays(orders) {
    const container = document.getElementById('busiest-days');
    if (!container) return;

    const days = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
    const dayCounts = {};
    days.forEach(d => dayCounts[d] = 0);

    orders.forEach(o => {
        const d = new Date(o.createdAt).getDay();
        dayCounts[days[d]]++;
    });

    const sorted = Object.entries(dayCounts).sort((a, b) => b[1] - a[1]);
    const max = sorted[0]?.[1] || 1;
    const colors = ['#E67E22', '#F39C12', '#3498DB', '#27AE60', '#9B59B6', '#E74C3C', '#1ABC9C'];

    container.innerHTML = sorted.map(([day, count], i) => `
        <div class="breakdown-item">
            <div class="breakdown-icon" style="background:${colors[i]}20;color:${colors[i]};">
                <i class="fas fa-calendar-day"></i>
            </div>
            <div class="breakdown-info">
                <div class="breakdown-name">${day}</div>
                <div class="breakdown-bar">
                    <div class="breakdown-bar-fill" style="width:${count / max * 100}%;background:${colors[i]};"></div>
                </div>
            </div>
            <span class="breakdown-value">${count}</span>
        </div>
    `).join('');
}

function renderExtrasBreakdown(orders) {
    const container = document.getElementById('extras-breakdown');
    if (!container) return;

    const extras = {};
    orders.forEach(o => {
        o.items.filter(i => i.type === 'extra').forEach(item => {
            extras[item.description] = (extras[item.description] || 0) + 1;
        });
    });

    const sorted = Object.entries(extras).sort((a, b) => b[1] - a[1]);
    const max = sorted[0]?.[1] || 1;
    const colors = ['#E67E22', '#3498DB', '#27AE60', '#9B59B6', '#E74C3C', '#F39C12'];

    if (sorted.length === 0) {
        container.innerHTML = '<p class="text-muted" style="padding:20px;text-align:center;">Pas de données</p>';
        return;
    }

    container.innerHTML = sorted.map(([name, count], i) => `
        <div class="breakdown-item">
            <div class="breakdown-icon" style="background:${colors[i % colors.length]}20;color:${colors[i % colors.length]};">
                <i class="fas fa-plus"></i>
            </div>
            <div class="breakdown-info">
                <div class="breakdown-name">${name}</div>
                <div class="breakdown-bar">
                    <div class="breakdown-bar-fill" style="width:${count / max * 100}%;background:${colors[i % colors.length]};"></div>
                </div>
            </div>
            <span class="breakdown-value">${count}x</span>
        </div>
    `).join('');
}

// ==========================================
// NOTIFICATIONS
// ==========================================

function addNotification(message) {
    data.notifications.unshift({
        id: Date.now(),
        message,
        timestamp: new Date().toISOString(),
        read: false
    });
    if (data.notifications.length > 50) data.notifications = data.notifications.slice(0, 50);
    saveData();
    updateNotificationDot();
}

function updateNotificationDot() {
    const dot = document.getElementById('notification-dot');
    const unread = data.notifications.filter(n => !n.read).length;
    dot.classList.toggle('show', unread > 0);
}

function toggleNotifications() {
    const panel = document.getElementById('notification-panel');
    panel.classList.toggle('show');

    if (panel.classList.contains('show')) {
        renderNotifications();
    }
}

function renderNotifications() {
    const list = document.getElementById('notification-list');
    if (data.notifications.length === 0) {
        list.innerHTML = '<div class="notification-item"><span class="notif-text text-muted">Aucune notification</span></div>';
        return;
    }

    list.innerHTML = data.notifications.slice(0, 20).map(n => `
        <div class="notification-item ${n.read ? '' : 'unread'}" onclick="markNotificationRead('${n.id}')">
            <div class="notif-text">${n.message}</div>
            <div class="notif-time">${formatTimeAgo(n.timestamp)}</div>
        </div>
    `).join('');
}

function markNotificationRead(id) {
    const notif = data.notifications.find(n => n.id == id);
    if (notif) notif.read = true;
    saveData();
    renderNotifications();
    updateNotificationDot();
}

function clearNotifications() {
    data.notifications.forEach(n => n.read = true);
    saveData();
    renderNotifications();
    updateNotificationDot();
}

// ==========================================
// GLOBAL SEARCH
// ==========================================

function handleGlobalSearch(value) {
    if (!value || value.length < 2) return;

    const lower = value.toLowerCase();
    const matchedOrder = data.orders.find(o =>
        o.id.includes(value) ||
        `${o.customer.firstName} ${o.customer.lastName}`.toLowerCase().includes(lower)
    );

    if (matchedOrder) {
        navigateTo('orders');
        setTimeout(() => viewOrder(matchedOrder.id), 200);
    }
}

// ==========================================
// HELPER FUNCTIONS
// ==========================================

function getCustomerStats() {
    return data.customers.map(c => {
        const orders = data.orders.filter(o => o.customer.email === c.email);
        const activeOrders = orders.filter(o => o.status !== 'cancelled');
        const totalSpent = activeOrders.reduce((s, o) => s + o.total, 0);
        const lastOrder = orders.length > 0 ?
            orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0].createdAt : null;

        return {
            ...c,
            orderCount: orders.length,
            totalSpent,
            lastOrder
        };
    });
}

function filterOrdersByPeriod(orders, period) {
    const now = new Date();
    let cutoff;

    switch (period) {
        case 'today':
            cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            break;
        case 'week':
            cutoff = new Date(now);
            cutoff.setDate(cutoff.getDate() - 7);
            break;
        case 'month':
            cutoff = new Date(now);
            cutoff.setMonth(cutoff.getMonth() - 1);
            break;
        case 'quarter':
            cutoff = new Date(now);
            cutoff.setMonth(cutoff.getMonth() - 3);
            break;
        case 'all':
        default:
            return orders;
    }

    return orders.filter(o => new Date(o.createdAt) >= cutoff);
}

function isInPeriod(date, period) {
    const now = new Date();
    switch (period) {
        case 'today': return date.toDateString() === now.toDateString();
        case 'week': return (now - date) <= 7 * 86400000;
        case 'month': return (now - date) <= 30 * 86400000;
        case 'all': return true;
        default: return true;
    }
}

function formatDate(dateStr) {
    const d = new Date(dateStr);
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatDateTime(dateStr) {
    const d = new Date(dateStr);
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }) + ' ' +
        d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function formatTimeAgo(dateStr) {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "À l'instant";
    if (mins < 60) return `Il y a ${mins} min`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `Il y a ${hours}h`;
    const days = Math.floor(hours / 24);
    return `Il y a ${days}j`;
}

function downloadCSV(csv, filename) {
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    URL.revokeObjectURL(link.href);
}

function updateBadges() {
    const pendingCount = data.orders.filter(o => o.status === 'new').length;
    const badge = document.getElementById('pending-orders-badge');
    if (badge) {
        badge.textContent = pendingCount;
        badge.style.display = pendingCount > 0 ? 'inline' : 'none';
    }
    updateNotificationDot();
}

function refreshData() {
    loadData();
    renderCurrentPage();
    updateBadges();
    showToast('Données rafraîchies');
}

function showToast(message) {
    const toast = document.createElement('div');
    toast.style.cssText = `
        position: fixed; bottom: 24px; right: 24px; background: var(--secondary);
        color: #fff; padding: 12px 24px; border-radius: 10px; font-size: 0.85rem;
        font-family: Poppins, sans-serif; box-shadow: 0 8px 24px rgba(0,0,0,0.2);
        z-index: 400; animation: slideUp 0.3s ease;
    `;
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transition = 'opacity 0.3s';
        setTimeout(() => toast.remove(), 300);
    }, 2500);
}

// ==========================================
// DEMO DATA GENERATOR
// ==========================================

function generateDemoData() {
    const firstNames = ['Aminata', 'Moussa', 'Fatou', 'Ibrahim', 'Aïcha', 'Ousmane', 'Mariam', 'Abdoulaye', 'Kadiatou', 'Sekou', 'Djénéba', 'Mamadou', 'Binta', 'Cheick', 'Oumou', 'Bakary', 'Rokia', 'Modibo', 'Safiatou', 'Drissa'];
    const lastNames = ['Traoré', 'Coulibaly', 'Diallo', 'Konaté', 'Keita', 'Sidibé', 'Touré', 'Sanogo', 'Dembélé', 'Bamba', 'Diarra', 'Camara', 'Sylla', 'Koné', 'Cissé'];
    const sauces = ['pink-mayo', 'mayonnaise', 'honey-mustard', 'marinade-verte', 'piment-doux', 'piment-frais', 'arome-maggi'];
    const paymentMethods = ['cash', 'card', 'paypal'];
    const statuses = ['new', 'confirmed', 'preparing', 'ready', 'delivered', 'cancelled'];
    const extraTypes = [
        { name: 'Frites', price: 5 },
        { name: 'Alloco', price: 5 },
        { name: 'Bissap', price: 5 },
        { name: 'Gingembre', price: 5 },
        { name: 'Citron-Menthe', price: 5 },
        { name: 'Œuf Bouilli', price: 2 }
    ];

    const customers = [];
    const orders = [];

    for (let i = 0; i < 25; i++) {
        const fn = firstNames[i % firstNames.length];
        const ln = lastNames[Math.floor(Math.random() * lastNames.length)];
        const phone = `+223 ${70 + Math.floor(Math.random() * 10)} ${String(Math.floor(Math.random() * 10000000)).padStart(7, '0')}`;
        const initials = (fn[0] + ln[0]).toUpperCase();
        const lastFour = phone.replace(/\D/g, '').slice(-4);

        const created = new Date();
        created.setDate(created.getDate() - Math.floor(Math.random() * 60));

        customers.push({
            id: `cust_${i + 1}`,
            firstName: fn,
            lastName: ln,
            email: `${fn.toLowerCase()}.${ln.toLowerCase()}@email.com`,
            phone,
            loyaltyNumber: initials + lastFour,
            loyaltyPoints: Math.floor(Math.random() * 200),
            isNew: i > 18,
            createdAt: created.toISOString()
        });
    }

    let orderId = 1000;
    for (let i = 0; i < 65; i++) {
        const customer = customers[Math.floor(Math.random() * customers.length)];
        const orderDate = new Date();
        orderDate.setDate(orderDate.getDate() - Math.floor(Math.random() * 30));
        orderDate.setHours(10 + Math.floor(Math.random() * 11), Math.floor(Math.random() * 60));

        const items = [];
        const numItems = 1 + Math.floor(Math.random() * 3);

        for (let j = 0; j < numItems; j++) {
            const productRoll = Math.random();
            if (productRoll < 0.4) {
                const meat = Math.random() > 0.5 ? 'poulet' : 'boeuf';
                const price = meat === 'poulet' ? 15 : 17;
                const extraMeat = Math.random() > 0.7;
                const selectedSauces = sauces.filter(() => Math.random() > 0.6);
                items.push({
                    type: 'pain',
                    description: `Pain Brochette ${meat === 'poulet' ? 'Poulet' : 'Bœuf'}`,
                    price: price + (extraMeat ? 2 : 0),
                    options: {
                        meat,
                        sauces: selectedSauces,
                        extraMeat
                    }
                });
            } else if (productRoll < 0.65) {
                const base = Math.random() > 0.5 ? 'frites' : 'plantain';
                const meat = Math.random() > 0.5 ? 'poulet' : 'boeuf';
                const extraMeat = Math.random() > 0.7;
                items.push({
                    type: 'box',
                    description: `Box Gourmande ${base} - ${meat}`,
                    price: 20 + (extraMeat ? 2 : 0),
                    options: { base, meat, extraMeat }
                });
            } else if (productRoll < 0.85) {
                const meat = Math.random() > 0.5 ? 'poulet' : 'boeuf';
                items.push({
                    type: 'combo',
                    description: `Formule Combo ${meat === 'poulet' ? 'Poulet' : 'Bœuf'}`,
                    price: 27,
                    options: { meat }
                });
            } else {
                const extra = extraTypes[Math.floor(Math.random() * extraTypes.length)];
                items.push({
                    type: 'extra',
                    description: extra.name,
                    price: extra.price,
                    options: {}
                });
            }
        }

        const total = items.reduce((s, item) => s + item.price, 0);
        const statusWeight = Math.random();
        let status;
        if (statusWeight < 0.08) status = 'new';
        else if (statusWeight < 0.15) status = 'confirmed';
        else if (statusWeight < 0.22) status = 'preparing';
        else if (statusWeight < 0.30) status = 'ready';
        else if (statusWeight < 0.90) status = 'delivered';
        else status = 'cancelled';

        const statusHistory = [{ status: 'new', timestamp: orderDate.toISOString() }];
        const statusIdx = STATUS_FLOW.indexOf(status);
        if (statusIdx > 0) {
            for (let s = 1; s <= statusIdx; s++) {
                const t = new Date(orderDate);
                t.setMinutes(t.getMinutes() + s * (5 + Math.floor(Math.random() * 15)));
                statusHistory.push({ status: STATUS_FLOW[s], timestamp: t.toISOString() });
            }
        }
        if (status === 'cancelled') {
            const t = new Date(orderDate);
            t.setMinutes(t.getMinutes() + 10 + Math.floor(Math.random() * 30));
            statusHistory.push({ status: 'cancelled', timestamp: t.toISOString() });
        }

        const notes = ['', '', '', '', 'Pas de piment svp', 'Extra sauce', 'Bien cuit', 'Allergie arachides', ''][Math.floor(Math.random() * 9)];

        orders.push({
            id: String(orderId++),
            customer: {
                firstName: customer.firstName,
                lastName: customer.lastName,
                email: customer.email,
                phone: customer.phone,
                loyaltyNumber: customer.loyaltyNumber
            },
            items,
            total,
            paymentMethod: paymentMethods[Math.floor(Math.random() * paymentMethods.length)],
            status,
            statusHistory,
            specialNotes: notes,
            createdAt: orderDate.toISOString()
        });
    }

    data = {
        orders,
        customers,
        notifications: [
            { id: 1, message: 'Nouvelle commande #1064 reçue', timestamp: new Date().toISOString(), read: false },
            { id: 2, message: 'Commande #1062 prête pour livraison', timestamp: new Date(Date.now() - 3600000).toISOString(), read: false },
            { id: 3, message: '3 nouveaux clients cette semaine', timestamp: new Date(Date.now() - 86400000).toISOString(), read: true },
        ]
    };

    saveData();
    renderCurrentPage();
    updateBadges();
    showToast('Données démo générées avec succès!');
}

function clearAllData() {
    if (confirm('Effacer toutes les données ? Cette action est irréversible.')) {
        data = { orders: [], customers: [], notifications: [] };
        saveData();
        renderCurrentPage();
        updateBadges();
        showToast('Toutes les données ont été effacées');
    }
}

// ==========================================
// SETTINGS MANAGEMENT
// ==========================================

let settingsMap = null;
let settingsMarker = null;
let settingsSearchTimeout = null;

function getDefaultSettings() {
    return {
        restaurantName: 'Bread Bros',
        restaurantAddress: '',
        restaurantLat: 45.4765,
        restaurantLng: -75.7013,
        openDays: 'Mardi,Mercredi,Jeudi,Vendredi,Samedi',
        openTime: '10:00',
        closeTime: '21:00',
        deliverySlots: [{ start: '11:00', end: '13:00' }, { start: '17:00', end: '20:00' }],
        deliveryHours: '11h00-13h00 & 17h00-20h00',
        ordersOpen: true,
        squareEnabled: false,
        squareAppId: '',
        squareAccessToken: '',
        squareLocationId: '',
        squareEnv: 'sandbox'
    };
}

function loadSettings() {
    const stored = localStorage.getItem(SETTINGS_KEY);
    const s = stored ? JSON.parse(stored) : getDefaultSettings();

    // Migrate old Bamako defaults to Gatineau
    if (s.restaurantLat && Math.abs(s.restaurantLat - 12.6392) < 0.01) {
        s.restaurantLat = 45.4765;
        s.restaurantLng = -75.7013;
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
    }

    const el = (id) => document.getElementById(id);

    if (el('setting-restaurant-name')) el('setting-restaurant-name').value = s.restaurantName || '';
    if (el('setting-restaurant-address')) el('setting-restaurant-address').value = s.restaurantAddress || '';
    if (el('setting-restaurant-lat')) el('setting-restaurant-lat').value = s.restaurantLat || 45.4765;
    if (el('setting-restaurant-lng')) el('setting-restaurant-lng').value = s.restaurantLng || -75.7013;
    if (el('setting-orders-open')) el('setting-orders-open').checked = s.ordersOpen !== false;
    if (el('setting-square-enabled')) el('setting-square-enabled').checked = s.squareEnabled || false;
    if (el('setting-square-app-id')) el('setting-square-app-id').value = s.squareAppId || '';
    if (el('setting-square-access-token')) el('setting-square-access-token').value = s.squareAccessToken || '';
    if (el('setting-square-location-id')) el('setting-square-location-id').value = s.squareLocationId || '';
    if (el('setting-square-env')) el('setting-square-env').value = s.squareEnv || 'sandbox';

    // Days picker
    const days = (s.openDays || '').split(',').map(d => d.trim());
    document.querySelectorAll('.day-btn').forEach(btn => {
        btn.classList.toggle('active', days.includes(btn.dataset.day));
    });
    updateDaysSummary();

    // Hours picker
    const [openH, openM] = (s.openTime || '10:00').split(':');
    const [closeH, closeM] = (s.closeTime || '21:00').split(':');
    if (el('setting-open-hour')) el('setting-open-hour').value = openH;
    if (el('setting-open-min')) el('setting-open-min').value = openM;
    if (el('setting-close-hour')) el('setting-close-hour').value = closeH;
    if (el('setting-close-min')) el('setting-close-min').value = closeM;
    updateHoursSummary();

    // Delivery slots
    if (s.deliverySlots && s.deliverySlots.length > 0) {
        rebuildDeliverySlots(s.deliverySlots);
    }
    updateDeliverySlotsSummary();

    const latV = s.restaurantLat || 45.4765;
    const lngV = s.restaurantLng || -75.7013;
    const latD = document.getElementById('coord-lat-display');
    const lngD = document.getElementById('coord-lng-display');
    if (latD) latD.textContent = latV.toFixed ? latV.toFixed(6) : latV;
    if (lngD) lngD.textContent = lngV.toFixed ? lngV.toFixed(6) : lngV;

    updateOrderControlUI(s.ordersOpen !== false);
    toggleSquareFields();
    initSettingsMap(latV, lngV);
}

function saveSettings() {
    const days = [];
    document.querySelectorAll('.day-btn.active').forEach(btn => days.push(btn.dataset.day));

    const openTime = (document.getElementById('setting-open-hour')?.value || '10') + ':' + (document.getElementById('setting-open-min')?.value || '00');
    const closeTime = (document.getElementById('setting-close-hour')?.value || '21') + ':' + (document.getElementById('setting-close-min')?.value || '00');

    const deliverySlots = [];
    document.querySelectorAll('.delivery-slot').forEach(slot => {
        const sh = slot.querySelector('.ds-start-h')?.value || '11';
        const sm = slot.querySelector('.ds-start-m')?.value || '00';
        const eh = slot.querySelector('.ds-end-h')?.value || '13';
        const em = slot.querySelector('.ds-end-m')?.value || '00';
        deliverySlots.push({ start: sh + ':' + sm, end: eh + ':' + em });
    });

    const deliveryHours = deliverySlots.map(s => s.start.replace(':', 'h') + '-' + s.end.replace(':', 'h')).join(' & ');

    const settings = {
        restaurantName: document.getElementById('setting-restaurant-name')?.value || 'Bread Bros',
        restaurantAddress: document.getElementById('setting-restaurant-address')?.value || '',
        restaurantLat: parseFloat(document.getElementById('setting-restaurant-lat')?.value) || 45.4765,
        restaurantLng: parseFloat(document.getElementById('setting-restaurant-lng')?.value) || -75.7013,
        openDays: days.join(','),
        openTime,
        closeTime,
        deliverySlots,
        deliveryHours,
        ordersOpen: document.getElementById('setting-orders-open')?.checked !== false,
        squareEnabled: document.getElementById('setting-square-enabled')?.checked || false,
        squareAppId: document.getElementById('setting-square-app-id')?.value || '',
        squareAccessToken: document.getElementById('setting-square-access-token')?.value || '',
        squareLocationId: document.getElementById('setting-square-location-id')?.value || '',
        squareEnv: document.getElementById('setting-square-env')?.value || 'sandbox'
    };

    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    showToast('Paramètres enregistrés!');
}

// Days picker
function toggleDay(btn) {
    btn.classList.toggle('active');
    updateDaysSummary();
}

function updateDaysSummary() {
    const active = [];
    document.querySelectorAll('.day-btn.active').forEach(btn => active.push(btn.dataset.day));
    const el = document.getElementById('days-summary');
    if (el) el.textContent = active.length > 0 ? active.join(', ') : 'Aucun jour sélectionné';
}

// Hours picker
function updateHoursSummary() {
    const oh = document.getElementById('setting-open-hour')?.value || '10';
    const om = document.getElementById('setting-open-min')?.value || '00';
    const ch = document.getElementById('setting-close-hour')?.value || '21';
    const cm = document.getElementById('setting-close-min')?.value || '00';
    const el = document.getElementById('hours-summary');
    if (el) el.textContent = `${oh}h${om} — ${ch}h${cm}`;
}

// Delivery slots
function updateDeliverySlotsSummary() {
    const parts = [];
    document.querySelectorAll('.delivery-slot').forEach(slot => {
        const sh = slot.querySelector('.ds-start-h')?.value || '11';
        const sm = slot.querySelector('.ds-start-m')?.value || '00';
        const eh = slot.querySelector('.ds-end-h')?.value || '13';
        const em = slot.querySelector('.ds-end-m')?.value || '00';
        parts.push(`${sh}h${sm}-${eh}h${em}`);
    });
    const el = document.getElementById('delivery-slots-summary');
    if (el) el.textContent = parts.length > 0 ? parts.join(' & ') : 'Aucune plage définie';
}

function addDeliverySlot() {
    const container = document.getElementById('delivery-slots');
    const idx = container.children.length;
    const div = document.createElement('div');
    div.className = 'delivery-slot';
    div.dataset.index = idx;
    div.innerHTML = `
        <div class="hours-picker compact">
            <div class="time-input-group">
                <select class="ds-start-h" onchange="updateDeliverySlotsSummary()">${hourOptions(11)}</select>
                <span>:</span>
                <select class="ds-start-m" onchange="updateDeliverySlotsSummary()">${minOptions('00')}</select>
            </div>
            <span class="slot-arrow">&rarr;</span>
            <div class="time-input-group">
                <select class="ds-end-h" onchange="updateDeliverySlotsSummary()">${hourOptions(14)}</select>
                <span>:</span>
                <select class="ds-end-m" onchange="updateDeliverySlotsSummary()">${minOptions('00')}</select>
            </div>
        </div>
        <button class="btn-icon danger" onclick="removeDeliverySlot(this)" title="Supprimer"><i class="fas fa-times"></i></button>
    `;
    container.appendChild(div);
    updateDeliverySlotsSummary();
}

function removeDeliverySlot(btn) {
    btn.closest('.delivery-slot').remove();
    updateDeliverySlotsSummary();
}

function rebuildDeliverySlots(slots) {
    const container = document.getElementById('delivery-slots');
    if (!container) return;
    container.innerHTML = '';
    slots.forEach(s => {
        const [sh, sm] = s.start.split(':');
        const [eh, em] = s.end.split(':');
        const div = document.createElement('div');
        div.className = 'delivery-slot';
        div.innerHTML = `
            <div class="hours-picker compact">
                <div class="time-input-group">
                    <select class="ds-start-h" onchange="updateDeliverySlotsSummary()">${hourOptions(parseInt(sh))}</select>
                    <span>:</span>
                    <select class="ds-start-m" onchange="updateDeliverySlotsSummary()">${minOptions(sm)}</select>
                </div>
                <span class="slot-arrow">&rarr;</span>
                <div class="time-input-group">
                    <select class="ds-end-h" onchange="updateDeliverySlotsSummary()">${hourOptions(parseInt(eh))}</select>
                    <span>:</span>
                    <select class="ds-end-m" onchange="updateDeliverySlotsSummary()">${minOptions(em)}</select>
                </div>
            </div>
            <button class="btn-icon danger" onclick="removeDeliverySlot(this)" title="Supprimer"><i class="fas fa-times"></i></button>
        `;
        container.appendChild(div);
    });
}

function hourOptions(selected) {
    let html = '';
    for (let h = 6; h <= 23; h++) {
        const v = String(h).padStart(2, '0');
        html += `<option value="${v}"${h === selected ? ' selected' : ''}>${v}</option>`;
    }
    html += `<option value="00"${selected === 0 ? ' selected' : ''}>00</option>`;
    return html;
}

function minOptions(selected) {
    return ['00', '15', '30', '45'].map(m =>
        `<option value="${m}"${m === selected ? ' selected' : ''}>${m}</option>`
    ).join('');
}

// Settings Map
function initSettingsMap(lat, lng) {
    if (settingsMap) {
        settingsMap.setView([lat, lng], 14);
        if (settingsMarker) settingsMarker.setLatLng([lat, lng]);
        return;
    }

    const mapEl = document.getElementById('settings-map');
    if (!mapEl || typeof L === 'undefined') return;

    settingsMap = L.map('settings-map').setView([lat, lng], 14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap'
    }).addTo(settingsMap);

    const icon = L.divIcon({
        html: '<div style="background:#E67E22;color:white;width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:18px;box-shadow:0 2px 8px rgba(0,0,0,0.3);border:3px solid white;"><i class="fas fa-store"></i></div>',
        iconSize: [40, 40],
        iconAnchor: [20, 20],
        className: ''
    });

    settingsMarker = L.marker([lat, lng], { icon, draggable: true }).addTo(settingsMap);

    settingsMarker.on('dragend', function () {
        const pos = settingsMarker.getLatLng();
        updateCoords(pos.lat, pos.lng);
        reverseGeocodeSettings(pos.lat, pos.lng);
    });

    settingsMap.on('click', function (e) {
        settingsMarker.setLatLng(e.latlng);
        updateCoords(e.latlng.lat, e.latlng.lng);
        reverseGeocodeSettings(e.latlng.lat, e.latlng.lng);
    });
}

function searchSettingsAddress(query) {
    if (settingsSearchTimeout) clearTimeout(settingsSearchTimeout);
    const container = document.getElementById('setting-address-suggestions');
    if (query.length < 2) { container.classList.remove('show'); return; }

    settingsSearchTimeout = setTimeout(() => {
        fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5&countrycodes=ca`, {
            headers: { 'Accept-Language': 'fr' }
        })
        .then(r => r.json())
        .then(results => {
            if (results.length === 0) {
                container.innerHTML = '<div class="setting-addr-item"><i class="fas fa-info-circle"></i>Aucun résultat</div>';
            } else {
                container.innerHTML = results.map(r =>
                    `<div class="setting-addr-item" onclick="selectSettingsAddress(${r.lat}, ${r.lon}, '${r.display_name.replace(/'/g, "\\'")}')">
                        <i class="fas fa-map-marker-alt"></i><span>${r.display_name}</span>
                    </div>`
                ).join('');
            }
            container.classList.add('show');
        })
        .catch(() => {});
    }, 400);
}

function selectSettingsAddress(lat, lon, name) {
    document.getElementById('setting-restaurant-address').value = name;
    document.getElementById('setting-address-suggestions').classList.remove('show');
    updateCoords(parseFloat(lat), parseFloat(lon));
    if (settingsMap && settingsMarker) {
        settingsMap.setView([lat, lon], 15);
        settingsMarker.setLatLng([lat, lon]);
    }
}

function updateCoords(lat, lng) {
    document.getElementById('setting-restaurant-lat').value = lat.toFixed(6);
    document.getElementById('setting-restaurant-lng').value = lng.toFixed(6);
    const latD = document.getElementById('coord-lat-display');
    const lngD = document.getElementById('coord-lng-display');
    if (latD) latD.textContent = lat.toFixed(6);
    if (lngD) lngD.textContent = lng.toFixed(6);
}

function reverseGeocodeSettings(lat, lng) {
    fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`, {
        headers: { 'Accept-Language': 'fr' }
    })
    .then(r => r.json())
    .then(result => {
        if (result.display_name) {
            document.getElementById('setting-restaurant-address').value = result.display_name;
        }
    })
    .catch(() => {});
}

function detectRestaurantPosition() {
    if (!navigator.geolocation) { showToast('Géolocalisation non supportée'); return; }
    navigator.geolocation.getCurrentPosition(
        function (pos) {
            const lat = pos.coords.latitude;
            const lng = pos.coords.longitude;
            updateCoords(lat, lng);
            if (settingsMap && settingsMarker) {
                settingsMap.setView([lat, lng], 15);
                settingsMarker.setLatLng([lat, lng]);
            }
            reverseGeocodeSettings(lat, lng);
            showToast('Position détectée!');
        },
        function () { showToast('Impossible de détecter la position'); },
        { enableHighAccuracy: true, timeout: 10000 }
    );
}

// Order control
function toggleOrdersOpen(isOpen) {
    updateOrderControlUI(isOpen);
    const stored = localStorage.getItem(SETTINGS_KEY);
    const settings = stored ? JSON.parse(stored) : getDefaultSettings();
    settings.ordersOpen = isOpen;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    showToast(isOpen ? 'Commandes ouvertes!' : 'Commandes fermées!');
}

function updateOrderControlUI(isOpen) {
    const card = document.getElementById('order-control-card');
    const status = document.getElementById('order-control-status');
    if (card) card.style.borderColor = isOpen ? 'var(--accent)' : 'var(--danger)';
    if (status) {
        status.innerHTML = isOpen
            ? 'Les commandes sont actuellement <strong style="color:#27AE60;">ouvertes</strong>'
            : 'Les commandes sont actuellement <strong style="color:#E74C3C;">fermées</strong>';
    }
}

function toggleSquareFields() {
    const enabled = document.getElementById('setting-square-enabled')?.checked;
    const fields = document.getElementById('square-fields');
    if (fields) fields.style.display = enabled ? 'block' : 'none';
}
