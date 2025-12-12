// Dynamic API URL - works in both development and production
const API_BASE_URL = (() => {
    // Check if file is opened directly (file:// protocol)
    if (window.location.protocol === 'file:') {
        console.warn('⚠️ File opened directly. Please use a local server (e.g., http://localhost:3000)');
        // Default to localhost backend
        return 'http://localhost:8080/api';
    }
    
    // Check if running in production (has domain, not localhost)
    if (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
        // Production: use same origin (frontend and backend on same domain via Nginx)
        return `${window.location.protocol}//${window.location.host}/api`;
    }
    // Development: use localhost
    return 'http://localhost:8080/api';
})();

// Log API configuration on load
console.log('🌐 API Configuration:');
console.log('  - API Base URL:', API_BASE_URL);
console.log('  - Current Origin:', window.location.origin);
console.log('  - Protocol:', window.location.protocol);

// API Error Handler
async function handleApiError(response, defaultMessage = 'An error occurred') {
    try {
        const errorData = await response.json();
        return errorData.message || errorData.error || defaultMessage;
    } catch (e) {
        try {
            const errorText = await response.text();
            return errorText || defaultMessage;
        } catch (e2) {
            return `${defaultMessage} (Status: ${response.status})`;
        }
    }
}

// Enhanced network error handler
function getNetworkErrorMessage(error, apiUrl) {
    console.error('Network Error Details:', {
        message: error.message,
        apiUrl: apiUrl,
        stack: error.stack
    });
    
    if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
        return `Cannot connect to backend server.

Please check:
1. Backend is running on ${apiUrl.replace('/api', '')}
2. CORS is enabled
3. No firewall blocking the connection

Check browser console for details.`;
    } else if (error.message.includes('CORS')) {
        return `CORS Error: Backend might not be configured to allow requests from this origin.\n\nPlease check CORS configuration in backend.`;
    } else {
        return `Network error: ${error.message}\n\nPlease check your connection and ensure the backend is running.`;
    }
}

// Helper to check token before making authenticated requests
function checkTokenBeforeRequest() {
    if (authToken && isTokenExpired(authToken)) {
        console.warn('⚠️ Token expired before request, clearing auth');
        clearAuth();
        showAuth();
        const errorDiv = document.getElementById('authError');
        if (errorDiv) {
            errorDiv.textContent = 'Your session has expired. Please login again.';
            errorDiv.classList.remove('hidden');
        }
        return false;
    }
    return true;
}

let currentUser = null;
let authToken = null;
let currentFilter = 'ALL';

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    // Check if file is opened directly
    if (window.location.protocol === 'file:') {
        const authSection = document.getElementById('authSection');
        if (authSection) {
            const errorDiv = document.createElement('div');
            errorDiv.className = 'glass-strong rounded-2xl p-6 mb-4 animate-slide-up';
            errorDiv.style.border = '2px solid #ec4899';
            errorDiv.innerHTML = `
                <div class="flex items-center space-x-3 mb-2">
                    <i class="fas fa-exclamation-triangle text-orange-400 text-2xl"></i>
                    <h3 class="text-white font-bold text-lg">⚠️ File Opened Directly</h3>
                </div>
                <p class="text-white text-sm mb-4">
                    You're opening the HTML file directly (file://), which will cause CORS errors.
                </p>
                <p class="text-white text-sm font-semibold mb-2">To fix this, use a local server:</p>
                <ol class="text-white text-sm list-decimal list-inside space-y-1 mb-4">
                    <li>Open terminal/command prompt in the <code class="bg-black bg-opacity-30 px-1 rounded">frontend</code> folder</li>
                    <li>Run: <code class="bg-black bg-opacity-30 px-1 rounded">python -m http.server 8000</code> (or use <code class="bg-black bg-opacity-30 px-1 rounded">start-server.bat</code>)</li>
                    <li>Open: <code class="bg-black bg-opacity-30 px-1 rounded">http://localhost:8000</code> in your browser</li>
                </ol>
                <p class="text-white text-xs opacity-80">
                    Also ensure the backend is running on <code class="bg-black bg-opacity-30 px-1 rounded">http://localhost:8080</code>
                </p>
            `;
            authSection.insertBefore(errorDiv, authSection.firstChild);
        }
    }
    
    checkAuth();
    setupEventListeners();
    checkApiConnection();
});

