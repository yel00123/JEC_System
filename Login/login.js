const SUPABASE_HOST = 'btcgiudoiqvkzaqvfism' + '.supabase.co';
const SUPABASE_URL = 'https://' + SUPABASE_HOST;
const SUPABASE_KEY = 'sb_publishable_XSoWJDmjQlCJjJ14RSOy3g_u4o92uCX';

const EMAILJS_SERVICE_ID = 'service_gbkwkwy';
const EMAILJS_TEMPLATE_ID = 'template_919epaj';
const EMAILJS_PUBLIC_KEY = 'CfV7CF84c1GTmSwYr';

const TEST_MODE = false;

async function supabaseRest(endpoint, method = 'GET', body = null, extraHeaders = {}) {
  const headers = {
    'apikey': SUPABASE_KEY,
    'Authorization': 'Bearer ' + SUPABASE_KEY,
    'Content-Type': 'application/json',
    ...extraHeaders
  };

  const options = { method, headers };
  if (body) options.body = JSON.stringify(body);

  const response = await fetch(SUPABASE_URL + '/rest/v1/' + endpoint, options);
  const text = await response.text();
  let data = null;

  if (text) {
    try { data = JSON.parse(text); } catch { data = text; }
  }

  if (!response.ok) {
    throw {
      message: data?.message || data?.error || ('HTTP Error ' + response.status),
      code: data?.code || ''
    };
  }

  return data;
}

let currentMode = 'login';
let generatedOtp = null;
let otpExpiresAt = 0;

const authForm = document.getElementById('authForm');
const signupFields = document.getElementById('signupFields');
const forgotFields = document.getElementById('forgotFields');
const credentialsFields = document.getElementById('credentialsFields');
const forgotLinkWrap = document.getElementById('forgotLinkWrap');
const otpSection = document.getElementById('otpSection');
const otpTargetInfo = document.getElementById('otpTargetInfo');
const backFromOtpLink = document.getElementById('backFromOtpLink');
const newPasswordFields = document.getElementById('newPasswordFields');

const formSubtitle = document.getElementById('formSubtitle');
const submitBtn = document.getElementById('submitBtn');
const verifyOtpBtn = document.getElementById('verifyOtpBtn');
const toggleText = document.getElementById('toggleText');
const messageBox = document.getElementById('messageBox');

const fullNameInput = document.getElementById('fullName');
const emailInput = document.getElementById('email');
const resetEmailInput = document.getElementById('resetEmail');
const roleSelect = document.getElementById('role');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const otpInput = document.getElementById('otpInput');
const newPasswordInput = document.getElementById('newPassword');
const confirmNewPasswordInput = document.getElementById('confirmNewPassword');

function showMessage(text, type = 'error') {
  messageBox.textContent = text;
  messageBox.style.display = 'block';
  messageBox.style.padding = '10px';
  messageBox.style.marginBottom = '15px';
  messageBox.style.borderRadius = '6px';
  messageBox.style.fontSize = '13px';
  messageBox.style.textAlign = 'center';

  if (type === 'success') {
    messageBox.style.backgroundColor = 'rgba(46, 204, 113, 0.2)';
    messageBox.style.color = '#2ecc71';
    messageBox.style.border = '1px solid #2ecc71';
  } else {
    messageBox.style.backgroundColor = 'rgba(231, 76, 60, 0.2)';
    messageBox.style.color = '#e74c3c';
    messageBox.style.border = '1px solid #e74c3c';
  }
}

function clearMessage() {
  messageBox.style.display = 'none';
  messageBox.textContent = '';
}

function generateSixDigitOtp() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

async function sendOtpViaEmailJS(toEmail, toName) {
  const code = generateSixDigitOtp();
  generatedOtp = code;
  otpExpiresAt = Date.now() + 5 * 60 * 1000;

  if (!window.emailjs) {
    throw new Error('EmailJS SDK hindi nag-load. I-refresh ang page.');
  }

  await window.emailjs.send(
    EMAILJS_SERVICE_ID,
    EMAILJS_TEMPLATE_ID,
    {
      to_email: toEmail,
      to_name: toName || 'Church Staff',
      otp_code: code
    },
    { publicKey: EMAILJS_PUBLIC_KEY }
  );
}

