/* Stratos home-page session + ordering.
   - Shows who is signed in (or Sign in / Sign up links)
   - Lets signed-in users place orders from the product grid
   - Sends signed-out users to sign in, then straight back to the home page
   Orders are kept in localStorage for now; swap StratosOrders for Supabase calls later. */
(function () {
  var ORDERS_KEY = 'stratosOrders';
  var user = window.StratosAccounts ? StratosAccounts.currentUser() : null;

  /* ---------- helpers ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function loadOrders() { try { return JSON.parse(localStorage.getItem(ORDERS_KEY)) || []; } catch (e) { return []; } }
  function saveOrders(l) { localStorage.setItem(ORDERS_KEY, JSON.stringify(l)); }
  function profile() {
    if (!user) return null;
    try {
      return (JSON.parse(localStorage.getItem('stratosAccounts')) || []).find(function (a) { return a.username === user.username; }) || null;
    } catch (e) { return null; }
  }
  function myOrders() { return loadOrders().filter(function (o) { return o.username === user.username; }).reverse(); }
  function goSignIn() { location.href = 'signin.html?next=index.html'; }

  /* ---------- styles ---------- */
  var css = document.createElement('style');
  css.textContent =
    '.sx-bar{position:fixed;top:10px;right:12px;z-index:900;display:flex;gap:10px;align-items:center;padding:7px 14px;font:600 .78rem Inter,system-ui,sans-serif;' +
    'background:rgba(0,0,0,.78);color:#fff;border:1px solid rgba(201,162,63,.6);border-radius:999px;backdrop-filter:blur(6px)}' +
    '.sx-bar a,.sx-bar button{color:#e9c96a;background:none;border:0;font:inherit;cursor:pointer;text-decoration:none;padding:0}' +
    '.sx-bar a:hover,.sx-bar button:hover{text-decoration:underline}' +
    '.sx-bar.sx-out{padding:0;gap:8px;background:none;border:0;backdrop-filter:none}' +
    '.sx-bar .sx-btn{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;width:96px;height:36px;padding:0;' +
    'font:700 .8rem Inter,system-ui,sans-serif;border:1px solid #c9a23f;border-radius:999px;text-decoration:none;cursor:pointer}' +
    '.sx-bar .sx-btn.sx-in{background:rgba(0,0,0,.78);color:#e9c96a}' +
    '.sx-bar .sx-btn.sx-up{background:#c9a23f;color:#111}' +
    '.sx-bar .sx-btn:hover{text-decoration:none;filter:brightness(1.12)}' +
    '.product-cell{display:flex;flex-direction:column;gap:12px}' +
    '.sx-order-btn{padding:11px 14px;font:700 .75rem Inter,system-ui,sans-serif;letter-spacing:.14em;cursor:pointer;border:1px solid #c9a23f;border-radius:7px;background:#c9a23f;color:#111}' +
    '.sx-order-btn:hover{filter:brightness(1.08)}' +
    '.sx-overlay{position:fixed;inset:0;z-index:1000;background:rgba(0,0,0,.65);display:none;align-items:center;justify-content:center;padding:16px;overflow:auto}' +
    '.sx-overlay.open{display:flex}' +
    '.sx-modal{width:100%;max-width:440px;max-height:92vh;overflow:auto;background:#141414;color:#f3f3f3;border:1px solid #c9a23f;border-radius:12px;padding:22px;font-family:Inter,system-ui,sans-serif;text-align:left}' +
    '[data-theme="light"] .sx-modal{background:#fff;color:#111}' +
    '.sx-modal h3{margin:0 0 4px;font:700 1.4rem "Playfair Display",serif}' +
    '.sx-modal .sx-sub{margin:0 0 14px;font-size:.85rem;opacity:.7}' +
    '.sx-modal label{display:block;margin:10px 0 4px;font-size:.75rem;font-weight:600;opacity:.8}' +
    '.sx-modal input,.sx-modal select,.sx-modal textarea{width:100%;box-sizing:border-box;padding:10px 12px;font:inherit;color:inherit;background:transparent;border:1px solid rgba(128,128,128,.5);border-radius:8px}' +
    '.sx-modal select option{color:#111}' +
    '.sx-modal textarea{min-height:64px;resize:vertical}' +
    '.sx-modal .sx-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}' +
    '.sx-modal .sx-actions{display:flex;gap:10px;margin-top:16px}' +
    '.sx-modal .sx-actions button{flex:1;padding:12px;font:700 .85rem Inter,system-ui,sans-serif;border-radius:8px;cursor:pointer}' +
    '.sx-primary{background:#c9a23f;color:#111;border:1px solid #c9a23f}' +
    '.sx-ghost{background:transparent;color:inherit;border:1px solid rgba(128,128,128,.6)}' +
    '.sx-err{min-height:1.1em;margin:10px 0 0;color:#e5534b;font-size:.8rem}' +
    '.sx-order-card{padding:12px;margin-top:10px;border:1px solid rgba(128,128,128,.4);border-radius:8px;font-size:.85rem;line-height:1.5}' +
    '.sx-order-card b{color:#c9a23f}' +
    '.sx-ok{font-size:2rem;margin:0}';
  document.head.appendChild(css);

  /* ---------- user bar ---------- */
  var bar = document.createElement('div');
  bar.className = 'sx-bar';
  if (user) {
    bar.innerHTML = '<span>Hi, ' + esc((user.name || user.username).split(' ')[0]) + '</span>' +
      '<a href="orders.html" id="sxOrders">My Orders</a>' +
      '<button type="button" id="sxOut">Sign out</button>';
  } else {
    bar.classList.add('sx-out');
    bar.innerHTML = '<a class="sx-btn sx-in" href="signin.html?next=index.html">Sign in</a><a class="sx-btn sx-up" href="signup.html">Sign up</a>';
  }
  document.body.appendChild(bar);

  /* ---------- modals ---------- */
  var overlay = document.createElement('div');
  overlay.className = 'sx-overlay';
  overlay.innerHTML = '<div class="sx-modal" role="dialog" aria-modal="true" id="sxModal"></div>';
  document.body.appendChild(overlay);
  var modal = overlay.firstChild;

  function open(html) { modal.innerHTML = html; overlay.classList.add('open'); }
  function close() { overlay.classList.remove('open'); }
  overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });

  function showOrders() {
    var list = myOrders();
    var body = list.length ? list.map(function (o) {
      // Cart orders carry an items[] list; quick orders from the home page carry a single product
      var lines = o.items
        ? o.items.map(function (i) { return esc(i.qty) + ' × Stratos ' + esc(i.name) + ' (' + esc(i.color) + ', ' + esc(i.size) + ')'; }).join('<br>') +
          '<br>Total: ₱' + Number(o.total).toLocaleString('en-PH', { maximumFractionDigits: 2 })
        : esc(o.quantity) + ' × ' + esc(o.product) + ' (' + esc(o.color) + ', ' + esc(o.size) + ')';
      return '<div class="sx-order-card"><b>' + esc(o.id) + '</b> · ' + esc(new Date(o.createdAt).toLocaleDateString()) + '<br>' +
        lines + '<br>' +
        'Deliver to: ' + esc(o.address) + (o.city ? ', ' + esc(o.city) : '') + '<br>Status: ' + esc(o.status) + ' · ' + esc(o.payment) + '</div>';
    }).join('') : '<p class="sx-sub">You haven\'t placed any orders yet.</p>';
    open('<h3>My Orders</h3><p class="sx-sub">Orders placed with your account.</p>' + body +
      '<div class="sx-actions"><button type="button" class="sx-primary" id="sxClose">Close</button></div>');
    document.getElementById('sxClose').onclick = close;
  }

  function showOrderForm(product) {
    var p = profile() || {};
    var sizes = ['S', 'M', 'L', 'XL', 'XXL'].map(function (s) { return '<option>' + s + '</option>'; }).join('');
    open(
      '<h3>Order ' + esc(product) + '</h3><p class="sx-sub">Fill in your details to place the order.</p>' +
      '<form id="sxForm" novalidate>' +
      '<div class="sx-row"><div><label for="sxSize">Size</label><select id="sxSize">' + sizes + '</select></div>' +
      '<div><label for="sxQty">Quantity</label><input id="sxQty" type="number" min="1" max="10" value="1"></div></div>' +
      '<label for="sxColor">Color</label><select id="sxColor"><option>Black</option></select>' +
      '<label for="sxName">Recipient name</label><input id="sxName" value="' + esc(p.name || '') + '">' +
      '<label for="sxPhone">Phone number</label><input id="sxPhone" type="tel" value="' + esc(p.phone || '') + '">' +
      '<label for="sxAddr">Delivery address</label><textarea id="sxAddr" placeholder="Street, barangay, city, province, postal code"></textarea>' +
      '<label for="sxPay">Payment</label><select id="sxPay"><option>Cash on Delivery</option></select>' +
      '<p class="sx-err" id="sxErr" role="alert"></p>' +
      '<div class="sx-actions"><button type="button" class="sx-ghost" id="sxCancel">Cancel</button>' +
      '<button type="submit" class="sx-primary">Place Order</button></div></form>');

    document.getElementById('sxCancel').onclick = close;
    document.getElementById('sxForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var qty = parseInt(document.getElementById('sxQty').value, 10);
      var name = document.getElementById('sxName').value.trim();
      var phone = document.getElementById('sxPhone').value.trim();
      var addr = document.getElementById('sxAddr').value.trim();
      var err = document.getElementById('sxErr');
      if (!(qty >= 1 && qty <= 10)) return err.textContent = 'Quantity must be between 1 and 10.';
      if (name.length < 2) return err.textContent = 'Please enter the recipient name.';
      if (phone.replace(/\D/g, '').length < 7) return err.textContent = 'Please enter a valid phone number.';
      if (addr.length < 10) return err.textContent = 'Please enter your full delivery address.';

      var order = {
        id: 'ST-' + Date.now().toString(36).toUpperCase(),
        username: user.username,
        product: product,
        size: document.getElementById('sxSize').value,
        color: document.getElementById('sxColor').value,
        quantity: qty,
        recipient: name,
        phone: phone,
        address: addr,
        payment: document.getElementById('sxPay').value,
        status: 'Pending',
        createdAt: new Date().toISOString()
      };
      var all = loadOrders(); all.push(order); saveOrders(all);

      open('<p class="sx-ok">✓</p><h3>Order placed!</h3>' +
        '<p class="sx-sub">Order number <b>' + esc(order.id) + '</b>. We\'ll contact you on ' + esc(order.phone) + ' to confirm delivery.</p>' +
        '<div class="sx-order-card">' + esc(order.quantity) + ' × ' + esc(order.product) + ' (' + esc(order.color) + ', ' + esc(order.size) + ')<br>' +
        esc(order.address) + '</div>' +
        '<div class="sx-actions"><button type="button" class="sx-ghost" id="sxView">My Orders</button>' +
        '<button type="button" class="sx-primary" id="sxDone">Continue Shopping</button></div>');
      document.getElementById('sxView').onclick = function () { location.href = 'orders.html'; };
      document.getElementById('sxDone').onclick = close;
    });
  }

  /* ---------- wire up the page ---------- */
  var out = document.getElementById('sxOut');
  if (out) out.onclick = async function () {
    StratosAccounts.signOut();
    try { if (window.Stratos && Stratos.db) await Stratos.db.signOut(); } catch (e) {}
    if (window.Stratos) Stratos.setUser(null);
    location.reload();
  };

  Array.prototype.forEach.call(document.querySelectorAll('.sx-order-btn'), function (btn) {
    btn.addEventListener('click', function () {
      if (!user) return goSignIn();
      showOrderForm(btn.getAttribute('data-product'));
    });
  });

  // "Claim Offer" -> jump to the products once signed in
  var claim = document.getElementById('claimBtn');
  if (claim && user) { claim.textContent = 'Shop Now'; claim.setAttribute('href', '#products'); }

  // Signed in -> remove every Sign in / Log in button from the navbar and footer.
  // The navbar is built by main.js, so also watch for it being rendered after this runs.
  if (user) {
    var isSignIn = function (a) {
      var href = (a.getAttribute('href') || '').toLowerCase();
      var label = (a.textContent || '').trim();
      return /signin\.html/.test(href) || /^(sign\s*in|log\s*in|login)$/i.test(label);
    };
    var stripSignIn = function () {
      ['navbar', 'footer'].forEach(function (id) {
        var root = document.getElementById(id);
        if (!root) return;
        Array.prototype.forEach.call(root.querySelectorAll('a,button'), function (el) {
          if (isSignIn(el)) {
            // remove the wrapping <li> too, so no empty gap is left in the menu
            var li = el.closest('li');
            (li && li.children.length === 1 ? li : el).remove();
          }
        });
      });
    };
    stripSignIn();
    ['navbar', 'footer'].forEach(function (id) {
      var root = document.getElementById(id);
      if (root) new MutationObserver(stripSignIn).observe(root, { childList: true, subtree: true });
    });
  } else {
    // Signed out: the top-right Sign in / Sign up buttons are the only ones, so drop any duplicate in the navbar.
    var isAuthLink = function (a) {
      var href = (a.getAttribute('href') || '').toLowerCase();
      var label = (a.textContent || '').trim();
      return /sign(in|up)\.html/.test(href) || /^(sign\s*in|sign\s*up|log\s*in|login|register|join)$/i.test(label);
    };
    var stripAuth = function () {
      var root = document.getElementById('navbar');
      if (!root) return;
      Array.prototype.forEach.call(root.querySelectorAll('a,button'), function (el) {
        if (isAuthLink(el)) {
          var li = el.closest('li');
          (li && li.children.length === 1 ? li : el).remove();
        }
      });
    };
    stripAuth();
    var nav = document.getElementById('navbar');
    if (nav) new MutationObserver(stripAuth).observe(nav, { childList: true, subtree: true });
  }
})();
/* Google / Supabase sign-in: if the navbar already shows the account avatar, hide the Sign in / Sign up pills */
(function () {
  try {
    if (window.Stratos && Stratos.getUser && Stratos.getUser()) {
      var b = document.querySelector('.sx-bar.sx-out');
      if (b) b.remove();
    }
  } catch (e) {}
})();
