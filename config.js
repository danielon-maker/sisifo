// Configuración de Sísifo. Estos datos son públicos (van en la página); no pongas aquí la contraseña
// de la base ni la llave service_role.
window.APP_CONFIG = {
  NOMBRE_APP: 'Sísifo',
  SUPABASE_URL: 'https://kbxgwvkmbhvgqccdrcqd.supabase.co',
  // Project Settings → API Keys → Publishable key (empieza con sb_publishable_)
  SUPABASE_KEY: 'sb_publishable_34OCg1xKcrUQj-NnHGUSGg_Dp_jzIk_',
  API_URL: 'https://kbxgwvkmbhvgqccdrcqd.supabase.co/functions/v1/api',
  // Cloudflare → Turnstile → Site Key (pública). Vacío = sin CAPTCHA.
  TURNSTILE_SITEKEY: '0x4AAAAAAGdRWquxO5tGQCBO'
};