function showOtpView(targetEmail, isForgot = false) {
  signupFields.style.display = 'none';
  forgotFields.style.display = 'none';
  credentialsFields.style.display = 'none';
  submitBtn.style.display = 'none';

  otpInput.value = '';
  otpTargetInfo.innerHTML = 'We sent a 6-digit code to <strong>' + targetEmail + '</strong>';
  formSubtitle.textContent = isForgot ? 'Verify Password Reset OTP' : 'Verify Your Email OTP';
  otpSection.style.display = 'block';
  newPasswordFields.style.display = isForgot ? 'block' : 'none';
  otpInput.focus();
}

backFromOtpLink.addEventListener('click', (e) => {
  e.preventDefault();
  clearMessage();
  generatedOtp = null;
  otpExpiresAt = 0;
  otpSection.style.display = 'none';
  newPasswordFields.style.display = 'none';
  submitBtn.style.display = 'block';
  submitBtn.disabled = false;

  if (currentMode === 'signup') {
    signupFields.style.display = 'block';
    credentialsFields.style.display = 'block';
    emailInput.disabled = false;
    formSubtitle.textContent = 'Create a New Church Staff Account';
    submitBtn.textContent = TEST_MODE ? 'Create Account (Test Mode)' : 'Send OTP Verification';
  } else if (currentMode === 'forgot') {
    forgotFields.style.display = 'block';
    resetEmailInput.disabled = false;
    formSubtitle.textContent = 'Reset Your Account Password';
    submitBtn.textContent = TEST_MODE ? 'Reset Password (Test Mode)' : 'Send Password Reset OTP';
  }
});

function switchMode(mode) {
  currentMode = mode;
  generatedOtp = null;
  otpExpiresAt = 0;
  clearMessage();
  authForm.reset();

  signupFields.style.display = 'none';
  forgotFields.style.display = 'none';
  credentialsFields.style.display = 'block';
  forgotLinkWrap.style.display = 'none';
  otpSection.style.display = 'none';
  newPasswordFields.style.display = 'none';
  submitBtn.style.display = 'block';
  submitBtn.disabled = false;

  fullNameInput.required = false;
  emailInput.required = false;
  emailInput.disabled = false;
  resetEmailInput.required = false;
  resetEmailInput.disabled = false;
  usernameInput.required = true;
  passwordInput.required = true;

  if (mode === 'signup') {
    signupFields.style.display = 'block';
    fullNameInput.required = true;
    emailInput.required = true;
    formSubtitle.textContent = 'Create a New Church Staff Account';
    submitBtn.textContent = TEST_MODE ? 'Create Account (Test Mode)' : 'Send OTP Verification';
    verifyOtpBtn.textContent = 'Verify & Complete Sign Up';
    toggleText.innerHTML = 'Already have an account? <a href="#" id="toggleLink">Sign In</a>';
  } else if (mode === 'forgot') {
    forgotFields.style.display = 'block';
    credentialsFields.style.display = 'none';
    resetEmailInput.required = true;
    usernameInput.required = false;
    passwordInput.required = false;
    formSubtitle.textContent = 'Reset Your Account Password';
    submitBtn.textContent = TEST_MODE ? 'Reset Password (Test Mode)' : 'Send Password Reset OTP';
    verifyOtpBtn.textContent = 'Verify OTP & Update Password';
    toggleText.innerHTML = 'Remembered your password? <a href="#" id="toggleLink">Back to Sign In</a>';
  } else {
    forgotLinkWrap.style.display = 'block';
    formSubtitle.textContent = 'Church Management & Records System';
    submitBtn.textContent = 'Sign In';
    toggleText.innerHTML = 'Don\'t have an account? <a href="#" id="toggleLink">Create New Account</a>';
  }

  attachNavigationListeners();
}
function attachNavigationListeners() {
  const toggleLink = document.getElementById('toggleLink');
  if (toggleLink) {
    toggleLink.addEventListener('click', (e) => {
      e.preventDefault();
      switchMode(currentMode === 'login' ? 'signup' : 'login');
    });
  }

  const forgotLink = document.getElementById('forgotPasswordLink');
  if (forgotLink) {
    forgotLink.addEventListener('click', (e) => {
      e.preventDefault();
      switchMode('forgot');
    });
  }
}

