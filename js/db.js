/* STRATOS Clothing — database layer (Supabase / PostgreSQL).
   Loaded after main.js. If config.js is not filled in, the site keeps working in demo mode. */
(function () {
  'use strict';
  var S = window.Stratos, cfg = window.STRATOS_CONFIG || {};
  var enabled = !!(window.supabase && cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY &&
                   cfg.SUPABASE_URL.indexOf('YOUR_') !== 0 && cfg.SUPABASE_ANON_KEY.indexOf('YOUR_') !== 0);
  var client = enabled ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;

  function fail(e) { return { error: (e && e.message) || 'Something went wrong. Please try again.' }; }

  S.db = {    signInWithGoogle: async function () {
      if (!enabled) return { error: 'Google sign-in needs Supabase to be configured.' };
      var r = await client.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: location.origin + '/signin.html' }
      });
      return r.error ? fail(r.error) : {};
    },
    enabled: enabled,
    client: client,

    // Step 1 of sign-in: email a 6-digit code (creates the account on first use)
    sendCode: async function (email) {
      if (!enabled) return {};
      var r = await client.auth.signInWithOtp({ email: email, options: { shouldCreateUser: true } });
      return r.error ? fail(r.error) : {};
    },

    // Step 2 of sign-in: check the code the customer typed. Admins go straight to the admin page.
    verifyCode: async function (email, code) {
      if (!enabled) return {};
      var r = await client.auth.verifyOtp({ email: email, token: code, type: 'email' });
      if (r.error) return fail(r.error);
      var chk = await client.rpc('is_admin');
      if (chk.data === true) {
        window.location.replace('admin.html');
        return new Promise(function () {}); // never resolves, so the sign-in page can't redirect elsewhere
      }
      return {};
    },

    signOut: async function () { if (enabled) { try { await client.auth.signOut(); } catch (e) {} } },

    // All active products with their variants (colour / size / stock)
    getCatalog: async function () {
      if (!enabled) return {};
      var r = await client.from('products').select('id,slug,name,price,product_variants(id,color,size,stock)').eq('active', true);
      return r.error ? fail(r.error) : { data: r.data || [] };
    },

    // True when the signed-in customer has no earlier order (20% new-member discount applies)
    isFirstOrder: async function () {
      if (!enabled) return false;
      var r = await client.from('orders').select('id', { count: 'exact', head: true }).neq('status', 'cancelled');
      return !r.error && r.count === 0;
    },

    // Checkout: the server re-checks stock/prices and returns {order_id, subtotal, discount, total}
    placeOrder: async function (items, ship) {
      if (!enabled) return {};
      var r = await client.rpc('place_order', {
        p_items: items.map(function (i) { return { variant_id: i.variant_id, quantity: i.qty }; }),
        p_name: ship.name, p_phone: ship.phone, p_address: ship.address, p_city: ship.city
      });
      return r.error ? fail(r.error) : { data: r.data };
    },

    // The signed-in customer's own orders (row rules hide everyone else's)
    myOrders: async function () {
      if (!enabled) return {};
      var r = await client.from('orders')
        .select('id,created_at,status,subtotal,discount,total,ship_city,order_items(quantity,unit_price,product_variants(color,size,products(name)))')
        .order('created_at', { ascending: false });
      return r.error ? fail(r.error) : { data: r.data || [] };
    },

    // Contact form -> contact_messages table
    sendMessage: async function (m) {
      if (!enabled) return {};
      var r = await client.from('contact_messages').insert({
        first_name: m.first_name, last_name: m.last_name, email: m.email, message: m.message
      });
      return r.error ? fail(r.error) : {};
    }
  };

  // Keep the navbar in sync with the real session
  if (enabled) {
    var sync = function (session) {
      var email = session && session.user && session.user.email;
      if (email) {
        S.setUser(email); document.body.classList.add('is-auth');
        var el = document.getElementById('userEmail'); if (el) el.textContent = email;
      } else if (S.getUser()) {
        S.setUser(null); document.body.classList.remove('is-auth');
      }
    };
    client.auth.getSession().then(function (r) { sync(r.data && r.data.session); });
    client.auth.onAuthStateChange(function (_e, session) { sync(session); });
  }
})();