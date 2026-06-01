const { generateLicenseData } = require('./server/test-id-generator');
const { generateTestnetWallet } = require('./server/testnetwallet');
const bwipjs = require('bwip-js');
const express = require('express');
const fs = require('fs');
const path = require('path');
const { fakerEN_US: faker } = require('@faker-js/faker');

const app = express();
const port = process.env.PORT || 3000;

// Serve static files from the public directory
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

const customersFile = path.join(__dirname, 'data', 'customers.json');

function readCustomers() {
    try {
        if (!fs.existsSync(customersFile)) return [];
        const content = fs.readFileSync(customersFile, 'utf8');
        return JSON.parse(content || '[]');
    } catch (err) {
        console.error('Failed to read customers.json:', err);
        return [];
    }
}

function writeCustomers(customers) {
    fs.writeFileSync(customersFile, JSON.stringify(customers, null, 2), 'utf8');
}

function findCustomer(phone) {
    const customers = readCustomers();
    return customers.find(c => c.phone === phone);
}

function saveCustomer(customer) {
    const customers = readCustomers();
    const existingIndex = customers.findIndex(c => c.phone === customer.phone);
    if (existingIndex >= 0) {
        customers[existingIndex] = customer;
    } else {
        customers.push(customer);
    }
    writeCustomers(customers);
}

// Helper to format Date objects as YYYY-MM-DD for date inputs
function formatDateForInput(date) {
    return date.toISOString().split('T')[0];
}

app.get('/randomize-data', (req, res) => {
    try {
        // Generate random data on the server
        const dob = faker.date.birthdate({ min: 18, max: 45, mode: 'age' });
        const issueDate = faker.date.past({ years: 4, refDate: new Date() });
        const expDate = faker.date.future({ years: 5, refDate: new Date() });
        const generatedState = faker.location.state({ abbreviated: true });
        var zipcode = '00000';
        try {
            zipcode = faker.location.zipCode({state: generatedState});
        } catch (error) {
            console.log(error.message);
            zipcode = faker.location.zipCode();
        }

        const randomData = {
            idNumber: faker.string.numeric(9),
            firstName: faker.person.firstName(),
            lastName: faker.person.lastName(),
            street: faker.location.streetAddress(),
            city: faker.location.city(),
            state: generatedState,
            zip: zipcode,
            dob: formatDateForInput(dob),
            issueDate: formatDateForInput(issueDate),
            expDate: formatDateForInput(expDate),
        
        };

        // Send the data back as JSON
        res.json(randomData);

    } catch (err) {
        console.error('Error generating random data:', err);
        res.status(500).json({ error: 'Failed to generate random data' });
    }
});

app.get('/customer/load', (req, res) => {
    const phone = (req.query.phone || '').trim();
    if (!phone) {
        return res.status(400).json({ error: 'Phone number is required' });
    }
    const customer = findCustomer(phone);
    if (!customer) {
        return res.status(404).json({ error: 'Customer not found' });
    }
    res.json(customer);
});

app.post('/customer/create', (req, res) => {
    const phone = (req.body.phone || '').trim();
    if (!phone) {
        return res.status(400).json({ error: 'Phone number is required' });
    }
    let customer = findCustomer(phone);
    if (customer) {
        return res.status(409).json({ error: 'Customer already exists' });
    }
    customer = {
        phone,
        createdAt: new Date().toISOString(),
        firstName: req.body.firstName || '',
        lastName: req.body.lastName || '',
        notes: '',
        history: [],
    };
    saveCustomer(customer);
    res.status(201).json(customer);
});

app.post('/customer/save-details', (req, res) => {
    const phone = (req.body.phone || '').trim();
    if (!phone) {
        return res.status(400).json({ error: 'Phone number is required' });
    }
    const customer = findCustomer(phone);
    if (!customer) {
        return res.status(404).json({ error: 'Customer not found' });
    }
    const entry = {
        createdAt: new Date().toISOString(),
        type: req.body.type || 'unknown',
        rawData: req.body.rawData || '',
        imageBase64: req.body.imageBase64 || '',
        metadata: req.body.metadata || {},
    };
    customer.history = customer.history || [];

    // If metadata includes firstName/lastName, update the customer's top-level fields
    if (entry.metadata) {
        if (entry.metadata.firstName) customer.firstName = entry.metadata.firstName;
        if (entry.metadata.lastName) customer.lastName = entry.metadata.lastName;
    }

    // For barcode entries, replace any existing barcode entry instead of appending
    if (entry.type === 'barcode') {
        // remove previous barcode entries (keep other types)
        customer.history = customer.history.filter(h => h.type !== 'barcode');
        customer.history.push(entry);
    } else {
        customer.history.push(entry);
    }
    saveCustomer(customer);
    res.json(customer);
});

// Update customer top-level fields (notes, firstName, lastName)
app.post('/customer/update', (req, res) => {
    const phone = (req.body.phone || '').trim();
    if (!phone) return res.status(400).json({ error: 'Phone number is required' });
    const customer = findCustomer(phone);
    if (!customer) return res.status(404).json({ error: 'Customer not found' });

    const allowed = ['firstName', 'lastName', 'notes'];
    let changed = false;
    allowed.forEach(k => {
        if (Object.prototype.hasOwnProperty.call(req.body, k)) {
            customer[k] = req.body[k] || '';
            changed = true;
        }
    });
    if (changed) {
        saveCustomer(customer);
    }
    res.json(customer);
});

app.get('/generate-testnet-address', (req, res) => {
    try {
        const receiveType = req.query.type || 'bech32';
        const wallet = generateTestnetWallet(receiveType);
        res.json({
            address: wallet.address,
            mnemonic: wallet.mnemonic,
            path: wallet.path,
            receiveType,
        });
    } catch (err) {
        console.error('Error generating testnet wallet:', err);
        res.status(500).json({ error: 'Failed to generate testnet wallet' });
    }
});


/**
 * Main function to run the barcode generator
 */
app.get('/generate-barcode', async (req, res) => {
    try {
        // 1. Get ALL data from query parameters
        const options = req.query;

        // 2. Validate (simple validation)
        if (!options.firstName || !options.lastName || !options.dob || !options.expDate || !options.issueDate || !options.street || !options.city || !options.state || !options.zip || !options.idNumber) {
            // Send JSON error
            return res.status(400).json({ error: 'All fields are required and CANNOT be left empty' });
        }

        // 3. Generate the test data string
        //console.log(`Generating data for: ${options.firstName} ${options.lastName}`);
        const licenseData = generateLicenseData(options);

        // 4. Generate the barcode image (PDF417)
        const pngBuffer = await bwipjs.toBuffer({
            bcid: 'pdf417',       // Barcode type
            text: licenseData,    // Text to encode
            scale: 3,             // 3x scaling factor
            height: 80,           // Barcode height, in millimeters
            width: 160,           // Barcode width, in millimeters
            includetext: false,   // Don't include human-readable text
            backgroundcolor: 'FFFFFF',
        });

        // 5. Convert image to base64 and send JSON response
        const imageBase64 = pngBuffer.toString('base64');
        
        res.json({
            image: imageBase64,
            rawData: licenseData
        });

    } catch (err) {
        console.error('\n❌ An error occurred:', err.message);
        res.status(500).json({ error: 'An error occurred on the server.' });
    }
});

// Serve the main page
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(port, () => {
    console.log(`\n✅ Manual testing suite is running!`);
    console.log(`   Open this URL in your browser: http://localhost:${port}\n`);
});