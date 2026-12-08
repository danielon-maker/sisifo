// Configuración de Sísifo. Estos datos son públicos (van en la página); no pongas aquí la contraseña
// de la base ni la llave service_role.
window.APP_CONFIG = {
  NOMBRE_APP: 'Sísifo',
  SUPABASE_URL: 'https://kbxgwvkmbhvgqccdrcqd.supabase.co',
  // Project Settings → API Keys → Publishable key (empieza con sb_publishable_)
  SUPABASE_KEY: 'sb_publishable_34OCg1xKcrUQj-NnHGUSGg_Dp_jzIk_',
  // forceFunctionRegion: la función corre en Canadá, junto a la base de datos (si no, Supabase la
  // corre en la región más cercana a la maestra y cada consulta cruza el continente: 3.7 s vs 0.3 s).
  API_URL: 'https://kbxgwvkmbhvgqccdrcqd.supabase.co/functions/v1/api?forceFunctionRegion=ca-central-1',
  // Cloudflare → Turnstile → Site Key (pública). Vacío = sin CAPTCHA.
  TURNSTILE_SITEKEY: ''   // apagado: Cloudflare falla dentro de las apps (código 600010); protegen los límites de Supabase
};
