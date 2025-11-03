// app.js — Frontend PBAlap Multi-Partisipan + Kompetisi
const API_URL = "http://localhost:3000";

// ---------------------------
// 1️⃣ LOGIN STATE
// ---------------------------
let currentUser = localStorage.getItem("currentUser");

if (
  !currentUser &&
  !window.location.pathname.endsWith("index.html") &&
  !window.location.pathname.endsWith("register.html")
) {
  alert("Anda harus login terlebih dahulu!");
  window.location.href = "index.html";
}

// ---------------------------
// 2️⃣ UTILITAS
// ---------------------------
function showMessage(elementId, message, type) {
  const el = document.getElementById(elementId);
  if (!el) return;
  el.textContent = message;
  el.className = `message ${type} show`;
  setTimeout(() => {
    el.textContent = "";
    el.className = "message";
  }, 3000);
}

// ---------------------------
// 3️⃣ USER INFO & LOGOUT
// ---------------------------
const userNameEl = document.getElementById("userName");
if (userNameEl) userNameEl.textContent = currentUser;

function logout() {
  localStorage.removeItem("currentUser");
  window.location.href = "index.html";
}

document
  .querySelectorAll("#logoutButton")
  .forEach((btn) => btn.addEventListener("click", logout));

// ---------------------------
// 4️⃣ HALAMAN SPESIFIK
// ---------------------------

// Dashboard
if (document.getElementById("openChallenges")) loadDashboard();

// Create Challenge
if (document.getElementById("createForm")) {
  document
    .getElementById("createForm")
    .addEventListener("submit", async (e) => {
      e.preventDefault();

      const challengeData = {
        nama_challenge: document.getElementById("nama_challenge").value,
        lokasi: document.getElementById("lokasi").value,
        waktu: document.getElementById("waktu").value,
        jarak: parseFloat(document.getElementById("jarak").value),
        tipe: document.getElementById("tipe").value,
        max_partisipasi: parseInt(
          document.getElementById("max_partisipasi").value
        ),
        creator: currentUser,
      };

      try {
        const res = await fetch(`${API_URL}/challenges`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(challengeData),
        });
        const data = await res.json();

        if (res.ok) {
          showMessage("createMessage", "Challenge berhasil dibuat!", "success");
          setTimeout(() => (window.location.href = "dashboard.html"), 2000);
        } else {
          showMessage(
            "createMessage",
            data.error || "Gagal buat challenge",
            "error"
          );
        }
      } catch (error) {
        showMessage("createMessage", "Tidak bisa terhubung ke server", "error");
        console.error(error);
      }
    });
}

// History
if (document.getElementById("challengeHistory")) loadHistory();

// Current Competition
if (document.getElementById("currentChallengeContainer"))
  loadCurrentCompetition();

// ---------------------------
// 5️⃣ FUNGSI PEMBANTU
// ---------------------------

// Join Challenge
async function acceptChallenge(id) {
  if (!confirm("Yakin ingin bergabung dengan challenge ini?")) return;

  try {
    const res = await fetch(`${API_URL}/challenge/${id}/accept`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accepter: currentUser }),
    });
    const data = await res.json();

    if (res.ok) {
      alert("Berhasil bergabung! Ayo ke halaman lomba!");
      window.location.href = "oncompetition.html";
    } else {
      alert(`Gagal: ${data.error}`);
    }
  } catch (error) {
    alert("Tidak bisa terhubung ke server");
    console.error(error);
  }
}

