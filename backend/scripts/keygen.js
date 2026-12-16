// Generate an Ed25519 key pair for a crew device (DEV/TEST). Prints the public key to register and the private key for the device.
// Real crew devices should generate their key on the device (Android Keystore / WebCrypto) and only export the PUBLIC key.
import { generateKeyPair, publicKeyRawB64u, privateKeyToPkcs8B64 } from '../src/sign.js';
const { publicKey, privateKey } = generateKeyPair();
console.log(JSON.stringify({ public_key_b64u: publicKeyRawB64u(publicKey), private_key_pkcs8_b64: privateKeyToPkcs8B64(privateKey) }, null, 2));
console.error('Register with:  npm run keys -- register <VEHICLE_ID> <public_key_b64u>');