// Update connection status indicator
function updateConnectionStatus(isConnected, message = '') {
    const statusDiv = document.getElementById('connectionStatus');
    if (!statusDiv) return;
    
    statusDiv.classList.remove('hidden');
    const spans = statusDiv.querySelectorAll('span');
    const indicator = spans[0];
    const text = spans[1];
    
    if (isConnected) {
        indicator.className = 'w-2 h-2 rounded-full bg-green-500';
        text.textContent = message || 'Connected';
        setTimeout(() => {
            statusDiv.classList.add('hidden');
        }, 3000);
    } else {
        indicator.className = 'w-2 h-2 rounded-full bg-red-500 animate-pulse';
        text.textContent = message || 'Backend offline';
    }
}

// Check API connection on startup
async function checkApiConnection() {
    console.log('Checking API connection to:', API_BASE_URL);
    updateConnectionStatus(false, 'Checking connection...');
    
    try {
        // Try to ping the backend auth endpoint
        const response = await fetch(`${API_BASE_URL}/auth/login`, {
            method: 'POST',
            mode: 'cors',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ username: 'test', password: 'test' }),
        });
        // Even if it fails with 401, it means the API is reachable
        if (response.status === 0) {
            console.error('❌ Backend not reachable at:', API_BASE_URL);
            console.error('Please ensure:');
            console.error('1. Backend is running on port 8080');
            console.error('2. CORS is properly configured');
            console.error('3. No firewall is blocking the connection');
            updateConnectionStatus(false, 'Backend not reachable');
        } else {
            console.log('✅ Backend is reachable (Status:', response.status + ')');
            updateConnectionStatus(true, 'Connected');
        }
    } catch (error) {
        console.error('❌ API connection check failed:', error.message);
        console.error('API URL:', API_BASE_URL);
        console.error('Error details:', error);
        updateConnectionStatus(false, 'Connection failed');
        
        // Show helpful message if file:// protocol
        if (window.location.protocol === 'file:') {
            console.error('⚠️ IMPORTANT: You are opening the file directly (file://).');
            console.error('This will cause CORS errors. Please use a local server:');
            console.error('  - Run: python -m http.server 8000 (in frontend folder)');
            console.error('  - Or use: npm install -g http-server && http-server');
            console.error('  - Then open: http://localhost:8000');
        }
    }
}

// Loader functions
function showLoader(message = 'Loading') {
    const loader = document.getElementById('globalLoader');
    const loaderText = loader.querySelector('.loader-text');
    if (loaderText) {
        loaderText.innerHTML = `${message}<span class="loader-dots"><span></span><span></span><span></span></span>`;
    }
    loader.classList.add('active');
}

function hideLoader() {
    const loader = document.getElementById('globalLoader');
    loader.classList.remove('active');
}

function setButtonLoading(button, isLoading) {
    if (isLoading) {
        button.classList.add('btn-loading');
        button.disabled = true;
        const originalText = button.innerHTML;
        button.setAttribute('data-original-text', originalText);
        button.innerHTML = '<span style="opacity: 0;">' + originalText + '</span>';
    } else {
        button.classList.remove('btn-loading');
        button.disabled = false;
        const originalText = button.getAttribute('data-original-text');
        if (originalText) {
            button.innerHTML = originalText;
            button.removeAttribute('data-original-text');
        }
    }
}

// ============================================
// IMPRESSIVE TOAST NOTIFICATION SYSTEM
// ============================================

/**
 * Show an impressive toast notification
 * @param {string} message - Message to display
 * @param {string} type - Type: 'success', 'error', 'warning', 'info'
 * @param {string} title - Optional title
 * @param {number} duration - Duration in milliseconds (default: 4000)
 */
