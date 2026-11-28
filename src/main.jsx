
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

const options = [
  { code: "WHOLE", name: "Seluruh Homestay", detail: "Keseluruhan rumah", price: 250 },
  { code: "MASTER", name: "Master Bedroom (Ensuite)", detail: "Bilik air sendiri", price: 110 },
  { code: "ROOM2", name: "Bilik 2", detail: "Bilik standard", price: 90 },
  { code: "ROOM3", name: "Bilik 3", detail: "Bilik standard", price: 70 },
  { code: "ROOM2_ROOM3", name: "Bilik 2 + Bilik 3", detail: "Pakej dua bilik", price: 150 },
  { code: "MASTER_ROOM2", name: "Master Bedroom + Bilik 2", detail: "Pakej dua bilik", price: 190 },
  { code: "MASTER_ROOM3", name: "Master Bedroom + Bilik 3", detail: "Pakej dua bilik", price: 170 }
];

function App() {
  const [option, setOption] = useState("WHOLE");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);

  const selected = options.find(item => item.code === option);
  const nights = checkIn && checkOut
    ? Math.max(0, (new Date(checkOut + "T00:00:00") - new Date(checkIn + "T00:00:00")) / 86400000)
    : 0;
  const total = nights * selected.price;
  const deposit = total > 0 ? Math.min(50, total) : 0;
  const validDates = nights > 0;

  function whatsappInquiry() {
    if (!validDates) {
      alert("Sila pilih tarikh daftar masuk dan daftar keluar yang sah.");
      return;
    }
    const message = `Salam Casa D'Or. Saya ingin bertanya tentang tempahan:\nPenginapan: ${selected.name}\nDaftar masuk: ${checkIn}\nDaftar keluar: ${checkOut}\nMalam: ${nights}\nDewasa: ${adults}\nKanak-kanak: ${children}\nAnggaran harga: RM${total.toFixed(2)}\nMohon semakan ketersediaan.`;
    window.open("https://wa.me/60174394934?text=" + encodeURIComponent(message), "_blank");
  }

  return (
    <main className="page">
      <header className="hero">
        <div className="brand">CASA D'OR</div>
        <p className="eyebrow">HOMESTAY & ROOMSTAY</p>
        <h1>Selamat Datang ke Casa D'Or</h1>
        <p>Penginapan yang selesa untuk keluarga & urusan anda.</p>
        <a href="#booking" className="hero-button">Lihat pilihan penginapan</a>
      </header>

      <section className="intro">
        <p className="eyebrow">TAMAN MERANTI · ALOR SETAR</p>
        <h2>Rancang penginapan anda</h2>
        <p>Pilih penginapan dan tarikh pilihan untuk mendapatkan anggaran harga.</p>
      </section>

      <section id="booking" className="booking">
        <h2>Pilih Penginapan</h2>
        <div className="options">
          {options.map(item => (
            <button
              type="button"
              key={item.code}
              className={"option " + (option === item.code ? "selected" : "")}
              onClick={() => setOption(item.code)}
            >
              <span className="option-name">{item.name}</span>
              <span className="option-detail">{item.detail}</span>
              <strong>RM{item.price} <small>/ malam</small></strong>
            </button>
          ))}
        </div>

        <h2>Maklumat Penginapan</h2>
        <div className="fields">
          <label>Tarikh daftar masuk
            <input type="date" value={checkIn} onChange={e => setCheckIn(e.target.value)} />
          </label>
          <label>Tarikh daftar keluar
            <input type="date" min={checkIn || undefined} value={checkOut} onChange={e => setCheckOut(e.target.value)} />
          </label>
          <label>Bilangan dewasa
            <input type="number" min="1" value={adults} onChange={e => setAdults(Math.max(1, Number(e.target.value)))} />
          </label>
          <label>Bilangan kanak-kanak
            <input type="number" min="0" value={children} onChange={e => setChildren(Math.max(0, Number(e.target.value)))} />
          </label>
        </div>

        <div className="notice">
          <strong>Makluman tempahan bilik single</strong>
          <p>Bagi tempahan bilik single yang berkongsi rumah, semua penghuni mestilah daripada jantina yang sama. Penginap lelaki dan perempuan tidak boleh dicampurkan dalam tempahan bilik single yang bertindih.</p>
          <p>Pakej dua bilik dan seluruh homestay adalah untuk kegunaan keluarga atau kumpulan.</p>
        </div>

        <div className="summary">
          <h2>Anggaran Bayaran</h2>
          <div className="summary-row"><span>Penginapan</span><strong>{selected.name}</strong></div>
          <div className="summary-row"><span>Kadar semalam</span><strong>RM{selected.price}</strong></div>
          <div className="summary-row"><span>Bilangan malam</span><strong>{validDates ? nights : "Belum dipilih"}</strong></div>
          <div className="summary-row total"><span>Jumlah anggaran</span><strong>RM{total.toFixed(2)}</strong></div>
          <div className="summary-row"><span>Deposit tempahan</span><strong>RM{deposit.toFixed(2)}</strong></div>
          <p className="small">Deposit RM50 bagi tempahan RM50 ke atas. Jika jumlah tempahan kurang RM50, bayaran penuh diperlukan.</p>
        </div>

        <button className="whatsapp" onClick={whatsappInquiry}>
          Semak tempahan melalui WhatsApp
        </button>
        <p className="small center">Pertanyaan ini belum mengesahkan tempahan atau ketersediaan tarikh.</p>
      </section>

      <footer>
        <h2>Casa D'Or Homestay</h2>
        <p>E23, Jalan Meranti 8/3, Taman Meranti,<br />Jalan Datuk Kumbar, 05300 Alor Setar, Kedah.</p>
        <p>WhatsApp: 017-439 4934</p>
        <p>casadorhomestay@gmail.com</p>
        <p className="small">© Casa D'Or Homestay</p>
      </footer>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
          
