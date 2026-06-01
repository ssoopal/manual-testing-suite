document.addEventListener('DOMContentLoaded', () => {
  const phoneInput = document.getElementById('customerPhone');
  const loadBtn = document.getElementById('loadCustomerBtn');
  const createBtn = document.getElementById('createCustomerBtn');
  const status = document.getElementById('customerStatus');
  const previewFirst = document.getElementById('previewFirstName');
  const previewLast = document.getElementById('previewLastName');
  const previewNotes = document.getElementById('previewNotes');
  const savePreviewBtn = document.getElementById('savePreviewBtn');
  const savedBarcodeId = document.getElementById('savedBarcodeId');
  const copyBarcodeIdBtn = document.getElementById('copyBarcodeIdBtn');
  const savedQrPreview = document.getElementById('savedQrPreview');

  async function loadCustomer() {
    const phone = phoneInput.value.trim();
    if (!phone) { status.textContent = 'Enter a phone number'; return; }
    const res = await fetch(`/customer/load?phone=${encodeURIComponent(phone)}`);
    if (!res.ok) { status.textContent = 'Customer not found'; return; }
    const customer = await res.json();
    localStorage.setItem('currentCustomerPhone', customer.phone);
    status.textContent = `Loaded: ${customer.phone}`;
    previewFirst.value = customer.firstName || '';
    previewLast.value = customer.lastName || '';
    previewNotes.value = customer.notes || '';
    renderCustomerHistory(customer);
  }

  async function createCustomer() {
    const phone = phoneInput.value.trim();
    if (!phone) { status.textContent = 'Enter phone to create'; return; }
    const res = await fetch('/customer/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone }),
    });
    if (!res.ok) { const err = await res.json().catch(()=>({})); status.textContent = err.error || 'Failed'; return; }
    const customer = await res.json();
    localStorage.setItem('currentCustomerPhone', customer.phone);
    status.textContent = `Created: ${customer.phone}`;
    previewFirst.value = customer.firstName || '';
    previewLast.value = customer.lastName || '';
    previewNotes.value = customer.notes || '';
    renderCustomerHistory(customer);
  }

  async function savePreview() {
    const phone = localStorage.getItem('currentCustomerPhone') || phoneInput.value.trim();
    if (!phone) { status.textContent = 'No customer selected'; return; }
    const payload = { phone, firstName: previewFirst.value, lastName: previewLast.value, notes: previewNotes.value };
    const res = await fetch('/customer/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) { const err = await res.json().catch(()=>({})); status.textContent = err.error || 'Save failed'; return; }
    const updated = await res.json();
    status.textContent = `Saved: ${updated.phone}`;
    renderCustomerHistory(updated);
  }

  loadBtn.addEventListener('click', loadCustomer);
  createBtn.addEventListener('click', createCustomer);
  savePreviewBtn.addEventListener('click', savePreview);
  copyBarcodeIdBtn.addEventListener('click', async () => {
    const rawData = savedBarcodeId.dataset.raw || '';
    if (!rawData) { status.textContent = 'No barcode data to copy'; return; }
    try {
      await navigator.clipboard.writeText(rawData);
      status.textContent = 'Copied barcode ID to clipboard';
    } catch (err) {
      status.textContent = 'Copy failed';
    }
  });

  function renderCustomerHistory(customer) {
    const history = Array.isArray(customer.history) ? customer.history : [];
    const barcodeEntry = history.find(entry => entry.type === 'barcode');
    if (barcodeEntry && barcodeEntry.rawData) {
      savedBarcodeId.textContent = barcodeEntry.rawData;
      savedBarcodeId.dataset.raw = barcodeEntry.rawData;
      copyBarcodeIdBtn.classList.remove('hidden');
    } else {
      savedBarcodeId.textContent = 'No saved barcode loaded.';
      savedBarcodeId.dataset.raw = '';
      copyBarcodeIdBtn.classList.add('hidden');
    }

    const qrEntries = history.filter(entry => entry.type === 'qr');
    if (!qrEntries.length) {
      savedQrPreview.innerHTML = '<p class="text-gray-500">No saved QR codes loaded.</p>';
    } else {
      savedQrPreview.innerHTML = qrEntries.map(entry => {
        const text = entry.metadata?.text || entry.rawData || 'Unknown QR content';
        const date = new Date(entry.createdAt).toLocaleString();
        const image = entry.imageBase64 ? `<img src="data:image/png;base64,${entry.imageBase64}" alt="QR preview" class="w-32 h-32 object-contain rounded border border-gray-600" />` : '';
        return `
          <div class="bg-gray-800 p-3 rounded border border-gray-700">
            <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div>
                <p class="font-semibold text-white">Saved: ${date}</p>
                <p class="text-gray-400 break-words">${text}</p>
              </div>
              ${image}
            </div>
          </div>
        `;
      }).join('');
    }
  }

  // load if localStorage has a selected customer
  const existing = localStorage.getItem('currentCustomerPhone');
  if (existing) {
    phoneInput.value = existing;
    loadCustomer();
  }

});