function showToast(message, type = 'info', title = null, duration = 4000) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    
    // Create toast element
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    // Icons for different types
    const icons = {
        success: 'fa-check-circle',
        error: 'fa-exclamation-circle',
        warning: 'fa-exclamation-triangle',
        info: 'fa-info-circle'
    };
    
    // Default titles
    const titles = {
        success: 'Success!',
        error: 'Error',
        warning: 'Warning',
        info: 'Info'
    };
    
    const toastTitle = title || titles[type] || 'Notification';
    
    toast.innerHTML = `
        <i class="fas ${icons[type]} toast-icon"></i>
        <div class="toast-content">
            <div class="toast-title">${escapeHtml(toastTitle)}</div>
            <div class="toast-message">${escapeHtml(message)}</div>
        </div>
        <button class="toast-close" onclick="removeToast(this.parentElement)">
            <i class="fas fa-times"></i>
        </button>
    `;
    
    container.appendChild(toast);
    
    // Auto remove after duration
    setTimeout(() => {
        removeToast(toast);
    }, duration);
    
    return toast;
}

/**
 * Remove toast with animation
 */
function removeToast(toast) {
    if (!toast) return;
    toast.classList.add('exiting');
    setTimeout(() => {
        if (toast.parentElement) {
            toast.parentElement.removeChild(toast);
        }
    }, 300);
}

// ============================================
// IMPRESSIVE CONFIRMATION DIALOG
// ============================================

/**
 * Show impressive confirmation dialog (replaces confirm())
 * @param {string} message - Confirmation message
 * @param {string} title - Optional title (default: "Confirm Action")
 * @returns {Promise<boolean>} - Promise that resolves to true if confirmed, false if cancelled
 */
function showConfirm(message, title = 'Confirm Action') {
    return new Promise((resolve) => {
        const overlay = document.getElementById('confirmOverlay');
        const titleEl = document.getElementById('confirmTitle');
        const messageEl = document.getElementById('confirmMessage');
        const cancelBtn = document.getElementById('confirmCancel');
        const okBtn = document.getElementById('confirmOk');
        
        if (!overlay) {
            // Fallback to native confirm if overlay doesn't exist
            resolve(confirm(message));
            return;
        }
        
        // Set content
        titleEl.textContent = title;
        messageEl.textContent = message;
        
        // Show overlay
        overlay.classList.add('active');
        
        // Remove previous event listeners by cloning
        const newCancelBtn = cancelBtn.cloneNode(true);
        const newOkBtn = okBtn.cloneNode(true);
        cancelBtn.parentNode.replaceChild(newCancelBtn, cancelBtn);
        okBtn.parentNode.replaceChild(newOkBtn, okBtn);
        
        // Add event listeners
        newCancelBtn.addEventListener('click', () => {
            overlay.classList.remove('active');
            resolve(false);
        });
        
        newOkBtn.addEventListener('click', () => {
            overlay.classList.remove('active');
            resolve(true);
        });
        
        // Close on overlay click (outside dialog)
        overlay.addEventListener('click', function closeOnOverlay(e) {
            if (e.target === overlay) {
                overlay.classList.remove('active');
                overlay.removeEventListener('click', closeOnOverlay);
                resolve(false);
            }
        });
        
        // Close on Escape key
        const escapeHandler = (e) => {
            if (e.key === 'Escape') {
                overlay.classList.remove('active');
                document.removeEventListener('keydown', escapeHandler);
                resolve(false);
            }
        };
        document.addEventListener('keydown', escapeHandler);
    });
}

function setupEventListeners() {
    // Amount select change
    document.getElementById('amountSelect').addEventListener('change', (e) => {
        if (e.target.value) {
            document.getElementById('amount').value = e.target.value;
        }
    });

    // Amount input - round to nearest 100
    document.getElementById('amount').addEventListener('input', (e) => {
        let value = parseInt(e.target.value);
        if (value && value % 100 !== 0) {
            e.target.value = Math.round(value / 100) * 100;
        }
    });

    // File input
    document.getElementById('imageFile').addEventListener('change', (e) => {
        const fileName = e.target.files[0]?.name || '';
        document.getElementById('fileName').textContent = fileName;
    });

    // Transaction form submit
    document.getElementById('transactionForm').addEventListener('submit', handleAddTransaction);

    // Logout button
    document.getElementById('logoutBtn').addEventListener('click', handleLogout);
}

