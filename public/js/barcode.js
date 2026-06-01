document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('barcode-form');
    const randomizeBtn = document.getElementById('randomize-button');
    const resultContainer = document.getElementById('result-container');
    const loading = document.getElementById('loading');
    const errorMessage = document.getElementById('error-message');
    const barcodeImage = document.getElementById('barcode-image');
    const saveButton = document.getElementById('save-customer-button');

    function showLoading() { loading.style.display = 'block'; resultContainer.style.display = 'block'; errorMessage.style.display = 'none'; }
    function hideLoading() { loading.style.display = 'none'; }

    async function updateSidebarCustomerStatus(phone) {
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

    async function loadCustomerFromStorage() {
        const phone = localStorage.getItem('currentCustomerPhone');
        if (!phone) return;
        try {
            const res = await fetch(`/customer/load?phone=${encodeURIComponent(phone)}`);
            if (!res.ok) return;
            const customer = await res.json();
            if (customer.firstName) document.getElementById('firstName').value = customer.firstName;
            if (customer.lastName) document.getElementById('lastName').value = customer.lastName;
        } catch (err) {
            console.warn('Failed to load customer for barcode prefill', err);
        }
    }

    async function randomize() {
        showLoading();
        try {
            const res = await fetch('/randomize-data');
            if (!res.ok) throw new Error('Failed to randomize');
            const data = await res.json();
            document.getElementById('idNumber').value = data.idNumber;
            document.getElementById('firstName').value = data.firstName;
            document.getElementById('lastName').value = data.lastName;
            document.getElementById('street').value = data.street;
            document.getElementById('city').value = data.city;
            document.getElementById('state').value = data.state;
            document.getElementById('zip').value = data.zip;
            document.getElementById('dob').value = data.dob;
            document.getElementById('issueDate').value = data.issueDate;
            document.getElementById('expDate').value = data.expDate;
        } catch (err) {
            errorMessage.textContent = err.message || 'Randomize failed';
            errorMessage.style.display = 'block';
        } finally {
            hideLoading();
        }
    }

    randomizeBtn.addEventListener('click', randomize);

    async function initializePage() {
        await loadCustomerFromStorage();
        await updateSidebarCustomerStatus(localStorage.getItem('currentCustomerPhone'));
        randomize();
    }

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        showLoading();
        try {
            const formData = new FormData(form);
            const params = new URLSearchParams();
            for (const pair of formData.entries()) params.append(pair[0], pair[1]);
            const res = await fetch(`/generate-barcode?${params.toString()}`);
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error(err.error || 'Failed to generate barcode');
            }
            const data = await res.json();
            barcodeImage.src = `data:image/png;base64,${data.image}`;
            barcodeImage.style.display = 'block';
            document.getElementById('save-customer-button').style.display = 'inline-flex';
            resultContainer.style.display = 'block';
            // store latest raw data for saving
            resultContainer.dataset.latestRaw = data.rawData || '';
        } catch (err) {
            errorMessage.textContent = err.message || 'Generation failed';
            errorMessage.style.display = 'block';
        } finally {
            hideLoading();
        }
    });

    saveButton.addEventListener('click', async () => {
        const phone = localStorage.getItem('currentCustomerPhone');
        if (!phone) {
            alert('No customer selected. Load or create a customer first.');
            return;
        }
        const payload = {
            phone,
            type: 'barcode',
            rawData: resultContainer.dataset.latestRaw || '',
            imageBase64: barcodeImage.src.replace('data:image/png;base64,',''),
            metadata: {
                firstName: document.getElementById('firstName').value,
                lastName: document.getElementById('lastName').value,
            }
        };
        const res = await fetch('/customer/save-details', {
            method: 'POST',
            headers: {'Content-Type':'application/json'},
            body: JSON.stringify(payload)
        });
        if (!res.ok) {
            const err = await res.json().catch(()=>({}));
            alert(err.error || 'Failed to save');
            return;
        }
        const updated = await res.json();
        localStorage.setItem('currentCustomerPhone', updated.phone);
        alert('Saved to customer: ' + updated.phone);
    });

    initializePage();
});
