/* ===== Yuki Colours: visitor count at /admin. The server side is server/visits.js ===== */
{
  const $ = (id) => document.getElementById(id);
  const num = (n) => n.toLocaleString("en-IN");
  let timer;

  async function api(path, method = "GET", data) {
    const res = await fetch("/api/admin/" + path, {
      method,
      headers: data ? { "Content-Type": "application/json" } : {},
      body: data && JSON.stringify(data),
    }).catch(() => { throw new Error("No connection. Please try again."); });
    const got = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(got.error || "Something went wrong. Please try again."), { status: res.status });
    return got;
  }
  const error = (text) => { $("error").textContent = text; $("error").hidden = !text; };
  const signedIn = (yes) => { $("login").hidden = yes; $("report").hidden = !yes; };

  async function load() {
    clearTimeout(timer);
    try {
      const v = await api("visits");
      for (const k of ["today", "week", "month"]) $(k).textContent = num(v[k]);
      $("days").innerHTML = v.days.map((d) => {
        const day = new Date(d.day + "T12:00:00+05:30").toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short" });
        return `<tr><th scope="row">${day}</th><td>${num(d.visitors)}</td><td>${num(d.views)}</td></tr>`;
      }).join("");
      try { localStorage.setItem("yuki-staff", "1"); } catch { /* private mode */ }
      signedIn(true);
      error("");
    } catch (e) {
      if (e.status === 401) return signedIn(false);
      error(e.message);
    }
    timer = setTimeout(load, 30000);
  }
  $("login").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await api("login", "POST", { password: $("password").value });
      $("password").value = "";
      error("");
      load();
    } catch (err) { error(err.message); }
  });
  $("logout").addEventListener("click", async () => {
    try { await api("logout", "POST"); } catch (e) { if (e.status !== 401) return error(e.message); }
    clearTimeout(timer);
    signedIn(false);
  });
  load();
}