// Load Dashboard
async function loadDashboard() {
  const openList = document.getElementById("openChallenges");
  openList.innerHTML = "<li>Memuat...</li>";

  try {
    const res = await fetch(`${API_URL}/challenges/open?user=${currentUser}`);
    const challenges = await res.json();

    if (challenges.length === 0) {
      openList.innerHTML = "<li>Tidak ada challenge terbuka saat ini.</li>";
      return;
    }

    openList.innerHTML = "";
    challenges.forEach((c) => {
      const li = document.createElement("li");
      li.innerHTML = `
        <div>
          <strong>${c.nama_challenge} (${c.tipe})</strong><br>
          Lokasi: ${c.lokasi} | Jarak: ${c.jarak} km<br>
          Partisipan: ${c.participant_count}/${c.max_partisipasi} orang<br>
          Waktu: ${new Date(c.waktu).toLocaleString("id-ID")}<br>
          <small>Dibuat oleh: ${c.creator}</small>
        </div>
        <button onclick="acceptChallenge(${c.id})">Join</button>
      `;
      openList.appendChild(li);
    });
  } catch (error) {
    openList.innerHTML = "<li>Gagal memuat data dari server.</li>";
    console.error(error);
  }
}

// Load History
async function loadHistory() {
  const list = document.getElementById("challengeHistory");
  list.innerHTML = "<li>Memuat...</li>";

  try {
    const res = await fetch(`${API_URL}/history?user=${currentUser}`);
    const challenges = await res.json();

    if (challenges.length === 0) {
      list.innerHTML = "<li>Anda belum memiliki riwayat challenge.</li>";
      return;
    }

    list.innerHTML = "";
    challenges.forEach((c) => {
      const li = document.createElement("li");
      const statusText =
        c.status === "open"
          ? `Status: Terbuka (${c.participant_count}/${c.max_partisipasi} partisipan)`
          : `Status: ${c.status}`;

      li.innerHTML = `
        <div>
          <strong>${c.nama_challenge} (${c.tipe})</strong><br>
          Lokasi: ${c.lokasi} | Jarak: ${c.jarak} km<br>
          ${statusText}<br>
          <small>Waktu: ${new Date(c.waktu).toLocaleString("id-ID")}</small>
        </div>
      `;
      list.appendChild(li);
    });
  } catch (error) {
    list.innerHTML = "<li>Gagal memuat data dari server.</li>";
    console.error(error);
  }
}

// ---------------------------
// 6️⃣ CURRENT COMPETITION
// ---------------------------
async function loadCurrentCompetition() {
  const container = document.getElementById("currentChallengeContainer");
  const completeBtn = document.getElementById("completeBtn");
  container.innerHTML = "<p>Memuat...</p>";

  try {
    const res = await fetch(`${API_URL}/competition?user=${currentUser}`);
    if (!res.ok) throw new Error("Gagal memuat kompetisi");

    const challenge = await res.json();

    if (!challenge || !challenge.id) {
      container.innerHTML =
        "<p id='noChallenge'>Tidak ada kompetisi aktif.</p>";
      completeBtn.style.display = "none";
      return;
    }

    container.innerHTML = `
      <h3>${challenge.nama_challenge}</h3>
      <p>Lokasi: ${challenge.lokasi}</p>
      <p>Jarak: ${challenge.jarak} km</p>
      <p>Tipe: ${challenge.tipe}</p>
      <p>Status: ${challenge.status}</p>
      <p>Peserta: ${challenge.participant_count}/${challenge.max_partisipasi}</p>
    `;

    completeBtn.style.display = "block";
    completeBtn.onclick = () => completeCompetition(challenge.id);
  } catch (error) {
    container.innerHTML = `<p>Gagal memuat kompetisi. (${error.message})</p>`;
    console.error(error);
  }
}

// Complete Competition
async function completeCompetition(challengeId) {
  if (!confirm("Apakah lomba ini sudah selesai?")) return;

  try {
    const res = await fetch(`${API_URL}/competition/${challengeId}/complete`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user: currentUser }),
    });
    const data = await res.json();

    if (res.ok) {
      alert(`Kompetisi selesai! Pemenang (dipilih acak): ${data.winner}`);
      window.location.href = "history.html";
    } else {
      alert(`Gagal: ${data.error}`);
    }
  } catch (error) {
    alert("Tidak bisa terhubung ke server.");
    console.error(error);
  }
}
