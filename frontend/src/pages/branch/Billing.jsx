import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
// import qz from "qz-tray";
import api from "../../api/api.js";
import { getBackendAssetUrl } from "../../config/apiConfig.js";

import {
  getTodayBillingSummary,
  holdBilling,
  getHeldBilling,
  getDraftBilling,
  updateDraftBilling,
  completeBilling,
  cancelBilling,
} from "../../controllers/billing.controller.js";

import ReceiptPrint from "./ReceiptPrint.jsx";
import "./Billing.css";
import html2canvas from "html2canvas";

const LOGO_SRC = "/images/bawa_hotel_tamil_logo.jpeg";

// Leave empty to use the Windows default printer,
// or set the exact printer name, e.g. "POS-80".
const PRINTER_NAME = "";

// Receipt paper width in mm (80mm paper -> 72, 58mm paper -> 48)
const PAPER_WIDTH_MM = 72;

const money = (value) => `?${Number(value || 0).toFixed(2)}`;
const rs = (value) => `Rs. ${Number(value || 0).toFixed(2)}`;

// Paisa rounding: rounds the FINAL payable amount to the nearest whole rupee
// (0.50 and above rounds up). Works in integer paise to avoid floating-point
// errors. Round Off = Rounded Amount - Amount Before Rounding.
//   100.55 -> 101 (+0.45) | 100.45 -> 100 (-0.45) | 100.50 -> 101 (+0.50)
//   100.99 -> 101 (+0.01) | 100.01 -> 100 (-0.01) | 150.75 -> 151 (+0.25)
const roundToWholeRupee = (amount) => {
  const paise = Math.round((Number(amount || 0) + Number.EPSILON) * 100);
  const rupees = Math.floor((paise + 50) / 100);

  return {
    amountBeforeRounding: paise / 100,
    roundedAmount: rupees,
    roundOff: (rupees * 100 - paise) / 100,
  };
};

// Signed display for the round-off value, e.g. "+?0.45" / "-?0.45" / "?0.00"
const formatRoundOff = (value) => {
  const v = Number(value || 0);
  if (v > 0) return `+?${v.toFixed(2)}`;
  if (v < 0) return `-?${Math.abs(v).toFixed(2)}`;
  return "?0.00";
};

const formatRoundOffRs = (value) => {
  const v = Number(value || 0);
  if (v > 0) return `+${rs(v)}`;
  if (v < 0) return `-${rs(Math.abs(v))}`;
  return rs(0);
};

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const getMenuArray = (response) => {
  const root = response?.data;
  if (Array.isArray(root)) return root;
  if (Array.isArray(root?.data?.menu)) return root.data.menu;
  if (Array.isArray(root?.data)) return root.data;
  if (Array.isArray(root?.menu)) return root.menu;
  if (Array.isArray(root?.foodItems)) return root.foodItems;
  if (Array.isArray(root?.items)) return root.items;
  return [];
};

const getFoodId = (item) =>
  item?.id || item?.foodItemId || item?.foodItem?.id;

const getFoodName = (item) =>
  item?.name || item?.foodItem?.name || "Food Item";

const getFoodPrice = (item) =>
  Number(
    item?.effectiveRate ??
      item?.branchRate ??
      item?.rate ??
      item?.price ??
      item?.defaultRate ??
      item?.foodItem?.effectiveRate ??
      item?.foodItem?.branchRate ??
      item?.foodItem?.rate ??
      item?.foodItem?.defaultRate ??
      0
  );

// const getFoodImage = (item) => {
//   const image =
//     item?.imageUrl ||
//     item?.image ||
//     item?.foodItem?.imageUrl ||
//     item?.foodItem?.image ||
//     null;

//   if (!image) return null;

//   if (/^data:/i.test(image)) return image;

//   try {
//     const url = new URL(image, window.location.origin);

//     if (
//       ["localhost", "127.0.0.1"].includes(url.hostname) ||
//       url.hostname === window.location.hostname
//     ) {
//       return `${url.pathname}${url.search}${url.hash}`;
//     }

//     if (/^https?:\/\//i.test(image)) return image;

//     return image.startsWith("/") ? image : `/${image}`;
//   } catch {
//     return image.startsWith("/") ? image : `/${image}`;
//   }
// };


const getFoodImage = (item) => {
  const image =
    item?.imageUrl ||
    item?.image ||
    item?.foodItem?.imageUrl ||
    item?.foodItem?.image ||
    null;

  return getBackendAssetUrl(image);
};


const getFoodCategory = (item) =>
  item?.category || item?.foodItem?.category || null;

const getUserFromStorage = () => {
  try {
    for (const key of ["user", "currentUser", "authUser", "userData"]) {
      const value = localStorage.getItem(key);
      if (value) {
        const parsed = JSON.parse(value);
        if (parsed) return parsed;
      }
    }
  } catch (error) {
    console.error("User storage read error:", error);
  }
  return null;
};

const getFoodType = (item) => {
  const value =
    item?.foodType ??
    item?.type ??
    item?.foodCategoryType ??
    item?.isVeg ??
    item?.is_veg ??
    item?.foodItem?.foodType ??
    item?.foodItem?.type ??
    item?.foodItem?.isVeg ??
    item?.foodItem?.is_veg;

  const normalized = String(value).toLowerCase();

  if (
    value === true ||
    value === 1 ||
    normalized === "true" ||
    normalized === "veg" ||
    normalized === "vegetarian"
  )
    return "VEG";

  if (
    value === false ||
    value === 0 ||
    normalized === "false" ||
    normalized === "non-veg" ||
    normalized === "nonveg" ||
    normalized === "non_veg"
  )
    return "NON_VEG";

  return "UNKNOWN";
};

// Branch details printed at the top of the receipt (below the logo).
const getBranchInfo = (user) => {
  const b = user?.branch || {};

  const address =
    b.address ||
    user?.branchAddress ||
    [b.addressLine1, b.addressLine2, b.city, b.state, b.pincode]
      .filter(Boolean)
      .join(", ");

  return {
    name: b.name || user?.branchName || "",
    address: address || "",
    phone: b.phone || b.mobile || user?.branchPhone || "",
    gstin: b.gstin || b.gstNumber || "",
  };
};

