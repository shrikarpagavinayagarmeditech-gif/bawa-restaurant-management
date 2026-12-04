import React from "react";
import "./ReceiptPrint.css";

const LOGO_SRC = "/images/bawa_hotel_tamil_logo.jpeg";
const money = (value) => `Rs. ${Number(value || 0).toFixed(2)}`;

const signedRoundOff = (value) => {
  const amount = Number(value || 0);
  if (amount > 0) return `+${money(amount)}`;
  if (amount < 0) return `-${money(Math.abs(amount))}`;
  return money(0);
};

function ReceiptRow({ label, value, bold = false }) {
  return (
    <div className={`receipt-row${bold ? " receipt-row-bold" : ""}`}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

export default function ReceiptPrint({ receipt }) {
  if (!receipt) return null;

  const branch = receipt.branch || {};
  const items = Array.isArray(receipt.items) ? receipt.items : [];
  const logoSrc = receipt.logoDataUri || LOGO_SRC;
  const method = String(receipt.paymentMethod || "").toUpperCase();

  return (
    <div id="receipt-print-root">
      <div className="thermal-receipt">
        <header className="receipt-header">
          {logoSrc ? (
            <img
              className="receipt-logo"
              src={logoSrc}
              alt="Bawa Restaurant"
              crossOrigin="anonymous"
            />
          ) : null}

          <div className="receipt-branch-name">
            {branch.name || "BAWA RESTAURANT"}
          </div>
          {branch.address ? <div>{branch.address}</div> : null}
          {branch.phone ? <div>Ph: {branch.phone}</div> : null}
          {branch.gstin ? <div>GSTIN: {branch.gstin}</div> : null}
        </header>

        <div className="receipt-title">PAYMENT RECEIPT</div>
        <hr className="receipt-divider" />

        <section className="receipt-meta">
          <div>Invoice: {receipt.invoiceNumber || "-"}</div>
          <div>Date: {receipt.date || "-"}</div>
          {receipt.serviceMode ? <div>Type: {receipt.serviceMode}</div> : null}
          {receipt.cashier ? <div>Cashier: {receipt.cashier}</div> : null}
        </section>

        <hr className="receipt-divider" />

        <table className="receipt-items">
          <colgroup>
            <col className="col-item" />
            <col className="col-qty" />
            <col className="col-rate" />
            <col className="col-amount" />
          </colgroup>
          <thead>
            <tr>
              <th>Item</th>
              <th>Qty</th>
              <th>Rate</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => {
              const quantity = Number(item.quantity || 0);
              const price = Number(item.price || 0);
              return (
                <tr key={item.id || `${item.name || "item"}-${index}`}>
                  <td className="receipt-item-name">{item.name || "Food Item"}</td>
                  <td className="receipt-qty">{quantity}</td>
                  <td className="receipt-number">{price.toFixed(2)}</td>
                  <td className="receipt-number">{(price * quantity).toFixed(2)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <hr className="receipt-divider" />

        <section className="receipt-totals">
          <ReceiptRow label="Subtotal" value={money(receipt.subtotal)} />
          {Number(receipt.discountAmount || 0) > 0 ? (
            <ReceiptRow
              label="Discount"
              value={`-${money(receipt.discountAmount)}`}
            />
          ) : null}
          <ReceiptRow label="CGST (2.5%)" value={money(receipt.cgst)} />
          <ReceiptRow label="SGST (2.5%)" value={money(receipt.sgst)} />
          {receipt.amountBeforeRounding !== undefined ? (
            <>
              <ReceiptRow
                label="Amount Before Rounding"
                value={money(receipt.amountBeforeRounding)}
              />
              <ReceiptRow
                label="Round Off"
                value={signedRoundOff(receipt.roundOff)}
              />
            </>
          ) : null}
        </section>

        <hr className="receipt-divider" />

        <ReceiptRow
          label="GRAND TOTAL"
          value={money(receipt.total)}
          bold
        />

        {/* {method ? (
          <>
            <hr className="receipt-divider" />
            <div className="receipt-payment-title">Payment: {method}</div>
            {(method === "CASH" || method === "SPLIT") && (
              <ReceiptRow label="Cash" value={money(receipt.cashAmount)} />
            )}
            {(method === "UPI" || method === "SPLIT") && (
              <ReceiptRow label="UPI" value={money(receipt.upiAmount)} />
            )}
          </>
        ) : null} */}

        <hr className="receipt-divider" />
        <footer className="receipt-footer">Thank you! Visit Again</footer>
      </div>
    </div>
  );
}
