import QRCode from "qrcode";

// QR rendering. The ONLY file that imports the `qrcode` package, so swapping
// the library is a one-file change (same containment rule as Square/Resend).

/** An SVG QR code for a URL. Error correction M survives light print wear. */
export async function renderQrSvg(url: string): Promise<string> {
  return QRCode.toString(url, { type: "svg", errorCorrectionLevel: "M", margin: 2, width: 320 });
}