// Load the public-folder logo and convert it to a data URI.
// The data URI is passed into ReceiptPrint so html2canvas can capture it reliably.
const loadLogoAsDataUri = async () => {
  try {
    const response = await fetch(LOGO_SRC, { cache: "force-cache" });
    if (!response.ok) {
      throw new Error(`Logo request failed with status ${response.status}`);
    }

    const blob = await response.blob();
    if (!blob.type.startsWith("image/")) {
      throw new Error("The logo response is not an image.");
    }

    const dataUri = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Unable to convert logo image."));
      reader.readAsDataURL(blob);
    });

    const image = new Image();
    image.src = dataUri;
    if (typeof image.decode === "function") {
      await image.decode();
    } else {
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error("Logo image could not be decoded."));
      });
    }

    if (!image.naturalWidth || !image.naturalHeight) {
      throw new Error("Logo image has invalid dimensions.");
    }

    console.info("Receipt logo loaded successfully.");
    return dataUri;
  } catch (error) {
    console.error("Receipt logo loading error:", error);
    return null;
  }
};

// Self-contained receipt HTML with inline styles (for QZ Tray)
const buildReceiptHtml = (receipt, logoDataUri) => {
  const branch = receipt.branch || {};
  const items = Array.isArray(receipt.items) ? receipt.items : [];

  const row = (left, right, bold = false) => `
    <div style="display:flex;justify-content:space-between;${
      bold ? "font-weight:bold;font-size:14px;" : ""
    }">
      <span>${left}</span><span>${right}</span>
    </div>`;

  const hr = `<hr style="border:0;border-top:1px dashed #000;margin:6px 0;" />`;

  const itemRows = items
    .map(
      (item) => `
      <tr>
        <td style="padding:2px 0;word-break:break-word;">${escapeHtml(item.name)}</td>
        <td style="padding:2px 0;text-align:center;">${item.quantity}</td>
        <td style="padding:2px 0;text-align:right;">${rs(item.price * item.quantity)}</td>
      </tr>`
    )
    .join("");

  let paymentLines = "";
  if (receipt.paymentMethod === "CASH") {
    paymentLines = `<div>Cash: ${rs(receipt.cashAmount)}</div>`;
  } else if (receipt.paymentMethod === "UPI") {
    paymentLines = `<div>UPI: ${rs(receipt.upiAmount)}</div>`;
  } else if (receipt.paymentMethod === "SPLIT") {
    paymentLines = `<div>Cash: ${rs(receipt.cashAmount)}</div><div>UPI: ${rs(
      receipt.upiAmount
    )}</div>`;
  }

  return `
<html>
  <head><meta charset="utf-8" /></head>
  <body style="margin:0;padding:0;">
    <div style="width:${PAPER_WIDTH_MM}mm;font-family:'Courier New',monospace;font-size:12px;color:#000;padding:2mm;box-sizing:border-box;">

      <div style="text-align:center;">
        ${
          logoDataUri
            ? `<img src="${logoDataUri}" style="width:40mm;max-width:100%;display:block;margin:0 auto 4px;" />`
            : ""
        }
        <div style="font-size:15px;font-weight:bold;">${escapeHtml(
          branch.name || "BAWA RESTAURANT"
        )}</div>
        ${branch.address ? `<div>${escapeHtml(branch.address)}</div>` : ""}
        ${branch.phone ? `<div>Ph: ${escapeHtml(branch.phone)}</div>` : ""}
        ${branch.gstin ? `<div>GSTIN: ${escapeHtml(branch.gstin)}</div>` : ""}
      </div>

      <div style="text-align:center;font-weight:bold;margin-top:6px;">PAYMENT RECEIPT</div>
      ${hr}

   <div>Invoice: ${escapeHtml(receipt.invoiceNumber)}</div>
<div>Date: ${escapeHtml(receipt.date)}</div>

      ${hr}

      <table style="width:100%;border-collapse:collapse;font-size:12px;">
        <thead>
          <tr>
            <th style="text-align:left;">Item</th>
            <th style="text-align:center;">Qty</th>
            <th style="text-align:right;">Amount</th>
          </tr>
        </thead>
        <tbody>${itemRows}</tbody>
      </table>
      ${hr}

      ${row("Subtotal", rs(receipt.subtotal))}
      ${
        receipt.discountAmount > 0
          ? row("Discount", `-${rs(receipt.discountAmount)}`)
          : ""
      }

      ${row("CGST (2.5%)", rs(receipt.cgst))}
      ${row("SGST (2.5%)", rs(receipt.sgst))}
      ${
        receipt.amountBeforeRounding !== undefined
          ? row("Amount Before Rounding", rs(receipt.amountBeforeRounding)) +
            row("Round Off", formatRoundOffRs(receipt.roundOff))
          : ""
      }
      ${hr}
      ${row("GRAND TOTAL", rs(receipt.total), true)}
      ${hr}



      ${hr}

     <div style="text-align:center; white-space:nowrap; font-weight:bold; margin-top:8px;">
  Thank you! Visit Again
</div>

// <div style="text-align:center; font-size:10px; line-height:1.5; margin-top:6px;">
//   ஆர்டரின் பெயரில் அணைத்து விசேஷங்களுக்கும் சமைத்து தரப்படும்
// </div>
    </div>
  </body>
</html>`;
};

// Receipt Preview paper (screen only).
// Mirrors the layout of the printed receipt (same sections, 72mm width).
// It is purely presentational: it never prints, saves or completes a bill.
// function ReceiptPreviewPaper({ receipt }) {
//   const branch = receipt.branch || {};
//   const items = Array.isArray(receipt.items) ? receipt.items : [];
//   const [logoFailed, setLogoFailed] = useState(false);

//   return (
//     <div className="receipt-preview-paper" style={{ width: `${PAPER_WIDTH_MM}mm` }}>
//       <div className="rp-center">
//         {!logoFailed && (
//           <img
//             className="rp-logo"
//             src={LOGO_SRC}
//             alt="Logo"
//             onError={() => setLogoFailed(true)}
//           />
//         )}
//         <div className="rp-name">{branch.name || "BAWA RESTAURANT"}</div>
//         {branch.address && <div>{branch.address}</div>}
//         {branch.phone && <div>Ph: {branch.phone}</div>}
//         {branch.gstin && <div>GSTIN: {branch.gstin}</div>}
//       </div>

//       <div className="rp-title">PAYMENT RECEIPT</div>
//       <hr className="rp-hr" />

//       <div>Invoice: {receipt.invoiceNumber}</div>
//       <div>Date: {receipt.date}</div>

//       <hr className="rp-hr" />

