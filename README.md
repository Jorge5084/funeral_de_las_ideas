# Funeral de las Ideas

Una bóveda colaborativa para enterrar ideas que no llegaron a vivir y darles una
segunda oportunidad.

## Desarrollo local

```bash
npm install
copy .env.example .env.local
npm run dev
```

Configura en `.env.local` la URL y la clave pública real de Supabase. Puedes usar
`VITE_SUPABASE_PUBLISHABLE_KEY` o la legacy `VITE_SUPABASE_ANON_KEY`. La
aplicación no necesita ni debe exponer una `service_role key`.

## Comandos

- `npm run dev`: servidor de desarrollo.
- `npm run build`: comprobación de tipos y build de producción.
- `npm run preview`: sirve el build localmente.

## Modelo inicial

- `ideas`: ideas enterradas.
- `resurrections`: nuevas versiones creadas a partir de una idea enterrada.
- `reactions`: reacciones anónimas por sesión y por idea.

La migración inicial está en `supabase/migrations/001_initial_schema.sql`.