function checkAuth() {
    const token = localStorage.getItem('authToken');
    const user = localStorage.getItem('currentUser');
    
    if (token && user) {
        // Check if token is expired (basic check - decode JWT payload)
        if (isTokenExpired(token)) {
            console.log('⚠️ Token expired, clearing storage');
            clearAuth();
            showAuth();
            return;
        }
        
        authToken = token;
        currentUser = JSON.parse(user);
        showHome();
    } else {
        showAuth();
    }
}

function isTokenExpired(token) {
    try {
        // Decode JWT payload (base64)
        const payload = JSON.parse(atob(token.split('.')[1]));
        const exp = payload.exp * 1000; // Convert to milliseconds
        const now = Date.now();
        return exp < now;
    } catch (e) {
        // If we can't parse the token, assume it's invalid
        console.error('Error checking token expiration:', e);
        return true;
    }
}

function clearAuth() {
    localStorage.removeItem('authToken');
    localStorage.removeItem('currentUser');
    authToken = null;
    currentUser = null;
}

function showAuth() {
    document.getElementById('authSection').classList.remove('hidden');
    document.getElementById('homeSection').classList.add('hidden');
    document.getElementById('logoutBtn').classList.add('hidden');
    document.getElementById('userInfo').classList.add('hidden');
}

function showHome() {
    document.getElementById('authSection').classList.add('hidden');
    document.getElementById('homeSection').classList.remove('hidden');
    document.getElementById('logoutBtn').classList.remove('hidden');
    document.getElementById('userInfo').textContent = `Welcome, ${currentUser.username}`;
    document.getElementById('userInfo').classList.remove('hidden');
    
    // Set default filter button as active
    document.querySelectorAll('[onclick^="filterTransactions"]').forEach(btn => {
        btn.classList.remove('filter-active');
        const onclickAttr = btn.getAttribute('onclick');
        if (onclickAttr && onclickAttr.includes(`'${currentFilter}'`)) {
            btn.classList.add('filter-active');
        }
    });
    
    loadTransactions();
    loadStatistics(); // Load statistics when showing home
}

function showLogin() {
    document.getElementById('loginForm').classList.remove('hidden');
    document.getElementById('registerForm').classList.add('hidden');
    document.getElementById('authError').classList.add('hidden');
}

function showRegister() {
    document.getElementById('loginForm').classList.add('hidden');
    document.getElementById('registerForm').classList.remove('hidden');
    document.getElementById('authError').classList.add('hidden');
}

async function handleLogin() {
    const username = document.getElementById('loginUsername').value;
    const password = document.getElementById('loginPassword').value;
    const errorDiv = document.getElementById('authError');
    const loginButton = document.querySelector('button[onclick="handleLogin()"]');

    if (!username || !password) {
        errorDiv.textContent = 'Please fill in all fields';
        errorDiv.classList.remove('hidden');
        return;
    }

    setButtonLoading(loginButton, true);
    showLoader('Logging in');

    try {
        console.log('🔵 Making login request to:', `${API_BASE_URL}/auth/login`);
        const response = await fetch(`${API_BASE_URL}/auth/login`, {
            method: 'POST',
            mode: 'cors',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ username, password }),
        });
        console.log('🔵 Login response status:', response.status, response.statusText);

        if (!response.ok && response.status === 0) {
            errorDiv.textContent = 'CORS Error: Backend might not be running or CORS not configured. Check console for details.';
            errorDiv.classList.remove('hidden');
            console.error('CORS Error - Check if backend is running on http://localhost:8080');
            hideLoader();
            setButtonLoading(loginButton, false);
            return;
        }

        const data = await response.json();

        if (response.ok) {
            authToken = data.token;
            currentUser = {
                id: data.id,
                username: data.username,
                email: data.email,
                role: data.role,
            };
            localStorage.setItem('authToken', authToken);
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            hideLoader();
            setButtonLoading(loginButton, false);
            showHome();
        } else {
            errorDiv.textContent = data.message || 'Invalid credentials';
            errorDiv.classList.remove('hidden');
            hideLoader();
            setButtonLoading(loginButton, false);
        }
    } catch (error) {
        const errorMessage = getNetworkErrorMessage(error, API_BASE_URL);
        errorDiv.textContent = errorMessage;
        errorDiv.classList.remove('hidden');
        console.error('Login error:', error);
        hideLoader();
        setButtonLoading(loginButton, false);
    }
}