//       <table className="rp-table">
//         <thead>
//           <tr>
//             <th className="rp-left">Item</th>
//             <th className="rp-mid">Qty</th>
//             <th className="rp-right">Rate</th>
//             <th className="rp-right">Amount</th>
//           </tr>
//         </thead>
//         <tbody>
//           {items.map((item) => (
//             <tr key={item.id}>
//               <td className="rp-left rp-item-name">{item.name}</td>
//               <td className="rp-mid">{item.quantity}</td>
//               <td className="rp-right">{Number(item.price || 0).toFixed(2)}</td>
//               <td className="rp-right">
//                 {(Number(item.price || 0) * Number(item.quantity || 0)).toFixed(2)}
//               </td>
//             </tr>
//           ))}
//         </tbody>
//       </table>

//       <hr className="rp-hr" />

//       <div className="rp-row">
//         <span>Subtotal</span>
//         <span>{rs(receipt.subtotal)}</span>
//       </div>
//       {receipt.discountAmount > 0 && (
//         <div className="rp-row">
//           <span>Discount</span>
//           <span>-{rs(receipt.discountAmount)}</span>
//         </div>
//       )}
//       <div className="rp-row">
//         <span>CGST (2.5%)</span>
//         <span>{rs(receipt.cgst)}</span>
//       </div>
//       <div className="rp-row">
//         <span>SGST (2.5%)</span>
//         <span>{rs(receipt.sgst)}</span>
//       </div>
//       <div className="rp-row">
//         <span>Amount Before Rounding</span>
//         <span>{rs(receipt.amountBeforeRounding)}</span>
//       </div>
//       <div className="rp-row">
//         <span>Round Off</span>
//         <span>{formatRoundOffRs(receipt.roundOff)}</span>
//       </div>

//       <hr className="rp-hr" />

//       <div className="rp-row rp-grand">
//         <span>GRAND TOTAL</span>
//         <span>{rs(receipt.total)}</span>
//       </div>

//       <hr className="rp-hr" />

//       <div className="rp-thanks">Thank you! Visit Again</div>
//       {/* <div className="rp-tamil">
//         ஆர்டரின் பெயரில் அணைத்து விசேஷங்களுக்கும் சமைத்து தரப்படும்
//       </div> */}
//     </div>
//   );
// }

