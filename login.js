import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { 
    getAuth, 
    signInWithEmailAndPassword, 
    createUserWithEmailAndPassword,
    signInWithPopup,
    GoogleAuthProvider,
    setPersistence,
    browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

// Firebase Config
const firebaseConfig = {
    apiKey: "AIzaSyAs-G-HwvyrOlXY8ttlBCoCYdThM9RQHhE",
    authDomain: "avarepromocoes.firebaseapp.com",
    databaseURL: "https://avarepromocoes-default-rtdb.firebaseio.com",
    projectId: "avarepromocoes",
    storageBucket: "avarepromocoes.firebasestorage.app",
    messagingSenderId: "958063932842",
    appId: "1:958063932842:web:0bda33b541be8f681ea7d3"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

// Manter sessão ativa
setPersistence(auth, browserLocalPersistence);

const ADMIN_EMAIL = "luxcoreweb@gmail.com";

// Elementos DOM
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const googleBtn = document.getElementById('googleSignIn');
const messageDiv = document.getElementById('message');
const tabBtns = document.querySelectorAll('.tab');

// Mostrar mensagem
function showMessage(text, type = 'error') {
    messageDiv.textContent = text;
    messageDiv.className = `message ${type}`;
    setTimeout(() => {
        messageDiv.style.display = 'none';
        messageDiv.className = 'message';
    }, 4000);
}

// Loading state
function setLoading(button, isLoading, originalText) {
    if (isLoading) {
        button.classList.add('loading');
        button.disabled = true;
        button.innerHTML = `
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="animation: spin 1s linear infinite">
                <circle cx="12" cy="12" r="10"/>
                <path d="M12 2a10 10 0 1 0 10 10"/>
            </svg>
            <span>Carregando...</span>
        `;
        if (!document.querySelector('#spin-style')) {
            const style = document.createElement('style');
            style.id = 'spin-style';
            style.textContent = '@keyframes spin { to { transform: rotate(360deg); } }';
            document.head.appendChild(style);
        }
    } else {
        button.classList.remove('loading');
        button.disabled = false;
        button.innerHTML = originalText;
    }
}

// Redirecionar baseado no email
function redirectUser(user) {
    if (user.email === ADMIN_EMAIL) {
        window.location.href = 'admin.html';
    } else {
        window.location.href = 'membro.html';
    }
}

// Login com email/senha
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const button = loginForm.querySelector('.btn-primary');
    const originalText = button.innerHTML;

    if (!email || !password) {
        showMessage('Preencha todos os campos');
        return;
    }

    setLoading(button, true, originalText);
    try {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        showMessage('Login realizado com sucesso!', 'success');
        setTimeout(() => redirectUser(userCredential.user), 1500);
    } catch (error) {
        const messages = {
            'auth/user-not-found': 'Usuário não encontrado',
            'auth/wrong-password': 'Senha incorreta',
            'auth/invalid-email': 'E-mail inválido',
            'auth/too-many-requests': 'Muitas tentativas. Tente mais tarde'
        };
        showMessage(messages[error.code] || 'Erro ao entrar');
        setLoading(button, false, originalText);
    }
});

// Criar conta com email/senha
registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('registerEmail').value.trim();
    const password = document.getElementById('registerPassword').value;
    const confirm = document.getElementById('confirmPassword').value;
    const button = registerForm.querySelector('.btn-primary');
    const originalText = button.innerHTML;

    if (!email || !password || !confirm) {
        showMessage('Preencha todos os campos');
        return;
    }

    if (password !== confirm) {
        showMessage('As senhas não coincidem');
        return;
    }

    if (password.length < 6) {
        showMessage('A senha deve ter no mínimo 6 caracteres');
        return;
    }

    setLoading(button, true, originalText);
    try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        showMessage('Conta criada com sucesso!', 'success');
        setTimeout(() => redirectUser(userCredential.user), 1500);
    } catch (error) {
        const messages = {
            'auth/email-already-in-use': 'E-mail já cadastrado',
            'auth/invalid-email': 'E-mail inválido',
            'auth/weak-password': 'Senha muito fraca'
        };
        showMessage(messages[error.code] || 'Erro ao criar conta');
        setLoading(button, false, originalText);
    }
});

// Login com Google
googleBtn.addEventListener('click', async () => {
    const originalText = googleBtn.innerHTML;
    setLoading(googleBtn, true, originalText);
    try {
        const result = await signInWithPopup(auth, googleProvider);
        showMessage(`Bem-vindo!`, 'success');
        setTimeout(() => redirectUser(result.user), 1500);
    } catch (error) {
        const messages = {
            'auth/popup-blocked': 'Permita popups para este site',
            'auth/cancelled-popup-request': 'Login cancelado',
            'auth/network-request-failed': 'Erro de conexão'
        };
        showMessage(messages[error.code] || 'Erro ao fazer login com Google');
        setLoading(googleBtn, false, originalText);
    }
});

// Alternar entre abas
tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        const tab = btn.dataset.tab;
        tabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        const loginFormEl = document.getElementById('loginForm');
        const registerFormEl = document.getElementById('registerForm');
        
        if (tab === 'login') {
            loginFormEl.classList.add('active');
            registerFormEl.classList.remove('active');
        } else {
            loginFormEl.classList.remove('active');
            registerFormEl.classList.add('active');
        }
    });
});

// Mostrar/ocultar senha
document.querySelectorAll('.toggle-password').forEach(btn => {
    btn.addEventListener('click', function(e) {
        e.preventDefault();
        const targetId = this.dataset.target;
        const input = document.getElementById(targetId);
        const svg = this.querySelector('svg');
        
        if (input.type === 'password') {
            input.type = 'text';
            svg.innerHTML = `
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
                <line x1="1" y1="1" x2="23" y2="23"/>
            `;
        } else {
            input.type = 'password';
            svg.innerHTML = `
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                <circle cx="12" cy="12" r="3"/>
            `;
        }
    });
});

// Verificar se já está logado
onAuthStateChanged(auth, (user) => {
    if (user) {
        const currentPath = window.location.pathname;
        if (currentPath.includes('index.html') || currentPath === '/' || currentPath.endsWith('/')) {
            redirectUser(user);
        }
    }
});