async function handleRegister() {
    const username = document.getElementById('registerUsername').value;
    const email = document.getElementById('registerEmail').value;
    const password = document.getElementById('registerPassword').value;
    const errorDiv = document.getElementById('authError');
    const registerButton = document.querySelector('button[onclick="handleRegister()"]');

    if (!username || !email || !password) {
        errorDiv.textContent = 'Please fill in all fields';
        errorDiv.classList.remove('hidden');
        return;
    }

    if (password.length < 6) {
        errorDiv.textContent = 'Password must be at least 6 characters';
        errorDiv.classList.remove('hidden');
        return;
    }

    setButtonLoading(registerButton, true);
    showLoader('Creating account');

    try {
        console.log('🔵 Making register request to:', `${API_BASE_URL}/auth/register`);
        const response = await fetch(`${API_BASE_URL}/auth/register`, {
            method: 'POST',
            mode: 'cors',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ username, email, password }),
        });
        console.log('🔵 Register response status:', response.status, response.statusText);

        if (!response.ok && response.status === 0) {
            errorDiv.textContent = 'CORS Error: Backend might not be running or CORS not configured. Check console for details.';
            errorDiv.classList.remove('hidden');
            console.error('CORS Error - Check if backend is running on http://localhost:8080');
            hideLoader();
            setButtonLoading(registerButton, false);
            return;
        }

        const data = await response.json();

        if (response.ok) {
            authToken = data.token;
            currentUser = {
                id: data.id,
                username: data.username,
                email: data.email,
                role: data.role,
            };
            localStorage.setItem('authToken', authToken);
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            hideLoader();
            setButtonLoading(registerButton, false);
            showHome();
        } else {
            errorDiv.textContent = data.message || 'Registration failed';
            errorDiv.classList.remove('hidden');
            hideLoader();
            setButtonLoading(registerButton, false);
        }
    } catch (error) {
        const errorMessage = getNetworkErrorMessage(error, API_BASE_URL);
        errorDiv.textContent = errorMessage;
        errorDiv.classList.remove('hidden');
        console.error('Register error:', error);
        hideLoader();
        setButtonLoading(registerButton, false);
    }
}

function handleLogout() {
    clearAuth();
    showAuth();
}

async function handleAddTransaction(e) {
    e.preventDefault();

    // Check token before making request
    if (!checkTokenBeforeRequest()) {
        return;
    }

    const personName = document.getElementById('personName').value;
    const amount = parseFloat(document.getElementById('amount').value);
    const type = document.querySelector('input[name="type"]:checked')?.value;
    const imageFile = document.getElementById('imageFile').files[0];
    const submitButton = e.target.querySelector('button[type="submit"]');

    if (!personName || !amount || !type) {
        showToast('Please fill in all required fields', 'warning', 'Validation Error');
        return;
    }

    setButtonLoading(submitButton, true);
    showLoader('Saving transaction');

    try {
        const formData = new FormData();
        // Send transaction data as JSON string (backend expects String)
        const transactionData = JSON.stringify({
            personName,
            amount,
            type,
        });
        formData.append('transaction', transactionData);

        if (imageFile) {
            formData.append('image', imageFile);
        }

        console.log('🔵 Making transaction request to:', `${API_BASE_URL}/transactions`);
        const response = await fetch(`${API_BASE_URL}/transactions`, {
            method: 'POST',
            mode: 'cors',
            headers: {
                'Authorization': `Bearer ${authToken}`,
            },
            body: formData,
        });
        console.log('🔵 Transaction response status:', response.status, response.statusText);

        if (response.ok) {
            document.getElementById('transactionForm').reset();
            document.getElementById('fileName').textContent = '';
            document.getElementById('amountSelect').value = '';
            hideLoader();
            setButtonLoading(submitButton, false);
            loadTransactions();
            loadStatistics(); // Reload statistics after adding transaction
            showToast('Transaction added successfully!', 'success', 'Success!', 3000);
        } else if (response.status === 401) {
            // Token expired or invalid - clear auth and redirect to login
            console.warn('⚠️ Unauthorized - token may be expired');
            hideLoader();
            setButtonLoading(submitButton, false);
            clearAuth();
            showAuth();
            const errorDiv = document.getElementById('authError');
            if (errorDiv) {
                errorDiv.textContent = 'Your session has expired. Please login again.';
                errorDiv.classList.remove('hidden');
            }
        } else {
            const errorMessage = await handleApiError(response, 'Failed to add transaction');
            hideLoader();
            setButtonLoading(submitButton, false);
            showToast(errorMessage, 'error', 'Transaction Failed');
            console.error('Transaction error details:', {
                status: response.status,
                statusText: response.statusText,
                url: response.url,
                message: errorMessage
            });
        }
    } catch (error) {
        hideLoader();
        setButtonLoading(submitButton, false);
        const errorMessage = getNetworkErrorMessage(error, API_BASE_URL);
        showToast(errorMessage, 'error', 'Network Error');
        console.error('Add transaction error:', error);
    }
}

