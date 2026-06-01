document.addEventListener('DOMContentLoaded', async () => {
  const form = document.getElementById('qr-form');
  const qrText = document.getElementById('qrText');
  const qrSize = document.getElementById('qrSize');
  const qrMargin = document.getElementById('qrMargin');
  const walletType = document.getElementById('walletType');
  const generateWalletButton = document.getElementById('generate-wallet-button');
  const resultArea = document.getElementById('result-container');
  const qrError = document.getElementById('qr-error');
  const qrContainer = document.getElementById('qrcode');
  const clearButton = document.getElementById('clear-button');
  const customerStatus = document.getElementById('customer-status');
  const saveCustomerButton = document.getElementById('save-customer-button');
  let qrCode = null;

  function getQrSize() {
    return qrSize ? parseInt(qrSize.value, 10) || 320 : 320;
  }

  function getQrMargin() {
    return qrMargin ? parseInt(qrMargin.value, 10) || 2 : 2;
  }
  let currentCustomer = null;
  let latestQrText = '';

  function updateSidebarCustomerStatus(phone) {
    const sidebarStatus = document.getElementById('sidebar-customer-status');
    if (!sidebarStatus) return;
    if (phone) {
      sidebarStatus.textContent = `Signed in as ${phone}`;
      sidebarStatus.classList.remove('hidden');
    } else {
      sidebarStatus.textContent = '';
      sidebarStatus.classList.add('hidden');
    }
  }

  function showError(message) {
    qrError.textContent = message;
    qrError.style.display = 'block';
    resultArea.style.display = 'block';
  }

  function clearResult() {
    qrError.style.display = 'none';
    qrError.textContent = '';
    resultArea.style.display = 'none';
    qrContainer.innerHTML = '';
    qrCode = null;
  }

  function getSavedQrImageBase64() {
    const img = qrContainer.querySelector('img');
    if (img?.src?.startsWith('data:image/png;base64,')) {
      return img.src.replace('data:image/png;base64,', '');
    }
    const canvas = qrContainer.querySelector('canvas');
    if (canvas) {
      return canvas.toDataURL('image/png').replace('data:image/png;base64,', '');
    }
    return '';
  }

  function updateCustomerStatus() {
    if (!customerStatus) return;
    if (currentCustomer) {
      customerStatus.textContent = `Loaded customer: ${currentCustomer.phone}`;
      updateSidebarCustomerStatus(currentCustomer.phone);
      localStorage.setItem('currentCustomerPhone', currentCustomer.phone);
    } else {
      customerStatus.textContent = 'No customer loaded. Load a customer from Home or Barcode page.';
      updateSidebarCustomerStatus(null);
      localStorage.removeItem('currentCustomerPhone');
    }
    if (saveCustomerButton) {
      saveCustomerButton.style.display = 'none';
    }
  }

  function createQRCode(textValue, sizeValue) {
    qrContainer.innerHTML = '';

    qrCode = new QRCode(qrContainer, {
      text: textValue,
      width: sizeValue,
      height: sizeValue,
      colorDark: '#111827',
      colorLight: '#f8fafc',
      correctLevel: QRCode.CorrectLevel.H,
    });

    resultArea.style.display = 'block';
    if (currentCustomer && saveCustomerButton) {
      saveCustomerButton.style.display = 'inline-flex';
    }
  }

  async function generateTestnetWalletAddress() {
    try {
      clearResult();
      qrError.style.display = 'none';

      const receiveType = walletType ? walletType.value : 'bech32';
      const response = await fetch(`/generate-testnet-address?type=${encodeURIComponent(receiveType)}`);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to generate testnet wallet');
      }

      const data = await response.json();
      qrText.value = data.address || '';

      if (!qrText.value) {
        throw new Error('No address returned from server');
      }

      createQRCode(qrText.value, getQrSize());
      latestQrText = qrText.value;
    } catch (err) {
      showError(err.message);
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();

    const textValue = qrText.value.trim();
    const sizeValue = getQrSize();
    const marginValue = getQrMargin();

    if (!textValue) {
      showError('Enter text or a URL to generate a QR code.');
      return;
    }

    qrError.style.display = 'none';
    createQRCode(textValue, sizeValue);
    latestQrText = textValue;
  });

  clearButton.addEventListener('click', () => {
    if (qrText) qrText.value = '';
    if (qrSize) qrSize.value = '320';
    if (qrMargin) qrMargin.value = '2';
    clearResult();
    latestQrText = '';
  });

  if (generateWalletButton) {
    generateWalletButton.addEventListener('click', generateTestnetWalletAddress);
  }

  async function loadCustomerFromStorage() {
    const phone = localStorage.getItem('currentCustomerPhone');
    if (!phone) {
      currentCustomer = null;
      updateCustomerStatus();
      return;
    }
    const response = await fetch(`/customer/load?phone=${encodeURIComponent(phone)}`);
    if (!response.ok) {
      currentCustomer = null;
      updateCustomerStatus();
      return;
    }
    currentCustomer = await response.json();
    updateCustomerStatus();
  }

  async function saveQrToCustomer() {
    const customerStatus = document.getElementById('customer-status');
    if (!currentCustomer || !latestQrText) {
      customerStatus.textContent = 'Load a customer and generate a QR code first.';
      return;
    }
    const payload = {
      phone: currentCustomer.phone,
      type: 'qr',
      rawData: latestQrText,
      imageBase64: getSavedQrImageBase64(),
      metadata: {
        text: latestQrText,
      },
    };
    const response = await fetch('/customer/save-details', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      customerStatus.textContent = err.error || 'Failed to save QR details.';
      return;
    }
    try {
      currentCustomer = await response.json();
      customerStatus.textContent = `Saved QR result to ${currentCustomer.phone}`;
      localStorage.setItem('currentCustomerPhone', currentCustomer.phone);
      updateCustomerStatus();
    } catch (e) {
      customerStatus.textContent = `Saved QR result to ${currentCustomer.phone}`;
    }
  }

  if (saveCustomerButton) {
    saveCustomerButton.addEventListener('click', saveQrToCustomer);
  }

  await loadCustomerFromStorage();

  updateSidebarCustomerStatus(localStorage.getItem('currentCustomerPhone'));
});
