import { supabase, supabaseAdminClient } from '../lib/supabaseClient.js';
import { haversineDistanceKm } from '../utils/distance.js';
import { resolveEffectiveSchedule, PRAYER_NAMES } from '../utils/prayerTimes.js';

function throwIfError(error) {
  if (error) throw new Error(error.message);
}

function toPublicMosque(m) {
  return {
    id: m.id,
    name: m.name,
    address: m.address,
    latitude: m.latitude,
    longitude: m.longitude,
    description: m.description || null,
    photo_url: m.photo_url || null,
    contact_phone: m.contact_visible ? m.contact_phone || null : null,
  };
}

// Mirrors AuthContext's localStorage record so data calls know which mosque
// they're scoped to without an extra round trip — Supabase RLS is still the
// real enforcement, this is just for building the right query.
function getStoredAdmin() {
  const raw = localStorage.getItem('mc_admin');
  return raw ? JSON.parse(raw) : null;
}

function generateTempPassword() {
  return crypto.randomUUID().replace(/-/g, '').slice(0, 12);
}

export const api = {
  // GET /mosques equivalent — public, RLS restricts to status='active'.
  async listMosques({ lat, lng, q } = {}) {
    const { data, error } = await supabase.from('mosques').select('*');
    throwIfError(error);

    let mosques = (data || []).map(toPublicMosque);
    if (q) {
      // Manual locality/pincode fallback (Section 7) — no geocoding
      // provider integrated, so this is a simple client-side text match.
      // Fine at curated-launch scale (mosque count small enough that
      // fetching all active mosques per search is cheap); the original
      // Express backend did the same filter, just server-side.
      const needle = q.toLowerCase();
      mosques = mosques.filter(
        (m) => m.name.toLowerCase().includes(needle) || m.address.toLowerCase().includes(needle)
      );
    }

    const hasCoords = lat !== undefined && lng !== undefined && lat !== '' && lng !== '';
    if (hasCoords) {
      mosques = mosques.map((m) => ({
        ...m,
        distance_km:
          Math.round(haversineDistanceKm(Number(lat), Number(lng), m.latitude, m.longitude) * 10) / 10,
      }));
      mosques.sort((a, b) => a.distance_km - b.distance_km);
    } else {
      mosques.sort((a, b) => a.name.localeCompare(b.name));
    }
    return { mosques };
  },

  async getMosque(id) {
    const { data: mosque, error } = await supabase.from('mosques').select('*').eq('id', id).single();
    throwIfError(error);

    const { data: schedules, error: schedError } = await supabase
      .from('prayer_schedules')
      .select('*')
      .eq('mosque_id', id);
    throwIfError(schedError);

    const resolved = resolveEffectiveSchedule(schedules || []);
    const prayer_times = {};
    let lastUpdated = null;
    for (const name of PRAYER_NAMES) {
      const entry = resolved[name];
      prayer_times[name] = entry ? entry.time : null;
      if (entry && (!lastUpdated || entry.updated_at > lastUpdated)) lastUpdated = entry.updated_at;
    }

    return { ...toPublicMosque(mosque), prayer_times, prayer_times_last_updated: lastUpdated };
  },

  // mosque admin — RLS scopes all of these to the signed-in admin's own mosque.
  async getMyMosque() {
    const mosqueId = getStoredAdmin()?.mosqueId;
    const { data: mosque, error } = await supabase.from('mosques').select('*').eq('id', mosqueId).single();
    throwIfError(error);
    return { mosque };
  },

  async updateMyMosque(fields) {
    const mosqueId = getStoredAdmin()?.mosqueId;
    const { data: mosque, error } = await supabase
      .from('mosques')
      .update({ ...fields, updated_at: new Date().toISOString() })
      .eq('id', mosqueId)
      .select()
      .single();
    throwIfError(error);
    return { mosque };
  },

  async getMySchedule() {
    const mosqueId = getStoredAdmin()?.mosqueId;
    const { data: schedules, error } = await supabase
      .from('prayer_schedules')
      .select('*')
      .eq('mosque_id', mosqueId);
    throwIfError(error);
    return { schedules };
  },

  async setRecurringTime(prayer_name, time) {
    const mosqueId = getStoredAdmin()?.mosqueId;
    const { data: existing, error: findError } = await supabase
      .from('prayer_schedules')
      .select('*')
      .eq('mosque_id', mosqueId)
      .eq('prayer_name', prayer_name)
      .eq('is_recurring', true)
      .maybeSingle();
    throwIfError(findError);

    if (existing) {
      const { data: schedule, error } = await supabase
        .from('prayer_schedules')
        .update({ time, updated_at: new Date().toISOString() })
        .eq('id', existing.id)
        .select()
        .single();
      throwIfError(error);
      return { schedule };
    }

    const { data: schedule, error } = await supabase
      .from('prayer_schedules')
      .insert({
        mosque_id: mosqueId,
        prayer_name,
        time,
        effective_from: new Date().toISOString().slice(0, 10),
        effective_to: null,
        is_recurring: true,
      })
      .select()
      .single();
    throwIfError(error);
    return { schedule };
  },

  async addOverride(payload) {
    const mosqueId = getStoredAdmin()?.mosqueId;
    const { data: schedule, error } = await supabase
      .from('prayer_schedules')
      .insert({
        mosque_id: mosqueId,
        prayer_name: payload.prayer_name,
        time: payload.time,
        effective_from: payload.effective_from,
        effective_to: payload.effective_to || null,
        is_recurring: false,
      })
      .select()
      .single();
    throwIfError(error);
    return { schedule };
  },

  async deleteSchedule(id) {
    const { error } = await supabase.from('prayer_schedules').delete().eq('id', id);
    throwIfError(error);
    return null;
  },

  // super admin
  async listAllMosques() {
    const { data: mosques, error } = await supabase.from('mosques').select('*').order('name');
    throwIfError(error);
    const { data: admins, error: adminsError } = await supabase
      .from('admin_profiles')
      .select('id, mosque_id, email');
    throwIfError(adminsError);

    return {
      mosques: (mosques || []).map((m) => ({
        ...m,
        admins: (admins || [])
          .filter((a) => a.mosque_id === m.id)
          .map((a) => ({ id: a.id, email: a.email })),
      })),
    };
  },

  // Creates the mosque row, then the admin's login via Supabase Auth's
  // public sign-up (no service-role key in the frontend, by design — see
  // docs/supabase/README.md for the email-confirmation implication).
  async createMosque({ name, address, latitude, longitude, description, admin_email, admin_phone }) {
    const { data: mosque, error: mosqueError } = await supabase
      .from('mosques')
      .insert({
        name,
        address,
        latitude: Number(latitude),
        longitude: Number(longitude),
        description: description || null,
        contact_phone: admin_phone || null,
      })
      .select()
      .single();
    throwIfError(mosqueError);

    const tempPassword = generateTempPassword();
    const { data: signUpData, error: signUpError } = await supabaseAdminClient.auth.signUp({
      email: admin_email,
      password: tempPassword,
    });
    // signUp() sets an in-memory session on this client even though
    // persistSession is off; clear it so it doesn't linger into the next
    // "add mosque" call in the same page load.
    await supabaseAdminClient.auth.signOut();
    if (signUpError) throw new Error(signUpError.message);

    const newUserId = signUpData.user?.id;
    if (!newUserId) {
      throw new Error('Supabase did not return a new user id — check Authentication settings.');
    }

    const { error: profileError } = await supabase.from('admin_profiles').insert({
      id: newUserId,
      mosque_id: mosque.id,
      role: 'mosque_admin',
      email: admin_email,
    });
    throwIfError(profileError);

    return {
      mosque,
      admin: { id: newUserId, email: admin_email, role: 'mosque_admin' },
      temp_password: tempPassword,
    };
  },

  async updateMosqueStatus(id, status) {
    const { data: mosque, error } = await supabase
      .from('mosques')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();
    throwIfError(error);
    return { mosque };
  },

  // No service-role key means we can't force-set another user's password
  // from the client — send them a real Supabase password-reset email
  // instead (arguably better practice than a super-admin-visible plaintext
  // password anyway). Lands on /admin/reset-password to finish the flow.
  async resetAdminPassword(adminId) {
    const { data: admin, error } = await supabase
      .from('admin_profiles')
      .select('email')
      .eq('id', adminId)
      .single();
    throwIfError(error);

    const { error: resetError } = await supabaseAdminClient.auth.resetPasswordForEmail(admin.email, {
      redirectTo: `${window.location.origin}/admin/reset-password`,
    });
    if (resetError) throw new Error(resetError.message);

    return { admin: { id: adminId, email: admin.email }, sent: true };
  },
};