async function loadTransactions() {
    // Check token before making request
    if (!checkTokenBeforeRequest()) {
        return;
    }
    
    const container = document.getElementById('transactionsList');
    
    // Show skeleton loaders
    container.innerHTML = `
        <div class="skeleton-loader"></div>
        <div class="skeleton-loader"></div>
        <div class="skeleton-loader"></div>
    `;
    
    try {
        let url = `${API_BASE_URL}/transactions`;
        // Use backend filtering if filter is not ALL
        if (currentFilter !== 'ALL') {
            url = `${API_BASE_URL}/transactions/type/${currentFilter}`;
        }
        
        console.log('🔵 Making fetch transactions request to:', url);
        const response = await fetch(url, {
            method: 'GET',
            mode: 'cors',
            headers: {
                'Authorization': `Bearer ${authToken}`,
            },
        });
        console.log('🔵 Fetch transactions response status:', response.status, response.statusText);

        if (response.ok) {
            const transactions = await response.json();
            displayTransactions(transactions);
        } else if (response.status === 401) {
            // Token expired or invalid - clear auth and redirect to login
            console.warn('⚠️ Unauthorized - token may be expired');
            clearAuth();
            showAuth();
            const errorDiv = document.getElementById('authError');
            if (errorDiv) {
                errorDiv.textContent = 'Your session has expired. Please login again.';
                errorDiv.classList.remove('hidden');
            }
        } else {
            console.error('Failed to load transactions');
            const errorText = await response.text();
            console.error('Error response:', errorText);
            container.innerHTML = `
                <div class="glass-strong rounded-2xl p-8 text-center animate-slide-up">
                    <i class="fas fa-exclamation-triangle text-orange-400 text-5xl mb-4"></i>
                    <p class="text-white text-lg font-medium">Failed to load transactions. Please try again.</p>
                </div>
            `;
        }
    } catch (error) {
        console.error('Load transactions error:', error);
        const errorMessage = getNetworkErrorMessage(error, API_BASE_URL);
        container.innerHTML = `
            <div class="glass-strong rounded-2xl p-8 text-center animate-slide-up">
                <i class="fas fa-exclamation-triangle text-orange-400 text-5xl mb-4"></i>
                <p class="text-white text-lg font-medium mb-2">Network Error</p>
                <p class="text-white text-sm opacity-80 whitespace-pre-line">${escapeHtml(errorMessage)}</p>
                <button onclick="loadTransactions()" class="mt-4 glass-strong px-6 py-2 rounded-lg text-white btn-glow">
                    <i class="fas fa-redo mr-2"></i>Retry
                </button>
            </div>
        `;
    }
}

