QA Manual Testing Suite (Web UI)

A small Node.js web app for generating and saving barcode and QR code test data for the QA team when manual testing.

Overview

This project runs a local Express server and provides a web-based manual testing UI for:

- Generating PDF417 barcode images from fake license/profile data.
- Generating QR codes for text, URLs, or Bitcoin testnet wallet addresses.
- Saving generated barcode or QR results to a customer record.
- Loading customer metadata from `data/customers.json` and preserving the selected customer across pages.

Features

- `index.html`: Home page for loading/creating a customer, editing customer preview fields, and displaying saved barcode and QR history.
- `barcode.html`: Barcode generator page with a save button that writes the generated barcode result into the customer record.
- `qr.html`: QR generator page that checks for an existing loaded customer and allows saving generated QR codes to that customer.

Prerequisites

- Node.js
- npm 

Install

From the project root, run:

npm install

Usage

Run the app:

npm start

Open your browser and go to:

http://localhost:3000