attachNavigationListeners();

authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearMessage();
  submitBtn.disabled = true;

  try {
    if (currentMode === 'signup') {
      const fullName = fullNameInput.value.trim();
      const email = emailInput.value.trim().toLowerCase();
      const role = roleSelect.value;
      const username = usernameInput.value.trim();
      const password = passwordInput.value.trim();

      if (!fullName || !email || !username || !password) {
        showMessage('Please fill in all required fields.');
        submitBtn.disabled = false;
        return;
      }

      submitBtn.textContent = 'Checking Whitelist...';
      const whitelistRows = await supabaseRest('whitelist?email=eq.' + encodeURIComponent(email) + '&select=*');
      if (!whitelistRows || whitelistRows.length === 0) {
        showMessage('Access Denied: Hindi naka-register sa whitelist.');
        submitBtn.disabled = false;
        submitBtn.textContent = TEST_MODE ? 'Create Account (Test Mode)' : 'Send OTP Verification';
        return;
      }

      const existingUsers = await supabaseRest('users?email=eq.' + encodeURIComponent(email) + '&select=*');
      const existingUser = Array.isArray(existingUsers) ? existingUsers.at(0) : null;
      if (existingUser && existingUser.is_registered) {
        showMessage('Naka-sign up na ang email na ito. Mag-Sign In ka na lang.');
        submitBtn.disabled = false;
        submitBtn.textContent = TEST_MODE ? 'Create Account (Test Mode)' : 'Send OTP Verification';
        return;
      }

      if (TEST_MODE) {
        submitBtn.textContent = 'Saving Test Account...';
        await supabaseRest(
          'users?on_conflict=email',
          'POST',
          { email, full_name: fullName, username, password, role, is_registered: true },
          { 'Prefer': 'resolution=merge-duplicates,return=representation' }
        );

        showMessage('[TEST MODE] Account created! Redirecting to Sign In...', 'success');
        setTimeout(() => {
          submitBtn.disabled = false;
          switchMode('login');
        }, 1500);
        return;
      }

      submitBtn.textContent = 'Sending OTP...';
      await sendOtpViaEmailJS(email, fullName);

      emailInput.disabled = true;
      showOtpView(email, false);
      showMessage('6-Digit OTP sent! I-check ang email inbox o spam.', 'success');
    } else if (currentMode === 'forgot') {
      const resetEmail = resetEmailInput.value.trim().toLowerCase();
      if (!resetEmail) {
        showMessage('Please enter your registered email address.');
        submitBtn.disabled = false;
        return;
      }

      submitBtn.textContent = 'Verifying Email...';
      const activeUsers = await supabaseRest(
        'users?email=eq.' + encodeURIComponent(resetEmail) + '&is_registered=eq.true&select=*'
      );

      const userRecord = Array.isArray(activeUsers) ? activeUsers.at(0) : null;
      if (!userRecord) {
        showMessage('Walang active account sa email na ito.');
        submitBtn.disabled = false;
        submitBtn.textContent = TEST_MODE ? 'Reset Password (Test Mode)' : 'Send Password Reset OTP';
        return;
      }

      if (TEST_MODE) {
        const nextPass = prompt('Enter new password (Test Mode):');
        if (!nextPass || !nextPass.trim()) {
          showMessage('Password reset cancelled.');
          submitBtn.disabled = false;
          submitBtn.textContent = 'Reset Password (Test Mode)';
          return;
        }

        await supabaseRest(
          'users?email=eq.' + encodeURIComponent(resetEmail),
          'PATCH',
          { password: nextPass.trim() }
        );

        showMessage('[TEST MODE] Password updated! You can now Sign In.', 'success');
        setTimeout(() => {
          submitBtn.disabled = false;
          switchMode('login');
        }, 1500);
        return;
      }

      submitBtn.textContent = 'Sending Reset OTP...';
      await sendOtpViaEmailJS(resetEmail, userRecord.full_name || userRecord.username);

      resetEmailInput.disabled = true;
      showOtpView(resetEmail, true);
      showMessage('Reset OTP sent! Ilagay ang 6-digit code at bagong password.', 'success');

    } else {
      const username = usernameInput.value.trim();
      const password = passwordInput.value.trim();
      if (!username || !password) {
        showMessage('Please enter both username and password.');
        submitBtn.disabled = false;
        return;
      }

      submitBtn.textContent = 'Signing In...';
      const users = await supabaseRest(
        'users?username=eq.' + encodeURIComponent(username) + '&password=eq.' + encodeURIComponent(password) + '&select=*'
      );

      const data = Array.isArray(users) ? users.at(0) : null;
      if (!data) {
        showMessage('Invalid username or password.');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Sign In';
        return;
      }

      localStorage.setItem('jec_current_user', JSON.stringify({
        id: data.id,
        full_name: data.full_name,
        username: data.username,
        role: data.role
      }));

      showMessage('Welcome back, ' + data.full_name + '! Redirecting...', 'success');
      setTimeout(() => {
        window.location.href = '../Home/index.html';
      }, 1000);
    }
  } catch (err) {
    const msg = err?.text || err?.message || 'Connection error. Check your internet or wake the database.';
    showMessage(err?.code === '23505' ? 'Username already exists.' : msg);
    submitBtn.disabled = false;

    if (currentMode === 'signup') {
      submitBtn.textContent = TEST_MODE ? 'Create Account (Test Mode)' : 'Send OTP Verification';
    } else if (currentMode === 'forgot') {
      submitBtn.textContent = TEST_MODE ? 'Reset Password (Test Mode)' : 'Send Password Reset OTP';
    } else {
      submitBtn.textContent = 'Sign In';
    }
  }
});

