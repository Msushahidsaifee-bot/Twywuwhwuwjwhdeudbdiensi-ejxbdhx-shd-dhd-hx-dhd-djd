import QRCode from 'qrcode';

declare global {
  interface Window {
    __MintQR?: typeof QRCode;
  }
}

window.__MintQR = QRCode;

export { QRCode };
