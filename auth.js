// auth.js (Versi BENAR)

// Alamat server kita
const API_URL = "http://localhost:3000";

// Fungsi untuk tampilkan pesan
function showMessage(elementId, message, type) {
  const el = document.getElementById(elementId);
  el.textContent = message;
  el.className = `message ${type} show`;
  setTimeout(() => {
    el.textContent = "";
    el.className = "message";
  }, 3000);
}

// Cek kita di halaman apa
if (document.getElementById("loginForm")) {
  // --- LOGIKA LOGIN ---

  // Jika sudah login, lempar ke dashboard
  if (localStorage.getItem("currentUser")) {
    window.location.href = "dashboard.html";
  }

  document
    .getElementById("loginForm")
    .addEventListener("submit", async function (e) {
      e.preventDefault();
      const username = document.getElementById("loginUsername").value;
      const password = document.getElementById("loginPassword").value;

      try {
        const response = await fetch(`${API_URL}/login`, {
          // <-- Hapus /api/
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password }),
        });

        const data = await response.json();

        if (response.ok) {
          // LOGIN SUKSES
          localStorage.setItem("currentUser", data.user); // <-- Simpan sebagai 'currentUser'
          window.location.href = "dashboard.html"; // Pindah ke dashboard
        } else {
          showMessage("loginMessage", data.error || "Login gagal", "error");
        }
      } catch (error) {
        showMessage("loginMessage", "Tidak bisa terhubung ke server", "error");
      }
    });
}

if (document.getElementById("registerForm")) {
  // --- LOGIKA REGISTER ---
  document
    .getElementById("registerForm")
    .addEventListener("submit", async function (e) {
      e.preventDefault();
      const username = document.getElementById("regUsername").value;
      const password = document.getElementById("regPassword").value;

      try {
        const response = await fetch(`${API_URL}/register`, {
          // <-- Hapus /api/
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password }),
        });

        const data = await response.json();

        if (response.ok) {
          showMessage(
            "registerMessage",
            "Registrasi berhasil! Silakan login.",
            "success"
          );
          setTimeout(() => {
            window.location.href = "index.html"; // Pindah ke login
          }, 2000);
        } else {
          showMessage(
            "registerMessage",
            data.error || "Registrasi gagal",
            "error"
          );
        }
      } catch (error) {
        showMessage(
          "registerMessage",
          "Tidak bisa terhubung ke server",
          "error"
        );
      }
    });
}