verifyOtpBtn.addEventListener('click', async () => {
  clearMessage();
  const enteredOtp = otpInput.value.trim();

  if (enteredOtp.length !== 6) {
    showMessage('Please enter the 6-digit OTP code from your email.');
    return;
  }

  if (!generatedOtp || Date.now() > otpExpiresAt) {
    showMessage('OTP has expired. Click "Edit Details / Resend OTP" to get a new code.');
    return;
  }

  if (enteredOtp !== generatedOtp) {
    showMessage('Invalid OTP code. Please check your email and try again.');
    return;
  }

  verifyOtpBtn.disabled = true;
  verifyOtpBtn.textContent = 'Verifying & Saving...';

  try {
    if (currentMode === 'signup') {
      const email = emailInput.value.trim().toLowerCase();
      const fullName = fullNameInput.value.trim();
      const role = roleSelect.value;
      const username = usernameInput.value.trim();
      const password = passwordInput.value.trim();

      await supabaseRest(
        'users?on_conflict=email',
        'POST',
        { email, full_name: fullName, username, password, role, is_registered: true },
        { 'Prefer': 'resolution=merge-duplicates,return=representation' }
      );

      generatedOtp = null;
      showMessage('Account verified! Redirecting to Sign In...', 'success');
      setTimeout(() => {
        verifyOtpBtn.disabled = false;
        switchMode('login');
      }, 1500);

    } else if (currentMode === 'forgot') {
      const resetEmail = resetEmailInput.value.trim().toLowerCase();
      const newPassword = newPasswordInput.value.trim();
      const confirmNewPassword = confirmNewPasswordInput.value.trim();

      if (!newPassword || newPassword !== confirmNewPassword) {
        showMessage('Passwords do not match or are empty.');
        verifyOtpBtn.disabled = false;
        verifyOtpBtn.textContent = 'Verify OTP & Update Password';
        return;
      }

      await supabaseRest(
        'users?email=eq.' + encodeURIComponent(resetEmail),
        'PATCH',
        { password: newPassword }
      );

      generatedOtp = null;
      showMessage('Password updated successfully! You can now Sign In.', 'success');
      setTimeout(() => {
        verifyOtpBtn.disabled = false;
        switchMode('login');
      }, 1500);
    }
  } catch (err) {
    const msg = err?.message || 'Error saving data. Please try again.';
    showMessage(err?.code === '23505' ? 'Username already exists.' : msg);
    verifyOtpBtn.disabled = false;
    verifyOtpBtn.textContent = currentMode === 'signup' ? 'Verify & Complete Sign Up' : 'Verify OTP & Update Password';
  }
});
