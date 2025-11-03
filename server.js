// server.js — PBAlap Multi-Partisipan + Kompetisi Backend

const express = require("express");
const sqlite3 = require("sqlite3").verbose();
const cors = require("cors");
const app = express();

app.use(cors()); // Izinkan koneksi dari frontend
app.use(express.json());

// ---------------------------
// 1. KONEKSI & INISIALISASI DATABASE
// ---------------------------
const db = new sqlite3.Database("./pbalap.db", (err) => {
  if (err) console.error(err.message);
  console.log("Terhubung ke database pbalap.db.");
});

// Buat tabel jika belum ada
db.serialize(() => {
  // Tabel users
  db.run(
    "CREATE TABLE IF NOT EXISTS users (username TEXT PRIMARY KEY, password TEXT)"
  );

  // Tabel challenges
  db.run(`
    CREATE TABLE IF NOT EXISTS challenges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      creator TEXT,
      nama_challenge TEXT,
      lokasi TEXT,
      waktu TEXT,
      jarak NUMBER,
      tipe TEXT,
      max_partisipasi INTEGER,
      participant_count INTEGER DEFAULT 0,
      status TEXT
    )
  `);

  // Tabel participants
  db.run(`
    CREATE TABLE IF NOT EXISTS participants (
      challenge_id INTEGER,
      username TEXT,
      PRIMARY KEY (challenge_id, username)
    )
  `);
});

// ---------------------------
// 2. ENDPOINT AUTENTIKASI
// ---------------------------

// Register
app.post("/register", (req, res) => {
  const { username, password } = req.body;

  db.run(
    "INSERT INTO users (username, password) VALUES (?, ?)",
    [username, password],
    function (err) {
      if (err)
        return res.status(400).json({ error: "Username sudah terpakai" });
      res.status(201).json({ message: "Registrasi berhasil" });
    }
  );
});

// Login
app.post("/login", (req, res) => {
  const { username, password } = req.body;

  db.get(
    "SELECT * FROM users WHERE username = ? AND password = ?",
    [username, password],
    (err, row) => {
      if (row) {
        res.json({ message: "Login berhasil", user: row.username });
      } else {
        res.status(401).json({ error: "Username atau password salah" });
      }
    }
  );
});

// ---------------------------
// 3. ENDPOINT CHALLENGE
// ---------------------------

// Buat Challenge
app.post("/challenges", (req, res) => {
  const {
    creator,
    nama_challenge,
    lokasi,
    waktu,
    jarak,
    tipe,
    max_partisipasi,
  } = req.body;

  const sql = `
    INSERT INTO challenges (
      creator, nama_challenge, lokasi, waktu, jarak, tipe, max_partisipasi, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'open')
  `;

  db.run(
    sql,
    [creator, nama_challenge, lokasi, waktu, jarak, tipe, max_partisipasi],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.status(201).json({ message: "Challenge dibuat", id: this.lastID });
    }
  );
});

// Join / Accept Challenge
app.put("/challenge/:id/accept", (req, res) => {
  const { accepter } = req.body;
  const challengeId = req.params.id;

  db.serialize(() => {
    // Cek challenge
    db.get(
      "SELECT * FROM challenges WHERE id = ? AND status = 'open'",
      [challengeId],
      (err, challenge) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!challenge)
          return res
            .status(404)
            .json({ error: "Challenge tidak ditemukan atau sudah ditutup." });

        if (challenge.participant_count >= challenge.max_partisipasi)
          return res.status(400).json({ error: "Challenge ini sudah penuh!" });

        // Masukkan user ke participants
        db.run(
          "INSERT INTO participants (challenge_id, username) VALUES (?, ?)",
          [challengeId, accepter],
          function (err) {
            if (err) {
              if (err.code === "SQLITE_CONSTRAINT") {
                return res
                  .status(400)
                  .json({
                    error: "Anda sudah bergabung dengan challenge ini.",
                  });
              }
              return res.status(500).json({ error: err.message });
            }

            // Update participant_count
            db.run(
              "UPDATE challenges SET participant_count = participant_count + 1 WHERE id = ?",
              [challengeId],
              (err) => {
                if (err) return res.status(500).json({ error: err.message });

                res.json({
                  message: "Berhasil bergabung dengan challenge!",
                  nama_challenge: challenge.nama_challenge,
                });
              }
            );
          }
        );
      }
    );
  });
});

// Lihat semua challenge terbuka (kecuali milik user sendiri)
app.get("/challenges/open", (req, res) => {
  const currentUser = req.query.user;
  const sql = `
    SELECT * FROM challenges
    WHERE status = 'open'
    AND creator != ?
    AND participant_count < max_partisipasi
  `;

  db.all(sql, [currentUser], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// Lihat history user
app.get("/history", (req, res) => {
  const currentUser = req.query.user;
  if (!currentUser)
    return res.status(400).json({ error: "User tidak diketahui" });

  const sql = `
    SELECT DISTINCT c.* FROM challenges c
    LEFT JOIN participants p ON c.id = p.challenge_id
    WHERE c.creator = ? OR p.username = ?
    ORDER BY c.id DESC
  `;

  db.all(sql, [currentUser, currentUser], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// ---------------------------
// 4. ENDPOINT KOMPETISI
// ---------------------------

// Lihat kompetisi user
app.get("/competition", (req, res) => {
  const user = req.query.user;
  if (!user) return res.status(400).json({ error: "User tidak diketahui" });

  const sql = `
    SELECT c.* FROM challenges c
    JOIN participants p ON c.id = p.challenge_id
    WHERE p.username = ? AND c.status = 'open'
    LIMIT 1
  `;

  db.get(sql, [user], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(row || {});
  });
});

// Selesaikan kompetisi (tutup challenge dan pilih pemenang random)
app.put("/competition/:id/complete", (req, res) => {
  const challengeId = req.params.id;

  db.all(
    "SELECT username FROM participants WHERE challenge_id = ?",
    [challengeId],
    (err, participants) => {
      if (err) return res.status(500).json({ error: err.message });
      if (participants.length === 0)
        return res
          .status(400)
          .json({ error: "Tidak ada peserta dalam kompetisi." });

      const winner =
        participants[Math.floor(Math.random() * participants.length)].username;

      db.run(
        "UPDATE challenges SET status = 'closed' WHERE id = ?",
        [challengeId],
        (err2) => {
          if (err2) return res.status(500).json({ error: err2.message });
          res.json({ message: "Kompetisi selesai", winner });
        }
      );
    }
  );
});

// ---------------------------
// 5. JALANKAN SERVER
// ---------------------------
const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Server PBalap berjalan di http://localhost:${PORT}`);
});