function ReceiptPreviewPaper({ receipt }) {
  const branch = receipt.branch || {};
  const items = Array.isArray(receipt.items) ? receipt.items : [];
  const [logoFailed, setLogoFailed] = useState(false);

  return (
    <div className="receipt-preview-paper" style={{ width: `${PAPER_WIDTH_MM}mm` }}>
      <div className="rp-center">
        {!logoFailed && (
          <img
            className="rp-logo"
            src={LOGO_SRC}
            alt="Bawa Restaurant"
            onError={() => setLogoFailed(true)}
          />
        )}
        <div className="rp-name">{branch.name || "BAWA RESTAURANT"}</div>
        {branch.address && <div>{branch.address}</div>}
        {branch.phone && <div>Ph: {branch.phone}</div>}
        {branch.gstin && <div>GSTIN: {branch.gstin}</div>}
      </div>

      <div className="rp-title">PAYMENT RECEIPT</div>
      <hr className="rp-hr" />

      <div className="rp-meta">Invoice: {receipt.invoiceNumber || "-"}</div>
      <div className="rp-meta">Date: {receipt.date || "-"}</div>
      {receipt.serviceMode && <div className="rp-meta">Type: {receipt.serviceMode}</div>}
      {receipt.cashier && <div className="rp-meta">Cashier: {receipt.cashier}</div>}

      <hr className="rp-hr" />

      <table className="rp-table">
        <colgroup>
          <col className="rp-col-item" />
          <col className="rp-col-qty" />
          <col className="rp-col-rate" />
          <col className="rp-col-amount" />
        </colgroup>
        <thead>
          <tr>
            <th className="rp-left">Item</th>
            <th className="rp-mid">Qty</th>
            <th className="rp-right">Rate</th>
            <th className="rp-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => (
            <tr key={item.id || `${item.name || "item"}-${index}`}>
              <td className="rp-left rp-item-name">{item.name || "Food Item"}</td>
              <td className="rp-mid">{Number(item.quantity || 0)}</td>
              <td className="rp-right">{Number(item.price || 0).toFixed(2)}</td>
              <td className="rp-right">
                {(Number(item.price || 0) * Number(item.quantity || 0)).toFixed(2)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <hr className="rp-hr" />

      <div className="rp-row"><span>Subtotal</span><span>{rs(receipt.subtotal)}</span></div>
      {Number(receipt.discountAmount || 0) > 0 && (
        <div className="rp-row">
          <span>Discount</span><span>-{rs(receipt.discountAmount)}</span>
        </div>
      )}
      <div className="rp-row"><span>CGST (2.5%)</span><span>{rs(receipt.cgst)}</span></div>
      <div className="rp-row"><span>SGST (2.5%)</span><span>{rs(receipt.sgst)}</span></div>
      {receipt.amountBeforeRounding !== undefined && (
        <>
          <div className="rp-row">
            <span>Amount Before Rounding</span><span>{rs(receipt.amountBeforeRounding)}</span>
          </div>
          <div className="rp-row">
            <span>Round Off</span><span>{formatRoundOffRs(receipt.roundOff)}</span>
          </div>
        </>
      )}

      <hr className="rp-hr" />
      <div className="rp-row rp-grand">
        <span>GRAND TOTAL</span><span>{rs(receipt.total)}</span>
      </div>
      <hr className="rp-hr" />
      <div className="rp-thanks">Thank you! Visit Again</div>
    </div>
  );
}

function Billing() {
  // Menu
  const [menuItems, setMenuItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [search, setSearch] = useState("");
  const [foodType, setFoodType] = useState("ALL");
  const [serviceMode, setServiceMode] = useState("DINE_IN");
  const searchInputRef = useRef(null);

  // Cart
  const [cart, setCart] = useState([]);
  const [discount, setDiscount] = useState("");

  // Payment
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [cashAmount, setCashAmount] = useState("");
  const [upiAmount, setUpiAmount] = useState("");

  // Summary and held bills
  const [summary, setSummary] = useState({
    bills: 0,
    sales: 0,
    cash: 0,
    upi: 0,
    outstanding: 0,
  });
  const [heldBills, setHeldBills] = useState([]);

  // UI
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showHeldBills, setShowHeldBills] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [showCancel, setShowCancel] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

  // Current bill
  const [draftId, setDraftId] = useState(null);
  const [holdNumber, setHoldNumber] = useState(null);
  const [invoiceNumber, setInvoiceNumber] = useState(null);

  // Printing
  const [printPayload, setPrintPayload] = useState(null);
  const printedInvoiceRef = useRef(null);
  const logoDataUriRef = useRef(null);

  const user = useMemo(() => getUserFromStorage(), []);

  // Preload the logo and retain it as a data URI for reliable thermal capture.
  useEffect(() => {
    let mounted = true;

    loadLogoAsDataUri().then((uri) => {
      if (mounted) logoDataUriRef.current = uri;
    });

    return () => {
      mounted = false;
    };
  }, []);

  // Direct print through QZ Tray; falls back to the browser print dialog.



const printReceipt = async (receipt) => {
  let printContainer = null;
  let root = null;

  try {
    if (!receipt) throw new Error("Receipt data is missing.");

    // Use the cached logo; retry once if the preload has not completed yet.
    let logoDataUri = logoDataUriRef.current;
    if (!logoDataUri) {
      logoDataUri = await loadLogoAsDataUri();
      logoDataUriRef.current = logoDataUri;
    }

    if (!logoDataUri) {
      console.warn("Receipt logo is unavailable. Printing without the logo.");
    }

    const receiptWithLogo = { ...receipt, logoDataUri };

    // Render the receipt off-screen; do not invoke the browser print dialog.
    printContainer = document.createElement("div");
    Object.assign(printContainer.style, {
      position: "fixed",
      left: "-10000px",
      top: "0",
      width: "72mm",
      minWidth: "72mm",
      background: "#ffffff",
      color: "#000000",
      zIndex: "-1",
      overflow: "visible",
    });
    document.body.appendChild(printContainer);

    root = createRoot(printContainer);
    root.render(<ReceiptPrint receipt={receiptWithLogo} />);

    // Wait for React to commit the component before querying its DOM.
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    const receiptElement = printContainer.querySelector(".thermal-receipt");
    if (!receiptElement) {
      throw new Error("Receipt component could not be rendered.");
    }

    // Wait for all receipt images to finish loading and decoding.
    const images = Array.from(receiptElement.querySelectorAll("img"));
    await Promise.all(images.map(async (img) => {
      try {
        if (!img.complete) {
          await new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = () => reject(new Error(`Image failed to load: ${img.src}`));
          });
        }
        if (typeof img.decode === "function") await img.decode();
      } catch (imageError) {
        console.error("Receipt image could not be loaded:", imageError);
      }
    }));

    if (document.fonts?.ready) await document.fonts.ready;

    const canvas = await html2canvas(receiptElement, {
      backgroundColor: "#ffffff",
      scale: 3,
      useCORS: true,
      allowTaint: false,
      logging: false,
      imageTimeout: 15000,
      scrollX: 0,
      scrollY: 0,
    });

    if (!canvas.width || !canvas.height) {
      throw new Error("Receipt image generation failed.");
    }

    const base64 = canvas.toDataURL("image/png").split(",")[1];
    if (!base64) throw new Error("Unable to generate receipt image.");

    // Send the captured receipt directly to the installed Android print bridge.
    const response = await fetch("http://localhost:9100/print", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cut: true,
        paperWidth: 80,
        reference: String(receipt.invoiceNumber || ""),
        content: [
          { type: "image", base64, align: "center" },
          { type: "feed", lines: 3 },
        ],
      }),
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(
        result.message || result.detail || `Print failed with status ${response.status}`
      );
    }

    console.info("Receipt printed successfully:", result);
    return true;
  } catch (error) {
    console.error("Thermal printing failed:", error);
    alert(
      `Receipt printing failed: ${error.message}. Check that the Android print bridge is running and the Bluetooth printer is connected.`
    );
    return false;
  } finally {
    if (root) root.unmount();
    if (printContainer) printContainer.remove();
  }
};




  // Print only after a successful completion and a known invoice number.


  // Print after successful billing, then start a new bill.
  useEffect(() => {
    if (!printPayload?.invoiceNumber) return;

    const invoiceKey = String(printPayload.invoiceNumber);

    if (printedInvoiceRef.current === invoiceKey) return;

    // Prevent duplicate print requests.
    printedInvoiceRef.current = invoiceKey;

    let cancelled = false;

    const printAndStartNewBill = async () => {
      const printed = await printReceipt(printPayload);

      if (cancelled) return;

      if (printed) {
        // Reset the completed bill after printing succeeds.
        startNewBill();
      } else {
        // Keep the completed bill on screen if printing fails.
        // The cashier can retry printing without losing the invoice.
        alert(
          `Invoice ${invoiceKey} is completed, but printing failed.`
        );
      }
    };

    void printAndStartNewBill();

    return () => {
      cancelled = true;
    };
  }, [printPayload]);



  // // Disconnect QZ when leaving the page
  // useEffect(() => {
  //   return () => {
  //     try {
  //       if (qz.websocket.isActive()) qz.websocket.disconnect();
  //     } catch {
  //       /* ignore */
  //     }
  //   };
  // }, []);

  // Load menu
  const loadMenu = async () => {
    try {
      const response = await api.get("/branch/menu");
      const items = getMenuArray(response);
      setMenuItems(items);

      const categoryMap = new Map();

      items.forEach((item) => {
        const category = getFoodCategory(item);
        if (category?.id) categoryMap.set(String(category.id), category);
      });

      setCategories(Array.from(categoryMap.values()));
    } catch (error) {
      console.error("Menu error:", error);
    }
  };

  // Load today's summary
  const loadSummary = async () => {
    try {
      const response = await getTodayBillingSummary();
      const data = response?.data || response || {};

      setSummary({
        bills: Number(data.bills ?? data.totalBills ?? data.completedBills ?? 0),
        sales: Number(data.sales ?? data.totalSales ?? data.totalAmount ?? 0),
        cash: Number(data.cash ?? data.cashAmount ?? 0),
        upi: Number(data.upi ?? data.upiAmount ?? 0),
        outstanding: Number(data.outstanding ?? 0),
      });
    } catch (error) {
      console.error("Summary error:", error);
    }
  };

  // Load held bills
  const loadHeldBills = async () => {
    try {
      const response = await getHeldBilling();
      const data = response?.data || response || [];
      setHeldBills(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Held bills error:", error);
    }
  };

  // Initial loading
  useEffect(() => {
    let mounted = true;

    const init = async () => {
      setLoading(true);
      await Promise.all([loadMenu(), loadSummary(), loadHeldBills()]);
      if (mounted) setLoading(false);
    };

    init();

    return () => {
      mounted = false;
    };
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "F3") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }

      if (event.key === "F9") {
        event.preventDefault();
        if (cart.length > 0 && !invoiceNumber) openPaymentModal();
      }

      if (event.key === "Escape") {
        setShowPayment(false);
        setShowHeldBills(false);
        setShowCancel(false);
        setShowPreview(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [cart.length, invoiceNumber]);

  // Filter menu
  const filteredMenu = useMemo(() => {
    const query = search.trim().toLowerCase();

    return menuItems.filter((item) => {
      const name = getFoodName(item).toLowerCase();
      const category = getFoodCategory(item);
      const categoryId =
        category?.id || item?.categoryId || item?.foodItem?.categoryId;

      const matchesSearch = !query || name.includes(query);
      const matchesCategory =
        selectedCategory === "ALL" ||
        String(categoryId) === String(selectedCategory);

      const type = getFoodType(item);
      const matchesType =
        foodType === "ALL" ||
        (foodType === "VEG" && type === "VEG") ||
        (foodType === "NON_VEG" && type === "NON_VEG");

      return matchesSearch && matchesCategory && matchesType;
    });
  }, [menuItems, search, selectedCategory, foodType]);

  // Totals
  const subtotal = useMemo(
    () =>
      cart.reduce(
        (sum, item) =>
          sum + Number(item.price || 0) * Number(item.quantity || 0),
        0
      ),
    [cart]
  );

  const discountAmount = Math.min(
    Math.max(Number(discount || 0), 0),
    subtotal
  );
  const taxableAmount = subtotal - discountAmount;
  const cgst = taxableAmount * 0.025;
  const sgst = taxableAmount * 0.025;
  // Amount after discount + GST, before paisa rounding (unchanged calculation).
  const grossTotal = taxableAmount + cgst + sgst;

  // Rounding is applied once, only on the final bill amount.
  // `total` is the whole-rupee payable amount used everywhere below
  // (payment modal, cash/UPI/split validation, completion, preview, receipt).
  const { amountBeforeRounding, roundedAmount, roundOff } =
    roundToWholeRupee(grossTotal);
  const total = roundedAmount;

  // Receipt preview data: built from the live cart and the existing totals.
  // Nothing is saved, completed or printed from here.

// Receipt preview data: built from the live cart and the existing totals.
// Nothing is saved, completed or printed from here.
const previewReceipt = useMemo(
  () => ({
    invoiceNumber: "Pending (Preview)",
    branch: getBranchInfo(user),
    date: new Date().toLocaleString("en-IN"),

    // Additional receipt details
    serviceMode,
    cashier: user?.name || user?.username || "Branch User",

    items: cart,
    subtotal,
    discountAmount,
    taxableAmount,
    cgst,
    sgst,
    amountBeforeRounding,
    roundOff,
    total,
  }),
  [
    cart,
    user,
    serviceMode,
    subtotal,
    discountAmount,
    taxableAmount,
    cgst,
    sgst,
    amountBeforeRounding,
    roundOff,
    total,
  ]
);


  // Add food item
  const addToCart = (item) => {
    if (invoiceNumber) return;

    const id = getFoodId(item);
    if (id == null) return;

    const price = getFoodPrice(item);
    if (!Number.isFinite(price) || price < 0) return;

    setCart((current) => {
      const existing = current.find((x) => String(x.id) === String(id));

      if (existing) {
        return current.map((x) =>
          String(x.id) === String(id)
            ? { ...x, quantity: Number(x.quantity || 0) + 1 }
            : x
        );
      }

      return [
        ...current,
        {
          id: String(id),
          name: getFoodName(item),
          price,
          quantity: 1,
          image: getFoodImage(item),
        },
      ];
    });
  };

  const changeQuantity = (id, amount) => {
    if (invoiceNumber) return;

    const delta = Number(amount);
    if (!Number.isFinite(delta) || delta === 0) return;

    setCart((current) =>
      current.reduce((next, item) => {
        if (String(item.id) !== String(id)) {
          next.push(item);
          return next;
        }

        const quantity = Math.max(0, Number(item.quantity || 0) + delta);
        if (quantity > 0) next.push({ ...item, quantity });
        return next;
      }, [])
    );
  };

  const decreaseQuantity = (id) => changeQuantity(id, -1);
  const increaseQuantity = (id) => changeQuantity(id, 1);

  const removeItem = (id) => {
    if (invoiceNumber) return;
    setCart((current) =>
      current.filter((item) => String(item.id) !== String(id))
    );
  };

  const clearBill = () => {
    if (!cart.length && !draftId) return;

    if (!window.confirm("Clear current bill?")) return;

    setCart([]);
    setDiscount("");
    setDraftId(null);
    setHoldNumber(null);
    setCashAmount("");
    setUpiAmount("");
    setPaymentMethod("CASH");
  };

  const startNewBill = () => {
    setCart([]);
    setDiscount("");
    setCashAmount("");
    setUpiAmount("");
    setPaymentMethod("CASH");
    setDraftId(null);
    setHoldNumber(null);
    setInvoiceNumber(null);
    setPrintPayload(null);
    setCancelReason("");
    setShowPreview(false);
  };

  // Payment method selection
  const selectPayment = (method) => {
    setPaymentMethod(method);

    const amount = Number(total.toFixed(2));

    if (method === "CASH") {
      setCashAmount(String(amount));
      setUpiAmount("");
    } else if (method === "UPI") {
      setCashAmount("");
      setUpiAmount(String(amount));
    } else {
      setCashAmount("");
      setUpiAmount("");
    }
  };

  const openPaymentModal = () => {
    selectPayment("CASH");
    setShowPreview(false);
    setShowPayment(true);
  };

  // Hold bill
  const handleHold = async () => {
    if (!cart.length) {
      alert("Please add food items.");
      return;
    }

    try {
      setSaving(true);

      const payload = {
        items: cart.map((item) => ({
          foodItemId: item.id,
          quantity: item.quantity,
        })),
        discountAmount,
      };

      const response = draftId
        ? await updateDraftBilling({ id: draftId, ...payload })
        : await holdBilling(payload);

      const data = response?.data || response || {};
      const order = data?.order || data;

      setDraftId(data?.id || order?.id || null);
      setHoldNumber(data?.holdNumber || order?.holdNumber || null);

      await loadHeldBills();

      alert(
        data?.holdNumber || order?.holdNumber
          ? `${data?.holdNumber || order?.holdNumber} held successfully.`
          : "Bill held successfully."
      );
    } catch (error) {
      console.error("Hold error:", error);
      alert(error.response?.data?.message || "Unable to hold bill.");
    } finally {
      setSaving(false);
    }
  };

  // Resume held bill
  const resumeBill = async (bill) => {
    try {
      setSaving(true);

      const response = await getDraftBilling(bill.id);
      const data = response?.data || response || {};
      const order = data?.order || data;
      const items = order?.items || order?.orderItems || [];

      const restored = items.map((item) => {
        const food = item?.foodItem || item?.food || {};

        return {
          id: String(item?.foodItemId || food?.id || item?.id || ""),
          name: food?.name || item?.name || "Food Item",
          price: Number(
            item?.unitPrice ??
              item?.price ??
              food?.rate ??
              food?.defaultRate ??
              0
          ),
          quantity: Number(item?.quantity || 1),
          image: getFoodImage(food),
        };
      });

      setCart(restored);
      setDiscount(Number(order?.discountAmount || 0) || "");
      setDraftId(order?.id || bill.id);
      setHoldNumber(order?.holdNumber || bill?.holdNumber || null);
      setInvoiceNumber(null);
      setPrintPayload(null);
      setShowHeldBills(false);
    } catch (error) {
      console.error("Resume error:", error);
      alert(error.response?.data?.message || "Unable to resume bill.");
    } finally {
      setSaving(false);
    }
  };

  // Delete a held draft using the existing cancel endpoint
  const deleteHeldBill = async (bill) => {
    const label = bill?.holdNumber || "this held bill";

    if (!window.confirm(`Delete ${label}? This cannot be undone.`)) return;

    try {
      setSaving(true);

      await cancelBilling({
        id: bill.id,
        cancellationReason: "Deleted from held bills",
      });

      if (String(draftId) === String(bill.id)) {
        setCart([]);
        setDiscount("");
        setDraftId(null);
        setHoldNumber(null);
        setCashAmount("");
        setUpiAmount("");
      }

      await loadHeldBills();
      alert(`${label} deleted.`);
    } catch (error) {
      console.error("Delete held bill error:", error);
      alert(error.response?.data?.message || "Unable to delete held bill.");
    } finally {
      setSaving(false);
    }
  };

  // Complete payment and prepare receipt only after API success
  const handleComplete = async () => {
    if (!cart.length) {
      alert("Please add food items.");
      return;
    }

    const amount = Number(total.toFixed(2));
    const cash = Number(cashAmount || 0);
    const upi = Number(upiAmount || 0);

    if (paymentMethod === "CASH" && Math.abs(cash - amount) > 0.01) {
      alert(`Cash amount must be ${money(amount)}.`);
      return;
    }

    if (paymentMethod === "UPI" && Math.abs(upi - amount) > 0.01) {
      alert(`UPI amount must be ${money(amount)}.`);
      return;
    }

    if (
      paymentMethod === "SPLIT" &&
      (cash < 0 || upi < 0 || Math.abs(cash + upi - amount) > 0.01)
    ) {
      alert(`Cash + UPI must equal ${money(amount)}.`);
      return;
    }

    try {
      setSaving(true);

      let currentId = draftId;

      if (!currentId) {
        const holdResponse = await holdBilling({
          items: cart.map((item) => ({
            foodItemId: item.id,
            quantity: item.quantity,
          })),
          discountAmount,
        });

        const holdData = holdResponse?.data || holdResponse || {};
        currentId = holdData?.id || holdData?.order?.id;
      }

      if (!currentId) {
        throw new Error("The backend did not return an order ID.");
      }

      const completeResponse = await completeBilling({
        id: currentId,
        paymentMethod,
        cashAmount:
          paymentMethod === "CASH" || paymentMethod === "SPLIT" ? cash : 0,
        upiAmount:
          paymentMethod === "UPI" || paymentMethod === "SPLIT" ? upi : 0,
        // Rounding details so the saved bill matches the receipt.
        amountBeforeRounding,
        roundOff,
        finalAmount: amount,
      });

      const completeData = completeResponse?.data || completeResponse || {};

      const completedOrder =
        completeData?.order || completeData?.data?.order || completeData;

      const generatedInvoiceNumber =
        completeData?.invoiceNumber ||
        completeData?.data?.invoiceNumber ||
        completedOrder?.invoiceNumber ||
        null;

      // Preserve the completed bill on screen.
      setInvoiceNumber(generatedInvoiceNumber);

      // Prepare receipt only when the completion API succeeded
      // and supplied a usable invoice number.
      if (generatedInvoiceNumber) {
        setPrintPayload({
          invoiceNumber: generatedInvoiceNumber,
          branch: getBranchInfo(user),
          date: new Date().toLocaleString("en-IN"),
          serviceMode,
          cashier: user?.name || user?.username || "Branch User",
          items: cart.map((item) => ({ ...item })),
          subtotal,
          discountAmount,
          taxableAmount,
          cgst,
          sgst,
          amountBeforeRounding,
          roundOff,
          total,
          paymentMethod,
          cashAmount:
            paymentMethod === "CASH" || paymentMethod === "SPLIT" ? cash : 0,
          upiAmount:
            paymentMethod === "UPI" || paymentMethod === "SPLIT" ? upi : 0,
        });
      }

      setShowPayment(false);

      alert(
        generatedInvoiceNumber
          ? `Bill completed successfully.\nInvoice No: ${generatedInvoiceNumber}`
          : "Bill completed successfully, but no invoice number was returned. Receipt was not auto-printed."
      );

      await Promise.all([loadSummary(), loadHeldBills()]);
    } catch (error) {
      console.error("Complete error:", error);
      alert(
        error.response?.data?.message ||
          error.message ||
          "Unable to complete bill."
      );
    } finally {
      setSaving(false);
    }
  };

  // Cancel bill
  const handleCancel = async () => {
    if (!draftId) {
      setShowCancel(false);
      clearBill();
      return;
    }

    if (!cancelReason.trim()) {
      alert("Please enter cancellation reason.");
      return;
    }

    try {
      setSaving(true);

      await cancelBilling({
        id: draftId,
        cancellationReason: cancelReason.trim(),
      });

      setCart([]);
      setDiscount("");
      setDraftId(null);
      setHoldNumber(null);
      setInvoiceNumber(null);
      setPrintPayload(null);
      setCancelReason("");
      setShowCancel(false);

      await loadHeldBills();
      alert("Bill cancelled successfully.");
    } catch (error) {
      console.error("Cancel error:", error);
      alert(error.response?.data?.message || "Unable to cancel bill.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="billing-loading">
        <div className="billing-spinner" />
        <h3>Loading Billing</h3>
        <p>Loading branch menu...</p>
      </div>
    );
  }

  return (
    <div className="bawa-pos">

      <header className="pos-header">
        <div className="pos-logo-area">
          <div className="pos-logo">B</div>
          <div>
            <strong>BAWA</strong>
            <span>RESTAURANT MANAGEMENT</span>
          </div>
        </div>

        <div className="pos-header-info">
          <div className="header-pill">? Branch</div>
          <div className="header-pill">? Active Shift</div>

          {/* <button
            type="button"
            className="held-header-btn"
            onClick={() => setShowHeldBills(true)}
          >
            ? Held Bills
            {heldBills.length > 0 && <b>{heldBills.length}</b>}
          </button> */}
        </div>

        <div className="pos-header-right">
          <div className="header-search">
            ?
            <input
              ref={searchInputRef}
              placeholder="Search dish..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <kbd>F3</kbd>
          </div>

          <div className="sync-status">
            <i /> SYNCED
          </div>

          <div className="cashier-info">
            <div>
              <strong>{user?.name || user?.username || "Branch User"}</strong>
              <span>{user?.role || "BRANCH"}</span>
            </div>
            <div className="cashier-avatar">
              {(user?.name || user?.username || "B")[0]?.toUpperCase()}
            </div>
          </div>
        </div>
      </header>

      <main className="pos-main">
        <section className="menu-panel">
          <div className="service-tabs">
            {[
              ["DINE_IN", "??? Dine In"],
              ["TAKEAWAY", "??? Takeaway"],
              ["ONLINE", "? Online"],
            ].map(([value, label]) => (
              <button
                type="button"
                key={value}
                className={serviceMode === value ? "active" : ""}
                onClick={() => setServiceMode(value)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="food-search">
            <span>?</span>
            <input
              placeholder="Search food item..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button type="button" onClick={() => setSearch("")}>
                �
              </button>
            )}
          </div>

          <div className="category-row">
            <button
              type="button"
              className={selectedCategory === "ALL" ? "active" : ""}
              onClick={() => setSelectedCategory("ALL")}
            >
              All Items <span>{menuItems.length}</span>
            </button>

            {categories.map((category) => (
              <button
                type="button"
                key={category.id}
                className={
                  String(selectedCategory) === String(category.id)
                    ? "active"
                    : ""
                }
                onClick={() => setSelectedCategory(category.id)}
              >
                {category.name}
              </button>
            ))}
          </div>

          <div className="food-grid">
            {filteredMenu.length === 0 ? (
              <div className="menu-empty">
                <div>???</div>
                <strong>No food items found</strong>
                <span>
                  {menuItems.length === 0
                    ? "No menu items available for this branch."
                    : "Try another search or category."}
                </span>
              </div>
            ) : (
              filteredMenu.map((item, index) => {
                const id = getFoodId(item);
                const price = getFoodPrice(item);
                const image = getFoodImage(item);
                const cartItem = cart.find((x) => String(x.id) === String(id));

                return (
                  <article
                    className="food-card"
                    key={String(id ?? index)}
                    onClick={() => addToCart(item)}
                  >
                    <div className="food-card-top">
                      <span>#{String(index + 1).padStart(2, "0")}</span>
                      <i>?</i>
                    </div>

                    <div className="food-image">
                      {image ? (
                        <img src={image} alt={getFoodName(item)} />
                      ) : (
                        <div className="food-placeholder">🍛</div>
                      )}
                      {cartItem && (
                        <span className="cart-count">{cartItem.quantity}</span>
                      )}
                    </div>

                    <div className="food-details">
                      <strong>{getFoodName(item)}</strong>
                      <span>{getFoodCategory(item)?.name || "Food"}</span>
                    </div>

                    <div className="food-card-bottom">
                      <b>{money(price)}</b>
                      <button
                        type="button"
                        disabled={!!invoiceNumber}
                        onClick={(e) => {
                          e.stopPropagation();
                          addToCart(item);
                        }}
                      >
                        + ADD
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </section>

        <aside className="bill-panel">
          <div className="bill-header">
            <div>
              <h2>
                {invoiceNumber
                  ? `INVOICE ${invoiceNumber}`
                  : holdNumber
                    ? `HOLD ${holdNumber}`
                    : "BILL #NEW"}
              </h2>
              <span>
                {invoiceNumber
                  ? "Completed Bill"
                  : holdNumber
                    ? "Held Bill"
                    : "Current Bill"}
              </span>
            </div>

            {invoiceNumber ? (
              <button
                type="button"
                className="new-bill-btn"
                onClick={startNewBill}
              >
                ?? New Bill
              </button>
            ) : (
              <button type="button" onClick={clearBill}>
                Clear
              </button>
            )}
          </div>

          <div className="bill-items">
            {cart.length === 0 ? (
              <div className="bill-empty">
                <div>??</div>
                <strong>No items added</strong>
                <span>Select items from the menu to start a new bill.</span>
              </div>
            ) : (
              cart.map((item) => (
                <div className="bill-item" key={item.id}>
                  <div className="bill-item-main">
                    <div>
                      <strong>{item.name}</strong>
                      <span>{money(item.price)} each</span>
                    </div>
                    <button
                      type="button"
                      disabled={!!invoiceNumber}
                      onClick={() => removeItem(item.id)}
                    >
                      �
                    </button>
                  </div>

                  <div className="bill-item-bottom">
                    <div className="qty-control">
                      <button
                        type="button"
                        disabled={!!invoiceNumber}
                        onClick={() => decreaseQuantity(item.id)}
                      >
                        -
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        type="button"
                        disabled={!!invoiceNumber}
                        onClick={() => increaseQuantity(item.id)}
                      >
                        +
                      </button>
                    </div>
                    <strong>{money(item.price * item.quantity)}</strong>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="bill-summary">
            <div>
              <span>Subtotal</span>
              <strong>{money(subtotal)}</strong>
            </div>
            {discountAmount > 0 && (
              <div>
                <span>Discount</span>
                <strong>-{money(discountAmount)}</strong>
              </div>
            )}
            <div>
              <span>Taxable Amount</span>
              <strong>{money(taxableAmount)}</strong>
            </div>
            <div>
              <span>CGST 2.5%</span>
              <strong>{money(cgst)}</strong>
            </div>
            <div>
              <span>SGST 2.5%</span>
              <strong>{money(sgst)}</strong>
            </div>
            <div>
              <span>Amount Before Rounding</span>
              <strong>{money(amountBeforeRounding)}</strong>
            </div>
            <div className="round-off-row">
              <span>Round Off (+/-)</span>
              <strong
                className={
                  roundOff > 0 ? "round-up" : roundOff < 0 ? "round-down" : ""
                }
              >
                {formatRoundOff(roundOff)}
              </strong>
            </div>

            <div className="grand-total">
              <div>
                <strong>FINAL PAYABLE</strong>
                <span>Inclusive of taxes, rounded</span>
              </div>
              <b>{money(total)}</b>
            </div>
          </div>

          {invoiceNumber ? (
            <button
              type="button"
              className="settle-button new-bill-action"
              onClick={startNewBill}
            >
              <span>?? Start New Bill</span>
            </button>
          ) : (
            <>
              {/* <div className="bill-actions">
                <button
                  type="button"
                  className="hold-action"
                  disabled={saving || !cart.length}
                  onClick={handleHold}
                >
                  ? Hold Bill
                </button>
              </div> */}

              {/* Receipt preview: view only, no billing or printing */}
              {cart.length > 0 && (
                <button
                  type="button"
                  className="preview-receipt-button"
                  onClick={() => setShowPreview(true)}
                >
                  ?? Preview Receipt
                </button>
              )}

              <button
                type="button"
                className="settle-button"
                disabled={saving || !cart.length}
                onClick={openPaymentModal}
              >
                <span>Pay & Settle</span>
                <strong>{money(total)}</strong>
                <kbd>F9</kbd>
              </button>

              {draftId && (
                <button
                  type="button"
                  className="cancel-link"
                  onClick={() => setShowCancel(true)}
                >
                  Cancel Bill
                </button>
              )}
            </>
          )}
        </aside>
      </main>

      {/* Receipt preview modal */}
      {showPreview && (
        <div
          className="modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowPreview(false);
          }}
        >
          <div className="receipt-preview-modal">
            <div className="modal-head">
              <div>
                <h2>Receipt Preview</h2>
                <p>Preview only � bill is not saved or printed</p>
              </div>
              <button type="button" onClick={() => setShowPreview(false)}>
                �
              </button>
            </div>

            <div className="receipt-preview-body">
              {cart.length === 0 ? (
                <div className="receipt-preview-empty">
                  <div>??</div>
                  <strong>No items added</strong>
                  <span>Add food items to see the receipt preview.</span>
                </div>
              ) : (
                <ReceiptPreviewPaper receipt={previewReceipt} />
              )}
            </div>

            <div className="receipt-preview-actions">
              <button type="button" onClick={() => setShowPreview(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment modal */}
      {showPayment && (
        <div className="modal-overlay">
          <div className="payment-modal">
            <div className="modal-head">
              <div>
                <h2>Pay & Settle</h2>
                <p>Complete current bill</p>
              </div>
              <button type="button" onClick={() => setShowPayment(false)}>
                �
              </button>
            </div>

            <div className="modal-total">
              <span>TOTAL</span>
              <strong>{money(total)}</strong>
            </div>

            <div className="modal-payment-tabs">
              {[
                ["CASH", "??", "Cash"],
                ["UPI", "??", "UPI"],
                ["SPLIT", "?", "Split"],
              ].map(([value, icon, label]) => (
                <button
                  type="button"
                  key={value}
                  className={paymentMethod === value ? "active" : ""}
                  onClick={() => selectPayment(value)}
                >
                  {icon}
                  <strong>{label}</strong>
                </button>
              ))}
            </div>

            {paymentMethod === "CASH" && (
              <div className="payment-input">
                <label>Cash Amount</label>
                <div>
                  ?
                  <input
                    autoFocus
                    type="number"
                    min="0"
                    step="0.01"
                    value={cashAmount}
                    onChange={(e) => setCashAmount(e.target.value)}
                  />
                </div>
              </div>
            )}

            {paymentMethod === "UPI" && (
              <div className="payment-input">
                <label>UPI Amount</label>
                <div>
                  ?
                  <input
                    autoFocus
                    type="number"
                    min="0"
                    step="0.01"
                    value={upiAmount}
                    onChange={(e) => setUpiAmount(e.target.value)}
                  />
                </div>
              </div>
            )}

            {paymentMethod === "SPLIT" && (
              <div className="split-inputs">
                <div>
                  <label>Cash</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={cashAmount}
                    onChange={(e) => setCashAmount(e.target.value)}
                  />
                </div>
                <div>
                  <label>UPI</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={upiAmount}
                    onChange={(e) => setUpiAmount(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div className="modal-actions">
              <button type="button" onClick={() => setShowPayment(false)}>
                Back
              </button>
              <button type="button" disabled={saving} onClick={handleComplete}>
                {saving ? "Processing..." : "Confirm & Complete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Held bills modal */}
      {showHeldBills && (
        <div className="modal-overlay">
          <div className="held-modal">
            <div className="modal-head">
              <div>
                <h2>Held Bills</h2>
                <p>Resume pending bills</p>
              </div>
              <button type="button" onClick={() => setShowHeldBills(false)}>
                �
              </button>
            </div>

            <div className="held-list">
              {heldBills.length === 0 ? (
                <div className="held-empty">
                  <div>?</div>
                  <strong>No held bills</strong>
                  <span>Held bills will appear here.</span>
                </div>
              ) : (
                heldBills.map((bill) => {
                  const items = bill?.items || bill?.orderItems || [];
                  const quantity = items.reduce(
                    (sum, item) => sum + Number(item?.quantity || 0),
                    0
                  );

                  return (
                    <div className="held-item" key={bill.id}>
                      <div>
                        <strong>{bill.holdNumber || "Held Bill"}</strong>
                        <span>
                          {bill.createdAt
                            ? new Date(bill.createdAt).toLocaleString()
                            : ""}
                        </span>
                      </div>

                      <div>
                        <span>{quantity} items</span>
                        <strong>
                          {money(bill.totalAmount || bill.subtotal || 0)}
                        </strong>
                      </div>

                      <div className="held-actions">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => resumeBill(bill)}
                        >
                          Resume
                        </button>
                        <button
                          type="button"
                          className="held-delete-btn"
                          disabled={saving}
                          onClick={() => deleteHeldBill(bill)}
                          aria-label="Delete held bill"
                        >
                          ??
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Cancel modal */}
      {showCancel && (
        <div className="modal-overlay">
          <div className="cancel-modal">
            <div className="warning-icon">!</div>
            <h2>Cancel Bill</h2>
            <p>Enter cancellation reason.</p>

            <textarea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Cancellation reason..."
            />

            <div className="modal-actions">
              <button
                type="button"
                onClick={() => {
                  setShowCancel(false);
                  setCancelReason("");
                }}
              >
                Keep Bill
              </button>
              <button
                type="button"
                className="danger"
                disabled={saving}
                onClick={handleCancel}
              >
                {saving ? "Cancelling..." : "Cancel Bill"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Billing;
