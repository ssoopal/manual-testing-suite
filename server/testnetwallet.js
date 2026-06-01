const fs = require('fs');
const path = require('path');
const bip39 = require('bip39');
const { BIP32Factory } = require('bip32');
const ecc = require('tiny-secp256k1');
const bitcoin = require('bitcoinjs-lib');

const bip32 = BIP32Factory(ecc);

/**
 * Saves a wallet object into testnetwallets.json in the same directory.
 * If the file doesn't exist, it will be created.
 * @param {object} wallet - Wallet object to save.
 */
function saveWallet(wallet) {
  const filePath = path.join(__dirname, '..', 'data', 'testnetwallets.json');
  let existing = [];

  if (fs.existsSync(filePath)) {
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      existing = JSON.parse(content);
      if (!Array.isArray(existing)) existing = [];
    } catch {
      existing = [];
    }
  }

  existing.push(wallet);
  fs.writeFileSync(filePath, JSON.stringify(existing, null, 2), 'utf-8');
}

/**
 * Generate a Bitcoin testnet wallet receiving address and save to file.
 * @param {'bech32' | 'p2sh-segwit' | 'legacy'} receiveType
 * @param {{ mnemonic?: string, passphrase?: string, accountIndex?: number, addressIndex?: number }} opts
 */
/**
 * Generate a Bitcoin testnet wallet receiving address and save to file.
 * @param {'bech32' | 'p2sh-segwit' | 'legacy'} receiveType - Type of address to generate.
 * @param {{ mnemonic?: string, passphrase?: string, accountIndex?: number, addressIndex?: number }} opts - Optional wallet parameters.
 * @returns {object} Wallet object containing mnemonic, seed, path, address, wif, publicKeyHex, network, accountXpub, and timestamp.
 */
function generateTestnetWallet(receiveType = 'bech32', opts = {}) {
  const network = bitcoin.networks.testnet;

  const mnemonic = opts.mnemonic || bip39.generateMnemonic(128);
  const passphrase = opts.passphrase || '';
  const accountIndex = opts.accountIndex || 0;
  const addressIndex = opts.addressIndex || 0;

  const seed = bip39.mnemonicToSeedSync(mnemonic, passphrase);
  const seedHex = seed.toString('hex');

  let purpose;
  let pathStr;
  if (receiveType === 'bech32') {
    purpose = 84;
    pathStr = `m/${purpose}'/1'/${accountIndex}'/0/${addressIndex}`;
  } else if (receiveType === 'p2sh-segwit') {
    purpose = 49;
    pathStr = `m/${purpose}'/1'/${accountIndex}'/0/${addressIndex}`;
  } else {
    purpose = 44;
    pathStr = `m/${purpose}'/1'/${accountIndex}'/0/${addressIndex}`;
  }

  const root = bip32.fromSeed(seed, network);
  const child = root.derivePath(pathStr);

  if (!child.privateKey) {
    throw new Error('Failed to derive private key');
  }

  const pubkey = Buffer.from(child.publicKey);
  const pubkeyHex = pubkey.toString('hex');

  let address;
  if (receiveType === 'bech32') {
    const { address: addr } = bitcoin.payments.p2wpkh({ pubkey, network });
    if (!addr) throw new Error('Failed to build bech32 address');
    address = addr;
  } else if (receiveType === 'p2sh-segwit') {
    const p2wpkh = bitcoin.payments.p2wpkh({ pubkey, network });
    const { address: addr } = bitcoin.payments.p2sh({ redeem: p2wpkh, network });
    if (!addr) throw new Error('Failed to build p2sh-segwit address');
    address = addr;
  } else {
    const { address: addr } = bitcoin.payments.p2pkh({ pubkey, network });
    if (!addr) throw new Error('Failed to build legacy address');
    address = addr;
  }

  const wif = child.toWIF();
  const accountNode = root.derivePath(`m/${purpose}'/1'/${accountIndex}'`);
  const accountXpub = accountNode.neutered().toBase58();

  const wallet = {
    mnemonic,
    seedHex,
    path: pathStr,
    address,
    wif,
    publicKeyHex: pubkeyHex,
    network,
    accountXpub,
    timestamp: new Date().toISOString(), // helpful for tracking
  };

  // Persist the generated wallet to the data directory
  saveWallet(wallet);

  return wallet;
}

// Export for usage or testing
/**
 * Module exports
 * @module testnetwallet
 */
module.exports = { generateTestnetWallet };
