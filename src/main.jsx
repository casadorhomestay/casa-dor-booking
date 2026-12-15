
import { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { supabase, isSupabaseConfigured } from "./supabase";
import "./style.css";
import Admin from "./Admin";

const OPTIONS = [
  { code: "WHOLE", name: "Seluruh Homestay", detail: "Keseluruhan rumah", price: 250 },
  { code: "MASTER", name: "Master Bedroom", detail: "Ensuite bathroom", price: 110 },
  { code: "ROOM2", name: "Bilik 2", detail: "Bilik individu", price: 90 },
  { code: "ROOM3", name: "Bilik 3", detail: "Bilik individu", price: 70 },
  { code: "ROOM2_ROOM3", name: "Standard Room", detail: "Bilik 2 + Bilik 3", price: 150 },
  { code: "MASTER_ROOM2", name: "Master + Bilik 2", detail: "Pakej dua bilik", price: 190 },
  { code: "MASTER_ROOM3", name: "Master + Bilik 3", detail: "Pakej dua bilik", price: 170 },
];

const money = (n) =>
  new Intl.NumberFormat("ms-MY", {
    style: "currency",
    currency: "MYR",
    maximumFractionDigits: 2,
  }).format(n);

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const addDays = (date, days) => {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function App() {
  const [showAdmin, setShowAdmin] = useState(false); 
  const [optionCode, setOptionCode] = useState("WHOLE");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [availability, setAvailability] = useState([]);
  const [loadingAvailability, setLoadingAvailability] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);
  const [purpose, setPurpose] = useState("Percutian");
  const [requests, setRequests] = useState("");
  const [guests, setGuests] = useState([{ name: "", gender: "female" }]);

  const [bankReference, setBankReference] = useState("");
  const [proof, setProof] = useState(null);
  const [bookingResult, setBookingResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
const [resetMode, setResetMode] = useState(false);
const [newPassword, setNewPassword] = useState("");
const [confirmPassword, setConfirmPassword] = useState("");
const [resetMessage, setResetMessage] = useState("");

useEffect(() => {
  if (!supabase) return;

  const { data } = supabase.auth.onAuthStateChange((event) => {
    if (event === "PASSWORD_RECOVERY") {
      setResetMode(true);
    }
  });

  return () => {
    data.subscription.unsubscribe();
  };
}, []);
  const selected = OPTIONS.find((o) => o.code === optionCode);
  const nights = checkIn && checkOut
    ? Math.round((new Date(`${checkOut}T12:00:00`) - new Date(`${checkIn}T12:00:00`)) / 86400000)
    : 0;

  const accommodation = nights > 0 ? nights * selected.price : 0;
  const securityDeposit = 50;
  const totalPayable = accommodation + securityDeposit;
  const guestCount = Number(adults) + Number(children);

  const isSingleRoom = ["MASTER", "ROOM2", "ROOM3"].includes(optionCode);

  useEffect(() => {
    setGuests((current) => {
      const next = [...current];
      while (next.length < guestCount) {
        next.push({ name: "", gender: next[0]?.gender || "female" });
      }
      return next.slice(0, guestCount);
    });
  }, [guestCount]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setMessage("Sambungan Supabase belum dikonfigurasi.");
      return;
    }
    loadAvailability();
  }, []);

  async function loadAvailability() {
    if (!supabase) return;
    setLoadingAvailability(true);
    const from = today();
    const to = addDays(from, 90);

    const { data, error } = await supabase.rpc("public_availability", {
      p_from: from,
      p_to: to,
    });

    if (error) {
      setMessage("Tidak dapat memuatkan kalendar. Sila cuba semula.");
    } else {
      setAvailability(data || []);
    }
    setLoadingAvailability(false);
  }

  const unavailableDates = useMemo(() => {
    return availability
      .filter((item) => item.option_code === optionCode && !item.available)
      .map((item) => item.day);
  }, [availability, optionCode]);

  function dateRangeAvailable() {
  if (!checkIn || !checkOut || nights < 1) return false;

  const dates = [];

  for (let d = checkIn; d < checkOut; d = addDays(d, 1)) {
    dates.push(d);
  }

  return dates.every((day) => {
    const record = availability.find(
      (item) =>
        item.option_code === optionCode &&
        item.day === day
    );

    return record?.available === true;
  });
}

  function updateGuest(index, field, value) {
    setGuests((current) =>
      current.map((guest, i) =>
        i === index ? { ...guest, [field]: value } : guest
      )
    );
  }

  async function submitBooking(event) {
    event.preventDefault();
    setMessage("");

    if (!supabase) {
      setMessage("Sambungan pangkalan data belum tersedia.");
      return;
    }
    if (!checkIn || !checkOut || nights < 1) {
      setMessage("Sila pilih tarikh daftar masuk dan daftar keluar yang betul.");
      return;
    }
    if (!dateRangeAvailable()) {
      setMessage("Tarikh pilihan tidak tersedia atau belum dapat disahkan. Sila pilih tarikh lain.");
      return;
    }
    if (guests.length !== guestCount || guests.some((g) => !g.name.trim())) {
      setMessage("Sila lengkapkan nama semua penghuni.");
      return;
    }
    if (isSingleRoom && new Set(guests.map((g) => g.gender)).size > 1) {
      setMessage("Tempahan satu bilik sahaja memerlukan semua penghuni daripada jantina yang sama.");
      return;
    }
    if (!proof) {
      setMessage("Sila pilih bukti pindahan cagaran keselamatan RM50.");
      return;
    }
    if (proof.size > 5 * 1024 * 1024) {
      setMessage("Saiz bukti pembayaran mestilah tidak melebihi 5 MB.");
      return;
    }

    setBusy(true);

    try {
      const { data: freshAvailability, error: availabilityError } =
  await supabase.rpc("public_availability", {
    p_from: checkIn,
    p_to: checkOut,
  });

if (availabilityError) {
  throw new Error("Tidak dapat menyemak ketersediaan terkini. Sila cuba semula.");
}

const datesAvailable = [];

for (let day = checkIn; day < checkOut; day = addDays(day, 1)) {
  const record = (freshAvailability || []).find(
    (item) =>
      item.option_code === optionCode &&
      item.day === day
  );

  datesAvailable.push(record?.available === true);
}

if (!datesAvailable.every(Boolean)) {
  setMessage("Tarikh pilihan tidak tersedia atau telah ditempah. Sila pilih tarikh lain.");
  return;
}

setAvailability(freshAvailability || []);
      const { data: bookingData, error: bookingError } = await supabase.rpc(
        "create_booking_v2",
        {
          p_option_code: optionCode,
          p_check_in: checkIn,
          p_check_out: checkOut,
          p_guest_name: name.trim(),
          p_phone: phone.trim(),
          p_email: email.trim(),
          p_address: address.trim(),
          p_adults: Number(adults),
          p_children: Number(children),
          p_purpose: purpose,
          p_special_requests: requests.trim(),
          p_guest_names: guests.map((g) => g.name.trim()),
          p_guest_genders: guests.map((g) => g.gender),
        }
      );

      if (bookingError) throw bookingError;

      const booking = Array.isArray(bookingData) ? bookingData[0] : bookingData;
      if (!booking?.booking_code) throw new Error("Maklumat tempahan tidak diterima.");

      const { data: token, error: tokenError } = await supabase.rpc(
        "request_payment_upload_token",
        {
          p_booking_code: booking.booking_code,
          p_phone: phone.trim(),
          p_email: email.trim(),
        }
      );

      if (tokenError) throw tokenError;

      const safeName = proof.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const filePath = `pending/${token}/${Date.now()}-${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from("payment-proofs")
        .upload(filePath, proof, {
          upsert: false,
          contentType: proof.type,
        });

      if (uploadError) throw uploadError;

      const { error: paymentError } = await supabase.rpc(
        "submit_booking_payment",
        {
          p_booking_code: booking.booking_code,
          p_phone: phone.trim(),
          p_email: email.trim(),
          p_payment_type: "security_deposit",
          p_amount: 50,
          p_bank_reference: bankReference.trim(),
          p_proof_path: filePath,
        }
      );

      if (paymentError) throw paymentError;

      setBookingResult({
        code: booking.booking_code,
        accommodation: Number(booking.total_amount),
        securityDeposit: Number(booking.deposit_amount),
        balance: Number(booking.balance_amount),
      });
      setMessage("Tempahan dan bukti pembayaran berjaya dihantar. Tempahan menunggu pengesahan pihak Casa D'Or.");
    } catch (error) {
      console.error(error);
      setMessage(error.message || "Maaf, tempahan tidak berjaya dihantar. Sila hubungi Casa D'Or.");
    } finally {
      setBusy(false);
    }
  }
 if (resetMode) {
  async function updatePassword(event) {
    event.preventDefault();
    setResetMessage("");

    if (newPassword.length < 8) {
      setResetMessage("Kata laluan mestilah sekurang-kurangnya 8 aksara.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setResetMessage("Kedua-dua kata laluan tidak sepadan.");
      return;
    }

    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) {
      setResetMessage(error.message);
      return;
    }

    setResetMessage("Kata laluan berjaya dikemaskini. Sila log masuk sebagai Admin.");
    setNewPassword("");
    setConfirmPassword("");
  }

  return (
    <main className="page">
      <section className="booking">
        <h2>Tetapkan Kata Laluan Admin</h2>

        <form onSubmit={updatePassword}>
          <label>Kata laluan baharu</label>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            minLength="8"
            required
          />

          <label>Sahkan kata laluan baharu</label>
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            minLength="8"
            required
          />

          {resetMessage && (
            <div className="notice">{resetMessage}</div>
          )}

          <button className="whatsapp" type="submit">
            Simpan Kata Laluan Baharu
          </button>
        </form>
      </section>
    </main>
  );
} 
if (showAdmin) {
  return (
    <>
      <button
        onClick={() => setShowAdmin(false)}
        style={{
          padding: "12px",
          margin: "12px",
          background: "#174c38",
          color: "white",
          border: 0,
          borderRadius: "8px",
        }}
      >
        Kembali ke Tempahan Pelanggan
      </button>
      <Admin />
    </>
  );
}
  if (bookingResult) {
    return (
      <main className="page">
        <section className="hero">
          <p className="eyebrow">CASA D'OR HOMESTAY</p>
          <h1>Terima kasih!</h1>
          <p>Permohonan tempahan anda telah dihantar.</p>
        </section>
        <section className="booking confirmation">
          <h2>Ringkasan Tempahan</h2>
          <p><strong>Kod tempahan:</strong> {bookingResult.code}</p>
          <div className="summary-row"><span>Harga penginapan</span><strong>{money(bookingResult.accommodation)}</strong></div>
          <div className="summary-row"><span>Cagaran keselamatan</span><strong>{money(bookingResult.securityDeposit)}</strong></div>
          <div className="summary-row"><span>Jumlah dibayar sekarang</span><strong>{money(50)}</strong></div>
          <div className="summary-row"><span>Baki harga penginapan</span><strong>{money(bookingResult.balance)}</strong></div>
          <p className="notice">Tempahan anda sedang menunggu pengesahan pembayaran oleh pihak Casa D'Or. Simpan kod tempahan ini untuk rujukan.</p>
          <p className="small">Baki penginapan perlu dijelaskan sebelum jam 12:00 tengah hari pada tarikh daftar masuk. Cagaran RM50 akan dipulangkan dalam tempoh 24 jam selepas daftar keluar jika tiada kerosakan direkodkan.</p>
          <a className="hero-button" href={`https://wa.me/60174394934?text=${encodeURIComponent("Salam Casa D'Or, saya telah menghantar tempahan. Kod tempahan: " + bookingResult.code)}`}>WhatsApp Casa D'Or</a>
        </section>
      </main>
    );
  }

  return (
    <main className="page">
      <header className="hero">
        <p className="eyebrow">WELCOME TO CASA D'OR</p>
        <div className="brand">CASA D'OR</div>
        <h1>Penginapan Selesa untuk Anda & Keluarga</h1>
        <p>Homestay & Roomstay di Taman Meranti, Alor Setar</p>
        
        <a className="hero-button" href="#booking">
          Tempah Sekarang
        </a>

        <button
          type="button"
          onClick={() => setShowAdmin(true)}
          style={{
            backgroundColor: "#D4AF37",
            color: "#174c38",
            border: "2px solid #D4AF37",
            padding: "12px 20px",
            borderRadius: "8px",
            fontWeight: "bold",
            fontSize: "16px",
            cursor: "pointer",
            marginLeft: "10px",
          }}
        >
          ADMIN
        </button>

      </header>

      <section className="intro">
        <p className="eyebrow">YOUR COMFORT, OUR PRIORITY</p>
        <h2>Selamat Datang ke Casa D'Or</h2>
        <p>Pilih penginapan dan tarikh pilihan anda. Semak ketersediaan sebelum menghantar permohonan tempahan.</p>
      </section>

      <form id="booking" className="booking" onSubmit={submitBooking}>
        <h2>1. Pilih Penginapan</h2>
        <div className="options">
          {OPTIONS.map((option) => (
            <button
              type="button"
              key={option.code}
              className={`option ${optionCode === option.code ? "selected" : ""}`}
              onClick={() => setOptionCode(option.code)}
            >
              <span className="option-name">{option.name}</span>
              <span className="option-detail">{option.detail}</span>
              <strong>{money(option.price)} <small>/ malam</small></strong>
            </button>
          ))}
        </div>

        <h2>2. Pilih Tarikh</h2>
        <div className="fields">
          <label>Tarikh daftar masuk
            <input type="date" min={today()} value={checkIn} onChange={(e) => {
              setCheckIn(e.target.value);
              if (checkOut && e.target.value >= checkOut) setCheckOut("");
            }} required />
          </label>
          <label>Tarikh daftar keluar
            <input type="date" min={checkIn ? addDays(checkIn, 1) : addDays(today(), 1)} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} required />
          </label>
        </div>

        <div className="notice">
          <strong>Status tarikh pilihan</strong>
          <p>{loadingAvailability ? "Sedang menyemak kalendar..." :
            !checkIn || !checkOut ? "Sila pilih tarikh daftar masuk dan daftar keluar." :
            dateRangeAvailable() ? "Tarikh pilihan kelihatan tersedia. Pengesahan akhir dibuat oleh sistem semasa tempahan." :
            "Tarikh pilihan tidak tersedia atau belum dapat disahkan."}</p>
          <p className="small">Semakan paparan meliputi 90 hari akan datang. Ketersediaan sebenar disahkan semula oleh pangkalan data ketika tempahan dihantar.</p>
          <button type="button" className="refresh-button" onClick={loadAvailability}>Muat semula ketersediaan</button>
        </div>

        <h2>3. Maklumat Pelanggan</h2>
        <div className="fields">
          <label>Nama penuh
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label>Nombor telefon
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Contoh: 0171234567" required />
          </label>
          <label>Alamat e-mel
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label>Bilangan dewasa
            <input type="number" min="1" max="20" value={adults} onChange={(e) => setAdults(Math.max(1, Number(e.target.value)))} required />
          </label>
          <label>Bilangan kanak-kanak
            <input type="number" min="0" max="20" value={children} onChange={(e) => setChildren(Math.max(0, Number(e.target.value)))} required />
          </label>
          <label>Tujuan penginapan
            <select value={purpose} onChange={(e) => setPurpose(e.target.value)}>
              <option>Percutian</option>
              <option>Urusan kerja</option>
              <option>Urusan keluarga</option>
              <option>Lain-lain</option>
            </select>
          </label>
          <label className="full-field">Alamat pelanggan
            <textarea value={address} onChange={(e) => setAddress(e.target.value)} required rows="3" />
          </label>
          <label className="full-field">Permintaan khas (jika ada)
            <textarea value={requests} onChange={(e) => setRequests(e.target.value)} rows="2" />
          </label>
        </div>

        <h2>4. Maklumat Semua Penghuni</h2>
        <p className="small">Sila masukkan nama dan jantina setiap penghuni termasuk kanak-kanak.</p>
        {guests.map((guest, index) => (
          <div className="guest-row" key={index}>
            <label>Penghuni {index + 1}
              <input value={guest.name} onChange={(e) => updateGuest(index, "name", e.target.value)} placeholder="Nama penghuni" required />
            </label>
            <label>Jantina
              <select value={guest.gender} onChange={(e) => updateGuest(index, "gender", e.target.value)}>
                <option value="female">Perempuan</option>
                <option value="male">Lelaki</option>
              </select>
            </label>
          </div>
        ))}

        {isSingleRoom && (
          <div className="notice">
            <strong>Notis tempahan bilik single</strong>
            <p>Semua penghuni bagi tempahan satu bilik mestilah daripada jantina yang sama. Penginap lelaki dan perempuan tidak boleh dicampurkan dalam tempahan bilik single yang berkongsi rumah.</p>
          </div>
        )}

        <h2>5. Ringkasan Bayaran</h2>
        <div className="summary">
          <div className="summary-row"><span>Penginapan</span><strong>{selected.name}</strong></div>
          <div className="summary-row"><span>Tempoh</span><strong>{nights > 0 ? `${nights} malam` : "Belum dipilih"}</strong></div>
          <div className="summary-row"><span>Harga penginapan</span><strong>{money(accommodation)}</strong></div>
          <div className="summary-row"><span>Cagaran keselamatan berasingan</span><strong>{money(securityDeposit)}</strong></div>
          <div className="summary-row total"><span>Jumlah perlu dibayar</span><strong>{money(totalPayable)}</strong></div>
          <p className="small">Bayaran awal: cagaran keselamatan RM50 melalui pindahan bank. Baki harga penginapan sebanyak {money(accommodation)} perlu dijelaskan sebelum jam 12:00 tengah hari pada tarikh daftar masuk.</p>
          <p className="small">Cagaran keselamatan RM50 dipulangkan dalam tempoh 24 jam selepas daftar keluar jika pemeriksaan mendapati tiada kerosakan. Jika kerosakan direkodkan, cagaran boleh ditahan.</p>
        </div>

        
        <h2>6. Bukti Pindahan Cagaran</h2>
        {checkIn && checkOut && !loadingAvailability &&
        availability.length > 0 && dateRangeAvailable() ? (
          <>
            <div className="notice">
              <strong>MAKLUMAT PEMINDAHAN BANK</strong>
              <p><strong>Bank:</strong> Bank Rakyat</p>
              <p><strong>Nama pemegang akaun:</strong> Mardiana binti Omar</p>
              <p><strong>Nombor akaun:</strong> 1102479825</p>
              <p>Sila pindahkan cagaran keselamatan RM50 ke akaun ini.</p>
            </div>
            <div className="fields">
              <label className="full-field">
                Nombor rujukan pindahan bank
                <input
                  value={bankReference}
                  onChange={(e) => setBankReference(e.target.value)}
                  required
                />
              </label>
              <label className="full-field">
                Muat naik bukti pembayaran RM50
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(e) => setProof(e.target.files?.[0] || null)}
                  required
                />
              </label>
            </div>
            <p className="small">
              Format diterima: JPG, PNG, WEBP atau PDF.
              Saiz maksimum 5 MB.
            </p>
          </>
        ) : (
          <div className="notice">
            Maklumat akaun bank akan dipaparkan selepas anda
            memilih tarikh dan sistem mengesahkan ketersediaan.
          </div>
        )}

        
        {message && <div className="notice" role="status">{message}</div>}

        <button className="whatsapp" type="submit" disabled={busy}>
          {busy ? "Sedang menghantar..." : "Hantar Tempahan & Bukti Pembayaran"}
        </button>
        <p className="small center">Penghantaran tempahan tertakluk kepada semakan ketersediaan dan pengesahan pembayaran oleh pihak Casa D'Or.</p>
      </form>

      <footer>
        <h2>CASA D'OR HOMESTAY</h2>
        <p>Taman Meranti, Jalan Datuk Kumbar<br />05300 Alor Setar, Kedah</p>
        <p>WhatsApp: 017-439 4934<br />Email: casadorhomestay@gmail.com</p>
      </footer>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
                                                                 
