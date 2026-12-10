/* Stratos local accounts (demo storage in the browser).
   Swap these functions for Supabase calls (Stratos.db) when the backend is ready. */
(function () {
  var KEY = 'stratosAccounts';
  var SESSION = 'stratosSession';

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; }
  }
  function save(list) { localStorage.setItem(KEY, JSON.stringify(list)); }

  async function hash(text, salt) {
    var data = new TextEncoder().encode(salt + ':' + text);
    var buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }

  function randomSalt() {
    var a = new Uint8Array(16);
    crypto.getRandomValues(a);
    return Array.from(a).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }

  window.StratosAccounts = {
    async signUp(p) {
      var list = load();
      var uname = p.username.toLowerCase();
      if (list.some(function (u) { return u.username === uname; })) return { error: 'That username is already taken.' };
      if (list.some(function (u) { return u.email === p.email.toLowerCase(); })) return { error: 'An account with that Gmail already exists.' };
      var salt = randomSalt();
      list.push({
        username: uname,
        name: p.name,
        email: p.email.toLowerCase(),
        gender: p.gender,
        phone: p.phone,
        salt: salt,
        passwordHash: await hash(p.password, salt),
        createdAt: new Date().toISOString()
      });
      save(list);
      return { ok: true };
    },
    async signIn(username, password) {
      var u = load().find(function (x) { return x.username === username.toLowerCase(); });
      if (!u || (await hash(password, u.salt)) !== u.passwordHash) return { error: 'Incorrect username or password.' };
      localStorage.setItem(SESSION, JSON.stringify({ username: u.username, name: u.name, at: Date.now() }));
      return { ok: true, user: { username: u.username, name: u.name } };
    },
    currentUser: function () {
      try { return JSON.parse(localStorage.getItem(SESSION)); } catch (e) { return null; }
    },
    signOut: function () { localStorage.removeItem(SESSION); }
  };
})();