// New function to load statistics
async function loadStatistics() {
    // Check token before making request
    if (!checkTokenBeforeRequest()) {
        return;
    }
    
    const statsSection = document.getElementById('statisticsSection');
    statsSection.classList.remove('hidden');
    
    try {
        console.log('🔵 Making fetch statistics request to:', `${API_BASE_URL}/statistics`);
        const response = await fetch(`${API_BASE_URL}/statistics`, {
            method: 'GET',
            mode: 'cors',
            headers: {
                'Authorization': `Bearer ${authToken}`,
            },
        });
        console.log('🔵 Fetch statistics response status:', response.status, response.statusText);

        if (response.ok) {
            const stats = await response.json();
            displayStatistics(stats);
        } else if (response.status === 401) {
            // Token expired or invalid - clear auth and redirect to login
            console.warn('⚠️ Unauthorized - token may be expired');
            clearAuth();
            showAuth();
            const errorDiv = document.getElementById('authError');
            if (errorDiv) {
                errorDiv.textContent = 'Your session has expired. Please login again.';
                errorDiv.classList.remove('hidden');
            }
        } else {
            console.error('Failed to load statistics');
            const errorText = await response.text();
            console.error('Error response:', errorText);
            // Hide statistics section on error
            statsSection.classList.add('hidden');
        }
    } catch (error) {
        console.error('Load statistics error:', error);
        // Hide statistics section on error
        statsSection.classList.add('hidden');
    }
}

// New function to display statistics
function displayStatistics(stats) {
    // Format numbers with commas
    const formatNumber = (num) => {
        if (typeof num === 'number') {
            return num.toLocaleString();
        }
        if (typeof num === 'string') {
            const parsed = parseFloat(num);
            return isNaN(parsed) ? num : parsed.toLocaleString();
        }
        return num;
    };
    
    // Format currency
    const formatCurrency = (amount) => {
        if (typeof amount === 'number') {
            return `₹${amount.toLocaleString()}`;
        }
        if (typeof amount === 'string') {
            const parsed = parseFloat(amount);
            return isNaN(parsed) ? `₹${amount}` : `₹${parsed.toLocaleString()}`;
        }
        return `₹${amount}`;
    };
    
    // Update statistics elements
    document.getElementById('totalTransactions').textContent = formatNumber(stats.totalTransactions || 0);
    document.getElementById('lentCount').textContent = formatNumber(stats.lentCount || 0);
    document.getElementById('borrowedCount').textContent = formatNumber(stats.borrowedCount || 0);
    document.getElementById('lentAmount').textContent = formatCurrency(stats.lentAmount || 0);
    document.getElementById('borrowedAmount').textContent = formatCurrency(stats.borrowedAmount || 0);
    document.getElementById('recentTransactions').textContent = `${formatNumber(stats.recentTransactions || 0)} transactions`;
    
    // Format net balance with color coding
    const netBalanceElement = document.getElementById('netBalance');
    const netBalance = parseFloat(stats.netBalance) || 0;
    netBalanceElement.textContent = formatCurrency(Math.abs(netBalance));
    
    // Color code net balance
    if (netBalance > 0) {
        // Positive balance (you're owed money)
        netBalanceElement.style.color = '#90ee90'; // Light green
        netBalanceElement.innerHTML = `${formatCurrency(netBalance)} <i class="fas fa-arrow-up ml-1"></i>`;
    } else if (netBalance < 0) {
        // Negative balance (you owe money)
        netBalanceElement.style.color = '#ffb6c1'; // Light pink
        netBalanceElement.innerHTML = `${formatCurrency(Math.abs(netBalance))} <i class="fas fa-arrow-down ml-1"></i>`;
    } else {
        // Neutral balance
        netBalanceElement.style.color = '#ffffff';
        netBalanceElement.innerHTML = `${formatCurrency(netBalance)}`;
    }
}

