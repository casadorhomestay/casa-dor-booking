
import { useEffect, useState } from "react";
import { supabase } from "./supabase";

const money = (n) =>
  new Intl.NumberFormat("ms-MY", {
    style: "currency",
    currency: "MYR",
  }).format(Number(n || 0));

const dateText = (value) =>
  value ? new Date(`${value}T12:00:00`).toLocaleDateString("ms-MY") : "-";

export default function Admin() {
  const [session, setSession] = useState(null);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [bookings, setBookings] = useState([]);
  const [payments, setPayments] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [tab, setTab] = useState("bookings");

  const [roomCode, setRoomCode] = useState("MASTER");
  const [blockAll, setBlockAll] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (active) {
        setSession(data.session);
        setChecking(false);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        setSession(newSession);
      }
    );

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (session) verifyAdmin();
  }, [session]);

  async function verifyAdmin() {
    setBusy(true);
    setMessage("");

    const { data, error } = await supabase.rpc("is_casa_dor_admin");

    if (error || data !== true) {
      await supabase.auth.signOut();
      setSession(null);
      setMessage("Akaun ini tidak mempunyai akses admin Casa D'Or.");
      setBusy(false);
      return;
    }

    await loadData();
    setBusy(false);
  }

  async function login(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) setMessage(error.message);
    setBusy(false);
  }

  async function loadData() {
    const [bookingResult, paymentResult, blockResult] = await Promise.all([
      supabase.from("bookings").select("*").order("created_at", { ascending: false }),
      supabase.from("payment_records").select("*").order("created_at", { ascending: false }),
      supabase.from("room_blocks").select("*").order("start_date", { ascending: true }),
    ]);

    const errors = [
      bookingResult.error,
      paymentResult.error,
      blockResult.error,
    ].filter(Boolean);

    if (errors.length) {
      setMessage(errors.map((e) => e.message).join(" | "));
      return;
    }

    setBookings(bookingResult.data || []);
    setPayments(paymentResult.data || []);
    setBlocks(blockResult.data || []);
  }

  async function reviewPayment(paymentId, decision) {
    const question = decision === "approve"
      ? "Sahkan pembayaran ini?"
      : "Tolak pembayaran ini?";

    if (!window.confirm(question)) return;

    setBusy(true);
    setMessage("");

    const { error } = await supabase.rpc("admin_review_payment", {
      p_payment_id: paymentId,
      p_decision: decision,
      p_admin_note: null,
    });

    if (error) setMessage(error.message);
    else {
      setMessage("Semakan pembayaran berjaya dikemaskini.");
      await loadData();
    }

    setBusy(false);
  }

  async function viewProof(path) {
    if (!path) {
      setMessage("Tiada fail bukti pembayaran untuk rekod ini.");
      return;
    }

    const { data, error } = await supabase.storage
      .from("payment-proofs")
      .createSignedUrl(path, 60);

    if (error) {
      setMessage(error.message);
      return;
    }

    window.open(data.signedUrl, "_blank");
  }

  async function addBlock(event) {
    event.preventDefault();

    if (!startDate || !endDate || endDate <= startDate) {
      setMessage("Sila pilih julat tarikh sekatan yang betul.");
      return;
    }

    setBusy(true);
    setMessage("");

    const { error } = await supabase.rpc("admin_add_room_block", {
      p_room_code: blockAll ? null : roomCode,
      p_block_all: blockAll,
      p_start_date: startDate,
      p_end_date: endDate,
      p_reason: reason.trim() || null,
    });

    if (error) setMessage(error.message);
    else {
      setMessage("Sekatan tarikh berjaya ditambah.");
      setStartDate("");
      setEndDate("");
      setReason("");
      await loadData();
    }

    setBusy(false);
  }

  async function deleteBlock(id) {
    if (!window.confirm("Padam sekatan tarikh ini?")) return;

    setBusy(true);
    const { error } = await supabase.rpc("admin_delete_room_block", {
      p_block_id: id,
    });

    if (error) setMessage(error.message);
    else {
      setMessage("Sekatan tarikh telah dipadam.");
      await loadData();
    }

    setBusy(false);
  }

  async function reportDamage(booking) {
    const note = window.prompt("Nyatakan kerosakan yang ditemui:");

    if (!note || !note.trim()) return;

    setBusy(true);
    const { error } = await supabase.rpc("admin_report_booking_damage", {
      p_booking_id: booking.id,
      p_admin_note: note.trim(),
    });

    if (error) setMessage(error.message);
    else {
      setMessage("Laporan kerosakan telah direkodkan.");
      await loadData();
    }

    setBusy(false);
  }

  async function resolveDeposit(booking, decision) {
    const question = decision === "returned"
      ? "Sahkan cagaran RM50 telah dipulangkan kepada pelanggan?"
      : "Sahkan cagaran RM50 tidak dipulangkan kerana kerosakan?";

    if (!window.confirm(question)) return;

    setBusy(true);
    const { error } = await supabase.rpc("admin_resolve_security_deposit", {
      p_booking_id: booking.id,
      p_decision: decision,
      p_admin_note: null,
    });

    if (error) setMessage(error.message);
    else {
      setMessage("Status cagaran berjaya dikemaskini.");
      await loadData();
    }

    setBusy(false);
  }

  async function logout() {
    await supabase.auth.signOut();
    setBookings([]);
    setPayments([]);
    setBlocks([]);
    setMessage("Anda telah log keluar.");
  }

  const styles = {
    page: {
      maxWidth: 950,
      margin: "0 auto",
      padding: 16,
      color: "#173c30",
      fontFamily: "Arial, sans-serif",
    },
    panel: {
      background: "#fff",
      border: "1px solid #e1e8e2",
      borderRadius: 12,
      padding: 16,
      marginBottom: 16,
    },
    button: {
      padding: "10px 13px",
      border: 0,
      borderRadius: 7,
      background: "#174c38",
      color: "white",
      cursor: "pointer",
      margin: "4px",
    },
    input: {
      width: "100%",
      boxSizing: "border-box",
      padding: 11,
      margin: "6px 0 12px",
      border: "1px solid #bdcabe",
      borderRadius: 7,
      fontSize: 16,
    },
    small: { color: "#64756a", fontSize: 13 },
  };

  if (checking) {
    return <main style={styles.page}>Sedang menyemak sesi admin...</main>;
  }

  if (!session) {
    return (
      <main style={styles.page}>
        <section style={styles.panel}>
          <h1>CASA D'OR — ADMIN</h1>
          <p>Log masuk untuk mengurus tempahan homestay.</p>

          <form onSubmit={login}>
            <label>Alamat e-mel admin</label>
            <input
              style={styles.input}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <label>Kata laluan</label>
            <input
              style={styles.input}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            {message && <p role="alert">{message}</p>}

            <button style={styles.button} disabled={busy}>
              {busy ? "Sedang log masuk..." : "Log Masuk Admin"}
            </button>
          </form>
        </section>
      </main>
    );
  }

  return (
    <main style={styles.page}>
      <header style={styles.panel}>
        <h1>CASA D'OR</h1>
        <h2>Panel Pengurusan Admin</h2>
        <p style={styles.small}>{session.user.email}</p>
        <button style={styles.button} onClick={loadData} disabled={busy}>
          Muat Semula
        </button>
        <button
          style={{ ...styles.button, background: "#777" }}
          onClick={logout}
        >
          Log Keluar
        </button>
      </header>

      {message && (
        <div style={{ ...styles.panel, background: "#f3f8f1" }} role="status">
          {message}
        </div>
      )}

      <nav style={styles.panel}>
        <button style={styles.button} onClick={() => setTab("bookings")}>
          Tempahan ({bookings.length})
        </button>
        <button style={styles.button} onClick={() => setTab("payments")}>
          Pembayaran ({payments.length})
        </button>
        <button style={styles.button} onClick={() => setTab("blocks")}>
          Sekatan Tarikh ({blocks.length})
        </button>
      </nav>

      {tab === "bookings" && (
        <section>
          <h2>Senarai Tempahan</h2>

          {bookings.length === 0 && (
            <p>Belum ada tempahan direkodkan.</p>
          )}

          {bookings.map((b) => (
            <article key={b.id} style={styles.panel}>
              <h3>{b.booking_code}</h3>
              <p><strong>{b.guest_name}</strong></p>
              <p>Telefon: {b.phone}</p>
              <p>E-mel: {b.email}</p>
              <p>Penginapan: {b.option_code}</p>
              <p>
                Tarikh: {dateText(b.check_in)} hingga {dateText(b.check_out)}
              </p>
              <p>Dewasa: {b.adults} | Kanak-kanak: {b.children}</p>
              <p>Status tempahan: <strong>{b.status}</strong></p>
              <p>Status bayaran: <strong>{b.payment_status}</strong></p>
              <hr />
              <p>Harga penginapan: {money(b.total_amount)}</p>
              <p>Cagaran keselamatan: {money(b.deposit_amount)}</p>
              <p>Baki penginapan: {money(b.balance_amount)}</p>
              <p>Status cagaran: <strong>{b.security_deposit_status || "-"}</strong></p>
              <p>Status pemulangan: <strong>{b.deposit_return_status || "-"}</strong></p>

              {b.security_deposit_status === "held" && (
                <>
                  <button
                    style={styles.button}
                    onClick={() => reportDamage(b)}
                    disabled={busy}
                  >
                    Rekod Kerosakan
                  </button>
                  <button
                    style={{ ...styles.button, background: "#28764b" }}
                    onClick={() => resolveDeposit(b, "returned")}
                    disabled={busy || Boolean(b.damage_reported_at)}
                  >
                    Sahkan Pulang RM50
                  </button>
                  <button
                    style={{ ...styles.button, background: "#9b3d32" }}
                    onClick={() => resolveDeposit(b, "forfeited")}
                    disabled={busy || !b.damage_reported_at}
                  >
                    Tahan Cagaran RM50
                  </button>
                </>
              )}

              {b.damage_reported_at && (
                <p style={{ color: "#a13d2d" }}>
                  Kerosakan telah dilaporkan. Semak nota admin sebelum membuat keputusan cagaran.
                </p>
              )}

              {b.admin_note && <p>Nota admin: {b.admin_note}</p>}
            </article>
          ))}
        </section>
      )}

      {tab === "payments" && (
        <section>
          <h2>Semakan Pembayaran</h2>

          {payments.length === 0 && (
            <p>Belum ada rekod pembayaran.</p>
          )}

          {payments.map((p) => {
            const booking = bookings.find((b) => b.id === p.booking_id);

            return (
              <article key={p.id} style={styles.panel}>
                <h3>{booking?.booking_code || p.booking_id}</h3>
                <p>Jenis bayaran: {p.payment_type || "-"}</p>
                <p>Jumlah: <strong>{money(p.amount)}</strong></p>
                <p>Rujukan bank: {p.bank_reference || "-"}</p>
                <p>Status: <strong>{p.status}</strong></p>
                <p style={styles.small}>
                  Diterima: {p.created_at ? new Date(p.created_at).toLocaleString("ms-MY") : "-"}
                </p>

                <button
                  style={styles.button}
                  onClick={() => viewProof(p.proof_path)}
                >
                  Lihat Bukti Pembayaran
                </button>

                {p.status === "awaiting_verification" && (
                  <>
                    <button
                      style={{ ...styles.button, background: "#28764b" }}
                      onClick={() => reviewPayment(p.id, "approve")}
                      disabled={busy}
                    >
                      Luluskan
                    </button>
                    <button
                      style={{ ...styles.button, background: "#9b3d32" }}
                      onClick={() => reviewPayment(p.id, "reject")}
                      disabled={busy}
                    >
                      Tolak
                    </button>
                  </>
                )}
              </article>
            );
          })}
        </section>
      )}

      {tab === "blocks" && (
        <section>
          <h2>Pengurusan Sekatan Tarikh</h2>

          <form style={styles.panel} onSubmit={addBlock}>
            <h3>Tambah Sekatan Baharu</h3>

            <label>
              <input
                type="checkbox"
                checked={blockAll}
                onChange={(e) => setBlockAll(e.target.checked)}
              />
              {" "}Sekat seluruh homestay
            </label>

            {!blockAll && (
              <>
                <label>Pilih bilik</label>
                <select
                  style={styles.input}
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value)}
                >
                  <option value="MASTER">Master Bedroom</option>
                  <option value="ROOM2">Bilik 2</option>
                  <option value="ROOM3">Bilik 3</option>
                </select>
              </>
            )}

            <label>Tarikh mula sekatan</label>
            <input
              style={styles.input}
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              required
            />

            <label>Tarikh akhir sekatan (tidak termasuk tarikh ini)</label>
            <input
              style={styles.input}
              type="date"
              min={startDate || undefined}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              required
            />

            <label>Sebab sekatan</label>
            <input
              style={styles.input}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: Kegunaan sendiri atau penyelenggaraan"
            />

            <button style={styles.button} disabled={busy}>
              Simpan Sekatan Tarikh
            </button>
          </form>

          <h3>Senarai Sekatan Sedia Ada</h3>

          {blocks.length === 0 && <p>Tiada sekatan tarikh direkodkan.</p>}

          {blocks.map((block) => (
            <article key={block.id} style={styles.panel}>
              <strong>
                {block.block_all
                  ? "Seluruh Homestay"
                  : block.room_code}
              </strong>
              <p>
                {dateText(block.start_date)} hingga {dateText(block.end_date)}
              </p>
              <p>Sebab: {block.reason || "-"}</p>
              <button
                style={{ ...styles.button, background: "#9b3d32" }}
                onClick={() => deleteBlock(block.id)}
                disabled={busy}
              >
                Padam Sekatan
              </button>
            </article>
          ))}
        </section>
      )}

      <footer style={{ ...styles.panel, ...styles.small }}>
        Casa D'Or Homestay — Panel Admin
      </footer>
    </main>
  );
}
