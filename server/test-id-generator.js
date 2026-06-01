/**
 * Formats license data into an AAMVA-like PDF417 string.
 * All data is passed in as properties of the 'options' object.
 * This function no longer uses faker; it only formats the data.
 * @param {object} options - An object containing all license data.
 * @returns {string} A string formatted for a PDF417 barcode.
 */
const IIN_MAP = {
    'US': '636000',
    'CA': '636000',
    'AU': '636001',
    'BR': '636002',
    'MX': '636003',
    'HK': '636004'
};
function generateLicenseData(options) {
    const {
        idNumber = "UNKNOWN",
        lastName = "UNKNOWN",
        firstName = "UNKNOWN",
        issueDate = "2020-01-01",
        dob = "2000-01-01",
        expDate = "2030-01-01",
        street = "UNKNOWN",
        city = "UNKNOWN",
        state = "GA",
        zip = "00000",
        country = "US" // Default to US
    } = options;

    // Lookup the IIN based on country, fallback to US IIN if not found
    const iin = IIN_MAP[country.toUpperCase()] || '636000';

    const formatDate = (dateString) => {
        if (!dateString || dateString.length !== 10) return "01012025";
        const parts = dateString.split('-'); 
        return `${parts[1]}${parts[2]}${parts[0]}`;
    };

    // The DLDAQ section and sub-headers (DCS, DAC, etc.) follow AAMVA standards
    return `@
ANSI ${iin}080002DL00410266ZN03070017DLDAQ${idNumber.toUpperCase()}
DCS${lastName.toUpperCase()}
DAC${firstName.toUpperCase()}
DBD${formatDate(issueDate)}
DBB${formatDate(dob)}
DBA${formatDate(expDate)}
DAG${street.toUpperCase()}
DAI${city.toUpperCase()}
DAJ${state.toUpperCase()}
DAK${zip.toUpperCase()}
DCG${country.toUpperCase()}
`;
}

module.exports = {
    generateLicenseData,
};