function displayTransactions(transactions) {
    const container = document.getElementById('transactionsList');
    
    if (transactions.length === 0) {
        const emptyMessage = currentFilter === 'ALL' 
            ? 'No transactions yet. Add your first transaction above!'
            : `No ${currentFilter.toLowerCase()} transactions found.`;
        container.innerHTML = `
            <div class="glass-strong rounded-2xl p-8 text-center animate-slide-up">
                <i class="fas fa-inbox text-purple-300 text-5xl mb-4 animate-float" style="color: #a855f7; filter: drop-shadow(0 0 20px rgba(168, 85, 247, 0.6));"></i>
                <p class="text-white text-lg font-medium">${emptyMessage}</p>
            </div>
        `;
        return;
    }

    // Transactions are already filtered by backend if filter is not ALL
    container.innerHTML = transactions.map(transaction => {
        const isLent = transaction.type === 'LENT';
        const cardClass = isLent ? 'lent-card' : 'borrowed-card';
        const icon = isLent ? 'fa-arrow-up' : 'fa-arrow-down';
        const color = isLent ? 'text-emerald-400' : 'text-orange-400';
        const date = new Date(transaction.createdAt).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });

        return `
            <div class="glass-strong ${cardClass} rounded-2xl p-6 animate-slide-up">
                <div class="flex items-start justify-between">
                    <div class="flex-1">
                        <div class="flex items-center space-x-3 mb-2">
                            <i class="fas ${icon} ${color} text-2xl" style="${isLent ? 'color: #90ee90; filter: drop-shadow(0 0 10px rgba(144, 238, 144, 0.5));' : 'color: #ffb6c1; filter: drop-shadow(0 0 10px rgba(255, 182, 193, 0.5));'}"></i>
                            <div>
                                <h3 class="text-white font-bold text-lg">${escapeHtml(transaction.personName)}</h3>
                                <p class="text-white text-sm opacity-80">${date}</p>
                            </div>
                        </div>
                        <p class="text-white text-2xl font-bold mt-2">
                            ₹${transaction.amount.toLocaleString()}
                        </p>
                        ${transaction.imageUrl ? `
                            <div class="mt-4">
                                <img src="${transaction.imageUrl}" alt="Transaction image" 
                                     class="rounded-lg max-w-xs max-h-48 object-cover cursor-pointer hover:scale-105 transition-transform duration-300"
                                     onclick="window.open('${transaction.imageUrl}', '_blank')">
                            </div>
                        ` : ''}
                    </div>
                    <button onclick="deleteTransaction(${transaction.id})" 
                            class="glass px-3 py-2 rounded-lg text-white hover:bg-red-500 hover:bg-opacity-60 transition-all duration-300 ml-4 hover:scale-110">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

async function deleteTransaction(id) {
    const confirmed = await showConfirm(
        'Are you sure you want to delete this transaction? This action cannot be undone.',
        'Delete Transaction'
    );
    
    if (!confirmed) {
        return;
    }

    // Check token before making request
    if (!checkTokenBeforeRequest()) {
        return;
    }

    showLoader('Deleting transaction');

    try {
        console.log('🔵 Making delete transaction request to:', `${API_BASE_URL}/transactions/${id}`);
        const response = await fetch(`${API_BASE_URL}/transactions/${id}`, {
            method: 'DELETE',
            mode: 'cors',
            headers: {
                'Authorization': `Bearer ${authToken}`,
            },
        });
        console.log('🔵 Delete transaction response status:', response.status, response.statusText);

        if (response.ok || response.status === 204) {
            hideLoader();
            loadTransactions();
            loadStatistics(); // Reload statistics after deleting transaction
            showToast('Transaction deleted successfully!', 'success', 'Deleted', 3000);
        } else if (response.status === 401) {
            // Token expired or invalid - clear auth and redirect to login
            console.warn('⚠️ Unauthorized - token may be expired');
            hideLoader();
            clearAuth();
            showAuth();
            const errorDiv = document.getElementById('authError');
            if (errorDiv) {
                errorDiv.textContent = 'Your session has expired. Please login again.';
                errorDiv.classList.remove('hidden');
            }
        } else {
            const errorMessage = await handleApiError(response, 'Failed to delete transaction');
            hideLoader();
            showToast(errorMessage, 'error', 'Delete Failed');
        }
    } catch (error) {
        hideLoader();
        const errorMessage = getNetworkErrorMessage(error, API_BASE_URL);
        showToast(errorMessage, 'error', 'Network Error');
        console.error('Delete transaction error:', error);
    }
}

function filterTransactions(type) {
    currentFilter = type;
    
    // Update button styles to show active filter
    document.querySelectorAll('[onclick^="filterTransactions"]').forEach(btn => {
        btn.classList.remove('filter-active');
        // Check if this button matches the current filter
        const onclickAttr = btn.getAttribute('onclick');
        if (onclickAttr && onclickAttr.includes(`'${type}'`)) {
            btn.classList.add('filter-active');
        }
    });
    
    loadTransactions();
}

function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
